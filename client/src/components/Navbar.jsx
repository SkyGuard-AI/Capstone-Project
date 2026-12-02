import React, { useRef, useState } from 'react';
import {
  Globe2,
  Wrench,
  FlaskConical,
  History,
  CreditCard,
  Leaf,
  Crown,
  ShieldCheck,
  Sun,
  Moon,
  Menu,
  X
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useThemeStore } from '../stores/themeStore.js';
import SkyGuardLogo from './SkyGuardLogo.jsx';
import StationSearchBar from './StationSearchBar.jsx';
import UserProfilePopover from './UserProfilePopover.jsx';

const NAV_ITEMS = [
  { id: 'command', label: 'Command Center', icon: Globe2 },
  { id: 'maintenance', label: 'Maintenance', icon: Wrench, pro: true },
  { id: 'lab', label: 'Anomaly Lab', icon: FlaskConical, pro: true },
  { id: 'replay', label: 'Replay', icon: History, pro: true },
  { id: 'pricing', label: 'Billing & Tiers', icon: CreditCard }
];

export default function Navbar({ onOpenAddCity }) {
  const {
    activeView,
    setActiveView,
    sseConnected,
    copilotOpen,
    setCopilotOpen
  } = useSkyguardStore();
  const {
    profile,
    authenticated,
    setAuthModalOpen,
    setNeedsTierSelection
  } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const avatarBtnRef = useRef(null);

  const plan = profile?.plan || 'free';
  const isPaid = plan === 'pro' || plan === 'network';

  const handleNavClick = (id) => {
    setNeedsTierSelection(false);
    setActiveView(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-emerald-500/20 px-3 sm:px-5 lg:px-6 py-2.5">
      <div className="flex items-center justify-between gap-3">
        {/* Top-Left Brand + Pro/Network Acknowledgement Tag */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => handleNavClick('landing')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="transition-transform group-hover:scale-105">
              <SkyGuardLogo size={36} />
            </div>
            <div>
              <div className="font-display font-bold text-sm sm:text-base tracking-tight text-emerald-950 dark:text-white leading-none">
                SkyGuard <span className="text-emerald-600 dark:text-emerald-400">MetOps</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                <span className="text-[10px] font-mono text-emerald-800/80 dark:text-slate-400">
                  {sseConnected ? 'LIVE TELEMETRY' : authenticated ? 'SYNCING' : 'LOCKED'}
                </span>
              </div>
            </div>
          </button>

          {authenticated && isPaid && (
            <button
              onClick={() => handleNavClick('pricing')}
              title="View active subscription & saved receipts"
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35"
            >
              <Crown className="w-3 h-3 text-amber-500 dark:text-amber-300" />
              <span>{plan === 'network' ? 'Network Enterprise' : 'Pro User'}</span>
            </button>
          )}
        </div>

        {/* Center Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500/25 dark:text-emerald-200 shadow-sm dark:border dark:border-emerald-400/40'
                    : 'text-emerald-900/80 dark:text-slate-300 hover:text-emerald-950 dark:hover:text-white hover:bg-emerald-500/10 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.pro && !isPaid && (
                  <span className="text-[9px] font-mono px-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                    PRO
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Desktop Search Bar */}
        {authenticated && (
          <div className="hidden md:block flex-1 max-w-xs xl:max-w-sm">
            <StationSearchBar onDeployCity={onOpenAddCity} />
          </div>
        )}

        {/* Right Actions: Theme Switcher + Weather Assistant (Leaf) + Plan Tag + User Popover */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Earth Mode'}
            className="p-2 rounded-xl glass-card text-emerald-800 dark:text-amber-300 hover:scale-105 transition"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {authenticated && (
            <button
              onClick={() => setCopilotOpen(!copilotOpen)}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                copilotOpen
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/20'
              }`}
              title="Toggle Weather Assistant"
            >
              <Leaf className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300" />
              <span className="hidden xl:inline">Assistant</span>
            </button>
          )}

          {authenticated && (
            <button
              onClick={() => handleNavClick('pricing')}
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-mono font-bold uppercase border transition ${
                isPaid
                  ? 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-emerald-500/35'
                  : 'bg-emerald-100/80 dark:bg-slate-800 text-emerald-900 dark:text-slate-200 border-emerald-300 dark:border-slate-600'
              }`}
            >
              {isPaid && <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-300" />}
              <span>
                {plan === 'network' ? 'Network' : plan === 'pro' ? 'Pro Access' : 'Free'}
              </span>
            </button>
          )}

          {authenticated ? (
            <button
              ref={avatarBtnRef}
              onClick={() => setProfileMenuOpen(!profileMenuOpen)}
              title="Open operator profile & avatar settings"
              className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl glass-card border border-emerald-500/25 hover:border-emerald-500/60 transition"
            >
              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center text-base">
                {profile?.avatar || '🌍'}
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-emerald-950 dark:text-slate-100 max-w-[96px] truncate">
                {profile?.name?.split(' ')[0] || 'Operator'}
              </span>
            </button>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition shadow-sm"
            >
              Login
            </button>
          )}

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-xl glass-card text-emerald-900 dark:text-white"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      {authenticated && (
        <div className="md:hidden mt-2.5">
          <StationSearchBar onDeployCity={onOpenAddCity} />
        </div>
      )}

      {/* Mobile Collapsible Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden mt-3 pt-3 border-t border-emerald-500/20 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'glass-card text-emerald-950 dark:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            {authenticated && (
              <button
                onClick={() => {
                  setCopilotOpen(!copilotOpen);
                  setMobileMenuOpen(false);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-xl glass-card text-xs font-semibold text-emerald-900 dark:text-emerald-200"
              >
                <Leaf className="w-3.5 h-3.5 text-emerald-600" />
                <span>Weather Assistant</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top-Right Squarish User Profile & Emoticon Popover */}
      <UserProfilePopover
        open={profileMenuOpen}
        onClose={() => setProfileMenuOpen(false)}
        anchorRef={avatarBtnRef}
      />
    </header>
  );
}
