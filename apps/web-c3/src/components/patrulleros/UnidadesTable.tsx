import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Clock3, Eye, MapPin, Moon, Pencil, Sun, WifiOff } from 'lucide-react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import type { Patrullero } from '../../types/Patrullero';
import { C3Pagination, C3ServiceBadge, C3StatusBadge } from '../ui';
import { cn } from '../../lib/utils';
import {
  formatTimeAgo,
  getUnidadEstadoColor,
  isStaleSignal,
} from './unidadesUtils';

interface UnidadesTableProps {
  unidades: Patrullero[];
  canEdit: boolean;
  now?: number;
  onSelectDetail?: (unidad: Patrullero) => void;
}

export const UnidadesTable = ({
  unidades,
  canEdit,
  now,
  onSelectDetail,
}: UnidadesTableProps) => {
  const columns = useMemo<LegacyColumnDef<Patrullero>[]>(
    () => [
      {
        id: 'unidad',
        header: 'Unidad / Placa',
        accessorFn: row => `${row.unidad || row.nombre} ${row.placa || ''}`,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div>
              <div className="font-bold text-c3-text">{p.unidad || p.nombre}</div>
              <span className="c3-tabular font-mono text-xs text-c3-text-muted">
                Placa: {p.placa || 'S/N'}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'tipoServicio',
        header: 'Servicio',
        cell: ({ row }) => <C3ServiceBadge tipo={row.original.tipoServicio} />,
      },
      {
        accessorKey: 'estado',
        header: 'Estado',
        cell: ({ row }) => {
          const p = row.original;
          const stale = isStaleSignal(p.ultimaActualizacion, now);
          const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <C3StatusBadge label={p.estado} color={getUnidadEstadoColor(p.estado)} />
              {shouldWarn && (
                <C3StatusBadge
                  label="Sin señal"
                  color="var(--c3-danger)"
                  icon={<WifiOff size={11} />}
                />
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'nombre',
        header: 'Encargado',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div>
              <div className="font-medium text-c3-text">{p.nombre}</div>
              {p.cip && p.cip !== '-' && (
                <div className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                  CIP {p.cip}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'ultimaActualizacion',
        header: 'Turno y Señal',
        cell: ({ row }) => {
          const p = row.original;
          const stale = isStaleSignal(p.ultimaActualizacion, now);
          const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
          return (
            <div className="flex flex-col gap-0.5 text-xs">
              <span className="inline-flex items-center gap-1 font-medium text-c3-text-secondary">
                {p.turno === 'NOCHE' ? <Moon size={12} /> : <Sun size={12} />}
                {p.turno || 'DIA'}
                <span className="mx-1 text-c3-border-strong">·</span>
                <Clock3 size={11} aria-hidden="true" />
                <span className={cn(shouldWarn && 'font-bold text-c3-danger-text')}>
                  {formatTimeAgo(p.ultimaActualizacion, now)}
                </span>
              </span>
              <span className="c3-tabular inline-flex items-center gap-1 font-mono text-[11px] text-c3-text-muted">
                <MapPin size={11} aria-hidden="true" />
                {Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
                  ? `${p.latitud.toFixed(4)}, ${p.longitud.toFixed(4)}`
                  : 'Sin GPS'}
              </span>
            </div>
          );
        },
      },
      {
        id: 'acciones',
        header: 'Acciones',
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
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
          );
        },
      },
    ],
    [canEdit, now, onSelectDetail]
  );

  const table = useLegacyTable({
    data: unidades,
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

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
        <div className="overflow-x-auto">
          <table className="data-table w-full border-collapse">
            <caption className="sr-only">
              Listado de unidades móviles registradas en C3 Chaclacayo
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
              {table.getRowModel().rows.map(row => {
                const p = row.original;
                const stale = isStaleSignal(p.ultimaActualizacion, now);
                const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
                return (
                  <tr key={p.uid} className={cn(shouldWarn && 'opacity-85')}>
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <C3Pagination
        pageIndex={table.getState().pagination.pageIndex}
        pageCount={table.getPageCount()}
        totalItems={unidades.length}
        itemLabel="unidades"
        canPrevious={table.getCanPreviousPage()}
        canNext={table.getCanNextPage()}
        onPrevious={() => table.previousPage()}
        onNext={() => table.nextPage()}
      />
    </div>
  );
};
