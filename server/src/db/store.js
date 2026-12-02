import crypto from 'node:crypto';
import { INDIAN_AWS_STATIONS, computeStationNeighbors } from '../seed/seedStations.js';
import { expectedStationBaseline, generateSyntheticReading } from '../sim/generator.js';
import { DEFAULT_DETECTOR_WEIGHTS } from '../engine/ensemble.js';
import { evaluateSensorHealth } from '../engine/health.js';
import { getSupabaseAdmin } from './supabase.js';
import { env } from '../config/env.js';

const MAX_READINGS_PER_STATION = 240;
const MAX_ANOMALIES = 300;

class SkyGuardStore {
  constructor() {
    this.stations = [];
    this.neighborsByStation = new Map();
    this.baselines = new Map(); // `${stationId}:${hour}:${month}` -> { temperature, pressure, humidity }
    this.readingsByStation = new Map();
    this.anomalies = [];
    this.sensorHealth = new Map(); // `${stationId}:${sensor}` -> healthObj
    this.residualHistory = new Map(); // `${stationId}:${sensor}` -> [{ ts, residual }]
    this.detectorWeights = new Map(); // stationId -> weights obj
    this.sensitivityOffsets = new Map(); // stationId -> number
    this.profiles = new Map(); // userId -> profile
    this.subscriptions = [];
    this.apiKeys = [];
    this.injectedTests = [];
    this.activeSimDrift = new Map(); // stationId -> { tempOffsetC }
    this.initialized = false;
    this.lastOpenMeteoSync = null;
  }

  init() {
    if (this.initialized) return;

    // 1. Seed 30 Indian AWS stations
    this.stations = INDIAN_AWS_STATIONS.map((s) => ({
      ...s,
      status: 'normal',
      owner_id: null,
      last_reading: null,
      created_at: new Date().toISOString()
    }));

    // 2. Compute Haversine 5-nearest neighbors
    this.recomputeAllNeighbors();

    // 3. Build seasonal baselines (station x hour x month) + default weights
    for (const station of this.stations) {
      this.detectorWeights.set(station.id, { ...DEFAULT_DETECTOR_WEIGHTS });
      this.sensitivityOffsets.set(station.id, 0);
      this.readingsByStation.set(station.id, []);

      for (let month = 1; month <= 12; month++) {
        for (let hour = 0; hour < 24; hour++) {
          this.baselines.set(
            `${station.id}:${hour}:${month}`,
            expectedStationBaseline(station, month, hour)
          );
        }
      }
    }

    // 4. Seed 36 hours of smooth history (every 30 min = 72 points per station)
    const now = Date.now();
    for (let step = 72; step >= 1; step--) {
      const tsDate = new Date(now - step * 30 * 60 * 1000);
      for (const station of this.stations) {
        const driftOffset =
          station.id === 'aws-patiala'
            ? 0.2 + ((72 - step) / 72) * 1.25
            : station.id === 'aws-jaipur'
            ? 0.1 + ((72 - step) / 72) * 0.55
            : 0;
        const r = generateSyntheticReading(station, tsDate, null, driftOffset);
        const reading = {
          id: crypto.randomUUID(),
          ...r,
          is_anomaly: false,
          event_type: 'normal',
          corrected_json: null
        };
        this.readingsByStation.get(station.id).push(reading);
        station.last_reading = reading;
      }
    }

    // 5. Seed 14 days of daily residual series for AI-3 predictive maintenance
    for (const station of this.stations) {
      for (const sensor of ['temperature', 'pressure', 'humidity']) {
        const series = [];
        for (let day = 14; day >= 0; day--) {
          const ts = new Date(now - day * 86400000).toISOString();
          let residual = (Math.random() - 0.5) * 0.12;
          if (station.id === 'aws-patiala' && sensor === 'temperature') {
            // Matches PDF example: +0.2 C at start -> +1.4 C after 14 days (~0.086 C/day)
            residual = Number((0.2 + (14 - day) * 0.086).toFixed(3));
          } else if (station.id === 'aws-jaipur' && sensor === 'humidity') {
            residual = Number((1.1 + (14 - day) * 0.38).toFixed(3));
          } else if (station.id === 'aws-kanpur' && sensor === 'pressure') {
            residual = Number((0.5 + (14 - day) * 0.18).toFixed(3));
          }
          series.push({ ts, residual });
        }
        this.residualHistory.set(`${station.id}:${sensor}`, series);
      }
    }
    this.activeSimDrift.set('aws-patiala', { tempOffsetC: 1.4 });
    this.recomputeAllHealth();

    // 6. Seed Demo Users (Free, Pro, Network) for zero-friction local testing
    this.profiles.set('demo-free', {
      id: 'demo-free',
      email: 'free@skyguard.in',
      name: 'Arjun Mehta (Free)',
      role: 'operator',
      plan: 'free',
      plan_expires_at: null
    });
    this.profiles.set('demo-pro', {
      id: 'demo-pro',
      email: 'pro@skyguard.in',
      name: 'Dr. Kavita Rao (Pro)',
      role: 'operator',
      plan: 'pro',
      plan_expires_at: new Date(now + 90 * 86400000).toISOString()
    });
    this.profiles.set('demo-network', {
      id: 'demo-network',
      email: 'admin@skyguard.in',
      name: 'IMD Command (Network)',
      role: 'admin',
      plan: 'network',
      plan_expires_at: new Date(now + 365 * 86400000).toISOString()
    });

    this.initialized = true;
  }

  recomputeAllNeighbors() {
    const edges = computeStationNeighbors(this.stations, 5, 250);
    this.neighborsByStation.clear();
    for (const edge of edges) {
      if (!this.neighborsByStation.has(edge.station_id)) {
        this.neighborsByStation.set(edge.station_id, []);
      }
      this.neighborsByStation.get(edge.station_id).push(edge);
    }
  }

  getStation(stationId) {
    return this.stations.find((s) => s.id === stationId) || null;
  }

  getBaseline(stationId, tsInput = new Date()) {
    const d = new Date(tsInput);
    const key = `${stationId}:${d.getHours()}:${d.getMonth() + 1}`;
    const found = this.baselines.get(key);
    if (found) return found;
    const station = this.getStation(stationId);
    return station
      ? expectedStationBaseline(station, d.getMonth() + 1, d.getHours())
      : expectedStationBaseline({ lat: 23, elevation_m: 150, name: 'Generic' }, 6, 12);
  }

  getRecentReadings(stationId, limit = 50) {
    const arr = this.readingsByStation.get(stationId) || [];
    return arr.slice(-limit);
  }

  getNeighborReadings(stationId) {
    const edges = this.neighborsByStation.get(stationId) || [];
    const nowMonth = new Date().getMonth() + 1;
    const nowHour = new Date().getHours();
    return edges.map((edge) => {
      const neighborStation = this.getStation(edge.neighbor_id);
      const list = this.readingsByStation.get(edge.neighbor_id) || [];
      const latest = list[list.length - 1] || null;
      const nBase = this.baselines.get(`${edge.neighbor_id}:${nowHour}:${nowMonth}`);
      return {
        neighborStation,
        distance_km: edge.distance_km,
        weight: edge.weight,
        reading: latest,
        baselineTemp: nBase?.temperature?.typical_value ?? latest?.temperature_c
      };
    });
  }

  saveProcessedReading(pipelineResult) {
    const { reading, ensemble, consensus, explanation, isFault, isEvent } = pipelineResult;
    const station = this.getStation(reading.station_id);
    if (!station) return null;

    const savedReading = {
      id: crypto.randomUUID(),
      ...reading
    };

    const list = this.readingsByStation.get(station.id) || [];
    list.push(savedReading);
    if (list.length > MAX_READINGS_PER_STATION) {
      list.splice(0, list.length - MAX_READINGS_PER_STATION);
    }
    this.readingsByStation.set(station.id, list);
    station.last_reading = savedReading;

    // Update station status
    if (isFault) {
      station.status = 'fault';
    } else if (isEvent) {
      station.status = 'warning';
    } else if (station.status === 'fault' && !isFault) {
      station.status = 'healed';
    } else {
      station.status = 'normal';
    }

    // Auto-quarantine: only update seasonal baseline & residual health with non-anomalous readings (unless drift)
    if (!isFault && consensus?.expected?.temperature_c != null && savedReading.temperature_c != null) {
      const residualT = Number((savedReading.temperature_c - consensus.expected.temperature_c).toFixed(3));
      const key = `${station.id}:temperature`;
      const series = this.residualHistory.get(key) || [];
      series.push({ ts: savedReading.ts, residual: residualT });
      if (series.length > 60) series.shift();
      this.residualHistory.set(key, series);
    }

    let anomalyRecord = null;
    if (isFault || isEvent) {
      anomalyRecord = {
        id: crypto.randomUUID(),
        reading_id: savedReading.id,
        station_id: station.id,
        station_name: station.name,
        state: station.state,
        type: isEvent ? 'real_event' : 'sensor_fault',
        severity: isEvent ? 'medium' : ensemble.severity,
        confidence: ensemble.confidence,
        root_cause: isEvent ? 'weather-event' : ensemble.rootCause,
        explanation_json: explanation,
        corrected_json: savedReading.corrected_json,
        raw_reading: {
          temperature_c: savedReading.temperature_c,
          pressure_hpa: savedReading.pressure_hpa,
          humidity_pct: savedReading.humidity_pct
        },
        status: 'open',
        created_at: savedReading.ts
      };

      this.anomalies.unshift(anomalyRecord);
      if (this.anomalies.length > MAX_ANOMALIES) {
        this.anomalies.length = MAX_ANOMALIES;
      }
    }

    // Async mirror to Supabase if configured (non-blocking for <5ms ingest)
    this.syncReadingToSupabase(savedReading, anomalyRecord);

    return { reading: savedReading, anomaly: anomalyRecord, station };
  }

  recomputeAllHealth() {
    for (const station of this.stations) {
      for (const sensor of ['temperature', 'pressure', 'humidity']) {
        const series = this.residualHistory.get(`${station.id}:${sensor}`) || [];
        const health = evaluateSensorHealth(sensor, series);
        this.sensorHealth.set(`${station.id}:${sensor}`, {
          station_id: station.id,
          station_name: station.name,
          state: station.state,
          ...health,
          updated_at: new Date().toISOString()
        });
      }
    }
  }

  getStationHealth(stationId) {
    return ['temperature', 'pressure', 'humidity']
      .map((sensor) => this.sensorHealth.get(`${stationId}:${sensor}`))
      .filter(Boolean);
  }

  getMaintenanceQueue() {
    return Array.from(this.sensorHealth.values()).sort(
      (a, b) => a.health_score - b.health_score
    );
  }

  addStation(stationInput) {
    const id =
      stationInput.id ||
      `aws-${stationInput.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (this.getStation(id)) {
      return this.getStation(id);
    }
    const station = {
      id,
      name: stationInput.name.endsWith('AWS') ? stationInput.name : `${stationInput.name} AWS`,
      lat: Number(stationInput.lat),
      lng: Number(stationInput.lng),
      elevation_m: Number(stationInput.elevation_m || 100),
      state: stationInput.state || 'India',
      status: 'normal',
      owner_id: stationInput.owner_id || null,
      created_at: new Date().toISOString()
    };

    this.stations.push(station);
    this.detectorWeights.set(station.id, { ...DEFAULT_DETECTOR_WEIGHTS });
    this.sensitivityOffsets.set(station.id, 0);
    this.readingsByStation.set(station.id, []);

    for (let month = 1; month <= 12; month++) {
      for (let hour = 0; hour < 24; hour++) {
        this.baselines.set(
          `${station.id}:${hour}:${month}`,
          expectedStationBaseline(station, month, hour)
        );
      }
    }

    const r = generateSyntheticReading(station, new Date());
    const initialReading = {
      id: crypto.randomUUID(),
      ...r,
      is_anomaly: false,
      event_type: 'normal',
      corrected_json: null
    };
    this.readingsByStation.get(station.id).push(initialReading);
    station.last_reading = initialReading;

    this.recomputeAllNeighbors();
    this.recomputeAllHealth();
    return station;
  }

  getNetworkStats() {
    const totalStations = this.stations.length;
    const faultCount = this.stations.filter((s) => s.status === 'fault').length;
    const warningCount = this.stations.filter((s) => s.status === 'warning').length;
    const healedCount = this.stations.filter((s) => s.status === 'healed').length;
    const healthyCount = totalStations - faultCount - warningCount;

    const reviewed = this.anomalies.filter((a) => a.status !== 'open');
    const falseAlarms = reviewed.filter((a) => a.status === 'false_alarm').length;
    const falseAlarmRatePct =
      reviewed.length > 0 ? Number(((falseAlarms / reviewed.length) * 100).toFixed(1)) : 4.2;

    return {
      totalStations,
      healthyCount,
      faultCount,
      warningCount,
      healedCount,
      openAnomalies: this.anomalies.filter((a) => a.status === 'open').length,
      totalAnomalies: this.anomalies.length,
      falseAlarmRatePct,
      storageMode: env.hasSupabase ? 'supabase+hot-cache' : 'local-seeded-engine',
      lastOpenMeteoSync: this.lastOpenMeteoSync
    };
  }

  async syncReadingToSupabase(reading, anomaly) {
    const sb = getSupabaseAdmin();
    if (!sb) return;
    try {
      await sb.from('readings').insert({
        id: reading.id,
        station_id: reading.station_id,
        ts: reading.ts,
        temperature_c: reading.temperature_c,
        pressure_hpa: reading.pressure_hpa,
        humidity_pct: reading.humidity_pct,
        is_anomaly: reading.is_anomaly,
        event_type: reading.event_type,
        corrected_json: reading.corrected_json,
        source: reading.source
      });

      if (anomaly) {
        await sb.from('anomalies').insert({
          id: anomaly.id,
          reading_id: anomaly.reading_id,
          station_id: anomaly.station_id,
          type: anomaly.type,
          severity: anomaly.severity,
          confidence: anomaly.confidence,
          root_cause: anomaly.root_cause,
          explanation_json: anomaly.explanation_json,
          status: anomaly.status,
          created_at: anomaly.created_at
        });
      }
    } catch {
      // Keep hot-cache resilient even if Supabase table isn't provisioned yet
    }
  }

  async pushStationsToSupabase() {
    const sb = getSupabaseAdmin();
    if (!sb) return { synced: false, reason: 'Supabase env vars not configured' };

    const stationRows = this.stations.map(({ last_reading, ...rest }) => rest);
    await sb.from('stations').upsert(stationRows, { onConflict: 'id' });

    const neighborRows = [];
    for (const edges of this.neighborsByStation.values()) {
      neighborRows.push(...edges);
    }
    if (neighborRows.length > 0) {
      await sb.from('station_neighbors').upsert(neighborRows, { onConflict: 'station_id,neighbor_id' });
    }
    return { synced: true, stations: stationRows.length, neighbors: neighborRows.length };
  }
}

export const store = new SkyGuardStore();
