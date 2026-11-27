const express = require('express');
const controller = require('../controller/Chatbot_controller');
const authentication = require('../middleware/authentication');

const router = express.Router();

router.post('/', authentication, controller.chat);

module.exports = router;