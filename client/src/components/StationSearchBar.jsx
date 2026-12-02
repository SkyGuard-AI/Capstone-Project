import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, MapPin, Plus, X, ArrowRight } from 'lucide-react';
import { useSkyguardStore } from '../stores/skyguardStore.js';
import { apiFetch } from '../lib/api.js';

export default function StationSearchBar({ onDeployCity }) {
  const { stations, selectStation, setActiveView, fetchStations } = useSkyguardStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const inputRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stations.slice(0, 6);
    return stations
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.state.toLowerCase().includes(q) ||
          s.status.toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [query, stations]);

  const handleSelect = (stationId) => {
    setActiveView('command');
    selectStation(stationId);
    setOpen(false);
    setQuery('');
  };

  const handleQuickDeployCity = async () => {
    const city = query.trim();
    if (!city || deploying) return;
    setDeploying(true);
    try {
      const data = await apiFetch('/api/stations', {
        method: 'POST',
        body: JSON.stringify({ city })
      });
      await fetchStations();
      if (data?.station?.id) {
        setActiveView('command');
        await selectStation(data.station.id);
      }
      setQuery('');
      setOpen(false);
    } catch {
      onDeployCity?.();
    } finally {
      setDeploying(false);
    }
  };

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/85 dark:bg-space-950/75 border border-emerald-500/25 dark:border-emerald-400/25 focus-within:border-emerald-500 dark:focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-emerald-500/20 shadow-sm transition">
        <Search className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search AWS station, state, or add city..."
          className="w-full bg-transparent text-xs text-emerald-950 dark:text-white placeholder:text-emerald-700/60 dark:placeholder:text-slate-400 focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-slate-400 hover:text-emerald-700 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-space-800 text-[10px] font-mono text-emerald-800 dark:text-slate-400 border border-emerald-300/60 dark:border-slate-700">
            ⌘K
          </kbd>
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-2 z-50 glass-panel rounded-2xl p-2 shadow-2xl border border-emerald-500/30 max-h-80 overflow-y-auto">
          {matches.length > 0 && (
            <div className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase text-emerald-700 dark:text-slate-400">
                {query.trim() ? 'Matching AWS Stations' : 'Quick Jump Stations'}
              </div>
              {matches.map((s) => {
                const badge =
                  s.status === 'fault'
                    ? 'text-rose-600 dark:text-rose-300'
                    : s.status === 'warning'
                    ? 'text-amber-600 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300';
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(s.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-emerald-500/10 dark:hover:bg-white/5 text-left transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className={`w-3.5 h-3.5 shrink-0 ${badge}`} />
                      <div className="truncate">
                        <span className="text-xs font-semibold text-emerald-950 dark:text-white">
                          {s.name}
                        </span>
                        <span className="text-[11px] text-emerald-700/80 dark:text-slate-400 ml-1.5">
                          · {s.state}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2 font-mono text-[11px]">
                      <span className="text-emerald-800 dark:text-cyan-300 font-semibold">
                        {s.last_reading?.temperature_c != null
                          ? `${s.last_reading.temperature_c.toFixed(1)}°C`
                          : '--'}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {query.trim().length >= 2 && (
            <button
              type="button"
              onClick={handleQuickDeployCity}
              disabled={deploying}
              className="mt-1.5 w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-900 dark:text-emerald-200 transition"
            >
              <span className="flex items-center gap-2">
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {deploying
                    ? `Geocoding "${query.trim()}"...`
                    : `Deploy new AWS station in "${query.trim()}"`}
                </span>
              </span>
              <span className="text-[10px] font-mono uppercase">Open-Meteo</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
