const path = require("path");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const pool = require("../../config/db");

// LISTAR FACTURAS
exports.listarFacturas = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        f.id, f.numero_factura, f.metodo_pago, f.estado, f.fecha_emision, f.observaciones,
        f.id_venta,
        v.total,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.id AS id_cliente,
        e.nombre || ' ' || e.apellido AS empleado_nombre
      FROM facturas f
      INNER JOIN ventas    v ON f.id_venta    = v.id
      LEFT JOIN  clientes  c ON v.id_cliente  = c.id
      LEFT JOIN  empleados e ON v.id_empleado = e.id
      ORDER BY f.id DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar facturas" });
  }
};

// OBTENER FACTURA CON DETALLE COMPLETO
exports.obtenerFactura = async (req, res) => {
  try {
    const { id } = req.params;

    const cabecera = await pool.query(`
      SELECT
        f.id, f.numero_factura, f.metodo_pago, f.estado,
        f.fecha_emision, f.observaciones, f.id_venta,
        v.total, v.fecha AS fecha_venta, v.estado AS estado_venta,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono  AS cliente_telefono,
        c.email     AS cliente_email,
        c.direccion AS cliente_direccion,
        c.id        AS id_cliente,
        e.nombre || ' ' || e.apellido AS empleado_nombre
      FROM facturas f
      INNER JOIN ventas    v ON f.id_venta    = v.id
      LEFT JOIN  clientes  c ON v.id_cliente  = c.id
      LEFT JOIN  empleados e ON v.id_empleado = e.id
      WHERE f.id = $1
    `, [id]);

    if (cabecera.rows.length === 0)
      return res.status(404).json({ message: "Factura no encontrada" });

    const detalles = await pool.query(`
      SELECT
        vd.id, vd.cantidad, vd.precio_unitario, vd.subtotal,
        p.nombre AS producto_nombre
      FROM venta_detalles vd
      INNER JOIN productos p ON vd.id_producto = p.id
      WHERE vd.id_venta = $1
    `, [cabecera.rows[0].id_venta]);

    res.json({ ...cabecera.rows[0], detalles: detalles.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener factura" });
  }
};

// EDITAR FACTURA (método de pago y observaciones)
exports.editarFactura = async (req, res) => {
  try {
    const { id } = req.params;
    const { metodo_pago, observaciones } = req.body;

    const existe = await pool.query(
      "SELECT id, estado FROM facturas WHERE id = $1",
      [id]
    );

    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Factura no encontrada" });

    if (existe.rows[0].estado === "Anulada")
      return res.status(400).json({ message: "No se puede editar una factura anulada" });

    const metodosPagoValidos = ["Efectivo", "Tarjeta crédito", "Tarjeta débito", "Transferencia", "Nequi", "Daviplata"];
    if (metodo_pago && !metodosPagoValidos.includes(metodo_pago))
      return res.status(400).json({ message: "Método de pago no válido" });

    await pool.query(
      `UPDATE facturas
       SET metodo_pago = $1, observaciones = $2
       WHERE id = $3`,
      [metodo_pago || "Efectivo", observaciones || "", id]
    );

    res.json({ message: "Factura actualizada correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar factura" });
  }
};

// CAMBIAR ESTADO (Emitida <-> Pagada / Anulada)
exports.cambiarEstadoFactura = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado } = req.body;

    const estadosValidos = ["Emitida", "Pagada", "Anulada"];
    if (!estadosValidos.includes(estado))
      return res.status(400).json({ message: "Estado no válido" });

    const existe = await pool.query(
      "SELECT id, id_venta, estado FROM facturas WHERE id = $1",
      [id]
    );

    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Factura no encontrada" });

    const { id_venta, estado: estadoActual } = existe.rows[0];

    if (estado === "Anulada") {
      if (estadoActual === "Anulada")
        return res.status(400).json({ message: "La factura ya está anulada" });
      const detalles = await pool.query(
        "SELECT id_producto, cantidad FROM venta_detalles WHERE id_venta = $1",
        [id_venta]
      );
      for (const d of detalles.rows) {
        await pool.query(
          "UPDATE productos SET stock = stock + $1 WHERE id = $2",
          [d.cantidad, d.id_producto]
        );
      }
      await pool.query("UPDATE ventas SET estado = 'Anulada' WHERE id = $1", [id_venta]);
    }

    if (estado === "Pagada") {
      await pool.query("UPDATE ventas SET estado = 'Pagada' WHERE id = $1", [id_venta]);
    }

    await pool.query(
      "UPDATE facturas SET estado = $1 WHERE id = $2",
      [estado, id]
    );

    res.json({ message: `Factura marcada como ${estado}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};

// ── GENERAR PDF ──
exports.generarPdfFactura = async (req, res) => {
  try {
    const { id } = req.params;

    const cabecera = await pool.query(`
      SELECT
        f.id, f.numero_factura, f.metodo_pago, f.estado,
        f.fecha_emision, f.observaciones, f.id_venta,
        v.total, v.fecha AS fecha_venta,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono  AS cliente_telefono,
        c.email     AS cliente_email,
        e.nombre || ' ' || e.apellido AS empleado_nombre
      FROM facturas f
      INNER JOIN ventas    v ON f.id_venta    = v.id
      LEFT JOIN  clientes  c ON v.id_cliente  = c.id
      LEFT JOIN  empleados e ON v.id_empleado = e.id
      WHERE f.id = $1
    `, [id]);

    if (cabecera.rows.length === 0)
      return res.status(404).json({ message: "Factura no encontrada" });

    const factura = cabecera.rows[0];

    const detallesRes = await pool.query(`
      SELECT vd.cantidad, vd.precio_unitario, vd.subtotal, p.nombre AS producto_nombre
      FROM venta_detalles vd
      INNER JOIN productos p ON vd.id_producto = p.id
      WHERE vd.id_venta = $1
    `, [factura.id_venta]);

    const detalles = detallesRes.rows;

    const doc = new PDFDocument({ margin: 14, size: "A4" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${factura.numero_factura}.pdf"`);
    doc.pipe(res);

    const W = 210, M = 14;
    const fmt = (v) => `$${Number(v || 0).toLocaleString("es-CO")}`;
    const fDate = (d) => d ? new Date(d).toLocaleDateString("es-CO") : "—";

    // Header background
    doc.rect(0, 0, W, 48).fill("#0a4f92");
    doc.rect(0, 46, W, 3).fill("#10b981");

    // Logo
    const logoPath = path.join(__dirname, "../../core/assets/logopt.png");
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, M, 8, { width: 30, height: 30 });
    } else {
      doc.roundedRect(M, 8, 30, 30, 4).fillOpacity(0.15).fill("#ffffff").fillOpacity(1);
      doc.fontSize(14).font("Helvetica-Bold").fillColor("#ffffff").text("ODM", M + 4, 27);
    }

    // Optica info
    doc.fontSize(16).font("Helvetica-Bold").fillColor("#ffffff").text("Óptica Digital Max", 50, 18);
    doc.fontSize(9).font("Helvetica").fillColor("#bae6fd");
    doc.text("Cra 49A No. 92-67, Medellín · 604 497 93 06", 50, 26);
    doc.text("opticadigitalmax@gmail.com", 50, 33);

    // Header right
    doc.fontSize(10).font("Helvetica").fillColor("#bae6fd").text("Comprobante de pago", W - M, 12, { align: "right" });
    doc.fontSize(18).font("Helvetica-Bold").fillColor("#ffffff").text(factura.numero_factura, W - M, 18, { align: "right" });

    // Estado badge
    const estadoColores = { Pagada: "#064e3b", Anulada: "#7f1d1d", Emitida: "#1e3a8a" };
    const ec = estadoColores[factura.estado] || "#1e3a8a";
    doc.roundedRect(W - M - 36, 22, 36, 10, 3).fill(ec);
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff").text(factura.estado, W - M - 18, 28.5, { align: "center" });

    doc.fontSize(8).font("Helvetica").fillColor("#bae6fd");
    doc.text(`Emisión: ${fDate(factura.fecha_emision)}`, W - M, 38, { align: "right" });
    doc.text(`Venta #${factura.id_venta} · ${fDate(factura.fecha_venta)}`, W - M, 43, { align: "right" });

    // Customer + Payment boxes
    let y = 58;
    doc.roundedRect(M, y, 88, 34, 3).fill("#f1f5f9");
    doc.roundedRect(W - M - 88, y, 88, 34, 3).fill("#f1f5f9");

    doc.fontSize(8).font("Helvetica-Bold").fillColor("#64748b");
    doc.text("DATOS DEL CLIENTE", M + 4, y + 7);
    doc.text("INFORMACIÓN DE PAGO", W - M - 84, y + 7);

    doc.font("Helvetica").fillColor("#0f172a");
    doc.fontSize(10).text(factura.cliente_nombre || "—", M + 4, y + 15);
    doc.fontSize(8).fillColor("#475569");
    if (factura.cliente_telefono) doc.text(`Tel: ${factura.cliente_telefono}`, M + 4, y + 22);
    if (factura.cliente_email) doc.text(factura.cliente_email, M + 4, y + 28);

    doc.fontSize(10).fillColor("#0f172a").text(factura.metodo_pago || "—", W - M - 84, y + 15);
    doc.fontSize(8).fillColor("#475569").text(`Atendido: ${factura.empleado_nombre || "—"}`, W - M - 84, y + 22);

    // Table header
    y += 42;
    doc.rect(M, y, W - M * 2, 9).fill("#0f172a");
    doc.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold");
    doc.text("PRODUCTO", M + 3, y + 6);
    doc.text("CANT.", 118, y + 6);
    doc.text("PRECIO UNIT.", 133, y + 6);
    doc.text("SUBTOTAL", 168, y + 6);

    // Table rows
    y += 11;
    detalles.forEach((item, idx) => {
      if (idx % 2 === 0) {
        doc.rect(M, y - 4, W - M * 2, 9).fill("#f8fafc");
      }
      doc.fillColor("#0f172a").fontSize(9).font("Helvetica");
      doc.text(item.producto_nombre || "", M + 3, y + 2);
      doc.text(String(item.cantidad), 120, y + 2, { width: 45, align: "right" });
      doc.text(fmt(item.precio_unitario), 133, y + 2, { width: 35, align: "right" });
      doc.font("Helvetica-Bold").fillColor("#16a34a").text(fmt(item.subtotal), 168, y + 2, { width: 35, align: "right" });
      doc.font("Helvetica");
      y += 9;
    });

    // Total
    y += 8;
    doc.roundedRect(W - M - 60, y, 60, 14, 3).fill("#0a4f92");
    doc.fillColor("#ffffff");
    doc.fontSize(9).font("Helvetica").text("TOTAL A PAGAR", W - M - 57, y + 6);
    doc.fontSize(13).font("Helvetica-Bold").text(fmt(factura.total), W - M - 3, y + 12, { align: "right" });

    // Observaciones
    if (factura.observaciones) {
      y += 22;
      doc.roundedRect(M, y, W - M * 2, 16, 3).fill("#fefce8");
      doc.fontSize(8).font("Helvetica-Bold").fillColor("#5c430a").text("Observaciones:", M + 3, y + 6);
      doc.font("Helvetica").fontSize(8).fillColor("#5c430a").text(factura.observaciones, M + 3, y + 12, { width: W - M * 2 - 6 });
    }

    // Footer
    doc.rect(0, 275, W, 22).fill("#f1f5f9");
    doc.rect(0, 275, W, 1.5).fill("#10b981");
    doc.fontSize(8).font("Helvetica").fillColor("#64748b");
    doc.text("Gracias por confiar en Óptica Digital Max · Sistema OptiClient", W / 2, 282, { align: "center" });
    doc.text(factura.numero_factura, W / 2, 288, { align: "center" });

    doc.end();
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al generar PDF" });
  }
};
