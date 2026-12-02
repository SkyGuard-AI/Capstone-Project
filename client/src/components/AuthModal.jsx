import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Lock,
  Loader2,
  LogIn,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import SkyGuardLogo from './SkyGuardLogo.jsx';

const CAROUSEL_SLIDES = [
  {
    image: '/images/slide-consensus.svg',
    fallbackGrad: 'from-emerald-700 via-teal-800 to-cyan-900',
    badge: '🌍 SPATIAL CONSENSUS',
    title: 'Real Weather Fronts vs. Sensor Faults ⚡',
    desc: 'Every reading is cross-checked against its 5 nearest elevation-adjusted weather stations via Haversine IDW, eliminating false alarms during real heatwaves and storms.'
  },
  {
    image: '/images/slide-selfheal.jpg',
    fallbackGrad: 'from-green-700 via-emerald-800 to-teal-900',
    badge: '🌿 SELF-HEALING TELEMETRY',
    title: 'Auto-Quarantine & Virtual Sensor Imputation',
    desc: 'Broken thermistor spikes and frozen flatlines are quarantined immediately while SkyGuard computes elevation-corrected replacement telemetry in sub-second latency.'
  },
  {
    image: '/images/slide-maintenance.jpg',
    fallbackGrad: 'from-teal-700 via-emerald-900 to-slate-900',
    badge: '☁️ PREDICTIVE MAINTENANCE',
    title: 'Predict Calibration Drift Before Failure',
    desc: 'Theil-Sen drift slopes, CUSUM shift detection, and variable attribution keep field engineers ahead of hardware wear across all 30 stations.'
  }
];

export default function AuthModal() {
  const {
    authModalOpen,
    authNotice,
    setAuthModalOpen,
    signInWithGoogle,
    signInWithEmail,
    demoLogin,
    loading,
    error,
    infoMessage
  } = useAuthStore();
  const setActiveView = useSkyguardStore((s) => s.setActiveView);

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loadingSource, setLoadingSource] = useState(null);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (!authModalOpen) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const currentSlide = CAROUSEL_SLIDES[slideIdx];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoadingSource('email');
    try {
      await signInWithEmail(email.trim(), password || 'demo1234', isRegister, name.trim());
      if (useAuthStore.getState().authenticated) {
        setActiveView('command');
      }
    } finally {
      setLoadingSource(null);
    }
  };

  const handleGoogleClick = async () => {
    setLoadingSource('google');
    try {
      await signInWithGoogle();
    } finally {
      setLoadingSource(null);
    }
  };

  const handleDemoWalkthrough = async () => {
    setLoadingSource('demo');
    try {
      await demoLogin({
        email: 'evaluator@skyguard.in',
        name: 'CSE Evaluator',
        plan: 'free',
        resetOnboarding: true
      });
      setActiveView('command');
    } finally {
      setLoadingSource(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm">
      {/* Clicking backdrop closes drawer */}
      <div className="flex-1 hidden lg:block" onClick={() => setAuthModalOpen(false)} />

      {/* Sideview Split Drawer (Carousel + Login Form) */}
      <motion.div
        initial={{ x: '100%', opacity: 0.6 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="relative w-full lg:max-w-4xl h-full glass-panel border-l border-emerald-500/35 shadow-2xl grid grid-cols-1 md:grid-cols-12 overflow-y-auto"
      >
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-4 right-4 z-30 p-2 rounded-xl glass-card text-emerald-900 dark:text-slate-300 hover:text-rose-500"
          aria-label="Close login panel"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Column: Gemini Weather & Earth Service Carousel */}
        <div className="md:col-span-6 relative min-h-[270px] md:min-h-full bg-emerald-950 text-white flex flex-col justify-between overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={slideIdx}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55 }}
              className={`absolute inset-0 bg-gradient-to-br ${currentSlide.fallbackGrad}`}
            >
              <img
                src={currentSlide.image}
                alt={currentSlide.title}
                className="w-full h-full object-cover opacity-85"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/50 to-transparent" />
            </motion.div>
          </AnimatePresence>

          {/* Top Brand inside Carousel */}
          <div className="relative z-10 p-6 flex items-center gap-2.5">
            <SkyGuardLogo size={34} />
            <div>
              <div className="font-display font-bold text-sm text-white">SkyGuard AI</div>
              <div className="text-[10px] font-mono text-emerald-200">
                WHAT WE SERVE · HOW IT WORKS
              </div>
            </div>
          </div>

          {/* Bottom Caption & Controls */}
          <div className="relative z-10 p-6 space-y-3">
            <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-[10px] font-mono text-emerald-100">
              {currentSlide.badge}
            </span>
            <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug text-white">
              {currentSlide.title}
            </h3>
            <p className="text-xs text-emerald-100/85 leading-relaxed">
              {currentSlide.desc}
            </p>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1.5">
                {CAROUSEL_SLIDES.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSlideIdx(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === slideIdx ? 'w-7 bg-emerald-400' : 'w-2 bg-white/40'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length)
                  }
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % CAROUSEL_SLIDES.length)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Sideview Login / Signup Form with Glowing Edge Ribbon */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-center">
          <div className="glow-ribbon rounded-2xl p-5 sm:p-6 glass-card">
            <div className="flex items-center gap-2.5 mb-1.5">
              <SkyGuardLogo size={28} />
              <h2 className="font-display text-xl font-bold text-emerald-950 dark:text-white">
                {isRegister ? 'Create Operator Account' : 'Operator Login'}
              </h2>
            </div>
            <p className="text-xs text-emerald-800/80 dark:text-slate-400 mb-4">
              ☁️ Login with Google or Email & Password, then choose your Free or Pro access tier.
            </p>

            {authNotice && (
              <div className="mb-4 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{authNotice}</span>
              </div>
            )}

            {loading && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-300 shrink-0" />
                <span>
                  {loadingSource === 'google'
                    ? 'Redirecting to Google Login...'
                    : isRegister
                    ? 'Creating your operator account...'
                    : 'Logging you in to Mission Control...'}
                </span>
              </div>
            )}

            {error && (
              <div className="mb-4 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-800 dark:text-rose-200">
                {error}
              </div>
            )}

            {infoMessage && (
              <div className="mb-4 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-200">
                {infoMessage}
              </div>
            )}

            <button
              onClick={handleGoogleClick}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white text-slate-900 border border-emerald-200 font-semibold text-sm hover:bg-emerald-50 disabled:opacity-70 transition mb-4 shadow-sm"
            >
              {loading && loadingSource === 'google' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-800" />
                  <span>Opening Google Login...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Login with Google</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-3 my-4 text-[11px] text-emerald-800/60 dark:text-slate-500 font-mono">
              <div className="h-px flex-1 bg-emerald-500/20" />
              <span>OR EMAIL & PASSWORD</span>
              <div className="h-px flex-1 bg-emerald-500/20" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {isRegister && (
                <input
                  type="text"
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-space-950/80 border border-emerald-500/25 text-sm text-emerald-950 dark:text-white focus:outline-none focus:border-emerald-500"
                />
              )}
              <input
                type="email"
                required
                placeholder="operator@skyguard.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-space-950/80 border border-emerald-500/25 text-sm text-emerald-950 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-space-950/80 border border-emerald-500/25 text-sm text-emerald-950 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-sm hover:brightness-110 disabled:opacity-70 transition flex items-center justify-center gap-2 shadow-md"
              >
                {loading && loadingSource === 'email' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isRegister ? 'Registering...' : 'Logging in...'}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{isRegister ? 'Create Account' : 'Login'}</span>
                  </>
                )}
              </button>
            </form>

            <button
              onClick={() => setIsRegister(!isRegister)}
              className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline w-full text-center"
            >
              {isRegister ? 'Already have an account? Login' : 'Need an account? Register'}
            </button>

            <div className="mt-5 pt-4 border-t border-emerald-500/20">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-800/80 dark:text-slate-400 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>DEPARTMENT EVALUATOR QUICK TEST</span>
              </div>
              <button
                onClick={handleDemoWalkthrough}
                disabled={loading}
                className="w-full py-2 px-3 rounded-xl glass-panel border border-emerald-500/35 text-xs font-mono text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/10 disabled:opacity-70 transition flex items-center justify-center gap-2"
              >
                {loading && loadingSource === 'demo' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Logging in as Evaluator...</span>
                  </>
                ) : (
                  <span>Quick Evaluator Login → Choose Free / Pro</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
