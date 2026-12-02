import React, { useEffect } from 'react';
import { Wrench, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { useAuthStore } from '../stores/authStore.js';
import ProGate from './ProGate.jsx';

export default function MaintenanceBoard() {
  const { maintenanceQueue, fetchMaintenanceQueue, selectStation, setActiveView } =
    useSkyguardStore();
  const isPro = useAuthStore((s) => s.isPro());

  useEffect(() => {
    if (isPro) fetchMaintenanceQueue();
  }, [isPro, fetchMaintenanceQueue]);

  const rows =
    maintenanceQueue.length > 0
      ? maintenanceQueue.slice(0, 24)
      : [
          {
            station_id: 'aws-patiala',
            station_name: 'Patiala AWS',
            state: 'Punjab',
            sensor: 'temperature',
            health_score: 31.4,
            drift_slope: 0.086,
            cusum_score: 4.1,
            days_to_maintenance: 6,
            uncertainty_band: { min_days: 5, max_days: 8 },
            status: 'maintenance_due'
          },
          {
            station_id: 'aws-jaipur',
            station_name: 'Jaipur AWS',
            state: 'Rajasthan',
            sensor: 'humidity',
            health_score: 64.2,
            drift_slope: 0.38,
            cusum_score: 2.3,
            days_to_maintenance: 12,
            uncertainty_band: { min_days: 9, max_days: 15 },
            status: 'watch'
          }
        ];

  return (
    <div className="p-3 sm:p-4 lg:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-emerald-950 dark:text-white flex items-center gap-2.5">
            <Wrench className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>Predictive Maintenance Board</span>
          </h1>
          <p className="text-xs text-emerald-800/80 dark:text-slate-400 mt-1">
            Theil-Sen median pairwise drift slope + two-sided CUSUM over spatial-consensus residuals.
          </p>
        </div>
        {isPro && (
          <button
            onClick={fetchMaintenanceQueue}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-card text-xs font-mono text-emerald-800 dark:text-cyan-300 hover:border-emerald-500/50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Recompute Health</span>
          </button>
        )}
      </div>

      <ProGate
        feature="Predictive Maintenance & Recalibration Timeline"
        description="Track sensor drift rates (°C/day), CUSUM level shifts, health scores, and projected days until recalibration across all 30 stations."
      >
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-emerald-500/20 text-[11px] font-mono uppercase text-emerald-800 dark:text-slate-400 bg-emerald-50/70 dark:bg-space-950/60">
                  <th className="py-3 px-4">Station</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Health Score</th>
                  <th className="py-3 px-4">Theil-Sen Drift</th>
                  <th className="py-3 px-4">CUSUM</th>
                  <th className="py-3 px-4">Days to Recalibration</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/15 text-xs">
                {rows.map((row) => {
                  const color =
                    row.health_score < 45
                      ? 'bg-rose-500'
                      : row.health_score < 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                  return (
                    <tr
                      key={`${row.station_id}-${row.sensor}`}
                      onClick={() => {
                        setActiveView('command');
                        selectStation(row.station_id);
                      }}
                      className="hover:bg-emerald-500/10 dark:hover:bg-white/5 cursor-pointer transition"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-emerald-950 dark:text-white">
                          {row.station_name}
                        </div>
                        <div className="text-[11px] text-emerald-700/80 dark:text-slate-400">
                          {row.state}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono uppercase text-emerald-700 dark:text-cyan-300 font-semibold">
                        {row.sensor}
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <div className="flex items-center gap-2.5">
                          <div className="flex-1 h-2 rounded-full bg-emerald-200/70 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${color}`}
                              style={{ width: `${Math.min(100, row.health_score)}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-emerald-950 dark:text-white w-12 text-right">
                            {Math.round(row.health_score)}/100
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-emerald-900 dark:text-slate-200">
                        {row.drift_slope >= 0 ? '+' : ''}
                        {row.drift_slope}/day
                      </td>
                      <td className="py-3 px-4 font-mono text-emerald-800 dark:text-slate-300">
                        {row.cusum_score}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        <span className="text-emerald-950 dark:text-white font-semibold">
                          {row.days_to_maintenance}d
                        </span>
                        {row.uncertainty_band && (
                          <span className="text-emerald-700/70 dark:text-slate-400 ml-1.5 text-[10px]">
                            ({row.uncertainty_band.min_days}–{row.uncertainty_band.max_days}d)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {row.status === 'maintenance_due' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-mono text-[10px] uppercase">
                            <AlertCircle className="w-3 h-3" /> Recalibrate
                          </span>
                        ) : row.status === 'watch' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40 font-mono text-[10px] uppercase">
                            Watch
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[10px] uppercase">
                            <CheckCircle2 className="w-3 h-3" /> Healthy
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </ProGate>
    </div>
  );
}
