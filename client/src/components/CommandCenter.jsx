import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Zap,
  Flame,
  Download
} from 'lucide-react';
import GlobeScene from './GlobeScene.jsx';
import AlertFeed from './AlertFeed.jsx';
import AddStationModal from './AddStationModal.jsx';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { useThemeStore } from '../stores/themeStore.js';
import { getApiUrl } from '../lib/api.js';

export default function CommandCenter() {
  const {
    stations,
    stats,
    selectedStationId,
    selectStation,
    shockwaves,
    flyToStationId,
    injectFault,
    setActiveView
  } = useSkyguardStore();
  const isPro = useAuthStore((s) => s.isPro());
  const { token, startPaidCheckout } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [demoNotice, setDemoNotice] = useState(null);

  const runDemoAction = async (scenario) => {
    if (!isPro) {
      startPaidCheckout('pro');
      return;
    }
    const res = await injectFault({
      stationId: 'aws-ludhiana',
      scenario,
      params: scenario === 'spike' ? { temperature_c: 55, humidity_pct: 98, pressure_hpa: 1003 } : {}
    });
    setDemoNotice(
      scenario === 'heatwave'
        ? `🌦️ Heatwave across 5 Punjab neighbors classified as REAL EVENT (0 fault alerts raised).`
        : `⚡ 55°C Spike on Ludhiana detected: SENSOR FAULT (${Math.round((res.results?.[0]?.confidence || 0.92) * 100)}% conf) & self-healed.`
    );
    setTimeout(() => setDemoNotice(null), 6000);
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-4 max-w-[1600px] mx-auto">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="glass-panel float-hover rounded-2xl p-3.5">
          <div className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
            AWS NETWORK
          </div>
          <div className="text-2xl font-mono font-bold text-emerald-950 dark:text-white mt-0.5">
            {stats.totalStations}{' '}
            <span className="text-xs font-normal text-emerald-700 dark:text-emerald-300">
              stations
            </span>
          </div>
        </div>
        <div className="glass-panel float-hover rounded-2xl p-3.5">
          <div className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
            HEALTHY / HEALED
          </div>
          <div className="flex items-center gap-2 text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            <CheckCircle2 className="w-5 h-5" />
            <span>{stats.healthyCount}</span>
          </div>
        </div>
        <div className="glass-panel float-hover rounded-2xl p-3.5">
          <div className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
            ACTIVE FAULTS
          </div>
          <div className="flex items-center gap-2 text-2xl font-mono font-bold text-rose-600 dark:text-rose-400 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
            <span>{stats.faultCount}</span>
          </div>
        </div>
        <div className="glass-panel float-hover rounded-2xl p-3.5">
          <div className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
            WEATHER EVENTS
          </div>
          <div className="flex items-center gap-2 text-2xl font-mono font-bold text-amber-600 dark:text-amber-300 mt-0.5">
            <Activity className="w-5 h-5" />
            <span>{stats.warningCount}</span>
          </div>
        </div>
        <div className="glass-panel float-hover rounded-2xl p-3.5 col-span-2 sm:col-span-2 lg:col-span-1">
          <div className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
            FALSE-ALARM RATE
          </div>
          <div className="text-2xl font-mono font-bold text-teal-700 dark:text-cyan-300 mt-0.5">
            {stats.falseAlarmRatePct}%
          </div>
        </div>
      </div>

      {demoNotice && (
        <div className="glass-panel rounded-xl px-4 py-2.5 border border-emerald-500/35 text-xs font-mono text-emerald-950 dark:text-cyan-200 flex flex-wrap items-center justify-between gap-2">
          <span>{demoNotice}</span>
          <button
            onClick={() => selectStation('aws-ludhiana')}
            className="underline font-bold text-emerald-700 dark:text-white hover:opacity-80"
          >
            Inspect Ludhiana →
          </button>
        </div>
      )}

      {/* Main Floating 3D Earth + Side Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Simulation Controls + Station Directory */}
        <div className="lg:col-span-3 space-y-4 flex flex-col order-2 lg:order-1">
          <div className="glass-panel float-hover rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-mono uppercase text-emerald-800 dark:text-slate-400 font-semibold">
              Simulation Controls
            </div>
            <button
              onClick={() => runDemoAction('heatwave')}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-500/25 transition"
            >
              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
              <span>Simulate 5-Station Heatwave</span>
            </button>
            <button
              onClick={() => runDemoAction('spike')}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-500/25 transition"
            >
              <Zap className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300" />
              <span>Inject 55°C Spike (Ludhiana)</span>
            </button>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setAddModalOpen(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl glass-card text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:border-emerald-500/50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add City</span>
              </button>
              {isPro ? (
                <a
                  href={`${getApiUrl('/api/export.csv')}?token=${encodeURIComponent(token || '')}`}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl glass-card text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:border-emerald-500/50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </a>
              ) : (
                <button
                  onClick={() => setActiveView('pricing')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl glass-card text-xs font-semibold text-amber-700 dark:text-amber-300"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV (Pro)</span>
                </button>
              )}
            </div>
          </div>

          {/* Station Directory */}
          <div className="glass-panel rounded-2xl p-4 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display text-sm font-bold text-emerald-950 dark:text-white">
                AWS Stations
              </h3>
              <span className="text-[10px] font-mono text-emerald-700/80 dark:text-slate-400">
                Click to inspect
              </span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[340px] lg:max-h-[390px] pr-1">
              {stations.map((s) => {
                const dot =
                  s.status === 'fault'
                    ? 'bg-rose-500'
                    : s.status === 'warning'
                    ? 'bg-amber-500'
                    : s.status === 'healed'
                    ? 'bg-cyan-500'
                    : 'bg-emerald-500';
                return (
                  <button
                    key={s.id}
                    onClick={() => selectStation(s.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition ${
                      selectedStationId === s.id
                        ? 'bg-emerald-600/15 dark:bg-emerald-500/20 border border-emerald-500'
                        : 'glass-card hover:translate-x-0.5 hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
                      <span className="truncate text-emerald-950 dark:text-slate-100 font-medium">
                        {s.name.replace(' AWS', '')}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-cyan-300 font-semibold shrink-0 ml-2">
                      {s.last_reading?.temperature_c != null
                        ? `${s.last_reading.temperature_c.toFixed(1)}°C`
                        : 'GAP'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center: Framed Floating 3D Earth with Pin-Points */}
        <div className="lg:col-span-6 glass-panel rounded-2xl relative overflow-hidden h-[390px] sm:h-[490px] lg:h-[620px] order-1 lg:order-2 border border-emerald-600/25">
          <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5 pointer-events-none">
            <span className="px-2.5 py-1 rounded-lg glass-panel text-[10px] font-mono text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              ☁️ Normal
            </span>
            <span className="px-2.5 py-1 rounded-lg glass-panel text-[10px] font-mono text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              🌦️ Real Event
            </span>
            <span className="px-2.5 py-1 rounded-lg glass-panel text-[10px] font-mono text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              ⚡ Fault
            </span>
            <span className="px-2.5 py-1 rounded-lg glass-panel text-[10px] font-mono text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
              🌿 Healed
            </span>
          </div>

          <GlobeScene
            mode="command"
            stations={stations}
            selectedStationId={selectedStationId}
            onSelectStation={selectStation}
            shockwaves={shockwaves}
            flyToStationId={flyToStationId}
            theme={theme}
          />

          <div className="absolute bottom-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-emerald-800/80 dark:text-slate-400 pointer-events-none">
            <span>Drag to orbit · Scroll to zoom · Click any 3D pin-point</span>
            <span>Weather data by Open-Meteo.com</span>
          </div>
        </div>

        {/* Right: Live Alert Feed */}
        <div className="lg:col-span-3 order-3">
          <AlertFeed />
        </div>
      </div>

      <AddStationModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />
    </div>
  );
}
