module.exports = function loggerMiddleware(req, res, next) {
  const startedAt = Date.now();
  res.on('finish', () => {
    console.log(`[http] ${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
};
