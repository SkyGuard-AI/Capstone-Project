import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  Loader2,
  Download,
  Printer,
  Sparkles
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { loadRazorpayScript } from '../lib/razorpay.js';
import { downloadReceiptFile, printReceiptWindow } from '../lib/receiptDownload.js';

const PLAN_DETAILS = {
  pro: {
    title: 'SkyGuard Pro Station Ops',
    duration: '90 Days Full Pro Access',
    unlocks:
      '30 AWS Stations · SHAP Attribution · Self-Healing Virtual Sensors · Predictive Maintenance · Anomaly Lab & Replay'
  },
  network: {
    title: 'SkyGuard Network Enterprise',
    duration: '90 Days Enterprise Access',
    unlocks:
      'Unlimited AWS Stations · Edge Ingest API Keys · Multi-User Team Roles · Priority Gemini Briefings'
  }
};

export default function PaymentModal() {
  const {
    checkoutPlan,
    planPrices,
    setCheckoutPlan,
    createCheckoutOrder,
    verifyRazorpayPayment,
    profile
  } = useAuthStore();
  const setActiveView = useSkyguardStore((s) => s.setActiveView);

  const [stage, setStage] = useState('checkout'); // 'checkout' | 'opening' | 'verifying' | 'success'
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState(null);

  if (!checkoutPlan) return null;

  const details = PLAN_DETAILS[checkoutPlan] || PLAN_DETAILS.pro;
  const priceInr = planPrices?.[checkoutPlan] ?? (checkoutPlan === 'network' ? 1999 : 499);

  const handleClose = () => {
    setStage('checkout');
    setReceipt(null);
    setError(null);
    setCheckoutPlan(null);
  };

  const handlePayWithRazorpay = async (e) => {
    e.preventDefault();
    setStage('opening');
    setError(null);

    try {
      // 1. Create live Razorpay Order on backend using .env configured price
      const checkout = await createCheckoutOrder(checkoutPlan);

      if (checkout.mode === 'razorpay') {
        const sdkLoaded = await loadRazorpayScript();
        if (!sdkLoaded || !window.Razorpay) {
          setStage('checkout');
          setError(
            'Could not load Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js). Please allow Razorpay scripts and try again.'
          );
          return;
        }

        const rzp = new window.Razorpay({
          key: checkout.keyId,
          amount: checkout.order.amount,
          currency: checkout.order.currency || 'INR',
          name: 'SkyGuard AI',
          description: details.title,
          order_id: checkout.order.id,
          prefill: {
            name: profile?.name || 'SkyGuard Operator',
            email: profile?.email || 'operator@skyguard.in'
          },
          notes: {
            plan: checkoutPlan,
            user_id: profile?.id || 'operator'
          },
          theme: {
            color: '#06b6d4'
          },
          handler: async (response) => {
            setStage('verifying');
            try {
              const verified = await verifyRazorpayPayment({
                plan: checkoutPlan,
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
                paymentMethod: 'Razorpay'
              });
              setReceipt(verified?.receipt || null);
              setStage('success');
            } catch (verifyErr) {
              setError(verifyErr.message);
              setStage('checkout');
            }
          },
          modal: {
            ondismiss: () => {
              setStage('checkout');
              setError('Payment window was closed before completing payment.');
            }
          }
        });

        rzp.on('payment.failed', (resp) => {
          setStage('checkout');
          setError(resp?.error?.description || 'Payment failed in Razorpay Checkout.');
        });

        rzp.open();
        return;
      }

      // Only if RAZORPAY_KEY_ID/SECRET are empty in .env
      setStage('verifying');
      await new Promise((r) => setTimeout(r, 600));
      const verified = await verifyRazorpayPayment({
        plan: checkoutPlan,
        orderId: checkout.order?.id,
        paymentMethod: 'Local Order Mode',
        simulatedFallback: true
      });
      setReceipt(verified?.receipt || null);
      setStage('success');
    } catch (err) {
      setError(err.message);
      setStage('checkout');
    }
  };

  const handleContinueDashboard = () => {
    handleClose();
    setActiveView('command');
  };

  const receiptRows = receipt
    ? [
        { label: 'Receipt No', val: receipt.receipt_no || 'RCPT-SKYGUARD' },
        { label: 'Payment ID', val: receipt.razorpay_ref },
        { label: 'Order ID', val: receipt.razorpay_order_id },
        { label: 'Paid Via', val: receipt.payment_method || 'Razorpay' },
        {
          label: 'Verification',
          val: receipt.verified_signature ? 'HMAC-SHA256 VERIFIED ✓' : 'CAPTURED ✓',
          accent: 'text-emerald-600 font-bold'
        },
        { label: 'Operator', val: `${receipt.payer_name || profile?.name || 'Operator'}` },
        {
          label: 'Valid Until',
          val: receipt.ends_at ? new Date(receipt.ends_at).toLocaleDateString() : '90 Days'
        }
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
      <div className="relative w-full max-w-lg glass-panel glow-ribbon rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-emerald-500/20 bg-emerald-500/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="font-display text-sm font-bold text-emerald-950 dark:text-white">
                {stage === 'success'
                  ? 'Razorpay Payment Confirmed'
                  : 'Razorpay Secure Checkout'}
              </div>
              <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                256-BIT ENCRYPTED · RAZORPAY STANDARD CHECKOUT
              </div>
            </div>
          </div>
          <button onClick={handleClose} className="text-emerald-800 dark:text-slate-400 hover:text-rose-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* STAGE 1: ORDER SUMMARY & DIRECT LAUNCH TO RAZORPAY */}
        {stage === 'checkout' && (
          <form onSubmit={handlePayWithRazorpay} className="p-6 space-y-5">
            <div className="glass-card rounded-xl p-5 border border-emerald-500/25 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono uppercase text-emerald-700 dark:text-emerald-300">
                    Selected Subscription
                  </div>
                  <div className="font-display text-lg font-bold text-emerald-950 dark:text-white mt-0.5">
                    {details.title}
                  </div>
                  <div className="text-xs text-emerald-800/80 dark:text-slate-400 mt-1">{details.duration}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-3xl font-mono font-bold text-emerald-950 dark:text-white">₹{priceInr}</div>
                  <div className="text-[10px] font-mono text-emerald-700/80 dark:text-slate-400">INR</div>
                </div>
              </div>
              <div className="pt-3 border-t border-emerald-500/15 text-xs text-emerald-900/85 dark:text-slate-300 leading-relaxed">
                {details.unlocks}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <p className="text-[11px] text-emerald-800/80 dark:text-slate-400 text-center">
              Click below to launch the official Razorpay payment interface with UPI, QR Code,
              Cards, Netbanking, and Wallets.
            </p>

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold text-sm hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg"
            >
              <Lock className="w-4 h-4" />
              <span>Pay ₹{priceInr}.00 with Razorpay</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* STAGE 2: OPENING / VERIFYING */}
        {(stage === 'opening' || stage === 'verifying') && (
          <div className="p-10 text-center space-y-4">
            <Loader2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 animate-spin mx-auto" />
            <div className="font-display text-lg font-bold text-emerald-950 dark:text-white">
              {stage === 'opening'
                ? 'Opening Razorpay Payment Interface...'
                : 'Verifying Razorpay Signature & Printing Receipt...'}
            </div>
            <p className="text-xs font-mono text-emerald-800/80 dark:text-slate-400">
              {stage === 'opening'
                ? 'Choose UPI / QR, Card, Netbanking, or Wallet inside the Razorpay window.'
                : `Validating HMAC-SHA256 signature & unlocking ${checkoutPlan.toUpperCase()} access`}
            </p>
          </div>
        )}

        {/* STAGE 3: PROFESSIONAL CONFIRMATION + ANIMATED RECEIPT PRINTING */}
        {stage === 'success' && (
          <div className="p-6 space-y-5">
            {/* Confirmation Header */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="flex items-center gap-3.5 p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/45"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/25 border border-emerald-400/50 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-emerald-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-base font-bold text-white">
                    Payment Successful
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-[10px] font-mono uppercase">
                    {checkoutPlan} Active
                  </span>
                </div>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Confirmed by Razorpay · Full {checkoutPlan.toUpperCase()} privileges granted.
                </p>
              </div>
            </motion.div>

            {/* Thermal Printer Slot + Animated Sliding Paper Receipt */}
            <div className="relative">
              {/* Metallic Printer Slot */}
              <div className="h-3.5 w-full rounded-full bg-gradient-to-b from-slate-700 to-slate-900 border border-slate-600 shadow-inner flex items-center justify-center px-4">
                <div className="h-1 w-full bg-black/80 rounded-full" />
              </div>

              {/* Animated Printed Paper Receipt */}
              <motion.div
                initial={{ opacity: 0, y: -28, scaleY: 0.25 }}
                animate={{ opacity: 1, y: 0, scaleY: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: 'top center' }}
                className="mx-3 -mt-1.5 bg-slate-50 text-slate-900 rounded-b-xl shadow-2xl overflow-hidden border-x border-b border-slate-300"
              >
                <div className="px-5 pt-5 pb-3 border-b border-dashed border-slate-300 text-center">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">
                    Official Payment Receipt
                  </div>
                  <div className="font-display text-base font-bold text-slate-900 mt-0.5">
                    SkyGuard AI · SIH26073
                  </div>
                  <div className="mt-2 inline-flex items-baseline gap-1 px-3 py-1 rounded-lg bg-slate-900 text-white font-mono">
                    <span className="text-lg font-bold">
                      ₹{Number(receipt?.amount_inr ?? priceInr).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-emerald-300">PAID</span>
                  </div>
                </div>

                <div className="px-5 py-3 space-y-2 text-[11px] font-mono">
                  {receiptRows.map((row, idx) => (
                    <motion.div
                      key={row.label}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.25 + idx * 0.08 }}
                      className="flex justify-between gap-2 border-b border-dotted border-slate-200 pb-1.5 last:border-b-0"
                    >
                      <span className="text-slate-500">{row.label}</span>
                      <span className={`text-right break-all ${row.accent || 'text-slate-900 font-semibold'}`}>
                        {row.val}
                      </span>
                    </motion.div>
                  ))}
                </div>

                {/* Perforated Sawtooth Bottom Edge */}
                <div
                  className="h-3 w-full"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, #f8fafc 50%, transparent 50%), linear-gradient(225deg, #f8fafc 50%, transparent 50%)',
                    backgroundPosition: 'bottom left',
                    backgroundSize: '12px 12px',
                    backgroundRepeat: 'repeat-x',
                    backgroundColor: '#cbd5e1'
                  }}
                />
              </motion.div>
            </div>

            {/* Save / Print Receipt + Enter Dashboard */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => receipt && downloadReceiptFile(receipt, profile)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl glass-card border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/15 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => receipt && printReceiptWindow(receipt, profile)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl glass-card border border-slate-600 text-xs font-semibold text-slate-200 hover:border-slate-400 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / PDF</span>
              </button>
            </div>

            <button
              onClick={handleContinueDashboard}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-space-950 font-bold text-sm hover:brightness-110 transition flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(16,185,129,0.28)]"
            >
              <Sparkles className="w-4 h-4" />
              <span>Enter Mission Control ({checkoutPlan.toUpperCase()} Active)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
