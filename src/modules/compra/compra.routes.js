const router = require('express').Router();
const compraController = require('./compra.controller');

router.post('/', compraController.registrarCompra);
router.get('/', compraController.listarCompras);
router.patch('/estado/:id', compraController.cambiarEstado);

module.exports = router;
