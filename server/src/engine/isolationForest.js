/**
 * Pure-JavaScript Isolation Forest on the 3-variable vector:
 * [temperature_c, pressure_hpa, humidity_pct]
 * Detects hidden multivariate anomalies without any Python runtime.
 */

function harmonicNumber(n) {
  if (n <= 1) return 0;
  return Math.log(n) + 0.5772156649;
}

function cFactor(n) {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  return 2 * harmonicNumber(n - 1) - (2 * (n - 1)) / n;
}

function seededRandom(seedObj) {
  seedObj.s = (seedObj.s * 1664525 + 1013904223) >>> 0;
  return seedObj.s / 4294967296;
}

function buildTree(points, depth, maxDepth, rngSeed) {
  if (depth >= maxDepth || points.length <= 1) {
    return { size: points.length };
  }

  const dims = points[0].length;
  const feature = Math.floor(seededRandom(rngSeed) * dims);
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (p[feature] < min) min = p[feature];
    if (p[feature] > max) max = p[feature];
  }

  if (max - min < 1e-9) {
    return { size: points.length };
  }

  const splitVal = min + seededRandom(rngSeed) * (max - min);
  const left = [];
  const right = [];
  for (const p of points) {
    if (p[feature] < splitVal) left.push(p);
    else right.push(p);
  }

  return {
    feature,
    splitVal,
    left: buildTree(left, depth + 1, maxDepth, rngSeed),
    right: buildTree(right, depth + 1, maxDepth, rngSeed)
  };
}

function pathLength(point, node, depth) {
  if (node.size !== undefined) {
    return depth + cFactor(node.size);
  }
  if (point[node.feature] < node.splitVal) {
    return pathLength(point, node.left, depth + 1);
  }
  return pathLength(point, node.right, depth + 1);
}

export class IsolationForest {
  constructor({ numTrees = 48, sampleSize = 64, seed = 42 } = {}) {
    this.numTrees = numTrees;
    this.sampleSize = sampleSize;
    this.seed = seed;
    this.trees = [];
    this.effectiveSampleSize = 0;
  }

  fit(vectors) {
    if (!vectors || vectors.length < 4) {
      this.trees = [];
      return this;
    }
    const rngSeed = { s: this.seed };
    const subSize = Math.min(this.sampleSize, vectors.length);
    const maxDepth = Math.ceil(Math.log2(subSize));
    this.effectiveSampleSize = subSize;
    this.trees = [];

    for (let t = 0; t < this.numTrees; t++) {
      const sample = [];
      for (let i = 0; i < subSize; i++) {
        const idx = Math.floor(seededRandom(rngSeed) * vectors.length);
        sample.push(vectors[idx]);
      }
      this.trees.push(buildTree(sample, 0, maxDepth, rngSeed));
    }
    return this;
  }

  score(vector) {
    if (!this.trees.length || this.effectiveSampleSize < 2) return 0;
    let totalPath = 0;
    for (const tree of this.trees) {
      totalPath += pathLength(vector, tree, 0);
    }
    const avgPath = totalPath / this.trees.length;
    const c = cFactor(this.effectiveSampleSize) || 1;
    // Standard Isolation Forest anomaly score s(x, n) = 2^(-E(h(x)) / c(n))
    const rawScore = Math.pow(2, -avgPath / c);
    // Rescale so ~0.5 (normal) maps near 0 and >=0.65 maps strongly toward 1
    const normalized = Math.max(0, Math.min(1, (rawScore - 0.45) / 0.35));
    return Number(normalized.toFixed(4));
  }
}

export function scoreWithIsolationForest(reading, history = []) {
  const validHistory = history.filter(
    (r) =>
      !r.is_anomaly &&
      r.temperature_c != null &&
      r.pressure_hpa != null &&
      r.humidity_pct != null
  );

  if (
    reading.temperature_c == null ||
    reading.pressure_hpa == null ||
    reading.humidity_pct == null ||
    validHistory.length < 8
  ) {
    return { score: 0, trainedOn: validHistory.length };
  }

  const vectors = validHistory.slice(-128).map((r) => [
    r.temperature_c,
    r.pressure_hpa,
    r.humidity_pct
  ]);

  const forest = new IsolationForest({ numTrees: 48, sampleSize: Math.min(64, vectors.length), seed: 26073 });
  forest.fit(vectors);

  const score = forest.score([
    reading.temperature_c,
    reading.pressure_hpa,
    reading.humidity_pct
  ]);

  return { score, trainedOn: vectors.length };
}
