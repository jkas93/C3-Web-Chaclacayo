import { EstadoPatrullero, SERVICIO_CONFIG, TipoServicio } from '../../types/enums';
import type { C3ListboxOption } from '../ui';

export type UnidadEstadoFilter =
  | 'TODAS'
  | 'EN_TURNO'
  | 'DISPONIBLE'
  | 'EN_SERVICIO'
  | 'FUERA_DE_SERVICIO';

export const UNIDAD_ESTADO_TABS: readonly { key: UnidadEstadoFilter; label: string }[] = [
  { key: 'TODAS', label: 'Todas' },
  { key: 'EN_TURNO', label: 'En turno' },
  { key: 'DISPONIBLE', label: 'Disponibles' },
  { key: 'EN_SERVICIO', label: 'En servicio' },
  { key: 'FUERA_DE_SERVICIO', label: 'Fuera de servicio' },
];

export const UNIDAD_SERVICIO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los servicios' },
  ...(Object.values(TipoServicio) as TipoServicio[]).map(tipo => ({
    value: tipo,
    label: SERVICIO_CONFIG[tipo].label,
  })),
];

export const UNIDAD_TURNO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los turnos' },
  { value: 'DIA', label: 'Turno Día' },
  { value: 'NOCHE', label: 'Turno Noche' },
];

export const FORM_TURNO_OPTIONS: C3ListboxOption[] = [
  { value: 'DIA', label: 'Día' },
  { value: 'NOCHE', label: 'Noche' },
];

export const formatTimeAgo = (
  timestampMs: number | undefined,
  nowMs: number = Date.now()
): string => {
  if (!timestampMs) return 'Sin datos';
  const diff = Math.max(0, nowMs - timestampMs);
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `hace ${seconds} seg`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `hace ${hours}h ${minutes % 60}m`;
};

export const isStaleSignal = (
  timestampMs: number | undefined,
  nowMs: number = Date.now()
): boolean => {
  if (!timestampMs) return true;
  return nowMs - timestampMs > 30 * 60 * 1000;
};

export const getUnidadEstadoColor = (estado: string): string => {
  switch (estado) {
    case EstadoPatrullero.DISPONIBLE:
      return 'var(--c3-state-success)';
    case EstadoPatrullero.EN_SERVICIO:
      return 'var(--c3-state-en-route)';
    default:
      return 'var(--c3-state-cancelled)';
  }
};

export const getEncargadoRolLabel = (tipoServicio: string): string => {
  switch (tipoServicio) {
    case 'POLICIA':
      return 'Oficial:';
    case 'SALUD':
      return 'Paramédico:';
    case 'BOMBEROS':
      return 'Bombero:';
    default:
      return 'Encargado:';
  }
};
