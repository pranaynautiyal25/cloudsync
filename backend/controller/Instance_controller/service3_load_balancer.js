const createInstanceController = require('./Instance');

// Google Cloud - load balancer
module.exports = createInstanceController(3, 'loadBalancer');
