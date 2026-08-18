require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  console.log('=== USUARIOS (login) ===');
  const u = await pool.query('SELECT id, nombre, correo, rol, estado FROM usuarios ORDER BY id');
  console.table(u.rows);

  console.log('\n=== CLIENTES ===');
  const c = await pool.query('SELECT id, nombre, apellido, email, telefono FROM clientes ORDER BY id');
  console.table(c.rows);

  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
