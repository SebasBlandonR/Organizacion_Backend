# Arquitectura

OptiClient es un monolito modular organizado por funcionalidades. Cada módulo expone rutas y controladores; las reglas de negocio deben vivir en servicios y el acceso a PostgreSQL en repositorios.

## Flujo de una petición

```text
HTTP -> middleware -> route -> controller -> service -> repository -> PostgreSQL
```

## Arranque

- `src/app.js` configura Express y exporta la aplicación.
- `src/server.js` inicia el proceso HTTP.
- `src/index.js` mantiene el adaptador requerido por Vercel.
- Las migraciones se ejecutan explícitamente con `npm run migrate`.

## Convenciones

- Variables de entorno en `src/config/env.js`.
- Errores de negocio mediante `AppError`.
- Validaciones de entrada antes de ejecutar casos de uso.
- Ningún controlador nuevo debe ejecutar SQL directamente.