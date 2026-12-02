import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Activity, Radio, ArrowRight, Lock, Sun, Moon, CloudSun } from 'lucide-react';
import GlobeScene from './GlobeScene.jsx';
import SkyGuardLogo from './SkyGuardLogo.jsx';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useThemeStore } from '../stores/themeStore.js';
import { INDIAN_STATIONS_PREVIEW } from '../data/indianStationsPreview.js';

export default function LandingHero() {
  const { stations, setActiveView } = useSkyguardStore();
  const { authenticated, profile, signInWithGoogle, setAuthModalOpen } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const globeStations = authenticated && stations.length > 0 ? stations : INDIAN_STATIONS_PREVIEW;

  const handleLaunchDashboard = () => {
    if (!authenticated) {
      setAuthModalOpen(true, 'Please login first to access SkyGuard Mission Control.');
      return;
    }
    setActiveView('command');
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between">
      {/* Subtle Weather Watermark */}
      <div className="pointer-events-none absolute inset-0 dashboard-watermark z-0" />

      {/* Full-screen Realistic Floating 3D Earth & India AWS Pin-Points */}
      <div className="absolute inset-0 z-0">
        <GlobeScene mode="hero" stations={globeStations} theme={theme} />
      </div>

      {/* Soft Earth Gradient Overlay for Text Readability */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 ${
          theme === 'light'
            ? 'bg-gradient-to-r from-[#f3fbf5]/95 via-[#e4f6e9]/65 to-transparent'
            : 'bg-gradient-to-r from-[#020806]/92 via-[#050f0c]/58 to-transparent'
        }`}
      />

      {/* Top Brand Strip */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-12 pt-5">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-2xl glass-panel">
            <SkyGuardLogo size={40} />
          </div>
          <div>
            <div className="font-display font-bold text-lg sm:text-xl tracking-tight text-emerald-950 dark:text-white">
              SkyGuard <span className="text-emerald-600 dark:text-emerald-400">MetOps</span>
            </div>
            <div className="text-[11px] font-mono text-emerald-800/80 dark:text-emerald-300/80 uppercase tracking-widest">
              SIH26073 · Automatic Weather Station Network
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Earth Mode'}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl glass-panel text-xs font-semibold text-emerald-900 dark:text-amber-300 hover:scale-105 transition"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>

          {authenticated ? (
            <button
              onClick={() => setActiveView('command')}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition shadow-md"
            >
              Enter Dashboard ({profile?.plan?.toUpperCase()})
            </button>
          ) : (
            <>
              <button
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-emerald-950 dark:text-slate-100 glass-panel hover:border-emerald-500 transition"
              >
                Login
              </button>
              <button
                onClick={handleLaunchDashboard}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition shadow-md"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mission Control</span>
                <span className="sm:hidden">Enter</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Hero Copy */}
      <main className="relative z-20 px-4 sm:px-6 lg:px-12 py-8 sm:py-12 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="space-y-5 sm:space-y-6"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-panel text-xs font-mono text-emerald-900 dark:text-emerald-200">
            <span>🌦️</span>
            <span>30 Indian AWS Stations · Real-Time Telemetry Validation</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-emerald-950 dark:text-white">
            Intelligent Weather Telemetry &{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 dark:from-emerald-300 dark:via-cyan-300 dark:to-lime-300">
              Sensor Reliability
            </span>
          </h1>

          <p className="text-sm sm:text-lg text-emerald-900/85 dark:text-slate-300 max-w-2xl leading-relaxed">
            SkyGuard monitors Temperature, Barometric Pressure, and Relative Humidity streams across
            Automatic Weather Stations — distinguishing{' '}
            <strong className="text-emerald-950 dark:text-white">genuine weather fronts 🌦️</strong>{' '}
            from <strong className="text-rose-600 dark:text-rose-300">hardware faults ⚡</strong>{' '}
            using spatial-temporal consensus, predictive drift analysis, and automated data healing.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            {authenticated ? (
              <button
                onClick={handleLaunchDashboard}
                className="group inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm sm:text-base shadow-lg transition"
              >
                <span>Open Mission Control</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
            ) : (
              <>
                <button
                  onClick={signInWithGoogle}
                  className="inline-flex items-center gap-2.5 px-5 sm:px-6 py-3.5 rounded-xl bg-white text-slate-900 border border-emerald-200 font-semibold text-sm sm:text-base shadow-md hover:bg-emerald-50 transition float-hover"
                >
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
                </button>

                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="group inline-flex items-center gap-2.5 px-5 sm:px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm sm:text-base shadow-lg transition float-hover"
                >
                  <Lock className="w-4 h-4" />
                  <span>Operator Login / Register</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </>
            )}
          </div>

          {!authenticated && (
            <div className="text-xs font-mono text-emerald-800 dark:text-amber-300 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                Access Control: Login & select your Free or Pro tier to enter Mission Control.
              </span>
            </div>
          )}

          {/* 4 Core Engineering Pillars (Clean, non-AI-hyped copy) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
            {[
              { title: 'Ensemble Scoring', desc: 'Seasonal MAD, physics & outlier checks', icon: Activity },
              { title: 'Spatial Consensus', desc: 'Event vs. fault 5-neighbor judge', icon: Radio },
              { title: 'Sensor Health', desc: 'Theil-Sen drift & CUSUM forecast', icon: ShieldCheck },
              { title: 'Auto-Healing', desc: 'Virtual imputation & attribution', icon: CloudSun }
            ].map((item) => (
              <div
                key={item.title}
                className="glass-panel float-hover rounded-xl p-3.5"
              >
                <item.icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mb-1.5" />
                <div className="text-xs font-bold text-emerald-950 dark:text-white">{item.title}</div>
                <div className="text-[11px] text-emerald-800/80 dark:text-slate-400 leading-snug mt-0.5">
                  {item.desc}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </main>

      <footer className="relative z-20 px-4 sm:px-6 lg:px-12 pb-5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-800/80 dark:text-slate-400 font-mono">
        <span>Weather data by Open-Meteo.com · Ministry of Earth Sciences (SIH26073)</span>
        <span>Protected Meteorological Telemetry Platform</span>
      </footer>
    </div>
  );
}
