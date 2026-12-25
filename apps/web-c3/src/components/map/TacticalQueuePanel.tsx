import type { CSSProperties } from 'react';
import {
  Ambulance,
  CarFront,
  ChevronDown,
  ChevronUp,
  Flame,
  RadioTower,
  ShieldCheck,
} from 'lucide-react';
import { EstadoEmergencia } from '../../types/enums';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import { getEstadoColor } from '../ui';
import { cn } from '../../lib/utils';

interface TacticalQueuePanelProps {
  colaOperativa: Emergencia[];
  patrulleros: Patrullero[];
  selectedEmergenciaId: string | null;
  activeKpiFilter: string | null;
  queueCollapsed: boolean;
  queueQuery: string;
  now: number;
  onToggleCollapse: () => void;
  onQueueQueryChange: (query: string) => void;
  onClearKpiFilter: () => void;
  onSelectEmergencia: (emergencia: Emergencia) => void;
}

export const TacticalQueuePanel = ({
  colaOperativa,
  patrulleros,
  selectedEmergenciaId,
  activeKpiFilter,
  queueCollapsed,
  queueQuery,
  now,
  onToggleCollapse,
  onQueueQueryChange,
  onClearKpiFilter,
  onSelectEmergencia,
}: TacticalQueuePanelProps) => {
  return (
    <section
      className={cn(
        'c3-ops-queue absolute right-3 top-3 z-[30] flex w-[320px] max-w-[calc(100%-24px)] flex-col gap-2.5 rounded-2xl border border-c3-border bg-c3-surface/92 p-3.5 text-c3-text shadow-xl backdrop-blur-md',
        queueCollapsed && 'c3-ops-queue--collapsed w-auto'
      )}
      aria-label="Cola operativa de incidentes activos"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-sm font-extrabold tracking-tight text-c3-text">
          <RadioTower size={17} className="text-c3-accent" aria-hidden="true" />
          <span>Cola operativa</span>
        </h2>
        <div className="flex items-center gap-1.5">
          <span className="c3-nav-count c3-tabular inline-flex min-w-[22px] items-center justify-center rounded-full bg-c3-danger px-2 py-0.5 text-[11px] font-extrabold text-white">
            {colaOperativa.length}
          </span>
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-c3-border bg-c3-surface-subtle text-c3-text-secondary transition hover:border-c3-accent hover:text-c3-text cursor-pointer"
            onClick={onToggleCollapse}
            aria-expanded={!queueCollapsed}
            aria-label={queueCollapsed ? 'Expandir cola operativa' : 'Colapsar cola operativa'}
          >
            {queueCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {!queueCollapsed && (
        <>
          <input
            type="search"
            className="h-9 w-full rounded-xl border border-c3-border bg-c3-input-bg px-3 text-xs text-c3-text placeholder:text-c3-text-muted focus-visible:outline-none"
            value={queueQuery}
            onChange={e => onQueueQueryChange(e.target.value)}
            placeholder="Filtrar cola por vecino, servicio o ID..."
            aria-label="Filtrar cola operativa"
          />

          {activeKpiFilter && (
            <button
              type="button"
              className="self-start rounded-full border border-c3-accent/40 bg-c3-accent-soft px-2.5 py-1 text-[11px] font-bold text-c3-text cursor-pointer"
              onClick={onClearKpiFilter}
            >
              Filtro: {activeKpiFilter} · Quitar ×
            </button>
          )}

          <div className="flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5">
            {colaOperativa.map(e => {
              const isSelected = selectedEmergenciaId === e.id;
              const isCoac = e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true;
              const assignedPatrol = e.patrullaAsignadaId
                ? patrulleros.find(p => p.uid === e.patrullaAsignadaId)
                : null;
              const cardColor = isCoac ? 'var(--c3-coaction)' : getEstadoColor(e.estado);

              return (
                <button
                  type="button"
                  key={e.id}
                  onClick={() => onSelectEmergencia(e)}
                  style={{ '--incident-color': cardColor } as CSSProperties}
                  aria-pressed={isSelected}
                  className={cn(
                    'c3-incident-card flex w-full flex-col gap-1.5 rounded-xl border border-l-4 bg-c3-surface-subtle p-2.5 text-left transition cursor-pointer',
                    'hover:bg-c3-surface hover:shadow-sm',
                    isSelected
                      ? 'c3-incident-card--selected border-c3-accent ring-1 ring-c3-accent/40 bg-c3-surface shadow-sm'
                      : 'border-c3-border'
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-xs font-bold text-c3-text">
                      {e.tipo === 'BOMBEROS' ? (
                        <Flame size={15} color="var(--c3-service-fire)" aria-hidden="true" />
                      ) : e.tipo === 'SALUD' ? (
                        <Ambulance size={15} color="var(--c3-service-health)" aria-hidden="true" />
                      ) : (
                        <ShieldCheck size={15} color="var(--c3-service-police)" aria-hidden="true" />
                      )}
                      <span className="truncate">{e.vecinoNombre || e.tipo}</span>
                    </span>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
                      style={{
                        color: cardColor,
                        backgroundColor: `color-mix(in srgb, ${cardColor} 14%, transparent)`,
                      }}
                    >
                      {e.estado}
                    </span>
                  </div>

                  <div className="flex w-full items-center justify-between gap-2 text-[11px] text-c3-text-secondary">
                    <span className="flex min-w-0 items-center gap-1 truncate">
                      {assignedPatrol ? (
                        <CarFront size={13} className="shrink-0 text-c3-accent" />
                      ) : (
                        <RadioTower size={13} className="shrink-0 text-c3-warning" />
                      )}
                      <span className="truncate">
                        {assignedPatrol ? assignedPatrol.nombre : 'Sin unidad'}
                      </span>
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {(!Number.isFinite(e.latitud) || !Number.isFinite(e.longitud)) && (
                        <span className="rounded bg-c3-warning-bg px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                          Sin GPS
                        </span>
                      )}
                      <span className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                        {Math.max(0, Math.floor((now - e.timestampMs) / 60000))} min
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

            {colaOperativa.length === 0 && (
              <p className="my-2 text-center text-xs text-c3-text-muted">
                Sin incidentes para el filtro actual.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
};
