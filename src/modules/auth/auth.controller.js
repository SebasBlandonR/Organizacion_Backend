const pool    = require("../../config/db");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const env = require("../../config/env");

const JWT_SECRET  = env.jwtSecret;
const JWT_EXPIRES = env.jwtExpires;

/* ── Transporter de correo ── */
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/* ────────────────────────────────────────────
   LOGIN
───────────────────────────────────────────── */
exports.login = async (req, res) => {
  try {
    const { correo, password } = req.body;

    if (!correo || !password)
      return res.status(400).json({ message: "Correo y contraseña son obligatorios" });

    const result = await pool.query(
      "SELECT * FROM usuarios WHERE correo = $1",
      [correo]
    );

    if (result.rows.length === 0)
      return res.status(401).json({ message: "Correo o contraseña incorrectos" });

    const usuario = result.rows[0];

    if (usuario.estado === false)
      return res.status(403).json({ message: "Tu cuenta está desactivada. Contacta al administrador." });

    const passwordOk = await bcrypt.compare(password, usuario.password);
    if (!passwordOk)
      return res.status(401).json({ message: "Correo o contraseña incorrectos" });

    const token = jwt.sign(
      { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );

    let permisos = [];
    if (usuario.rol_id) {
      const permisosResult = await pool.query(
        "SELECT modulo FROM rol_permisos WHERE rol_id = $1",
        [usuario.rol_id]
      );
      permisos = permisosResult.rows.map(p => p.modulo);
    }

    res.json({
      message: "Inicio de sesión exitoso",
      token,
      usuario: {
        id:     usuario.id,
        nombre: usuario.nombre,
        correo: usuario.correo,
        rol:    usuario.rol,
        rol_id: usuario.rol_id,
      },
      permisos,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
};

/* ────────────────────────────────────────────
   RECUPERAR CONTRASEÑA — Enviar código
───────────────────────────────────────────── */
exports.solicitarRecuperacion = async (req, res) => {
  try {
    const { correo } = req.body;

    if (!correo)
      return res.status(400).json({ message: "El correo es obligatorio" });

    const result = await pool.query(
      "SELECT * FROM usuarios WHERE correo = $1",
      [correo]
    );

    // ── Correo no registrado: responder con 404 y mensaje claro ──
    if (result.rows.length === 0)
      return res.status(404).json({ message: "Este correo no está registrado en el sistema." });

    const usuario = result.rows[0];

    const codigo = Math.floor(100000 + Math.random() * 900000).toString();
    const expira = new Date(Date.now() + 15 * 60 * 1000);

    await pool.query(
      `UPDATE usuarios
       SET reset_codigo = $1, reset_expira = $2
       WHERE correo = $3`,
      [codigo, expira, correo]
    );

    await transporter.sendMail({
      from:    `"Sistema OptiClient" <${process.env.EMAIL_USER}>`,
      to:      correo,
      subject: "Recuperación de contraseña — OptiClient",
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:auto;background:#0f172a;padding:32px;border-radius:12px;">
          <h2 style="color:#e2e8f0;margin-bottom:8px;">Sistema OptiClient</h2>
          <p style="color:#94a3b8;">Hola <strong style="color:#e2e8f0;">${usuario.nombre}</strong>,</p>
          <p style="color:#94a3b8;">Tu código de recuperación es:</p>
          <div style="background:#1e293b;border-radius:8px;padding:20px;text-align:center;margin:20px 0;">
            <span style="font-size:36px;font-weight:bold;letter-spacing:10px;color:#2563eb;">${codigo}</span>
          </div>
          <p style="color:#94a3b8;font-size:13px;">Este código expira en <strong style="color:#fbbf24;">15 minutos</strong>.</p>
          <p style="color:#475569;font-size:12px;">Si no solicitaste esto, ignora este correo.</p>
        </div>
      `,
    });

    res.json({ message: "Código enviado. Revisa tu correo." });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al enviar el correo" });
  }
};

/* ────────────────────────────────────────────
   RECUPERAR CONTRASEÑA — Verificar código y cambiar
───────────────────────────────────────────── */
exports.resetPassword = async (req, res) => {
  try {
    const { correo, codigo, nuevaPassword } = req.body;

    if (!correo || !codigo || !nuevaPassword)
      return res.status(400).json({ message: "Todos los campos son obligatorios" });

    if (nuevaPassword.length < 6)
      return res.status(400).json({ message: "La contraseña debe tener al menos 6 caracteres" });

    const result = await pool.query(
      "SELECT * FROM usuarios WHERE correo = $1",
      [correo]
    );

    if (result.rows.length === 0)
      return res.status(400).json({ message: "Código inválido o expirado" });

    const usuario = result.rows[0];

    if (usuario.reset_codigo !== codigo)
      return res.status(400).json({ message: "Código incorrecto" });

    if (!usuario.reset_expira || new Date() > new Date(usuario.reset_expira))
      return res.status(400).json({ message: "El código ha expirado. Solicita uno nuevo." });

    const hash = await bcrypt.hash(nuevaPassword, 10);

    await pool.query(
      `UPDATE usuarios
       SET password = $1, reset_codigo = NULL, reset_expira = NULL
       WHERE correo = $2`,
      [hash, correo]
    );

    res.json({ message: "Contraseña actualizada correctamente" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al resetear la contraseña" });
  }
};
