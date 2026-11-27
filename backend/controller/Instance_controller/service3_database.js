const createInstanceController = require('./Instance');

// Google Cloud - database
module.exports = createInstanceController(3, 'database');
