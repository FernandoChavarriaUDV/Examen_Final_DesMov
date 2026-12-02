const states = ['conforme', 'no_conforme'];
const severities = ['baja', 'media', 'alta', 'critica'];
const photoLimit = 1024 * 1024;

const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: process.env.INSPECTION_TIME_ZONE ?? 'America/Guatemala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function isInspectionState(value) {
  return states.includes(value);
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) {
    return false;
  }

  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function jpegFromBase64(value) {
  if (typeof value !== 'string' || !value || value.length > Math.ceil(photoLimit / 3) * 4) {
    return null;
  }

  const photo = Buffer.from(value, 'base64');
  if (photo.length < 5 || photo.length > photoLimit || photo.toString('base64') !== value) {
    return null;
  }

  const beginsWithJpeg = photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff;
  const endsWithJpeg = photo.at(-2) === 0xff && photo.at(-1) === 0xd9;
  return beginsWithJpeg && endsWithJpeg ? photo : null;
}

export function validateInspection(body) {
  const {
    sitio, tipoId, fechaInspeccion, estado, severidad, observaciones = '',
    requiereSeguimiento = false, fechaSeguimiento, fotografias,
  } = body ?? {};

  const site = typeof sitio === 'string' ? sitio.trim() : '';
  if (site.length < 5 || site.length > 60) {
    return { error: 'El nombre del sitio debe tener entre 5 y 60 caracteres.' };
  }
  if (typeof tipoId !== 'string' || !tipoId) {
    return { error: 'Selecciona un tipo de inspección.' };
  }
  if (!validDate(fechaInspeccion) || fechaInspeccion > dateFormat.format(new Date())) {
    return { error: 'La fecha de inspección debe ser válida y no puede ser futura.' };
  }
  if (!isInspectionState(estado)) {
    return { error: 'Selecciona un estado de inspección válido.' };
  }
  if (estado === 'no_conforme' && !severities.includes(severidad)) {
    return { error: 'Selecciona la severidad de la inspección no conforme.' };
  }

  const notes = typeof observaciones === 'string' ? observaciones.trim() : null;
  if (notes === null || notes.length > 2000) {
    return { error: 'Las observaciones deben tener hasta 2000 caracteres.' };
  }
  if (estado === 'no_conforme' && notes.length < 20) {
    return { error: 'Ingresa al menos 20 caracteres en las observaciones.' };
  }

  if (typeof requiereSeguimiento !== 'boolean' ||
      (requiereSeguimiento && (!validDate(fechaSeguimiento) || fechaSeguimiento <= fechaInspeccion))) {
    return { error: 'La fecha de seguimiento debe ser posterior a la fecha de inspección.' };
  }

  const severity = estado === 'no_conforme' ? severidad : null;
  const minPhotos = severity === 'critica' ? 2 : 1;
  if (!Array.isArray(fotografias) || fotografias.length < minPhotos || fotografias.length > 3) {
    return { error: 'Adjunta entre ' + minPhotos + ' y 3 fotografías.' };
  }

  const photos = fotografias.map(jpegFromBase64);
  if (photos.includes(null)) {
    return { error: 'Cada fotografía debe ser JPEG y pesar como máximo 1 MiB.' };
  }

  return {
    sitio: site,
    tipoId,
    fechaInspeccion,
    estado,
    severidad: severity,
    observaciones: notes,
    requiereSeguimiento,
    fechaSeguimiento: requiereSeguimiento ? fechaSeguimiento : null,
    fotografias: photos,
  };
}
