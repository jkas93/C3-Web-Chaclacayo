import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpDown, Pencil } from 'lucide-react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { RolOperador } from '../../types/enums';
import type { OperadorC3 } from '../../types/Usuario';
import { C3Pagination, C3ServiceBadge, C3StatusBadge } from '../ui';
import { cn } from '../../lib/utils';

interface OperadoresTableProps {
  operadores: OperadorC3[];
  currentUserUid?: string;
  togglingUid: string | null;
  onRequestStatusChange: (operador: OperadorC3, nextActivo: boolean) => void;
}

/**
 * Tabla ordenable y paginada de Operadores C3.
 */
export const OperadoresTable = ({
  operadores,
  currentUserUid,
  togglingUid,
  onRequestStatusChange,
}: OperadoresTableProps) => {
  const columns = useMemo<LegacyColumnDef<OperadorC3>[]>(
    () => [
      {
        accessorKey: 'nombre',
        header: 'Nombre',
        cell: ({ row }) => (
          <span className="font-bold text-c3-text">{row.original.nombre}</span>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Correo',
        cell: ({ row }) => (
          <span className="text-sm text-c3-text-secondary">{row.original.email}</span>
        ),
      },
      {
        accessorKey: 'rol',
        header: 'Rol / Servicio',
        cell: ({ row }) => <C3ServiceBadge tipo={row.original.rol} />,
      },
      {
        id: 'estado',
        header: 'Estado',
        accessorFn: row => (row.activo !== false ? 'Activo' : 'Inactivo'),
        cell: ({ row }) => {
          const isActive = row.original.activo !== false;
          return (
            <C3StatusBadge
              label={isActive ? 'Activo' : 'Inactivo'}
              color={isActive ? 'var(--c3-state-success)' : 'var(--c3-danger)'}
            />
          );
        },
      },
      {
        id: 'acciones',
        header: 'Acciones',
        enableSorting: false,
        cell: ({ row }) => {
          const op = row.original;
          const canManage = op.rol !== RolOperador.ADMIN && op.uid !== currentUserUid;
          if (!canManage) {
            return <span className="text-xs text-c3-text-muted">Protegida</span>;
          }
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                to={`/operadores/${encodeURIComponent(op.uid)}/editar`}
                state={{ operador: op }}
                className="btn btn--ghost btn--sm no-underline"
              >
                <Pencil size={13} aria-hidden="true" /> Editar
              </Link>
              <button
                type="button"
                onClick={() => onRequestStatusChange(op, op.activo === false)}
                disabled={togglingUid === op.uid}
                className={
                  op.activo !== false ? 'btn btn--danger btn--sm' : 'btn btn--ghost btn--sm'
                }
              >
                {op.activo !== false ? 'Desactivar' : 'Reactivar'}
              </button>
            </div>
          );
        },
      },
    ],
    [currentUserUid, togglingUid, onRequestStatusChange]
  );

  const table = useLegacyTable({
    data: operadores,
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
              Lista de operadores registrados en el sistema C3 Chaclacayo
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
              {table.getRowModel().rows.map(row => (
                <tr
                  key={row.original.uid}
                  className={cn(row.original.activo === false && 'opacity-70')}
                >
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

      <C3Pagination
        pageIndex={table.getState().pagination.pageIndex}
        pageCount={table.getPageCount()}
        totalItems={operadores.length}
        itemLabel="operadores"
        canPrevious={table.getCanPreviousPage()}
        canNext={table.getCanNextPage()}
        onPrevious={() => table.previousPage()}
        onNext={() => table.nextPage()}
      />
    </div>
  );
};
