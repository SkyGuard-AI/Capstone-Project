/**
 * AI-3: Sensor Health & Predictive Maintenance
 * Tracks residuals against consensus/baseline over time using:
 *  - Theil-Sen median pairwise slope (immune to isolated spikes)
 *  - Two-sided CUSUM for sudden calibration level shifts
 * Outputs health_score (0..100), drift_slope (units/day), and days_to_maintenance with uncertainty band.
 */

const SENSOR_LIMITS = {
  temperature: { failResidual: 2.0, maxDailyDrift: 0.25 },
  pressure: { failResidual: 6.0, maxDailyDrift: 0.8 },
  humidity: { failResidual: 10.0, maxDailyDrift: 1.5 }
};

/**
 * Computes Theil-Sen slope (median of all pairwise slopes (y_j - y_i) / (x_j - x_i)).
 * @param {Array<{ xDays: number, y: number }>} points
 */
export function theilSenSlope(points) {
  if (!points || points.length < 3) return { slope: 0, lowerSlope: 0, upperSlope: 0 };

  const slopes = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const dx = points[j].xDays - points[i].xDays;
      if (Math.abs(dx) > 1e-4) {
        slopes.push((points[j].y - points[i].y) / dx);
      }
    }
  }

  if (slopes.length === 0) return { slope: 0, lowerSlope: 0, upperSlope: 0 };
  slopes.sort((a, b) => a - b);

  const mid = Math.floor(slopes.length / 2);
  const slope = slopes.length % 2 === 0 ? (slopes[mid - 1] + slopes[mid]) / 2 : slopes[mid];
  const lowerSlope = slopes[Math.floor(slopes.length * 0.25)] ?? slope;
  const upperSlope = slopes[Math.floor(slopes.length * 0.75)] ?? slope;

  return {
    slope: Number(slope.toFixed(4)),
    lowerSlope: Number(lowerSlope.toFixed(4)),
    upperSlope: Number(upperSlope.toFixed(4))
  };
}

/**
 * Two-sided CUSUM (Cumulative Sum) detector on residual series.
 */
export function computeCusum(residuals, allowance = 0.25) {
  let pos = 0;
  let neg = 0;
  let maxCusum = 0;
  for (const r of residuals) {
    pos = Math.max(0, pos + r - allowance);
    neg = Math.max(0, neg - r - allowance);
    maxCusum = Math.max(maxCusum, pos, neg);
  }
  return Number(maxCusum.toFixed(3));
}

/**
 * Evaluates sensor health for a single sensor channel ('temperature' | 'pressure' | 'humidity').
 * @param {string} sensor
 * @param {Array<{ ts: string, residual: number }>} residualSeries Sorted oldest -> newest
 */
export function evaluateSensorHealth(sensor, residualSeries = []) {
  const limits = SENSOR_LIMITS[sensor] || SENSOR_LIMITS.temperature;
  if (!residualSeries || residualSeries.length < 3) {
    return {
      sensor,
      health_score: 98,
      drift_slope: 0,
      cusum_score: 0,
      current_residual: 0,
      days_to_maintenance: 90,
      uncertainty_band: { min_days: 75, max_days: 110 },
      status: 'healthy'
    };
  }

  const t0 = new Date(residualSeries[0].ts).getTime();
  const points = residualSeries.map((pt) => ({
    xDays: Math.max(0, (new Date(pt.ts).getTime() - t0) / 86400000),
    y: pt.residual
  }));

  const { slope, lowerSlope, upperSlope } = theilSenSlope(points);
  const absSlope = Math.abs(slope);

  // Recent median residual (robust to one-off spikes)
  const tail = residualSeries.slice(-5).map((p) => p.residual).sort((a, b) => a - b);
  const currentResidual = tail[Math.floor(tail.length / 2)] ?? 0;
  const absResidual = Math.abs(currentResidual);

  const cusum = computeCusum(
    residualSeries.slice(-24).map((p) => p.residual),
    limits.failResidual * 0.15
  );

  // Compute remaining margin until calibration limit
  const marginLeft = Math.max(0, limits.failResidual - absResidual);
  let daysToMaintenance = 90;
  let minDays = 75;
  let maxDays = 110;

  if (absSlope >= 0.015) {
    daysToMaintenance = Math.max(1, Math.min(120, Math.round(marginLeft / absSlope)));
    const fastRate = Math.max(absSlope, Math.abs(upperSlope), Math.abs(lowerSlope), 0.02);
    const slowRate = Math.max(0.01, Math.min(Math.abs(upperSlope) || absSlope, Math.abs(lowerSlope) || absSlope));
    minDays = Math.max(1, Math.round(marginLeft / fastRate));
    maxDays = Math.min(150, Math.max(minDays + 1, Math.round(marginLeft / slowRate)));
  }

  // Health score 0..100 combining residual magnitude, drift velocity, and CUSUM
  const residualPenalty = Math.min(55, (absResidual / limits.failResidual) * 52);
  const driftPenalty = Math.min(30, (absSlope / limits.maxDailyDrift) * 28);
  const cusumPenalty = Math.min(20, cusum * 2.5);
  const healthScore = Number(Math.max(5, Math.min(100, 100 - residualPenalty - driftPenalty - cusumPenalty)).toFixed(1));

  let status = 'healthy';
  if (healthScore < 45 || daysToMaintenance <= 7) status = 'maintenance_due';
  else if (healthScore < 75 || daysToMaintenance <= 21) status = 'watch';

  return {
    sensor,
    health_score: healthScore,
    drift_slope: slope,
    cusum_score: cusum,
    current_residual: Number(currentResidual.toFixed(3)),
    days_to_maintenance: daysToMaintenance,
    uncertainty_band: { min_days: minDays, max_days: maxDays },
    status
  };
}
