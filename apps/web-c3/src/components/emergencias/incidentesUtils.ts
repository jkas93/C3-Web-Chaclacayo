import { EstadoEmergencia, SERVICIO_CONFIG, TipoEmergencia } from '../../types/enums';
import type { Emergencia } from '../../types/Emergencia';
import { extractSafeMediaUrls } from '../../core/urlUtils';
import type { C3ListboxOption } from '../ui';

export type IncidentesQueueKey = 'TODAS' | 'POR_ATENDER' | 'EN_CURSO' | 'CERRADAS';
export type OperacionEmergencia = 'RESOLVER' | 'CANCELAR' | 'ESCALAR';

export const QUEUE_KEYS: readonly IncidentesQueueKey[] = [
  'TODAS',
  'POR_ATENDER',
  'EN_CURSO',
  'CERRADAS',
];

export const QUEUE_LABELS: Record<IncidentesQueueKey, string> = {
  TODAS: 'Todas',
  POR_ATENDER: 'Por atender',
  EN_CURSO: 'En curso',
  CERRADAS: 'Cerradas',
};

export const POR_ATENDER_STATES: readonly string[] = [
  EstadoEmergencia.PENDIENTE,
  EstadoEmergencia.PENDIENTE_SIN_UNIDAD,
  EstadoEmergencia.COACCION,
];

export const EN_CURSO_STATES: readonly string[] = [
  EstadoEmergencia.DESPACHADA,
  EstadoEmergencia.EN_SITIO,
  EstadoEmergencia.ESCALADA,
];

export const CERRADAS_STATES: readonly string[] = [
  EstadoEmergencia.RESUELTA,
  EstadoEmergencia.CANCELADA,
];

export const matchesQueue = (estado: string, queue: IncidentesQueueKey): boolean => {
  switch (queue) {
    case 'POR_ATENDER':
      return POR_ATENDER_STATES.includes(estado);
    case 'EN_CURSO':
      return EN_CURSO_STATES.includes(estado);
    case 'CERRADAS':
      return CERRADAS_STATES.includes(estado);
    default:
      return true;
  }
};

export const ESTADO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los estados' },
  { value: EstadoEmergencia.COACCION, label: 'Coacción' },
  { value: EstadoEmergencia.PENDIENTE, label: 'Pendiente' },
  { value: EstadoEmergencia.PENDIENTE_SIN_UNIDAD, label: 'Sin unidad' },
  { value: EstadoEmergencia.DESPACHADA, label: 'Despachada' },
  { value: EstadoEmergencia.EN_SITIO, label: 'En sitio' },
  { value: EstadoEmergencia.ESCALADA, label: 'Escalada' },
  { value: EstadoEmergencia.RESUELTA, label: 'Resuelta' },
  { value: EstadoEmergencia.CANCELADA, label: 'Cancelada' },
];

export const SERVICIO_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los servicios' },
  ...(Object.values(TipoEmergencia) as TipoEmergencia[]).map(tipo => ({
    value: tipo,
    label: SERVICIO_CONFIG[tipo].label,
  })),
];

export const OPERACION_CONFIG: Record<
  OperacionEmergencia,
  { titulo: string; etiqueta: string; ayuda: string }
> = {
  RESOLVER: {
    titulo: 'Resolver emergencia',
    etiqueta: 'Resultado de la atención',
    ayuda: 'Registre el resultado operativo y cualquier observación relevante.',
  },
  CANCELAR: {
    titulo: 'Cancelar emergencia',
    etiqueta: 'Motivo de cierre o cancelación',
    ayuda: 'Explique por qué se cancela el caso. Esta acción quedará auditada.',
  },
  ESCALAR: {
    titulo: 'Escalar emergencia',
    etiqueta: 'Central externa y motivo del escalamiento',
    ayuda: 'Indique la central contactada, la referencia de coordinación disponible y el motivo.',
  },
};

export const getPrioridadEstado = (
  estado: string,
  prioridad?: string,
  esCoaccion?: boolean
): number => {
  if (estado === 'RESUELTA') return 7;
  if (estado === 'CANCELADA') return 8;
  if (prioridad === 'P1' || esCoaccion || estado === 'COACCION') return 1;
  if (prioridad === 'P2') return 2;
  switch (estado) {
    case 'PENDIENTE_SIN_UNIDAD':
      return 2;
    case 'PENDIENTE':
      return 3;
    case 'ESCALADA':
      return 4;
    case 'DESPACHADA':
      return 5;
    case 'EN_SITIO':
      return 6;
    default:
      return 99;
  }
};

export const getRelativeTime = (ms: number, nowMs: number = Date.now()): string => {
  if (!ms) return '—';
  const diff = Math.max(0, nowMs - ms);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'hace instantes';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return new Date(ms).toLocaleDateString('es-PE');
};

/**
 * Extrae y sanitiza todas las evidencias de audio (audioUrl + evidenciasAudioUrls + CSV heredado).
 */
export const extractSafeAudioUrls = (e: Emergencia): string[] =>
  extractSafeMediaUrls(e.audioUrl, e.evidenciasAudioUrls, e.evidenciasAudioUrlsCsv);

export const formatLimaDateTime = (ms?: number): string => {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima' });
};

export const getNextAction = (
  estado: string
): { label: string; nextEstado: string } | null => {
  switch (estado) {
    case 'DESPACHADA':
      return { label: 'En Sitio', nextEstado: EstadoEmergencia.EN_SITIO };
    case 'EN_SITIO':
      return { label: 'Resolver', nextEstado: EstadoEmergencia.RESUELTA };
    default:
      return null;
  }
};

export const isCriticalIncident = (e: Emergencia): boolean =>
  e.estado === EstadoEmergencia.COACCION ||
  e.esCoaccion === true ||
  e.prioridad === 'P1';

export const canAssignUnit = (e: Emergencia): boolean =>
  ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'].includes(e.estado) &&
  !e.patrullaAsignadaId;

export const canCancelIncident = (estado: string): boolean =>
  [
    'PENDIENTE',
    'PENDIENTE_SIN_UNIDAD',
    'COACCION',
    'DESPACHADA',
    'EN_SITIO',
    'ESCALADA',
  ].includes(estado);

export const canEscalateIncident = (e: Emergencia): boolean =>
  ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'].includes(e.estado) &&
  !e.patrullaAsignadaId;
