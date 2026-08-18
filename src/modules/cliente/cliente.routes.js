const router = require('express').Router();
const clienteController = require('./cliente.controller');
const asyncHandler = require('../../shared/http/asyncHandler');

router.post('/', asyncHandler(clienteController.registrarCliente));
router.get('/', asyncHandler(clienteController.listarClientes));
router.get('/:id', asyncHandler(clienteController.obtenerCliente));
router.put('/:id', asyncHandler(clienteController.editarCliente));
router.patch('/estado/:id', asyncHandler(clienteController.cambiarEstadoCliente));

module.exports = router;
