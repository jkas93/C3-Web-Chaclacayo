import { Link } from 'react-router-dom';
import {
  Calendar,
  Eye,
  KeyRound,
  MapPin,
  MoreVertical,
  Pencil,
  Phone,
  RotateCcw,
  Smartphone,
  UserX,
} from 'lucide-react';
import type { Usuario } from '../../types/Usuario';
import { C3Menu, C3StatusBadge } from '../ui';
import type { C3MenuItemConfig } from '../ui';
import { cn } from '../../lib/utils';
import { formatRegistroDate, getInitials } from './vecinosUtils';

interface VecinosCardsProps {
  vecinos: Usuario[];
  isAdmin: boolean;
  provisioningDni: string | null;
  deactivatingDni: string | null;
  onSelectDetail: (vecino: Usuario) => void;
  onOpenProvision: (dni: string) => void;
  onOpenDeactivate: (dni: string) => void;
  onOpenResetDevice: (dni: string) => void;
}

export const VecinosCards = ({
  vecinos,
  isAdmin,
  provisioningDni,
  deactivatingDni,
  onSelectDetail,
  onOpenProvision,
  onOpenDeactivate,
  onOpenResetDevice,
}: VecinosCardsProps) => {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {vecinos.map(u => {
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
          <article
            key={u.dni}
            className={cn(
              'flex flex-col justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs transition hover:shadow-md',
              u.activo === false && 'opacity-70'
            )}
          >
            <div className="space-y-2.5">
              {/* Top: Avatar + Name + Device Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-c3-accent-soft text-xs font-extrabold text-c3-accent"
                    aria-hidden="true"
                  >
                    {getInitials(u.nombre)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="m-0 truncate text-sm font-bold text-c3-text">{u.nombre}</h3>
                    <div className="mt-0.5 flex items-center gap-2 font-mono text-xs text-c3-text-muted">
                      <span>DNI {u.dni}</span>
                      {u.activo === false && (
                        <span className="rounded bg-c3-danger-bg px-1.5 py-0.5 text-[10px] font-bold text-c3-danger-text">
                          Inactivo
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {u.deviceId ? (
                  <C3StatusBadge
                    label={u.deviceId.slice(0, 8)}
                    color="var(--c3-state-success)"
                    icon={<Smartphone size={11} />}
                  />
                ) : (
                  <C3StatusBadge label="Sin vincular" color="var(--c3-state-en-route)" />
                )}
              </div>

              {/* Contact info */}
              <div className="space-y-1.5 rounded-xl bg-c3-surface-subtle p-3 text-xs">
                <div className="flex items-center gap-2 text-c3-text">
                  <Phone size={13} className="shrink-0 text-c3-accent" aria-hidden="true" />
                  <span className="c3-tabular font-mono font-semibold">{u.telefono}</span>
                </div>
                <div className="flex items-start gap-2 text-c3-text-secondary">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-c3-text-muted" aria-hidden="true" />
                  <span className="line-clamp-2">{u.direccion}</span>
                </div>
                {u.contactoEmergenciaNombre && (
                  <div className="border-t border-c3-border pt-1.5 text-[11px] text-c3-text-muted">
                    Emergencia: <strong className="text-c3-text">{u.contactoEmergenciaNombre}</strong>
                    {u.contactoEmergenciaTelefono ? ` (${u.contactoEmergenciaTelefono})` : ''}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-c3-border pt-2.5">
              <span className="c3-tabular inline-flex items-center gap-1 text-[11px] text-c3-text-muted">
                <Calendar size={12} aria-hidden="true" />
                {formatRegistroDate(u.creadoEnMs)}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectDetail(u)}
                  className="btn btn--ghost btn--sm"
                >
                  <Eye size={13} aria-hidden="true" /> Ficha
                </button>
                {isAdmin && (
                  <Link
                    to={`/usuarios/${encodeURIComponent(u.dni)}/editar`}
                    state={{ vecino: u }}
                    className="btn btn--ghost btn--sm no-underline"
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
            </div>
          </article>
        );
      })}
    </div>
  );
};
