const router = require('express').Router();
const facturacionController = require('./facturacion.controller');

router.get('/', facturacionController.listarFacturas);
router.get('/:id', facturacionController.obtenerFactura);
router.put('/:id', facturacionController.editarFactura);
router.patch('/estado/:id', facturacionController.cambiarEstadoFactura);
router.get('/:id/pdf', facturacionController.generarPdfFactura);

module.exports = router;
