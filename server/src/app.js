const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const authRoutes = require('./routes/authRoutes');
const scanRoutes = require('./routes/scanRoutes');
const projectRoutes = require('./routes/projectRoutes');

const app = express();

// CLIENT_URL may be a comma-separated list (e.g. production + preview URLs).
// Trailing slashes are dropped because browsers send the Origin without one.
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(express.json({ limit: '1mb' }));
// With no CLIENT_URL set, cors falls back to allowing any origin (local development).
app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : '*' }));

app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

app.use('/api/auth', authRoutes);
app.use('/api/scans', scanRoutes);
app.use('/api/projects', projectRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = { app };
