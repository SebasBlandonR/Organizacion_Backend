const pool = require("../../config/db");

const MODULOS = [
  "dashboard", "usuarios", "clientes", "empleados", "citas",
  "ventas", "pedidos", "servicios", "productos", "categorias",
  "proveedores", "compras", "roles",
  "historial", "facturacion", "historia-clinica", "reviews",  // ✅ nuevos
];

/* ── Listar todos los roles ── */
exports.listar = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles ORDER BY id DESC");
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar roles" });
  }
};

/* ── Detalle de un rol con sus permisos ── */
exports.detalle = async (req, res) => {
  try {
    const { id } = req.params;

    const rol = await pool.query(
      "SELECT * FROM roles WHERE id = $1",
      [id]
    );

    if (rol.rows.length === 0)
      return res.status(404).json({ message: "Rol no encontrado" });

    const permisos = await pool.query(
      "SELECT modulo FROM rol_permisos WHERE rol_id = $1",
      [id]
    );

    res.json({
      ...rol.rows[0],
      permisos: permisos.rows.map(p => p.modulo)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener rol" });
  }
};

/* ── Registrar rol + permisos ── */
exports.registrar = async (req, res) => {
  try {
    const { nombre, descripcion, permisos = [] } = req.body;
    if (!nombre) return res.status(400).json({ message: "El nombre es obligatorio" });

    const existeRol = await pool.query("SELECT id FROM roles WHERE nombre = $1", [nombre]);
    if (existeRol.rows.length > 0)
      return res.status(400).json({ message: "Ya existe un rol con ese nombre" });

    if (!Array.isArray(permisos))
      return res.status(400).json({ message: "Los permisos deben ser un arreglo" });

    const result = await pool.query(
      `INSERT INTO roles (nombre, descripcion, estado)
       VALUES ($1, $2, true)
       RETURNING id`,
      [nombre, descripcion || ""]
    );

    const rol_id = result.rows[0].id;

    for (const modulo of permisos) {
      if (MODULOS.includes(modulo)) {
        await pool.query(
          "INSERT INTO rol_permisos (rol_id, modulo) VALUES ($1, $2)",
          [rol_id, modulo]
        );
      }
    }

    res.status(201).json({ message: "Rol registrado correctamente", id: rol_id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar rol" });
  }
};

/* ── Editar rol + permisos ── */
exports.editar = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, permisos = [] } = req.body;

    if (!nombre) return res.status(400).json({ message: "El nombre es obligatorio" });

    await pool.query(
      "UPDATE roles SET nombre = $1, descripcion = $2 WHERE id = $3",
      [nombre, descripcion || "", id]
    );

    await pool.query(
      "DELETE FROM rol_permisos WHERE rol_id = $1",
      [id]
    );

    for (const modulo of permisos) {
      if (MODULOS.includes(modulo)) {
        await pool.query(
          "INSERT INTO rol_permisos (rol_id, modulo) VALUES ($1, $2)",
          [id, modulo]
        );
      }
    }

    res.json({ message: "Rol actualizado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar rol" });
  }
};

/* ── Cambiar estado ── */
exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE roles SET estado = NOT estado WHERE id = $1",
      [id]
    );
    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};

/* ── Listar módulos disponibles ── */
exports.modulos = (req, res) => {
  res.json(MODULOS);
};
