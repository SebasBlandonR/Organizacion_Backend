const pool = require("../../config/db");

// ── LISTAR ──
exports.listarProveedores = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM proveedores ORDER BY id DESC");
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar proveedores" });
  }
};

// ── REGISTRAR ──
exports.registrarProveedor = async (req, res) => {
  try {
    const { nombre, contacto, telefono, email } = req.body;

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    if (!contacto || !String(contacto).trim())
      return res.status(400).json({ message: "La persona de contacto es obligatoria" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 100)
      return res.status(400).json({ message: "El nombre no puede exceder 100 caracteres" });

    if (telefono !== undefined && telefono !== null && telefono !== "") {
      if (String(telefono).length > 10)
        return res.status(400).json({ message: "El teléfono no puede exceder 10 caracteres" });
      if (!/^\d+$/.test(String(telefono)))
        return res.status(400).json({ message: "El teléfono solo puede contener dígitos" });
    }

    if (email !== undefined && email !== null && email !== "") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email)))
        return res.status(400).json({ message: "El correo electrónico no es válido" });
    }

    const dup = await pool.query(
      "SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER($1)",
      [nombreTrim]
    );
    if (dup.rows.length > 0)
      return res.status(409).json({ message: "Ya existe un proveedor con ese nombre" });

    await pool.query(
      `INSERT INTO proveedores (nombre, contacto, telefono, email)
       VALUES ($1, $2, $3, $4)`,
      [nombreTrim, contacto || "", telefono || "", email || ""]
    );

    res.json({ message: "Proveedor registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar proveedor" });
  }
};

// ── EDITAR ──
exports.editarProveedor = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, contacto, telefono, email } = req.body;

    const existe = await pool.query("SELECT id FROM proveedores WHERE id = $1", [id]);
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Proveedor no encontrado" });

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 100)
      return res.status(400).json({ message: "El nombre no puede exceder 100 caracteres" });

    if (telefono !== undefined && telefono !== null && telefono !== "") {
      if (String(telefono).length > 10)
        return res.status(400).json({ message: "El teléfono no puede exceder 10 caracteres" });
      if (!/^\d+$/.test(String(telefono)))
        return res.status(400).json({ message: "El teléfono solo puede contener dígitos" });
    }

    if (email !== undefined && email !== null && email !== "") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email)))
        return res.status(400).json({ message: "El correo electrónico no es válido" });
    }

    const dup = await pool.query(
      "SELECT id FROM proveedores WHERE LOWER(nombre) = LOWER($1) AND id != $2",
      [nombreTrim, id]
    );
    if (dup.rows.length > 0)
      return res.status(409).json({ message: "Ya existe otro proveedor con ese nombre" });

    await pool.query(
      `UPDATE proveedores
       SET nombre = $1, contacto = $2, telefono = $3, email = $4
       WHERE id = $5`,
      [nombreTrim, contacto || "", telefono || "", email || "", id]
    );

    res.json({ message: "Proveedor actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar proveedor" });
  }
};

// ── CAMBIAR ESTADO ──
exports.cambiarEstadoProveedor = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE proveedores
       SET estado = CASE WHEN estado = 'Activo' THEN 'Inactivo' ELSE 'Activo' END
       WHERE id = $1`,
      [id]
    );
    res.json({ message: "Estado actualizado" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al cambiar estado" });
  }
};
