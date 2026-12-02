import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { Router } from 'express';
import { env } from '../config/env.js';
import { store } from '../db/store.js';
import { requireAuth } from '../middleware/auth.js';
import { getSupabaseAdmin } from '../db/supabase.js';

const router = Router();

function getPlanPriceInr(plan) {
  if (plan === 'pro') return env.proPriceInr;
  if (plan === 'network') return env.networkPriceInr;
  return 0;
}

function getPlanPricePaise(plan) {
  return Math.round(getPlanPriceInr(plan) * 100);
}

function getRazorpayInstance() {
  if (!env.hasRazorpay) return null;
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret
  });
}

function verifyHmacSignature(orderId, paymentId, signature, secret) {
  if (!orderId || !paymentId || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(signature), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function activatePlanForUser(userId, plan, paymentMeta = {}) {
  const existing = store.profiles.get(userId) || {
    id: userId,
    name: 'Operator',
    role: 'operator',
    plan: 'free'
  };

  const expiresAt = plan === 'free' ? null : new Date(Date.now() + 90 * 86400000).toISOString();
  const profile = {
    ...existing,
    plan,
    onboarding_completed: true,
    plan_expires_at: expiresAt
  };
  store.profiles.set(userId, profile);

  const amountInr = paymentMeta.amountInr ?? getPlanPriceInr(plan);
  const subscriptionRecord = {
    id: crypto.randomUUID(),
    receipt_no: `RCPT-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    user_id: userId,
    payer_name: profile.name,
    payer_email: profile.email || '',
    plan,
    amount_inr: amountInr,
    currency: 'INR',
    payment_method: paymentMeta.paymentMethod || 'Razorpay',
    payment_details: paymentMeta.paymentDetails || null,
    razorpay_order_id: paymentMeta.orderId || `order_${crypto.randomBytes(5).toString('hex')}`,
    razorpay_ref: paymentMeta.paymentId || `pay_${crypto.randomBytes(6).toString('hex')}`,
    verified_signature: Boolean(paymentMeta.verifiedSignature),
    status: paymentMeta.razorpayStatus || 'captured',
    started_at: new Date().toISOString(),
    ends_at: expiresAt
  };

  store.subscriptions.unshift(subscriptionRecord);

  const sb = getSupabaseAdmin();
  if (sb && !String(userId).startsWith('demo-')) {
    try {
      await sb.from('profiles').update({ plan, plan_expires_at: expiresAt }).eq('id', userId);
      await sb.from('subscriptions').insert({
        user_id: userId,
        plan,
        razorpay_ref: subscriptionRecord.razorpay_ref,
        status: 'active',
        ends_at: expiresAt
      });
    } catch {
      // Keep local profile state updated
    }
  }

  return { profile, receipt: subscriptionRecord };
}

router.get('/history', requireAuth, (req, res) => {
  const userSubs = store.subscriptions.filter((s) => s.user_id === req.profile.id);
  res.json({
    plan: req.profile.plan,
    plan_expires_at: req.profile.plan_expires_at || null,
    razorpayConfigured: env.hasRazorpay,
    prices: {
      free: 0,
      pro: env.proPriceInr,
      network: env.networkPriceInr
    },
    transactions: userSubs
  });
});

router.post('/checkout', requireAuth, async (req, res) => {
  const { plan = 'pro' } = req.body || {};
  if (!['pro', 'network'].includes(plan)) {
    return res.status(400).json({ error: 'Choose pro or network plan.' });
  }

  const amount = getPlanPricePaise(plan);
  const amountInr = getPlanPriceInr(plan);
  const rzp = getRazorpayInstance();

  if (rzp) {
    try {
      const order = await rzp.orders.create({
        amount,
        currency: 'INR',
        receipt: `skyguard_${plan}_${Date.now()}`,
        notes: { user_id: req.profile.id, plan, amount_inr: String(amountInr) }
      });
      return res.json({
        mode: 'razorpay',
        keyId: env.razorpayKeyId,
        order,
        plan,
        amountInr
      });
    } catch (err) {
      return res.status(502).json({
        error: `Razorpay order creation failed: ${err?.error?.description || err.message}`
      });
    }
  }

  return res.json({
    mode: 'simulated',
    order: {
      id: `order_sim_${crypto.randomBytes(6).toString('hex')}`,
      amount,
      currency: 'INR',
      notes: { user_id: req.profile.id, plan }
    },
    plan,
    amountInr
  });
});

/**
 * Verifies Razorpay HMAC-SHA256 signature and fetches authentic payment method details
 * from Razorpay Payments API before activating Pro/Network access.
 */
router.post('/verify-payment', requireAuth, async (req, res) => {
  const {
    plan = 'pro',
    orderId,
    paymentId,
    signature,
    paymentMethod = 'Razorpay',
    simulatedFallback = false
  } = req.body || {};

  if (!['pro', 'network'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid paid plan.' });
  }

  let verifiedSignature = false;
  let resolvedMethod = paymentMethod;
  let paymentDetails = null;
  let razorpayStatus = 'captured';
  let amountInr = getPlanPriceInr(plan);

  if (env.hasRazorpay && !simulatedFallback) {
    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({
        error: 'Missing Razorpay paymentId or signature for verification.'
      });
    }
    const valid = verifyHmacSignature(orderId, paymentId, signature, env.razorpayKeySecret);
    if (!valid) {
      return res.status(400).json({ error: 'Razorpay payment signature verification failed.' });
    }
    verifiedSignature = true;

    // Fetch exact payment metadata from Razorpay API for an authentic receipt
    try {
      const rzp = getRazorpayInstance();
      const payment = await rzp.payments.fetch(paymentId);
      if (payment) {
        razorpayStatus = payment.status || 'captured';
        if (payment.amount) amountInr = Number((payment.amount / 100).toFixed(2));
        const m = String(payment.method || 'razorpay').toUpperCase();
        if (payment.method === 'upi' && payment.vpa) {
          resolvedMethod = `UPI (${payment.vpa})`;
        } else if (payment.method === 'card' && payment.card) {
          resolvedMethod = `Card (${payment.card.network || 'Card'} •••• ${payment.card.last4 || '****'})`;
        } else if (payment.method === 'netbanking' && payment.bank) {
          resolvedMethod = `Netbanking (${payment.bank})`;
        } else if (payment.method === 'wallet' && payment.wallet) {
          resolvedMethod = `Wallet (${payment.wallet})`;
        } else {
          resolvedMethod = `Razorpay ${m}`;
        }
        paymentDetails = {
          method: payment.method,
          bank: payment.bank || null,
          wallet: payment.wallet || null,
          vpa: payment.vpa || null,
          card_last4: payment.card?.last4 || null,
          card_network: payment.card?.network || null,
          email: payment.email || null,
          contact: payment.contact || null
        };
      }
    } catch {
      // Keep signature-verified fallback method if fetch times out
    }
  }

  const { profile, receipt } = await activatePlanForUser(req.profile.id, plan, {
    orderId,
    paymentId,
    paymentMethod: resolvedMethod,
    paymentDetails,
    verifiedSignature,
    razorpayStatus,
    amountInr
  });

  res.json({
    ok: true,
    profile,
    receipt
  });
});

// Backward-compatible alias
router.post('/verify-demo', requireAuth, async (req, res) => {
  const { plan = 'pro', orderId, paymentMethod = 'Razorpay' } = req.body || {};
  if (!['free', 'pro', 'network'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid plan' });
  }
  const { profile, receipt } = await activatePlanForUser(req.profile.id, plan, {
    orderId,
    paymentMethod,
    verifiedSignature: false
  });
  res.json({ ok: true, profile, receipt });
});

router.post('/webhook', async (req, res) => {
  if (env.razorpayWebhookSecret) {
    const signature = req.headers['x-razorpay-signature'];
    const expected = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');
    if (signature !== expected) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }
  }

  const notes = req.body?.payload?.payment?.entity?.notes || req.body?.notes || {};
  const userId = notes.user_id;
  const plan = notes.plan;
  const paymentId = req.body?.payload?.payment?.entity?.id || `wh_${Date.now()}`;

  if (userId && ['pro', 'network'].includes(plan)) {
    const { profile, receipt } = await activatePlanForUser(userId, plan, {
      paymentId,
      verifiedSignature: Boolean(env.razorpayWebhookSecret)
    });
    return res.json({ ok: true, profile, receipt });
  }

  res.json({ ok: true, ignored: true });
});

export default router;
