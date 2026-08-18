const pool = require("../../config/db");
const notifController = require("../notificacion/notificacion.controller");
const { enviarCorreo } = require("../../core/utils/emailService");

// ── Auto-crear tabla de historial si no existe ──
pool.query(`
  CREATE TABLE IF NOT EXISTS pedido_historial_estados (
    id SERIAL PRIMARY KEY,
    id_pedido INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado_anterior VARCHAR(50),
    estado_nuevo VARCHAR(50) NOT NULL,
    cambiado_por INTEGER REFERENCES usuarios(id),
    observacion TEXT,
    fecha TIMESTAMP DEFAULT NOW()
  )
`).then(() => {
  console.log("");
}).catch(err => {
  console.warn("⚠️ No se pudo crear pedido_historial_estados:", err.message);
});

// ── LISTAR PEDIDOS (con resumen de productos) ──
exports.listarPedidos = async (req, res) => {
  try {
    const { id_cliente } = req.query;
    let sql = `
      SELECT
        p.id,
        p.fecha,
        p.total,
        p.estado,
        p.observaciones,
        p.telefono,
        p.id_cliente,
        p.id_empleado,
        p.id_venta,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        e.nombre || ' ' || e.apellido AS empleado_nombre,
        COALESCE(
          (
            SELECT STRING_AGG(pr.nombre || ' x' || pd2.cantidad::TEXT, ', ')
            FROM pedido_detalles pd2
            INNER JOIN productos pr ON pd2.id_producto = pr.id
            WHERE pd2.id_pedido = p.id
          ), '—'
        ) AS productos_resumen,
        COALESCE(
          (
            SELECT COUNT(*)
            FROM pedido_detalles pd3
            WHERE pd3.id_pedido = p.id
          ), 0
        ) AS total_items
      FROM pedidos p
      LEFT JOIN clientes c ON p.id_cliente = c.id
      LEFT JOIN empleados e ON p.id_empleado = e.id
    `;
    const params = [];
    if (id_cliente) {
      sql += ` WHERE p.id_cliente = $1`;
      params.push(id_cliente);
    }
    sql += ` ORDER BY p.id DESC`;
    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener pedidos" });
  }
};

// ── OBTENER PEDIDO CON DETALLE ──
exports.obtenerPedido = async (req, res) => {
  try {
    const { id } = req.params;

    const cabecera = await pool.query(`
      SELECT
        p.id, p.fecha, p.total, p.estado, p.observaciones, p.telefono,
        p.id_cliente, p.id_empleado, p.id_venta,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        e.nombre || ' ' || e.apellido AS empleado_nombre
      FROM pedidos p
      LEFT JOIN clientes c ON p.id_cliente = c.id
      LEFT JOIN empleados e ON p.id_empleado = e.id
      WHERE p.id = $1
    `, [id]);

    if (cabecera.rows.length === 0)
      return res.status(404).json({ message: "Pedido no encontrado" });

    const detalles = await pool.query(`
      SELECT
        pd.id, pd.cantidad, pd.precio_unitario, pd.subtotal, pd.id_producto,
        pr.nombre AS producto_nombre
      FROM pedido_detalles pd
      INNER JOIN productos pr ON pd.id_producto = pr.id
      WHERE pd.id_pedido = $1
    `, [id]);

    res.json({ ...cabecera.rows[0], detalles: detalles.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener pedido" });
  }
};

// ── REGISTRAR PEDIDO ──
exports.registrarPedido = async (req, res) => {
  try {
    const { id_cliente, id_empleado, telefono, observaciones, items } = req.body;

    if (!id_cliente)
      return res.status(400).json({ message: "El cliente es obligatorio" });
    if (!items || items.length === 0)
      return res.status(400).json({ message: "Debe agregar al menos un producto" });

    for (const item of items) {
      if (!Number.isInteger(Number(item.cantidad)) || Number(item.cantidad) <= 0)
        return res.status(400).json({ message: "La cantidad de cada producto debe ser un entero mayor a 0" });
      if (typeof Number(item.precio_unitario) !== "number" || Number(item.precio_unitario) <= 0)
        return res.status(400).json({ message: "El precio unitario de cada producto debe ser mayor a 0" });
    }

    if (telefono && (String(telefono).length > 10 || !/^\d+$/.test(String(telefono))))
      return res.status(400).json({ message: "El teléfono debe tener máximo 10 dígitos numéricos" });

    for (const item of items) {
      const stockRes = await pool.query(
        "SELECT stock, nombre FROM productos WHERE id = $1",
        [item.id_producto]
      );
      if (stockRes.rows.length === 0)
        return res.status(404).json({ message: "Producto no encontrado" });

      const { stock, nombre } = stockRes.rows[0];
      if (Number(stock) < Number(item.cantidad))
        return res.status(400).json({ message: `Stock insuficiente para "${nombre}". Disponible: ${stock}` });
    }

    const total = items.reduce((acc, i) => acc + Number(i.cantidad) * Number(i.precio_unitario), 0);

    const pedidoRes = await pool.query(
      `INSERT INTO pedidos (id_cliente, id_empleado, telefono, total, observaciones, estado)
       VALUES ($1, $2, $3, $4, $5, 'Pendiente')
       RETURNING id`,
      [id_cliente, id_empleado || null, telefono || "", total, observaciones || ""]
    );

    const id_pedido = pedidoRes.rows[0].id;

    // ── Historial inicial ──
    await pool.query(
      `INSERT INTO pedido_historial_estados (id_pedido, estado_anterior, estado_nuevo, cambiado_por)
       VALUES ($1, NULL, 'Pendiente', $2)`,
      [id_pedido, req.body.usuario_id || null]
    );

    for (const item of items) {
      const subtotal = Number(item.cantidad) * Number(item.precio_unitario);

      await pool.query(
        `INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [id_pedido, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );

      await pool.query(
        "UPDATE productos SET stock = stock - $1 WHERE id = $2",
        [item.cantidad, item.id_producto]
      );
    }

    res.json({ message: "Pedido registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar pedido" });
  }
};

// ── EDITAR PEDIDO ──
exports.editarPedido = async (req, res) => {
  try {
    const { id } = req.params;
    const { id_cliente, id_empleado, telefono, observaciones, estado, items } = req.body;

    if (!id_cliente)
      return res.status(400).json({ message: "El cliente es obligatorio" });
    if (!items || items.length === 0)
      return res.status(400).json({ message: "Debe agregar al menos un producto" });

    const pedidoRes = await pool.query(
      "SELECT * FROM pedidos WHERE id = $1",
      [id]
    );
    if (pedidoRes.rows.length === 0)
      return res.status(404).json({ message: "Pedido no encontrado" });

    const pedidoActual = pedidoRes.rows[0];

    if (pedidoActual.estado === "Cancelado")
      return res.status(400).json({ message: "No se puede editar un pedido cancelado" });

    // Reponer stock anterior
    const detallesAnteriores = await pool.query(
      "SELECT * FROM pedido_detalles WHERE id_pedido = $1",
      [id]
    );
    for (const d of detallesAnteriores.rows) {
      await pool.query(
        "UPDATE productos SET stock = stock + $1 WHERE id = $2",
        [d.cantidad, d.id_producto]
      );
    }

    // Verificar stock para nuevos ítems
    for (const item of items) {
      const stockRes = await pool.query(
        "SELECT stock, nombre FROM productos WHERE id = $1",
        [item.id_producto]
      );
      if (stockRes.rows.length === 0)
        return res.status(404).json({ message: "Producto no encontrado" });

      const { stock, nombre } = stockRes.rows[0];
      if (Number(stock) < Number(item.cantidad))
        return res.status(400).json({ message: `Stock insuficiente para "${nombre}". Disponible: ${stock}` });
    }

    const nuevoTotal  = items.reduce((acc, i) => acc + Number(i.cantidad) * Number(i.precio_unitario), 0);
    const estadoFinal = estado || pedidoActual.estado;

    let ventaCreada = false;
    let id_venta_generada = null;

    if (estadoFinal === "Entregado" && !pedidoActual.id_venta) {
      const ventaRes = await pool.query(
        `INSERT INTO ventas (id_cliente, id_empleado, total, observaciones)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [id_cliente, id_empleado || null, nuevoTotal, observaciones || ""]
      );
      id_venta_generada = ventaRes.rows[0].id;

      for (const item of items) {
        await pool.query(
          `INSERT INTO venta_detalles (id_venta, id_producto, cantidad, precio_unitario, subtotal)
           VALUES ($1, $2, $3, $4, $5)`,
          [id_venta_generada, item.id_producto, item.cantidad, item.precio_unitario, item.cantidad * item.precio_unitario]
        );
      }

      const conteoRes = await pool.query("SELECT COUNT(*) AS total FROM facturas");
      const siguiente = Number(conteoRes.rows[0].total) + 1;
      const numero_factura = `FAC-${String(siguiente).padStart(4, "0")}`;

      await pool.query(
        `INSERT INTO facturas (numero_factura, id_venta, observaciones)
         VALUES ($1, $2, $3)`,
        [numero_factura, id_venta_generada, observaciones || ""]
      );

      ventaCreada = true;
    }

    await pool.query(
      `UPDATE pedidos
       SET id_cliente = $1, id_empleado = $2, telefono = $3, total = $4, observaciones = $5, estado = $6
       ${ventaCreada ? ", id_venta = $8" : ""}
       WHERE id = $7`,
      ventaCreada
        ? [id_cliente, id_empleado || null, telefono || "", nuevoTotal, observaciones || "", estadoFinal, id, id_venta_generada]
        : [id_cliente, id_empleado || null, telefono || "", nuevoTotal, observaciones || "", estadoFinal, id]
    );

    await pool.query(
      "DELETE FROM pedido_detalles WHERE id_pedido = $1",
      [id]
    );

    for (const item of items) {
      const subtotal = Number(item.cantidad) * Number(item.precio_unitario);

      await pool.query(
        `INSERT INTO pedido_detalles (id_pedido, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );

      await pool.query(
        "UPDATE productos SET stock = stock - $1 WHERE id = $2",
        [item.cantidad, item.id_producto]
      );
    }

    res.json({
      message: ventaCreada
        ? `Pedido actualizado y marcado como Entregado. Se generó la venta #${id_venta_generada} automáticamente.`
        : "Pedido actualizado correctamente",
      ventaCreada,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar pedido" });
  }
};

// ── OBTENER HISTORIAL DE ESTADOS ──
exports.obtenerHistorial = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT
        h.id, h.estado_anterior, h.estado_nuevo, h.observacion, h.fecha,
        u.nombre AS cambiado_por_nombre
      FROM pedido_historial_estados h
      LEFT JOIN usuarios u ON h.cambiado_por = u.id
      WHERE h.id_pedido = $1
      ORDER BY h.fecha ASC
    `, [id]);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener historial" });
  }
};

// ── OBTENER ACTIVIDAD RECIENTE (global) ──
exports.obtenerActividadReciente = async (req, res) => {
  try {
    const limite = parseInt(req.query.limite) || 10;
    const result = await pool.query(`
      SELECT
        h.id, h.id_pedido, h.estado_anterior, h.estado_nuevo, h.fecha,
        u.nombre AS cambiado_por_nombre,
        p.total AS pedido_total,
        (c.nombre || ' ' || c.apellido) AS cliente_nombre
      FROM pedido_historial_estados h
      LEFT JOIN usuarios u ON h.cambiado_por = u.id
      LEFT JOIN pedidos p ON h.id_pedido = p.id
      LEFT JOIN clientes c ON p.id_cliente = c.id
      ORDER BY h.fecha DESC
      LIMIT $1
    `, [limite]);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener actividad reciente" });
  }
};

// ── CAMBIAR ESTADO ──
exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado, usuario_id } = req.body;

    const estadosValidos = ["Pendiente", "En proceso", "Entregado", "Cancelado"];
    if (!estadosValidos.includes(estado))
      return res.status(400).json({ message: "Estado no válido" });

    const pedidoRes = await pool.query(
      "SELECT * FROM pedidos WHERE id = $1",
      [id]
    );
    if (pedidoRes.rows.length === 0)
      return res.status(404).json({ message: "Pedido no encontrado" });

    const pedido = pedidoRes.rows[0];
    const estadoAnterior = pedido.estado;

    if (estado === estadoAnterior) {
      return res.json({ message: "El pedido ya se encuentra en ese estado" });
    }

    console.error(`[DEBUG IMPORTANTE] cambiarEstado llamado - id=${id} estado="${estado}" dbEstado="${pedido.estado}" idVenta="${pedido.id_venta}"`);

    // ── Entregado → auto-generar venta ──
    let ventaCreada = false;
    let id_venta_generada = null;
    if (estado === "Entregado" && !pedido.id_venta) {

      const detalles = await pool.query(
        "SELECT * FROM pedido_detalles WHERE id_pedido = $1",
        [id]
      );
      const ventaRes = await pool.query(
        `INSERT INTO ventas (id_cliente, id_empleado, total, observaciones)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [pedido.id_cliente, pedido.id_empleado, pedido.total, pedido.observaciones]
      );

      const id_venta = ventaRes.rows[0].id;
      id_venta_generada = id_venta;

      for (const d of detalles.rows) {
        await pool.query(
          `INSERT INTO venta_detalles (id_venta, id_producto, cantidad, precio_unitario, subtotal)
           VALUES ($1, $2, $3, $4, $5)`,
          [id_venta, d.id_producto, d.cantidad, d.precio_unitario, d.subtotal]
        );
      }

      const conteoRes = await pool.query("SELECT COUNT(*) AS total FROM facturas");
      const siguiente = Number(conteoRes.rows[0].total) + 1;
      const numero_factura = `FAC-${String(siguiente).padStart(4, "0")}`;

      await pool.query(
        `INSERT INTO facturas (numero_factura, id_venta, observaciones)
         VALUES ($1, $2, $3)`,
        [numero_factura, id_venta, pedido.observaciones || ""]
      );

      await pool.query(
        "UPDATE pedidos SET id_venta = $1 WHERE id = $2",
        [id_venta, id]
      );

      ventaCreada = true;
    }

    // ── Cancelar desde Entregado → anular venta vinculada ──
    if (estado === "Cancelado" && pedido.id_venta) {
      const detalles = await pool.query(
        "SELECT * FROM pedido_detalles WHERE id_pedido = $1",
        [id]
      );
      for (const d of detalles.rows) {
        await pool.query(
          "UPDATE productos SET stock = stock + $1 WHERE id = $2",
          [d.cantidad, d.id_producto]
        );
      }

      await pool.query(
        "UPDATE ventas SET estado = 'Anulada' WHERE id = $1",
        [pedido.id_venta]
      );

      await pool.query(
        "UPDATE facturas SET estado = 'Anulada' WHERE id_venta = $1",
        [pedido.id_venta]
      );
    }

    // Cancelar (desde Pendiente o En proceso) → reponer stock
    if (estado === "Cancelado" && estadoAnterior !== "Cancelado" && estadoAnterior !== "Entregado") {
      const detalles = await pool.query(
        "SELECT * FROM pedido_detalles WHERE id_pedido = $1",
        [id]
      );
      for (const d of detalles.rows) {
        await pool.query(
          "UPDATE productos SET stock = stock + $1 WHERE id = $2",
          [d.cantidad, d.id_producto]
        );
      }
    }

    // Reactivar desde Cancelado → descontar stock
    if (estado !== "Cancelado" && estadoAnterior === "Cancelado") {
      const detalles = await pool.query(
        "SELECT * FROM pedido_detalles WHERE id_pedido = $1",
        [id]
      );
      for (const d of detalles.rows) {
        const stockRes = await pool.query(
          "SELECT stock FROM productos WHERE id = $1",
          [d.id_producto]
        );
        if (stockRes.rows[0].stock < d.cantidad)
          return res.status(400).json({ message: "Stock insuficiente para reactivar el pedido" });

        await pool.query(
          "UPDATE productos SET stock = stock - $1 WHERE id = $2",
          [d.cantidad, d.id_producto]
        );
      }
    }

    await pool.query(
      "UPDATE pedidos SET estado = $1 WHERE id = $2",
      [estado, id]
    );

    // ── Guardar en historial ──
    await pool.query(
      `INSERT INTO pedido_historial_estados (id_pedido, estado_anterior, estado_nuevo, cambiado_por)
       VALUES ($1, $2, $3, $4)`,
      [id, estadoAnterior, estado, usuario_id || null]
    );

    // ── Notificar al cliente ──
    try {
      const clienteRes = await pool.query(`
        SELECT u.id AS id_usuario, u.correo, c.nombre
        FROM pedidos p
        JOIN clientes c ON c.id = p.id_cliente
        JOIN usuarios u ON u.correo = c.email
        WHERE p.id = $1
      `, [id]);

      if (clienteRes.rows.length > 0) {
        const cli = clienteRes.rows[0];
        const titulo = `Pedido #${id}`;
        const mensaje = `Tu pedido ha cambiado de "${estadoAnterior}" a "${estado}"`;

        await notifController.crear({
          id_usuario: cli.id_usuario,
          titulo,
          mensaje,
          tipo: "pedido",
          id_referencia: Number(id),
        });

        await enviarCorreo({
          to: cli.correo,
          subject: titulo,
          html: `
            <div style="font-family:sans-serif;max-width:480px;margin:auto">
              <h2 style="color:#2563eb">${titulo}</h2>
              <p>Hola <strong>${cli.nombre}</strong>,</p>
              <p>${mensaje.toLowerCase()}.</p>
              <div style="background:#f3f4f6;border-radius:8px;padding:12px 16px;margin:16px 0">
                <p style="margin:4px 0"><strong>Estado anterior:</strong> ${estadoAnterior}</p>
                <p style="margin:4px 0"><strong>Estado actual:</strong> ${estado}</p>
              </div>
              <p style="color:#6b7280;font-size:13px">— OptiClient</p>
            </div>
          `,
        });
      }
    } catch (err) {
      console.error("Error al notificar cliente:", err.message);
    }

    res.json({
      message: ventaCreada
        ? `Pedido marcado como Entregado. Se generó la venta #${id_venta_generada} automáticamente.`
        : "Estado actualizado",
      ventaCreada,
      debug: { estadoRecibido: estado, estadoActualDB: estadoAnterior, tieneIdVenta: !!pedido.id_venta, idVenta: pedido.id_venta },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};
