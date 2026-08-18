require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
const hash = bcrypt.hashSync('cliente123', 10);
pool.query(
  'INSERT INTO usuarios (nombre, correo, password, rol, estado) VALUES ($1, $2, $3, $4, true) ON CONFLICT (correo) DO NOTHING RETURNING id',
  ['Cliente Prueba', 'cliente@opticlient.com', hash, 'Cliente']
).then(r => {
  if (r.rows.length > 0) console.log('Usuario cliente creado con id:', r.rows[0].id);
  else console.log('El usuario ya existe');
  process.exit(0);
}).catch(e => { console.error(e.message); process.exit(1); });
