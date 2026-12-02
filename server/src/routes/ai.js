import { Router } from 'express';
import { store } from '../db/store.js';
import {
  getGeminiStatus,
  chatWithSkyGuard,
  analyzeAnomalyWithGemini,
  generateShiftBriefing
} from '../services/geminiService.js';

const router = Router();

function buildNetworkContext(stationId = null) {
  const stats = store.getNetworkStats();
  const recentAnomalies = store.anomalies.slice(0, 8).map((a) => ({
    id: a.id,
    station_id: a.station_id,
    station_name: a.station_name,
    type: a.type,
    severity: a.severity,
    confidence: a.confidence,
    root_cause: a.root_cause,
    status: a.status,
    summary: a.explanation_json?.summary,
    corrected: a.corrected_json
  }));

  const maintenanceQueue = store.getMaintenanceQueue().slice(0, 6).map((m) => ({
    station_id: m.station_id,
    station_name: m.station_name,
    sensor: m.sensor,
    health_score: m.health_score,
    drift_slope: m.drift_slope,
    days_to_maintenance: m.days_to_maintenance,
    status: m.status
  }));

  const focusedStation = stationId ? store.getStation(stationId) : null;

  return {
    stats,
    recentAnomalies,
    maintenanceQueue,
    focusedStation: focusedStation
      ? {
          id: focusedStation.id,
          name: focusedStation.name,
          state: focusedStation.state,
          elevation_m: focusedStation.elevation_m,
          status: focusedStation.status,
          last_reading: focusedStation.last_reading,
          health: store.getStationHealth(focusedStation.id),
          detector_weights: store.detectorWeights.get(focusedStation.id)
        }
      : null
  };
}

router.get('/status', (_req, res) => {
  res.json(getGeminiStatus());
});

router.post('/chat', async (req, res) => {
  const { message, stationId } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'message is required' });
  }

  const context = buildNetworkContext(stationId);
  const reply = await chatWithSkyGuard({ message: String(message).trim(), context });
  res.json(reply);
});

router.post('/analyze-anomaly/:id', async (req, res) => {
  const anomaly = store.anomalies.find((a) => a.id === req.params.id);
  if (!anomaly) return res.status(404).json({ error: 'Anomaly not found' });

  const station = store.getStation(anomaly.station_id);
  const health = store.getStationHealth(anomaly.station_id);
  const result = await analyzeAnomalyWithGemini({ anomaly, station, health });
  res.json(result);
});

router.get('/briefing', async (_req, res) => {
  const context = buildNetworkContext();
  const briefing = await generateShiftBriefing(context);
  res.json(briefing);
});

export default router;
