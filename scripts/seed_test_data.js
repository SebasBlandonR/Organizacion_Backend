require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const idCliente = 11;

  // Limpiar datos previos
  await pool.query("DELETE FROM historia_clinica WHERE id_cliente = $1", [idCliente]);
  await pool.query("DELETE FROM pedidos WHERE id_cliente = $1", [idCliente]);
  await pool.query("DELETE FROM citas WHERE id_cliente = $1", [idCliente]);

  // Pedido
  await pool.query(
    "INSERT INTO pedidos (id_cliente, telefono, total, estado) VALUES ($1, $2, $3, $4)",
    [idCliente, '3000000000', 150000, 'Pendiente']
  );
  console.log('Pedido ok');

  // Cita
  const srv = await pool.query("SELECT id FROM servicios LIMIT 1");
  const idServicio = srv.rows[0]?.id || null;
  await pool.query(
    "INSERT INTO citas (nombre_paciente, fecha, hora, telefono, id_servicio, id_cliente, estado) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    ['Cliente Prueba', '2026-07-20', '14:30', '3000000000', idServicio, idCliente, 'pendiente']
  );
  console.log('Cita ok');

  // Historia clínica
  await pool.query(
    `INSERT INTO historia_clinica (id_cliente, fecha_dia, fecha_mes, fecha_anio, nombres_apellidos, identificacion, rx_od_esf, rx_od_cil, rx_od_eje, rx_od_av, rx_oi_esf, rx_oi_cil, rx_oi_eje, rx_oi_av, diagnostico1, estado)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [idCliente, '15', '07', '2026', 'Cliente Prueba', '123456789', '-1.50', '-0.75', '180', '0.8', '-1.25', '-0.50', '175', '0.9', 'Miopía leve', 'Activo']
  );
  console.log('Historia clínica ok');

  console.log('TODO LISTO');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
