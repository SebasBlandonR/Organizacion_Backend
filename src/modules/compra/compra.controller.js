const pool = require("../../config/db");

// ── LISTAR (con detalles agrupados) ──
exports.listarCompras = async (req, res) => {
  try {
    const resCompras = await pool.query(`
      SELECT
        c.id, c.total, c.fecha, c.estado, c.observaciones,
        c.id_proveedor,
        p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON c.id_proveedor = p.id
      ORDER BY c.id DESC
    `);

    const resDetalles = await pool.query(`
      SELECT
        cd.id_compra, cd.id_producto, cd.cantidad,
        cd.precio_unitario, cd.subtotal,
        pr.nombre AS producto_nombre
      FROM compra_detalles cd
      INNER JOIN productos pr ON cd.id_producto = pr.id
    `);

    const compras = resCompras.rows.map(c => ({
      ...c,
      detalles: resDetalles.rows.filter(d => d.id_compra === c.id),
    }));

    res.json(compras);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar compras" });
  }
};

// ── REGISTRAR (multi-producto + stock automático) ──
exports.registrarCompra = async (req, res) => {
  try {
    const { id_proveedor, observaciones, detalles } = req.body;

    if (!id_proveedor || !Array.isArray(detalles) || detalles.length === 0)
      return res.status(400).json({ message: "Proveedor y al menos un producto son obligatorios." });

    for (const d of detalles) {
      if (!d.id_producto || !d.cantidad || !d.precio_unitario)
        return res.status(400).json({ message: "Cada producto necesita id, cantidad y precio." });
      if (!Number.isInteger(Number(d.cantidad)) || Number(d.cantidad) <= 0)
        return res.status(400).json({ message: "La cantidad de cada producto debe ser un entero mayor a 0" });
      if (typeof Number(d.precio_unitario) !== "number" || Number(d.precio_unitario) <= 0)
        return res.status(400).json({ message: "El precio unitario de cada producto debe ser mayor a 0" });
    }

    const total = detalles.reduce((acc, d) =>
      acc + Number(d.cantidad) * Number(d.precio_unitario), 0);

    const resInsert = await pool.query(
      `INSERT INTO compras (id_proveedor, total, observaciones, estado)
       VALUES ($1, $2, $3, 'Activo')
       RETURNING id`,
      [id_proveedor, total, observaciones || ""]
    );

    const idCompra = resInsert.rows[0].id;

    for (const d of detalles) {
      const subtotal = Number(d.cantidad) * Number(d.precio_unitario);

      await pool.query(
        `INSERT INTO compra_detalles (id_compra, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [idCompra, d.id_producto, d.cantidad, d.precio_unitario, subtotal]
      );

      await pool.query(
        `UPDATE productos SET stock = stock + $1 WHERE id = $2`,
        [d.cantidad, d.id_producto]
      );
    }

    res.status(201).json({ message: "Compra registrada y stock actualizado correctamente." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar compra" });
  }
};

// ── CAMBIAR ESTADO (solo Activo ↔ Anulado) ──
exports.cambiarEstado = async (req, res) => {
  try {
    const { id }          = req.params;
    const { nuevoEstado } = req.body;

    if (!["Activo", "Anulado"].includes(nuevoEstado))
      return res.status(400).json({ message: "Estado inválido. Solo Activo o Anulado." });

    const result = await pool.query(
      "SELECT * FROM compras WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Compra no encontrada." });

    const compra = result.rows[0];

    if (compra.estado === nuevoEstado)
      return res.status(400).json({ message: `La compra ya está ${nuevoEstado}.` });

    if (compra.estado === "Anulado")
      return res.status(400).json({ message: "No se puede reactivar una compra anulada." });

    if (nuevoEstado === "Anulado") {
      const detalles = await pool.query(
        "SELECT id_producto, cantidad FROM compra_detalles WHERE id_compra = $1",
        [id]
      );

      for (const d of detalles.rows) {
        await pool.query(
          `UPDATE productos SET stock = stock - $1 WHERE id = $2`,
          [d.cantidad, d.id_producto]
        );
      }
    }

    await pool.query(
      "UPDATE compras SET estado = $1 WHERE id = $2",
      [nuevoEstado, id]
    );

    res.json({ message: `Compra marcada como ${nuevoEstado}.` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado." });
  }
};
