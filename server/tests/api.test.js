import test from 'node:test';
import assert from 'node:assert/strict';

import { store } from '../src/db/store.js';
import { injectScenario, runAccuracyBenchmark } from '../src/sim/injector.js';
import { chatWithSkyGuard } from '../src/services/geminiService.js';
import { signDemoToken, verifyDemoToken, requireAuth } from '../src/middleware/auth.js';

test('Store initializes 30 Indian AWS stations and Patiala drift queue', () => {
  store.init();
  assert.equal(store.stations.length, 30);
  const queue = store.getMaintenanceQueue();
  const patialaTemp = queue.find((m) => m.station_id === 'aws-patiala' && m.sensor === 'temperature');
  assert.ok(patialaTemp, 'Patiala temperature health entry exists');
  assert.ok(patialaTemp.days_to_maintenance <= 10, `Expected Patiala due <= 10d, got ${patialaTemp.days_to_maintenance}`);
});

test('Auth Guard blocks unauthenticated requests with 401 and verifies signed demo tokens', () => {
  const token = signDemoToken({ id: 'demo-test-1', email: 'cse@skyguard.in' });
  const claims = verifyDemoToken(token);
  assert.equal(claims.id, 'demo-test-1');
  assert.equal(claims.email, 'cse@skyguard.in');

  let statusCode = 200;
  let payload = null;
  const req = { user: null };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      payload = body;
      return this;
    }
  };
  let nextCalled = false;
  requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.equal(payload.code, 'AUTH_REQUIRED');
});

test('Injector distinguishes Ludhiana 55C spike (fault) vs 5-station heatwave (real_event)', () => {
  store.init();

  const heatwave = injectScenario(store, { stationId: 'aws-ludhiana', scenario: 'heatwave' });
  assert.ok(heatwave.affectedStations.length >= 5);
  assert.equal(heatwave.results.some((r) => r.classification === 'real_event'), true);

  const spike = injectScenario(store, {
    stationId: 'aws-ludhiana',
    scenario: 'spike',
    params: { temperature_c: 55, humidity_pct: 98, pressure_hpa: 1003 }
  });
  assert.equal(spike.results[0].isFault, true);
  assert.equal(spike.results[0].classification, 'sensor_fault');
  assert.ok(spike.results[0].corrected?.temperature_c != null);
});

test('100-case evaluation benchmark achieves >= 90% precision and recall', () => {
  store.init();
  const report = runAccuracyBenchmark(store);
  assert.equal(report.totalCases, 100);
  assert.ok(report.precision >= 90, `Expected precision >= 90%, got ${report.precision}%`);
  assert.ok(report.recall >= 90, `Expected recall >= 90%, got ${report.recall}%`);
});

test('Gemini Co-Pilot chat service responds cleanly with grounded fallback when no API key set', async () => {
  store.init();
  const reply = await chatWithSkyGuard({
    message: 'Which sensors need maintenance?',
    context: {
      stats: store.getNetworkStats(),
      recentAnomalies: store.anomalies.slice(0, 3),
      maintenanceQueue: store.getMaintenanceQueue().slice(0, 3)
    }
  });
  assert.ok(reply.text && reply.text.length > 20);
});
