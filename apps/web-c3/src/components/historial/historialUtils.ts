import { EstadoEmergencia, SERVICIO_CONFIG, TipoEmergencia } from '../../types/enums';
import type { C3ListboxOption } from '../ui';

export type DatePresetKey = 'HOY' | '7D' | '30D' | 'CUSTOM';

export const formatDateInput = (d: Date): string => d.toISOString().split('T')[0];

export const getPresetRange = (
  preset: 'HOY' | '7D' | '30D'
): { inicio: string; fin: string } => {
  const end = new Date();
  const start = new Date();
  if (preset === '7D') start.setDate(end.getDate() - 7);
  else if (preset === '30D') start.setDate(end.getDate() - 30);

  return {
    inicio: formatDateInput(start),
    fin: formatDateInput(end),
  };
};

export const formatTime = (ms?: number): string => {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima' });
};

export const HISTORIAL_SERVICIO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los servicios' },
  ...(Object.values(TipoEmergencia) as TipoEmergencia[]).map(tipo => ({
    value: tipo,
    label: SERVICIO_CONFIG[tipo].label,
  })),
];

export const HISTORIAL_ESTADO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los estados' },
  { value: EstadoEmergencia.RESUELTA, label: 'Resuelta' },
  { value: EstadoEmergencia.CANCELADA, label: 'Cancelada' },
  { value: EstadoEmergencia.ESCALADA, label: 'Escalada' },
  { value: EstadoEmergencia.EN_SITIO, label: 'En sitio' },
  { value: EstadoEmergencia.DESPACHADA, label: 'Despachada' },
  { value: EstadoEmergencia.PENDIENTE, label: 'Pendiente' },
  { value: EstadoEmergencia.PENDIENTE_SIN_UNIDAD, label: 'Sin unidad' },
  { value: EstadoEmergencia.COACCION, label: 'Coacción' },
];
