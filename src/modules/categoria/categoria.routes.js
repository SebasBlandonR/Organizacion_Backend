const router = require('express').Router();
const categoriaController = require('./categoria.controller');

router.post('/', categoriaController.registrarCategoria);
router.get('/', categoriaController.listarCategorias);
router.get('/:id', categoriaController.obtenerCategoria);
router.put('/:id', categoriaController.editarCategoria);
router.patch('/estado/:id', categoriaController.cambiarEstadoCategoria);

module.exports = router;
