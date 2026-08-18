const router = require('express').Router();
const historialController = require('./historial.controller');

router.post('/', historialController.registrarHistorial);
router.get('/', historialController.listarHistoriales);
router.get('/:id', historialController.obtenerHistorial);
router.put('/:id', historialController.editarHistorial);
router.patch('/estado/:id', historialController.cambiarEstado);

module.exports = router;
