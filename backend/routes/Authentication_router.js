const express = require('express');
const controller = require('../controller/Authentication_controller');
const authentication = require('../middleware/authentication');

const router = express.Router();

router.post('/signup', controller.signup);
router.post('/login', controller.login);
router.get('/me', authentication, controller.me);

module.exports = router;