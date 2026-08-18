const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCliente } = require('../src/modules/cliente/cliente.schema');

test('valida y normaliza un cliente válido', () => {
  const cliente = validateCliente({ nombre: ' Ana ', apellido: 'Pérez', email: 'ana@example.com' });
  assert.equal(cliente.nombre, 'Ana');
  assert.equal(cliente.apellido, 'Pérez');
  assert.equal(cliente.email, 'ana@example.com');
});

test('rechaza un cliente sin nombre', () => {
  assert.throws(() => validateCliente({ apellido: 'Pérez' }), { statusCode: 400 });
});