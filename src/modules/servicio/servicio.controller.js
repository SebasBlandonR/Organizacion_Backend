const pool = require("../../config/db");

// LISTAR
exports.listarServicios = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM servicios ORDER BY id DESC");
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar servicios" });
  }
};

// REGISTRAR
exports.registrarServicio = async (req, res) => {
  try {
    const { nombre, descripcion, precio, duracion } = req.body;

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 80)
      return res.status(400).json({ message: "El nombre no puede exceder 80 caracteres" });

    if (precio === undefined || precio === null || precio === "")
      return res.status(400).json({ message: "El precio es obligatorio" });
    if (typeof precio !== "number" || precio <= 0)
      return res.status(400).json({ message: "El precio debe ser un número mayor a 0" });

    if (duracion === undefined || duracion === null || duracion === "")
      return res.status(400).json({ message: "La duración es obligatoria" });
    if (!Number.isInteger(duracion) || duracion <= 0)
      return res.status(400).json({ message: "La duración debe ser un entero mayor a 0" });

    await pool.query(
      `INSERT INTO servicios (nombre, descripcion, precio, duracion)
       VALUES ($1, $2, $3, $4)`,
       [nombreTrim, descripcion || "", precio, duracion]
    );

    res.json({ message: "Servicio registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar servicio" });
  }
};

// EDITAR
exports.editarServicio = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, precio, duracion } = req.body;

    const existe = await pool.query("SELECT id FROM servicios WHERE id = $1", [id]);
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Servicio no encontrado" });

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 80)
      return res.status(400).json({ message: "El nombre no puede exceder 80 caracteres" });

    if (precio === undefined || precio === null || precio === "")
      return res.status(400).json({ message: "El precio es obligatorio" });
    if (typeof precio !== "number" || precio <= 0)
      return res.status(400).json({ message: "El precio debe ser un número mayor a 0" });

    if (duracion === undefined || duracion === null || duracion === "")
      return res.status(400).json({ message: "La duración es obligatoria" });
    if (!Number.isInteger(duracion) || duracion <= 0)
      return res.status(400).json({ message: "La duración debe ser un entero mayor a 0" });

    await pool.query(
      `UPDATE servicios
       SET nombre      = $1,
           descripcion = $2,
           precio      = $3,
           duracion    = $4
       WHERE id = $5`,
       [nombreTrim, descripcion || "", precio, duracion, id]
    );

    res.json({ message: "Servicio actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al actualizar servicio" });
  }
};

// CAMBIAR ESTADO
exports.cambiarEstadoServicio = async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      `UPDATE servicios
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
