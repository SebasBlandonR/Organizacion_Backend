const pool = require("../../config/db");

exports.obtenerEstadisticas = async (req, res) => {
  try {
    const { fechaInicio, fechaFin } = req.query;

    // ── 1. Ventas Día, Mes, Año ──
    const resCards = await pool.query(`
      SELECT
        CAST(COALESCE(SUM(CASE WHEN fecha::DATE = CURRENT_DATE THEN total ELSE 0 END), 0) AS FLOAT) AS "ventaDia",
        CAST(COALESCE(SUM(CASE WHEN EXTRACT(MONTH FROM fecha) = EXTRACT(MONTH FROM NOW())
                               AND EXTRACT(YEAR  FROM fecha) = EXTRACT(YEAR  FROM NOW())
                          THEN total ELSE 0 END), 0) AS FLOAT) AS "ventaMes",
        CAST(COALESCE(SUM(CASE WHEN EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM NOW())
                          THEN total ELSE 0 END), 0) AS FLOAT) AS "ventaAnio"
      FROM ventas
      WHERE estado = 'Activa'
    `);

    // ── 1b. Ingresos por Servicios (citas completadas) ──
    const resServCards = await pool.query(`
      SELECT
        CAST(COALESCE(SUM(CASE WHEN c.fecha::DATE = CURRENT_DATE THEN s.precio ELSE 0 END), 0) AS FLOAT) AS "servicioDia",
        CAST(COALESCE(SUM(CASE WHEN EXTRACT(MONTH FROM c.fecha) = EXTRACT(MONTH FROM NOW())
                                AND EXTRACT(YEAR  FROM c.fecha) = EXTRACT(YEAR  FROM NOW())
                           THEN s.precio ELSE 0 END), 0) AS FLOAT) AS "servicioMes",
        CAST(COALESCE(SUM(CASE WHEN EXTRACT(YEAR FROM c.fecha) = EXTRACT(YEAR FROM NOW())
                           THEN s.precio ELSE 0 END), 0) AS FLOAT) AS "servicioAnio"
      FROM citas c
      INNER JOIN servicios s ON c.id_servicio = s.id
      WHERE c.estado = 'completada'
    `);

    // ── 1c. Total en rango (solo si hay fechas) ──
    let ventaRango = null;
    if (fechaInicio || fechaFin) {
      const resRango = await pool.query(`
        SELECT CAST(COALESCE(SUM(total), 0) AS FLOAT) AS "ventaRango"
        FROM ventas
        WHERE estado = 'Activa'
          AND ($1::date IS NULL OR fecha::date >= $1::date)
          AND ($2::date IS NULL OR fecha::date <= $2::date)
      `, [fechaInicio || null, fechaFin || null]);
      ventaRango = resRango.rows[0]?.ventaRango ?? 0;
    }

    // ── 2. Ventas por Producto (con filtro opcional) ──
    const resProductos = await pool.query(`
      SELECT
        COALESCE(pr.nombre, 'Sin nombre')  AS producto,
        CAST(SUM(vd.subtotal) AS FLOAT)    AS "totalVenta"
      FROM venta_detalles vd
      INNER JOIN productos pr ON vd.id_producto = pr.id
      INNER JOIN ventas v     ON vd.id_venta    = v.id
      WHERE v.estado = 'Activa'
        AND ($1::date IS NULL OR v.fecha::date >= $1::date)
        AND ($2::date IS NULL OR v.fecha::date <= $2::date)
      GROUP BY pr.nombre
      ORDER BY "totalVenta" DESC
      LIMIT 6
    `, [fechaInicio || null, fechaFin || null]);

    // ── 3. Top Categorías — desde PEDIDOS (excluye Anulado, con filtro opcional) ──
    const resCategorias = await pool.query(`
      SELECT
        COALESCE(c.nombre, 'Sin categoría') AS categoria,
        CAST(SUM(pd.subtotal) AS FLOAT)     AS "totalVenta",
        SUM(pd.cantidad)                    AS "totalUnidades"
      FROM pedido_detalles pd
      INNER JOIN productos  pr ON pd.id_producto  = pr.id
      LEFT  JOIN categorias c  ON pr.id_categoria = c.id
      INNER JOIN pedidos    p  ON pd.id_pedido    = p.id
      WHERE p.estado != 'Anulado'
        AND ($1::date IS NULL OR p.fecha::date >= $1::date)
        AND ($2::date IS NULL OR p.fecha::date <= $2::date)
      GROUP BY c.id, c.nombre
      ORDER BY "totalVenta" DESC
      LIMIT 7
    `, [fechaInicio || null, fechaFin || null]);

    // ── 4. Top Servicios (con filtro opcional) ──
    const resServicios = await pool.query(`
      SELECT
        COALESCE(s.nombre, 'Servicio')   AS servicio,
        COUNT(c.id)                      AS "totalCitas",
        CAST(SUM(s.precio) AS FLOAT)     AS "totalIngreso"
      FROM citas c
      INNER JOIN servicios s ON c.id_servicio = s.id
      WHERE c.estado = 'completada'
        AND ($1::date IS NULL OR c.fecha::date >= $1::date)
        AND ($2::date IS NULL OR c.fecha::date <= $2::date)
      GROUP BY s.nombre
      ORDER BY "totalCitas" DESC
      LIMIT 5
    `, [fechaInicio || null, fechaFin || null]);

    // ── 5. Conteos ──
    const resConteos = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM clientes  WHERE estado = 'Activo')    AS "totalClientes",
        (SELECT COUNT(*) FROM productos WHERE estado = 'Activo')    AS "totalProductos",
        (SELECT COUNT(*) FROM citas     WHERE estado = 'activa')    AS "citasPendientes",
        (SELECT COUNT(*) FROM pedidos   WHERE estado = 'Pendiente') AS "pedidosPendientes"
    `);

    res.json({
      cards:        { ...resCards.rows[0], ...resServCards.rows[0], ventaRango },
      porProducto:  resProductos.rows   || [],
      porCategoria: resCategorias.rows  || [],
      porServicio:  resServicios.rows   || [],
      conteos:      resConteos.rows[0]  || {},
    });

  } catch (error) {
    console.log("---------- ERROR SQL DASHBOARD ----------");
    console.error(error.message);
    res.status(500).json({ message: "Error interno", detail: error.message });
  }
};
