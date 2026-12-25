import type { FormEvent } from 'react';
import { C3Dialog } from '../ui';
import { OPERACION_CONFIG, type OperacionEmergencia } from './incidentesUtils';

interface OperacionEmergenciaDialogProps {
  operacion: { emergenciaId: string; tipo: OperacionEmergencia } | null;
  motivoOperacion: string;
  esFalsaAlarma: boolean;
  operacionEnCurso: boolean;
  operacionError: string;
  onChangeMotivo: (val: string) => void;
  onChangeFalsaAlarma: (val: boolean) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export const OperacionEmergenciaDialog = ({
  operacion,
  motivoOperacion,
  esFalsaAlarma,
  operacionEnCurso,
  operacionError,
  onChangeMotivo,
  onChangeFalsaAlarma,
  onClose,
  onSubmit,
}: OperacionEmergenciaDialogProps) => {
  return (
    <C3Dialog
      open={operacion !== null}
      onClose={onClose}
      title={operacion ? OPERACION_CONFIG[operacion.tipo].titulo : undefined}
      maxWidth="560px"
    >
      {operacion && (
        <form onSubmit={onSubmit}>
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
              onChange={event => onChangeMotivo(event.target.value)}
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
                onChange={event => onChangeFalsaAlarma(event.target.checked)}
                disabled={operacionEnCurso}
              />
              Declarar como falsa alarma
            </label>
          )}

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onClose}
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
  );
};
