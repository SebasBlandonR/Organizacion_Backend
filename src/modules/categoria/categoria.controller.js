const pool = require("../../config/db");

exports.listarCategorias = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM categorias ORDER BY id DESC");
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar categorias" });
  }
};

exports.obtenerCategoria = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      "SELECT * FROM categorias WHERE id = $1",
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ message: "Categoria no encontrada" });
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener categoria" });
  }
};

exports.registrarCategoria = async (req, res) => {
  try {
    const { nombre } = req.body;
    if (!nombre || !nombre.trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });
    const dup = await pool.query(
      "SELECT id FROM categorias WHERE LOWER(nombre) = LOWER($1)",
      [nombre.trim()]
    );
    if (dup.rows.length > 0)
      return res.status(409).json({ message: "Ya existe una categoría con ese nombre" });
    await pool.query(
      "INSERT INTO categorias (nombre) VALUES ($1)",
      [nombre.trim()]
    );
    res.json({ message: "Categoria registrada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar categoria" });
  }
};

exports.editarCategoria = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre } = req.body;
    if (!nombre || !nombre.trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });
    const dup = await pool.query(
      "SELECT id FROM categorias WHERE LOWER(nombre) = LOWER($1) AND id != $2",
      [nombre.trim(), id]
    );
    if (dup.rows.length > 0)
      return res.status(409).json({ message: "Ya existe otra categoría con ese nombre" });
    await pool.query(
      "UPDATE categorias SET nombre = $1 WHERE id = $2",
      [nombre.trim(), id]
    );
    res.json({ message: "Categoria actualizada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar categoria" });
  }
};

exports.cambiarEstadoCategoria = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE categorias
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
