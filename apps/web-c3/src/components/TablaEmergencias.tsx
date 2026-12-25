import { useState, useMemo, useCallback } from 'react';
import type { FormEvent } from 'react';
import { useEmergencias } from '../hooks/useEmergencias';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import {
  EstadoEmergencia,
  EstadoPatrullero,
  ESTADOS_EMERGENCIA_TERMINALES,
  SERVICIO_CONFIG,
} from '../types/enums';
import type { TipoEmergencia } from '../types/enums';
import type { Emergencia } from '../types/Emergencia';
import {
  C3Tabs,
  C3Listbox,
  C3Combobox,
  C3Dialog,
  C3StatusBadge,
  C3ServiceBadge,
  getEstadoColor,
} from './ui';
import type { C3TabItem, C3ListboxOption } from './ui';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleSlash2,
  Inbox,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { getSafeMediaUrl } from '../core/urlUtils';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { cn } from '../lib/utils';

const gestionarEmergencia = httpsCallable(functions, 'gestionarEmergencia');

type OperacionEmergencia = 'RESOLVER' | 'CANCELAR' | 'ESCALAR';

const OPERACION_CONFIG: Record<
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

const FILTROS_KEYS = [
  'TODAS',
  'PENDIENTE',
  'PENDIENTE_SIN_UNIDAD',
  'COACCION',
  'DESPACHADA',
  'EN_SITIO',
  'ESCALADA',
  'RESUELTA',
  'CANCELADA',
] as const;
type FiltroKey = (typeof FILTROS_KEYS)[number];

const FILTRO_LABELS: Record<FiltroKey, string> = {
  PENDIENTE_SIN_UNIDAD: 'Sin unidad',
  ESCALADA: 'Escaladas',
  TODAS: 'Todas',
  PENDIENTE: 'Pendientes',
  COACCION: 'Coacción',
  DESPACHADA: 'Despachadas',
  EN_SITIO: 'En Sitio',
  RESUELTA: 'Resueltas',
  CANCELADA: 'Canceladas',
};

const getPrioridadEstado = (estado: string, prioridad?: string, esCoaccion?: boolean) => {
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

const getRelativeTime = (ms: number) => {
  if (!ms) return '—';
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'hace instantes';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return new Date(ms).toLocaleDateString('es-PE');
};

const getNextAction = (estado: string): { label: string; nextEstado: string } | null => {
  switch (estado) {
    case 'DESPACHADA':
      return { label: 'En Sitio', nextEstado: EstadoEmergencia.EN_SITIO };
    case 'EN_SITIO':
      return { label: 'Resolver', nextEstado: EstadoEmergencia.RESUELTA };
    default:
      return null;
  }
};

export const TablaEmergencias = () => {
  const { rol } = useAuth();
  const { emergencias, loading, error: emergenciasError } = useEmergencias(rol);
  const { patrulleros } = usePatrulleros(rol);
  const { showToast } = useToast();

  const [filtroIndex, setFiltroIndex] = useState(0);
  const [searchValue, setSearchValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [operacion, setOperacion] = useState<{
    emergenciaId: string;
    tipo: OperacionEmergencia;
  } | null>(null);
  const [motivoOperacion, setMotivoOperacion] = useState('');
  const [esFalsaAlarma, setEsFalsaAlarma] = useState(false);
  const [operacionError, setOperacionError] = useState('');
  const [operacionEnCurso, setOperacionEnCurso] = useState(false);

  const marcarEnSitio = useCallback(
    async (emergenciaId: string) => {
      try {
        await gestionarEmergencia({ emergenciaId, accion: 'MARCAR_EN_SITIO' });
        showToast('Unidad marcada en sitio.', 'success');
      } catch (err) {
        showToast(getFriendlyErrorMessage(err, 'No se pudo actualizar la emergencia.'), 'error');
      }
    },
    [showToast]
  );

  const asignarManualmente = useCallback(
    async (emergenciaId: string, unidadId: string) => {
      try {
        await gestionarEmergencia({ emergenciaId, accion: 'ASIGNAR', unidadId });
        showToast('Unidad asignada correctamente.', 'success');
      } catch (err) {
        showToast(getFriendlyErrorMessage(err, 'No se pudo asignar la unidad.'), 'error');
      }
    },
    [showToast]
  );

  const abrirOperacion = useCallback((emergenciaId: string, tipo: OperacionEmergencia) => {
    setOperacion({ emergenciaId, tipo });
    setMotivoOperacion('');
    setEsFalsaAlarma(false);
    setOperacionError('');
  }, []);

  const cerrarOperacion = () => {
    if (operacionEnCurso) return;
    setOperacion(null);
    setMotivoOperacion('');
    setEsFalsaAlarma(false);
    setOperacionError('');
  };

  const ejecutarOperacion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!operacion) return;

    const motivo = motivoOperacion.trim();
    if (motivo.length < 5) {
      setOperacionError('Registre un motivo de al menos 5 caracteres.');
      return;
    }

    const accion =
      operacion.tipo === 'CANCELAR' && esFalsaAlarma ? 'FALSA_ALARMA' : operacion.tipo;

    setOperacionEnCurso(true);
    setOperacionError('');
    try {
      await gestionarEmergencia({ emergenciaId: operacion.emergenciaId, accion, motivo });
      setOperacion(null);
      setMotivoOperacion('');
      setEsFalsaAlarma(false);
      showToast('Operación registrada en auditoría.', 'success');
    } catch (err) {
      setOperacionError(getFriendlyErrorMessage(err, 'No se pudo completar la operación.'));
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const filtroActivo: FiltroKey = FILTROS_KEYS[filtroIndex];

  const unidadMap = useMemo(() => {
    const map: Record<string, { nombre: string; tipoServicio: string }> = {};
    patrulleros.forEach(p => {
      map[p.uid] = { nombre: p.nombre, tipoServicio: p.tipoServicio };
    });
    return map;
  }, [patrulleros]);

  const searchOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string; subLabel?: string }[] = [];
    emergencias.forEach(e => {
      if (e.vecinoNombre && !seen.has(e.vecinoId ?? e.vecinoNombre)) {
        seen.add(e.vecinoId ?? e.vecinoNombre);
        opts.push({
          value: e.vecinoId ?? e.vecinoNombre,
          label: e.vecinoNombre,
          subLabel: e.vecinoDni ?? undefined,
        });
      }
    });
    return opts;
  }, [emergencias]);

  const emergenciasFiltradas = useMemo(() => {
    let result = emergencias;

    if (filtroActivo !== 'TODAS') {
      result = result.filter(e => e.estado === filtroActivo);
    }

    const activeSearch = (searchValue || searchQuery).trim().toLowerCase();
    if (activeSearch !== '') {
      result = result.filter(
        e =>
          (e.vecinoNombre && e.vecinoNombre.toLowerCase().includes(activeSearch)) ||
          (e.vecinoDni && e.vecinoDni.includes(activeSearch)) ||
          (e.vecinoId && e.vecinoId.toLowerCase().includes(activeSearch)) ||
          e.id.toLowerCase().includes(activeSearch)
      );
    }

    return [...result].sort((a, b) => {
      const pA = getPrioridadEstado(a.estado, a.prioridad, a.esCoaccion);
      const pB = getPrioridadEstado(b.estado, b.prioridad, b.esCoaccion);
      if (pA !== pB) return pA - pB;
      return b.timestampMs - a.timestampMs;
    });
  }, [emergencias, filtroActivo, searchValue, searchQuery]);

  const tabs: C3TabItem[] = FILTROS_KEYS.map(key => ({
    key,
    label: FILTRO_LABELS[key],
    count:
      key === 'TODAS' ? emergencias.length : emergencias.filter(e => e.estado === key).length,
  }));

  const columns = useMemo<LegacyColumnDef<Emergencia>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'ID',
        cell: ({ row }) => (
          <span className="c3-tabular font-mono text-xs text-c3-text-muted">
            {row.original.id.substring(0, 8)}...
          </span>
        ),
      },
      {
        accessorKey: 'tipo',
        header: 'Servicio',
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div>
              <C3ServiceBadge tipo={e.tipo} />
              {e.prioridad && (
                <span
                  className={cn(
                    'mt-1 block text-[11px] font-extrabold',
                    e.prioridad === 'P1'
                      ? 'text-c3-danger-text'
                      : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {e.prioridad} {e.requiereEscalamiento ? '• ESCALAR AHORA' : ''}
                </span>
              )}
              {e.estado === EstadoEmergencia.COACCION && (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-c3-coaction">
                  <ShieldAlert size={12} aria-hidden="true" /> COACCIÓN
                </span>
              )}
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
            <div>
              <C3StatusBadge label={e.estado} color={getEstadoColor(e.estado)} />
              {e.estado === 'DESPACHADA' && e.notificacionDespacho && (
                <small
                  role={e.notificacionDespacho === 'ERROR_ENVIO' ? 'alert' : undefined}
                  className={cn(
                    'mt-1 block text-[11px]',
                    e.notificacionDespacho === 'ERROR_ENVIO'
                      ? 'font-semibold text-c3-danger-text'
                      : 'text-c3-text-muted'
                  )}
                >
                  {e.notificacionDespacho === 'ERROR_ENVIO'
                    ? 'No se pudo notificar. Central: contactar a la unidad.'
                    : e.notificacionDespacho === 'PENDIENTE_ENVIO'
                      ? 'Notificación pendiente; recepción no confirmada.'
                      : 'Enviada a FCM; recepción no confirmada.'}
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
        cell: info => (
          <span className="text-sm font-medium text-c3-text">{String(info.getValue())}</span>
        ),
      },
      {
        id: 'unidad',
        header: 'Unidad Asignada',
        enableSorting: false,
        cell: ({ row }) => {
          const e = row.original;
          const unidadInfo = e.patrullaAsignadaId ? unidadMap[e.patrullaAsignadaId] : null;
          const unidadDisplay = unidadInfo ? unidadInfo.nombre : e.patrullaAsignadaId || '—';

          if (
            ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'].includes(e.estado) &&
            !e.patrullaAsignadaId
          ) {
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
              <div className="min-w-[170px]">
                <C3Listbox
                  value=""
                  onChange={uid => {
                    if (uid) void asignarManualmente(e.id, uid);
                  }}
                  options={listboxOptions}
                  placeholder={
                    unidadesCompatibles.length === 0
                      ? `Sin unidades de ${tipoServicioLabel?.label ?? e.tipo}`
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
        accessorKey: 'timestampMs',
        header: 'Tiempo',
        cell: ({ row }) => (
          <span
            className="text-xs text-c3-text-secondary"
            title={new Date(row.original.timestampMs).toLocaleString('es-PE')}
          >
            {getRelativeTime(row.original.timestampMs)}
          </span>
        ),
      },
      {
        id: 'coordenadas',
        header: 'Coordenadas',
        enableSorting: false,
        cell: ({ row }) => {
          const e = row.original;
          return (
            <span className="c3-tabular font-mono text-xs text-c3-text-muted">
              {Number.isFinite(e.latitud) && Number.isFinite(e.longitud)
                ? `${e.latitud.toFixed(4)}, ${e.longitud.toFixed(4)}`
                : 'Sin GPS'}
            </span>
          );
        },
      },
      {
        id: 'audio',
        header: 'Audio',
        enableSorting: false,
        cell: ({ row }) => {
          const safeAudioUrl = getSafeMediaUrl(row.original.audioUrl);
          return safeAudioUrl ? (
            <a
              href={safeAudioUrl}
              target="_blank"
              rel="noreferrer"
              className="c3-audio-link"
              aria-label="Escuchar audio del incidente"
            >
              <Volume2 size={15} aria-hidden="true" /> Escuchar
            </a>
          ) : (
            <span aria-label="Sin audio disponible" className="text-c3-text-disabled">
              —
            </span>
          );
        },
      },
      {
        id: 'accion',
        header: 'Acción',
        enableSorting: false,
        cell: ({ row }) => {
          const e = row.original;
          const nextAction = getNextAction(e.estado);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              {nextAction ? (
                <button
                  type="button"
                  onClick={() => {
                    if (nextAction.nextEstado === EstadoEmergencia.EN_SITIO) {
                      void marcarEnSitio(e.id);
                    } else {
                      abrirOperacion(e.id, 'RESOLVER');
                    }
                  }}
                  className="rounded-lg border-none px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:brightness-110 cursor-pointer"
                  style={{ backgroundColor: getEstadoColor(nextAction.nextEstado) }}
                >
                  {nextAction.label}
                </button>
              ) : e.estado === 'RESUELTA' ? (
                <CheckCircle2 color="var(--c3-success)" size={18} aria-label="Resuelta" />
              ) : e.estado === 'CANCELADA' ? (
                <CircleSlash2 color="var(--c3-text-muted)" size={18} aria-label="Cancelada" />
              ) : null}

              {[
                'PENDIENTE',
                'PENDIENTE_SIN_UNIDAD',
                'COACCION',
                'DESPACHADA',
                'EN_SITIO',
                'ESCALADA',
              ].includes(e.estado) && (
                <button
                  type="button"
                  onClick={() => abrirOperacion(e.id, 'CANCELAR')}
                  className="btn btn--ghost btn--sm"
                >
                  Cancelar
                </button>
              )}
              {['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'COACCION'].includes(e.estado) &&
                !e.patrullaAsignadaId && (
                  <button
                    type="button"
                    onClick={() => abrirOperacion(e.id, 'ESCALAR')}
                    className="btn btn--sm border border-amber-500/40 bg-c3-warning-bg text-amber-800 dark:text-amber-200"
                  >
                    Escalar
                  </button>
                )}
            </div>
          );
        },
      },
    ],
    [patrulleros, unidadMap, asignarManualmente, marcarEnSitio, abrirOperacion]
  );

  const table = useLegacyTable({
    data: emergenciasFiltradas,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: 25,
      },
    },
  });

  if (loading) {
    return (
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="c3-skeleton-pill" />
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface">
          <table className="data-table opacity-50">
            <thead>
              <tr>
                <th>ID</th>
                <th>Servicio</th>
                <th>Estado</th>
                <th>Vecino</th>
                <th>Unidad</th>
                <th>Fecha</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map(i => (
                <tr key={i}>
                  <td colSpan={6}>
                    <div className="c3-skeleton-row" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="c3-incidents-table space-y-4" role="region" aria-label="Tabla de emergencias">
      {emergenciasError && (
        <div
          role="alert"
          className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
        >
          {emergenciasError}
        </div>
      )}

      {/* Barra de filtros (C3Tabs) + búsqueda (C3Combobox) */}
      <div className="c3-table-toolbar flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface p-3.5 shadow-xs">
        <C3Tabs tabs={tabs} selectedIndex={filtroIndex} onChange={setFiltroIndex} filterMode />

        <div className="c3-table-search w-full sm:w-72">
          <C3Combobox
            value={searchValue}
            onChange={val => {
              setSearchValue(val);
              if (!val) setSearchQuery('');
            }}
            onQueryChange={setSearchQuery}
            options={searchOptions}
            placeholder="Buscar vecino, DNI o ID..."
            filterFn={(query, opt) =>
              opt.label.toLowerCase().includes(query.toLowerCase()) ||
              (opt.subLabel?.toLowerCase().includes(query.toLowerCase()) ?? false) ||
              opt.value.toLowerCase().includes(query.toLowerCase())
            }
            displayValue={val => {
              const opt = searchOptions.find(o => o.value === val);
              return opt?.label ?? val;
            }}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
        <div className="overflow-x-auto">
          <table className="data-table w-full border-collapse" aria-describedby="emergencias-caption">
            <caption id="emergencias-caption" className="sr-only">
              Registro de emergencias activas y resueltas del distrito de Chaclacayo
            </caption>
            <thead>
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <th key={header.id} scope="col">
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 bg-transparent p-0 font-bold text-inherit cursor-pointer hover:text-c3-accent"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown size={13} className="opacity-60" aria-hidden="true" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row, index) => {
                const e = row.original;
                const isCriticalActive =
                  !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) &&
                  (e.estado === EstadoEmergencia.COACCION ||
                    e.esCoaccion === true ||
                    e.prioridad === 'P1');

                return (
                  <tr
                    key={e.id}
                    className={cn('animated-row', isCriticalActive && 'row--coaccion')}
                    style={{
                      animationDelay: `${Math.min(index, 12) * 0.03}s`,
                      outline: e.requiereEscalamiento ? '2px solid #C62828' : undefined,
                    }}
                  >
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })}
              {emergenciasFiltradas.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-14 text-center text-sm text-c3-text-muted">
                    <div className="flex flex-col items-center gap-2">
                      <Inbox size={34} aria-hidden="true" className="opacity-60" />
                      <span>
                        {filtroActivo === 'TODAS' && searchValue === '' && searchQuery === ''
                          ? 'Sin emergencias registradas.'
                          : 'No se encontraron emergencias con los filtros actuales.'}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {table.getPageCount() > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-c3-border px-4 py-3 text-xs text-c3-text-secondary">
            <span className="c3-tabular">
              Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount()} (
              {emergenciasFiltradas.length} incidentes)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
                className="btn btn--ghost btn--sm"
              >
                <ChevronLeft size={14} aria-hidden="true" /> Anterior
              </button>
              <button
                type="button"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
                className="btn btn--ghost btn--sm"
              >
                Siguiente <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      <C3Dialog
        open={operacion !== null}
        onClose={cerrarOperacion}
        title={operacion ? OPERACION_CONFIG[operacion.tipo].titulo : undefined}
        maxWidth="560px"
      >
        {operacion && (
          <form onSubmit={ejecutarOperacion}>
            <p id="operacion-emergencia-ayuda" className="mt-0 text-sm text-c3-text-muted">
              {OPERACION_CONFIG[operacion.tipo].ayuda}
            </p>

            {operacionError && (
              <div
                role="alert"
                className="mb-3.5 rounded-xl border border-c3-danger bg-c3-danger-bg px-3 py-2.5 text-sm text-c3-danger-text"
              >
                {operacionError}
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="operacion-emergencia-motivo">
                {OPERACION_CONFIG[operacion.tipo].etiqueta}
              </label>
              <textarea
                id="operacion-emergencia-motivo"
                className="form-input resize-y"
                rows={4}
                minLength={5}
                maxLength={500}
                value={motivoOperacion}
                onChange={event => setMotivoOperacion(event.target.value)}
                aria-describedby="operacion-emergencia-ayuda"
                required
                autoFocus
                disabled={operacionEnCurso}
              />
              <small className="text-xs text-c3-text-muted">
                {motivoOperacion.trim().length}/500 caracteres
              </small>
            </div>

            {operacion.tipo === 'CANCELAR' && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-c3-text">
                <input
                  type="checkbox"
                  checked={esFalsaAlarma}
                  onChange={event => setEsFalsaAlarma(event.target.checked)}
                  disabled={operacionEnCurso}
                />
                Declarar como falsa alarma
              </label>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={cerrarOperacion}
                disabled={operacionEnCurso}
              >
                Volver
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                disabled={operacionEnCurso || motivoOperacion.trim().length < 5}
              >
                {operacionEnCurso ? 'Procesando...' : 'Confirmar operación'}
              </button>
            </div>
          </form>
        )}
      </C3Dialog>
    </div>
  );
};
