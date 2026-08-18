const pool = require("../../config/db");
const PDFDocument = require("pdfkit");
const path = require("path");

// ── Validación de campos obligatorios y formatos ──
const validarHistoriaClinica = (data) => {
  const errores = [];

  if (!data.id_cliente) errores.push("El paciente es obligatorio");
  if (!data.nombres_apellidos || !data.nombres_apellidos.trim())
    errores.push("Nombres y apellidos son obligatorios");

  if (data.edad && !/^\d{1,3}$/.test(data.edad))
    errores.push("La edad debe ser un número válido");

  if (data.sexo && !["M", "F"].includes(data.sexo))
    errores.push("El sexo debe ser M o F");

  if (data.telefono && !/^[\d\s()+-]{7,20}$/.test(data.telefono))
    errores.push("El teléfono tiene un formato inválido");

  if (data.tel_acompanante && !/^[\d\s()+-]{7,20}$/.test(data.tel_acompanante))
    errores.push("El teléfono del acompañante tiene un formato inválido");

  if (data.tel_responsable && !/^[\d\s()+-]{7,20}$/.test(data.tel_responsable))
    errores.push("El teléfono del responsable tiene un formato inválido");

  if (data.fecha_nac && !/^\d{4}-\d{2}-\d{2}$/.test(data.fecha_nac))
    errores.push("La fecha de nacimiento debe tener formato AAAA-MM-DD");

  if (data.fecha_nac && data.fecha_nac > new Date().toISOString().split("T")[0])
    errores.push("La fecha de nacimiento no puede ser futura");

  if (data.ultimo_control && /^\d{4}-\d{2}-\d{2}$/.test(data.ultimo_control) &&
      data.ultimo_control > new Date().toISOString().split("T")[0])
    errores.push("La fecha de último control no puede ser futura");

  if (data.hora && !/^([01]\d|2[0-3]):([0-5]\d)$/.test(data.hora))
    errores.push("La hora debe tener formato HH:MM");

  if (data.fecha_dia && !/^([0-2]\d|3[01])$/.test(String(data.fecha_dia).padStart(2, "0")))
    errores.push("El día de la fecha no es válido");

  if (data.fecha_mes && !/^(0\d|1[0-2])$/.test(String(data.fecha_mes).padStart(2, "0")))
    errores.push("El mes de la fecha no es válido");

  if (data.fecha_anio && !/^\d{4}$/.test(data.fecha_anio))
    errores.push("El año de la fecha no es válido");

  return errores;
};

// ── LISTAR (con JOIN a clientes) ──
exports.listar = async (req, res) => {
  try {
    const { id_cliente } = req.query;
    let sql = `
      SELECT
        hc.*,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        c.numero_documento            AS cliente_documento
      FROM historia_clinica hc
      INNER JOIN clientes c ON hc.id_cliente = c.id
    `;
    const params = [];
    if (id_cliente) {
      sql += ` WHERE hc.id_cliente = $1`;
      params.push(id_cliente);
    }
    sql += ` ORDER BY hc.id DESC`;
    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (error) {
    console.error("ERROR listar historia_clinica:", error.message);
    res.status(500).json({ message: "Error al listar historias clínicas" });
  }
};

// ── OBTENER UNA ──
exports.obtener = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT
        hc.*,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        c.numero_documento            AS cliente_documento
      FROM historia_clinica hc
      INNER JOIN clientes c ON hc.id_cliente = c.id
      WHERE hc.id = $1
    `, [id]);

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Historia clínica no encontrada" });

    res.json(result.rows[0]);
  } catch (error) {
    console.error("ERROR obtener historia_clinica:", error.message);
    res.status(500).json({ message: "Error al obtener historia clínica" });
  }
};

// ── REGISTRAR ──
exports.registrar = async (req, res) => {
  try {
    const data = req.body;

    const errores = validarHistoriaClinica(data);
    if (errores.length > 0)
      return res.status(400).json({ message: errores[0], errores });

    // Filtrar solo columnas reales de la tabla (excluir joins)
    const skipKeys = ["id", "cliente_nombre", "cliente_telefono", "cliente_documento"];
    const columns = Object.keys(data).filter(k => !skipKeys.includes(k));
    const values  = columns.map(k => data[k]);
    const placeholders = columns.map((_, i) => `$${i + 1}`);

    await pool.query(
      `INSERT INTO historia_clinica (${columns.join(", ")})
       VALUES (${placeholders.join(", ")})`,
      values
    );

    res.status(201).json({ message: "Historia clínica registrada correctamente" });
  } catch (error) {
    console.error("ERROR registrar historia_clinica:", error.message);
    res.status(500).json({ message: "Error al registrar historia clínica" });
  }
};

// ── EDITAR ──
exports.editar = async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const errores = validarHistoriaClinica(data);
    if (errores.length > 0)
      return res.status(400).json({ message: errores[0], errores });

    const existe = await pool.query("SELECT id FROM historia_clinica WHERE id = $1", [id]);
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Historia clínica no encontrada" });

    const skipKeys = ["id", "cliente_nombre", "cliente_telefono", "cliente_documento"];
    const columns = Object.keys(data).filter(k => !skipKeys.includes(k));
    const setClause = columns.map((k, i) => `${k} = $${i + 1}`).join(", ");

    await pool.query(
      `UPDATE historia_clinica SET ${setClause} WHERE id = $${columns.length + 1}`,
      [...columns.map(k => data[k]), id]
    );

    res.json({ message: "Historia clínica actualizada correctamente" });
  } catch (error) {
    console.error("ERROR editar historia_clinica:", error.message);
    res.status(500).json({ message: "Error al editar historia clínica" });
  }
};

// ── GENERAR PDF ──
exports.generarPdf = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT
        hc.*,
        c.nombre || ' ' || c.apellido AS cliente_nombre,
        c.telefono                    AS cliente_telefono,
        c.numero_documento            AS cliente_documento
      FROM historia_clinica hc
      INNER JOIN clientes c ON hc.id_cliente = c.id
      WHERE hc.id = $1
    `, [id]);

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Historia clínica no encontrada" });

    const hc = result.rows[0];
    const doc = new PDFDocument({ margin: 40, size: "LETTER" });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="historia_clinica_${id}.pdf"`);
    doc.pipe(res);

    // ── Logo ──
    const logoPath = path.join(__dirname, "..", "assets", "logopt.png");
    try { doc.image(logoPath, 40, 25, { width: 80 }); } catch (_) { /* ignore */ }

    // ── Título ──
    doc.fontSize(16).font("Helvetica-Bold").fillColor("#1e3a5f")
       .text("HISTORIA CLÍNICA DE REFRACCIÓN", 140, 28, { align: "center" });

    const pacienteNombre = hc.nombres_apellidos || hc.cliente_nombre || "";
    doc.fontSize(10).font("Helvetica").fillColor("#374151")
       .text(`Paciente: ${pacienteNombre}`, 140, 48, { align: "center" });

    // ── Fecha / Hora (lado derecho, como el frontend) ──
    doc.fontSize(8).font("Helvetica-Bold").fillColor("#6b7280")
       .text("DÍA", 400, 68, { width: 30, align: "center" })
       .text("MES", 435, 68, { width: 30, align: "center" })
       .text("AÑO", 470, 68, { width: 30, align: "center" })
       .text("HORA", 505, 68, { width: 40, align: "center" });
    doc.fontSize(9).font("Helvetica").fillColor("#111827")
       .text(hc.fecha_dia || "—", 400, 80, { width: 30, align: "center" })
       .text(hc.fecha_mes || "—", 435, 80, { width: 30, align: "center" })
       .text(hc.fecha_anio || "—", 470, 80, { width: 30, align: "center" })
       .text(hc.hora || "—", 505, 80, { width: 40, align: "center" });

    // ── Linea separadora gruesa ──
    doc.moveTo(40, 100).lineTo(570, 100).lineWidth(2).strokeColor("#1e3a5f").stroke();
    doc.lineWidth(1);

    let y = 115;

    // ── Datos del Paciente ──
    doc.fontSize(12).font("Helvetica-Bold").fillColor("#1a56db")
       .text("Datos del Paciente", 40, y);
    y += 20;

    const datosPac = [
      ["Edad:", hc.edad || "", "Sexo:", hc.sexo || "", "Estado Civil:", hc.estado_civil || ""],
      ["Ocupación:", hc.ocupacion || "", "Identificación:", hc.identificacion || "", "", ""],
      ["Dirección:", hc.direccion || "", "Comuna:", hc.comuna || "", "Barrio:", hc.barrio || ""],
      ["Teléfono:", hc.telefono || "", "Aseguradora:", hc.aseguradora || "", "Afiliación:", hc.tipo_afiliacion || ""],
      ["Acompañante:", hc.acompanante || "", "Tel Acomp.:", hc.tel_acompanante || "", "", ""],
      ["Responsable:", hc.responsable || "", "Tel Resp.:", hc.tel_responsable || "", "Parentesco:", hc.parentesco || ""],
      ["Motivo Consulta:", hc.motivo_consulta || "", "Último Control:", hc.ultimo_control || "", "", ""],
    ];

    datosPac.forEach((fila) => {
      doc.fontSize(8).font("Helvetica").fillColor("#374151");
      let x = 40;
      fila.forEach((val, i) => {
        if (val === "" && i > 0) return;
        if (i % 2 === 0) {
          doc.font("Helvetica-Bold").fillColor("#6b7280").text(val, x, y, { width: 65 });
          x += 68;
        } else {
          doc.font("Helvetica").fillColor("#111827").text(val, x, y, { width: 85 });
          x += 90;
        }
      });
      y += 14;
    });

    y += 5;
    doc.moveTo(40, y).lineTo(570, y).strokeColor("#d1d5db").stroke();
    y += 12;

    // ── Helper para tablas de refracción ──
    const drawRxTable = (title, rows, startY) => {
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text(title, 40, startY);
      let ty = startY + 18;

      const colWidths = [55, 40, 40, 40, 40, 55];
      const headers = ["", "Esf", "Cil", "Eje", "Add", "AV"];
      const cols = ["OD", "OI"];

      doc.fontSize(8).font("Helvetica-Bold").fillColor("#ffffff");
      let hx = 40;
      headers.forEach((h, i) => {
        doc.rect(hx, ty, colWidths[i], 16).fill("#1a56db");
        doc.fillColor("#ffffff").text(h, hx + 2, ty + 4, { width: colWidths[i] - 4, align: "center" });
        hx += colWidths[i];
      });
      ty += 16;

      cols.forEach((col, ci) => {
        const vals = rows[ci];
        let rx = 40;
        const bg = ci % 2 === 0 ? "#f9fafb" : "#ffffff";
        doc.rect(40, ty, 270, 18).fill(bg);
        doc.fontSize(8).font("Helvetica-Bold").fillColor("#374151")
           .text(col, 40, ty + 4, { width: colWidths[0] - 4, align: "center" });
        doc.font("Helvetica").fillColor("#111827");
        rx += colWidths[0];
        vals.forEach((v, vi) => {
          doc.text(v !== null && v !== undefined ? String(v) : "-", rx, ty + 4, { width: colWidths[vi + 1] - 4, align: "center" });
          rx += colWidths[vi + 1];
        });
        ty += 18;
      });

      doc.moveTo(40, ty).lineTo(310, ty).strokeColor("#d1d5db").stroke();
      return ty + 10;
    };

    const drawSimpleTable = (title, rows, startY, colLabels) => {
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text(title, 40, startY);
      let ty = startY + 18;
      const colW = 80;

      if (colLabels) {
        doc.fontSize(8).font("Helvetica-Bold").fillColor("#ffffff");
        let hx = 40;
        colLabels.forEach((h) => {
          doc.rect(hx, ty, colW, 16).fill("#1a56db");
          doc.fillColor("#ffffff").text(h, hx + 2, ty + 4, { width: colW - 4, align: "center" });
          hx += colW;
        });
        ty += 16;
      }

      rows.forEach((row, ci) => {
        const bg = ci % 2 === 0 ? "#f9fafb" : "#ffffff";
        doc.rect(40, ty, colW * row.length, 18).fill(bg);
        let rx = 40;
        row.forEach((cell) => {
          doc.fontSize(8).font("Helvetica").fillColor("#111827")
             .text(cell || "-", rx, ty + 4, { width: colW - 4, align: "center" });
          rx += colW;
        });
        ty += 18;
      });
      doc.moveTo(40, ty).lineTo(40 + colW * (rows[0]?.length || 1), ty).strokeColor("#d1d5db").stroke();
      return ty + 10;
    };

    // ── Último control ──
    if (hc.ultimo_control) {
      doc.fontSize(9).font("Helvetica-Bold").fillColor("#6b7280")
         .text(`Último control: ${hc.ultimo_control}`, 40, y);
      y += 16;
    }

    // ── Rx en Uso (con AV sin corrección integrada, como el formato real) ──
    if (hc.rx_od_esf || hc.rx_od_cil || hc.rx_od_eje || hc.rx_od_add || hc.rx_od_av ||
        hc.rx_oi_esf || hc.rx_oi_cil || hc.rx_oi_eje || hc.rx_oi_add || hc.rx_oi_av ||
        hc.tipo_lente_uso || hc.av_sc_od_vl || hc.av_sc_od_vp) {
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text(`Último control / Rx en Uso`, 40, y);
      y += 18;

      const colWidths = [35, 35, 35, 35, 35, 35, 25, 35, 35];
      const headers = ["", "Esf", "Cil", "Eje", "Add", "AV", "", "VL", "VP"];

      doc.fontSize(7).font("Helvetica-Bold").fillColor("#ffffff");
      let hx = 40;
      headers.forEach((h, i) => {
        doc.rect(hx, y, colWidths[i], 16).fill("#1a56db");
        doc.fillColor("#ffffff").text(h, hx + 1, y + 4, { width: colWidths[i] - 2, align: "center" });
        hx += colWidths[i];
      });

      doc.fillColor("#1a56db").fontSize(6).font("Helvetica-Bold")
         .text("AV SC", 285, y + 4, { width: 25, align: "center" });

      y += 16;

      // Fila OD
      const drawRow = (label, vals, avVl, avVp, bg) => {
        doc.rect(40, y, 310, 18).fill(bg);
        let rx = 40;
        doc.fontSize(7).font("Helvetica-Bold").fillColor("#374151")
           .text(label, rx + 2, y + 5, { width: colWidths[0] - 4, align: "center" });
        rx += colWidths[0];
        doc.font("Helvetica").fillColor("#111827");
        vals.forEach((v) => {
          doc.fontSize(7).text(v !== null && v !== undefined ? String(v) : "", rx + 1, y + 5, { width: colWidths[vals.indexOf(v) + 1] - 2, align: "center" });
          rx += colWidths[vals.indexOf(v) + 1];
        });
        rx += colWidths[6]; // col AV SC label
        doc.fontSize(7).text(avVl ?? "", rx + 1, y + 5, { width: colWidths[7] - 2, align: "center" });
        rx += colWidths[7];
        doc.fontSize(7).text(avVp ?? "", rx + 1, y + 5, { width: colWidths[8] - 2, align: "center" });
        y += 18;
      };

      drawRow("OD", [hc.rx_od_esf, hc.rx_od_cil, hc.rx_od_eje, hc.rx_od_add, hc.rx_od_av], hc.av_sc_od_vl, hc.av_sc_od_vp, "#f9fafb");
      drawRow("OI", [hc.rx_oi_esf, hc.rx_oi_cil, hc.rx_oi_eje, hc.rx_oi_add, hc.rx_oi_av], hc.av_sc_oi_vl, hc.av_sc_oi_vp, "#ffffff");

      // Fila AO + Tipo lente
      doc.rect(40, y, 310, 18).fill("#f9fafb");
      doc.fontSize(7).font("Helvetica-Bold").fillColor("#374151")
         .text("AO", 42, y + 5, { width: 30, align: "center" });
      doc.fontSize(7).font("Helvetica").fillColor("#6b7280")
         .text(`TIPO LENTE: ${hc.tipo_lente_uso || ""}`, 75, y + 5, { width: 170 });
      doc.fontSize(7).font("Helvetica").fillColor("#111827")
         .text(hc.av_sc_ao_vl ?? "", 285, y + 5, { width: 30, align: "center" })
         .text(hc.av_sc_ao_vp ?? "", 320, y + 5, { width: 30, align: "center" });
      y += 18;

      y += 2;
      doc.moveTo(40, y).lineTo(570, y).strokeColor("#d1d5db").stroke();
      y += 10;
    }

    // ── Examen Externo / Oftalmoscopia ──
    if (hc.examen_externo || hc.ct_6mt || hc.cm_33 || hc.ppc || hc.oftalmo_od || hc.oftalmo_oi) {
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text("Examen Externo", 40, y);
      y += 18;

      const eeRows = [
        ["Examen Externo:", hc.examen_externo || "-"],
        ["CT (6mt):", hc.ct_6mt || "-", "CM (33):", hc.cm_33 || "-", "PPC:", hc.ppc || "-"],
        ["Oftalmoscopia OD:", hc.oftalmo_od || "-", "Oftalmoscopia OI:", hc.oftalmo_oi || "-"],
      ];
      eeRows.forEach((row) => {
        doc.fontSize(8).font("Helvetica-Bold").fillColor("#6b7280");
        let ex = 40;
        for (let i = 0; i < row.length; i += 2) {
          doc.text(row[i], ex, y, { width: 90 });
          ex += 92;
          doc.font("Helvetica").fillColor("#111827").text(row[i + 1] || "-", ex, y, { width: 120 });
          ex += 122;
          doc.font("Helvetica-Bold").fillColor("#6b7280");
        }
        y += 14;
      });
      y += 2;
      doc.moveTo(40, y).lineTo(570, y).strokeColor("#d1d5db").stroke();
      y += 10;
    }

    // ── Refracción Objetiva ──
    if (hc.ref_od_esf || hc.ref_od_cil || hc.ref_od_eje || hc.ref_od_add ||
        hc.ref_oi_esf || hc.ref_oi_cil || hc.ref_oi_eje || hc.ref_oi_add) {
      y = drawRxTable("Refracción Objetiva", [
        [hc.ref_od_esf, hc.ref_od_cil, hc.ref_od_eje, hc.ref_od_add, ""],
        [hc.ref_oi_esf, hc.ref_oi_cil, hc.ref_oi_eje, hc.ref_oi_add, ""],
      ], y);
    }

    // ── Refracción Subjetiva ──
    if (hc.sub_od_esf || hc.sub_od_cil || hc.sub_od_eje || hc.sub_od_add || hc.sub_od_avl ||
        hc.sub_oi_esf || hc.sub_oi_cil || hc.sub_oi_eje || hc.sub_oi_add || hc.sub_oi_avl) {
      y = drawRxTable("Refracción Subjetiva", [
        [hc.sub_od_esf, hc.sub_od_cil, hc.sub_od_eje, hc.sub_od_add, hc.sub_od_avl],
        [hc.sub_oi_esf, hc.sub_oi_cil, hc.sub_oi_eje, hc.sub_oi_add, hc.sub_oi_avl],
      ], y);
    }

    // ── Cicloplejia ──
    if (hc.ciclo_od_esf || hc.ciclo_od_cil || hc.ciclo_od_eje || hc.ciclo_od_add ||
        hc.ciclo_oi_esf || hc.ciclo_oi_cil || hc.ciclo_oi_eje || hc.ciclo_oi_add) {
      y = drawRxTable("Cicloplejia", [
        [hc.ciclo_od_esf, hc.ciclo_od_cil, hc.ciclo_od_eje, hc.ciclo_od_add, ""],
        [hc.ciclo_oi_esf, hc.ciclo_oi_cil, hc.ciclo_oi_eje, hc.ciclo_oi_add, ""],
      ], y);
    }

    // ── Rx Final ──
    if (hc.rx_final_od_esf || hc.rx_final_od_cil || hc.rx_final_od_eje || hc.rx_final_od_add || hc.rx_final_od_avl ||
        hc.rx_final_oi_esf || hc.rx_final_oi_cil || hc.rx_final_oi_eje || hc.rx_final_oi_add || hc.rx_final_oi_avl) {
      y = drawRxTable("Rx Final", [
        [hc.rx_final_od_esf, hc.rx_final_od_cil, hc.rx_final_od_eje, hc.rx_final_od_add, hc.rx_final_od_avl],
        [hc.rx_final_oi_esf, hc.rx_final_oi_cil, hc.rx_final_oi_eje, hc.rx_final_oi_add, hc.rx_final_oi_avl],
      ], y);
    }

    // ── Datos del Lente ──
    if (hc.npd || hc.npi || hc.material || hc.tipo_lente_final) {
      if (y > 650) { doc.addPage(); y = 40; }
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text("Datos del Lente a Prescribir", 40, y);
      y += 18;

      const lenteRows = [
        ["NPD:", hc.npd || "-", "NPI:", hc.npi || "-"],
        ["Material:", hc.material || "-", "Tipo Lente:", hc.tipo_lente_final || "-"],
      ];
      lenteRows.forEach((row) => {
        doc.fontSize(9).font("Helvetica-Bold").fillColor("#6b7280");
        let lx = 40;
        for (let i = 0; i < row.length; i += 2) {
          doc.text(row[i], lx, y, { width: 75 });
          lx += 77;
          doc.font("Helvetica").fillColor("#111827").text(row[i + 1] || "-", lx, y, { width: 100 });
          lx += 102;
          doc.font("Helvetica-Bold").fillColor("#6b7280");
        }
        y += 16;
      });
      y += 2;
      doc.moveTo(40, y).lineTo(570, y).strokeColor("#d1d5db").stroke();
      y += 10;
    }

    // ── Diagnóstico y Conducta ──
    if (hc.diagnostico1 || hc.diagnostico2 || hc.conducta) {
      if (y > 650) { doc.addPage(); y = 40; }
      doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a56db")
         .text("Diagnóstico y Conducta", 40, y);
      y += 18;

      const dxRows = [
        ["Diagnóstico 1:", hc.diagnostico1 || "-"],
        ["Diagnóstico 2:", hc.diagnostico2 || "-"],
        ["Conducta:", hc.conducta || "-"],
      ];
      dxRows.forEach((row) => {
        doc.fontSize(9).font("Helvetica-Bold").fillColor("#6b7280")
           .text(row[0], 40, y, { width: 85 });
        doc.font("Helvetica").fillColor("#111827")
           .text(row[1], 130, y, { width: 400 });
        y += 16;
      });
      y += 5;
      doc.moveTo(40, y).lineTo(570, y).strokeColor("#d1d5db").stroke();
      y += 15;
    }

    // ── Firma ──
    if (y > 700) { doc.addPage(); y = 40; }
    doc.fontSize(9).font("Helvetica").fillColor("#6b7280")
       .text("_________________________________", 40, y, { align: "center" })
       .text("Firma del Profesional  /  Sello", 40, y + 10, { align: "center" });

    doc.fontSize(7).fillColor("#9ca3af")
       .text(`Generado desde Óptica Cliente — ID Historia: ${hc.id}`, 40, 770, { align: "center" });

    doc.end();
  } catch (error) {
    console.error("ERROR generarPDF:", error.message);
    res.status(500).json({ message: "Error al generar PDF" });
  }
};

// ── CAMBIAR ESTADO ──
exports.cambiarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE historia_clinica
       SET estado = CASE WHEN COALESCE(estado, 'Activo') = 'Activo' THEN 'Inactivo' ELSE 'Activo' END
       WHERE id = $1`,
      [id]
    );
    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error("ERROR cambiarEstado historia_clinica:", error.message);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};
