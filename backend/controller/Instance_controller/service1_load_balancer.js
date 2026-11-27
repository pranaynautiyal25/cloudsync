const createInstanceController = require('./Instance');

// Service 1 - load balancer
module.exports = createInstanceController(1, 'loadBalancer');