/**
 * Server-Sent Events (SSE) Broker
 * Broadcasts live readings, anomaly alerts, feedback adaptations, and health updates in <1s.
 */

const clients = new Set();

export function registerSseClient(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const client = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, res };
  clients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ clientId: client.id, ts: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat\n\n`);
    } catch {
      clearInterval(heartbeat);
      clients.delete(client);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    clients.delete(client);
  });
}

export function broadcastSse(eventName, payload) {
  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) {
    try {
      client.res.write(serialized);
    } catch {
      clients.delete(client);
    }
  }
}

export function getConnectedSseCount() {
  return clients.size;
}
