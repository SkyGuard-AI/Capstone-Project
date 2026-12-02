import { Router } from 'express';
import { registerSseClient, getConnectedSseCount } from '../services/sseBroker.js';
import { store } from '../db/store.js';

const router = Router();

router.get('/stream', (req, res) => {
  registerSseClient(req, res);
});

router.get('/alerts', (_req, res) => {
  res.json({
    sseClients: getConnectedSseCount(),
    recentAlerts: store.anomalies.slice(0, 25)
  });
});

export default router;
