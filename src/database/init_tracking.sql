-- Tabla para historial de cambios de estado de pedidos
-- Ejecutar en el SQL Editor de Supabase

CREATE TABLE IF NOT EXISTS pedido_historial_estados (
  id SERIAL PRIMARY KEY,
  id_pedido INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  estado_anterior VARCHAR(50),
  estado_nuevo VARCHAR(50) NOT NULL,
  cambiado_por INTEGER REFERENCES usuarios(id),
  observacion TEXT,
  fecha TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phe_id_pedido ON pedido_historial_estados(id_pedido);
CREATE INDEX IF NOT EXISTS idx_phe_fecha ON pedido_historial_estados(fecha DESC);
