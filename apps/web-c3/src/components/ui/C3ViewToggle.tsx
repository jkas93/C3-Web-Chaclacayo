import { LayoutGrid, List } from 'lucide-react';
import { cn } from '../../lib/utils';

export type C3ViewMode = 'lista' | 'tarjetas';

interface C3ViewToggleProps {
  value: C3ViewMode;
  onChange: (mode: C3ViewMode) => void;
  ariaLabel?: string;
}

/**
 * C3ViewToggle — Selector compacto entre vista Lista (tabla) y vista Tarjetas.
 */
export const C3ViewToggle = ({
  value,
  onChange,
  ariaLabel = 'Cambiar modo de visualización',
}: C3ViewToggleProps) => {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-xl border border-c3-border bg-c3-bg-secondary p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange('lista')}
        aria-pressed={value === 'lista'}
        aria-label="Vista en lista"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer',
          value === 'lista'
            ? 'bg-c3-surface text-c3-text shadow-xs'
            : 'text-c3-text-secondary hover:text-c3-text'
        )}
      >
        <List size={14} aria-hidden="true" />
        <span>Lista</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('tarjetas')}
        aria-pressed={value === 'tarjetas'}
        aria-label="Vista en tarjetas"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer',
          value === 'tarjetas'
            ? 'bg-c3-surface text-c3-text shadow-xs'
            : 'text-c3-text-secondary hover:text-c3-text'
        )}
      >
        <LayoutGrid size={14} aria-hidden="true" />
        <span>Tarjetas</span>
      </button>
    </div>
  );
};
