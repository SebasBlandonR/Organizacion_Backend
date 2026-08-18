const router = require('express').Router();
const servicioController = require('./servicio.controller');

router.post('/', servicioController.registrarServicio);
router.get('/', servicioController.listarServicios);
router.put('/:id', servicioController.editarServicio);
router.patch('/estado/:id', servicioController.cambiarEstadoServicio);

module.exports = router;
