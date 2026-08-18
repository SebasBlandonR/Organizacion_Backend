require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query(`
    SELECT c.id, c.nombre_paciente, c.fecha, c.hora, c.id_cliente, c.estado,
           cl.nombre || ' ' || cl.apellido AS cliente_nombre
    FROM citas c
    LEFT JOIN clientes cl ON c.id_cliente = cl.id
    ORDER BY c.id DESC LIMIT 10
  `);
  console.table(r.rows);
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
