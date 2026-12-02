import React from 'react';
import { CheckCircle2, Radio } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';

export default function AlertFeed() {
  const { anomalies, selectStation } = useSkyguardStore();

  return (
    <div className="glass-panel rounded-2xl p-4 flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-emerald-600 dark:text-emerald-400 animate-pulse" />
          <h3 className="font-display text-sm font-bold text-emerald-950 dark:text-white">
            Live Intelligence Feed
          </h3>
        </div>
        <span className="text-[11px] font-mono text-emerald-700 dark:text-slate-400">
          {anomalies.length} events
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[540px]">
        {anomalies.length === 0 ? (
          <div className="text-center py-10 px-4">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <div className="text-xs font-medium text-emerald-900 dark:text-slate-300">
              All 30 AWS stations operating within seasonal & spatial consensus bounds.
            </div>
            <div className="text-[11px] text-emerald-700/70 dark:text-slate-500 mt-1">
              Use Quick Demo Triggers or Anomaly Lab to inject a 55°C spike or heatwave.
            </div>
          </div>
        ) : (
          anomalies.map((item) => {
            const isEvent = item.type === 'real_event';
            const badgeStyle = isEvent
              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40';

            return (
              <button
                key={item.id}
                onClick={() => selectStation(item.station_id)}
                className="w-full text-left glass-card float-hover rounded-xl p-3 hover:border-emerald-500/50 transition group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span>{isEvent ? '🌦️' : '⚡'}</span>
                    <span className="text-xs font-semibold text-emerald-950 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition">
                      {item.station_name || item.station_id}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase border ${badgeStyle}`}
                  >
                    {isEvent ? 'REAL EVENT' : item.root_cause}
                  </span>
                </div>

                <p className="text-[11px] text-emerald-900/80 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                  {item.explanation_json?.summary ||
                    `Confidence ${(item.confidence * 100).toFixed(0)}% (${item.severity})`}
                </p>

                <div className="flex items-center justify-between mt-2 text-[10px] font-mono text-emerald-700/80 dark:text-slate-400">
                  <span>
                    Conf:{' '}
                    <strong className="text-emerald-950 dark:text-slate-200">
                      {(item.confidence * 100).toFixed(0)}%
                    </strong>{' '}
                    · {item.severity.toUpperCase()}
                  </span>
                  <span
                    className={
                      item.status === 'confirmed'
                        ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                        : item.status === 'false_alarm'
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-teal-700 dark:text-cyan-300 font-semibold'
                    }
                  >
                    {item.status.replace('_', ' ')}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
