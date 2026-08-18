const pool = require("../../config/db");
const bcrypt = require("bcryptjs");

exports.registrarUsuario = async (req, res) => {
  try {
    const { nombre, correo, password, rol_id } = req.body;

    if (!nombre || !correo || !password || !rol_id)
      return res.status(400).json({ message: "Todos los campos son obligatorios" });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      return res.status(400).json({ message: "Formato de correo electrónico inválido" });

    if (String(password).length < 6)
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });

    const existe = await pool.query(
      "SELECT id FROM usuarios WHERE correo = $1",
      [correo]
    );
    if (existe.rows.length > 0)
      return res.status(400).json({ message: "El correo ya está registrado" });

    const rolResult = await pool.query(
      "SELECT nombre FROM roles WHERE id = $1 AND estado = true",
      [rol_id]
    );
    if (rolResult.rows.length === 0)
      return res.status(400).json({ message: "El rol seleccionado no existe o está inactivo" });

    const nombreRol = rolResult.rows[0].nombre;
    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO usuarios (nombre, correo, password, rol, rol_id, estado)
       VALUES ($1, $2, $3, $4, $5, true)`,
      [nombre, correo, hash, nombreRol, rol_id]
    );

    res.status(201).json({ message: "Usuario registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

exports.listarUsuarios = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id, u.nombre, u.correo, u.rol,
        u.rol_id, u.estado,
        r.nombre AS rol_nombre
      FROM usuarios u
      LEFT JOIN roles r ON u.rol_id = r.id
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar usuarios" });
  }
};

exports.buscarUsuario = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT
        u.id, u.nombre, u.correo, u.rol,
        u.rol_id, u.estado,
        r.nombre AS rol_nombre
      FROM usuarios u
      LEFT JOIN roles r ON u.rol_id = r.id
      WHERE u.id = $1
    `, [id]);

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Usuario no encontrado" });

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al buscar usuario" });
  }
};

exports.editarUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, correo, rol_id } = req.body;

    if (!nombre || !correo || !rol_id)
      return res.status(400).json({ message: "Nombre, correo y rol son obligatorios" });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      return res.status(400).json({ message: "Formato de correo electrónico inválido" });

    const existe = await pool.query(
      "SELECT id FROM usuarios WHERE correo = $1 AND id != $2",
      [correo, id]
    );
    if (existe.rows.length > 0)
      return res.status(400).json({ message: "El correo ya está en uso por otro usuario" });

    const rolResult = await pool.query(
      "SELECT nombre FROM roles WHERE id = $1 AND estado = true",
      [rol_id]
    );
    if (rolResult.rows.length === 0)
      return res.status(400).json({ message: "El rol seleccionado no existe o está inactivo" });

    const nombreRol = rolResult.rows[0].nombre;

    await pool.query(
      `UPDATE usuarios
       SET nombre = $1,
           correo = $2,
           rol    = $3,
           rol_id = $4
       WHERE id = $5`,
      [nombre, correo, nombreRol, rol_id, id]
    );

    res.json({ message: "Usuario actualizado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar usuario" });
  }
};

exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE usuarios SET estado = NOT estado WHERE id = $1",
      [id]
    );
    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};
