import React, { useEffect, useState } from 'react';
import { History, Play, Pause, RotateCcw } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useAuthStore } from '../stores/authStore.js';
import ProGate from './ProGate.jsx';

export default function ReplayView() {
  const { replayFrames, fetchReplay } = useSkyguardStore();
  const isPro = useAuthStore((s) => s.isPro());
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (isPro) {
      fetchReplay().then((frames) => {
        if (frames.length) setFrameIdx(frames.length - 1);
      });
    }
  }, [isPro, fetchReplay]);

  useEffect(() => {
    if (!playing || replayFrames.length === 0) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1 >= replayFrames.length ? 0 : prev + 1));
    }, 650);
    return () => clearInterval(timer);
  }, [playing, replayFrames.length]);

  const currentFrame = replayFrames[frameIdx] || {
    ts: new Date().toISOString(),
    faultCount: 0,
    eventCount: 0,
    stations: []
  };

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-emerald-950 dark:text-white flex items-center gap-2.5">
          <History className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <span>🌦️ Time-Travel Telemetry Replay</span>
        </h1>
        <p className="text-xs text-emerald-800/80 dark:text-slate-400 mt-1">
          Scrub across historical network snapshots to inspect past weather fronts, faults, and self-healed values.
        </p>
      </div>

      <ProGate
        feature="Time-Travel Replay Scrubber"
        description="Scrub backward through synchronized 30-station snapshots and audit historical anomaly corrections."
      >
        <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <button
              onClick={() => setPlaying(!playing)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 shadow-sm"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? 'Pause' : 'Play Replay'}</span>
            </button>
            <button
              onClick={() => {
                setPlaying(false);
                setFrameIdx(0);
              }}
              className="p-2 rounded-xl glass-card text-emerald-800 dark:text-slate-300 hover:text-emerald-950 dark:hover:text-white"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(0, replayFrames.length - 1)}
              value={frameIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              className="flex-1 min-w-[160px] accent-emerald-600 dark:accent-emerald-400"
            />

            <div className="font-mono text-xs text-emerald-800 dark:text-cyan-300 font-semibold">
              {new Date(currentFrame.ts).toLocaleString()}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {currentFrame.stations.map((s) => (
              <div
                key={s.id}
                className={`glass-card float-hover rounded-xl p-3 border ${
                  s.is_anomaly
                    ? 'border-rose-500/50 bg-rose-500/10'
                    : s.event_type === 'real_event'
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : ''
                }`}
              >
                <div className="text-xs font-semibold text-emerald-950 dark:text-white truncate">
                  {s.name.replace(' AWS', '')}
                </div>
                <div className="text-base font-mono font-bold text-emerald-700 dark:text-cyan-300 mt-1">
                  {s.temperature_c != null ? `${s.temperature_c.toFixed(1)}°C` : 'GAP'}
                </div>
                <div className="text-[10px] font-mono text-emerald-800/75 dark:text-slate-400">
                  RH {s.humidity_pct != null ? `${s.humidity_pct.toFixed(0)}%` : '--'} ·{' '}
                  {s.pressure_hpa != null ? `${s.pressure_hpa.toFixed(0)} hPa` : '--'}
                </div>
                {s.corrected_json && (
                  <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                    Healed: {s.corrected_json.temperature_c}°C
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </ProGate>
    </div>
  );
}
