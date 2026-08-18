const jwt = require("jsonwebtoken");
const env = require("../../config/env");

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token      = authHeader && authHeader.split(" ")[1]; // Bearer <token>

  if (!token)
    return res.status(401).json({
      success: false,
      message: "Se requiere autenticación para acceder a este recurso.",
      status: 401
    });

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    req.usuario   = decoded;
    next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Token inválido o expirado.",
      status: 403
    });
  }
};

module.exports = authMiddleware;