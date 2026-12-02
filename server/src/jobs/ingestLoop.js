import cron from 'node-cron';
import { store } from '../db/store.js';
import { env } from '../config/env.js';
import { getReadingsFromOpenMeteo, getCachedOpenMeteoReading } from '../services/openMeteo.js';
import { generateSyntheticReading } from '../sim/generator.js';
import { ingestSingleReading } from '../sim/injector.js';
import { broadcastSse } from '../services/sseBroker.js';

let simTimer = null;
let cronJobs = [];
let simCursor = 0;

export async function syncOpenMeteoOnce() {
  const res = await getReadingsFromOpenMeteo(store.stations);
  if (res.ok) {
    store.lastOpenMeteoSync = new Date().toISOString();
  }
  return res;
}

/**
 * Simulator tick: emits realistic live readings for a rotating batch of stations every few seconds
 * (blended with cached Open-Meteo anchor values when available) so the 3D globe feels alive.
 */
function runSimulatorTick() {
  if (!store.initialized || store.stations.length === 0) return;

  const batchSize = 3;
  for (let i = 0; i < batchSize; i++) {
    const station = store.stations[(simCursor + i) % store.stations.length];
    // Do not overwrite an active fault state immediately on the same station
    if (station.status === 'fault') continue;

    const anchor = getCachedOpenMeteoReading(station.id);
    const driftOffset = store.activeSimDrift.get(station.id)?.tempOffsetC || 0;
    const raw = generateSyntheticReading(station, new Date(), anchor, driftOffset);

    try {
      ingestSingleReading(store, raw);
    } catch {
      // Ignore transient tick errors
    }
  }
  simCursor = (simCursor + batchSize) % store.stations.length;
}

export function startBackgroundJobs() {
  // Initial Open-Meteo fetch (non-blocking)
  syncOpenMeteoOnce().then((res) => {
    console.log(`[Open-Meteo] Initial sync: ${res.source} (${res.data?.size || 0} stations cached)`);
  });

  // 1. Weather fetch every N minutes (default 15)
  const intervalMin = Math.max(5, Math.min(59, env.fetchIntervalMin));
  cronJobs.push(
    cron.schedule(`*/${intervalMin} * * * *`, async () => {
      await syncOpenMeteoOnce();
    })
  );

  // 2. AI-3 Sensor Health & Predictive Maintenance job every 5 minutes
  cronJobs.push(
    cron.schedule('*/5 * * * *', () => {
      store.recomputeAllHealth();
      broadcastSse('health_refresh', { ts: new Date().toISOString() });
    })
  );

  // 3. Simulator live stream tick every ~3.5s in DEMO_MODE
  if (env.demoMode) {
    simTimer = setInterval(runSimulatorTick, env.simulatorIntervalMs);
  }
}

export function stopBackgroundJobs() {
  if (simTimer) clearInterval(simTimer);
  for (const job of cronJobs) {
    job.stop();
  }
  cronJobs = [];
}
