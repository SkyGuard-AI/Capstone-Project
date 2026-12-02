/**
 * AI-1 Physics Consistency Detective
 * Enforces thermodynamic and meteorological laws on (temperature, humidity, pressure).
 */

export function computeDewPointC(tempC, humidityPct) {
  if (tempC == null || humidityPct == null || humidityPct <= 0) return null;
  const rh = Math.min(100, Math.max(0.5, humidityPct));
  const a = 17.625;
  const b = 243.04;
  const gamma = Math.log(rh / 100) + (a * tempC) / (b + tempC);
  return (b * gamma) / (a - gamma);
}

/**
 * Evaluates physical plausibility of a reading given recent station history.
 * @returns {{ score: number, violations: string[], dewPointC: number|null }}
 */
export function evaluatePhysics(reading, recentReadings = [], station = {}) {
  const violations = [];
  let penalty = 0;

  const { temperature_c: temp, pressure_hpa: pres, humidity_pct: hum } = reading;
  const elev = station.elevation_m || 0;

  // 1. Absolute meteorological bounds for Indian AWS stations
  if (temp != null && (temp < -45 || temp > 53)) {
    violations.push(`Temperature ${temp.toFixed(1)}°C outside plausible Indian meteorological bounds (-45..53°C)`);
    penalty += temp > 54 ? 0.65 : 0.45;
  }

  if (hum != null && (hum < 1 || hum > 100)) {
    violations.push(`Relative humidity ${hum.toFixed(1)}% outside physical 1..100% range`);
    penalty += 0.55;
  }

  // Expected sea-level pressure ~1013 hPa adjusted by barometric formula for station elevation
  const expectedStationPres = 1013.25 * Math.pow(1 - (2.25577e-5 * elev), 5.25588);
  if (pres != null && (pres < expectedStationPres - 95 || pres > expectedStationPres + 55)) {
    violations.push(
      `Station pressure ${pres.toFixed(1)} hPa inconsistent with elevation ${elev}m (expected ~${expectedStationPres.toFixed(0)} hPa)`
    );
    penalty += 0.5;
  }

  // 2. Dew point & wet-bulb thermodynamic plausibility
  const dewPointC = computeDewPointC(temp, hum);
  if (dewPointC != null && temp != null) {
    if (dewPointC > temp + 0.2) {
      violations.push(`Dew point (${dewPointC.toFixed(1)}°C) exceeds air temperature (${temp.toFixed(1)}°C)`);
      penalty += 0.7;
    }
    // Earth's highest recorded natural dew point is ~35°C; >36°C indicates extreme sensor corruption
    if (dewPointC > 36) {
      violations.push(`Impossible dew point ${dewPointC.toFixed(1)}°C (temp ${temp.toFixed(1)}°C + ${hum.toFixed(0)}% RH)`);
      penalty += 0.65;
    }
  }

  // 3. Hot + near-saturated humidity combo (classic dual-fault / power-rail corruption signature)
  if (temp != null && hum != null && temp >= 45 && hum >= 85) {
    violations.push(`Thermodynamically implausible ${temp.toFixed(1)}°C combined with ${hum.toFixed(0)}% RH`);
    penalty += 0.55;
  }

  // 4. Barometric pressure tendency limit over recent window (3h meteorological limit ~12-18 hPa)
  if (pres != null && recentReadings.length > 0) {
    const prev = recentReadings[recentReadings.length - 1];
    if (prev && prev.pressure_hpa != null && prev.ts && reading.ts) {
      const dtHours = Math.max(1 / 60, (new Date(reading.ts) - new Date(prev.ts)) / 3600000);
      const dPres = Math.abs(pres - prev.pressure_hpa);
      if (dtHours <= 0.5 && dPres > 10) {
        violations.push(`Abrupt pressure jump of ${dPres.toFixed(1)} hPa in ${(dtHours * 60).toFixed(0)} min`);
        penalty += 0.6;
      } else if (dtHours <= 3 && dPres > 18) {
        violations.push(`3-hour pressure tendency ${dPres.toFixed(1)} hPa exceeds severe storm limit`);
        penalty += 0.45;
      }
    }
  }

  return {
    score: Number(Math.min(1, penalty).toFixed(4)),
    violations,
    dewPointC: dewPointC != null ? Number(dewPointC.toFixed(2)) : null
  };
}
