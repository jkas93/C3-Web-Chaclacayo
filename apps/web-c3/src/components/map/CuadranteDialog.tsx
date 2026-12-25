import type { FormEvent } from 'react';
import { C3Dialog } from '../ui';

interface CuadranteDialogProps {
  open: boolean;
  cuadranteNombre: string;
  savingCuadrante: boolean;
  onChangeNombre: (val: string) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export const CuadranteDialog = ({
  open,
  cuadranteNombre,
  savingCuadrante,
  onChangeNombre,
  onClose,
  onSubmit,
}: CuadranteDialogProps) => {
  return (
    <C3Dialog
      open={open}
      onClose={onClose}
      title="Guardar cuadrante de patrullaje"
      maxWidth="420px"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="form-group">
          <label htmlFor="cuadrante-nombre" className="form-label">
            Nombre del cuadrante
          </label>
          <input
            id="cuadrante-nombre"
            className="form-input"
            value={cuadranteNombre}
            onChange={e => onChangeNombre(e.target.value)}
            placeholder="Ej. Cuadrante Alfa"
            minLength={3}
            maxLength={60}
            required
            autoFocus
            disabled={savingCuadrante}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={savingCuadrante}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={savingCuadrante || cuadranteNombre.trim().length < 3}
          >
            {savingCuadrante ? 'Guardando...' : 'Guardar cuadrante'}
          </button>
        </div>
      </form>
    </C3Dialog>
  );
};
