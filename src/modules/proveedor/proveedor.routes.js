const router = require('express').Router();
const proveedorController = require('./proveedor.controller');

router.post('/', proveedorController.registrarProveedor);
router.get('/', proveedorController.listarProveedores);
router.put('/:id', proveedorController.editarProveedor);
router.patch('/estado/:id', proveedorController.cambiarEstadoProveedor);

module.exports = router;
