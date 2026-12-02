import { db } from './database.js';
import { hashPassword } from './password.js';

const email = process.env.INSPECTOR_EMAIL?.trim().toLowerCase();
const password = process.env.INSPECTOR_PASSWORD;
const name = process.env.INSPECTOR_NAME?.trim();
const card = process.env.INSPECTOR_CARD_SUFFIX ?? '1815';

if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password ||
    password.length < 12 || Buffer.byteLength(password, 'utf8') > 256 ||
    !name || !/^\d{4}$/.test(card)) {
  console.error('Configura el correo, el nombre, cuatro dígitos de carné y una contraseña de 12 caracteres o más en .env.');
  process.exit(1);
}

const existing = db.prepare('SELECT id FROM usuarios WHERE correo = ?').get(email);
if (existing) {
  console.log('El inspector ya existe.');
} else {
  db.prepare(`
    INSERT INTO usuarios (correo, contrasena_hash, nombre_completo, cargo, carne)
    VALUES (?, ?, ?, 'Inspector', ?)
  `).run(email, await hashPassword(password), name, card);
  console.log('Inspector creado.');
}
