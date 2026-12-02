import crypto from 'node:crypto';
import { Router } from 'express';
import { store } from '../db/store.js';
import { signDemoToken, requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../db/supabase.js';

const router = Router();

router.get('/config', (_req, res) => {
  res.json({
    supabaseEnabled: env.hasSupabase,
    geminiEnabled: env.hasGemini,
    razorpayEnabled: env.hasRazorpay,
    demoMode: env.demoMode,
    planPrices: {
      free: 0,
      pro: env.proPriceInr,
      network: env.networkPriceInr
    }
  });
});

router.get('/me', (req, res) => {
  res.json({
    authenticated: Boolean(req.user),
    profile: req.profile,
    provider: req.user?.provider || req.profile?.provider || null
  });
});

/**
 * Local Demo Sign-In / Register (for offline/evaluator testing without external OAuth).
 */
router.post('/demo-login', (req, res) => {
  const { email, name, plan, resetOnboarding = false } = req.body || {};

  let profile = Array.from(store.profiles.values()).find(
    (p) => email && p.email?.toLowerCase() === email.toLowerCase()
  );

  if (!profile) {
    const requestedPlan = ['free', 'pro', 'network'].includes(plan) ? plan : 'free';
    const id = `demo-${crypto.createHash('md5').update(email || name || String(Date.now())).digest('hex').slice(0, 10)}`;
    profile = {
      id,
      email: email || `${id}@skyguard.in`,
      name: name || (email ? email.split('@')[0] : 'SkyGuard Operator'),
      role: requestedPlan === 'network' ? 'admin' : 'operator',
      plan: requestedPlan,
      onboarding_completed: !resetOnboarding && requestedPlan !== 'free',
      plan_expires_at: requestedPlan === 'free' ? null : new Date(Date.now() + 90 * 86400000).toISOString()
    };
    store.profiles.set(id, profile);
  } else if (resetOnboarding) {
    profile.onboarding_completed = false;
  }

  const token = signDemoToken(profile);
  res.json({ token, profile });
});

/**
 * Records user's chosen tier after login (Free tier goes straight through;
 * Pro/Network tier is finalized via /api/billing/verify-payment).
 */
router.post('/select-tier', requireAuth, async (req, res) => {
  const { plan = 'free' } = req.body || {};
  if (plan !== 'free') {
    return res.status(402).json({
      error: 'Pro and Network tiers require payment checkout completion.',
      code: 'PAYMENT_REQUIRED',
      plan
    });
  }

  const profile = store.profiles.get(req.profile.id) || req.profile;
  profile.plan = 'free';
  profile.plan_expires_at = null;
  profile.onboarding_completed = true;
  store.profiles.set(profile.id, profile);

  const sb = getSupabaseAdmin();
  if (sb && !String(profile.id).startsWith('demo-')) {
    try {
      await sb.from('profiles').update({ plan: 'free', plan_expires_at: null }).eq('id', profile.id);
    } catch {
      // ignore
    }
  }

  res.json({ profile });
});

router.post('/switch-plan', requireAuth, async (req, res) => {
  const { plan } = req.body || {};
  if (!['free', 'pro', 'network'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid plan. Choose free, pro, or network.' });
  }
  const profile = store.profiles.get(req.profile.id) || req.profile;
  profile.plan = plan;
  profile.onboarding_completed = true;
  profile.plan_expires_at = plan === 'free' ? null : new Date(Date.now() + 90 * 86400000).toISOString();
  store.profiles.set(profile.id, profile);

  const sb = getSupabaseAdmin();
  if (sb && !String(profile.id).startsWith('demo-')) {
    try {
      await sb
        .from('profiles')
        .update({ plan, plan_expires_at: profile.plan_expires_at })
        .eq('id', profile.id);
    } catch {
      // ignore
    }
  }

  res.json({ profile });
});

router.patch('/avatar', requireAuth, async (req, res) => {
  const { avatar } = req.body || {};
  const allowedAvatars = ['🌍', '🌿', '🌦️', '☁️', '⚡', '🌲', '🛰️', '🧭'];
  if (!allowedAvatars.includes(avatar)) {
    return res.status(400).json({ error: 'Please choose one of the supported profile emoticons.' });
  }

  const profile = store.profiles.get(req.profile.id) || req.profile;
  profile.avatar = avatar;
  store.profiles.set(profile.id, profile);

  const sb = getSupabaseAdmin();
  if (sb && !String(profile.id).startsWith('demo-')) {
    try {
      await sb.from('profiles').update({ avatar }).eq('id', profile.id);
    } catch {
      // ignore
    }
  }

  res.json({ profile });
});

export default router;
