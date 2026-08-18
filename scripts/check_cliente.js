require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query("SELECT id, email FROM clientes WHERE email = $1", ['cliente@opticlient.com']);
  if (r.rows.length > 0) {
    console.log('Cliente existe con id:', r.rows[0].id);
  } else {
    console.log('No existe, hay que crearlo');
  }
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
