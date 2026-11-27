const createInstanceController = require('./Instance');

// Service 2 - load balancer
module.exports = createInstanceController(2, 'loadBalancer');
