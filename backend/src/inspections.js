import { randomUUID } from 'node:crypto';
import express from 'express';
import { db } from './database.js';
import { isInspectionState, validateInspection } from './inspection-validation.js';

export const inspectionsRouter = express.Router();

const inspectionColumns = `
  i.id, i.codigo, i.sitio, i.tipo_id AS tipoId, t.nombre AS tipo,
  i.fecha_inspeccion AS fechaInspeccion, i.estado, i.severidad, i.observaciones,
  i.requiere_seguimiento AS requiereSeguimiento, i.fecha_seguimiento AS fechaSeguimiento
`;
const inspectionTables = 'FROM inspecciones i JOIN tipos_inspeccion t ON t.id = i.tipo_id';

function photoUrl(id, position) {
  return '/inspecciones/' + id + '/fotografias/' + position;
}

function readDetail(id) {
  const inspection = db.prepare(`
    SELECT ${inspectionColumns}, (
      SELECT json_group_array(posicion ORDER BY posicion) FROM fotografias WHERE inspeccion_id = i.id
    ) AS posiciones
    ${inspectionTables} WHERE i.id = ?
  `).get(id);
  if (!inspection) return null;

  const { posiciones, requiereSeguimiento, ...detail } = inspection;
  return {
    ...detail,
    requiereSeguimiento: Boolean(requiereSeguimiento),
    fotografias: JSON.parse(posiciones).map((posicion) => ({ posicion, url: photoUrl(id, posicion) })),
  };
}

function checkOwner(req, res, next) {
  const inspection = db.prepare('SELECT usuario_id FROM inspecciones WHERE id = ?').get(req.params.id);
  if (!inspection) {
    return res.status(404).json({ mensaje: 'No se encontró la inspección.' });
  }
  if (inspection.usuario_id !== res.locals.userId) {
    return res.status(403).json({ mensaje: 'No tienes acceso a esta inspección.' });
  }
  next();
}

inspectionsRouter.get('/tipos-inspeccion', (_req, res) => {
  res.json(db.prepare('SELECT id, nombre FROM tipos_inspeccion ORDER BY nombre').all());
});

inspectionsRouter.post('/inspecciones', express.json({ limit: '5mb' }), (req, res) => {
  const inspection = validateInspection(req.body);
  if (inspection.error) {
    return res.status(422).json({ mensaje: inspection.error });
  }
  if (!db.prepare('SELECT 1 FROM tipos_inspeccion WHERE id = ?').get(inspection.tipoId)) {
    return res.status(422).json({ mensaje: 'El tipo de inspección no existe.' });
  }

  const userId = res.locals.userId;
  const id = randomUUID();

  db.exec('BEGIN IMMEDIATE');
  try {
    const sequence = db.prepare(`
      INSERT INTO correlativos_inspeccion (usuario_id, ultimo) VALUES (?, 1)
      ON CONFLICT(usuario_id) DO UPDATE SET ultimo = ultimo + 1 WHERE ultimo < 999
      RETURNING ultimo
    `).get(userId);

    if (!sequence) {
      db.exec('ROLLBACK');
      return res.status(422).json({ mensaje: 'Ya se usaron los 999 correlativos de inspección.' });
    }

    const { carne } = db.prepare('SELECT carne FROM usuarios WHERE id = ?').get(userId);
    const code = 'INS-' + carne + '-' + String(sequence.ultimo).padStart(3, '0');

    db.prepare(`
      INSERT INTO inspecciones (
        id, usuario_id, codigo, sitio, tipo_id, fecha_inspeccion, estado, severidad,
        observaciones, requiere_seguimiento, fecha_seguimiento, creada_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, userId, code, inspection.sitio, inspection.tipoId, inspection.fechaInspeccion,
      inspection.estado, inspection.severidad, inspection.observaciones,
      Number(inspection.requiereSeguimiento), inspection.fechaSeguimiento, Date.now(),
    );

    const insertPhoto = db.prepare(`
      INSERT INTO fotografias (inspeccion_id, posicion, contenido) VALUES (?, ?, ?)
    `);
    inspection.fotografias.forEach((photo, index) => insertPhoto.run(id, index + 1, photo));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  res.location('/inspecciones/' + id).status(201).json(readDetail(id));
});

inspectionsRouter.get('/inspecciones', (req, res) => {
  const { estado } = req.query;
  if (estado !== undefined && !isInspectionState(estado)) {
    return res.status(422).json({ mensaje: 'El filtro de estado no es válido.' });
  }

  const rows = db.prepare(`
    SELECT i.id, i.codigo, i.sitio, t.nombre AS tipo,
      i.fecha_inspeccion AS fechaInspeccion, i.estado, i.severidad
    ${inspectionTables}
    WHERE i.usuario_id = ? AND (? IS NULL OR i.estado = ?)
    ORDER BY i.fecha_inspeccion DESC, i.creada_en DESC, i.id DESC
  `).all(res.locals.userId, estado ?? null, estado ?? null);

  res.json(rows.map((row) => ({ ...row, miniaturaUrl: photoUrl(row.id, 1) })));
});

inspectionsRouter.get('/inspecciones/:id', checkOwner, (req, res) => {
  const inspection = readDetail(req.params.id);
  if (!inspection) {
    return res.status(404).json({ mensaje: 'No se encontró la inspección.' });
  }
  res.json(inspection);
});

inspectionsRouter.get('/inspecciones/:id/fotografias/:posicion', checkOwner, (req, res) => {
  const { id, posicion } = req.params;
  const photo = /^[123]$/.test(posicion) && db.prepare(`
    SELECT contenido FROM fotografias WHERE inspeccion_id = ? AND posicion = ?
  `).get(id, Number(posicion));
  if (!photo) {
    return res.status(404).json({ mensaje: 'No se encontró la fotografía.' });
  }

  res.type('jpeg').set('X-Content-Type-Options', 'nosniff').send(Buffer.from(photo.contenido));
});

inspectionsRouter.delete('/inspecciones/:id', checkOwner, (req, res) => {
  const { changes } = db.prepare('DELETE FROM inspecciones WHERE id = ? AND usuario_id = ?')
    .run(req.params.id, res.locals.userId);
  if (!changes) {
    return res.status(404).json({ mensaje: 'No se encontró la inspección.' });
  }
  res.sendStatus(204);
});
