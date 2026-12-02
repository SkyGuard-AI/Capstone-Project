import test from 'node:test';
import assert from 'node:assert/strict';

import { processReadingPipeline } from '../src/engine/pipeline.js';
import { evaluateSensorHealth, theilSenSlope } from '../src/engine/health.js';
import { adaptDetectorWeights } from '../src/engine/feedback.js';
import { DEFAULT_DETECTOR_WEIGHTS } from '../src/engine/ensemble.js';
import { INDIAN_AWS_STATIONS, computeStationNeighbors } from '../src/seed/seedStations.js';

const ludhiana = INDIAN_AWS_STATIONS.find((s) => s.id === 'aws-ludhiana');
const ludhianaBaseline = {
  temperature: { typical_value: 21.0, spread: 2.0 },
  pressure: { typical_value: 988.0, spread: 3.5 },
  humidity: { typical_value: 58.0, spread: 10.0 }
};

function makeCleanHistory(count = 24, baseTemp = 21.0) {
  const now = Date.now();
  return Array.from({ length: count }, (_, idx) => ({
    station_id: 'aws-ludhiana',
    ts: new Date(now - (count - idx) * 60000).toISOString(),
    temperature_c: baseTemp + Math.sin(idx / 3) * 0.4,
    pressure_hpa: 988 + Math.cos(idx / 4) * 0.5,
    humidity_pct: 58 + Math.sin(idx / 2) * 2.0,
    is_anomaly: false
  }));
}

function makeNeighbors(tempOffset = 0) {
  const specs = [
    { id: 'aws-jalandhar', name: 'Jalandhar AWS', elevation_m: 228, distance_km: 55, weight: 0.45 },
    { id: 'aws-patiala', name: 'Patiala AWS', elevation_m: 250, distance_km: 75, weight: 0.25 },
    { id: 'aws-chandigarh', name: 'Chandigarh AWS', elevation_m: 321, distance_km: 100, weight: 0.14 },
    { id: 'aws-ambala', name: 'Ambala AWS', elevation_m: 264, distance_km: 125, weight: 0.09 },
    { id: 'aws-amritsar', name: 'Amritsar AWS', elevation_m: 234, distance_km: 135, weight: 0.07 }
  ];
  return specs.map((n) => {
    const lapseDiff = ((n.elevation_m - ludhiana.elevation_m) / 1000) * 6.5;
    const baseTemp = 21.0 - lapseDiff;
    return {
      neighborStation: n,
      distance_km: n.distance_km,
      weight: n.weight,
      baselineTemp: baseTemp,
      reading: {
        temperature_c: baseTemp + tempOffset,
        pressure_hpa: 988,
        humidity_pct: 58,
        is_anomaly: false
      }
    };
  });
}

test('Ludhiana has 5 nearest neighbors via Haversine', () => {
  const edges = computeStationNeighbors(INDIAN_AWS_STATIONS, 5, 250);
  const ludhianaEdges = edges.filter((e) => e.station_id === 'aws-ludhiana');
  assert.equal(ludhianaEdges.length, 5);
  assert.equal(ludhianaEdges[0].neighbor_id, 'aws-jalandhar');
});

test('AI-1 + AI-2 + AI-4: 55 C spike + 98% RH on Ludhiana triggers sensor_fault with ~21 C corrected value and SHAP attribution', () => {
  const result = processReadingPipeline({
    station: ludhiana,
    reading: {
      ts: new Date().toISOString(),
      temperature_c: 55.0,
      pressure_hpa: 1003.0,
      humidity_pct: 98.0
    },
    baseline: ludhianaBaseline,
    recentReadings: makeCleanHistory(24, 21.0),
    neighborReadings: makeNeighbors(0)
  });

  assert.equal(result.isFault, true);
  assert.equal(result.consensus.classification, 'sensor_fault');
  assert.ok(result.ensemble.confidence >= 0.85, `Expected critical confidence >= 0.85, got ${result.ensemble.confidence}`);
  assert.equal(result.ensemble.severity, 'critical');
  assert.ok(result.reading.corrected_json, 'Expected corrected_json');
  assert.ok(
    Math.abs(result.reading.corrected_json.temperature_c - 21.0) <= 1.0,
    `Expected corrected temp ~21 C, got ${result.reading.corrected_json.temperature_c}`
  );
  assert.equal(result.explanation.primary_driver, 'temperature');
  assert.ok(result.explanation.summary.length > 20);
});

test('AI-2 Consensus Judge: +10 C heat wave across all 5 neighbors is classified as real_event (no fault)', () => {
  const result = processReadingPipeline({
    station: ludhiana,
    reading: {
      ts: new Date().toISOString(),
      temperature_c: 31.2,
      pressure_hpa: 988.0,
      humidity_pct: 42.0
    },
    baseline: ludhianaBaseline,
    recentReadings: makeCleanHistory(24, 29.5),
    neighborReadings: makeNeighbors(10.0)
  });

  assert.equal(result.isFault, false);
  assert.equal(result.consensus.classification, 'real_event');
  assert.equal(result.reading.corrected_json, null);
});

test('AI-1 Fault-shape: frozen flatline across 10 identical samples triggers frozen fault', () => {
  const now = Date.now();
  const frozenHistory = Array.from({ length: 10 }, (_, idx) => ({
    station_id: 'aws-ludhiana',
    ts: new Date(now - (10 - idx) * 60000).toISOString(),
    temperature_c: 21.5,
    pressure_hpa: 988.0,
    humidity_pct: 60.0,
    is_anomaly: false
  }));

  const result = processReadingPipeline({
    station: ludhiana,
    reading: {
      ts: new Date(now).toISOString(),
      temperature_c: 21.5,
      pressure_hpa: 988.0,
      humidity_pct: 60.0
    },
    baseline: ludhianaBaseline,
    recentReadings: frozenHistory,
    neighborReadings: makeNeighbors(0)
  });

  assert.equal(result.isFault, true);
  assert.equal(result.ensemble.rootCause, 'frozen');
});

test('AI-3 Sensor Health: Theil-Sen detects +0.09 C/day drift and predicts maintenance within ~7 days', () => {
  const start = Date.now() - 14 * 86400000;
  const series = Array.from({ length: 15 }, (_, day) => ({
    ts: new Date(start + day * 86400000).toISOString(),
    // Inject one isolated spike on day 7 to verify Theil-Sen ignores one-off bad days
    residual: day === 7 ? 8.5 : 0.2 + day * 0.086
  }));

  const { slope } = theilSenSlope(
    series.map((p, i) => ({ xDays: i, y: p.residual }))
  );
  assert.ok(Math.abs(slope - 0.086) < 0.02, `Expected Theil-Sen slope ~0.086, got ${slope}`);

  const health = evaluateSensorHealth('temperature', series);
  assert.ok(health.health_score < 60, `Expected degraded health score, got ${health.health_score}`);
  assert.ok(health.days_to_maintenance <= 10, `Expected maintenance within ~10 days, got ${health.days_to_maintenance}`);
  assert.equal(health.status, 'maintenance_due');
});

test('AI-4 Feedback Loop: false_alarm reduces voting detector weights and relaxes threshold', () => {
  const adapted = adaptDetectorWeights({
    currentWeights: DEFAULT_DETECTOR_WEIGHTS,
    currentSensitivityOffset: 0,
    detectorBreakdown: [
      { detector: 'normalPattern', voted: true },
      { detector: 'faultShape', voted: false },
      { detector: 'physics', voted: false },
      { detector: 'isolationForest', voted: true }
    ],
    feedbackStatus: 'false_alarm'
  });

  assert.ok(adapted.weights.normalPattern < DEFAULT_DETECTOR_WEIGHTS.normalPattern);
  assert.ok(adapted.sensitivityOffset > 0);
  const sum = Object.values(adapted.weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 0.01);
});
