const bcrypt = require('bcryptjs');
const { connectDB, sql } = require('./src/config/db');
require('dotenv').config();

const USUARIO = {
  nombre:   "Administrador",
  correo:   "admin@opticlient.com",
  password: "admin123",
  rol:      "administrador",
};

const crearAdmin = async () => {
  try {
    console.log("🔐 Generando hash de contraseña...");
    const hash = await bcrypt.hash(USUARIO.password, 10);

    console.log("🔌 Conectando a la base de datos...");
    const pool = await connectDB();

    // Verificar si ya existe
    const existe = await pool.request()
      .input("correo", sql.VarChar, USUARIO.correo)
      .query("SELECT id FROM usuarios WHERE correo = @correo");

    if (existe.recordset.length > 0) {
      console.log("⚠️  Ya existe un usuario con ese correo.");
      console.log("✅ Credenciales para ingresar:");
      console.log(`   Correo:      ${USUARIO.correo}`);
      console.log(`   Contraseña:  ${USUARIO.password}`);
      process.exit(0);
    }

    // Insertar usuario
    await pool.request()
      .input("nombre",   sql.VarChar,  USUARIO.nombre)
      .input("correo",   sql.VarChar,  USUARIO.correo)
      .input("password", sql.VarChar,  hash)
      .input("rol",      sql.VarChar,  USUARIO.rol)
      .query(`
        INSERT INTO usuarios (nombre, correo, password, rol, estado)
        VALUES (@nombre, @correo, @password, @rol, 1)
      `);

    console.log("\n✅ Usuario administrador creado correctamente.");
    console.log("─────────────────────────────────────");
    console.log(`   Correo:      ${USUARIO.correo}`);
    console.log(`   Contraseña:  ${USUARIO.password}`);
    console.log(`   Rol:         ${USUARIO.rol}`);
    console.log("─────────────────────────────────────");
    console.log("💡 Puedes cambiar la contraseña desde el sistema.");
    process.exit(0);

  } catch (error) {
    console.error("❌ Error al crear el usuario:", error.message);
    process.exit(1);
  }
};

crearAdmin();