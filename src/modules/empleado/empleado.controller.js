const pool = require("../../config/db");

// LISTAR
exports.listarEmpleados = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM empleados ORDER BY id DESC");
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al listar empleados" });
  }
};

// OBTENER UNO
exports.obtenerEmpleado = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      "SELECT * FROM empleados WHERE id = $1",
      [id]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ message: "Empleado no encontrado" });

    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener empleado" });
  }
};

// REGISTRAR
exports.registrarEmpleado = async (req, res) => {
  try {
    const { nombre, apellido, cargo, telefono, email, fecha_contratacion, salario } = req.body;

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 50)
      return res.status(400).json({ message: "El nombre no puede exceder 50 caracteres" });
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombreTrim))
      return res.status(400).json({ message: "El nombre solo puede contener letras" });

    if (!apellido || !String(apellido).trim())
      return res.status(400).json({ message: "El apellido es obligatorio" });

    const apellidoTrim = String(apellido).trim();
    if (apellidoTrim.length > 50)
      return res.status(400).json({ message: "El apellido no puede exceder 50 caracteres" });
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(apellidoTrim))
      return res.status(400).json({ message: "El apellido solo puede contener letras" });

    if (!cargo || !String(cargo).trim())
      return res.status(400).json({ message: "El cargo es obligatorio" });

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

    if (salario !== undefined && salario !== null && salario !== "") {
      if (typeof salario !== "number" || salario < 0)
        return res.status(400).json({ message: "El salario debe ser un número mayor o igual a 0" });
    }

    if (email && email.trim()) {
      const dup = await pool.query(
        "SELECT id FROM empleados WHERE LOWER(email) = LOWER($1)",
        [email.trim()]
      );
      if (dup.rows.length > 0)
        return res.status(409).json({ message: "Ya existe un empleado con ese correo electrónico" });
    }

    await pool.query(
      `INSERT INTO empleados (nombre, apellido, cargo, telefono, email, fecha_contratacion, salario)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [nombreTrim, apellidoTrim, cargo, telefono || "", email || "", fecha_contratacion || null, salario || null]
    );

    res.json({ message: "Empleado registrado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al registrar empleado" });
  }
};

// EDITAR
exports.editarEmpleado = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, apellido, cargo, telefono, email, fecha_contratacion, salario } = req.body;

    const existe = await pool.query("SELECT id FROM empleados WHERE id = $1", [id]);
    if (existe.rows.length === 0)
      return res.status(404).json({ message: "Empleado no encontrado" });

    if (!nombre || !String(nombre).trim())
      return res.status(400).json({ message: "El nombre es obligatorio" });

    const nombreTrim = String(nombre).trim();
    if (nombreTrim.length > 50)
      return res.status(400).json({ message: "El nombre no puede exceder 50 caracteres" });
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombreTrim))
      return res.status(400).json({ message: "El nombre solo puede contener letras" });

    if (!apellido || !String(apellido).trim())
      return res.status(400).json({ message: "El apellido es obligatorio" });

    const apellidoTrim = String(apellido).trim();
    if (apellidoTrim.length > 50)
      return res.status(400).json({ message: "El apellido no puede exceder 50 caracteres" });
    if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(apellidoTrim))
      return res.status(400).json({ message: "El apellido solo puede contener letras" });

    if (!cargo || !String(cargo).trim())
      return res.status(400).json({ message: "El cargo es obligatorio" });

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

    if (salario !== undefined && salario !== null && salario !== "") {
      if (typeof salario !== "number" || salario < 0)
        return res.status(400).json({ message: "El salario debe ser un número mayor o igual a 0" });
    }

    if (email && email.trim()) {
      const dup = await pool.query(
        "SELECT id FROM empleados WHERE LOWER(email) = LOWER($1) AND id != $2",
        [email.trim(), id]
      );
      if (dup.rows.length > 0)
        return res.status(409).json({ message: "Ya existe otro empleado con ese correo electrónico" });
    }

    await pool.query(
      `UPDATE empleados
       SET nombre             = $1,
           apellido           = $2,
           cargo              = $3,
           telefono           = $4,
           email              = $5,
           fecha_contratacion = $6,
           salario            = $7
       WHERE id = $8`,
      [nombreTrim, apellidoTrim, cargo, telefono || "", email || "", fecha_contratacion || null, salario || null, id]
    );

    res.json({ message: "Empleado actualizado correctamente" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al editar empleado" });
  }
};

// CAMBIAR ESTADO (toggle Activo / Inactivo)
exports.cambiarEstadoEmpleado = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(
      `UPDATE empleados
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
