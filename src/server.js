const app = require('./app');
const env = require('./config/env');

const startServer = async () => {
  return app.listen(env.port, () => {
    console.log(`Servidor corriendo en puerto ${env.port}`);
  });
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error('No se pudo iniciar el servidor:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, startServer };