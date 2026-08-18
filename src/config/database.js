const { Pool } = require('pg');
const env = require('./env');

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: { rejectUnauthorized: false },
});

pool.on('error', (error) => {
  console.error('[database] Error inesperado en el pool:', error.message);
});

module.exports = pool;