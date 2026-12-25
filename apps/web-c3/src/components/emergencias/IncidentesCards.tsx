import {
  Clock3,
  Eye,
  MapPin,
  MoreVertical,
  ShieldAlert,
  UserRound,
  Volume2,
  CheckCircle2,
  CircleSlash2,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import { EstadoEmergencia, EstadoPatrullero, SERVICIO_CONFIG } from '../../types/enums';
import type { TipoEmergencia } from '../../types/enums';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import {
  C3Listbox,
  C3Menu,
  C3ServiceBadge,
  C3StatusBadge,
  getEstadoColor,
} from '../ui';
import type { C3ListboxOption, C3MenuItemConfig } from '../ui';
import { cn } from '../../lib/utils';
import {
  canAssignUnit,
  canCancelIncident,
  canEscalateIncident,
  extractSafeAudioUrls,
  getNextAction,
  getRelativeTime,
  isCriticalIncident,
  type OperacionEmergencia,
} from './incidentesUtils';
import { ESTADOS_EMERGENCIA_TERMINALES } from '../../types/enums';

interface IncidentesCardsProps {
  emergencias: Emergencia[];
  patrulleros: Patrullero[];
  unidadMap: Record<string, { nombre: string; tipoServicio: string }>;
  now?: number;
  onAssignUnit: (emergenciaId: string, unidadId: string) => void;
  onMarkEnSitio: (emergenciaId: string) => void;
  onOpenOperation: (emergenciaId: string, tipo: OperacionEmergencia) => void;
  onSelectDetail: (emergencia: Emergencia) => void;
}

export const IncidentesCards = ({
  emergencias,
  patrulleros,
  unidadMap,
  now,
  onAssignUnit,
  onMarkEnSitio,
  onOpenOperation,
  onSelectDetail,
}: IncidentesCardsProps) => {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {emergencias.map(e => {
        const isCriticalActive =
          !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) && isCriticalIncident(e);
        const accentColor = isCriticalActive
          ? 'var(--c3-coaction)'
          : getEstadoColor(e.estado);
        const nextAction = getNextAction(e.estado);
        const audioUrls = extractSafeAudioUrls(e);
        const unidadInfo = e.patrullaAsignadaId ? unidadMap[e.patrullaAsignadaId] : null;
        const unidadDisplay = unidadInfo ? unidadInfo.nombre : e.patrullaAsignadaId || null;

        const unidadesCompatibles = canAssignUnit(e)
          ? patrulleros.filter(
              p => p.estado === EstadoPatrullero.DISPONIBLE && p.tipoServicio === e.tipo
            )
          : [];
        const tipoLabel = SERVICIO_CONFIG[e.tipo as TipoEmergencia]?.label ?? e.tipo;
        const listboxOptions: C3ListboxOption[] = unidadesCompatibles.map(p => ({
          value: p.uid,
          label: p.nombre,
        }));

        const menuItems: C3MenuItemConfig[] = [
          {
            label: 'Ver ficha completa',
            icon: <Eye size={14} />,
            onClick: () => onSelectDetail(e),
          },
          ...(canEscalateIncident(e)
            ? [
                {
                  label: 'Escalar a central externa',
                  icon: <ArrowUpRight size={14} />,
                  onClick: () => onOpenOperation(e.id, 'ESCALAR'),
                },
              ]
            : []),
          ...(canCancelIncident(e.estado)
            ? [
                {
                  label: 'Cancelar / Falsa alarma',
                  icon: <CircleSlash2 size={14} />,
                  danger: true,
                  dividerBefore: true,
                  onClick: () => onOpenOperation(e.id, 'CANCELAR'),
                },
              ]
            : []),
        ];

        return (
          <article
            key={e.id}
            className={cn(
              'flex flex-col justify-between gap-3 rounded-2xl border border-c3-border border-l-4 bg-c3-surface p-4 shadow-xs transition hover:shadow-md',
              isCriticalActive && 'ring-1 ring-c3-coaction/40 bg-c3-coaction-bg/30',
              e.requiereEscalamiento && 'outline-2 outline-c3-danger'
            )}
            style={{ borderLeftColor: accentColor }}
          >
            <div className="space-y-2.5">
              {/* Top Row: Badges + Time */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <C3ServiceBadge tipo={e.tipo} />
                  {e.prioridad && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase',
                        e.prioridad === 'P1'
                          ? 'bg-c3-danger-bg text-c3-danger-text'
                          : 'bg-c3-warning-bg text-amber-800 dark:text-amber-200'
                      )}
                    >
                      {e.prioridad}
                    </span>
                  )}
                  {(e.estado === EstadoEmergencia.COACCION || e.esCoaccion) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-c3-coaction-bg px-2 py-0.5 text-[10px] font-extrabold text-c3-coaction">
                      <ShieldAlert size={11} aria-hidden="true" /> COACCIÓN
                    </span>
                  )}
                </div>

                <C3StatusBadge label={e.estado} color={getEstadoColor(e.estado)} />
              </div>

              {/* Vecino + Time */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-c3-text">
                    <UserRound size={14} className="shrink-0 text-c3-text-muted" aria-hidden="true" />
                    <span className="truncate">
                      {e.vecinoNombre || e.vecinoId?.substring(0, 12) || 'Vecino sin nombre'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-c3-text-muted">
                    {e.vecinoDni && <span>DNI {e.vecinoDni}</span>}
                    <span>#{e.id.substring(0, 8)}</span>
                  </div>
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-c3-text-secondary"
                  title={new Date(e.timestampMs).toLocaleString('es-PE')}
                >
                  <Clock3 size={12} aria-hidden="true" />
                  {getRelativeTime(e.timestampMs, now)}
                </span>
              </div>

              {/* Dispatch / Unit assignment */}
              {canAssignUnit(e) ? (
                <div className="pt-0.5">
                  <C3Listbox
                    value=""
                    onChange={uid => {
                      if (uid) onAssignUnit(e.id, uid);
                    }}
                    options={listboxOptions}
                    placeholder={
                      unidadesCompatibles.length === 0
                        ? `Sin unidades de ${tipoLabel}`
                        : 'Asignar unidad disponible...'
                    }
                    disabled={unidadesCompatibles.length === 0}
                  />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-c3-surface-subtle px-3 py-2 text-xs">
                  <span className="text-c3-text-muted">Unidad:</span>
                  <span className="font-semibold text-c3-text">
                    {unidadDisplay || 'Sin asignar'}
                  </span>
                </div>
              )}

              {/* Alerts / Evidence chips */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="c3-tabular inline-flex items-center gap-1 rounded-lg bg-c3-surface-subtle px-2 py-1 font-mono text-[11px] text-c3-text-secondary">
                  <MapPin size={12} aria-hidden="true" />
                  {Number.isFinite(e.latitud) && Number.isFinite(e.longitud)
                    ? `${e.latitud.toFixed(4)}, ${e.longitud.toFixed(4)}`
                    : 'Sin GPS'}
                </span>

                {audioUrls.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="c3-audio-link inline-flex items-center gap-1 rounded-lg bg-c3-accent-soft px-2 py-1 text-[11px] font-bold text-c3-accent no-underline"
                    aria-label={idx === 0 ? 'Escuchar audio del incidente' : `Escuchar audio ${idx + 1}`}
                  >
                    <Volume2 size={13} aria-hidden="true" />
                    {audioUrls.length === 1 ? 'Escuchar' : `Audio ${idx + 1}`}
                  </a>
                ))}

                {e.estado === 'DESPACHADA' && e.notificacionDespacho === 'ERROR_ENVIO' && (
                  <span
                    role="alert"
                    className="inline-flex items-center gap-1 rounded-lg bg-c3-danger-bg px-2 py-1 text-[11px] font-semibold text-c3-danger-text"
                  >
                    <AlertTriangle size={12} aria-hidden="true" /> Fallo FCM
                  </span>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-between gap-2 border-t border-c3-border pt-2.5">
              <div className="flex items-center gap-1.5">
                {nextAction ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (nextAction.nextEstado === EstadoEmergencia.EN_SITIO) {
                        onMarkEnSitio(e.id);
                      } else {
                        onOpenOperation(e.id, 'RESOLVER');
                      }
                    }}
                    className="rounded-lg border-none px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:brightness-110 cursor-pointer"
                    style={{ backgroundColor: getEstadoColor(nextAction.nextEstado) }}
                  >
                    {nextAction.label}
                  </button>
                ) : e.estado === 'RESUELTA' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-c3-success">
                    <CheckCircle2 size={15} aria-hidden="true" /> Resuelta
                  </span>
                ) : e.estado === 'CANCELADA' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-c3-text-muted">
                    <CircleSlash2 size={15} aria-hidden="true" /> Cancelada
                  </span>
                ) : null}

                {e.requiereEscalamiento && canEscalateIncident(e) && (
                  <button
                    type="button"
                    onClick={() => onOpenOperation(e.id, 'ESCALAR')}
                    className="btn btn--sm border border-amber-500/40 bg-c3-warning-bg text-amber-800 dark:text-amber-200"
                  >
                    Escalar ahora
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectDetail(e)}
                  className="btn btn--ghost btn--sm"
                >
                  <Eye size={13} aria-hidden="true" /> Detalle
                </button>
                <C3Menu
                  trigger={
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-c3-border bg-c3-surface text-c3-text-secondary hover:bg-c3-surface-subtle">
                      <MoreVertical size={14} aria-hidden="true" />
                    </span>
                  }
                  triggerAriaLabel="Más acciones del incidente"
                  items={menuItems}
                />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};
