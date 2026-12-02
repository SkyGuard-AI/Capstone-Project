import crypto from 'node:crypto';
import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePlan } from '../middleware/plan.js';
import { injectScenario, runAccuracyBenchmark } from '../sim/injector.js';

const router = Router();

/**
 * POST /api/lab/inject
 * Inject spike, frozen, drift, dropout, physics, or heatwave (Pro feature)
 */
router.post('/inject', requirePlan('pro'), (req, res) => {
  const { stationId = 'aws-ludhiana', scenario = 'spike', params = {} } = req.body || {};

  try {
    const outcome = injectScenario(store, { stationId, scenario, params });
    const record = {
      id: crypto.randomUUID(),
      user_id: req.user?.id || 'demo',
      scenario,
      params: { stationId, ...params },
      result_json: outcome,
      created_at: new Date().toISOString()
    };
    store.injectedTests.unshift(record);
    if (store.injectedTests.length > 50) store.injectedTests.length = 50;

    res.status(201).json(outcome);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /api/lab/benchmark
 * Runs 100 labelled anomaly & weather-event evaluations and computes Precision/Recall/F1
 */
router.post('/benchmark', requirePlan('pro'), (_req, res) => {
  const report = runAccuracyBenchmark(store);
  res.json(report);
});

/**
 * GET /api/lab/replay
 * Time-travel replay snapshots across recent historical windows (Pro feature)
 */
router.get('/replay', requirePlan('pro'), (_req, res) => {
  // Build up to 40 synchronized network frames from station reading history
  const sampleStation = store.stations[0];
  const sampleReadings = store.getRecentReadings(sampleStation.id, 48);
  const frameCount = Math.min(36, sampleReadings.length);

  const frames = [];
  for (let idx = Math.max(0, sampleReadings.length - frameCount); idx < sampleReadings.length; idx++) {
    const ts = sampleReadings[idx].ts;
    const stationsSnapshot = store.stations.map((s) => {
      const list = store.readingsByStation.get(s.id) || [];
      const item = list[Math.min(idx, list.length - 1)] || s.last_reading;
      return {
        id: s.id,
        name: s.name,
        lat: s.lat,
        lng: s.lng,
        temperature_c: item?.temperature_c ?? null,
        humidity_pct: item?.humidity_pct ?? null,
        pressure_hpa: item?.pressure_hpa ?? null,
        is_anomaly: Boolean(item?.is_anomaly),
        event_type: item?.event_type || 'normal',
        corrected_json: item?.corrected_json || null
      };
    });

    frames.push({
      ts,
      faultCount: stationsSnapshot.filter((s) => s.is_anomaly).length,
      eventCount: stationsSnapshot.filter((s) => s.event_type === 'real_event').length,
      stations: stationsSnapshot
    });
  }

  res.json({ frames });
});

router.get('/history', requirePlan('pro'), (_req, res) => {
  res.json({ tests: store.injectedTests });
});

export default router;
