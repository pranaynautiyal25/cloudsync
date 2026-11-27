const express = require('express');
const controller = require('../controller/Stats_controller');
const authentication = require('../middleware/authentication');

const router = express.Router();
router.use(authentication);

router.get('/', controller.getStats);
router.get('/stream', controller.streamStats);

module.exports = router;