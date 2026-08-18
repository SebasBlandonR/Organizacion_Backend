-- Ejemplo de migración: tabla de ejemplo
CREATE TABLE IF NOT EXISTS ejemplo (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  creado TIMESTAMP DEFAULT NOW()
);
