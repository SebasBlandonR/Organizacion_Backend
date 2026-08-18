// Controlador simple de salud para endpoints de comprobación
exports.ping = (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
};
