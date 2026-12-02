import { Router } from 'express';
import { store } from '../db/store.js';
import { ingestSingleReading } from '../sim/injector.js';
import { env } from '../config/env.js';

const router = Router();

/**
 * POST /api/ingest
 * Accepts a single reading object or { readings: [...] } batch from ESP32, Open-Meteo adapter, or simulator.
 */
router.post('/ingest', (req, res) => {
  const ingestKey = req.headers['x-ingest-key'];
  // Allow authenticated dashboard users or valid edge ingest key
  if (!req.user && ingestKey && ingestKey !== env.ingestApiKey) {
    return res.status(401).json({ error: 'Invalid ingest API key' });
  }

  const payload = req.body || {};
  const batch = Array.isArray(payload.readings) ? payload.readings : [payload];

  if (batch.length === 0 || !batch[0]?.station_id) {
    return res.status(400).json({ error: 'Expected station_id in reading payload' });
  }

  try {
    const processed = batch.map((r) => ingestSingleReading(store, r));
    res.status(201).json({
      ingested: processed.length,
      results: processed.map((p) => ({
        station_id: p.saved.station.id,
        classification: p.consensus.classification,
        isFault: p.isFault,
        confidence: p.ensemble.confidence,
        corrected: p.reading.corrected_json,
        latencyMs: p.latencyMs
      }))
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
