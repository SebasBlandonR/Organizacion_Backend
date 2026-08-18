const router = require('express').Router();
const empleadoController = require('./empleado.controller');

router.post('/', empleadoController.registrarEmpleado);
router.get('/', empleadoController.listarEmpleados);
router.get('/:id', empleadoController.obtenerEmpleado);
router.put('/:id', empleadoController.editarEmpleado);
router.patch('/estado/:id', empleadoController.cambiarEstadoEmpleado);

module.exports = router;
