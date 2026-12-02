import React, { useState } from 'react';
import {
  X,
  CheckCircle,
  XCircle,
  Sparkles,
  Activity,
  Thermometer,
  Gauge,
  Droplets,
  ShieldAlert
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell
} from 'recharts';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useAuthStore } from '../stores/authStore.js';
import { useThemeStore } from '../stores/themeStore.js';
import { apiFetch } from '../lib/api.js';
import ProGate from './ProGate.jsx';

function HealthRing({ sensor, score, days, slope }) {
  const color = score >= 75 ? '#10b981' : score >= 45 ? '#f59e0b' : '#ef4444';
  const r = 24;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, score)) / 100) * c;

  return (
    <div className="glass-card rounded-xl p-3 flex items-center gap-3">
      <svg className="w-14 h-14 -rotate-90 shrink-0" viewBox="0 0 60 60">
        <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(16,185,129,0.18)" strokeWidth="5" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div>
        <div className="text-[11px] font-mono uppercase text-emerald-700 dark:text-slate-400">
          {sensor}
        </div>
        <div className="text-base font-bold font-mono text-emerald-950 dark:text-white">
          {Math.round(score)}/100
        </div>
        <div className="text-[10px] font-mono text-emerald-800/75 dark:text-slate-400">
          Drift {slope >= 0 ? '+' : ''}
          {slope}/d · ~{days}d left
        </div>
      </div>
    </div>
  );
}

export default function StationDetailDrawer() {
  const {
    selectedStationId,
    stationDetail,
    stationReadings,
    anomalies,
    selectStation,
    submitAnomalyFeedback
  } = useSkyguardStore();
  const isPro = useAuthStore((s) => s.isPro());
  const theme = useThemeStore((s) => s.theme);
  const isLight = theme === 'light';

  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  React.useEffect(() => {
    if (!selectedStationId) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAiReport(null);
        selectStation(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStationId, selectStation]);

  if (!selectedStationId || !stationDetail) return null;

  const { station, neighbors = [], health = [], detector_weights: weights = {} } = stationDetail;
  const stationAnomalies = anomalies.filter((a) => a.station_id === station.id);
  const latestAnomaly = stationAnomalies[0] || null;

  const chartData = stationReadings.slice(-36).map((r) => ({
    time: new Date(r.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    rawTemp: r.temperature_c,
    healedTemp: r.corrected_json?.temperature_c ?? r.temperature_c
  }));

  const shapBars = latestAnomaly?.explanation_json?.variable_attribution || [
    { variable: 'Temperature', share_pct: 68 },
    { variable: 'Humidity', share_pct: 22 },
    { variable: 'Pressure', share_pct: 10 }
  ];

  const handleFeedback = async (anomalyId, status) => {
    const res = await submitAnomalyFeedback(anomalyId, status);
    setFeedbackMsg(
      status === 'false_alarm'
        ? `False alarm logged — voting detector weights scaled ×0.9 & threshold adapted.`
        : `Fault confirmed — detector weights reinforced ×1.05.`
    );
    setTimeout(() => setFeedbackMsg(null), 5000);
    return res;
  };

  const handleAskGemini = async () => {
    if (!latestAnomaly) return;
    setAiLoading(true);
    try {
      const data = await apiFetch(`/api/ai/analyze-anomaly/${latestAnomaly.id}`, {
        method: 'POST'
      });
      setAiReport(data);
    } catch (err) {
      setAiReport({ text: `Unable to fetch analysis: ${err.message}`, model: 'error' });
    } finally {
      setAiLoading(false);
    }
  };

  const tooltipStyle = {
    backgroundColor: isLight ? '#ffffff' : '#071612',
    borderColor: isLight ? 'rgba(22,163,74,0.35)' : 'rgba(52,211,153,0.35)',
    color: isLight ? '#0f2e1d' : '#ecfdf5',
    fontSize: '11px',
    borderRadius: '10px'
  };

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      {/* Clicking dimmed backdrop closes drawer cleanly */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={() => {
          setAiReport(null);
          selectStation(null);
        }}
      />

      <div className="relative z-10 w-full sm:max-w-2xl h-full glass-panel border-l border-emerald-500/35 shadow-2xl flex flex-col">
        {/* Sticky Drawer Header with Visible Close Controls */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-emerald-500/20 shrink-0">
          <div className="min-w-0 pr-3">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-emerald-950 dark:text-white truncate">
                {station.name}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/35 shrink-0">
                {station.status}
              </span>
            </div>
            <div className="text-[11px] font-mono text-emerald-700/80 dark:text-slate-400 mt-0.5 truncate">
              {station.state} · {station.lat.toFixed(2)}°N, {station.lng.toFixed(2)}°E · Elev{' '}
              {station.elevation_m}m
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAiReport(null);
              selectStation(null);
            }}
            aria-label="Close station panel"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card border border-emerald-500/30 text-xs font-semibold text-emerald-900 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* Current KPIs */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="glass-card rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-slate-400">
              <Thermometer className="w-3.5 h-3.5 text-emerald-600 dark:text-cyan-400" />
              <span>Temp</span>
            </div>
            <div className="text-lg sm:text-xl font-mono font-bold text-emerald-950 dark:text-white mt-1">
              {station.last_reading?.temperature_c != null
                ? `${station.last_reading.temperature_c.toFixed(1)}°C`
                : 'GAP'}
            </div>
            {isPro && station.last_reading?.corrected_json && (
              <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 font-semibold">
                Healed: {station.last_reading.corrected_json.temperature_c}°C
              </div>
            )}
          </div>

          <div className="glass-card rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Pressure</span>
            </div>
            <div className="text-lg sm:text-xl font-mono font-bold text-emerald-950 dark:text-white mt-1">
              {station.last_reading?.pressure_hpa != null
                ? `${station.last_reading.pressure_hpa.toFixed(0)} hPa`
                : '--'}
            </div>
          </div>

          <div className="glass-card rounded-xl p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-slate-400">
              <Droplets className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Humidity</span>
            </div>
            <div className="text-lg sm:text-xl font-mono font-bold text-emerald-950 dark:text-white mt-1">
              {station.last_reading?.humidity_pct != null
                ? `${station.last_reading.humidity_pct.toFixed(0)}%`
                : '--'}
            </div>
          </div>
        </div>

        {/* Live Temperature Chart */}
        <div className="glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-xs sm:text-sm font-semibold text-emerald-950 dark:text-white">
                Temperature Stream {isPro ? '(Raw vs Self-Healed)' : '(Raw Stream)'}
              </h3>
            </div>
            <span className="text-[10px] font-mono text-emerald-700/80 dark:text-slate-400">
              36 samples
            </span>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid
                  stroke={isLight ? 'rgba(22,163,74,0.12)' : 'rgba(148,163,184,0.12)'}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="time"
                  stroke={isLight ? '#166534' : '#64748b'}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  stroke={isLight ? '#166534' : '#64748b'}
                  tick={{ fontSize: 10 }}
                  domain={['auto', 'auto']}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="rawTemp"
                  name="Raw °C"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={false}
                />
                {isPro && (
                  <Line
                    type="monotone"
                    dataKey="healedTemp"
                    name="Self-Healed °C"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Latest Anomaly Explainability + Feedback */}
        {latestAnomaly && (
          <div className="glass-card glow-ribbon rounded-2xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <span className="text-sm font-bold text-emerald-950 dark:text-white">
                  ⚡ Incident: {latestAnomaly.root_cause.toUpperCase()}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-rose-500/15 text-rose-700 dark:text-rose-200 border border-rose-500/35">
                Confidence {(latestAnomaly.confidence * 100).toFixed(0)}% · {latestAnomaly.severity}
              </span>
            </div>

            <p className="text-xs text-emerald-950 dark:text-slate-200 leading-relaxed bg-emerald-50/80 dark:bg-space-950/60 p-3 rounded-xl border border-emerald-500/20">
              {latestAnomaly.explanation_json?.summary}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleFeedback(latestAnomaly.id, 'confirmed')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs font-medium text-emerald-800 dark:text-emerald-200 hover:bg-emerald-500/25"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Confirm Fault</span>
                </button>
                <button
                  onClick={() => handleFeedback(latestAnomaly.id, 'false_alarm')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-500/25"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Mark False Alarm</span>
                </button>
              </div>

              <button
                onClick={handleAskGemini}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{aiLoading ? 'Analyzing...' : 'Detailed Station Brief'}</span>
              </button>
            </div>

            {feedbackMsg && (
              <div className="text-[11px] font-mono text-emerald-800 dark:text-cyan-300 bg-emerald-500/15 border border-emerald-500/35 px-3 py-2 rounded-lg">
                {feedbackMsg}
              </div>
            )}

            {aiReport && (
              <div className="p-3.5 rounded-xl bg-emerald-50/90 dark:bg-space-950/75 border border-emerald-500/35 text-xs text-emerald-950 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 uppercase mb-1.5 font-bold">
                  Station Diagnostic Report
                </div>
                {aiReport.text}
              </div>
            )}

            <ProGate
              feature="Full SHAP-Style Variable Attribution"
              description="Upgrade to Pro to inspect leave-one-out SHAP contribution bars and self-healed virtual sensor imputation."
            >
              <div>
                <div className="text-xs font-mono text-emerald-700 dark:text-slate-400 mb-2">
                  SHAP Leave-One-Out Attribution (% Confidence Drop)
                </div>
                <div className="h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shapBars} layout="vertical">
                      <XAxis
                        type="number"
                        domain={[0, 100]}
                        stroke={isLight ? '#166534' : '#64748b'}
                        tick={{ fontSize: 10 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="variable"
                        stroke={isLight ? '#0f2e1d' : '#cbd5e1'}
                        tick={{ fontSize: 11 }}
                        width={85}
                      />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="share_pct" name="Attribution %" radius={[0, 6, 6, 0]}>
                        {shapBars.map((_, i) => (
                          <Cell
                            key={i}
                            fill={i === 0 ? '#ef4444' : i === 1 ? '#f59e0b' : '#10b981'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </ProGate>
          </div>
        )}

        {/* Adaptive Detector Weights */}
        <div className="glass-card rounded-2xl p-4">
          <h4 className="text-xs font-mono uppercase text-emerald-700 dark:text-slate-400 mb-3">
            Per-Station Adaptive Detector Weights
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {Object.entries(weights).map(([name, val]) => (
              <div
                key={name}
                className="bg-white/75 dark:bg-space-950/60 rounded-lg p-2.5 border border-emerald-500/20"
              >
                <div className="text-[10px] font-mono text-emerald-700 dark:text-slate-400 truncate">
                  {name}
                </div>
                <div className="text-sm font-mono font-bold text-emerald-800 dark:text-cyan-300 mt-0.5">
                  {(Number(val) * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Sensor Health Rings */}
        <div>
          <h4 className="text-xs font-mono uppercase text-emerald-700 dark:text-slate-400 mb-2.5">
            Sensor Health & Drift Forecast
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {health.map((h) => (
              <HealthRing
                key={h.sensor}
                sensor={h.sensor}
                score={h.health_score}
                days={h.days_to_maintenance}
                slope={h.drift_slope}
              />
            ))}
          </div>
        </div>

        {/* Spatial Neighbors */}
        <div className="glass-card rounded-2xl p-4">
          <h4 className="text-xs font-mono uppercase text-emerald-700 dark:text-slate-400 mb-2.5">
            Spatial Consensus Neighbors ({neighbors.length} Haversine Stations)
          </h4>
          <div className="space-y-1.5">
            {neighbors.map((n) => (
              <div
                key={n.neighbor_id}
                className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-white/75 dark:bg-space-950/50 border border-emerald-500/15"
              >
                <span className="text-emerald-950 dark:text-slate-200 font-medium">{n.name}</span>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-emerald-700/75 dark:text-slate-400">{n.distance_km} km</span>
                  <span className="text-emerald-700 dark:text-cyan-300 font-semibold">
                    {n.last_reading?.temperature_c != null
                      ? `${n.last_reading.temperature_c.toFixed(1)}°C`
                      : '--'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
