const authService = require('../services/authService');

async function register(req, res) {
  const { name, email, password } = req.body;
  const data = await authService.register({ name, email, password });
  res.status(201).json({ success: true, data });
}

async function login(req, res) {
  const { email, password } = req.body;
  const data = await authService.login({ email, password });
  res.json({ success: true, data });
}

// req.user is set by requireAuth.
async function me(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

module.exports = { register, login, me };
