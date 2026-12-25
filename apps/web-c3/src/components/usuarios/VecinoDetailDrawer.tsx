import { Link } from 'react-router-dom';
import {
  Calendar,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  Shield,
  Smartphone,
  UserRound,
  UserX,
} from 'lucide-react';
import type { Usuario } from '../../types/Usuario';
import { C3DetailDrawer, C3StatusBadge } from '../ui';
import { formatRegistroDateTime } from './vecinosUtils';

interface VecinoDetailDrawerProps {
  vecino: Usuario | null;
  isAdmin: boolean;
  onClose: () => void;
  onOpenProvision: (dni: string) => void;
  onOpenResetDevice: (dni: string) => void;
  onOpenDeactivate: (dni: string) => void;
}

export const VecinoDetailDrawer = ({
  vecino,
  isAdmin,
  onClose,
  onOpenProvision,
  onOpenResetDevice,
  onOpenDeactivate,
}: VecinoDetailDrawerProps) => {
  if (!vecino) return null;

  return (
    <C3DetailDrawer
      open={Boolean(vecino)}
      onClose={onClose}
      title={vecino.nombre}
      subtitle={`DNI ${vecino.dni}`}
      headerBadge={
        <>
          <C3StatusBadge
            label={vecino.activo === false ? 'Cuenta inactiva' : 'Cuenta activa'}
            color={vecino.activo === false ? 'var(--c3-danger)' : 'var(--c3-state-success)'}
          />
          {vecino.deviceId ? (
            <C3StatusBadge
              label="Dispositivo vinculado"
              color="var(--c3-info)"
              icon={<Smartphone size={11} />}
            />
          ) : (
            <C3StatusBadge label="Sin dispositivo" color="var(--c3-state-en-route)" />
          )}
        </>
      }
      footer={
        isAdmin ? (
          <>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProvision(vecino.dni);
              }}
              className="btn btn--ghost btn--sm"
            >
              <KeyRound size={13} aria-hidden="true" /> Clave acceso
            </button>
            {vecino.deviceId && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenResetDevice(vecino.dni);
                }}
                className="btn btn--ghost btn--sm"
              >
                <RotateCcw size={13} aria-hidden="true" /> Liberar disp.
              </button>
            )}
            {vecino.activo !== false && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeactivate(vecino.dni);
                }}
                className="btn btn--danger btn--sm"
              >
                <UserX size={13} aria-hidden="true" /> Desactivar
              </button>
            )}
            <Link
              to={`/usuarios/${encodeURIComponent(vecino.dni)}/editar`}
              state={{ vecino }}
              className="btn btn--primary btn--sm no-underline"
              onClick={onClose}
            >
              <Pencil size={13} aria-hidden="true" /> Editar perfil
            </Link>
          </>
        ) : undefined
      }
    >
      <div className="space-y-4 text-xs">
        <section className="space-y-2.5 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <UserRound size={13} aria-hidden="true" /> Datos Personales
          </h3>
          <div className="grid grid-cols-1 gap-2.5">
            <div>
              <span className="block text-c3-text-muted">Teléfono</span>
              <span className="c3-tabular inline-flex items-center gap-1.5 font-mono text-sm font-bold text-c3-text">
                <Phone size={13} className="text-c3-accent" aria-hidden="true" />
                {vecino.telefono}
              </span>
            </div>
            <div>
              <span className="block text-c3-text-muted">Dirección domiciliaria</span>
              <span className="inline-flex items-start gap-1.5 text-sm text-c3-text">
                <MapPin size={13} className="mt-0.5 shrink-0 text-c3-accent" aria-hidden="true" />
                {vecino.direccion}
              </span>
            </div>
            {vecino.correo && (
              <div>
                <span className="block text-c3-text-muted">Correo electrónico</span>
                <span className="inline-flex items-center gap-1.5 text-sm text-c3-text">
                  <Mail size={13} className="text-c3-text-muted" aria-hidden="true" />
                  {vecino.correo}
                </span>
              </div>
            )}
            {vecino.fechaNacimiento && (
              <div>
                <span className="block text-c3-text-muted">Fecha de nacimiento</span>
                <span className="c3-tabular inline-flex items-center gap-1.5 text-sm text-c3-text">
                  <Calendar size={13} className="text-c3-text-muted" aria-hidden="true" />
                  {vecino.fechaNacimiento}
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Phone size={13} aria-hidden="true" /> Contacto de Emergencia
          </h3>
          {vecino.contactoEmergenciaNombre ? (
            <div className="space-y-1 text-sm text-c3-text">
              <div className="font-bold">{vecino.contactoEmergenciaNombre}</div>
              <div className="c3-tabular font-mono text-xs text-c3-text-secondary">
                {vecino.contactoEmergenciaTelefono || 'Sin teléfono registrado'}
              </div>
            </div>
          ) : (
            <p className="m-0 text-c3-text-muted">No tiene un contacto de emergencia asignado.</p>
          )}
        </section>

        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Shield size={13} aria-hidden="true" /> Vinculación y Auditoría
          </h3>
          <div className="grid grid-cols-1 gap-2">
            <div>
              <span className="block text-c3-text-muted">ID de Dispositivo</span>
              <span className="font-mono text-c3-text">
                {vecino.deviceId || 'Ningún dispositivo vinculado'}
              </span>
            </div>
            <div>
              <span className="block text-c3-text-muted">Fecha de Registro</span>
              <span className="c3-tabular text-c3-text">
                {formatRegistroDateTime(vecino.creadoEnMs)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </C3DetailDrawer>
  );
};
