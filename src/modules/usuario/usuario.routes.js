const router = require('express').Router();
const usuarioController = require('./usuario.controller');

router.post('/', usuarioController.registrarUsuario);
router.get('/', usuarioController.listarUsuarios);
router.get('/:id', usuarioController.buscarUsuario);
router.put('/:id', usuarioController.editarUsuario);
router.patch('/estado/:id', usuarioController.cambiarEstado);

module.exports = router;
