import React from 'react';
import { Lock, Sparkles, CreditCard } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';

export default function ProGate({
  feature = 'Pro Intelligence Feature',
  description = 'Unlock full SHAP explainability, self-healed virtual sensor values, Anomaly Lab, Predictive Maintenance, and Time-Travel Replay.',
  children
}) {
  const isPro = useAuthStore((s) => s.isPro());
  const { startPaidCheckout, planPrices } = useAuthStore();
  const setActiveView = useSkyguardStore((s) => s.setActiveView);
  const proPrice = planPrices?.pro ?? 499;

  if (isPro) {
    return <>{children}</>;
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-amber-500/35">
      <div className="pointer-events-none select-none blur-md opacity-45">{children}</div>
      <div className="absolute inset-0 z-10 flex items-center justify-center p-4 sm:p-6 bg-emerald-950/35 dark:bg-space-950/65 backdrop-blur-sm">
        <div className="max-w-md w-full glass-panel glow-ribbon rounded-2xl p-6 text-center">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-5 h-5 text-amber-600 dark:text-amber-300" />
          </div>
          <div className="text-xs font-mono uppercase tracking-wider text-amber-700 dark:text-amber-300 mb-1">
            ⚡ Pro Intelligence Locked
          </div>
          <h3 className="font-display text-lg font-bold text-emerald-950 dark:text-white mb-2">
            {feature}
          </h3>
          <p className="text-xs text-emerald-800/85 dark:text-slate-300 leading-relaxed mb-5">
            {description}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={() => startPaidCheckout('pro')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-xs hover:brightness-110 transition shadow-md"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Upgrade & Pay (₹{proPrice})</span>
            </button>
            <button
              onClick={() => setActiveView('pricing')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-card text-xs font-mono text-emerald-900 dark:text-cyan-200 border border-emerald-500/35 hover:bg-emerald-500/15 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Compare Plans</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
