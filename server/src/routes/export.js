import { Router } from 'express';
import { store } from '../db/store.js';
import { requirePlan } from '../middleware/plan.js';

const router = Router();

/**
 * GET /api/export.csv
 * Exports raw + self-healed telemetry readings as CSV (Pro feature)
 */
router.get('/export.csv', requirePlan('pro'), (req, res) => {
  const { stationId } = req.query;
  const targetStations = stationId
    ? store.stations.filter((s) => s.id === stationId)
    : store.stations;

  const lines = [
    'station_id,station_name,state,ts,raw_temp_c,raw_pressure_hpa,raw_humidity_pct,event_type,is_anomaly,healed_temp_c,healed_pressure_hpa,healed_humidity_pct,source'
  ];

  for (const s of targetStations) {
    const readings = store.getRecentReadings(s.id, 100);
    for (const r of readings) {
      const c = r.corrected_json || {};
      lines.push(
        [
          s.id,
          `"${s.name}"`,
          `"${s.state}"`,
          r.ts,
          r.temperature_c ?? '',
          r.pressure_hpa ?? '',
          r.humidity_pct ?? '',
          r.event_type || 'normal',
          Boolean(r.is_anomaly),
          c.temperature_c ?? '',
          c.pressure_hpa ?? '',
          c.humidity_pct ?? '',
          r.source || 'simulator'
        ].join(',')
      );
    }
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="skyguard-telemetry-export.csv"');
  res.send(lines.join('\n'));
});

export default router;
