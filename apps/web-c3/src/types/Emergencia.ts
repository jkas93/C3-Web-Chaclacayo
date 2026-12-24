import { EstadoEmergencia, TipoEmergencia, TipoServicio } from './enums';

export interface UnidadAsignadaResumen {
  nombre: string;
  unidad?: string;
  placa?: string;
  telefono?: string;
  tipoServicio?: TipoServicio;
}

export interface Emergencia {
  id: string;
  vecinoId: string;
  vecinoDni?: string;
  vecinoNombre?: string;
  ubicacionDisponible?: boolean;
  latitud: number;
  longitud: number;
  latitudActual?: number;
  longitudActual?: number;
  estado: EstadoEmergencia;
  tipo: TipoEmergencia;
  audioUrl: string | null;
  patrullaAsignadaId: string | null;
  unidadAsignada?: UnidadAsignadaResumen | null;
  patrullaApoyoId?: string | null;
  alertaWebSilenciada?: boolean;
  timestampMs: number;
  timestampClienteMs?: number;
  recibidoEnMs?: number;
  creadoDesdeDispositivoVinculado?: boolean;
  prioridad?: 'P1' | 'P2' | 'P3';
  esCoaccion?: boolean;
  requiereEscalamiento?: boolean;
  motivoPendiente?: string;
  detalleMotivoPendiente?: string;
  motivoEscalamiento?: string;
  motivoCierre?: string;
  notificacionDespacho?: 'PENDIENTE_ENVIO' | 'ENVIADA_A_FCM' | 'ERROR_ENVIO';

  // SLA y Tiempos
  horaSinUnidadMs?: number;
  horaAsignacionMs?: number;
  horaLlegadaMs?: number;
  horaEscalamientoMs?: number;
  horaCierreMs?: number;
  gestionadoPor?: string;
  ultimaActualizacionMs?: number;
  etaMinutos?: number;
  distanciaMetros?: number;
  progresoRutaPct?: number;
  rutaDisponible?: boolean;
  rutaActualizadaEnMs?: number;
  criterioAsignacion?: string;
  distanciaAsignacionMetros?: number;
  gpsAsignacionCapturadoEnMs?: number;

  // Scoring y Confiabilidad
  esFalsaAlarma?: boolean;
  vecinoTrustScore?: number;

  // Multimedia (soporta array canónico y CSV heredado)
  evidenciasAudioUrls?: string[];
  evidenciasAudioUrlsCsv?: string;
}
