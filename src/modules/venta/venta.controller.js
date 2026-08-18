const pool = require("../../config/db");

// LISTAR VENTAS
exports.listarVentas = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        v.id, v.fecha, v.total, v.estado, v.observaciones,
        v.id_cliente, v.id_empleado,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        e.nombre || ' ' || e.apellido AS empleado_nombre,
        f.estado AS factura_estado,
        f.numero_factura
      FROM ventas v
      LEFT JOIN clientes  c ON v.id_cliente  = c.id
      LEFT JOIN empleados e ON v.id_empleado = e.id
      LEFT JOIN facturas  f ON f.id_venta    = v.id
      ORDER BY v.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar ventas" });
  }
};

// OBTENER VENTA CON DETALLE
exports.obtenerVenta = async (req, res) => {
  try {
    const { id } = req.params;

    const cabecera = await pool.query(`
      SELECT
        v.id, v.fecha, v.total, v.estado, v.observaciones,
        v.id_cliente, v.id_empleado,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono  AS cliente_telefono,
        c.email     AS cliente_email,
        c.direccion AS cliente_direccion,
        e.nombre || ' ' || e.apellido AS empleado_nombre,
        f.id        AS factura_id,
        f.numero_factura,
        f.metodo_pago,
        f.estado    AS factura_estado,
        f.fecha_emision
      FROM ventas v
      LEFT JOIN clientes  c ON v.id_cliente  = c.id
      LEFT JOIN empleados e ON v.id_empleado = e.id
      LEFT JOIN facturas  f ON f.id_venta    = v.id
      WHERE v.id = $1
    `, [id]);

    if (cabecera.rows.length === 0)
      return res.status(404).json({ message: "Venta no encontrada" });

    const detalles = await pool.query(`
      SELECT
        vd.id, vd.cantidad, vd.precio_unitario, vd.subtotal,
        p.nombre AS producto_nombre
      FROM venta_detalles vd
      INNER JOIN productos p ON vd.id_producto = p.id
      WHERE vd.id_venta = $1
    `, [id]);

    res.json({ ...cabecera.rows[0], detalles: detalles.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener venta" });
  }
};

// REGISTRAR VENTA
exports.registrarVenta = async (req, res) => {
  try {
    const { id_cliente, id_empleado, observaciones, items, metodo_pago } = req.body;

    if (!id_cliente)
      return res.status(400).json({ message: "El cliente es obligatorio" });
    if (!items || items.length === 0)
      return res.status(400).json({ message: "Debe agregar al menos un producto" });

    const metodosPagoValidos = ["Efectivo", "Tarjeta crédito", "Tarjeta débito", "Transferencia", "Nequi", "Daviplata"];
    if (metodo_pago && !metodosPagoValidos.includes(metodo_pago))
      return res.status(400).json({ message: "Método de pago no válido" });

    for (const item of items) {
      if (!Number.isInteger(Number(item.cantidad)) || Number(item.cantidad) <= 0)
        return res.status(400).json({ message: "La cantidad de cada producto debe ser un entero mayor a 0" });
      if (typeof Number(item.precio_unitario) !== "number" || Number(item.precio_unitario) <= 0)
        return res.status(400).json({ message: "El precio unitario de cada producto debe ser mayor a 0" });
    }

    // Verificar stock de cada item
    for (const item of items) {
      const stockRes = await pool.query(
        "SELECT stock, nombre FROM productos WHERE id = $1",
        [item.id_producto]
      );
      if (stockRes.rows.length === 0)
        return res.status(404).json({ message: "Producto no encontrado" });

      const { stock, nombre } = stockRes.rows[0];
      if (Number(stock) < Number(item.cantidad))
        return res.status(400).json({
          message: `Stock insuficiente para "${nombre}". Disponible: ${stock}`,
        });
    }

    const total = items.reduce(
      (acc, i) => acc + Number(i.cantidad) * Number(i.precio_unitario), 0
    );

    // Insertar cabecera de venta
    const ventaRes = await pool.query(
      `INSERT INTO ventas (id_cliente, id_empleado, total, observaciones)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [id_cliente, id_empleado || null, total, observaciones || ""]
    );

    const id_venta = ventaRes.rows[0].id;

    // Insertar detalles y descontar stock
    for (const item of items) {
      const subtotal = Number(item.cantidad) * Number(item.precio_unitario);

      await pool.query(
        `INSERT INTO venta_detalles (id_venta, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [id_venta, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );

      await pool.query(
        "UPDATE productos SET stock = stock - $1 WHERE id = $2",
        [item.cantidad, item.id_producto]
      );
    }

    // ── AUTO-GENERAR FACTURA ──────────────────────────────────────────────
    const conteoRes = await pool.query("SELECT COUNT(*) AS total FROM facturas");
    const siguiente = Number(conteoRes.rows[0].total) + 1;
    const numero_factura = `FAC-${String(siguiente).padStart(4, "0")}`;

    await pool.query(
      `INSERT INTO facturas (numero_factura, id_venta, metodo_pago, observaciones)
       VALUES ($1, $2, $3, $4)`,
      [numero_factura, id_venta, metodo_pago || "Efectivo", observaciones || ""]
    );
    // ─────────────────────────────────────────────────────────────────────

    res.json({ message: "Venta registrada correctamente", id_venta });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar venta" });
  }
};

// ANULAR VENTA
exports.anularVenta = async (req, res) => {
  try {
    const { id } = req.params;

    const ventaRes = await pool.query(
      "SELECT * FROM ventas WHERE id = $1",
      [id]
    );
    if (ventaRes.rows.length === 0)
      return res.status(404).json({ message: "Venta no encontrada" });

    if (ventaRes.rows[0].estado === "Anulada")
      return res.status(400).json({ message: "La venta ya está anulada" });

    // Revertir stock
    const detalles = await pool.query(
      "SELECT * FROM venta_detalles WHERE id_venta = $1",
      [id]
    );
    for (const d of detalles.rows) {
      await pool.query(
        "UPDATE productos SET stock = stock + $1 WHERE id = $2",
        [d.cantidad, d.id_producto]
      );
    }

    // Anular venta
    await pool.query(
      "UPDATE ventas SET estado = 'Anulada' WHERE id = $1",
      [id]
    );

    // Anular factura vinculada
    await pool.query(
      "UPDATE facturas SET estado = 'Anulada' WHERE id_venta = $1",
      [id]
    );

    res.json({ message: "Venta anulada y stock revertido" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al anular venta" });
  }
};
