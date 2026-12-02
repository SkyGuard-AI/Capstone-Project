import React, { useState } from 'react';
import { Check, ShieldCheck, ArrowRight, CreditCard } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';

export default function TierOnboardingView() {
  const { profile, planPrices, selectFreeTier, startPaidCheckout, loading } = useAuthStore();
  const setActiveView = useSkyguardStore((s) => s.setActiveView);

  const [selectedCard, setSelectedCard] = useState(profile?.plan || 'pro');

  const proPrice = planPrices?.pro ?? 499;
  const networkPrice = planPrices?.network ?? 1999;

  const PLANS = [
    {
      id: 'free',
      name: '☁️ Free Explorer Tier',
      price: '₹0',
      period: 'Forever Free',
      tag: 'Basic Telemetry',
      cta: 'Continue with Free Tier',
      features: [
        'Live 3D Earth Globe + Telemetry Feed',
        'Ensemble Fault Detection',
        'Weather Event vs. Fault Verification',
        'Summary Diagnostics & Operator Feedback',
        'Up to 3 detailed station histories (24h)'
      ]
    },
    {
      id: 'pro',
      name: '⚡ Pro Station Ops Tier',
      price: `₹${proPrice}`,
      period: '/90 days · Razorpay Checkout',
      tag: 'Recommended · Full Suite',
      cta: `Proceed to Payment (₹${proPrice})`,
      features: [
        'All 30 Indian AWS Stations + 90d History',
        'Virtual Sensor Healing & Imputation',
        'Full Variable Attribution Breakdown',
        'Predictive Maintenance Board (Drift + CUSUM)',
        'Anomaly Lab, 100-Case Benchmark & Replay'
      ]
    },
    {
      id: 'network',
      name: '🌍 Network (Enterprise)',
      price: `₹${networkPrice}`,
      period: '/90 days · Razorpay Checkout',
      tag: 'Unlimited + API Keys',
      cta: `Proceed to Payment (₹${networkPrice})`,
      features: [
        'Everything in Pro Tier',
        'Unlimited Stations & 1 Year History',
        'Edge Ingest API Keys & Team Roles',
        'Priority Shift Handover Briefings'
      ]
    }
  ];

  const handleConfirmPlan = async (planId) => {
    setSelectedCard(planId);
    if (planId === 'free') {
      await selectFreeTier();
      setActiveView('command');
    } else {
      startPaidCheckout(planId);
    }
  };

  return (
    <div className="min-h-[85vh] py-8 sm:py-10 px-4 lg:px-8 max-w-6xl mx-auto flex flex-col justify-center">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-mono mb-7">
        <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40">
          1. Logged In ({profile?.email || profile?.name}) ✓
        </span>
        <span className="text-emerald-700/50">→</span>
        <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-semibold">
          2. Choose Access Tier
        </span>
        <span className="text-emerald-700/50">→</span>
        <span className="px-3 py-1 rounded-full glass-card text-emerald-800 dark:text-slate-400">
          3. Razorpay (if Pro/Network)
        </span>
      </div>

      <div className="text-center max-w-2xl mx-auto mb-8">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-panel text-[11px] font-mono text-emerald-700 dark:text-emerald-300 mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>ACCESS TIER CONFIGURATION</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-white">
          Welcome, {profile?.name || 'Operator'} — Select Your Tier
        </h1>
        <p className="text-xs sm:text-sm text-emerald-800/85 dark:text-slate-400 mt-2">
          Click any tier card below to select it. <strong>Free</strong> opens the dashboard directly;{' '}
          <strong>Pro / Network</strong> launches Razorpay Checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const isSelected = selectedCard === plan.id;
          return (
            <div
              key={plan.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedCard(plan.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedCard(plan.id);
              }}
              className={`glass-panel float-hover rounded-2xl p-6 flex flex-col justify-between cursor-pointer transition text-left ${
                isSelected
                  ? 'ring-2 ring-emerald-500 border-emerald-500 shadow-xl'
                  : 'border border-emerald-500/20 hover:border-emerald-500/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase text-emerald-700 dark:text-emerald-300 font-semibold">
                    {plan.tag}
                  </span>
                  {isSelected && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-semibold">
                      Selected
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-bold text-emerald-950 dark:text-white mt-2">
                  {plan.name}
                </h2>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-mono font-bold text-emerald-950 dark:text-white">
                    {plan.price}
                  </span>
                  <span className="text-xs text-emerald-700/80 dark:text-slate-400">
                    {plan.period}
                  </span>
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-emerald-900/90 dark:text-slate-300">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleConfirmPlan(plan.id);
                }}
                disabled={loading}
                className={`mt-6 w-full py-2.5 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition ${
                  isSelected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-md'
                    : 'glass-card border border-emerald-500/35 text-emerald-950 dark:text-white hover:border-emerald-500'
                }`}
              >
                {plan.id === 'free' ? (
                  <>
                    <span>{plan.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{plan.cta}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
