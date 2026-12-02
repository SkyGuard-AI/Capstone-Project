import React from 'react';
import { ShieldAlert, Lock, LogIn, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import TierOnboardingView from './TierOnboardingView.jsx';

export default function ProtectedRoute({ children }) {
  const { authenticated, sessionChecked, needsTierSelection, setAuthModalOpen, signInWithGoogle } =
    useAuthStore();
  const { activeView, setActiveView } = useSkyguardStore();

  if (!sessionChecked) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="glass-panel rounded-2xl px-6 py-4 font-mono text-xs text-emerald-700 dark:text-emerald-300 animate-pulse">
          Verifying operator session...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full glass-panel rounded-2xl p-6 sm:p-7 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6 text-rose-500 dark:text-rose-400" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-mono uppercase mb-2">
            <Lock className="w-3 h-3" /> Protected Route · 401 Guard Active
          </div>
          <h2 className="font-display text-xl font-bold text-emerald-950 dark:text-white mb-2">
            Operator Login Required
          </h2>
          <p className="text-xs text-emerald-800/85 dark:text-slate-300 leading-relaxed mb-6">
            SkyGuard Mission Control, live station telemetry, and diagnostic tools are restricted to
            logged-in operators. Login with Google or your operator account to continue.
          </p>

          <div className="space-y-2.5">
            <button
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white text-slate-900 border border-emerald-200 font-semibold text-xs hover:bg-emerald-50 transition shadow-sm"
            >
              <span>Login with Google</span>
            </button>
            <button
              onClick={() =>
                setAuthModalOpen(true, 'Login required before accessing Mission Control.')
              }
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login / Register with Email</span>
            </button>
            <button
              onClick={() => setActiveView('landing')}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs text-emerald-800 dark:text-slate-400 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home Page</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Allow navigating to 'pricing' directly even during tier selection without getting trapped
  if (needsTierSelection && activeView !== 'pricing') {
    return <TierOnboardingView />;
  }

  return <>{children}</>;
}
