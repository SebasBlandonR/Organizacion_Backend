const AppError = require('../../shared/errors/AppError');
const { requiredString, optionalString } = require('../../shared/validation/common');

const validateCliente = (input = {}) => {
  const nombre = requiredString(input.nombre, 'nombre');
  const apellido = requiredString(input.apellido, 'apellido');
  const numero_documento = optionalString(input.numero_documento);
  const telefono = optionalString(input.telefono);
  const email = optionalString(input.email);
  const direccion = optionalString(input.direccion);

  if (nombre.length > 50 || !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(nombre)) throw new AppError('El nombre no es válido', 400);
  if (apellido.length > 50 || !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(apellido)) throw new AppError('El apellido no es válido', 400);
  if (numero_documento && (!/^\d+$/.test(numero_documento) || numero_documento.length > 15)) throw new AppError('El número de documento no es válido', 400);
  if (telefono && (!/^\d+$/.test(telefono) || telefono.length > 10)) throw new AppError('El teléfono no es válido', 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('El correo electrónico no es válido', 400);
  if (direccion.length > 100) throw new AppError('La dirección no es válida', 400);

  return { nombre, apellido, tipo_documento: optionalString(input.tipo_documento), numero_documento, telefono, email, direccion };
};

module.exports = { validateCliente };