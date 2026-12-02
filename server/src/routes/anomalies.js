import { Router } from 'express';
import { store } from '../db/store.js';
import { adaptDetectorWeights } from '../engine/feedback.js';
import { hasPlan } from '../middleware/plan.js';
import { broadcastSse } from '../services/sseBroker.js';

const router = Router();

router.get('/', (req, res) => {
  const { stationId, status, type, limit = 50 } = req.query;
  const isPro = hasPlan(req.profile?.plan || 'free', 'pro');

  let list = store.anomalies;
  if (stationId) list = list.filter((a) => a.station_id === stationId);
  if (status) list = list.filter((a) => a.status === status);
  if (type) list = list.filter((a) => a.type === type);

  const sliced = list.slice(0, Math.min(200, Number(limit) || 50)).map((a) => {
    if (isPro) return a;
    return {
      ...a,
      corrected_json: null,
      explanation_json: a.explanation_json
        ? {
            summary: a.explanation_json.summary,
            primary_driver: a.explanation_json.primary_driver,
            locked: true
          }
        : null
    };
  });

  res.json({
    anomalies: sliced,
    total: list.length,
    isPro
  });
});

router.patch('/:id/feedback', (req, res) => {
  const { status } = req.body || {};
  if (!['confirmed', 'false_alarm'].includes(status)) {
    return res.status(400).json({ error: 'status must be confirmed or false_alarm' });
  }

  const anomaly = store.anomalies.find((a) => a.id === req.params.id);
  if (!anomaly) {
    return res.status(404).json({ error: 'Anomaly not found' });
  }

  anomaly.status = status;
  anomaly.reviewed_at = new Date().toISOString();

  const currentWeights = store.detectorWeights.get(anomaly.station_id);
  const currentOffset = store.sensitivityOffsets.get(anomaly.station_id) || 0;
  const breakdown = anomaly.explanation_json?.detector_breakdown || [];

  const adapted = adaptDetectorWeights({
    currentWeights,
    currentSensitivityOffset: currentOffset,
    detectorBreakdown: breakdown,
    feedbackStatus: status
  });

  store.detectorWeights.set(anomaly.station_id, adapted.weights);
  store.sensitivityOffsets.set(anomaly.station_id, adapted.sensitivityOffset);

  const station = store.getStation(anomaly.station_id);
  if (station && status === 'false_alarm' && station.status === 'fault') {
    station.status = 'normal';
  } else if (station && status === 'confirmed') {
    station.status = 'healed';
  }

  broadcastSse('feedback', {
    anomaly_id: anomaly.id,
    station_id: anomaly.station_id,
    status,
    weights: adapted.weights,
    sensitivityOffset: adapted.sensitivityOffset,
    stationStatus: station?.status,
    stats: store.getNetworkStats()
  });

  res.json({
    anomaly,
    weights: adapted.weights,
    sensitivityOffset: adapted.sensitivityOffset,
    stats: store.getNetworkStats()
  });
});

export default router;
