import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, ChevronDown, ChevronUp, Clock3, ArrowRight } from 'lucide-react';
import type { AlertaOperativa } from '../types/AlertaOperativa';
import { cn } from '../lib/utils';

const ETIQUETAS: Record<AlertaOperativa['codigo'], string> = {
  P1_SIN_RESPUESTA: 'P1 sin respuesta',
  COLA_SIN_UNIDAD: 'Sin unidad',
  LLEGADA_DEMORADA: 'Llegada demorada',
  ATENCION_PROLONGADA: 'Atención prolongada',
};

export const AlertasSlaBanner = ({
  alertas,
  error,
}: {
  alertas: AlertaOperativa[];
  error: string | null;
}) => {
  const [expanded, setExpanded] = useState(false);

  if (error) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 border-b border-amber-500/30 bg-c3-warning-bg px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200"
      >
        <AlertOctagon size={16} className="shrink-0 text-c3-warning" aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }
  if (alertas.length === 0) return null;

  const criticas = alertas.filter(alerta => alerta.severidad === 'CRITICA').length;
  const visibleAlertas = expanded ? alertas : alertas.slice(0, 2);

  return (
    <section
      role="alert"
      aria-live="assertive"
      aria-label="Alertas operativas de SLA"
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs',
        criticas > 0
          ? 'border-c3-danger/35 bg-c3-danger-bg text-c3-danger-text'
          : 'border-c3-warning/40 bg-c3-warning-bg text-amber-900 dark:text-amber-200'
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-extrabold">
          <AlertOctagon size={16} className="shrink-0" aria-hidden="true" />
          <span className="c3-tabular">
            {alertas.length} alerta{alertas.length === 1 ? '' : 's'} SLA activa
            {alertas.length === 1 ? '' : 's'}
          </span>
        </span>
        {visibleAlertas.map(alerta => (
          <span
            key={alerta.id}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 bg-c3-surface/75 px-2.5 py-0.5 text-[11px] font-semibold"
          >
            <Clock3 size={11} aria-hidden="true" />
            {alerta.tipo}: {ETIQUETAS[alerta.codigo]}
          </span>
        ))}
        {alertas.length > 2 && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-full border border-current/25 bg-transparent px-2 py-0.5 text-[11px] font-bold transition hover:bg-c3-surface/60 cursor-pointer"
            onClick={() => setExpanded(prev => !prev)}
            aria-expanded={expanded}
          >
            {expanded ? (
              <>
                Menos <ChevronUp size={13} aria-hidden="true" />
              </>
            ) : (
              <>
                +{alertas.length - 2} más <ChevronDown size={13} aria-hidden="true" />
              </>
            )}
          </button>
        )}
      </div>

      <Link
        to="/emergencias"
        className="inline-flex items-center gap-1 rounded-lg border border-current/25 bg-c3-surface/85 px-2.5 py-1 text-[11px] font-bold no-underline transition hover:bg-c3-surface"
      >
        <span>Revisar incidentes</span>
        <ArrowRight size={12} aria-hidden="true" />
      </Link>
    </section>
  );
};
