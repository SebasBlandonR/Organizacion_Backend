module.exports = (error, req, res, next) => {
  console.error(`[error] ${req.method} ${req.originalUrl}:`, error.stack || error.message);
  if (res.headersSent) return next(error);

  const status = error.statusCode || 500;
  return res.status(status).json({
    success: false,
    message: status === 500 ? 'Error interno del servidor' : error.message,
    status,
  });
};