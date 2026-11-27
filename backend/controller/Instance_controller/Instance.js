const { callService } = require('../../services');
const { createInstanceId } = require('../../utils/security');
const db = require('../../db_operation');
const { writeUserLog } = require('../Log_event_controller');

// Builds the actions for ONE resource type on ONE service
function createInstanceController(serviceId, resourceType) {
  const base = `/instances/${resourceType}`; // path on the service

  return {
    // Create on the service, then save in CloudSync (no rollback if saving fails)
    async create(user, name) {
      const instanceId = createInstanceId();
      const created = await callService(serviceId, {
        method: 'post',
        url: base,
        data: { instanceId, userId: user.userId, name },
      });

      const instance = await db.saveInstance({
        instanceId: created.instanceId,
        userId: user.userId,
        serviceId,
        resourceType,
        name,
        status: created.status,
        apiKey: created.apiKey,
      });

      await writeUserLog(instance, `You created ${resourceType} "${name}"`);
      return instance;
    },

    async pause(instance) {
      await callService(serviceId, { method: 'post', url: `${base}/${instance.instanceId}/pause` });
      await db.updateInstanceStatus(instance.instanceId, 'halted');
      await writeUserLog(instance, `You paused "${instance.name}"`);
      return { ...instance, status: 'halted' };
    },

    async resume(instance) {
      await callService(serviceId, { method: 'post', url: `${base}/${instance.instanceId}/resume` });
      await db.updateInstanceStatus(instance.instanceId, 'active');
      await writeUserLog(instance, `You resumed "${instance.name}"`);
      return { ...instance, status: 'active' };
    },

    async remove(instance) {
      try {
        await callService(serviceId, { method: 'delete', url: `${base}/${instance.instanceId}` });
      } catch (err) {
        if (err.status !== 404) throw err; // already gone on the service: just clean up here
      }
      await db.deleteInstance(instance.instanceId);
      await writeUserLog(instance, `You deleted "${instance.name}"`);
    },
  };
}

module.exports = createInstanceController;