require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const cols = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'historia_clinica' ORDER BY ordinal_position"
  );
  console.table(cols.rows);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
