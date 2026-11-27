const axios = require('axios');
const { httpError } = require('./middleware/errorHandler');

// Only services that have a URL in .env are used
const services = [
  { id: 1, name: 'Ideal Provider', url: process.env.SERVICE1_URL },
  { id: 2, name: 'CloudFlare', url: process.env.SERVICE2_URL },
  { id: 3, name: 'Google Cloud', url: process.env.SERVICE3_URL },
].filter((service) => service.url);

const serviceName = (id) => {
  const service = services.find((s) => s.id === Number(id));
  return service ? service.name : `Service ${id}`;
};

// Call a service. Returns the response data.
// Unreachable service -> 502. Error answer from the service -> same status and message.
async function callService(serviceId, config) {
  const service = services.find((s) => s.id === Number(serviceId));
  if (!service) throw httpError(400, `${serviceName(serviceId)} is not available yet`);

  try {
    const response = await axios({ baseURL: service.url, timeout: 5000, ...config });
    return response.data;
  } catch (err) {
    if (err.response) {
      throw httpError(err.response.status, err.response.data?.error || `${service.name} returned an error`);
    }
    throw httpError(502, `${service.name} is not reachable`);
  }
}

module.exports = { services, serviceName, callService };