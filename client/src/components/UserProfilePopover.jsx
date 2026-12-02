import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, CreditCard, LogOut, Pencil, Check } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';

const AVATAR_EMOTICONS = ['🌍', '🌿', '🌦️', '☁️', '⚡', '🌲', '🛰️', '🧭'];

const PLAN_CAPABILITIES = {
  free: {
    label: 'Free Explorer',
    stations: '3 stations detailed (24h)',
    access: 'Live Globe · Anomaly Feed · Feedback'
  },
  pro: {
    label: 'Pro Station Ops',
    stations: '30 AWS stations (90 days)',
    access: 'Self-Healing · Maintenance · Lab · Replay'
  },
  network: {
    label: 'Network Enterprise',
    stations: 'Unlimited stations (1 year)',
    access: 'Full Suite · API Keys · Team Roles'
  }
};

export default function UserProfilePopover({ open, onClose, anchorRef }) {
  const {
    profile,
    provider,
    updateAvatarEmoticon,
    setNeedsTierSelection,
    logout
  } = useAuthStore();
  const { setActiveView, resetTelemetry } = useSkyguardStore();
  const [editingAvatar, setEditingAvatar] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (
        popRef.current &&
        !popRef.current.contains(e.target) &&
        !(anchorRef?.current && anchorRef.current.contains(e.target))
      ) {
        onClose();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, onClose, anchorRef]);

  const plan = profile?.plan || 'free';
  const cap = PLAN_CAPABILITIES[plan] || PLAN_CAPABILITIES.free;
  const activeEmoticon = profile?.avatar || '🌍';

  const handleSelectAvatar = async (emoji) => {
    await updateAvatarEmoticon(emoji);
    setEditingAvatar(false);
  };

  const handleLogout = async () => {
    onClose();
    await logout();
    resetTelemetry();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={popRef}
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="fixed top-16 right-3 sm:right-5 z-[65] w-72 sm:w-80 glass-panel rounded-2xl p-4 shadow-2xl border border-emerald-500/25"
        >
          {/* User Identity Header */}
          <div className="flex items-start gap-3 pb-3.5 border-b border-emerald-500/15">
            <button
              type="button"
              onClick={() => setEditingAvatar(!editingAvatar)}
              title="Change profile emoticon"
              className="relative w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-2xl shrink-0 hover:scale-105 transition"
            >
              <span>{activeEmoticon}</span>
              <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow">
                <Pencil className="w-2.5 h-2.5" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold text-emerald-950 dark:text-white truncate">
                {profile?.name || 'Operator'}
              </div>
              <div className="text-[11px] text-emerald-800/75 dark:text-slate-400 truncate">
                {profile?.email || 'operator@skyguard.in'}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[9px] font-mono uppercase font-semibold">
                  {provider || 'session'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-500/10 text-emerald-800 dark:text-slate-300 text-[9px] font-mono uppercase">
                  {profile?.role || 'operator'}
                </span>
              </div>
            </div>
          </div>

          {/* Emoticon Avatar Picker (8 options) */}
          <div className="py-3 border-b border-emerald-500/15">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase text-emerald-700 dark:text-slate-400 font-semibold">
                Profile Emoticon ({editingAvatar ? 'Tap to apply' : 'Customize'})
              </span>
              <button
                type="button"
                onClick={() => setEditingAvatar(!editingAvatar)}
                className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 hover:underline"
              >
                {editingAvatar ? 'Done' : 'Audit / Edit'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {AVATAR_EMOTICONS.map((emoji) => {
                const active = activeEmoticon === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSelectAvatar(emoji)}
                    className={`relative h-9 rounded-xl flex items-center justify-center text-lg transition ${
                      active
                        ? 'bg-emerald-600/20 border-2 border-emerald-500'
                        : 'glass-card hover:bg-emerald-500/10'
                    }`}
                  >
                    <span>{emoji}</span>
                    {active && (
                      <Check className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-300 absolute top-0.5 right-0.5" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Access & Plan Details */}
          <div className="py-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-emerald-700 dark:text-slate-400">
                Active Plan
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-mono font-bold uppercase">
                <ShieldCheck className="w-3 h-3" />
                {cap.label}
              </span>
            </div>
            <div className="glass-card rounded-xl p-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-emerald-800/75 dark:text-slate-400">Quota:</span>
                <span className="font-mono font-semibold text-emerald-950 dark:text-white text-right">
                  {cap.stations}
                </span>
              </div>
              <div className="text-[10px] text-emerald-800/80 dark:text-slate-300 leading-snug pt-0.5">
                {cap.access}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                setNeedsTierSelection(false);
                setActiveView('pricing');
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 transition"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Plans</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl glass-card text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
