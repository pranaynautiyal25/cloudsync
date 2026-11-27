// Connected browsers (in memory)
const statsClients = []; // each item is a response object
const logClients = new Map(); // instanceId -> array of response objects

// Write one SSE message: 'event: <name>\ndata: <json>\n\n'
function send(res, name, data) {
  res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
}

function openStream(res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
}

// ----- Stats (all services together) -----
function addStatsClient(req, res, firstPayload) {
  openStream(res);
  send(res, 'stats', firstPayload); // latest stats right away
  statsClients.push(res);
  req.on('close', () => {
    const index = statsClients.indexOf(res);
    if (index !== -1) statsClients.splice(index, 1);
  });
}

function sendStats(payload) {
  statsClients.forEach((res) => send(res, 'stats', payload));
}

// ----- Logs of one instance -----
function addLogClient(req, res, instanceId) {
  openStream(res);
  if (!logClients.has(instanceId)) logClients.set(instanceId, []);
  logClients.get(instanceId).push(res);

  req.on('close', () => {
    const clients = logClients.get(instanceId) || [];
    const index = clients.indexOf(res);
    if (index !== -1) clients.splice(index, 1);
    if (clients.length === 0) logClients.delete(instanceId);
  });
}

function sendLog(instanceId, log) {
  (logClients.get(instanceId) || []).forEach((res) => send(res, 'log', log));
}

module.exports = { send, addStatsClient, sendStats, addLogClient, sendLog };