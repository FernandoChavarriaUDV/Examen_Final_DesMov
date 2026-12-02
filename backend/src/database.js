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
`);
