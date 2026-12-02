import React, { useState } from 'react';
import { X, MapPin, Plus } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { useSkyguardStore } from '../stores/skyguardStore.js';

export default function AddStationModal({ open, onClose }) {
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { fetchStations, selectStation } = useSkyguardStore();

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/api/stations', {
        method: 'POST',
        body: JSON.stringify({ city: city.trim() })
      });
      await fetchStations();
      if (data?.station?.id) {
        await selectStation(data.station.id);
      }
      setCity('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="relative w-full max-w-md glass-panel glow-ribbon rounded-2xl p-6">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-emerald-800 dark:text-slate-400 hover:text-rose-500"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <MapPin className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h3 className="font-display text-lg font-bold text-emerald-950 dark:text-white">
            Add AWS Station via Open-Meteo
          </h3>
        </div>
        <p className="text-xs text-emerald-800/80 dark:text-slate-400 mb-4">
          Enter any Indian city name. SkyGuard resolves lat/lng/elevation via the Open-Meteo
          Geocoding API and automatically recomputes Haversine spatial neighbors.
        </p>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            placeholder="e.g., Varanasi, Surat, Coimbatore..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-space-950/80 border border-emerald-500/30 text-sm text-emerald-950 dark:text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm hover:bg-emerald-500 transition shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>{loading ? 'Geocoding & Computing Neighbors...' : 'Deploy Station'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
