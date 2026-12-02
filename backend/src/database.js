import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const databasePath = resolve(process.env.DATABASE_PATH ?? 'data/inspectaapp.sqlite');
mkdirSync(dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY,
    correo TEXT NOT NULL UNIQUE,
    contrasena_hash TEXT NOT NULL,
    nombre_completo TEXT NOT NULL,
    telefono TEXT NOT NULL DEFAULT '',
    cargo TEXT NOT NULL DEFAULT '',
    zona_asignada TEXT NOT NULL DEFAULT '',
    carne TEXT NOT NULL CHECK (carne GLOB '[0-9][0-9][0-9][0-9]')
  );

  CREATE TABLE IF NOT EXISTS sesiones (
    token_hash TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    vence_en INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS sesiones_vencimiento ON sesiones(vence_en);


  CREATE TABLE IF NOT EXISTS tipos_inspeccion (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL UNIQUE
  );

  INSERT INTO tipos_inspeccion (id, nombre) VALUES
    ('extintores', 'Extintores'),
    ('electricidad', 'Instalaciones eléctricas'),
    ('bodegas', 'Bodegas'),
    ('maquinaria', 'Maquinaria')
  ON CONFLICT(id) DO NOTHING;

  CREATE TABLE IF NOT EXISTS correlativos_inspeccion (
    usuario_id INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    ultimo INTEGER NOT NULL CHECK (ultimo BETWEEN 1 AND 999)
  );

  CREATE TABLE IF NOT EXISTS inspecciones (
    id TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    codigo TEXT NOT NULL,
    sitio TEXT NOT NULL,
    tipo_id TEXT NOT NULL REFERENCES tipos_inspeccion(id),
    fecha_inspeccion TEXT NOT NULL,
    estado TEXT NOT NULL CHECK (estado IN ('conforme', 'no_conforme')),
    severidad TEXT,
    observaciones TEXT NOT NULL,
    requiere_seguimiento INTEGER NOT NULL CHECK (requiere_seguimiento IN (0, 1)),
    fecha_seguimiento TEXT,
    creada_en INTEGER NOT NULL,
    UNIQUE (usuario_id, codigo),
    CHECK (
      (estado = 'conforme' AND severidad IS NULL)
      OR (estado = 'no_conforme' AND severidad IS NOT NULL
        AND severidad IN ('baja', 'media', 'alta', 'critica'))
    ),
    CHECK (
      (requiere_seguimiento = 0 AND fecha_seguimiento IS NULL)
      OR (requiere_seguimiento = 1 AND fecha_seguimiento IS NOT NULL
        AND fecha_seguimiento > fecha_inspeccion)
    )
  );

  CREATE INDEX IF NOT EXISTS inspecciones_usuario_fecha
    ON inspecciones(usuario_id, fecha_inspeccion DESC, creada_en DESC);

  CREATE TABLE IF NOT EXISTS fotografias (
    inspeccion_id TEXT NOT NULL REFERENCES inspecciones(id) ON DELETE CASCADE,
    posicion INTEGER NOT NULL CHECK (posicion BETWEEN 1 AND 3),
    contenido BLOB NOT NULL,
    PRIMARY KEY (inspeccion_id, posicion)
  );
`);
