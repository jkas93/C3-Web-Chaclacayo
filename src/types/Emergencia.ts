import { EstadoEmergencia, TipoEmergencia } from './enums';

// P3: Added vecinoDni/vecinoNombre for human-readable identity in tables and maps
export interface Emergencia {
  id: string;
  vecinoId: string;
  vecinoDni?: string;
  vecinoNombre?: string;
  latitud: number;
  longitud: number;
  latitudActual?: number;
  longitudActual?: number;
  estado: EstadoEmergencia;
  tipo: TipoEmergencia;
  audioUrl: string | null;
  patrullaAsignadaId: string | null;
  patrullaApoyoId?: string | null;
  alertaWebSilenciada?: boolean;
  timestampMs: number;
  prioridad?: 'P1' | 'P2' | 'P3';
  esCoaccion?: boolean;
  requiereEscalamiento?: boolean;
  motivoPendiente?: string;
  notificacionDespacho?: 'PENDIENTE_ENVIO' | 'ENVIADA_A_FCM' | 'ERROR_ENVIO';
  
  // ⏱️ SLA y Tiempos
  horaAsignacionMs?: number;
  horaLlegadaMs?: number;
  etaMinutos?: number;
  
  // ⭐ Scoring y Confiabilidad
  esFalsaAlarma?: boolean;
  vecinoTrustScore?: number;
  
  // 📸 Multimedia (Grabación Silenciosa)
  evidenciasAudioUrls?: string[];
}
