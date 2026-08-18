const pool = require("../../config/db");

// ── LISTAR (con JOIN a clientes) ──
exports.listarHistoriales = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        h.id, h.fecha_evaluacion,
        h.od_esfera, h.od_cilindro, h.od_eje,
        h.oi_esfera, h.oi_cilindro, h.oi_eje,
        h.agudeza_visual, h.diagnostico,
        h.observaciones, h.recomendacion,
        h.estado, h.id_cliente,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        c.numero_documento            AS cliente_documento
      FROM historial_ocular h
      INNER JOIN clientes c ON h.id_cliente = c.id
      ORDER BY h.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar historiales" });
  }
};

// ── OBTENER UNO ──
exports.obtenerHistorial = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT
        h.id, h.fecha_evaluacion,
        h.od_esfera, h.od_cilindro, h.od_eje,
        h.oi_esfera, h.oi_cilindro, h.oi_eje,
        h.agudeza_visual, h.diagnostico,
        h.observaciones, h.recomendacion,
        h.estado, h.id_cliente,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        c.numero_documento            AS cliente_documento
      FROM historial_ocular h
      INNER JOIN clientes c ON h.id_cliente = c.id
      WHERE h.id = $1
    `, [id]);

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Historial no encontrado" });

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener historial" });
  }
};

// ── REGISTRAR ──
exports.registrarHistorial = async (req, res) => {
  try {
    const {
      id_cliente, fecha_evaluacion,
      od_esfera, od_cilindro, od_eje,
      oi_esfera, oi_cilindro, oi_eje,
      agudeza_visual, diagnostico, observaciones, recomendacion
    } = req.body;

    if (!id_cliente)
      return res.status(400).json({ message: "El cliente es obligatorio" });
    if (!diagnostico?.trim())
      return res.status(400).json({ message: "El diagnóstico es obligatorio" });

    if (fecha_evaluacion && /^\d{4}-\d{2}-\d{2}$/.test(fecha_evaluacion) &&
        fecha_evaluacion > new Date().toISOString().split("T")[0])
      return res.status(400).json({ message: "La fecha de evaluación no puede ser futura" });

    await pool.query(
      `INSERT INTO historial_ocular (
        id_cliente, fecha_evaluacion,
        od_esfera, od_cilindro, od_eje,
        oi_esfera, oi_cilindro, oi_eje,
        agudeza_visual, diagnostico, observaciones, recomendacion, estado
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'Activo')`,
      [
        id_cliente,
        fecha_evaluacion ? new Date(fecha_evaluacion) : new Date(),
        od_esfera   || null, od_cilindro || null, od_eje  || null,
        oi_esfera   || null, oi_cilindro || null, oi_eje  || null,
        agudeza_visual || "", diagnostico || "", observaciones || "", recomendacion || ""
      ]
    );

    res.status(201).json({ message: "Historial registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar historial" });
  }
};

// ── EDITAR ──
exports.editarHistorial = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      fecha_evaluacion,
      od_esfera, od_cilindro, od_eje,
      oi_esfera, oi_cilindro, oi_eje,
      agudeza_visual, diagnostico, observaciones, recomendacion
    } = req.body;

    if (!diagnostico?.trim())
      return res.status(400).json({ message: "El diagnóstico es obligatorio" });

    if (fecha_evaluacion && /^\d{4}-\d{2}-\d{2}$/.test(fecha_evaluacion) &&
        fecha_evaluacion > new Date().toISOString().split("T")[0])
      return res.status(400).json({ message: "La fecha de evaluación no puede ser futura" });

    const existe = await pool.query(
      "SELECT id FROM historial_ocular WHERE id = $1",
      [id]
    );
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Historial no encontrado" });

    await pool.query(
      `UPDATE historial_ocular SET
        fecha_evaluacion = $1,
        od_esfera        = $2,
        od_cilindro      = $3,
        od_eje           = $4,
        oi_esfera        = $5,
        oi_cilindro      = $6,
        oi_eje           = $7,
        agudeza_visual   = $8,
        diagnostico      = $9,
        observaciones    = $10,
        recomendacion    = $11
      WHERE id = $12`,
      [
        fecha_evaluacion ? new Date(fecha_evaluacion) : new Date(),
        od_esfera   || null, od_cilindro || null, od_eje  || null,
        oi_esfera   || null, oi_cilindro || null, oi_eje  || null,
        agudeza_visual || "", diagnostico || "", observaciones || "", recomendacion || "",
        id
      ]
    );

    res.json({ message: "Historial actualizado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar historial" });
  }
};

// ── CAMBIAR ESTADO ──
exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE historial_ocular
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
