const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const corsOptions = require('./config/cors');
const registerRoutes = require('./routes');
const { logger, notFound, errorHandler } = require('./middlewares');

const app = express();

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(logger);

app.get('/', (req, res) => res.json({
  status: 'Servidor listo',
  mensaje: 'API OptiClient funcionando correctamente',
  version: '1.0.0',
  timestamp: new Date().toISOString(),
}));

app.get('/health', (req, res) => res.json({
  status: 'ok',
  environment: env.nodeEnv,
  time: new Date().toISOString(),
}));

app.get('/api', (req, res) => res.json({
  success: true,
  message: 'API OptiClient v1',
  version: 'v1',
}));

registerRoutes(app);
app.use(notFound);
app.use(errorHandler);

module.exports = app;