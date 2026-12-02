/**
 * AI-4 Self-Healing Virtual Sensor Imputer
 * Produces corrected readings when a sensor fault is confirmed, using the
 * elevation-adjusted spatial consensus estimate (with seasonal baseline fallback).
 */

export function computeCorrectedReading({ reading, consensusResult, baseline = {}, isFault }) {
  if (!isFault) {
    return null;
  }

  const expected = consensusResult?.expected || {};
  const temp = expected.temperature_c ?? baseline.temperature?.typical_value ?? reading.temperature_c ?? 24;
  const pres = expected.pressure_hpa ?? baseline.pressure?.typical_value ?? reading.pressure_hpa ?? 1000;
  const hum = expected.humidity_pct ?? baseline.humidity?.typical_value ?? reading.humidity_pct ?? 55;

  return {
    temperature_c: Number(temp.toFixed(2)),
    pressure_hpa: Number(pres.toFixed(2)),
    humidity_pct: Number(Math.max(1, Math.min(100, hum)).toFixed(2)),
    method: consensusResult?.neighborCount > 0 ? 'spatial_idw_lapse_consensus' : 'seasonal_baseline_fallback',
    raw: {
      temperature_c: reading.temperature_c,
      pressure_hpa: reading.pressure_hpa,
      humidity_pct: reading.humidity_pct
    },
    healed_at: new Date().toISOString()
  };
}
