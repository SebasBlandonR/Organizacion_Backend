require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query(
    "INSERT INTO clientes (nombre, apellido, email, telefono) VALUES ($1, $2, $3, $4) RETURNING id",
    ['Cliente', 'Prueba', 'cliente@opticlient.com', '3000000000']
  );
  console.log('Cliente creado con id:', r.rows[0].id);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
