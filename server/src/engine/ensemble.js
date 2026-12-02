import { evaluatePhysics } from './physics.js';
import { scoreWithIsolationForest } from './isolationForest.js';

export const DEFAULT_DETECTOR_WEIGHTS = {
  normalPattern: 0.30,
  faultShape: 0.25,
  physics: 0.25,
  isolationForest: 0.20
};

/**
 * Detective 1: Seasonal Normal-Pattern (Median + MAD z-score against station x hour x month baseline)
 */
export function evaluateNormalPattern(reading, baseline = {}) {
  const tempBase = baseline.temperature || { typical_value: 25, spread: 3.0 };
  const presBase = baseline.pressure || { typical_value: 1000, spread: 4.5 };
  const humBase = baseline.humidity || { typical_value: 55, spread: 12.0 };

  const zScores = {
    temperature:
      reading.temperature_c != null
        ? Math.abs(reading.temperature_c - tempBase.typical_value) / Math.max(1.0, tempBase.spread)
        : 0,
    pressure:
      reading.pressure_hpa != null
        ? Math.abs(reading.pressure_hpa - presBase.typical_value) / Math.max(1.5, presBase.spread)
        : 0,
    humidity:
      reading.humidity_pct != null
        ? Math.abs(reading.humidity_pct - humBase.typical_value) / Math.max(4.0, humBase.spread)
        : 0
  };

  const maxZ = Math.max(zScores.temperature, zScores.pressure, zScores.humidity);
  // Smooth logistic mapping: z=2.5 -> ~0.18, z=4 -> ~0.58, z=6 -> ~0.88, z=10+ -> ~0.99
  const score = Number((1 / (1 + Math.exp(-(maxZ - 3.6) * 1.15))).toFixed(4));

  return {
    score: maxZ < 1.8 ? Number((maxZ * 0.05).toFixed(4)) : score,
    maxZ: Number(maxZ.toFixed(2)),
    zScores: {
      temperature: Number(zScores.temperature.toFixed(2)),
      pressure: Number(zScores.pressure.toFixed(2)),
      humidity: Number(zScores.humidity.toFixed(2))
    }
  };
}

/**
 * Detective 2: Fault-Shape Signatures (Spike, Frozen/Flatline, Drift, Dropout/Comms)
 */
export function evaluateFaultShape(reading, recentReadings = []) {
  const reasons = [];
  let score = 0;
  let signature = 'none';

  const { temperature_c: temp, pressure_hpa: pres, humidity_pct: hum } = reading;

  // Dropout / missing telemetry check
  if (temp == null || pres == null || hum == null || reading.is_dropout) {
    return {
      score: 0.96,
      signature: 'comms',
      reasons: ['Missing telemetry channels or communications dropout detected']
    };
  }

  if (recentReadings.length > 0) {
    const prev = recentReadings[recentReadings.length - 1];
    const dtMin =
      prev?.ts && reading?.ts
        ? Math.max(0.25, (new Date(reading.ts) - new Date(prev.ts)) / 60000)
        : 5;

    // Comms gap check (> 45 min gap in streaming mode)
    if (dtMin > 45) {
      score = Math.max(score, 0.72);
      signature = 'comms';
      reasons.push(`Telemetry gap of ${Math.round(dtMin)} minutes since last reading`);
    }

    // Spike check: sudden jump exceeding physical rate limit
    if (prev.temperature_c != null) {
      const dT = Math.abs(temp - prev.temperature_c);
      if ((dT >= 10 && dtMin <= 15) || (dT >= 14 && dtMin <= 65)) {
        score = Math.max(score, Math.min(1, 0.78 + (dT - 10) / 25));
        signature = 'spike';
        reasons.push(`Temperature jumped ${dT.toFixed(1)}°C in ${dtMin.toFixed(1)} min (rate limit exceeded)`);
      }
    }

    if (prev.humidity_pct != null) {
      const dH = Math.abs(hum - prev.humidity_pct);
      if (dH >= 40 && dtMin <= 15) {
        score = Math.max(score, 0.82);
        if (signature === 'none') signature = 'spike';
        reasons.push(`Humidity jumped ${dH.toFixed(1)}% in ${dtMin.toFixed(1)} min`);
      }
    }
  }

  // Frozen / Flatline check across last 8+ readings (variance near zero)
  const window = [...recentReadings.slice(-9), reading].filter(
    (r) => r.temperature_c != null && r.humidity_pct != null && r.pressure_hpa != null
  );
  if (window.length >= 8) {
    const temps = window.map((r) => r.temperature_c);
    const hums = window.map((r) => r.humidity_pct);
    const tempRange = Math.max(...temps) - Math.min(...temps);
    const humRange = Math.max(...hums) - Math.min(...hums);
    if (tempRange < 0.02 && humRange < 0.05) {
      score = Math.max(score, 0.92);
      signature = 'frozen';
      reasons.push(`Sensor flatline: identical readings across ${window.length} consecutive samples`);
    }
  }

  // Slow drift check across last 12+ readings
  if (signature === 'none' && recentReadings.length >= 12) {
    const cleanRecent = recentReadings.slice(-12).filter((r) => r.temperature_c != null);
    if (cleanRecent.length >= 10) {
      const diffs = [];
      for (let i = 1; i < cleanRecent.length; i++) {
        diffs.push(cleanRecent[i].temperature_c - cleanRecent[i - 1].temperature_c);
      }
      const monotonicPos = diffs.filter((d) => d > 0.04).length;
      const netShift = temp - cleanRecent[0].temperature_c;
      if (monotonicPos >= cleanRecent.length - 2 && Math.abs(netShift) >= 3.5) {
        score = Math.max(score, 0.68);
        signature = 'drift';
        reasons.push(`Sustained monotonic drift (+${netShift.toFixed(1)}°C over ${cleanRecent.length} samples)`);
      }
    }
  }

  return {
    score: Number(score.toFixed(4)),
    signature,
    reasons
  };
}

export function classifySeverity(confidence) {
  if (confidence >= 0.85) return 'critical';
  if (confidence >= 0.68) return 'high';
  if (confidence >= 0.48) return 'medium';
  return 'low';
}

/**
 * AI-1: Physics-Informed Ensemble Detector
 * Runs all 4 detectives and fuses scores using station-specific learned weights.
 */
export function runEnsembleDetector({
  reading,
  baseline = {},
  recentReadings = [],
  station = {},
  weights = DEFAULT_DETECTOR_WEIGHTS,
  sensitivityOffset = 0
}) {
  const normalRes = evaluateNormalPattern(reading, baseline);
  const faultRes = evaluateFaultShape(reading, recentReadings);
  const physicsRes = evaluatePhysics(reading, recentReadings, station);
  const isoRes = scoreWithIsolationForest(reading, recentReadings);

  const w = {
    normalPattern: weights.normalPattern ?? DEFAULT_DETECTOR_WEIGHTS.normalPattern,
    faultShape: weights.faultShape ?? DEFAULT_DETECTOR_WEIGHTS.faultShape,
    physics: weights.physics ?? DEFAULT_DETECTOR_WEIGHTS.physics,
    isolationForest: weights.isolationForest ?? DEFAULT_DETECTOR_WEIGHTS.isolationForest
  };
  const weightSum = Object.values(w).reduce((a, b) => a + b, 0) || 1;

  const fusedRaw =
    (normalRes.score * w.normalPattern +
      faultRes.score * w.faultShape +
      physicsRes.score * w.physics +
      isoRes.score * w.isolationForest) /
    weightSum;

  // Boost confidence when multiple detectors strongly agree (or physics/comms hard fault)
  const strongDetectors = [normalRes.score, faultRes.score, physicsRes.score, isoRes.score].filter(
    (s) => s >= 0.7
  ).length;
  const agreementBoost = strongDetectors >= 3 ? 0.05 : 0;
  const hardOverride =
    faultRes.signature === 'comms' || faultRes.signature === 'frozen'
      ? Math.max(fusedRaw, 0.72)
      : fusedRaw;

  const confidence = Number(Math.max(0, Math.min(1, hardOverride + agreementBoost)).toFixed(4));
  const threshold = Math.max(0.38, Math.min(0.75, 0.52 + sensitivityOffset));
  const isSuspect = confidence >= threshold || physicsRes.score >= 0.65 || faultRes.score >= 0.85;

  let rootCause = 'calibration';
  if (faultRes.signature !== 'none') rootCause = faultRes.signature;
  else if (physicsRes.score >= 0.55) rootCause = 'physics-violation';
  else if (normalRes.score >= 0.6) rootCause = 'spike';

  return {
    isSuspect,
    confidence,
    threshold: Number(threshold.toFixed(3)),
    severity: classifySeverity(confidence),
    rootCause,
    detectors: {
      normalPattern: {
        score: normalRes.score,
        weight: Number((w.normalPattern / weightSum).toFixed(3)),
        voted: normalRes.score >= 0.5,
        detail: normalRes
      },
      faultShape: {
        score: faultRes.score,
        weight: Number((w.faultShape / weightSum).toFixed(3)),
        voted: faultRes.score >= 0.5,
        detail: faultRes
      },
      physics: {
        score: physicsRes.score,
        weight: Number((w.physics / weightSum).toFixed(3)),
        voted: physicsRes.score >= 0.5,
        detail: physicsRes
      },
      isolationForest: {
        score: isoRes.score,
        weight: Number((w.isolationForest / weightSum).toFixed(3)),
        voted: isoRes.score >= 0.5,
        detail: isoRes
      }
    }
  };
}
