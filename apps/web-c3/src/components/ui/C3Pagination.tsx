import { ChevronLeft, ChevronRight } from 'lucide-react';

interface C3PaginationProps {
  pageIndex: number;
  pageCount: number;
  totalItems: number;
  itemLabel?: string;
  canPrevious: boolean;
  canNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * C3Pagination — Pie de paginación uniforme para vistas de lista y tarjetas.
 */
export const C3Pagination = ({
  pageIndex,
  pageCount,
  totalItems,
  itemLabel = 'registros',
  canPrevious,
  canNext,
  onPrevious,
  onNext,
}: C3PaginationProps) => {
  if (pageCount <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface px-4 py-3 text-xs text-c3-text-secondary shadow-xs">
      <span className="c3-tabular">
        Página <strong className="text-c3-text">{pageIndex + 1}</strong> de{' '}
        <strong className="text-c3-text">{pageCount}</strong> ({totalItems} {itemLabel})
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!canPrevious}
          className="btn btn--ghost btn--sm"
        >
          <ChevronLeft size={14} aria-hidden="true" /> Anterior
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          className="btn btn--ghost btn--sm"
        >
          Siguiente <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
