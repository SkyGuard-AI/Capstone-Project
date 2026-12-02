import React, { useEffect, useRef, useState } from 'react';
import { Crown, Download, X } from 'lucide-react';
import { useAuthStore } from './stores/authStore.js';
import { useSkyguardStore } from './stores/skyguardStore.js';
import { useThemeStore } from './stores/themeStore.js';
import Navbar from './components/Navbar.jsx';
import LandingHero from './components/LandingHero.jsx';
import CommandCenter from './components/CommandCenter.jsx';
import MaintenanceBoard from './components/MaintenanceBoard.jsx';
import AnomalyLab from './components/AnomalyLab.jsx';
import ReplayView from './components/ReplayView.jsx';
import PricingView from './components/PricingView.jsx';
import AuthModal from './components/AuthModal.jsx';
import PaymentModal from './components/PaymentModal.jsx';
import GeminiCopilot from './components/GeminiCopilot.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AddStationModal from './components/AddStationModal.jsx';
import StationDetailDrawer from './components/StationDetailDrawer.jsx';
import { downloadReceiptFile } from './lib/receiptDownload.js';

export default function App() {
  const {
    initSession,
    authenticated,
    token,
    needsTierSelection,
    justUpgradedBanner,
    dismissUpgradedBanner,
    lastReceipt,
    profile
  } = useAuthStore();
  const {
    activeView,
    setActiveView,
    fetchStations,
    fetchAnomalies,
    fetchGeminiStatus,
    connectStream,
    disconnectStream
  } = useSkyguardStore();
  useThemeStore();

  const [globalAddCityOpen, setGlobalAddCityOpen] = useState(false);
  const prevAuthRef = useRef(false);

  useEffect(() => {
    initSession();
  }, [initSession]);

  useEffect(() => {
    if (authenticated && !prevAuthRef.current && activeView === 'landing') {
      setActiveView('command');
    }
    prevAuthRef.current = authenticated;
  }, [authenticated, activeView, setActiveView]);

  useEffect(() => {
    if (!authenticated || !token) {
      disconnectStream();
      return;
    }

    fetchStations();
    fetchAnomalies();
    fetchGeminiStatus();
    connectStream(token);

    return () => disconnectStream();
  }, [
    authenticated,
    token,
    fetchStations,
    fetchAnomalies,
    fetchGeminiStatus,
    connectStream,
    disconnectStream
  ]);

  const renderProtectedView = () => {
    switch (activeView) {
      case 'command':
        return <CommandCenter />;
      case 'maintenance':
        return <MaintenanceBoard />;
      case 'lab':
        return <AnomalyLab />;
      case 'replay':
        return <ReplayView />;
      case 'pricing':
        return <PricingView />;
      default:
        return <CommandCenter />;
    }
  };

  return (
    <div className="relative min-h-screen neon-grid-bg text-emerald-950 dark:text-slate-100 flex flex-col">
      {activeView !== 'landing' && (
        <div className="pointer-events-none fixed inset-0 dashboard-watermark z-0" />
      )}

      {activeView !== 'landing' && (
        <Navbar onOpenAddCity={() => setGlobalAddCityOpen(true)} />
      )}

      {authenticated && !needsTierSelection && justUpgradedBanner && activeView !== 'landing' && (
        <div className="relative z-20 mx-4 lg:mx-6 mt-3 px-4 py-2.5 rounded-xl glass-panel border border-emerald-500/40 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-emerald-950 dark:text-emerald-100">
            <Crown className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
            <span>
              <strong className="uppercase text-emerald-700 dark:text-emerald-300">
                {justUpgradedBanner} Access Unlocked
              </strong>{' '}
              — All Predictive Maintenance, Telemetry Healing, and Benchmark features are now active.
            </span>
          </div>
          <div className="flex items-center gap-2">
            {lastReceipt && (
              <button
                onClick={() => downloadReceiptFile(lastReceipt, profile)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-mono hover:bg-emerald-500"
              >
                <Download className="w-3 h-3" />
                <span>Save Receipt</span>
              </button>
            )}
            <button
              onClick={dismissUpgradedBanner}
              className="p-1 text-emerald-800 dark:text-slate-400 hover:text-emerald-950 dark:hover:text-white"
              title="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main content without z-index trap so root-level drawers always render cleanly above Navbar */}
      <main className="flex-1">
        {activeView === 'landing' ? (
          <LandingHero />
        ) : (
          <ProtectedRoute>{renderProtectedView()}</ProtectedRoute>
        )}
      </main>

      <StationDetailDrawer />
      <AuthModal />
      <PaymentModal />
      <AddStationModal open={globalAddCityOpen} onClose={() => setGlobalAddCityOpen(false)} />
      {authenticated && !needsTierSelection && <GeminiCopilot />}
    </div>
  );
}
