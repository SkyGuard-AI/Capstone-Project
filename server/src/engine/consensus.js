/**
 * AI-2: Spatial-Temporal Consensus Engine (Event vs Fault Judge)
 * Computes an expected reading for the target station using inverse-distance
 * weighting (1 / d^2) from neighbors, adjusted for elevation lapse rate
 * (~6.5 C per km for temperature, barometric altitude reduction for pressure).
 */

const LAPSE_RATE_C_PER_KM = 6.5;

/**
 * Standard barometric pressure conversion between two elevations.
 */
function adjustPressureForElevation(pressureHpa, fromElevM, toElevM) {
  if (pressureHpa == null) return null;
  const seaLevel = pressureHpa / Math.pow(1 - 2.25577e-5 * fromElevM, 5.25588);
  return seaLevel * Math.pow(1 - 2.25577e-5 * toElevM, 5.25588);
}

/**
 * @param {object} params
 * @param {object} params.station Target station { id, elevation_m }
 * @param {object} params.reading Incoming reading
 * @param {Array} params.neighborReadings Array of { neighborStation, reading, weight, distance_km, baselineTemp }
 * @param {object} params.ensembleResult Result from AI-1
 * @param {object} params.baseline Station baseline for current hour/month
 */
export function evaluateSpatialConsensus({
  station,
  reading,
  neighborReadings = [],
  ensembleResult,
  baseline = {}
}) {
  const validNeighbors = neighborReadings.filter(
    (n) =>
      n.reading &&
      n.reading.temperature_c != null &&
      n.reading.pressure_hpa != null &&
      n.reading.humidity_pct != null &&
      !n.reading.is_anomaly
  );

  if (validNeighbors.length === 0) {
    // Fallback when no healthy neighbor telemetry exists
    const expectedTemp = baseline.temperature?.typical_value ?? reading.temperature_c;
    const expectedPres = baseline.pressure?.typical_value ?? reading.pressure_hpa;
    const expectedHum = baseline.humidity?.typical_value ?? reading.humidity_pct;
    return {
      classification: ensembleResult.isSuspect ? 'sensor_fault' : 'normal',
      expected: {
        temperature_c: expectedTemp != null ? Number(expectedTemp.toFixed(2)) : null,
        pressure_hpa: expectedPres != null ? Number(expectedPres.toFixed(2)) : null,
        humidity_pct: expectedHum != null ? Number(expectedHum.toFixed(2)) : null
      },
      neighborCount: 0,
      agreeingNeighbors: 0,
      stationDeviationC: 0,
      neighborDeviationC: 0,
      summary: 'No healthy neighbor telemetry available; judged by local physics & baseline.'
    };
  }

  let wSum = 0;
  let tempWeighted = 0;
  let presWeighted = 0;
  let humWeighted = 0;
  let neighborShiftWeighted = 0;
  let agreeingNeighbors = 0;

  const targetTemp = reading.temperature_c;
  const targetBaselineTemp = baseline.temperature?.typical_value ?? targetTemp;
  const stationShift = targetTemp != null && targetBaselineTemp != null ? targetTemp - targetBaselineTemp : 0;

  const neighborDetails = [];

  for (const item of validNeighbors) {
    const w = item.weight > 0 ? item.weight : 1 / Math.max(1, item.distance_km ** 2);
    const nElev = item.neighborStation?.elevation_m ?? station.elevation_m;
    const elevDiffKm = (station.elevation_m - nElev) / 1000;

    // Cooler as elevation increases (~6.5 C per km)
    const adjTemp = item.reading.temperature_c - elevDiffKm * LAPSE_RATE_C_PER_KM;
    const adjPres = adjustPressureForElevation(item.reading.pressure_hpa, nElev, station.elevation_m);
    const adjHum = item.reading.humidity_pct;

    const nBaseTemp = item.baselineTemp ?? item.reading.temperature_c;
    const nShift = item.reading.temperature_c - nBaseTemp;

    // Does neighbor deviate in the same direction as the target station?
    if (Math.abs(stationShift) >= 3 && Math.sign(nShift) === Math.sign(stationShift) && Math.abs(nShift) >= 2.5) {
      agreeingNeighbors += 1;
    }

    wSum += w;
    tempWeighted += adjTemp * w;
    presWeighted += adjPres * w;
    humWeighted += adjHum * w;
    neighborShiftWeighted += nShift * w;

    neighborDetails.push({
      station_id: item.neighborStation?.id,
      name: item.neighborStation?.name,
      distance_km: item.distance_km,
      raw_temp_c: Number(item.reading.temperature_c.toFixed(1)),
      elevation_adjusted_c: Number(adjTemp.toFixed(1)),
      shift_from_norm_c: Number(nShift.toFixed(1))
    });
  }

  const expectedTemp = Number((tempWeighted / wSum).toFixed(2));
  const expectedPres = Number((presWeighted / wSum).toFixed(2));
  const expectedHum = Number((humWeighted / wSum).toFixed(2));
  const avgNeighborShift = Number((neighborShiftWeighted / wSum).toFixed(2));

  const tempDiffFromConsensus =
    targetTemp != null ? Math.abs(targetTemp - expectedTemp) : 99;
  const presDiffFromConsensus =
    reading.pressure_hpa != null ? Math.abs(reading.pressure_hpa - expectedPres) : 0;
  const humDiffFromConsensus =
    reading.humidity_pct != null ? Math.abs(reading.humidity_pct - expectedHum) : 0;

  let classification = 'normal';

  // Hard sensor faults (frozen flatline, comms dropout, physics violation) are never "real weather events"
  const hardFault =
    ensembleResult.rootCause === 'frozen' ||
    ensembleResult.rootCause === 'comms' ||
    ensembleResult.detectors?.physics?.score >= 0.65;

  const majorityAgree = agreeingNeighbors >= Math.max(2, Math.ceil(validNeighbors.length * 0.5));
  const closeToConsensus = tempDiffFromConsensus <= 3.5 && presDiffFromConsensus <= 8 && humDiffFromConsensus <= 18;

  if (hardFault) {
    classification = 'sensor_fault';
  } else if (ensembleResult.isSuspect) {
    if ((majorityAgree || closeToConsensus) && Math.abs(avgNeighborShift) >= 2.5) {
      // Regional meteorological event (e.g., heat wave, cold wave, storm front)
      classification = 'real_event';
    } else if (tempDiffFromConsensus >= 4.0 || presDiffFromConsensus >= 10 || humDiffFromConsensus >= 22) {
      // Only this station diverges from its neighbors -> Sensor Fault
      classification = 'sensor_fault';
    } else if (ensembleResult.confidence >= 0.65) {
      classification = 'sensor_fault';
    }
  } else if (tempDiffFromConsensus >= 8.0 && validNeighbors.length >= 2) {
    // Severe isolated divergence from spatial consensus
    classification = 'sensor_fault';
  } else if (Math.abs(avgNeighborShift) >= 4.0 && majorityAgree) {
    classification = 'real_event';
  }

  let summary = '';
  if (classification === 'real_event') {
    summary = `${agreeingNeighbors} of ${validNeighbors.length} neighboring stations shifted by ${avgNeighborShift > 0 ? '+' : ''}${avgNeighborShift.toFixed(1)}°C (consensus ${expectedTemp.toFixed(1)}°C) — verified regional weather event.`;
  } else if (classification === 'sensor_fault') {
    summary = `${validNeighbors.length - agreeingNeighbors} of ${validNeighbors.length} neighbors read near ${expectedTemp.toFixed(1)}°C (consensus), isolating fault to this station.`;
  } else {
    summary = `Consistent with ${validNeighbors.length} neighbors (consensus ${expectedTemp.toFixed(1)}°C).`;
  }

  return {
    classification,
    expected: {
      temperature_c: expectedTemp,
      pressure_hpa: expectedPres,
      humidity_pct: expectedHum
    },
    neighborCount: validNeighbors.length,
    agreeingNeighbors,
    tempDiffFromConsensus: Number(tempDiffFromConsensus.toFixed(2)),
    stationDeviationC: Number(stationShift.toFixed(2)),
    neighborDeviationC: avgNeighborShift,
    neighbors: neighborDetails,
    summary
  };
}
