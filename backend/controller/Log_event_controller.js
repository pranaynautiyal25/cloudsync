const db = require('../db_operation');
const { callService } = require('../services');
const { asyncHandler, httpError } = require('../middleware/errorHandler');
const { send, addLogClient, sendLog } = require('../events/sse');

// Shape of every log the browser receives:
// { source: 'stats' | 'user', level: 'info', message, ts }

// USER log: something the user did. Saved in MongoDB and sent live.
async function writeUserLog(instance, message) {
  const saved = await db.addActivity({ instanceId: instance.instanceId, userId: instance.userId, message });
  sendLog(instance.instanceId, { source: 'user', level: 'info', message, ts: saved.ts });
}

// Last 20 saved user logs, oldest first
async function getUserLogs(instanceId) {
  const logs = await db.getActivity(instanceId, 20);
  return logs.map((log) => ({ source: 'user', level: 'info', message: log.message, ts: log.ts }));
}

// GET /api/history/:id/logs/stream  (SSE)
// Relays the service's live stats logs + sends the user's own activity logs
const streamLogs = asyncHandler(async (req, res) => {
  const instance = await db.findInstance(req.user.userId, req.params.id);
  if (!instance) throw httpError(404, 'Instance not found');

  addLogClient(req, res, instance.instanceId); // opens the stream (user logs arrive through it)

  let closed = false;
  let upstream = null;
  req.on('close', () => {
    closed = true;
    if (upstream) upstream.destroy(); // stop listening to the service
  });

  // Open the service's log stream. If the service is down, only user logs are sent.
  try {
    upstream = await callService(instance.serviceId, {
      url: `/instances/${instance.resourceType}/${instance.instanceId}/logs/stream`,
      responseType: 'stream',
      timeout: 0, // a stream stays open
    });
  } catch (err) {
    return;
  }
  if (closed) return upstream.destroy();

  // Read the service's messages and forward only the stats logs
  let buffer = '';
  upstream.on('data', (chunk) => {
    buffer += chunk.toString();
    const messages = buffer.split('\n\n');
    buffer = messages.pop(); // the last piece may be incomplete

    messages.forEach((message) => {
      const dataLine = message.split('\n').find((line) => line.startsWith('data:'));
      if (!dataLine) return;
      try {
        const log = JSON.parse(dataLine.slice(5));
        if (log.type === 'metrics') {
          send(res, 'log', { source: 'stats', level: 'info', message: log.message, ts: log.ts });
        }
      } catch (e) {
        // ignore a broken message
      }
    });
  });
  upstream.on('error', () => {});
});

module.exports = { writeUserLog, getUserLogs, streamLogs };