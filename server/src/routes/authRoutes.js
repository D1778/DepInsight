const express = require('express');
const { asyncHandler } = require('../utils/asyncHandler');
const { validateRegister, validateLogin } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');
const { requireAuth } = require('../middleware/requireAuth');
const { register, login, me } = require('../controllers/authController');

const router = express.Router();

router.post('/register', authLimiter, validateRegister, asyncHandler(register));
router.post('/login', authLimiter, validateLogin, asyncHandler(login));
router.get('/me', requireAuth, asyncHandler(me));

module.exports = router;
