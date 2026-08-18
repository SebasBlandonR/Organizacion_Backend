const authMiddleware = require('../core/middlewares/authMiddleware');

const publicRoutes = [
  ['/api/auth', require('../modules/auth/Auth.routes')],
  ['/api/reviews', require('../modules/reviews/reviews.routes')],
];

const protectedRoutes = [
  ['/api/usuarios', require('../modules/usuario/usuario.routes')],
  ['/api/citas', require('../modules/cita/cita.routes')],
  ['/api/pedidos', require('../modules/pedido/pedido.routes')],
  ['/api/servicios', require('../modules/servicio/servicio.routes')],
  ['/api/dashboard', require('../modules/dashboard/dashboard.routes')],
  ['/api/productos', require('../modules/producto/producto.routes')],
  ['/api/proveedores', require('../modules/proveedor/proveedor.routes')],
  ['/api/compras', require('../modules/compra/compra.routes')],
  ['/api/empleados', require('../modules/empleado/empleado.routes')],
  ['/api/clientes', require('../modules/cliente/cliente.routes')],
  ['/api/categorias', require('../modules/categoria/categoria.routes')],
  ['/api/ventas', require('../modules/venta/venta.routes')],
  ['/api/roles', require('../modules/roles/roles.routes')],
  ['/api/historial', require('../modules/historial/historial.routes')],
  ['/api/facturacion', require('../modules/facturacion/Facturacion.routes')],
  ['/api/historia-clinica', require('../modules/historiaClinica/historiaClinica.routes')],
  ['/api/notificaciones', require('../modules/notificacion/notificacion.routes')],
  ['/api/mensajes', require('../modules/mensaje/mensaje.routes')],
];

module.exports = (app) => {
  publicRoutes.forEach(([path, router]) => app.use(path, router));
  protectedRoutes.forEach(([path, router]) => app.use(path, authMiddleware, router));
};