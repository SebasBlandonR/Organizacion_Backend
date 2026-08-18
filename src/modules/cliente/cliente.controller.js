const service = require('./cliente.service');

exports.listarClientes = async (req, res) => res.json(await service.listar(req.query.email));

exports.obtenerCliente = async (req, res) => res.json(await service.obtener(req.params.id));

exports.registrarCliente = async (req, res) => {
  await service.registrar(req.body);
  res.json({ message: 'Cliente registrado correctamente' });
};

exports.editarCliente = async (req, res) => {
  await service.editar(req.params.id, req.body);
  res.json({ message: 'Cliente actualizado correctamente' });
};

exports.cambiarEstadoCliente = async (req, res) => {
  await service.cambiarEstado(req.params.id);
  res.json({ message: 'Estado actualizado' });
};
