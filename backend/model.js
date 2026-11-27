const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true }, // hashed
  createdAt: { type: Date, default: Date.now },
});

// The user's instances (found by userId, not stored inside the User)
const instanceSchema = new mongoose.Schema({
  instanceId: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  serviceId: { type: Number, required: true }, // 1, 2 or 3
  resourceType: { type: String, required: true }, // database | loadBalancer | blob | compute
  name: { type: String, required: true },
  status: { type: String, enum: ['active', 'halted'], default: 'active' },
  apiKey: { type: String },
  createdAt: { type: Date, default: Date.now },
});

// User-initialized logs (created, paused, resumed, deleted)
const activitySchema = new mongoose.Schema({
  instanceId: { type: String, required: true, index: true },
  userId: { type: String, required: true },
  message: { type: String, required: true },
  ts: { type: Date, default: Date.now },
});

module.exports = {
  User: mongoose.model('User', userSchema),
  Instance: mongoose.model('Instance', instanceSchema),
  ActivityLog: mongoose.model('ActivityLog', activitySchema),
};
