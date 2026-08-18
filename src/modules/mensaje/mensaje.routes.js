const router = require('express').Router();
const mensajeController = require('./mensaje.controller');

router.get('/resumen', mensajeController.resumenDashboard);
router.get('/no-leidos', mensajeController.contarNoLeidos);
router.get('/cliente/:id_cliente/no-leidos', mensajeController.contarNoLeidosCliente);
router.get('/cliente/:id_cliente', mensajeController.listarTicketsCliente);
router.get('/:id', mensajeController.obtenerTicket);
router.post('/', mensajeController.crearTicket);
router.post('/:id/mensaje', mensajeController.enviarMensaje);
router.patch('/:id/estado', mensajeController.cambiarEstado);
router.patch('/:id/marcar-leidos', mensajeController.marcarLeidos);
router.delete('/:id', mensajeController.eliminarTicket);

module.exports = router;
