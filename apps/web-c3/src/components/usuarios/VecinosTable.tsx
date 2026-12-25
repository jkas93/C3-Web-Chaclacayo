import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Eye,
  KeyRound,
  MoreVertical,
  Pencil,
  Phone,
  RotateCcw,
  Smartphone,
  UserX,
} from 'lucide-react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import type { Usuario } from '../../types/Usuario';
import { C3Menu, C3Pagination, C3StatusBadge } from '../ui';
import type { C3MenuItemConfig } from '../ui';
import { cn } from '../../lib/utils';
import { formatRegistroDate, getInitials } from './vecinosUtils';

interface VecinosTableProps {
  vecinos: Usuario[];
  isAdmin: boolean;
  provisioningDni: string | null;
  deactivatingDni: string | null;
  onSelectDetail: (vecino: Usuario) => void;
  onOpenProvision: (dni: string) => void;
  onOpenDeactivate: (dni: string) => void;
  onOpenResetDevice: (dni: string) => void;
}

export const VecinosTable = ({
  vecinos,
  isAdmin,
  provisioningDni,
  deactivatingDni,
  onSelectDetail,
  onOpenProvision,
  onOpenDeactivate,
  onOpenResetDevice,
}: VecinosTableProps) => {
  const columns = useMemo<LegacyColumnDef<Usuario>[]>(
    () => [
      {
        accessorKey: 'nombre',
        header: 'Vecino',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-c3-accent-soft text-xs font-extrabold text-c3-accent"
                aria-hidden="true"
              >
                {getInitials(u.nombre)}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-semibold text-c3-text">
                  <span className="truncate">{u.nombre}</span>
                  {u.activo === false && (
                    <span className="rounded-md bg-c3-danger-bg px-1.5 py-0.5 text-[10px] font-bold text-c3-danger-text">
                      Inactivo
                    </span>
                  )}
                </div>
                <div className="c3-tabular font-mono text-xs text-c3-text-muted">DNI {u.dni}</div>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'telefono',
        header: 'Contacto y Dirección',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div>
              <div className="c3-tabular font-mono text-xs font-semibold text-c3-text">
                {u.telefono}
              </div>
              <div
                className="max-w-[240px] truncate text-xs text-c3-text-secondary"
                title={u.direccion}
              >
                {u.direccion}
              </div>
            </div>
          );
        },
      },
      {
        id: 'emergencia',
        header: 'Emergencia',
        accessorFn: row => row.contactoEmergenciaNombre || '',
        cell: ({ row }) => {
          const u = row.original;
          return u.contactoEmergenciaNombre ? (
            <div className="text-xs">
              <div className="flex items-center gap-1 font-medium text-c3-text">
                <Phone size={11} className="shrink-0 text-c3-text-muted" aria-hidden="true" />
                <span className="max-w-[160px] truncate">{u.contactoEmergenciaNombre}</span>
              </div>
              {u.contactoEmergenciaTelefono && (
                <div className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                  {u.contactoEmergenciaTelefono}
                </div>
              )}
            </div>
          ) : (
            <span className="text-xs text-c3-text-muted">—</span>
          );
        },
      },
      {
        accessorKey: 'creadoEnMs',
        header: 'Dispositivo y Registro',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              {u.deviceId ? (
                <C3StatusBadge
                  label={`Vinculado · ${u.deviceId.slice(0, 8)}`}
                  color="var(--c3-state-success)"
                  icon={<Smartphone size={11} />}
                />
              ) : (
                <C3StatusBadge label="Sin vincular" color="var(--c3-state-en-route)" />
              )}
              <span className="c3-tabular text-[11px] text-c3-text-muted">
                Alta: {formatRegistroDate(u.creadoEnMs)}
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
          const u = row.original;
          const menuItems: C3MenuItemConfig[] = [
            {
              label: 'Ver ficha completa',
              icon: <Eye size={14} />,
              onClick: () => onSelectDetail(u),
            },
            ...(isAdmin
              ? [
                  {
                    label:
                      provisioningDni === u.dni
                        ? 'Procesando clave...'
                        : 'Crear clave temporal',
                    icon: <KeyRound size={14} />,
                    disabled: provisioningDni === u.dni,
                    onClick: () => onOpenProvision(u.dni),
                  },
                  ...(u.deviceId
                    ? [
                        {
                          label: 'Liberar dispositivo',
                          icon: <RotateCcw size={14} />,
                          onClick: () => onOpenResetDevice(u.dni),
                        },
                      ]
                    : []),
                  ...(u.activo !== false
                    ? [
                        {
                          label:
                            deactivatingDni === u.dni
                              ? 'Desactivando...'
                              : 'Desactivar vecino',
                          icon: <UserX size={14} />,
                          danger: true,
                          dividerBefore: true,
                          disabled: deactivatingDni === u.dni,
                          onClick: () => onOpenDeactivate(u.dni),
                        },
                      ]
                    : []),
                ]
              : []),
          ];

          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectDetail(u)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-c3-border bg-c3-surface text-c3-text-secondary transition hover:bg-c3-surface-subtle hover:text-c3-text cursor-pointer"
                aria-label={`Ver detalle de ${u.nombre}`}
                title="Ver ficha"
              >
                <Eye size={14} aria-hidden="true" />
              </button>

              {isAdmin && (
                <Link
                  to={`/usuarios/${encodeURIComponent(u.dni)}/editar`}
                  state={{ vecino: u }}
                  className="btn btn--ghost btn--sm no-underline"
                  title="Editar datos del vecino"
                >
                  <Pencil size={12} aria-hidden="true" /> Editar
                </Link>
              )}

              <C3Menu
                trigger={
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-c3-border bg-c3-surface text-c3-text-secondary hover:bg-c3-surface-subtle">
                    <MoreVertical size={14} aria-hidden="true" />
                  </span>
                }
                triggerAriaLabel={`Más acciones para ${u.nombre}`}
                items={menuItems}
              />
            </div>
          );
        },
      },
    ],
    [
      isAdmin,
      provisioningDni,
      deactivatingDni,
      onSelectDetail,
      onOpenProvision,
      onOpenDeactivate,
      onOpenResetDevice,
    ]
  );

  const table = useLegacyTable({
    data: vecinos,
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
          <table className="data-table w-full border-collapse" aria-describedby="usuarios-caption">
            <caption id="usuarios-caption" className="sr-only">
              Listado de vecinos registrados en el sistema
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
                <tr key={row.original.dni} className={cn(row.original.activo === false && 'opacity-65')}>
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
        totalItems={vecinos.length}
        itemLabel="vecinos"
        canPrevious={table.getCanPreviousPage()}
        canNext={table.getCanNextPage()}
        onPrevious={() => table.previousPage()}
        onNext={() => table.nextPage()}
      />
    </div>
  );
};
