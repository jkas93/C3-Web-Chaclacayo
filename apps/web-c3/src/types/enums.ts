import palette from '../../../../packages/c3-contracts/palette.json';

// Tipos de emergencia (deben coincidir con el tipo de servicio de la unidad)
export const TipoEmergencia = {
  POLICIA:  'POLICIA',
  SALUD:    'SALUD',
  BOMBEROS: 'BOMBEROS',
} as const;
export type TipoEmergencia = typeof TipoEmergencia[keyof typeof TipoEmergencia];

// Tipo de servicio de una unidad móvil
export const TipoServicio = {
  POLICIA:  'POLICIA',
  SALUD:    'SALUD',
  BOMBEROS: 'BOMBEROS',
} as const;
export type TipoServicio = typeof TipoServicio[keyof typeof TipoServicio];

// Roles de operadores del panel Web-C3
export const RolOperador = {
  ADMIN:    'ADMIN',
  POLICIA:  'POLICIA',
  SALUD:    'SALUD',
  BOMBEROS: 'BOMBEROS',
} as const;
export type RolOperador = typeof RolOperador[keyof typeof RolOperador];

// Estados de una emergencia
export const EstadoEmergencia = {
  PENDIENTE:            'PENDIENTE',
  PENDIENTE_SIN_UNIDAD: 'PENDIENTE_SIN_UNIDAD',
  DESPACHADA:           'DESPACHADA',
  EN_SITIO:             'EN_SITIO',
  RESUELTA:             'RESUELTA',
  COACCION:             'COACCION',
  CANCELADA:            'CANCELADA',
  ESCALADA:             'ESCALADA',
} as const;
export type EstadoEmergencia = typeof EstadoEmergencia[keyof typeof EstadoEmergencia];

export const ESTADOS_EMERGENCIA_ACTIVOS: readonly EstadoEmergencia[] = [
  EstadoEmergencia.PENDIENTE,
  EstadoEmergencia.PENDIENTE_SIN_UNIDAD,
  EstadoEmergencia.DESPACHADA,
  EstadoEmergencia.EN_SITIO,
  EstadoEmergencia.COACCION,
  EstadoEmergencia.ESCALADA,
];

export const ESTADOS_EMERGENCIA_SIN_UNIDAD: readonly EstadoEmergencia[] = [
  EstadoEmergencia.PENDIENTE,
  EstadoEmergencia.PENDIENTE_SIN_UNIDAD,
  EstadoEmergencia.COACCION,
];

export const ESTADOS_EMERGENCIA_TERMINALES: readonly EstadoEmergencia[] = [
  EstadoEmergencia.RESUELTA,
  EstadoEmergencia.CANCELADA,
];

// Estados de una unidad móvil
export const EstadoPatrullero = {
  DISPONIBLE:        'DISPONIBLE',
  EN_SERVICIO:       'EN_SERVICIO',
  FUERA_DE_SERVICIO: 'FUERA_DE_SERVICIO',
} as const;
export type EstadoPatrullero = typeof EstadoPatrullero[keyof typeof EstadoPatrullero];

// Utilidad: etiqueta y color por tipo de emergencia/servicio (fuente: @c3/contracts/palette.json)
export const SERVICIO_CONFIG: Record<TipoServicio | TipoEmergencia, {
  label: string;
  emoji: string;
  color: string;
  bgColor: string;
}> = {
  POLICIA:  palette.servicios.POLICIA,
  SALUD:    palette.servicios.SALUD,
  BOMBEROS: palette.servicios.BOMBEROS,
};

export const COACCION_COLOR = palette.coaccion.color;
export const COACCION_BG_COLOR = palette.coaccion.bgColor;
