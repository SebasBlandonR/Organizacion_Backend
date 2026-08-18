const pool = require("../../config/db");

// ── LISTAR notificaciones de un usuario ──
exports.listar = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const result = await pool.query(
      "SELECT * FROM notificaciones WHERE id_usuario = $1 ORDER BY fecha DESC",
      [id_usuario]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar notificaciones" });
  }
};

// ── NO LEÍDAS ──
exports.noLeidas = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    const result = await pool.query(
      "SELECT COUNT(*) AS total FROM notificaciones WHERE id_usuario = $1 AND leida = FALSE",
      [id_usuario]
    );
    res.json({ total: parseInt(result.rows[0].total) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al contar no leídas" });
  }
};

// ── MARCAR COMO LEÍDA ──
exports.marcarLeida = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE notificaciones SET leida = TRUE WHERE id = $1", [id]);
    res.json({ message: "Marcada como leída" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al marcar notificación" });
  }
};

// ── MARCAR TODAS LEÍDAS ──
exports.marcarTodasLeidas = async (req, res) => {
  try {
    const { id_usuario } = req.params;
    await pool.query(
      "UPDATE notificaciones SET leida = TRUE WHERE id_usuario = $1 AND leida = FALSE",
      [id_usuario]
    );
    res.json({ message: "Todas marcadas como leídas" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al marcar notificaciones" });
  }
};

// ── CREAR notificación (uso interno) ──
exports.crear = async ({ id_usuario, titulo, mensaje, tipo, id_referencia }) => {
  try {
    await pool.query(
      `INSERT INTO notificaciones (id_usuario, titulo, mensaje, tipo, id_referencia)
       VALUES ($1, $2, $3, $4, $5)`,
      [id_usuario, titulo, mensaje, tipo || 'pedido', id_referencia || null]
    );
  } catch (error) {
    console.error("Error al crear notificación:", error.message);
  }
};

