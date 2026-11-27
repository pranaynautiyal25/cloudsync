const crypto = require('crypto');
const bcrypt = require('bcryptjs');

exports.createUserId = () => crypto.randomUUID();
exports.createInstanceId = () => crypto.randomUUID();
exports.hashPassword = (password) => bcrypt.hash(password, 10);
exports.checkPassword = (password, hash) => bcrypt.compare(password, hash);