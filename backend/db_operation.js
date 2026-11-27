const { User, Instance, ActivityLog } = require('./model');

// Fields we never send to the browser in lists (the apiKey is shown only once, at creation)
const HIDE = '-_id -__v -apiKey';

// ----- Users -----
exports.createUser = (data) => User.create(data);
exports.findUserByEmail = (email) => User.findOne({ email: email.toLowerCase() });
exports.findUserById = (userId) => User.findOne({ userId });

// ----- Instances -----
exports.saveInstance = async (data) => {
  const doc = await Instance.create(data);
  const { _id, __v, ...instance } = doc.toObject();
  return instance; // includes apiKey
};

exports.findInstancesByUser = (userId) =>
  Instance.find({ userId }).select(HIDE).sort({ createdAt: -1 }).lean();

// Only finds the instance if it belongs to this user
exports.findInstance = (userId, instanceId) =>
  Instance.findOne({ userId, instanceId }).select(HIDE).lean();

exports.updateInstanceStatus = (instanceId, status) => Instance.updateOne({ instanceId }, { status });
exports.deleteInstance = (instanceId) => Instance.deleteOne({ instanceId });

// ----- User activity logs -----
exports.addActivity = (data) => ActivityLog.create(data);

// Last N logs, oldest first
exports.getActivity = async (instanceId, limit = 20) => {
  const logs = await ActivityLog.find({ instanceId }).sort({ ts: -1 }).limit(limit).lean();
  return logs.reverse();
};