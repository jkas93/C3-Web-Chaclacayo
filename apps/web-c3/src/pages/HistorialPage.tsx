import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import type { Emergencia } from '../types/Emergencia';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useAuth } from '../context/AuthContext';
import { getSafeMediaUrl } from '../core/urlUtils';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { C3ServiceBadge, formatDurationSeconds, getEstadoBadgeClass } from '../components/ui';
import {
  Search,
  Volume2,
  Download,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  BarChart3,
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

const formatTime = (ms: number) => {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima' });
};

export const HistorialPage = () => {
  const { rol } = useAuth();
  const [emergencias, setEmergencias] = useState<Emergencia[]>([]);
  const [loading, setLoading] = useState(() => Boolean(rol));
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCharts, setShowCharts] = useState(true);

  // Default: last 7 days
  const [fechaInicio, setFechaInicio] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });

  const [fechaFin, setFechaFin] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  const { patrulleros } = usePatrulleros(rol);

  const buildHistorialQuery = useCallback(() => {
    const startMs = new Date(`${fechaInicio}T00:00:00.000-05:00`).getTime();
    const endMs = new Date(`${fechaFin}T23:59:59.999-05:00`).getTime();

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
  }, [rol, fechaInicio, fechaFin]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rol) return;
    setLoading(true);
    setHasSearched(true);
    setErrorMsg(null);
    try {
      const snapshot = await getDocs(buildHistorialQuery());
      const data = snapshot.docs.map(
        doc => ({ id: doc.id, ...(doc.data() as Record<string, unknown>) }) as Emergencia
      );
      setEmergencias(data);
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'No se pudo cargar el historial de emergencias.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!rol) return;
    let active = true;
    getDocs(buildHistorialQuery())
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
        setErrorMsg(getFriendlyErrorMessage(error, 'No se pudo cargar el historial de emergencias.'));
        setHasSearched(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rol]);

  const stats = useMemo(() => {
    if (emergencias.length === 0) return null;
    let totalDespachoMs = 0;
    let countDespacho = 0;
    let canceladas = 0;

    emergencias.forEach(e => {
      if (e.estado === 'CANCELADA') canceladas++;
      if (e.horaAsignacionMs && e.timestampMs) {
        totalDespachoMs += e.horaAsignacionMs - e.timestampMs;
        countDespacho++;
      }
    });

    const avgDespachoSegundos =
      countDespacho > 0 ? Math.round(totalDespachoMs / countDespacho / 1000) : 0;

    return {
      total: emergencias.length,
      canceladas,
      avgDespachoSegundos,
    };
  }, [emergencias]);

  const columns = useMemo<LegacyColumnDef<Emergencia>[]>(
    () => [
      {
        accessorKey: 'timestampMs',
        header: 'Fecha',
        cell: info => (
          <span className="c3-tabular font-medium text-c3-text">
            {formatTime(Number(info.getValue() || 0))}
          </span>
        ),
      },
      {
        accessorKey: 'id',
        header: 'ID',
        cell: info => {
          const val = String(info.getValue() ?? '');
          return (
            <span className="c3-tabular font-mono text-xs text-c3-text-muted">
              {val.substring(0, 8)}...
            </span>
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
          return <span className={getEstadoBadgeClass(estado)}>{estado}</span>;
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
        id: 'audio',
        header: 'Audio',
        enableSorting: false,
        cell: ({ row }) => {
          const safeAudio = getSafeMediaUrl(row.original.audioUrl);
          return safeAudio ? (
            <a href={safeAudio} target="_blank" rel="noreferrer" className="c3-audio-link">
              <Volume2 size={14} aria-hidden="true" /> Escuchar
            </a>
          ) : (
            <span className="text-c3-text-muted">—</span>
          );
        },
      },
    ],
    [patrulleros]
  );

  const table = useLegacyTable({
    data: emergencias,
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

  const handleExportCsv = () => {
    if (emergencias.length === 0) return;
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const headers = ['Fecha', 'ID', 'Tipo', 'Estado', 'Vecino', 'Patrulla Asignada'];
    const rows = emergencias.map(e => {
      const patInfo = patrulleros.find(p => p.uid === e.patrullaAsignadaId);
      const patDisplay = patInfo ? patInfo.nombre : e.patrullaAsignadaId || '—';
      const vecinoDisplay = e.vecinoNombre
        ? `${e.vecinoNombre}${e.vecinoDni ? ` (${e.vecinoDni})` : ''}`
        : e.vecinoId || '—';
      return [
        formatTime(e.timestampMs),
        e.id,
        e.tipo,
        e.estado,
        vecinoDisplay,
        patDisplay,
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `historial-c3-${fechaInicio}-a-${fechaFin}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <h1 className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text" id="historial-heading">
          Historial de Emergencias
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCharts(prev => !prev)}
            className="btn btn--ghost btn--sm inline-flex items-center gap-1.5"
          >
            <BarChart3 size={15} aria-hidden="true" />
            <span>{showCharts ? 'Ocultar gráficos' : 'Ver gráficos'}</span>
          </button>
          {emergencias.length > 0 && (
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

      <div className="c3-page-scroll flex-1 overflow-y-auto p-6" role="region" aria-labelledby="historial-heading">
        <section className="mb-4 flex flex-col gap-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
          <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="fechaInicio" className="text-xs font-bold text-c3-text-secondary">
                Desde
              </label>
              <input
                id="fechaInicio"
                type="date"
                value={fechaInicio}
                onChange={e => setFechaInicio(e.target.value)}
                className="form-input rounded-xl border border-c3-border bg-c3-input-bg px-3 py-2 text-sm text-c3-text"
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="fechaFin" className="text-xs font-bold text-c3-text-secondary">
                Hasta
              </label>
              <input
                id="fechaFin"
                type="date"
                value={fechaFin}
                onChange={e => setFechaFin(e.target.value)}
                className="form-input rounded-xl border border-c3-border bg-c3-input-bg px-3 py-2 text-sm text-c3-text"
                required
              />
            </div>
            <button type="submit" className="btn btn--primary" disabled={loading}>
              <Search size={15} aria-hidden="true" />
              {loading ? 'Buscando...' : 'Buscar'}
            </button>
          </form>

          {stats && (
            <div className="grid grid-cols-1 gap-4 border-t border-c3-border pt-4 sm:grid-cols-3">
              <div className="rounded-xl bg-c3-surface-subtle p-3.5 ring-1 ring-c3-border">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  Total Emergencias
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-c3-text">
                  {stats.total}
                </h3>
              </div>
              <div className="rounded-xl bg-c3-surface-subtle p-3.5 ring-1 ring-c3-border">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  Tasa de Cancelación
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {Math.round((stats.canceladas / stats.total) * 100)}%
                </h3>
              </div>
              <div className="rounded-xl bg-c3-surface-subtle p-3.5 ring-1 ring-c3-border">
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-c3-text-muted">
                  SLA Promedio (Despacho)
                </p>
                <h3 className="c3-tabular m-0 mt-1 text-2xl font-extrabold text-c3-success">
                  {formatDurationSeconds(stats.avgDespachoSegundos)}
                </h3>
              </div>
            </div>
          )}
        </section>

        {showCharts && emergencias.length > 0 && (
          <Suspense fallback={null}>
            <HistorialCharts emergencias={emergencias} />
          </Suspense>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
          >
            {errorMsg}
          </div>
        )}

        {loading && !hasSearched ? (
          <p className="text-sm text-c3-text-muted">Cargando historial...</p>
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
                                className={cn(
                                  'inline-flex items-center gap-1 bg-transparent p-0 font-bold text-inherit cursor-pointer hover:text-c3-accent'
                                )}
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
                  {emergencias.length === 0 && hasSearched && (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-10 text-center text-sm text-c3-text-muted"
                      >
                        No se encontraron emergencias en el rango de fechas seleccionado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {table.getPageCount() > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-c3-border px-4 py-3 text-xs text-c3-text-secondary">
                <span className="c3-tabular">
                  Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount()} ({emergencias.length} registros)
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

            {emergencias.length >= 200 && (
              <p className="m-0 border-t border-c3-border py-3 text-center text-xs text-c3-text-muted">
                Mostrando los últimos 200 resultados. Ajuste las fechas para ver más específicos.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
