import type { FormEvent } from 'react';
import { C3Dialog } from '../ui';

interface ProvisionModalProps {
  open: boolean;
  dni: string;
  claveTemporal: string;
  confirmarClave: string;
  error: string | null;
  busy: boolean;
  onChange: (patch: { claveTemporal?: string; confirmarClave?: string }) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export const ProvisionarClaveDialog = ({
  open,
  dni,
  claveTemporal,
  confirmarClave,
  error,
  busy,
  onChange,
  onClose,
  onSubmit,
}: ProvisionModalProps) => (
  <C3Dialog open={open} onClose={onClose} title="Crear clave temporal" maxWidth="460px">
    <p className="mb-4 mt-0 text-sm text-c3-text-muted">
      Vecino con DNI {dni}. La clave se invalidará cuando el vecino cree su clave personal.
    </p>
    {error && (
      <div
        role="alert"
        className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
      >
        {error}
      </div>
    )}
    <form onSubmit={onSubmit}>
      <div className="form-group">
        <label className="form-label" htmlFor="provision-access-key">
          Nueva clave temporal
        </label>
        <input
          id="provision-access-key"
          className="form-input"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          value={claveTemporal}
          onChange={e => onChange({ claveTemporal: e.target.value })}
          required
          autoFocus
        />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="provision-access-key-confirm">
          Confirmar clave temporal
        </label>
        <input
          id="provision-access-key-confirm"
          className="form-input"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={128}
          value={confirmarClave}
          onChange={e => onChange({ confirmarClave: e.target.value })}
          required
        />
      </div>
      <small className="text-xs text-c3-text-muted">
        Entréguela personalmente; la consola no la almacenará ni volverá a mostrarla.
      </small>
      <div className="mt-6 flex gap-2">
        <button type="submit" className="btn btn--primary flex-1" disabled={busy}>
          {busy ? 'Provisionando...' : 'Confirmar acceso'}
        </button>
        <button type="button" className="btn btn--ghost flex-1" onClick={onClose} disabled={busy}>
          Cancelar
        </button>
      </div>
    </form>
  </C3Dialog>
);

interface DeactivateTarget {
  dni: string;
  motivo: string;
  error: string | null;
}

interface DeactivateDialogProps {
  target: DeactivateTarget | null;
  busy: boolean;
  onChangeMotivo: (motivo: string) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export const DesactivarVecinoDialog = ({
  target,
  busy,
  onChangeMotivo,
  onClose,
  onSubmit,
}: DeactivateDialogProps) => (
  <C3Dialog
    open={target !== null}
    onClose={onClose}
    title={`Desactivar vecino (DNI ${target?.dni ?? ''})`}
    maxWidth="480px"
  >
    {target && (
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <p className="m-0 text-sm text-c3-text-muted">
          Se bloqueará el inicio de sesión del vecino y se revocarán sus sesiones activas.
        </p>
        {target.error && (
          <div
            role="alert"
            className="rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs text-c3-danger-text"
          >
            {target.error}
          </div>
        )}
        <div className="form-group">
          <label htmlFor="desactivar-motivo" className="form-label">
            Motivo de desactivación (*)
          </label>
          <textarea
            id="desactivar-motivo"
            className="form-input"
            rows={3}
            minLength={5}
            value={target.motivo}
            onChange={e => onChangeMotivo(e.target.value)}
            required
            autoFocus
            disabled={busy}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="submit"
            className="btn btn--danger"
            disabled={busy || target.motivo.trim().length < 5}
          >
            {busy ? 'Desactivando...' : 'Desactivar vecino'}
          </button>
        </div>
      </form>
    )}
  </C3Dialog>
);

interface ResetDialogProps {
  targetDni: string | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ResetDispositivoDialog = ({
  targetDni,
  busy,
  onClose,
  onConfirm,
}: ResetDialogProps) => (
  <C3Dialog
    open={targetDni !== null}
    onClose={onClose}
    title="Liberar dispositivo vinculado"
    maxWidth="440px"
  >
    <p className="mt-0 text-sm text-c3-text-muted">
      ¿Confirma desvincular el dispositivo del vecino con DNI <strong>{targetDni}</strong>? Podrá
      iniciar sesión desde un teléfono distinto.
    </p>
    <div className="flex justify-end gap-2">
      <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
        Cancelar
      </button>
      <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
        {busy ? 'Reseteando...' : 'Confirmar reset'}
      </button>
    </div>
  </C3Dialog>
);
