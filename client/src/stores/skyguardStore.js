import { create } from 'zustand';
import { apiFetch, getApiUrl } from '../lib/api.js';

let sseSource = null;

export const useSkyguardStore = create((set, get) => ({
  activeView: 'landing', // 'landing' | 'command' | 'maintenance' | 'lab' | 'replay' | 'pricing'
  stations: [],
  stats: {
    totalStations: 30,
    healthyCount: 30,
    faultCount: 0,
    warningCount: 0,
    healedCount: 0,
    openAnomalies: 0,
    falseAlarmRatePct: 4.2
  },
  anomalies: [],
  maintenanceQueue: [],
  selectedStationId: null,
  stationDetail: null,
  stationReadings: [],
  loadingDetail: false,
  sseConnected: false,
  shockwaves: [],
  flyToStationId: null,
  benchmarkResult: null,
  replayFrames: [],
  copilotOpen: false,
  geminiStatus: { configured: false, model: 'gemini-2.5-flash', mode: 'local-diagnostic-fallback' },

  setActiveView: (view) => set({ activeView: view }),
  setCopilotOpen: (open) => set({ copilotOpen: open }),

  resetTelemetry: () => {
    get().disconnectStream();
    set({
      activeView: 'landing',
      stations: [],
      anomalies: [],
      maintenanceQueue: [],
      selectedStationId: null,
      stationDetail: null,
      stationReadings: [],
      shockwaves: [],
      benchmarkResult: null,
      replayFrames: [],
      copilotOpen: false
    });
  },

  fetchStations: async () => {
    const data = await apiFetch('/api/stations');
    set({
      stations: data.stations || [],
      stats: data.stats || get().stats
    });
  },

  fetchAnomalies: async () => {
    const data = await apiFetch('/api/anomalies?limit=60');
    set({ anomalies: data.anomalies || [] });
  },

  fetchMaintenanceQueue: async () => {
    try {
      const data = await apiFetch('/api/health');
      set({ maintenanceQueue: data.queue || [] });
    } catch {
      // Plan-gated for free users
    }
  },

  fetchGeminiStatus: async () => {
    try {
      const status = await apiFetch('/api/ai/status');
      set({ geminiStatus: status });
    } catch {
      // ignore
    }
  },

  selectStation: async (stationId) => {
    if (!stationId) {
      set({ selectedStationId: null, stationDetail: null, stationReadings: [] });
      return;
    }
    set({ selectedStationId: stationId, flyToStationId: stationId, loadingDetail: true });
    try {
      const [detail, readingsData] = await Promise.all([
        apiFetch(`/api/stations/${stationId}`),
        apiFetch(`/api/stations/${stationId}/readings?limit=80`)
      ]);
      set({
        stationDetail: detail,
        stationReadings: readingsData.readings || [],
        loadingDetail: false
      });
    } catch {
      set({ loadingDetail: false });
    }
  },

  submitAnomalyFeedback: async (anomalyId, status) => {
    const data = await apiFetch(`/api/anomalies/${anomalyId}/feedback`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    set((state) => ({
      anomalies: state.anomalies.map((a) => (a.id === anomalyId ? data.anomaly : a)),
      stats: data.stats || state.stats,
      stationDetail:
        state.stationDetail && state.stationDetail.station?.id === data.anomaly.station_id
          ? {
              ...state.stationDetail,
              detector_weights: data.weights,
              sensitivity_offset: data.sensitivityOffset
            }
          : state.stationDetail
    }));
    await get().fetchStations();
    return data;
  },

  injectFault: async ({ stationId, scenario, params }) => {
    const data = await apiFetch('/api/lab/inject', {
      method: 'POST',
      body: JSON.stringify({ stationId, scenario, params })
    });
    await Promise.all([get().fetchStations(), get().fetchAnomalies()]);
    if (get().selectedStationId === stationId) {
      await get().selectStation(stationId);
    }
    return data;
  },

  runBenchmark: async () => {
    const data = await apiFetch('/api/lab/benchmark', { method: 'POST' });
    set({ benchmarkResult: data });
    return data;
  },

  fetchReplay: async () => {
    const data = await apiFetch('/api/lab/replay');
    set({ replayFrames: data.frames || [] });
    return data.frames || [];
  },

  triggerShockwave: (stationId, color = '#ff2e63') => {
    const station = get().stations.find((s) => s.id === stationId);
    if (!station) return;
    const wave = {
      id: `${stationId}-${Date.now()}`,
      stationId,
      lat: station.lat,
      lng: station.lng,
      color,
      createdAt: Date.now()
    };
    set((state) => ({
      shockwaves: [...state.shockwaves.slice(-5), wave],
      flyToStationId: stationId
    }));
  },

  connectStream: (token) => {
    if (sseSource || !token) return;
    const streamUrl = `${getApiUrl('/api/stream')}?token=${encodeURIComponent(token)}`;
    sseSource = new EventSource(streamUrl);

    sseSource.addEventListener('connected', () => {
      set({ sseConnected: true });
    });

    sseSource.addEventListener('reading', (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        set((state) => {
          const updatedStations = state.stations.map((s) =>
            s.id === payload.station_id
              ? { ...s, status: payload.status, last_reading: payload.reading }
              : s
          );
          const nextReadings =
            state.selectedStationId === payload.station_id
              ? [...state.stationReadings.slice(-79), payload.reading]
              : state.stationReadings;

          return {
            stations: updatedStations,
            stationReadings: nextReadings,
            stats: {
              ...state.stats,
              faultCount: updatedStations.filter((s) => s.status === 'fault').length,
              warningCount: updatedStations.filter((s) => s.status === 'warning').length,
              healthyCount: updatedStations.filter(
                (s) => s.status === 'normal' || s.status === 'healed'
              ).length
            }
          };
        });
      } catch {
        // ignore malformed frame
      }
    });

    sseSource.addEventListener('anomaly', (evt) => {
      try {
        const anomaly = JSON.parse(evt.data);
        set((state) => ({
          anomalies: [anomaly, ...state.anomalies].slice(0, 80),
          stats: {
            ...state.stats,
            openAnomalies: state.stats.openAnomalies + 1
          }
        }));
        const color = anomaly.type === 'real_event' ? '#ffb020' : '#ff2e63';
        get().triggerShockwave(anomaly.station_id, color);
      } catch {
        // ignore
      }
    });

    sseSource.addEventListener('feedback', (evt) => {
      try {
        const fb = JSON.parse(evt.data);
        set((state) => ({
          stats: fb.stats || state.stats,
          anomalies: state.anomalies.map((a) =>
            a.id === fb.anomaly_id ? { ...a, status: fb.status } : a
          )
        }));
      } catch {
        // ignore
      }
    });

    sseSource.onerror = () => {
      set({ sseConnected: false });
    };
  },

  disconnectStream: () => {
    if (sseSource) {
      sseSource.close();
      sseSource = null;
      set({ sseConnected: false });
    }
  }
}));
