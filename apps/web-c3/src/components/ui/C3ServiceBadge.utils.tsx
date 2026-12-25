import { Ambulance, Flame, ShieldAlert, ShieldCheck, Crown } from 'lucide-react';

export function getServiceCssColor(tipo: string): string {
  switch (tipo) {
    case 'BOMBEROS': return 'var(--c3-service-fire)';
    case 'SALUD':    return 'var(--c3-service-health)';
    case 'POLICIA':  return 'var(--c3-service-police)';
    case 'ADMIN':    return 'var(--c3-coaction)';
    default:         return 'var(--c3-text-secondary)';
  }
}

export function renderServiceIcon(tipo: string, size = 15) {
  switch (tipo) {
    case 'BOMBEROS': return <Flame size={size} aria-hidden="true" />;
    case 'SALUD':    return <Ambulance size={size} aria-hidden="true" />;
    case 'ADMIN':    return <Crown size={size} aria-hidden="true" />;
    case 'COACCION': return <ShieldAlert size={size} aria-hidden="true" />;
    default:         return <ShieldCheck size={size} aria-hidden="true" />;
  }
}

export function getEstadoColor(estado: string): string {
  switch (estado) {
    case 'PENDIENTE':            return 'var(--c3-state-pending)';
    case 'PENDIENTE_SIN_UNIDAD': return 'var(--c3-state-en-route)';
    case 'DESPACHADA':           return 'var(--c3-info)';
    case 'EN_SITIO':             return 'var(--c3-state-en-sitio)';
    case 'RESUELTA':             return 'var(--c3-state-success)';
    case 'COACCION':             return 'var(--c3-coaction)';
    case 'ESCALADA':             return 'var(--c3-state-escalada)';
    case 'CANCELADA':            return 'var(--c3-state-cancelled)';
    default:                     return 'var(--c3-text-secondary)';
  }
}

export function getEstadoBadgeClass(estado: string): string {
  switch (estado) {
    case 'PENDIENTE':            return 'badge badge--pendiente';
    case 'PENDIENTE_SIN_UNIDAD': return 'badge badge--sin-unidad';
    case 'DESPACHADA':           return 'badge badge--despachada';
    case 'EN_SITIO':             return 'badge badge--en-sitio';
    case 'RESUELTA':             return 'badge badge--resuelta';
    case 'COACCION':             return 'badge badge--coaccion';
    case 'ESCALADA':             return 'badge badge--escalada';
    case 'CANCELADA':            return 'badge badge--cancelada';
    default:                     return 'badge';
  }
}

/** Formatea segundos de SLA: <60s -> "30s", >=60s -> "7m 05s". */
export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const rounded = Math.round(seconds);
  if (rounded < 60) return `${rounded}s`;
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}
