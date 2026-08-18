const router = require('express').Router();
const pedidoController = require('./pedido.controller');

router.post('/', pedidoController.registrarPedido);
router.get('/', pedidoController.listarPedidos);
router.get('/historial', pedidoController.obtenerHistorial);
router.get('/actividad-reciente', pedidoController.obtenerActividadReciente);
router.get('/:id', pedidoController.obtenerPedido);
router.put('/:id', pedidoController.editarPedido);
router.patch('/estado/:id', pedidoController.cambiarEstado);

module.exports = router;
