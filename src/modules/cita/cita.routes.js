const router = require('express').Router();
const citaController = require('./cita.controller');

router.post('/', citaController.registrarCita);
router.get('/', citaController.listarCitas);
router.patch('/estado/:id', citaController.cambiarEstado);
router.put('/:id', citaController.editarCita);

module.exports = router;
