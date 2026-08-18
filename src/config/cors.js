const env = require('./env');

const allowedOrigins = env.corsOrigins.length ? env.corsOrigins : [
  'http://localhost:3000',
  'http://localhost:4000',
  'https://proyecto-opticlient-final-m763.vercel.app',
];

module.exports = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origen no permitido por CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};