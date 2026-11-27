const db = require('../db_operation');
const { callService, serviceName } = require('../services');
const { asyncHandler, httpError } = require('../middleware/errorHandler');
const { getUserLogs } = require('./Log_event_controller');

// GET /api/history  -> the user's instances, newest first, with live status
exports.listInstances = asyncHandler(async (req, res) => {
  const instances = await db.findInstancesByUser(req.user.userId);

  const list = await Promise.all(
    instances.map(async (instance) => {
      let status = instance.status; // saved status is the fallback
      try {
        const live = await callService(instance.serviceId, {
          url: `/instances/${instance.resourceType}/${instance.instanceId}`,
          timeout: 2000,
        });
        status = live.instance.status;
      } catch (err) {
        // service did not answer: keep the saved status
      }
      return { ...instance, status, serviceName: serviceName(instance.serviceId) };
    })
  );

  res.json(list);
});

// GET /api/history/:id  -> saved record + live data from the service + saved user logs
exports.getInstanceHistory = asyncHandler(async (req, res) => {
  const instance = await db.findInstance(req.user.userId, req.params.id);
  if (!instance) throw httpError(404, 'Instance not found');

  let live = null;
  try {
    const data = await callService(instance.serviceId, {
      url: `/instances/${instance.resourceType}/${instance.instanceId}`,
    });
    live = data.instance;
  } catch (err) {
    // service is down: the page still shows the saved details
  }

  res.json({
    instance,
    live,
    serviceOnline: live !== null,
    serviceName: serviceName(instance.serviceId),
    activity: await getUserLogs(instance.instanceId),
  });
});