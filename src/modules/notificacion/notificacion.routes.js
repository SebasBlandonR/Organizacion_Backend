const router = require('express').Router();
const notificacionController = require('./notificacion.controller');

router.get('/:id_usuario', notificacionController.listar);
router.get('/:id_usuario/no-leidas', notificacionController.noLeidas);
router.patch('/marcar-leida/:id', notificacionController.marcarLeida);
router.patch('/marcar-todas-leidas/:id_usuario', notificacionController.marcarTodasLeidas);

module.exports = router;
