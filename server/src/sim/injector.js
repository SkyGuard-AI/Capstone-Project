import { processReadingPipeline } from '../engine/pipeline.js';
import { generateSyntheticReading } from './generator.js';
import { broadcastSse } from '../services/sseBroker.js';

/**
 * Ingests a single reading through the 5-step SkyGuard AI pipeline,
 * saves it to the store, and broadcasts SSE events in < 1s.
 */
export function ingestSingleReading(store, rawReading) {
  const station = store.getStation(rawReading.station_id);
  if (!station) {
    throw new Error(`Unknown station_id: ${rawReading.station_id}`);
  }

  const ts = rawReading.ts || new Date().toISOString();
  const baseline = store.getBaseline(station.id, ts);
  const recentReadings = store.getRecentReadings(station.id, 60);
  const neighborReadings = store.getNeighborReadings(station.id);
  const weights = store.detectorWeights.get(station.id);
  const sensitivityOffset = store.sensitivityOffsets.get(station.id) || 0;

  const pipelineResult = processReadingPipeline({
    station,
    reading: { ...rawReading, ts },
    baseline,
    recentReadings,
    neighborReadings,
    weights,
    sensitivityOffset
  });

  const saved = store.saveProcessedReading(pipelineResult);
  if (!saved) return null;

  broadcastSse('reading', {
    station_id: station.id,
    station_name: station.name,
    status: station.status,
    reading: saved.reading,
    consensus: pipelineResult.consensus,
    latencyMs: pipelineResult.latencyMs
  });

  if (saved.anomaly) {
    broadcastSse('anomaly', saved.anomaly);
  }

  return { ...pipelineResult, saved };
}

/**
 * Injects controlled fault or weather-event scenarios for live demo & evaluation.
 * Supported scenarios: spike | frozen | drift | dropout | physics | heatwave
 */
export function injectScenario(store, { stationId = 'aws-ludhiana', scenario = 'spike', params = {} }) {
  const station = store.getStation(stationId);
  if (!station) throw new Error(`Unknown station: ${stationId}`);

  const baseline = store.getBaseline(station.id, new Date());
  const latest = station.last_reading || generateSyntheticReading(station, new Date());
  const results = [];

  if (scenario === 'heatwave') {
    // Shift target station AND its nearest neighbors simultaneously by +9.5 C (Real meteorological event!)
    const shiftC = Number(params.deltaC ?? 9.5);
    const neighborEdges = store.neighborsByStation.get(station.id) || [];
    const clusterIds = [station.id, ...neighborEdges.map((e) => e.neighbor_id)];

    // Stage simultaneous regional weather front readings first so every station sees
    // the concurrent shift across its neighbors (just like a real atmospheric front).
    const stagedPayloads = [];
    for (const id of [...clusterIds].reverse()) {
      const s = store.getStation(id);
      if (!s) continue;
      const b = store.getBaseline(s.id, new Date());
      const payload = {
        station_id: s.id,
        ts: new Date().toISOString(),
        temperature_c: Number((b.temperature.typical_value + shiftC).toFixed(2)),
        pressure_hpa: Number((b.pressure.typical_value - 2.5).toFixed(2)),
        humidity_pct: Math.max(15, Number((b.humidity.typical_value - 12).toFixed(1))),
        source: 'injector:heatwave'
      };
      stagedPayloads.push(payload);
      // Pre-stage latest unflagged reading in station buffer for simultaneous spatial evaluation
      const list = store.readingsByStation.get(s.id) || [];
      const preReading = { ...payload, is_anomaly: false, event_type: 'real_event' };
      list.push(preReading);
      s.last_reading = preReading;
    }

    for (const payload of stagedPayloads) {
      const res = ingestSingleReading(store, payload);
      results.push(res);
    }

    return {
      scenario,
      stationId,
      affectedStations: clusterIds,
      results: results.map((r) => ({
        station_id: r.saved.station.id,
        classification: r.consensus.classification,
        isFault: r.isFault,
        confidence: r.ensemble.confidence,
        summary: r.consensus.summary
      }))
    };
  }

  if (scenario === 'spike') {
    const spikeTemp = params.temperature_c != null ? Number(params.temperature_c) : 55.0;
    const spikeHum = params.humidity_pct != null ? Number(params.humidity_pct) : 98.0;
    const spikePres = params.pressure_hpa != null ? Number(params.pressure_hpa) : 1003.0;
    const res = ingestSingleReading(store, {
      station_id: station.id,
      temperature_c: spikeTemp,
      pressure_hpa: spikePres,
      humidity_pct: spikeHum,
      source: 'injector:spike'
    });
    results.push(res);
  } else if (scenario === 'physics') {
    const res = ingestSingleReading(store, {
      station_id: station.id,
      temperature_c: Number(params.temperature_c ?? 52.0),
      humidity_pct: Number(params.humidity_pct ?? 97.0),
      pressure_hpa: Number((latest.pressure_hpa + 19.5).toFixed(2)),
      source: 'injector:physics'
    });
    results.push(res);
  } else if (scenario === 'frozen') {
    // Push 9 identical samples + 1 final sample so flatline detector fires immediately
    const frozenTemp = Number((latest.temperature_c ?? baseline.temperature.typical_value).toFixed(2));
    const frozenPres = Number((latest.pressure_hpa ?? baseline.pressure.typical_value).toFixed(2));
    const frozenHum = Number((latest.humidity_pct ?? baseline.humidity.typical_value).toFixed(2));
    const now = Date.now();
    for (let i = 9; i >= 0; i--) {
      const res = ingestSingleReading(store, {
        station_id: station.id,
        ts: new Date(now - i * 60000).toISOString(),
        temperature_c: frozenTemp,
        pressure_hpa: frozenPres,
        humidity_pct: frozenHum,
        source: 'injector:frozen'
      });
      if (i === 0) results.push(res);
    }
  } else if (scenario === 'drift') {
    // Inject progressive drift into residual history + reading so AI-3 catches maintenance need
    const key = `${station.id}:temperature`;
    const series = [];
    const now = Date.now();
    for (let day = 14; day >= 0; day--) {
      series.push({
        ts: new Date(now - day * 86400000).toISOString(),
        residual: Number((0.25 + (14 - day) * 0.11).toFixed(3))
      });
    }
    store.residualHistory.set(key, series);
    store.activeSimDrift.set(station.id, { tempOffsetC: 1.8 });
    store.recomputeAllHealth();

    const res = ingestSingleReading(store, {
      station_id: station.id,
      temperature_c: Number((baseline.temperature.typical_value + 4.8).toFixed(2)),
      pressure_hpa: baseline.pressure.typical_value,
      humidity_pct: baseline.humidity.typical_value,
      source: 'injector:drift'
    });
    results.push(res);
    broadcastSse('health', { station_id: station.id, health: store.getStationHealth(station.id) });
  } else if (scenario === 'dropout') {
    const res = ingestSingleReading(store, {
      station_id: station.id,
      temperature_c: null,
      pressure_hpa: null,
      humidity_pct: null,
      is_dropout: true,
      source: 'injector:dropout'
    });
    results.push(res);
  }

  return {
    scenario,
    stationId,
    results: results.map((r) => ({
      station_id: r.saved.station.id,
      classification: r.consensus.classification,
      isFault: r.isFault,
      confidence: r.ensemble.confidence,
      severity: r.ensemble.severity,
      rootCause: r.ensemble.rootCause,
      corrected: r.reading.corrected_json,
      explanation: r.explanation,
      latencyMs: r.latencyMs
    }))
  };
}

/**
 * Evaluation Benchmark: runs 100 labelled test cases (70 faults + 30 normal/real events)
 * and reports Precision, Recall, F1-Score, and Event-vs-Fault Accuracy.
 */
export function runAccuracyBenchmark(store) {
  const target = store.getStation('aws-ludhiana') || store.stations[0];
  const baseline = store.getBaseline(target.id, new Date());
  const nowMs = Date.now();

  // Construct clean isolated 5-minute history & healthy neighbors anchored to seasonal baseline
  const baseRecent = Array.from({ length: 30 }, (_, idx) => ({
    station_id: target.id,
    ts: new Date(nowMs - (30 - idx) * 5 * 60000).toISOString(),
    temperature_c: baseline.temperature.typical_value + Math.sin(idx / 4) * 0.35,
    pressure_hpa: baseline.pressure.typical_value + Math.cos(idx / 5) * 0.4,
    humidity_pct: baseline.humidity.typical_value + Math.sin(idx / 3) * 1.5,
    is_anomaly: false
  }));

  const edges = store.neighborsByStation.get(target.id) || [];
  const healthyNeighbors = edges.map((edge) => {
    const ns = store.getStation(edge.neighbor_id);
    const lapseDiff = (((ns?.elevation_m ?? target.elevation_m) - target.elevation_m) / 1000) * 6.5;
    const expectedNTemp = baseline.temperature.typical_value - lapseDiff;
    return {
      neighborStation: ns,
      distance_km: edge.distance_km,
      weight: edge.weight,
      baselineTemp: expectedNTemp,
      reading: {
        temperature_c: expectedNTemp,
        pressure_hpa: baseline.pressure.typical_value,
        humidity_pct: baseline.humidity.typical_pct ?? baseline.humidity.typical_value,
        is_anomaly: false
      }
    };
  });

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  const latencies = [];
  const breakdown = { spike: [0, 0], frozen: [0, 0], physics: [0, 0], dropout: [0, 0], heatwave: [0, 0], normal: [0, 0] };

  for (let i = 0; i < 100; i++) {
    let reading;
    let neighbors = healthyNeighbors;
    let recent = baseRecent;
    let expectedFault = false;
    let label = 'normal';

    if (i < 25) {
      label = 'spike';
      expectedFault = true;
      reading = {
        temperature_c: baseline.temperature.typical_value + 25 + (i % 15),
        pressure_hpa: baseline.pressure.typical_value,
        humidity_pct: baseline.humidity.typical_value
      };
    } else if (i < 45) {
      label = 'physics';
      expectedFault = true;
      reading = {
        temperature_c: 50 + (i % 6),
        pressure_hpa: baseline.pressure.typical_value + 20,
        humidity_pct: 96
      };
    } else if (i < 60) {
      label = 'frozen';
      expectedFault = true;
      const val = baseline.temperature.typical_value;
      recent = Array.from({ length: 10 }, (_, k) => ({
        station_id: target.id,
        ts: new Date(Date.now() - (10 - k) * 60000).toISOString(),
        temperature_c: val,
        pressure_hpa: baseline.pressure.typical_value,
        humidity_pct: baseline.humidity.typical_value,
        is_anomaly: false
      }));
      reading = {
        temperature_c: val,
        pressure_hpa: baseline.pressure.typical_value,
        humidity_pct: baseline.humidity.typical_value
      };
    } else if (i < 70) {
      label = 'dropout';
      expectedFault = true;
      reading = { temperature_c: null, pressure_hpa: null, humidity_pct: null, is_dropout: true };
    } else if (i < 85) {
      label = 'heatwave';
      expectedFault = false;
      const shift = 9.0;
      reading = {
        temperature_c: baseline.temperature.typical_value + shift,
        pressure_hpa: baseline.pressure.typical_value - 2,
        humidity_pct: Math.max(15, baseline.humidity.typical_value - 10)
      };
      neighbors = healthyNeighbors.map((n) => ({
        ...n,
        reading: {
          ...n.reading,
          temperature_c: (n.reading?.temperature_c ?? 21) + shift
        }
      }));
    } else {
      label = 'normal';
      expectedFault = false;
      reading = {
        temperature_c: baseline.temperature.typical_value + ((i % 3) - 1) * 0.6,
        pressure_hpa: baseline.pressure.typical_value + 0.4,
        humidity_pct: baseline.humidity.typical_value + 2
      };
    }

    const res = processReadingPipeline({
      station: target,
      reading: { ...reading, ts: new Date().toISOString() },
      baseline,
      recentReadings: recent,
      neighborReadings: neighbors
    });

    latencies.push(res.latencyMs);
    const predictedFault = res.isFault;

    if (expectedFault && predictedFault) tp++;
    else if (!expectedFault && predictedFault) fp++;
    else if (expectedFault && !predictedFault) fn++;
    else tn++;

    breakdown[label][1] += 1;
    if (predictedFault === expectedFault) breakdown[label][0] += 1;
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 1;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / 100;
  const avgLatencyMs = latencies.reduce((a, b) => a + b, 0) / latencies.length;

  return {
    totalCases: 100,
    tp,
    fp,
    fn,
    tn,
    precision: Number((precision * 100).toFixed(1)),
    recall: Number((recall * 100).toFixed(1)),
    f1Score: Number((f1 * 100).toFixed(1)),
    accuracy: Number((accuracy * 100).toFixed(1)),
    avgLatencyMs: Number(avgLatencyMs.toFixed(2)),
    breakdown: Object.fromEntries(
      Object.entries(breakdown).map(([k, [correct, total]]) => [k, { correct, total }])
    ),
    executedAt: new Date().toISOString()
  };
}
