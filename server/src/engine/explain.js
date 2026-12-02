import { runEnsembleDetector } from './ensemble.js';

/**
 * AI-4: SHAP-Style Leave-One-Out Explainability
 * Computes marginal confidence contribution of each variable (temperature, humidity, pressure)
 * by masking it to baseline/consensus and measuring the drop in ensemble confidence.
 */
export function computeExplanation({
  reading,
  baseline = {},
  recentReadings = [],
  station = {},
  weights,
  sensitivityOffset = 0,
  ensembleResult,
  consensusResult
}) {
  const baseConfidence = ensembleResult.confidence;
  const expected = consensusResult?.expected || {};

  const maskValues = {
    temperature_c: expected.temperature_c ?? baseline.temperature?.typical_value ?? reading.temperature_c,
    humidity_pct: expected.humidity_pct ?? baseline.humidity?.typical_value ?? reading.humidity_pct,
    pressure_hpa: expected.pressure_hpa ?? baseline.pressure?.typical_value ?? reading.pressure_hpa
  };

  function confidenceWithout(field) {
    const maskedReading = {
      ...reading,
      [field]: maskValues[field]
    };
    const res = runEnsembleDetector({
      reading: maskedReading,
      baseline,
      recentReadings,
      station,
      weights,
      sensitivityOffset
    });
    return res.confidence;
  }

  const withoutTemp = confidenceWithout('temperature_c');
  const withoutHum = confidenceWithout('humidity_pct');
  const withoutPres = confidenceWithout('pressure_hpa');

  const rawContrib = {
    temperature: Math.max(0, Number((baseConfidence - withoutTemp).toFixed(4))),
    humidity: Math.max(0, Number((baseConfidence - withoutHum).toFixed(4))),
    pressure: Math.max(0, Number((baseConfidence - withoutPres).toFixed(4)))
  };

  const totalContrib = rawContrib.temperature + rawContrib.humidity + rawContrib.pressure || 1;
  const variableAttribution = [
    {
      variable: 'Temperature',
      key: 'temperature',
      drop: rawContrib.temperature,
      share_pct: Math.round((rawContrib.temperature / totalContrib) * 100),
      confidence_without: withoutTemp
    },
    {
      variable: 'Humidity',
      key: 'humidity',
      drop: rawContrib.humidity,
      share_pct: Math.round((rawContrib.humidity / totalContrib) * 100),
      confidence_without: withoutHum
    },
    {
      variable: 'Pressure',
      key: 'pressure',
      drop: rawContrib.pressure,
      share_pct: Math.round((rawContrib.pressure / totalContrib) * 100),
      confidence_without: withoutPres
    }
  ].sort((a, b) => b.drop - a.drop);

  const detectorBreakdown = Object.entries(ensembleResult.detectors).map(([name, d]) => ({
    detector: name,
    score: d.score,
    weight: d.weight,
    contribution: Number((d.score * d.weight).toFixed(4)),
    voted: d.voted
  }));

  // Build plain-English explanation sentence matching the SIH26073 PDF spec
  const primary = variableAttribution[0];
  const zTemp = ensembleResult.detectors.normalPattern.detail.zScores.temperature;
  const zHum = ensembleResult.detectors.normalPattern.detail.zScores.humidity;
  const zPres = ensembleResult.detectors.normalPattern.detail.zScores.pressure;

  const parts = [];
  if (reading.temperature_c != null && zTemp >= 2.5) {
    parts.push(`Temperature ${reading.temperature_c.toFixed(1)}°C is ${zTemp.toFixed(1)} MAD spreads from seasonal norm`);
  }
  if (reading.humidity_pct != null && zHum >= 2.5) {
    parts.push(`Humidity ${reading.humidity_pct.toFixed(0)}% deviates ${zHum.toFixed(1)} MAD from norm`);
  }
  if (reading.pressure_hpa != null && zPres >= 2.5) {
    parts.push(`Pressure ${reading.pressure_hpa.toFixed(1)} hPa deviates ${zPres.toFixed(1)} MAD from norm`);
  }

  const physViolations = ensembleResult.detectors.physics.detail.violations || [];
  if (physViolations.length > 0) {
    parts.push(physViolations[0]);
  }
  const faultReasons = ensembleResult.detectors.faultShape.detail.reasons || [];
  if (faultReasons.length > 0) {
    parts.push(faultReasons[0]);
  }

  if (consensusResult?.summary) {
    parts.push(consensusResult.summary);
  }

  const summarySentence =
    parts.length > 0
      ? `${parts.join('; ')}. Primary driver: ${primary.variable} (${primary.share_pct}% attribution).`
      : `Reading classified as ${consensusResult?.classification || 'normal'} with confidence ${(baseConfidence * 100).toFixed(0)}%.`;

  return {
    summary: summarySentence,
    primary_driver: primary.key,
    base_confidence: baseConfidence,
    variable_attribution: variableAttribution,
    detector_breakdown: detectorBreakdown,
    physics_violations: physViolations,
    fault_reasons: faultReasons
  };
}
