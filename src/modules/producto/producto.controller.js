const pool = require("../../config/db");

exports.listarProductos = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, c.nombre AS categoria_nombre
      FROM productos p
      LEFT JOIN categorias c ON p.id_categoria = c.id
      ORDER BY p.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar productos" });
  }
};

exports.obtenerProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT p.*, c.nombre AS categoria_nombre
      FROM productos p
      LEFT JOIN categorias c ON p.id_categoria = c.id
      WHERE p.id = $1
    `, [id]);

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Producto no encontrado" });

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener producto" });
  }
};

exports.registrarProducto = async (req, res) => {
  try {
    const { nombre, descripcion, precio, id_categoria } = req.body;

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 80)
      return res.status(400).json({ message: "El nombre no puede exceder 80 caracteres" });

    if (precio === undefined || precio === null || precio === "")
      return res.status(400).json({ message: "El precio es obligatorio" });
    if (typeof precio !== "number" || precio <= 0)
      return res.status(400).json({ message: "El precio debe ser un número mayor a 0" });

    if (descripcion !== undefined && descripcion !== null && descripcion !== "") {
      if (String(descripcion).length > 250)
        return res.status(400).json({ message: "La descripción no puede exceder 250 caracteres" });
    }

    await pool.query(
      `INSERT INTO productos (nombre, descripcion, precio, stock, id_categoria)
       VALUES ($1, $2, $3, 0, $4)`,
      [nombreTrim, descripcion || "", precio, id_categoria || null]
    );

    res.json({ message: "Producto registrado correctamente. El stock se gestiona desde Compras." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar producto" });
  }
};

exports.editarProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, precio, id_categoria } = req.body;

    const existe = await pool.query("SELECT id FROM productos WHERE id = $1", [id]);
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Producto no encontrado" });

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 80)
      return res.status(400).json({ message: "El nombre no puede exceder 80 caracteres" });

    if (precio === undefined || precio === null || precio === "")
      return res.status(400).json({ message: "El precio es obligatorio" });
    if (typeof precio !== "number" || precio <= 0)
      return res.status(400).json({ message: "El precio debe ser un número mayor a 0" });

    if (descripcion !== undefined && descripcion !== null && descripcion !== "") {
      if (String(descripcion).length > 250)
        return res.status(400).json({ message: "La descripción no puede exceder 250 caracteres" });
    }

    await pool.query(
      `UPDATE productos
       SET nombre       = $1,
           descripcion  = $2,
           precio       = $3,
           id_categoria = $4
       WHERE id = $5`,
      [nombreTrim, descripcion || "", precio, id_categoria || null, id]
    );

    res.json({ message: "Producto actualizado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al actualizar producto" });
  }
};

exports.cambiarEstadoProducto = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE productos
       SET estado = CASE WHEN estado = 'Activo' THEN 'Inactivo' ELSE 'Activo' END
       WHERE id = $1`,
      [id]
    );
    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};
