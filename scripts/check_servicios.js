require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query("SELECT id, nombre FROM servicios LIMIT 5");
  console.table(r.rows);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
