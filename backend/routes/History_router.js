const express = require('express');
const history = require('../controller/History_controller');
const { streamLogs } = require('../controller/Log_event_controller');
const authentication = require('../middleware/authentication');

const router = express.Router();
router.use(authentication);

router.get('/', history.listInstances);
router.get('/:id', history.getInstanceHistory);
router.get('/:id/logs/stream', streamLogs);

module.exports = router;