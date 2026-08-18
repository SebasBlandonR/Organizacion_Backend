const pool = require('../../config/database');

const listar = async (email) => {
  let sql = 'SELECT * FROM clientes';
  const params = [];
  if (email) {
    sql += ' WHERE email = $1';
    params.push(email);
  }
  sql += ' ORDER BY id DESC';
  const result = await pool.query(sql, params);
  return result.rows;
};

const obtenerPorId = async (id) => {
  const result = await pool.query('SELECT * FROM clientes WHERE id = $1', [id]);
  return result.rows[0] || null;
};

const existeNumeroDocumento = async (numeroDocumento, idExcluir = null) => {
  const params = [numeroDocumento];
  let sql = 'SELECT id FROM clientes WHERE numero_documento = $1';
  if (idExcluir !== null) {
    sql += ' AND id != $2';
    params.push(idExcluir);
  }
  const result = await pool.query(sql, params);
  return result.rows.length > 0;
};

const crear = async (cliente) => {
  await pool.query(
    `INSERT INTO clientes (nombre, apellido, tipo_documento, numero_documento, telefono, email, direccion)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [cliente.nombre, cliente.apellido, cliente.tipo_documento, cliente.numero_documento,
      cliente.telefono, cliente.email, cliente.direccion]
  );
};

const actualizar = async (id, cliente) => {
  await pool.query(
    `UPDATE clientes SET nombre = $1, apellido = $2, tipo_documento = $3,
     numero_documento = $4, telefono = $5, email = $6, direccion = $7 WHERE id = $8`,
    [cliente.nombre, cliente.apellido, cliente.tipo_documento, cliente.numero_documento,
      cliente.telefono, cliente.email, cliente.direccion, id]
  );
};

const cambiarEstado = async (id) => {
  await pool.query(
    `UPDATE clientes SET estado = CASE WHEN estado = 'Activo' THEN 'Inactivo' ELSE 'Activo' END WHERE id = $1`,
    [id]
  );
};

module.exports = { listar, obtenerPorId, existeNumeroDocumento, crear, actualizar, cambiarEstado };