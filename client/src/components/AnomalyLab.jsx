import React, { useState } from 'react';
import { FlaskConical, Play, Award, Zap, Flame, PauseCircle, TrendingUp, WifiOff } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import ProGate from './ProGate.jsx';

const SCENARIOS = [
  {
    id: 'spike',
    label: '⚡ 55°C Extreme Spike',
    desc: 'Single-station +34°C jump with 98% RH (classic fault vs physics break).',
    icon: Zap
  },
  {
    id: 'heatwave',
    label: '🌦️ 5-Station Heatwave',
    desc: 'Shifts target + 5 nearest neighbors by +9.5°C. AI-2 must classify REAL EVENT.',
    icon: Flame
  },
  {
    id: 'frozen',
    label: '❄️ Frozen Flatline',
    desc: 'Repeats identical telemetry 10 times; zero-variance fault-shape triggers.',
    icon: PauseCircle
  },
  {
    id: 'drift',
    label: '📈 Progressive Drift',
    desc: 'Injects 14-day +0.11°C/day drift; updates AI-3 Maintenance Board.',
    icon: TrendingUp
  },
  {
    id: 'dropout',
    label: '☁️ Comms Dropout',
    desc: 'Simulates missing sensor channels / telemetry transmission gap.',
    icon: WifiOff
  }
];

export default function AnomalyLab() {
  const { stations, injectFault, runBenchmark, benchmarkResult, selectStation, setActiveView } =
    useSkyguardStore();

  const [stationId, setStationId] = useState('aws-ludhiana');
  const [scenario, setScenario] = useState('spike');
  const [running, setRunning] = useState(false);
  const [benchLoading, setBenchLoading] = useState(false);
  const [lastOutcome, setLastOutcome] = useState(null);

  const handleInject = async () => {
    setRunning(true);
    try {
      const res = await injectFault({
        stationId,
        scenario,
        params: scenario === 'spike' ? { temperature_c: 55, humidity_pct: 98, pressure_hpa: 1003 } : {}
      });
      setLastOutcome(res);
    } finally {
      setRunning(false);
    }
  };

  const handleBenchmark = async () => {
    setBenchLoading(true);
    try {
      await runBenchmark();
    } finally {
      setBenchLoading(false);
    }
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-emerald-950 dark:text-white flex items-center gap-2.5">
          <FlaskConical className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>Anomaly Injection Lab & 100-Case Benchmark</span>
        </h1>
        <p className="text-xs text-emerald-800/80 dark:text-slate-400 mt-1">
          Evaluate SkyGuard AI on controlled faults & meteorological fronts, or benchmark 100 labelled cases.
        </p>
      </div>

      <ProGate
        feature="Anomaly Injection Lab & Accuracy Benchmark"
        description="Test spike, frozen, drift, dropout, and multi-station heatwave scenarios live on the SSE stream and generate Precision/Recall/F1 metrics."
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scenario Injector */}
          <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-emerald-950 dark:text-white">
                Controlled Scenario Injector
              </h2>
              <select
                value={stationId}
                onChange={(e) => setStationId(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 rounded-xl bg-white dark:bg-space-950 border border-emerald-500/30 text-xs font-mono text-emerald-950 dark:text-white focus:border-emerald-500 focus:outline-none"
              >
                {stations.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.state})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SCENARIOS.map((sc) => {
                const Icon = sc.icon;
                const active = scenario === sc.id;
                return (
                  <button
                    key={sc.id}
                    onClick={() => setScenario(sc.id)}
                    className={`text-left p-3.5 rounded-xl border transition float-hover ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/15 shadow-sm'
                        : 'glass-card hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                      <span className="text-xs font-bold text-emerald-950 dark:text-white">
                        {sc.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800/80 dark:text-slate-400 mt-1 leading-snug">
                      {sc.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handleInject}
                disabled={running}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-xs hover:brightness-110 transition shadow-md"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{running ? 'Injecting...' : 'Inject Scenario Live'}</span>
              </button>

              <button
                onClick={() => {
                  setActiveView('command');
                  selectStation(stationId);
                }}
                className="px-4 py-2.5 rounded-xl glass-card text-xs font-semibold text-emerald-800 dark:text-cyan-200 hover:border-emerald-500/50"
              >
                View on 3D Globe →
              </button>
            </div>

            {lastOutcome && (
              <div className="p-4 rounded-xl bg-emerald-50/90 dark:bg-space-950/80 border border-emerald-500/35 space-y-2">
                <div className="text-[11px] font-mono uppercase text-emerald-700 dark:text-cyan-300 font-bold">
                  Live Engine Reaction ({lastOutcome.scenario})
                </div>
                {lastOutcome.results?.map((r, i) => (
                  <div
                    key={i}
                    className="text-xs text-emerald-950 dark:text-slate-200 border-t border-emerald-500/20 pt-2"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span>{r.station_id}</span>
                      <span
                        className={
                          r.isFault
                            ? 'text-rose-600 dark:text-rose-400 font-bold'
                            : 'text-amber-600 dark:text-amber-300 font-bold'
                        }
                      >
                        {r.classification.toUpperCase()} ({(r.confidence * 100).toFixed(0)}%)
                      </span>
                    </div>
                    {r.corrected && (
                      <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-1">
                        Healed Temp: {r.corrected.temperature_c}°C (Method: {r.corrected.method})
                      </div>
                    )}
                    {r.explanation?.summary && (
                      <div className="text-[11px] text-emerald-800/80 dark:text-slate-400 mt-1">
                        {r.explanation.summary}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: 100-Case Precision / Recall Benchmark */}
          <div className="lg:col-span-5 glass-panel glow-ribbon rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-bold text-emerald-950 dark:text-white">
                100-Case Evaluation Benchmark
              </h2>
            </div>
            <p className="text-xs text-emerald-800/80 dark:text-slate-400 leading-relaxed">
              Evaluates 25 spikes, 20 physics breaks, 15 frozen flatlines, 10 comms dropouts, 15 regional heatwaves, and 15 normal readings in one sweep.
            </p>

            <button
              onClick={handleBenchmark}
              disabled={benchLoading}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition shadow-md"
            >
              {benchLoading ? 'Running 100 Cases...' : 'Run 100-Fault Accuracy Benchmark'}
            </button>

            {benchmarkResult && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="glass-card rounded-xl p-3">
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-slate-400">
                      PRECISION
                    </div>
                    <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {benchmarkResult.precision}%
                    </div>
                  </div>
                  <div className="glass-card rounded-xl p-3">
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-slate-400">
                      RECALL
                    </div>
                    <div className="text-xl font-mono font-bold text-teal-700 dark:text-cyan-300">
                      {benchmarkResult.recall}%
                    </div>
                  </div>
                  <div className="glass-card rounded-xl p-3">
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-slate-400">
                      F1 SCORE
                    </div>
                    <div className="text-xl font-mono font-bold text-emerald-950 dark:text-white">
                      {benchmarkResult.f1Score}%
                    </div>
                  </div>
                  <div className="glass-card rounded-xl p-3">
                    <div className="text-[10px] font-mono text-emerald-700 dark:text-slate-400">
                      AVG LATENCY
                    </div>
                    <div className="text-xl font-mono font-bold text-amber-600 dark:text-amber-300">
                      {benchmarkResult.avgLatencyMs} ms
                    </div>
                  </div>
                </div>

                <div className="glass-card rounded-xl p-3 space-y-1.5 text-xs font-mono">
                  <div className="text-[10px] text-emerald-700 dark:text-slate-400 uppercase mb-1">
                    Per-Class Breakdown
                  </div>
                  {Object.entries(benchmarkResult.breakdown || {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-emerald-900 dark:text-slate-300 capitalize">{k}</span>
                      <span className="text-emerald-700 dark:text-cyan-300 font-bold">
                        {v.correct}/{v.total}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </ProGate>
    </div>
  );
}
