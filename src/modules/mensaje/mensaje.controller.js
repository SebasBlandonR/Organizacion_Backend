const pool = require("../../config/db");

// ── LISTAR tickets (admin) ──
exports.listarTickets = async (req, res) => {
  try {
    const { estado, id_cliente, buscar } = req.query;
    let query = `
      SELECT t.*,
        t.id_pedido AS pedido_id,
        c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
        (SELECT texto FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje,
        (SELECT remitente FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_remitente,
        (SELECT created_at FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje_fecha,
        (SELECT COUNT(*) FROM mensajes_chat_mensajes WHERE id_ticket = t.id AND leido = FALSE AND remitente = 'cliente') AS mensajes_sin_leer,
        p.estado AS pedido_estado, p.total AS pedido_total
      FROM mensajes_chat t
      JOIN clientes c ON c.id = t.id_cliente
      JOIN pedidos p ON p.id = t.id_pedido
    `;
    const params = [];
    const condiciones = [];

    if (estado) {
      params.push(estado);
      condiciones.push(`t.estado = $${params.length}`);
    }
    if (id_cliente) {
      params.push(id_cliente);
      condiciones.push(`t.id_cliente = $${params.length}`);
    }
    if (buscar) {
      params.push(`%${buscar}%`);
      condiciones.push(`(c.nombre ILIKE $${params.length} OR c.apellido ILIKE $${params.length})`);
    }

    if (condiciones.length > 0) {
      query += " WHERE " + condiciones.join(" AND ");
    }

    query += " ORDER BY t.updated_at DESC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error("Error al listar tickets:", error);
    res.status(500).json({ message: "Error al listar tickets" });
  }
};

// ── LISTAR tickets de un cliente ──
exports.listarTicketsCliente = async (req, res) => {
  try {
    const { id_cliente } = req.params;
    const result = await pool.query(`
      SELECT t.*,
        t.id_pedido AS pedido_id,
        (SELECT texto FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje,
        (SELECT remitente FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_remitente,
        (SELECT created_at FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje_fecha,
        (SELECT COUNT(*) FROM mensajes_chat_mensajes WHERE id_ticket = t.id AND leido = FALSE AND remitente = 'admin') AS mensajes_sin_leer,
        p.estado AS pedido_estado, p.total AS pedido_total
      FROM mensajes_chat t
      JOIN pedidos p ON p.id = t.id_pedido
      WHERE t.id_cliente = $1
      ORDER BY t.updated_at DESC
    `, [id_cliente]);
    res.json(result.rows);
  } catch (error) {
    console.error("Error al listar tickets del cliente:", error);
    res.status(500).json({ message: "Error al listar tickets" });
  }
};

// ── OBTENER ticket + mensajes ──
exports.obtenerTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const ticketRes = await pool.query(`
      SELECT t.*,
        c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, c.telefono AS cliente_telefono, c.email AS cliente_email,
        p.id AS pedido_id, p.estado AS pedido_estado, p.total AS pedido_total, p.fecha AS pedido_fecha, p.observaciones AS pedido_observaciones
      FROM mensajes_chat t
      JOIN clientes c ON c.id = t.id_cliente
      JOIN pedidos p ON p.id = t.id_pedido
      WHERE t.id = $1
    `, [id]);

    if (ticketRes.rows.length === 0) {
      return res.status(404).json({ message: "Ticket no encontrado" });
    }

    const mensajesRes = await pool.query(`
      SELECT * FROM mensajes_chat_mensajes WHERE id_ticket = $1 ORDER BY created_at ASC
    `, [id]);

    res.json({ ticket: ticketRes.rows[0], mensajes: mensajesRes.rows });
  } catch (error) {
    console.error("Error al obtener ticket:", error);
    res.status(500).json({ message: "Error al obtener ticket" });
  }
};

// ── CREAR ticket (cliente inicia) ──
exports.crearTicket = async (req, res) => {
  try {
    const { id_cliente, id_pedido, texto } = req.body;

    if (!id_cliente || !id_pedido || !texto) {
      return res.status(400).json({ message: "Faltan campos: id_cliente, id_pedido, texto" });
    }

    const existe = await pool.query(
      "SELECT id FROM mensajes_chat WHERE id_cliente = $1 AND id_pedido = $2 AND estado != 'cerrado'",
      [id_cliente, id_pedido]
    );

    if (existe.rows.length > 0) {
      return res.status(400).json({ message: "Ya existe un ticket abierto para este pedido", id_ticket: existe.rows[0].id });
    }

    const ticketRes = await pool.query(
      "INSERT INTO mensajes_chat (id_cliente, id_pedido, estado) VALUES ($1, $2, 'en_espera') RETURNING *",
      [id_cliente, id_pedido]
    );

    const ticket = ticketRes.rows[0];

    await pool.query(
      "INSERT INTO mensajes_chat_mensajes (id_ticket, remitente, id_remitente, texto) VALUES ($1, 'cliente', $2, $3)",
      [ticket.id, id_cliente, texto]
    );

    res.status(201).json(ticket);
  } catch (error) {
    console.error("Error al crear ticket:", error);
    res.status(500).json({ message: "Error al crear ticket" });
  }
};

// ── ENVIAR mensaje ──
exports.enviarMensaje = async (req, res) => {
  try {
    const { id } = req.params;
    const { remitente, id_remitente, texto } = req.body;

    if (!remitente || !id_remitente || !texto) {
      return res.status(400).json({ message: "Faltan campos: remitente, id_remitente, texto" });
    }

    const result = await pool.query(
      "INSERT INTO mensajes_chat_mensajes (id_ticket, remitente, id_remitente, texto) VALUES ($1, $2, $3, $4) RETURNING *",
      [id, remitente, id_remitente, texto]
    );

    if (remitente === "admin") {
      await pool.query(
        "UPDATE mensajes_chat SET estado = 'abierto', updated_at = NOW() WHERE id = $1 AND estado = 'en_espera'",
        [id]
      );
    } else {
      await pool.query(
        "UPDATE mensajes_chat SET updated_at = NOW() WHERE id = $1",
        [id]
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Error al enviar mensaje:", error);
    res.status(500).json({ message: "Error al enviar mensaje" });
  }
};

// ── CAMBIAR estado del ticket ──
exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    if (!["abierto", "en_espera", "cerrado"].includes(estado)) {
      return res.status(400).json({ message: "Estado inválido" });
    }

    await pool.query(
      "UPDATE mensajes_chat SET estado = $1, updated_at = NOW() WHERE id = $2",
      [estado, id]
    );

    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error("Error al cambiar estado:", error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};

// ── CONTAR no leídos (admin) ──
exports.contarNoLeidos = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*) AS total
      FROM mensajes_chat_mensajes m
      JOIN mensajes_chat t ON t.id = m.id_ticket
      WHERE m.leido = FALSE AND m.remitente = 'cliente'
    `);
    res.json({ total: parseInt(result.rows[0].total) });
  } catch (error) {
    console.error("Error al contar no leídos:", error);
    res.status(500).json({ message: "Error al contar no leídos" });
  }
};

// ── CONTAR no leídos (cliente) ──
exports.contarNoLeidosCliente = async (req, res) => {
  try {
    const { id_cliente } = req.params;
    const result = await pool.query(`
      SELECT COUNT(*) AS total
      FROM mensajes_chat_mensajes m
      JOIN mensajes_chat t ON t.id = m.id_ticket
      WHERE m.leido = FALSE AND m.remitente = 'admin' AND t.id_cliente = $1
    `, [id_cliente]);
    res.json({ total: parseInt(result.rows[0].total) });
  } catch (error) {
    console.error("Error al contar no leídos cliente:", error);
    res.status(500).json({ message: "Error al contar no leídos" });
  }
};

// ── MARCAR mensajes como leídos ──
exports.marcarLeidos = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      "UPDATE mensajes_chat_mensajes SET leido = TRUE WHERE id_ticket = $1 AND leido = FALSE",
      [id]
    );
    res.json({ message: "Mensajes marcados como leídos" });
  } catch (error) {
    console.error("Error al marcar leídos:", error);
    res.status(500).json({ message: "Error al marcar mensajes" });
  }
};

// ── ELIMINAR ticket (solo cerrados) ──
exports.eliminarTicket = async (req, res) => {
  try {
    const { id } = req.params;

    const ticket = await pool.query("SELECT estado FROM mensajes_chat WHERE id = $1", [id]);
    if (ticket.rows.length === 0) {
      return res.status(404).json({ message: "Ticket no encontrado" });
    }
    if (ticket.rows[0].estado !== "cerrado") {
      return res.status(400).json({ message: "Solo se pueden eliminar tickets cerrados" });
    }

    await pool.query("DELETE FROM mensajes_chat_mensajes WHERE id_ticket = $1", [id]);
    await pool.query("DELETE FROM mensajes_chat WHERE id = $1", [id]);

    res.json({ message: "Ticket eliminado permanentemente" });
  } catch (error) {
    console.error("Error al eliminar ticket:", error);
    res.status(500).json({ message: "Error al eliminar ticket" });
  }
};

// ── RESUMEN para dashboard (últimos 3 tickets) ──
exports.resumenDashboard = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT t.id, t.estado, t.updated_at,
        t.id_pedido AS pedido_id,
        c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
        (SELECT texto FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje,
        (SELECT remitente FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_remitente,
        (SELECT created_at FROM mensajes_chat_mensajes WHERE id_ticket = t.id ORDER BY created_at DESC LIMIT 1) AS ultimo_mensaje_fecha,
        (SELECT COUNT(*) FROM mensajes_chat_mensajes WHERE id_ticket = t.id AND leido = FALSE AND remitente = 'cliente') AS mensajes_sin_leer
      FROM mensajes_chat t
      JOIN clientes c ON c.id = t.id_cliente
      WHERE t.estado != 'cerrado'
      ORDER BY t.updated_at DESC
      LIMIT 3
    `);

    const noLeidos = await pool.query(`
      SELECT COUNT(*) AS total
      FROM mensajes_chat_mensajes
      WHERE leido = FALSE AND remitente = 'cliente'
    `);

    res.json({
      tickets: result.rows,
      sin_leer: parseInt(noLeidos.rows[0].total),
    });
  } catch (error) {
    console.error("Error al obtener resumen:", error);
    res.status(500).json({ message: "Error al obtener resumen" });
  }
};

