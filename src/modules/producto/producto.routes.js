const router = require('express').Router();
const productoController = require('./producto.controller');

router.post('/', productoController.registrarProducto);
router.get('/', productoController.listarProductos);
router.get('/:id', productoController.obtenerProducto);
router.put('/:id', productoController.editarProducto);
router.patch('/estado/:id', productoController.cambiarEstadoProducto);

module.exports = router;
