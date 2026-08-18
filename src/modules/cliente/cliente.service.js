const AppError = require('../../shared/errors/AppError');
const repository = require('./cliente.repository');
const { validateCliente } = require('./cliente.schema');

const listar = (email) => repository.listar(email);

const obtener = async (id) => {
  const cliente = await repository.obtenerPorId(id);
  if (!cliente) throw new AppError('Cliente no encontrado', 404);
  return cliente;
};

const registrar = async (input) => {
  const cliente = validateCliente(input);
  if (cliente.numero_documento && await repository.existeNumeroDocumento(cliente.numero_documento)) throw new AppError('Ya existe un cliente con ese número de documento', 409);
  await repository.crear(cliente);
};

const editar = async (id, input) => {
  await obtener(id);
  const cliente = validateCliente(input);
  if (cliente.numero_documento && await repository.existeNumeroDocumento(cliente.numero_documento, id)) throw new AppError('Ya existe otro cliente con ese número de documento', 409);
  await repository.actualizar(id, cliente);
};

const cambiarEstado = async (id) => {
  await obtener(id);
  await repository.cambiarEstado(id);
};

module.exports = { listar, obtener, registrar, editar, cambiarEstado };