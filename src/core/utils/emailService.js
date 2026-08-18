const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function enviarCorreo({ to, subject, html }) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.warn("⚠️ EMAIL_USER/EMAIL_PASS no configurados — no se envió correo");
    return;
  }
  try {
    await transporter.sendMail({ from: `"OptiClient" <${process.env.EMAIL_USER}>`, to, subject, html });
    console.log(`📧 Correo enviado a ${to}: ${subject}`);
  } catch (err) {
    console.error("Error al enviar correo:", err.message);
  }
}

module.exports = { enviarCorreo };
