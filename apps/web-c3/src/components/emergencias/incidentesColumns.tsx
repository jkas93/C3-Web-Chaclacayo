import type { LegacyColumnDef } from '@tanstack/react-table/legacy';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CircleSlash2,
  Clock3,
  Eye,
  MoreVertical,
  ShieldAlert,
  Volume2,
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
  type C3ListboxOption,
  type C3MenuItemConfig,
} from '../ui';
import { cn } from '../../lib/utils';
import {
  canAssignUnit,
  canCancelIncident,
  canEscalateIncident,
  extractSafeAudioUrls,
  getNextAction,
  getRelativeTime,
  type OperacionEmergencia,
} from './incidentesUtils';

interface CreateIncidentesColumnsArgs {
  patrulleros: Patrullero[];
  unidadMap: Record<string, { nombre: string; tipoServicio: string }>;
  now: number;
  onAssignUnit: (emergenciaId: string, unidadId: string) => void;
  onMarkEnSitio: (emergenciaId: string) => void;
  onOpenOperation: (emergenciaId: string, tipo: OperacionEmergencia) => void;
  onSelectDetail: (id: string) => void;
}

export function createIncidentesColumns({
  patrulleros,
  unidadMap,
  now,
  onAssignUnit,
  onMarkEnSitio,
  onOpenOperation,
  onSelectDetail,
}: CreateIncidentesColumnsArgs): LegacyColumnDef<Emergencia>[] {
  return [
    {
      accessorKey: 'timestampMs',
      header: 'Incidente',
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <C3ServiceBadge tipo={e.tipo} />
              {e.prioridad && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold',
                    e.prioridad === 'P1'
                      ? 'bg-c3-danger-bg text-c3-danger-text'
                      : 'bg-c3-warning-bg text-amber-800 dark:text-amber-200'
                  )}
                >
                  {e.prioridad}
                </span>
              )}
              {(e.estado === EstadoEmergencia.COACCION || e.esCoaccion) && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-c3-coaction-bg px-1.5 py-0.5 text-[10px] font-extrabold text-c3-coaction">
                  <ShieldAlert size={10} aria-hidden="true" /> COACCIÓN
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-c3-text-muted">
              <span className="c3-tabular font-mono">#{e.id.substring(0, 8)}</span>
              <span>·</span>
              <span
                className="inline-flex items-center gap-1"
                title={new Date(e.timestampMs).toLocaleString('es-PE')}
              >
                <Clock3 size={11} aria-hidden="true" />
                {getRelativeTime(e.timestampMs, now)}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'estado',
      header: 'Estado',
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="space-y-1">
            <C3StatusBadge label={e.estado} color={getEstadoColor(e.estado)} />
            {e.requiereEscalamiento && (
              <span className="block text-[10px] font-extrabold uppercase text-c3-danger-text">
                Escalar ahora
              </span>
            )}
            {e.estado === 'DESPACHADA' && e.notificacionDespacho && (
              <small
                role={e.notificacionDespacho === 'ERROR_ENVIO' ? 'alert' : undefined}
                className={cn(
                  'flex items-center gap-1 text-[11px]',
                  e.notificacionDespacho === 'ERROR_ENVIO'
                    ? 'font-semibold text-c3-danger-text'
                    : 'text-c3-text-muted'
                )}
              >
                {e.notificacionDespacho === 'ERROR_ENVIO' && (
                  <AlertTriangle size={11} aria-hidden="true" />
                )}
                {e.notificacionDespacho === 'ERROR_ENVIO'
                  ? 'Fallo FCM · contactar'
                  : e.notificacionDespacho === 'PENDIENTE_ENVIO'
                    ? 'FCM pendiente'
                    : 'Enviada a FCM'}
              </small>
            )}
          </div>
        );
      },
    },
    {
      id: 'vecino',
      header: 'Vecino',
      accessorFn: row =>
        row.vecinoNombre
          ? `${row.vecinoNombre}${row.vecinoDni ? ` (${row.vecinoDni})` : ''}`
          : row.vecinoId?.substring(0, 10) || '—',
      cell: ({ row }) => {
        const e = row.original;
        return (
          <div className="min-w-[140px]">
            <div className="font-semibold text-c3-text">
              {e.vecinoNombre || e.vecinoId?.substring(0, 10) || '—'}
            </div>
            {e.vecinoDni && (
              <div className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                DNI {e.vecinoDni}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'unidad',
      header: 'Unidad',
      enableSorting: false,
      cell: ({ row }) => {
        const e = row.original;
        const unidadInfo = e.patrullaAsignadaId ? unidadMap[e.patrullaAsignadaId] : null;
        const unidadDisplay = unidadInfo ? unidadInfo.nombre : e.patrullaAsignadaId || '—';

        if (canAssignUnit(e)) {
          const unidadesCompatibles = patrulleros.filter(
            p => p.estado === EstadoPatrullero.DISPONIBLE && p.tipoServicio === e.tipo
          );
          const tipoServicioLabel = SERVICIO_CONFIG[e.tipo as TipoEmergencia];
          const listboxOptions: C3ListboxOption[] = unidadesCompatibles.map(p => ({
            value: p.uid,
            label: p.nombre,
            description: '',
          }));

          return (
            <div className="min-w-[170px] max-w-[210px]">
              <C3Listbox
                value=""
                onChange={uid => {
                  if (uid) onAssignUnit(e.id, uid);
                }}
                options={listboxOptions}
                placeholder={
                  unidadesCompatibles.length === 0
                    ? `Sin unidades (${tipoServicioLabel?.label ?? e.tipo})`
                    : 'Asignar unidad...'
                }
                disabled={unidadesCompatibles.length === 0}
              />
            </div>
          );
        }

        return <span className="text-xs font-medium text-c3-text-secondary">{unidadDisplay}</span>;
      },
    },
    {
      id: 'audio',
      header: 'Evidencia',
      enableSorting: false,
      cell: ({ row }) => {
        const e = row.original;
        const audioUrls = extractSafeAudioUrls(e);
        return (
          <div className="flex flex-col gap-1">
            {audioUrls.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {audioUrls.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="c3-audio-link inline-flex items-center gap-1 text-xs font-semibold"
                    aria-label={idx === 0 ? 'Escuchar audio del incidente' : `Escuchar audio ${idx + 1}`}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    {audioUrls.length === 1 ? 'Escuchar' : `Audio ${idx + 1}`}
                  </a>
                ))}
              </div>
            ) : (
              <span aria-label="Sin audio disponible" className="text-xs text-c3-text-disabled">
                —
              </span>
            )}
            {(!Number.isFinite(e.latitud) || !Number.isFinite(e.longitud)) && (
              <span className="text-[10px] font-medium text-c3-text-muted">Sin GPS</span>
            )}
          </div>
        );
      },
    },
    {
      id: 'accion',
      header: 'Acciones',
      enableSorting: false,
      cell: ({ row }) => {
        const e = row.original;
        const nextAction = getNextAction(e.estado);

        const menuItems: C3MenuItemConfig[] = [
          {
            label: 'Ver ficha completa',
            icon: <Eye size={14} />,
            onClick: () => onSelectDetail(e.id),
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
                className="rounded-lg border-none px-2.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:brightness-110 cursor-pointer"
                style={{ backgroundColor: getEstadoColor(nextAction.nextEstado) }}
              >
                {nextAction.label}
              </button>
            ) : e.estado === 'RESUELTA' ? (
              <CheckCircle2 color="var(--c3-success)" size={17} aria-label="Resuelta" />
            ) : e.estado === 'CANCELADA' ? (
              <CircleSlash2 color="var(--c3-text-muted)" size={17} aria-label="Cancelada" />
            ) : null}

            <button
              type="button"
              onClick={() => onSelectDetail(e.id)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-c3-border bg-c3-surface text-c3-text-secondary transition hover:bg-c3-surface-subtle hover:text-c3-text cursor-pointer"
              aria-label="Ver ficha del incidente"
              title="Ver detalle"
            >
              <Eye size={14} aria-hidden="true" />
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
        );
      },
    },
  ];
}
