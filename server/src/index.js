import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { store } from './db/store.js';
import { attachUser, requireAuth, requireIngestAuth } from './middleware/auth.js';
import { startBackgroundJobs, syncOpenMeteoOnce } from './jobs/ingestLoop.js';
import { getGeminiStatus } from './services/geminiService.js';

import authRoutes from './routes/authRoutes.js';
import stationRoutes from './routes/stations.js';
import readingRoutes from './routes/readings.js';
import anomalyRoutes from './routes/anomalies.js';
import healthRoutes from './routes/health.js';
import alertRoutes from './routes/alerts.js';
import labRoutes from './routes/lab.js';
import exportRoutes from './routes/export.js';
import billingRoutes from './routes/billing.js';
import aiRoutes from './routes/ai.js';

store.init();

const app = express();

const allowedOrigins = env.clientOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: env.clientOrigin === '*' ? true : [...new Set([...allowedOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173'])],
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(attachUser);

// Public health & auth endpoints
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'skyguard-ai-server',
    timestamp: new Date().toISOString(),
    stats: store.getNetworkStats(),
    gemini: getGeminiStatus()
  });
});

app.use('/api/auth', authRoutes);

// Edge / Simulator ingestion (requires user JWT OR valid x-ingest-key)
app.use('/api', (req, res, next) => {
  if (req.path === '/ingest') {
    return requireIngestAuth(req, res, next);
  }
  return next();
}, readingRoutes);

// Billing routes (webhook verified by Razorpay HMAC signature; checkout/verify/history require auth)
app.use(
  '/api/billing',
  (req, res, next) => (req.path === '/webhook' ? next() : requireAuth(req, res, next)),
  billingRoutes
);

// Protected Mission Control APIs (Strict Auth Guard: requireAuth)
app.post('/api/sync-open-meteo', requireAuth, async (_req, res) => {
  const result = await syncOpenMeteoOnce();
  res.json({
    ok: result.ok,
    source: result.source,
    stationsCached: result.data?.size || 0,
    error: result.error || null
  });
});

app.use('/api/stations', requireAuth, stationRoutes);
app.use('/api/anomalies', requireAuth, anomalyRoutes);
app.use('/api/health', requireAuth, healthRoutes);
app.use('/api', requireAuth, alertRoutes);
app.use('/api/lab', requireAuth, labRoutes);
app.use('/api', requireAuth, exportRoutes);
app.use('/api/ai', requireAuth, aiRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(env.port, () => {
  console.log(`\n🚀 SkyGuard AI Backend listening on http://localhost:${env.port}`);
  console.log(`   Storage Mode : ${store.getNetworkStats().storageMode}`);
  console.log(`   Auth Guard   : Strict JWT / Demo Token required for all dashboard routes`);
  console.log(`   Gemini AI    : ${getGeminiStatus().mode} (${getGeminiStatus().model})`);
  console.log(`   Demo Stream  : ${env.demoMode ? `Active every ${env.simulatorIntervalMs}ms` : 'Off'}\n`);
  startBackgroundJobs();
});
