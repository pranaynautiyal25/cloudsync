const EventSource = require('eventsource'); // eventsource@2
const { services } = require('../services');
const { addStatsClient, sendStats } = require('../events/sse');

// Latest stats of each service, kept in memory
const latest = { 1: null, 2: null, 3: null };
const online = { 1: false, 2: false, 3: false };

function buildPayload() {
  return { 1: latest[1], 2: latest[2], 3: latest[3], online: { ...online } };
}

// Called once when the server starts: listen to every service's stats stream
function startStatsFanIn() {
  services.forEach((service) => {
    const source = new EventSource(`${service.url}/stats/stream`);

    source.addEventListener('stats', (event) => {
      latest[service.id] = JSON.parse(event.data).stats;
      online[service.id] = true;
      sendStats(buildPayload()); // send the combined stats to all browsers
    });

    // EventSource reconnects by itself. Keep the last stats, just mark the service offline.
    source.onerror = () => {
      if (online[service.id]) {
        online[service.id] = false;
        sendStats(buildPayload());
      }
    };
  });
}

// GET /api/stats
const getStats = (req, res) => res.json(buildPayload());

// GET /api/stats/stream
const streamStats = (req, res) => addStatsClient(req, res, buildPayload());

module.exports = { startStatsFanIn, getStats, streamStats };