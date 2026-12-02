import { runEnsembleDetector } from './ensemble.js';
import { evaluateSpatialConsensus } from './consensus.js';
import { computeCorrectedReading } from './imputer.js';
import { computeExplanation } from './explain.js';

/**
 * Executes the 5-step SkyGuard AI scoring pipeline for a single reading in < 5ms:
 *  1. Normalize reading
 *  2. AI-1: Physics-informed 4-detective ensemble
 *  3. AI-2: Spatial-temporal neighbor consensus (event vs fault judge)
 *  4. AI-4: Explainability (SHAP leave-one-out) + Self-healing corrected value
 *  5. Return structured telemetry & anomaly payload ready for DB + SSE push
 */
export function processReadingPipeline({
  station,
  reading,
  baseline = {},
  recentReadings = [],
  neighborReadings = [],
  weights,
  sensitivityOffset = 0
}) {
  const startedAt = performance.now();

  const normalizedReading = {
    station_id: station.id,
    ts: reading.ts || new Date().toISOString(),
    temperature_c: reading.temperature_c != null ? Number(Number(reading.temperature_c).toFixed(2)) : null,
    pressure_hpa: reading.pressure_hpa != null ? Number(Number(reading.pressure_hpa).toFixed(2)) : null,
    humidity_pct: reading.humidity_pct != null ? Number(Number(reading.humidity_pct).toFixed(2)) : null,
    source: reading.source || 'simulator',
    is_dropout: Boolean(reading.is_dropout)
  };

  // Step 2: AI-1 Ensemble
  const ensemble = runEnsembleDetector({
    reading: normalizedReading,
    baseline,
    recentReadings,
    station,
    weights,
    sensitivityOffset
  });

  // Step 3: AI-2 Spatial-Temporal Consensus
  const consensus = evaluateSpatialConsensus({
    station,
    reading: normalizedReading,
    neighborReadings,
    ensembleResult: ensemble,
    baseline
  });

  const isFault = consensus.classification === 'sensor_fault';
  const isEvent = consensus.classification === 'real_event';

  // Step 4: AI-4 Self-healing & Explainability
  const corrected = computeCorrectedReading({
    reading: normalizedReading,
    consensusResult: consensus,
    baseline,
    isFault
  });

  let explanation = null;
  if (isFault || isEvent || ensemble.isSuspect) {
    explanation = computeExplanation({
      reading: normalizedReading,
      baseline,
      recentReadings,
      station,
      weights,
      sensitivityOffset,
      ensembleResult: ensemble,
      consensusResult: consensus
    });
  }

  const latencyMs = Number((performance.now() - startedAt).toFixed(2));

  return {
    reading: {
      ...normalizedReading,
      is_anomaly: isFault,
      event_type: consensus.classification,
      corrected_json: corrected
    },
    ensemble,
    consensus,
    explanation,
    isFault,
    isEvent,
    latencyMs
  };
}
