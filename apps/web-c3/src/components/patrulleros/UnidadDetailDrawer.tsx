import { Link } from 'react-router-dom';
import {
  Activity,
  Clock3,
  Gauge,
  MapPin,
  Moon,
  Pencil,
  ShieldAlert,
  Sun,
  UserRound,
  WifiOff,
} from 'lucide-react';
import type { Patrullero } from '../../types/Patrullero';
import { C3DetailDrawer, C3ServiceBadge, C3StatusBadge, SafeRouterLink } from '../ui';
import {
  formatTimeAgo,
  getEncargadoRolLabel,
  getUnidadEstadoColor,
  isStaleSignal,
} from './unidadesUtils';

interface UnidadDetailDrawerProps {
  unidad: Patrullero | null;
  canEdit: boolean;
  now: number;
  onClose: () => void;
}

export const UnidadDetailDrawer = ({
  unidad,
  canEdit,
  now,
  onClose,
}: UnidadDetailDrawerProps) => {
  if (!unidad) return null;

  const stale = isStaleSignal(unidad.ultimaActualizacion, now);
  const shouldWarn = stale && unidad.estado !== 'FUERA_DE_SERVICIO';
  const hasGps = Number.isFinite(unidad.latitud) && Number.isFinite(unidad.longitud);

  return (
    <C3DetailDrawer
      open={Boolean(unidad)}
      onClose={onClose}
      title={unidad.unidad || unidad.nombre}
      subtitle={`Placa: ${unidad.placa || 'S/N'} · UID: ${unidad.uid}`}
      headerBadge={
        <>
          <C3ServiceBadge tipo={unidad.tipoServicio} />
          <C3StatusBadge label={unidad.estado} color={getUnidadEstadoColor(unidad.estado)} />
          {shouldWarn && (
            <C3StatusBadge label="Sin señal" color="var(--c3-danger)" icon={<WifiOff size={11} />} />
          )}
          {unidad.estaFueraDeZona && (
            <C3StatusBadge
              label="Fuera de cuadrante"
              color="var(--c3-warning)"
              icon={<ShieldAlert size={11} />}
            />
          )}
        </>
      }
      footer={
        <>
          {hasGps && (
            <SafeRouterLink
              to="/"
              onClick={onClose}
              className="btn btn--ghost btn--sm no-underline"
            >
              <MapPin size={13} aria-hidden="true" /> Ver en Mapa
            </SafeRouterLink>
          )}
          {canEdit && (
            <Link
              to={`/patrulleros/${encodeURIComponent(unidad.uid)}/editar`}
              state={{ unidad }}
              onClick={onClose}
              className="btn btn--primary btn--sm no-underline"
            >
              <Pencil size={13} aria-hidden="true" /> Editar unidad
            </Link>
          )}
        </>
      }
    >
      <div className="space-y-4 text-xs">
        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <UserRound size={13} aria-hidden="true" /> Personal y Turno
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="block text-c3-text-muted">{getEncargadoRolLabel(unidad.tipoServicio)}</span>
              <strong className="text-sm text-c3-text">{unidad.nombre}</strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">CIP / Identificador</span>
              <strong className="c3-tabular font-mono text-sm text-c3-text">
                {unidad.cip && unidad.cip !== '-' ? unidad.cip : '—'}
              </strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">Turno habitual</span>
              <span className="inline-flex items-center gap-1 font-semibold text-c3-text">
                {unidad.turno === 'NOCHE' ? <Moon size={12} /> : <Sun size={12} />}
                {unidad.turno || 'DIA'}
              </span>
            </div>
            <div>
              <span className="block text-c3-text-muted">Cuadrante asignado</span>
              <strong className="font-mono text-c3-text">
                {unidad.cuadranteAsignadoId || 'Sin asignar'}
              </strong>
            </div>
          </div>
        </section>

        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Gauge size={13} aria-hidden="true" /> Telemetría y Desempeño
          </h3>
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-c3-border bg-c3-surface p-2.5 text-center">
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Vel. máx.
              </span>
              <strong className="c3-tabular text-sm text-c3-text">
                {unidad.velocidadMaximaRegistrada ?? 0} km/h
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Frenadas
              </span>
              <strong className="c3-tabular text-sm text-c3-text">
                {unidad.frenadasBruscasTotales ?? 0}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Atenciones hoy
              </span>
              <strong className="c3-tabular text-sm text-c3-accent">
                {unidad.emergenciasAtendidasHoy ?? 0}
              </strong>
            </div>
          </div>
        </section>

        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Activity size={13} aria-hidden="true" /> Posición y Señal GPS
          </h3>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-c3-text-muted">Coordenadas</span>
              <span className="c3-tabular font-mono text-c3-text">
                {hasGps ? `${unidad.latitud.toFixed(6)}, ${unidad.longitud.toFixed(6)}` : 'Sin GPS'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-c3-text-muted">Última actualización</span>
              <span className="c3-tabular inline-flex items-center gap-1 font-semibold text-c3-text">
                <Clock3 size={12} aria-hidden="true" />
                {formatTimeAgo(unidad.ultimaActualizacion, now)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </C3DetailDrawer>
  );
};
