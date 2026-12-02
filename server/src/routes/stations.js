import { Router } from 'express';
import { store } from '../db/store.js';
import { geocodeCity } from '../services/openMeteo.js';
import { hasPlan } from '../middleware/plan.js';

const router = Router();

router.get('/', (req, res) => {
  const plan = req.profile?.plan || 'free';
  const isPro = hasPlan(plan, 'pro');

  const stations = store.stations.map((s) => {
    const health = store.getStationHealth(s.id);
    const minHealth = health.length
      ? Math.min(...health.map((h) => h.health_score))
      : 100;
    const neighbors = store.neighborsByStation.get(s.id) || [];
    return {
      ...s,
      min_health_score: minHealth,
      neighbor_count: neighbors.length,
      last_reading: s.last_reading
        ? {
            ...s.last_reading,
            corrected_json: isPro ? s.last_reading.corrected_json : null
          }
        : null
    };
  });

  res.json({
    stations,
    stats: store.getNetworkStats(),
    plan
  });
});

router.get('/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Query parameter q is required' });

  try {
    const results = await geocodeCity(q);
    res.json({ results });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  const station = store.getStation(req.params.id);
  if (!station) return res.status(404).json({ error: 'Station not found' });

  const neighbors = (store.neighborsByStation.get(station.id) || []).map((n) => {
    const ns = store.getStation(n.neighbor_id);
    return {
      ...n,
      name: ns?.name,
      state: ns?.state,
      elevation_m: ns?.elevation_m,
      status: ns?.status,
      last_reading: ns?.last_reading || null
    };
  });

  res.json({
    station,
    neighbors,
    health: store.getStationHealth(station.id),
    detector_weights: store.detectorWeights.get(station.id),
    sensitivity_offset: store.sensitivityOffsets.get(station.id) || 0,
    baseline: store.getBaseline(station.id, new Date())
  });
});

router.get('/:id/readings', (req, res) => {
  const station = store.getStation(req.params.id);
  if (!station) return res.status(404).json({ error: 'Station not found' });

  const isPro = hasPlan(req.profile?.plan || 'free', 'pro');
  const requestedLimit = Math.min(240, Math.max(10, Number(req.query.limit || 72)));
  const effectiveLimit = isPro ? requestedLimit : Math.min(48, requestedLimit);

  const readings = store.getRecentReadings(station.id, effectiveLimit).map((r) => ({
    ...r,
    corrected_json: isPro ? r.corrected_json : null
  }));

  res.json({
    station_id: station.id,
    count: readings.length,
    isPro,
    readings
  });
});

router.post('/', async (req, res) => {
  const { name, city, lat, lng, elevation_m, state } = req.body || {};

  try {
    let stationPayload = null;

    if (city && (lat == null || lng == null)) {
      const matches = await geocodeCity(city);
      if (!matches.length) {
        return res.status(404).json({ error: `No coordinates found for "${city}"` });
      }
      const best = matches[0];
      stationPayload = {
        name: name || best.name,
        lat: best.lat,
        lng: best.lng,
        elevation_m: best.elevation_m,
        state: state || best.state
      };
    } else if (name && lat != null && lng != null) {
      stationPayload = { name, lat, lng, elevation_m: elevation_m || 100, state: state || 'India' };
    } else {
      return res.status(400).json({ error: 'Provide either city name or (name, lat, lng).' });
    }

    const created = store.addStation({ ...stationPayload, owner_id: req.user?.id || null });
    res.status(201).json({
      station: created,
      neighbors: store.neighborsByStation.get(created.id) || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
