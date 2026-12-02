import { createHash, randomBytes } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { db } from './database.js';
import { inspectionsRouter } from './inspections.js';
import { hashPassword, verifyPassword } from './password.js';

const app = express();
app.disable('x-powered-by');

const origins = (process.env.CORS_ORIGINS ??
  'http://localhost:4200,http://127.0.0.1:4200,http://localhost:8100,http://127.0.0.1:8100,https://localhost')
  .split(',').map((value) => value.trim()).filter(Boolean);
app.use(cors({ origin: origins }));
const parseSmallJson = express.json({ limit: '8kb' });

const dummyHash = await hashPassword(randomBytes(32).toString('hex'));
const sessionDuration = 24 * 60 * 60 * 1000;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function requireSession(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  const session = token && db.prepare(`
    SELECT usuario_id FROM sesiones WHERE token_hash = ? AND vence_en > ?
  `).get(hashToken(token), Date.now());

  if (!session) {
    return res.status(401).json({ mensaje: 'La sesión no es válida o ha vencido.' });
  }

  res.set('Cache-Control', 'no-store');
  res.locals.userId = session.usuario_id;
  next();
}

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { mensaje: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' },
});

app.post('/auth/login', loginLimit, parseSmallJson, async (req, res) => {
  const email = typeof req.body?.correo === 'string' ? req.body.correo.trim().toLowerCase() : '';
  const password = req.body?.contrasena;
  if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 256) {
    return res.status(422).json({ mensaje: 'Ingresa un correo y una contraseña válidos.' });
  }

  const user = db.prepare('SELECT id, contrasena_hash FROM usuarios WHERE correo = ?').get(email);
  const valid = await verifyPassword(password, user?.contrasena_hash ?? dummyHash);
  if (!user || !valid) {
    return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
  }

  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  db.prepare('DELETE FROM sesiones WHERE vence_en <= ?').run(now);
  db.prepare('INSERT INTO sesiones VALUES (?, ?, ?)').run(hashToken(token), user.id, now + sessionDuration);
  return res.set('Cache-Control', 'no-store').json({ token });
});

app.use(requireSession);

const profileColumns = `
  nombre_completo AS nombreCompleto, telefono, cargo, zona_asignada AS zonaAsignada, carne
`;

app.get('/perfil', (_req, res) => {
  const profile = db.prepare(`
    SELECT ${profileColumns} FROM usuarios WHERE id = ?
  `).get(res.locals.userId);
  res.json(profile);
});

app.put('/perfil', parseSmallJson, (req, res) => {
  const { nombreCompleto, telefono, cargo, zonaAsignada } = req.body ?? {};
  if (typeof nombreCompleto !== 'string' || typeof telefono !== 'string' ||
      typeof cargo !== 'string' || typeof zonaAsignada !== 'string') {
    return res.status(422).json({ mensaje: 'Completa el formulario con los datos del perfil.' });
  }

  const values = [nombreCompleto.trim(), telefono.trim(), cargo.trim(), zonaAsignada.trim()];
  const maxLengths = [100, 25, 80, 80];
  if (!values[0] || values.some((value, index) => value.length > maxLengths[index])) {
    return res.status(422).json({ mensaje: 'Revisa el nombre y los límites de los campos del perfil.' });
  }

  const profile = db.prepare(`
    UPDATE usuarios SET nombre_completo = ?, telefono = ?, cargo = ?, zona_asignada = ?
    WHERE id = ?
    RETURNING ${profileColumns}
  `).get(...values, res.locals.userId);
  res.json(profile);
});

app.use(inspectionsRouter);

app.use((_req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada.' }));

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(422).json({ mensaje: 'El cuerpo de la solicitud no es válido.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ mensaje: 'La solicitud es demasiado grande.' });
  }
  console.error(error);
  return res.status(500).json({ mensaje: 'Ocurrió un error en el servidor.' });
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';
app.listen(port, host, () => console.log('InspectaApp API en http://' + host + ':' + port));
