const pool = require("../../config/db");

/* Público: cualquiera puede enviar una reseña */
exports.crearReview = async (req, res) => {
  try {
    const { nombre, comentario, estrellas } = req.body;

    if (!comentario || !comentario.trim())
      return res.status(400).json({ message: "El comentario es obligatorio" });

    if (!estrellas || estrellas < 1 || estrellas > 5)
      return res.status(400).json({ message: "La calificación debe ser entre 1 y 5" });

    await pool.query(
      `INSERT INTO reviews (name, comment, stars, status)
       VALUES ($1, $2, $3, 'pending')`,
      [
        nombre?.trim() || "Anónimo",
        comentario.trim(),
        parseInt(estrellas),
      ]
    );

    res.json({ message: "Reseña enviada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al enviar la reseña" });
  }
};

/* Público: solo las reseñas publicadas para mostrar en la landing */
exports.listarPublicadas = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, comment, stars
       FROM reviews
       WHERE status = 'published'
       ORDER BY created_at DESC
       LIMIT 3`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar reseñas" });
  }
};

/* Admin: listar todas las reseñas con filtro opcional */
exports.listarTodas = async (req, res) => {
  try {
    const { status } = req.query; // 'pending' | 'published' | undefined

    let query = `SELECT * FROM reviews`;
    const params = [];

    if (status && ["pending", "published"].includes(status)) {
      query += ` WHERE status = $1`;
      params.push(status);
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar reseñas" });
  }
};

/* Admin: publicar una reseña */
exports.publicarReview = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE reviews SET status = 'published' WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ message: "Reseña no encontrada" });
    res.json({ message: "Reseña publicada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al publicar la reseña" });
  }
};

/* Admin: eliminar una reseña */
exports.eliminarReview = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `DELETE FROM reviews WHERE id = $1 RETURNING id`,
      [id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ message: "Reseña no encontrada" });
    res.json({ message: "Reseña eliminada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al eliminar la reseña" });
  }
};
