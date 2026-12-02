import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePlan } from '../middleware/plan.js';

const router = Router();

/**
 * GET /api/health
 * Predictive maintenance queue (Pro feature)
 */
router.get('/', requirePlan('pro'), (_req, res) => {
  store.recomputeAllHealth();
  res.json({
    queue: store.getMaintenanceQueue(),
    updatedAt: new Date().toISOString()
  });
});

router.get('/:stationId', requirePlan('pro'), (req, res) => {
  const station = store.getStation(req.params.stationId);
  if (!station) return res.status(404).json({ error: 'Station not found' });

  res.json({
    station_id: station.id,
    station_name: station.name,
    sensors: store.getStationHealth(station.id),
    weights: store.detectorWeights.get(station.id)
  });
});

export default router;
