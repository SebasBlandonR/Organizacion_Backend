const router = require('express').Router();
const ventaController = require('./venta.controller');

router.post('/', ventaController.registrarVenta);
router.get('/', ventaController.listarVentas);
router.get('/:id', ventaController.obtenerVenta);
router.patch('/anular/:id', ventaController.anularVenta);

module.exports = router;
