import { DEFAULT_DETECTOR_WEIGHTS } from './ensemble.js';

/**
 * AI-4: Self-Aware Operator Feedback Learning Loop
 * When an operator marks an anomaly as 'confirmed' or 'false_alarm':
 *  - false_alarm: detectors that voted yes get weight * 0.9; sensitivity threshold slightly relaxes (+0.02)
 *  - confirmed:   detectors that voted yes get weight * 1.05; sensitivity threshold tightens (-0.01)
 * Weights are renormalized to sum to 1.0 per station.
 */
export function adaptDetectorWeights({
  currentWeights = DEFAULT_DETECTOR_WEIGHTS,
  currentSensitivityOffset = 0,
  detectorBreakdown = [],
  feedbackStatus // 'confirmed' | 'false_alarm'
}) {
  const next = {
    normalPattern: currentWeights.normalPattern ?? DEFAULT_DETECTOR_WEIGHTS.normalPattern,
    faultShape: currentWeights.faultShape ?? DEFAULT_DETECTOR_WEIGHTS.faultShape,
    physics: currentWeights.physics ?? DEFAULT_DETECTOR_WEIGHTS.physics,
    isolationForest: currentWeights.isolationForest ?? DEFAULT_DETECTOR_WEIGHTS.isolationForest
  };

  const factor = feedbackStatus === 'false_alarm' ? 0.9 : 1.05;
  const votedSet = new Set(detectorBreakdown.filter((d) => d.voted).map((d) => d.detector));

  for (const key of Object.keys(next)) {
    if (votedSet.has(key)) {
      next[key] = Math.max(0.05, next[key] * factor);
    }
  }

  const sum = Object.values(next).reduce((a, b) => a + b, 0) || 1;
  for (const key of Object.keys(next)) {
    next[key] = Number((next[key] / sum).toFixed(4));
  }

  const nextSensitivity =
    feedbackStatus === 'false_alarm'
      ? Math.min(0.18, Number((currentSensitivityOffset + 0.02).toFixed(3)))
      : Math.max(-0.1, Number((currentSensitivityOffset - 0.01).toFixed(3)));

  return {
    weights: next,
    sensitivityOffset: nextSensitivity
  };
}
