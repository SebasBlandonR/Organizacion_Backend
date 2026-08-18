const pool = require("../../config/db");

// ── Marca como 'completada' toda cita pendiente/activa cuya
//    fecha + hora + duración del servicio ya haya pasado ──
const autocompletarCitas = async () => {
  try {
    await pool.query(`
      UPDATE citas c
      SET estado = 'completada'
      FROM servicios s
      WHERE c.id_servicio = s.id
        AND c.estado IN ('pendiente', 'activa')
        AND (c.fecha::date + c.hora::time + make_interval(mins => COALESCE(s.duracion, 0))) <= NOW()
    `);
  } catch (error) {
    console.error("ERROR autocompletar citas:", error.message);
  }
};

exports.registrarCita = async (req, res) => {
  try {
    const { nombre_paciente, fecha, hora, telefono, id_servicio, id_cliente } = req.body;

    if (!nombre_paciente || !fecha || !hora || !id_servicio)
      return res.status(400).json({ message: "Paciente, fecha, hora y servicio son obligatorios" });

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha))
      return res.status(400).json({ message: "Formato de fecha inválido (use YYYY-MM-DD)" });

    if (!/^\d{2}:\d{2}$/.test(hora))
      return res.status(400).json({ message: "Formato de hora inválido (use HH:MM)" });

    const ahora = new Date();
    const hoy = ahora.toISOString().split("T")[0];
    if (fecha < hoy)
      return res.status(400).json({ message: "La fecha no puede ser en el pasado" });
    if (fecha === hoy) {
      const minutosTotales = h => parseInt(h.split(":")[0]) * 60 + parseInt(h.split(":")[1]);
      const ahoraMinutos = ahora.getHours() * 60 + ahora.getMinutes();
      if (minutosTotales(hora) <= ahoraMinutos)
        return res.status(400).json({ message: "La hora ya ha pasado" });
    }

    const fechaMax = new Date();
    fechaMax.setFullYear(fechaMax.getFullYear() + 1);
    if (fecha > fechaMax.toISOString().split("T")[0])
      return res.status(400).json({ message: "La fecha no puede superar un año de anticipación" });

    if (telefono && (String(telefono).length > 10 || !/^\d+$/.test(String(telefono))))
      return res.status(400).json({ message: "El teléfono debe tener máximo 10 dígitos numéricos" });

    await pool.query(
      `INSERT INTO citas (nombre_paciente, fecha, hora, telefono, id_servicio, id_cliente, estado)
       VALUES ($1, $2, $3, $4, $5, $6, 'pendiente')`,
      [nombre_paciente, fecha, hora, telefono || "", id_servicio, id_cliente || null]
    );

    res.json({ message: "Cita registrada correctamente" });
  } catch (error) {
    // código 23505 = unique_violation en PostgreSQL (equivale al 2627 de SQL Server)
    if (error.code === "23505")
      return res.status(400).json({ message: "Horario no disponible" });
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

exports.listarCitas = async (req, res) => {
  try {
    await autocompletarCitas(); // ← pone al día los estados antes de listar

    const { id_cliente } = req.query;
    let sql = `
      SELECT
        c.*,
        s.nombre   AS servicio_nombre,
        s.precio   AS servicio_precio,
        s.duracion AS servicio_duracion
      FROM citas c
      LEFT JOIN servicios s ON c.id_servicio = s.id
    `;
    const params = [];
    if (id_cliente) {
      sql += ` WHERE c.id_cliente = $1`;
      params.push(id_cliente);
    }
    sql += ` ORDER BY c.fecha DESC, c.hora ASC`;
    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

exports.cambiarEstado = async (req, res) => {
  try {
    await autocompletarCitas(); // ← evita cambiar estado de una cita que ya terminó

    const { id }     = req.params;
    const { estado } = req.body;

    const estadosValidos = ["pendiente", "activa", "completada", "cancelada"];
    if (!estadosValidos.includes(estado))
      return res.status(400).json({ message: "Estado no válido" });

    const actual = await pool.query("SELECT estado FROM citas WHERE id = $1", [id]);
    if (actual.rows.length === 0)
      return res.status(404).json({ message: "Cita no encontrada" });
    if (actual.rows[0].estado === "cancelada" || actual.rows[0].estado === "completada")
      return res.status(400).json({ message: `No se puede cambiar el estado de una cita ${actual.rows[0].estado}.` });

    await pool.query(
      "UPDATE citas SET estado = $1 WHERE id = $2",
      [estado, id]
    );

    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

exports.editarCita = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_paciente, fecha, hora, id_servicio, id_cliente, estado } = req.body;

    const actual = await pool.query("SELECT estado FROM citas WHERE id = $1", [id]);
    if (actual.rows.length === 0)
      return res.status(404).json({ message: "Cita no encontrada" });
    if (actual.rows[0].estado === "cancelada" || actual.rows[0].estado === "completada")
      return res.status(400).json({ message: `No se puede editar una cita ${actual.rows[0].estado}.` });

    if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha))
      return res.status(400).json({ message: "Formato de fecha inválido (use YYYY-MM-DD)" });

    if (hora && !/^\d{2}:\d{2}$/.test(hora))
      return res.status(400).json({ message: "Formato de hora inválido (use HH:MM)" });

    if (fecha) {
      const ahora = new Date();
      const hoy = ahora.toISOString().split("T")[0];
      if (fecha < hoy)
        return res.status(400).json({ message: "La fecha no puede ser en el pasado" });
      if (fecha === hoy && hora) {
        const minutosTotales = h => parseInt(h.split(":")[0]) * 60 + parseInt(h.split(":")[1]);
        const ahoraMinutos = ahora.getHours() * 60 + ahora.getMinutes();
        if (minutosTotales(hora) <= ahoraMinutos)
          return res.status(400).json({ message: "La hora ya ha pasado" });
      }

      const fechaMax = new Date();
      fechaMax.setFullYear(fechaMax.getFullYear() + 1);
      if (fecha > fechaMax.toISOString().split("T")[0])
        return res.status(400).json({ message: "La fecha no puede superar un año de anticipación" });
    }

    if (telefono !== undefined && telefono !== null && String(telefono).length > 0 && (String(telefono).length > 10 || !/^\d+$/.test(String(telefono))))
      return res.status(400).json({ message: "El teléfono debe tener máximo 10 dígitos numéricos" });

    const estadosValidos = ["pendiente", "activa", "completada", "cancelada"];
    const estadoFinal    = estadosValidos.includes(estado) ? estado : null;

    if (estadoFinal) {
      await pool.query(
        `UPDATE citas
         SET nombre_paciente = $1,
             fecha           = $2,
             hora            = $3,
             id_servicio     = $4,
             id_cliente      = $5,
             estado          = $6
         WHERE id = $7`,
        [nombre_paciente, fecha, hora, id_servicio, id_cliente || null, estadoFinal, id]
      );
    } else {
      await pool.query(
        `UPDATE citas
         SET nombre_paciente = $1,
             fecha           = $2,
             hora            = $3,
             id_servicio     = $4,
             id_cliente      = $5
         WHERE id = $6`,
        [nombre_paciente, fecha, hora, id_servicio, id_cliente || null, id]
      );
    }

    res.json({ message: "Cita actualizada correctamente" });
  } catch (error) {
    if (error.code === "23505")
      return res.status(400).json({ message: "Horario no disponible para esa fecha" });
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};
