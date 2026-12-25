import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import type { Emergencia } from '../types/Emergencia';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useViewMode } from '../hooks/useViewMode';
import { useAuth } from '../context/AuthContext';
import { extractSafeMediaUrls } from '../core/urlUtils';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import {
  C3Listbox,
  C3Pagination,
  C3ServiceBadge,
  C3StatusBadge,
  C3ViewToggle,
  formatDurationSeconds,
  getEstadoColor,
} from '../components/ui';
import { HistorialCards } from '../components/historial/HistorialCards';
import { HistorialDetailDrawer } from '../components/historial/HistorialDetailDrawer';
import {
  formatTime,
  getPresetRange,
  HISTORIAL_ESTADO_OPTIONS,
  HISTORIAL_SERVICIO_OPTIONS,
  type DatePresetKey,
} from '../components/historial/historialUtils';
import {
  ArrowUpDown,
  BarChart3,
  Download,
  Eye,
  Inbox,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { cn } from '../lib/utils';

const HistorialCharts = lazy(() => import('../components/HistorialCharts'));

export const HistorialPage = () => {
  const { rol } = useAuth();
  const [viewMode, setViewMode] = useViewMode('c3_view_historial', 'lista');

  const [emergencias, setEmergencias] = useState<Emergencia[]>([]);
  const [loading, setLoading] = useState(() => Boolean(rol));
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCharts, setShowCharts] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<Emergencia | null>(null);

  // Rango Firestore (default: últimos 7 días)
  const [activePreset, setActivePreset] = useState<DatePresetKey>('7D');
  const [fechaInicio, setFechaInicio] = useState(() => getPresetRange('7D').inicio);
  const [fechaFin, setFechaFin] = useState(() => getPresetRange('7D').fin);

  // Refinamiento local instantáneo
  const [searchTerm, setSearchTerm] = useState('');
  const [servicioFiltro, setServicioFiltro] = useState('TODOS');
  const [estadoFiltro, setEstadoFiltro] = useState('TODOS');
  const [soloAudio, setSoloAudio] = useState(false);

  const { patrulleros } = usePatrulleros(rol);

  const buildHistorialQuery = useCallback(
    (inicio: string, fin: string) => {
      const startMs = new Date(`${inicio}T00:00:00.000-05:00`).getTime();
      const endMs = new Date(`${fin}T23:59:59.999-05:00`).getTime();

      return rol === 'ADMIN'
        ? query(
            collection(db, 'emergencias'),
            where('timestampMs', '>=', startMs),
            where('timestampMs', '<=', endMs),
            orderBy('timestampMs', 'desc'),
            limit(200)
          )
        : query(
            collection(db, 'emergencias'),
            where('tipo', '==', rol),
            where('timestampMs', '>=', startMs),
            where('timestampMs', '<=', endMs),
            orderBy('timestampMs', 'desc'),
            limit(200)
          );
    },
    [rol]
  );

  const fetchRange = useCallback(
    async (inicio: string, fin: string) => {
      if (!rol) return;
      if (!inicio || !fin || inicio > fin) {
        setErrorMsg('La fecha inicial no puede ser posterior a la fecha final.');
        return;
      }
      setLoading(true);
      setHasSearched(true);
      setErrorMsg(null);
      try {
        const snapshot = await getDocs(buildHistorialQuery(inicio, fin));
        const data = snapshot.docs.map(
          doc => ({ id: doc.id, ...(doc.data() as Record<string, unknown>) }) as Emergencia
        );
        setEmergencias(data);
      } catch (error) {
        setErrorMsg(
          getFriendlyErrorMessage(error, 'No se pudo cargar el historial de emergencias.')
        );
      } finally {
        setLoading(false);
      }
    },
    [rol, buildHistorialQuery]
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fechaInicio || !fechaFin || fechaInicio > fechaFin) {
      setErrorMsg('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }
    await fetchRange(fechaInicio, fechaFin);
  };

  const applyPreset = (preset: 'HOY' | '7D' | '30D') => {
    const range = getPresetRange(preset);
    setActivePreset(preset);
    setFechaInicio(range.inicio);
    setFechaFin(range.fin);
    void fetchRange(range.inicio, range.fin);
  };

  useEffect(() => {
    if (!rol) return;
    let active = true;
    const { inicio, fin } = getPresetRange('7D');
    getDocs(buildHistorialQuery(inicio, fin))
      .then(snapshot => {
        if (!active) return;
        const data = snapshot.docs.map(
          doc => ({ id: doc.id, ...(doc.data() as Record<string, unknown>) }) as Emergencia
        );
        setEmergencias(data);
        setHasSearched(true);
        setErrorMsg(null);
      })
      .catch(error => {
        if (!active) return;
        setErrorMsg(
          getFriendlyErrorMessage(error, 'No se pudo cargar el historial de emergencias.')
        );
        setHasSearched(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rol, buildHistorialQuery]);

  const emergenciasFiltradas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return emergencias.filter(e => {
      if (servicioFiltro !== 'TODOS' && e.tipo !== servicioFiltro) return false;
      if (estadoFiltro !== 'TODOS' && e.estado !== estadoFiltro) return false;
      if (
        soloAudio &&
        extractSafeMediaUrls(e.audioUrl, e.evidenciasAudioUrls, e.evidenciasAudioUrlsCsv)
          .length === 0
      ) {
        return false;
      }
      if (!q) return true;

      const patInfo = patrulleros.find(p => p.uid === e.patrullaAsignadaId);
      const patName = patInfo?.nombre.toLowerCase() ?? e.patrullaAsignadaId?.toLowerCase() ?? '';

      return (
        e.id.toLowerCase().includes(q) ||
        (e.vecinoNombre?.toLowerCase().includes(q) ?? false) ||
        (e.vecinoDni?.toLowerCase().includes(q) ?? false) ||
        (e.vecinoId?.toLowerCase().includes(q) ?? false) ||
        patName.includes(q)
      );
    });
  }, [emergencias, servicioFiltro, estadoFiltro, soloAudio, searchTerm, patrulleros]);

  const stats = useMemo(() => {
    if (emergenciasFiltradas.length === 0) return null;
    let totalDespachoMs = 0;
    let countDespacho = 0;
    let canceladas = 0;

    emergenciasFiltradas.forEach(e => {
      if (e.estado === 'CANCELADA') canceladas++;
      if (e.horaAsignacionMs && e.timestampMs) {
        totalDespachoMs += e.horaAsignacionMs - e.timestampMs;
        countDespacho++;
      }
    });

    const avgDespachoSegundos =
      countDespacho > 0 ? Math.round(totalDespachoMs / countDespacho / 1000) : 0;

    return {
      total: emergenciasFiltradas.length,
      canceladas,
      avgDespachoSegundos,
    };
  }, [emergenciasFiltradas]);

  const hasLocalFilters =
    servicioFiltro !== 'TODOS' ||
    estadoFiltro !== 'TODOS' ||
    soloAudio ||
    searchTerm.trim() !== '';

  const resetLocalFilters = () => {
    setServicioFiltro('TODOS');
    setEstadoFiltro('TODOS');
    setSoloAudio(false);
    setSearchTerm('');
  };

  const columns = useMemo<LegacyColumnDef<Emergencia>[]>(
    () => [
      {
        accessorKey: 'timestampMs',
        header: 'Fecha y ID',
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div>
              <div className="c3-tabular font-medium text-c3-text">{formatTime(e.timestampMs)}</div>
              <div className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                #{e.id.substring(0, 8)}...
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'tipo',
        header: 'Tipo',
        cell: info => <C3ServiceBadge tipo={String(info.getValue() ?? '')} />,
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: info => {
          const estado = String(info.getValue() ?? '');
          return <C3StatusBadge label={estado} color={getEstadoColor(estado)} />;
        },
      },
      {
        id: 'vecino',
        header: 'Vecino',
        accessorFn: row =>
          row.vecinoNombre
            ? `${row.vecinoNombre}${row.vecinoDni ? ` (${row.vecinoDni})` : ''}`
            : row.vecinoId?.substring(0, 10) || '—',
        cell: info => <span className="text-sm text-c3-text">{String(info.getValue())}</span>,
      },
      {
        id: 'patrulla',
        header: 'Patrulla Asignada',
        accessorFn: row => {
          const patInfo = patrulleros.find(p => p.uid === row.patrullaAsignadaId);
          return patInfo ? patInfo.nombre : row.patrullaAsignadaId || '—';
        },
        cell: info => <span className="text-sm text-c3-text">{String(info.getValue())}</span>,
      },
      {
        id: 'evidencia',
        header: 'Evidencia / Ficha',
        enableSorting: false,
        cell: ({ row }) => {
          const e = row.original;
          const audioUrls = extractSafeMediaUrls(
            e.audioUrl,
            e.evidenciasAudioUrls,
            e.evidenciasAudioUrlsCsv
          );
          return (
            <div className="flex items-center gap-2">
              {audioUrls.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {audioUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="c3-audio-link text-xs"
                    >
                      <Volume2 size={14} aria-hidden="true" />{' '}
                      {audioUrls.length === 1 ? 'Escuchar' : `Audio ${idx + 1}`}
                    </a>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-c3-text-muted">—</span>
              )}
              <button
                type="button"
                onClick={() => setSelectedDetail(e)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-c3-border bg-c3-surface text-c3-text-secondary transition hover:bg-c3-surface-subtle hover:text-c3-text cursor-pointer"
                aria-label="Ver ficha histórica"
                title="Ver detalle SLA"
              >
                <Eye size={14} aria-hidden="true" />
              </button>
            </div>
          );
        },
      },
    ],
    [patrulleros]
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
        pageSize: 20,
      },
    },
  });

  const handleExportCsv = () => {
    if (emergenciasFiltradas.length === 0) return;
    const sanitizeCsvCell = (val: string) => {
      const neutralized = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
      return `"${neutralized.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Fecha Reporte',
      'ID',
      'Tipo',
      'Estado',
      'Vecino',
      'Patrulla Asignada',
      'SLA Despacho',
      'Fecha Cierre',
      'Falsa Alarma',
      'Motivo / Observación',
    ];
    const rows = emergenciasFiltradas.map(e => {
      const patInfo = patrulleros.find(p => p.uid === e.patrullaAsignadaId);
      const patDisplay = patInfo ? patInfo.nombre : e.patrullaAsignadaId || '—';
      const vecinoDisplay = e.vecinoNombre
        ? `${e.vecinoNombre}${e.vecinoDni ? ` (${e.vecinoDni})` : ''}`
        : e.vecinoId || '—';
      const slaSeg =
        e.horaAsignacionMs && e.timestampMs
          ? Math.max(0, Math.round((e.horaAsignacionMs - e.timestampMs) / 1000))
          : null;
      const slaText = slaSeg != null ? formatDurationSeconds(slaSeg) : '—';
      const cierreText = e.horaCierreMs ? formatTime(e.horaCierreMs) : '—';
      const falsaText = e.esFalsaAlarma ? 'Sí' : 'No';
      const motivoText = e.motivoCierre || e.motivoEscalamiento || '—';

      return [
        formatTime(e.timestampMs),
        e.id,
        e.tipo,
        e.estado,
        vecinoDisplay,
        patDisplay,
        slaText,
        cierreText,
        falsaText,
        motivoText,
      ]
        .map(sanitizeCsvCell)
        .join(',');
    });
    const csv = [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `historial-c3-${fechaInicio}-a-${fechaFin}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const visibleItems = table.getRowModel().rows.map(r => r.original);
  const selectedPatrullaName = selectedDetail
    ? (patrulleros.find(p => p.uid === selectedDetail.patrullaAsignadaId)?.nombre ??
      selectedDetail.patrullaAsignadaId ??
      '—')
    : '—';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div>
          <h1
            className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
            id="historial-heading"
          >
            Historial de Emergencias
          </h1>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Consulta auditada por rango de fechas, analítica SLA y exportación de registros
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCharts(prev => !prev)}
            aria-expanded={showCharts}
            className={cn(
              'btn btn--sm inline-flex items-center gap-1.5',
              showCharts ? 'btn--primary' : 'btn--ghost'
            )}
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>{showCharts ? 'Ocultar gráficos' : 'Ver gráficos'}</span>
          </button>
          {emergenciasFiltradas.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
            >
              <Download size={15} aria-hidden="true" />
              <span>Exportar CSV</span>
            </button>
          )}
        </div>
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="historial-heading"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-4">
          {/* Panel de consulta y refinamiento */}
          <section className="space-y-3 rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
            <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: 'HOY', label: 'Hoy' },
                    { key: '7D', label: '7 días' },
                    { key: '30D', label: '30 días' },
                  ] as const
                ).map(preset => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => applyPreset(preset.key)}
                    aria-pressed={activePreset === preset.key}
                    className={cn(
                      'btn btn--sm',
                      activePreset === preset.key ? 'btn--primary' : 'btn--ghost'
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="fechaInicio" className="text-[11px] font-bold text-c3-text-secondary">
                  Desde
                </label>
                <input
                  id="fechaInicio"
                  type="date"
                  value={fechaInicio}
                  onChange={e => {
                    setFechaInicio(e.target.value);
                    setActivePreset('CUSTOM');
                  }}
                  className="form-input h-10 rounded-xl border border-c3-border bg-c3-input-bg px-3 py-1.5 text-sm text-c3-text"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="fechaFin" className="text-[11px] font-bold text-c3-text-secondary">
                  Hasta
                </label>
                <input
                  id="fechaFin"
                  type="date"
                  value={fechaFin}
                  onChange={e => {
                    setFechaFin(e.target.value);
                    setActivePreset('CUSTOM');
                  }}
                  className="form-input h-10 rounded-xl border border-c3-border bg-c3-input-bg px-3 py-1.5 text-sm text-c3-text"
                  required
                />
              </div>

              <button type="submit" className="btn btn--primary" disabled={loading}>
                <Search size={15} aria-hidden="true" />
                {loading ? 'Buscando...' : 'Buscar'}
              </button>
            </form>

            {/* Filtros instantáneos sobre resultados cargados */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-c3-border pt-3">
              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-c3-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="form-input h-10 w-full rounded-xl pl-9 text-sm"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Filtrar por vecino, DNI, ID o unidad..."
                  aria-label="Filtrar resultados del historial"
                />
              </div>

              {rol === 'ADMIN' && (
                <div className="w-full sm:w-44">
                  <C3Listbox
                    value={servicioFiltro}
                    onChange={setServicioFiltro}
                    options={HISTORIAL_SERVICIO_OPTIONS}
                    placeholder="Servicio"
                  />
                </div>
              )}

              <div className="w-full sm:w-44">
                <C3Listbox
                  value={estadoFiltro}
                  onChange={setEstadoFiltro}
                  options={HISTORIAL_ESTADO_OPTIONS}
                  placeholder="Estado"
                />
              </div>

              <button
                type="button"
                onClick={() => setSoloAudio(prev => !prev)}
                aria-pressed={soloAudio}
                className={cn(
                  'btn btn--sm',
                  soloAudio
                    ? 'border border-c3-accent bg-c3-accent-soft text-c3-accent'
                    : 'btn--ghost'
                )}
              >
                <Volume2 size={13} aria-hidden="true" />
                Con audio
              </button>

              {hasLocalFilters && (
                <button type="button" onClick={resetLocalFilters} className="btn btn--ghost btn--sm">
                  <RotateCcw size={13} aria-hidden="true" />
                  Limpiar
                </button>
              )}

              <div className="ml-auto flex items-center gap-3">
                <span className="c3-tabular text-xs font-medium text-c3-text-muted">
                  Mostrando <strong className="text-c3-text">{emergenciasFiltradas.length}</strong>{' '}
                  de {emergencias.length}
                </span>
                <C3ViewToggle value={viewMode} onChange={setViewMode} />
              </div>
            </div>
          </section>

          {/* Aviso visible antes de KPIs cuando se alcanza el tope de 200 */}
          {emergencias.length >= 200 && (
            <div
              role="status"
              className="rounded-xl border border-c3-warning/40 bg-c3-warning-bg px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200"
            >
              Mostrando los últimos 200 resultados de Firestore para este rango. Ajuste las fechas
              para consultar un período más acotado.
            </div>
          )}

          {/* KPI Strip */}
          {stats && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  Total Emergencias
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-c3-text">
                  {stats.total}
                </h3>
              </div>
              <div className="rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  Tasa de Cancelación
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {Math.round((stats.canceladas / stats.total) * 100)}%
                </h3>
              </div>
              <div className="rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  SLA Promedio (Despacho)
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-c3-success">
                  {formatDurationSeconds(stats.avgDespachoSegundos)}
                </h3>
              </div>
            </div>
          )}

          {/* Gráficos colapsables */}
          {showCharts && emergenciasFiltradas.length > 0 && (
            <Suspense fallback={null}>
              <HistorialCharts emergencias={emergenciasFiltradas} />
            </Suspense>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
            >
              {errorMsg}
            </div>
          )}

          {loading && !hasSearched ? (
            <p className="text-sm text-c3-text-muted">Cargando historial...</p>
          ) : emergenciasFiltradas.length === 0 && hasSearched ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-c3-border bg-c3-surface px-6 py-12 text-center text-sm text-c3-text-muted shadow-xs">
              <Inbox size={32} aria-hidden="true" className="opacity-60" />
              <span>
                {emergencias.length === 0
                  ? 'No se encontraron emergencias en el rango de fechas seleccionado.'
                  : 'Ningún registro coincide con los filtros locales.'}
              </span>
              {hasLocalFilters && (
                <button
                  type="button"
                  onClick={resetLocalFilters}
                  className="btn btn--ghost btn--sm mt-1"
                >
                  Limpiar filtros locales
                </button>
              )}
            </div>
          ) : viewMode === 'tarjetas' ? (
            <HistorialCards
              emergencias={visibleItems}
              patrulleros={patrulleros}
              onSelectDetail={setSelectedDetail}
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
              <div className="overflow-x-auto">
                <table className="data-table w-full border-collapse">
                  <thead>
                    {table.getHeaderGroups().map(headerGroup => (
                      <tr key={headerGroup.id}>
                        {headerGroup.headers.map(header => {
                          const canSort = header.column.getCanSort();
                          return (
                            <th key={header.id} scope="col">
                              {canSort ? (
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
                          );
                        })}
                      </tr>
                    ))}
                  </thead>
                  <tbody>
                    {table.getRowModel().rows.map(row => (
                      <tr key={row.id}>
                        {row.getVisibleCells().map(cell => (
                          <td key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <C3Pagination
            pageIndex={table.getState().pagination.pageIndex}
            pageCount={table.getPageCount()}
            totalItems={emergenciasFiltradas.length}
            itemLabel="registros"
            canPrevious={table.getCanPreviousPage()}
            canNext={table.getCanNextPage()}
            onPrevious={() => table.previousPage()}
            onNext={() => table.nextPage()}
          />
        </div>
      </div>

      <HistorialDetailDrawer
        emergencia={selectedDetail}
        patrullaNombre={selectedPatrullaName}
        onClose={() => setSelectedDetail(null)}
      />
    </div>
  );
};
