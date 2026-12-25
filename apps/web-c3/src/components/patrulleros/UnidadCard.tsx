import { Link } from 'react-router-dom';
import { Clock3, Eye, MapPin, Moon, Pencil, Sun, UserRound, WifiOff } from 'lucide-react';
import { SERVICIO_CONFIG } from '../../types/enums';
import type { Patrullero } from '../../types/Patrullero';
import { C3ServiceBadge, C3StatusBadge } from '../ui';
import { cn } from '../../lib/utils';
import {
  formatTimeAgo,
  getEncargadoRolLabel,
  getUnidadEstadoColor,
  isStaleSignal,
} from './unidadesUtils';

interface UnidadCardProps {
  unidad: Patrullero;
  canEdit: boolean;
  now?: number;
  onSelectDetail?: (unidad: Patrullero) => void;
}

export const UnidadCard = ({
  unidad: p,
  canEdit,
  now,
  onSelectDetail,
}: UnidadCardProps) => {
  const stale = isStaleSignal(p.ultimaActualizacion, now);
  const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
  const servCfg = SERVICIO_CONFIG[p.tipoServicio] ?? {
    emoji: '',
    label: p.tipoServicio,
    color: '#64748b',
    bgColor: '#f1f5f9',
  };

  return (
    <article
      className={cn(
        'flex flex-col gap-2.5 rounded-2xl border border-c3-border border-l-4 bg-c3-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md',
        shouldWarn && 'opacity-85'
      )}
      style={{ borderLeftColor: servCfg.color }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <C3ServiceBadge tipo={p.tipoServicio} />
        <div className="flex items-center gap-1.5">
          {shouldWarn && (
            <C3StatusBadge label="Sin señal" color="var(--c3-danger)" icon={<WifiOff size={12} />} />
          )}
          {onSelectDetail && (
            <button
              type="button"
              onClick={() => onSelectDetail(p)}
              className="btn btn--ghost btn--sm"
            >
              <Eye size={13} aria-hidden="true" /> Ficha
            </button>
          )}
          {canEdit && (
            <Link
              to={`/patrulleros/${encodeURIComponent(p.uid)}/editar`}
              state={{ unidad: p }}
              className="btn btn--ghost btn--sm no-underline"
            >
              <Pencil size={13} aria-hidden="true" /> Editar
            </Link>
          )}
        </div>
      </div>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 mb-1 truncate text-base font-bold text-c3-text">
            {p.unidad || p.nombre}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="c3-tabular rounded-md border border-c3-border bg-c3-surface-subtle px-2 py-0.5 font-mono text-xs text-c3-text-secondary">
              Placa: {p.placa || 'S/N'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-c3-text-secondary">
              {p.turno === 'NOCHE' ? <Moon size={12} aria-hidden="true" /> : <Sun size={12} aria-hidden="true" />}
              {p.turno || 'DIA'}
            </span>
          </div>
        </div>
        <C3StatusBadge label={p.estado} color={getUnidadEstadoColor(p.estado)} />
      </div>

      <div className="flex items-center gap-1.5 text-xs text-c3-text-secondary">
        <UserRound size={14} className="shrink-0" aria-hidden="true" />
        <strong className="text-c3-text">{getEncargadoRolLabel(p.tipoServicio)}</strong>
        <span className="truncate">
          {p.nombre} {p.cip && p.cip !== '-' ? `(CIP ${p.cip})` : ''}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-c3-border pt-2.5 text-xs">
        <span className="c3-tabular inline-flex items-center gap-1 font-mono text-c3-text-secondary">
          <MapPin size={13} aria-hidden="true" />
          {Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
            ? `${p.latitud.toFixed(4)}, ${p.longitud.toFixed(4)}`
            : 'Sin GPS'}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 font-medium',
            shouldWarn ? 'font-bold text-c3-danger-text' : 'text-c3-text-muted'
          )}
        >
          <Clock3 size={12} aria-hidden="true" />
          {formatTimeAgo(p.ultimaActualizacion, now)}
        </span>
      </div>
    </article>
  );
};
