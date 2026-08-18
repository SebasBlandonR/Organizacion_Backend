const router = require('express').Router();
const rolesController = require('./roles.controller');

router.post('/', rolesController.registrar);
router.get('/', rolesController.listar);
router.get('/:id', rolesController.detalle);
router.put('/:id', rolesController.editar);
router.patch('/estado/:id', rolesController.cambiarEstado);
router.get('/modulos', rolesController.modulos);

module.exports = router;
