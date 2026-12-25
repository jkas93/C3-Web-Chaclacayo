import { ArrowUpRight, Gauge, Navigation, ShieldAlert, X } from 'lucide-react';
import type { Patrullero } from '../../types/Patrullero';
import { C3ServiceBadge, C3StatusBadge, SafeRouterLink } from '../ui';

interface PatrolPopoverCardProps {
  patrol: Patrullero;
  onClose: () => void;
  onCenter: (patrol: Patrullero) => void;
}

export const PatrolPopoverCard = ({ patrol, onClose, onCenter }: PatrolPopoverCardProps) => {
  const statusColor =
    patrol.estado === 'DISPONIBLE'
      ? 'var(--c3-state-success)'
      : patrol.estado === 'EN_SERVICIO'
        ? 'var(--c3-state-en-route)'
        : 'var(--c3-state-cancelled)';

  return (
    <div
      className="absolute bottom-16 left-3 z-[35] w-80 max-w-[calc(100%-24px)] rounded-2xl border border-c3-border bg-c3-surface/95 p-4 text-c3-text shadow-2xl backdrop-blur-md"
      role="dialog"
      aria-label={`Detalle de unidad ${patrol.unidad || patrol.nombre}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <C3ServiceBadge tipo={patrol.tipoServicio} />
            {patrol.estaFueraDeZona && (
              <C3StatusBadge
                label="Fuera de zona"
                color="var(--c3-warning)"
                icon={<ShieldAlert size={11} />}
              />
            )}
          </div>
          <h3 className="m-0 mt-2 truncate text-base font-extrabold text-c3-text">
            {patrol.unidad || patrol.nombre}
          </h3>
          <span className="c3-tabular block truncate text-xs text-c3-text-secondary">
            Placa: {patrol.placa || 'S/N'} · {patrol.nombre}
          </span>
        </div>
        <button
          type="button"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-c3-border bg-c3-surface-subtle text-c3-text-muted transition hover:text-c3-text cursor-pointer"
          onClick={onClose}
          aria-label="Cerrar tarjeta de unidad"
        >
          <X size={14} />
        </button>
      </div>

      {(patrol.velocidadMaximaRegistrada != null ||
        patrol.frenadasBruscasTotales != null ||
        patrol.emergenciasAtendidasHoy != null) && (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-c3-surface-subtle p-2 text-center text-[11px]">
          <div>
            <span className="block text-c3-text-muted">Vel. máx</span>
            <strong className="c3-tabular inline-flex items-center gap-0.5 text-c3-text">
              <Gauge size={11} aria-hidden="true" />
              {patrol.velocidadMaximaRegistrada ?? 0} km/h
            </strong>
          </div>
          <div>
            <span className="block text-c3-text-muted">Frenadas</span>
            <strong className="c3-tabular text-c3-text">
              {patrol.frenadasBruscasTotales ?? 0}
            </strong>
          </div>
          <div>
            <span className="block text-c3-text-muted">Hoy</span>
            <strong className="c3-tabular text-c3-text">
              {patrol.emergenciasAtendidasHoy ?? 0}
            </strong>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-c3-border pt-2.5">
        <C3StatusBadge label={patrol.estado} color={statusColor} />
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onCenter(patrol)}>
            <Navigation size={13} aria-hidden="true" /> Centrar
          </button>
          <SafeRouterLink
            to={`/patrulleros?unidad=${encodeURIComponent(patrol.uid)}`}
            className="btn btn--ghost btn--sm no-underline"
          >
            Ficha <ArrowUpRight size={12} aria-hidden="true" />
          </SafeRouterLink>
        </div>
      </div>
    </div>
  );
};
