const express = require('express');
const controller = require('../controller/Instance_controller');
const authentication = require('../middleware/authentication');

const router = express.Router();
router.use(authentication);

router.post('/manual', controller.createManual);
router.post('/agentic', controller.createAgentic);
router.post('/:id/pause', controller.pause);
router.post('/:id/resume', controller.resume);
router.delete('/:id', controller.remove);

module.exports = router;