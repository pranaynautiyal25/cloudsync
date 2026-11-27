const db = require('../../db_operation');
const { asyncHandler, httpError } = require('../../middleware/errorHandler');

// Which controller handles which service + resource
const controllers = {
  1: {
    blob: require('./service1_blob'),
    database: require('./service1_database'),
    compute: require('./service1_compute'),
    loadBalancer: require('./service1_load_balancer'),
  },
  2: {
    blob: require('./service2_blob'),
    database: require('./service2_database'),
    compute: require('./service2_compute'),
    loadBalancer: require('./service2_load_balancer'),
  },
  3: {
    blob: require('./service3_blob'),
    database: require('./service3_database'),
    compute: require('./service3_compute'),
    loadBalancer: require('./service3_load_balancer'),
  },
};

const RESOURCE_TYPES = ['database', 'loadBalancer', 'blob', 'compute'];

function canonicalResourceType(value) {
  const key = String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (['loadbalancer', 'load_balancer'].includes(key)) return 'loadBalancer';
  if (['blob_storage', 'object_storage'].includes(key)) return 'blob';
  return key;
}

function normalizeAutomatedInstance(result, userId, fallbackName) {
  const instanceId = result?.instance_id || result?.instanceId || result?.id;
  if (!instanceId) throw httpError(502, 'Automation completed but provider response did not include an instance ID');
  const serviceId = Number(String(result.provider || '').match(/\d+/)?.[0]);
  if (![1, 2, 3].includes(serviceId)) throw httpError(502, 'Automation completed but returned an unknown provider');
  return {
    instanceId: String(instanceId),
    userId,
    serviceId,
    resourceType: canonicalResourceType(result.resource_type || result.resourceType),
    name: result.instance_name || result.name || fallbackName,
    status: ['halted', 'paused', 'stopped'].includes(String(result.status || '').toLowerCase()) ? 'halted' : 'active',
    apiKey: result.api_key || result.apiKey || undefined,
  };
}

async function saveAutomatedInstance(result, userId, fallbackName) {
  const normalized = normalizeAutomatedInstance(result, userId, fallbackName);
  if (!RESOURCE_TYPES.includes(normalized.resourceType)) {
    throw httpError(502, `Automation returned unsupported resource type: ${normalized.resourceType}`);
  }
  const instance = await db.saveInstance(normalized);
  const { writeUserLog } = require('../Log_event_controller');
  await writeUserLog(instance, `You created ${instance.resourceType} "${instance.name}"`);
  return instance;
}

function parseSseEvent(eventText) {
  const eventLine = eventText.split(/\r?\n/).find((line) => line.startsWith('event:'));
  const data = eventText.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).join('\n');
  if (!data) return null;
  try { return { event: eventLine?.slice(6).trim() || 'message', data: JSON.parse(data) }; }
  catch { return null; }
}

function getController(serviceId, resourceType) {
  const controller = controllers[serviceId] && controllers[serviceId][resourceType];
  if (!controller) throw httpError(400, `Service ${serviceId} is not available yet`);
  return controller;
}

// Find an instance of the logged-in user from the :id in the URL
async function findOwnedInstance(req) {
  const instance = await db.findInstance(req.user.userId, req.params.id);
  if (!instance) throw httpError(404, 'Instance not found');
  return instance;
}

// POST /api/instances/manual  { serviceId, resourceType, name }
exports.createManual = asyncHandler(async (req, res) => {
  const { serviceId, resourceType, name } = req.body;
  const id = Number(serviceId);

  if (![1, 2, 3].includes(id)) throw httpError(400, 'serviceId must be 1, 2 or 3');
  if (!RESOURCE_TYPES.includes(resourceType)) {
    throw httpError(400, `resourceType must be one of: ${RESOURCE_TYPES.join(', ')}`);
  }
  if (typeof name !== 'string' || name.trim() === '') throw httpError(400, 'name is required');

  const instance = await getController(id, resourceType).create(req.user, name.trim());
  res.status(201).json(instance); // includes the apiKey (shown only this once)
});

// POST /api/instances/agentic  { user_id, resource_type, instance_name, priorities, captured_stats }
exports.createAgentic = asyncHandler(async (req, res) => {
  const { stream } = req.query;
  const payload = req.body || {};

  const userId = req.user.userId;
  const rawResourceType = payload.resource_type || payload.resourceType || payload.resourceTypes?.[0] || 'database';
  const resourceType = canonicalResourceType(rawResourceType);
  const priorities = payload.priorities || payload.priorityOrder || {};
  const capturedStats = payload.captured_stats || payload.capturedStats || payload.stats || {};

  if (!userId) throw httpError(400, 'user_id is required');
  if (!resourceType) throw httpError(400, 'resource_type is required');

  const normalizedPriorityMap = {
    availability: 'availability',
    latency: 'latency',
    throughput: 'throughput',
    error: 'error',
    errors: 'error',
    carbon: 'carbon',
    'error-rate': 'error',
    error_rate: 'error',
  };

  const aggregatePriorityMap = (entries) => {
    const normalized = {};
    for (const [key, value] of entries) {
      const canonical = normalizedPriorityMap[String(key).trim().toLowerCase()] || String(key).trim().toLowerCase();
      const numeric = Number(value ?? 1);
      normalized[canonical] = (normalized[canonical] || 0) + (Number.isFinite(numeric) ? numeric : 1);
    }
    return normalized;
  };

  const normalizedPayload = {
    user_id: userId,
    resource_type: resourceType === 'loadbalancer' || resourceType === 'load balancer' ? 'load_balancer' : resourceType,
    instance_name: payload.instance_name || payload.instanceName || payload.name || `${resourceType}-instance`,
    priorities: Array.isArray(priorities)
      ? aggregatePriorityMap(priorities.map((item, index) => [item, priorities.length - index]))
      : aggregatePriorityMap(Object.entries(priorities)),
    captured_stats: Object.fromEntries(
      Object.entries(capturedStats)
        .filter(([key]) => !['online', 'status'].includes(String(key).toLowerCase()))
        .map(([key, value]) => {
          const providerKey = String(key).toLowerCase();
          const normalized = { service1: 'service1', service2: 'service2', service3: 'service3' };
          return [normalized[providerKey] || providerKey, value || {}];
        })
    ),
  };

  const agenticUrls = [
    process.env.AGENTIC_SERVICE_URL,
    'http://localhost:8001',
  ].filter(Boolean);

  let upstreamResponse;
  let lastError;

  for (const baseUrl of agenticUrls) {
    const url = `${baseUrl}/automation/${stream === 'true' ? 'stream' : 'run'}`;
    try {
      upstreamResponse = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: stream === 'true' ? 'text/event-stream' : 'application/json',
        },
        body: JSON.stringify(normalizedPayload),
      });

      if (upstreamResponse.ok) break;
      lastError = new Error(await upstreamResponse.text().catch(() => 'Agentic automation failed'));
    } catch (err) {
      lastError = err;
    }
  }

  if (!upstreamResponse || !upstreamResponse.ok) {
    throw httpError(502, lastError?.message || 'Agentic automation service is not reachable');
  }

  if (stream === 'true') {
    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text();
      throw httpError(502, errorText || 'Agentic automation service failed');
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    const reader = upstreamResponse.body?.getReader();
    if (!reader) return res.end();
    let buffer = '';
    let saved = false;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        buffer += chunk.toString('utf8');
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || '';
        for (const eventText of events) {
          const event = parseSseEvent(eventText);
          if (!saved && event?.event === 'creation_success' && event.data?.instance) {
            await saveAutomatedInstance(event.data.instance, req.user.userId, normalizedPayload.instance_name);
            saved = true;
          }
        }
        if (!res.write(chunk)) await new Promise((resolve) => res.once('drain', resolve));
      }
      if (!saved && buffer.trim()) {
        const event = parseSseEvent(buffer);
        if (event?.event === 'creation_success' && event.data?.instance) {
          await saveAutomatedInstance(event.data.instance, req.user.userId, normalizedPayload.instance_name);
        }
      }
      res.end();
    } catch (err) { res.destroy(err); }
    return;
  }

  const data = await upstreamResponse.json().catch(() => ({}));
  if (!upstreamResponse.ok) {
    throw httpError(upstreamResponse.status || 502, data.error || data.message || 'Agentic automation failed');
  }

  const result = data?.instance_result || data?.instanceResult || data?.instance;
  if (!result) throw httpError(502, 'Automation completed without an instance result');
  const instance = await saveAutomatedInstance(result, req.user.userId, normalizedPayload.instance_name);
  res.status(201).json({ ...instance, recommendation: data.recommendation, provider: result.provider });
});

// POST /api/instances/:id/pause
exports.pause = asyncHandler(async (req, res) => {
  const instance = await findOwnedInstance(req);
  res.json(await getController(instance.serviceId, instance.resourceType).pause(instance));
});

// POST /api/instances/:id/resume
exports.resume = asyncHandler(async (req, res) => {
  const instance = await findOwnedInstance(req);
  res.json(await getController(instance.serviceId, instance.resourceType).resume(instance));
});

// DELETE /api/instances/:id
exports.remove = asyncHandler(async (req, res) => {
  const instance = await findOwnedInstance(req);
  await getController(instance.serviceId, instance.resourceType).remove(instance);
  res.json({ deleted: true });
});
