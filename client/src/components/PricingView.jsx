import React, { useEffect, useState } from 'react';
import { Check, ShieldCheck, Receipt, Download, CreditCard, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { downloadReceiptFile } from '../lib/receiptDownload.js';

export default function PricingView() {
  const {
    profile,
    planPrices,
    billingHistory,
    fetchBillingHistory,
    selectFreeTier,
    startPaidCheckout
  } = useAuthStore();
  const [selectedCard, setSelectedCard] = useState(profile?.plan || 'free');
  const [notice, setNotice] = useState(null);

  const proPrice = planPrices?.pro ?? 499;
  const networkPrice = planPrices?.network ?? 1999;

  const TIERS = [
    {
      id: 'free',
      name: '☁️ Free Explorer',
      price: '₹0',
      period: '/month',
      badge: 'Community',
      features: [
        'Up to 3 active stations detailed history (24h)',
        'Live 3D Earth Globe + basic alerts',
        'Ensemble detection + severity scoring',
        'Summary diagnostic explanations',
        'Operator feedback loop'
      ]
    },
    {
      id: 'pro',
      name: '⚡ Pro Station Ops',
      price: `₹${proPrice}`,
      period: '/90 days',
      badge: 'Recommended',
      features: [
        '30 AWS Stations + 90 days history',
        'Full variable attribution breakdown',
        'Self-healed virtual sensor telemetry',
        'Predictive Maintenance Board',
        'Anomaly Injection Lab & 100-Case Benchmark',
        'Time-Travel Replay & CSV Export'
      ]
    },
    {
      id: 'network',
      name: '🌍 Network (Team)',
      price: `₹${networkPrice}`,
      period: '/90 days',
      badge: 'IMD / Enterprise',
      features: [
        'Everything in Pro',
        'Unlimited AWS stations + 1 year history',
        'Hashed Edge/Ingest API Keys',
        'Multi-user team roles & audit logs',
        'Priority shift handover briefings'
      ]
    }
  ];

  useEffect(() => {
    fetchBillingHistory();
  }, [fetchBillingHistory]);

  useEffect(() => {
    if (profile?.plan) setSelectedCard(profile.plan);
  }, [profile?.plan]);

  const handleSelect = async (planId) => {
    setSelectedCard(planId);
    setNotice(null);
    if (planId === 'free') {
      await selectFreeTier();
      setNotice('Switched active plan to Free Explorer.');
      return;
    }
    startPaidCheckout(planId);
  };

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-8">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-panel text-[11px] font-mono text-emerald-700 dark:text-emerald-300 mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>SUBSCRIPTION TIERS · RAZORPAY CHECKOUT</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-white">
          Mission Control Subscription & Billing
        </h1>
        <p className="text-xs sm:text-sm text-emerald-800/85 dark:text-slate-400 mt-2">
          Click any tier card to compare or switch plans. Selecting <strong>Pro</strong> or{' '}
          <strong>Network</strong> opens Razorpay Checkout and generates a downloadable receipt.
        </p>
      </div>

      {notice && (
        <div className="max-w-xl mx-auto p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono text-emerald-900 dark:text-emerald-200 text-center">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {TIERS.map((tier) => {
          const isCurrent = (profile?.plan || 'free') === tier.id;
          const isSelected = selectedCard === tier.id;
          return (
            <div
              key={tier.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedCard(tier.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedCard(tier.id);
              }}
              className={`glass-panel float-hover rounded-2xl p-6 flex flex-col justify-between cursor-pointer transition text-left ${
                isSelected
                  ? 'ring-2 ring-emerald-500 border-emerald-500 shadow-xl'
                  : 'border border-emerald-500/20 hover:border-emerald-500/50'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono uppercase text-emerald-700 dark:text-emerald-300 font-semibold">
                    {tier.badge}
                  </span>
                  {isCurrent ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono uppercase font-bold">
                      Active
                    </span>
                  ) : isSelected ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-mono uppercase font-bold">
                      Selected
                    </span>
                  ) : null}
                </div>
                <h2 className="font-display text-xl font-bold text-emerald-950 dark:text-white">
                  {tier.name}
                </h2>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-mono font-bold text-emerald-950 dark:text-white">
                    {tier.price}
                  </span>
                  <span className="text-xs text-emerald-700/80 dark:text-slate-400">
                    {tier.period}
                  </span>
                </div>

                <ul className="mt-5 space-y-2.5 text-xs text-emerald-900/90 dark:text-slate-300">
                  {tier.features.map((f) => (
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
                  handleSelect(tier.id);
                }}
                disabled={isCurrent}
                className={`mt-6 w-full py-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                  isCurrent
                    ? 'bg-emerald-100 dark:bg-slate-800 text-emerald-700/60 dark:text-slate-400 cursor-default'
                    : isSelected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500 shadow-md'
                    : 'glass-card text-emerald-950 dark:text-white hover:border-emerald-500/50'
                }`}
              >
                {!isCurrent && (tier.id === 'free' ? <ArrowRight className="w-3.5 h-3.5" /> : <CreditCard className="w-3.5 h-3.5" />)}
                <span>
                  {isCurrent
                    ? 'Current Plan'
                    : tier.id === 'free'
                    ? 'Switch to Free'
                    : `Pay ${tier.price} with Razorpay`}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Payment Receipts & Billing History */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-display text-base font-bold text-emerald-950 dark:text-white">
            Saved Payment Receipts & Subscription History
          </h3>
        </div>
        {billingHistory.length === 0 ? (
          <div className="text-xs text-emerald-800/80 dark:text-slate-400 font-mono py-3">
            No paid transactions yet. Current active plan:{' '}
            <strong className="text-emerald-950 dark:text-white uppercase">{profile?.plan}</strong>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono min-w-[620px]">
              <thead>
                <tr className="text-emerald-700 dark:text-slate-400 border-b border-emerald-500/20">
                  <th className="py-2 pr-4">Receipt No</th>
                  <th className="py-2 pr-4">Payment ID</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/15">
                {billingHistory.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 pr-4 text-emerald-950 dark:text-slate-200">
                      {tx.receipt_no || '-'}
                    </td>
                    <td className="py-2.5 pr-4 text-emerald-950 dark:text-white font-semibold">
                      {tx.razorpay_ref}
                    </td>
                    <td className="py-2.5 pr-4 uppercase text-emerald-700 dark:text-cyan-300">
                      {tx.plan}
                    </td>
                    <td className="py-2.5 pr-4 text-emerald-800 dark:text-slate-300">
                      {tx.payment_method}
                    </td>
                    <td className="py-2.5 pr-4 text-emerald-950 dark:text-white">
                      ₹{tx.amount_inr}
                    </td>
                    <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400 uppercase font-bold">
                      {tx.status}
                    </td>
                    <td className="py-2.5 pr-2 text-right">
                      <button
                        onClick={() => downloadReceiptFile(tx, profile)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-card border border-emerald-500/35 text-[11px] text-emerald-900 dark:text-cyan-200 hover:bg-emerald-500/15"
                      >
                        <Download className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
