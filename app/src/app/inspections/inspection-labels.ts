import type { EstadoInspeccion, Severidad } from './inspections.service';

export const estados: Record<EstadoInspeccion, string> = { conforme: 'Conforme', no_conforme: 'No conforme' };

export const severidades: Record<Severidad, string> = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
  critica: 'Crítica',
};
