import { CheckCircle2, RadioTower, RotateCcw, ShieldAlert, Siren } from 'lucide-react';
import {
  C3Combobox,
  C3Listbox,
  C3MetricCard,
  C3Tabs,
  C3ViewToggle,
  type C3ComboboxOption,
  type C3TabItem,
  type C3ViewMode,
} from '../ui';
import { cn } from '../../lib/utils';
import {
  ESTADO_OPTIONS,
  SERVICIO_OPTIONS,
  type IncidentesQueueKey,
} from './incidentesUtils';

interface IncidentesToolbarProps {
  rol: string | null;
  kpiCounts: {
    porAtender: number;
    enCurso: number;
    criticosActivos: number;
    cerradas: number;
  };
  queueActiva: IncidentesQueueKey;
  queueIndex: number;
  soloCriticos: boolean;
  viewMode: C3ViewMode;
  tabs: C3TabItem[];
  searchValue: string;
  searchOptions: C3ComboboxOption[];
  servicioFiltro: string;
  estadoFiltro: string;
  hasActiveFilters: boolean;
  filteredCount: number;
  totalCount: number;
  onSelectQueueIndex: (index: number) => void;
  onSetSoloCriticos: (next: boolean | ((prev: boolean) => boolean)) => void;
  onChangeViewMode: (mode: C3ViewMode) => void;
  onSearchValueChange: (val: string) => void;
  onSearchQueryChange: (query: string) => void;
  onServicioChange: (val: string) => void;
  onEstadoChange: (val: string) => void;
  onResetFilters: () => void;
}

export const IncidentesToolbar = ({
  rol,
  kpiCounts,
  queueActiva,
  queueIndex,
  soloCriticos,
  viewMode,
  tabs,
  searchValue,
  searchOptions,
  servicioFiltro,
  estadoFiltro,
  hasActiveFilters,
  filteredCount,
  totalCount,
  onSelectQueueIndex,
  onSetSoloCriticos,
  onChangeViewMode,
  onSearchValueChange,
  onSearchQueryChange,
  onServicioChange,
  onEstadoChange,
  onResetFilters,
}: IncidentesToolbarProps) => {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <C3MetricCard
          label="Por atender"
          value={kpiCounts.porAtender}
          color="var(--c3-state-pending)"
          icon={<Siren size={18} />}
          active={queueActiva === 'POR_ATENDER' && !soloCriticos}
          onClick={() => {
            onSetSoloCriticos(false);
            onSelectQueueIndex(queueActiva === 'POR_ATENDER' ? 0 : 1);
          }}
        />
        <C3MetricCard
          label="En curso"
          value={kpiCounts.enCurso}
          color="var(--c3-info)"
          icon={<RadioTower size={18} />}
          active={queueActiva === 'EN_CURSO' && !soloCriticos}
          onClick={() => {
            onSetSoloCriticos(false);
            onSelectQueueIndex(queueActiva === 'EN_CURSO' ? 0 : 2);
          }}
        />
        <C3MetricCard
          label="Críticos / Coacción"
          value={kpiCounts.criticosActivos}
          color="var(--c3-coaction)"
          icon={<ShieldAlert size={18} />}
          active={soloCriticos}
          onClick={() => {
            onSelectQueueIndex(0);
            onSetSoloCriticos(prev => !prev);
          }}
        />
        <C3MetricCard
          label="Cerradas"
          value={kpiCounts.cerradas}
          color="var(--c3-state-success)"
          icon={<CheckCircle2 size={18} />}
          active={queueActiva === 'CERRADAS' && !soloCriticos}
          onClick={() => {
            onSetSoloCriticos(false);
            onSelectQueueIndex(queueActiva === 'CERRADAS' ? 0 : 3);
          }}
        />
      </div>

      <div className="c3-table-toolbar space-y-3 rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <C3Tabs tabs={tabs} selectedIndex={queueIndex} onChange={onSelectQueueIndex} filterMode />
          <C3ViewToggle value={viewMode} onChange={onChangeViewMode} />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-c3-border pt-3">
          <div className="c3-table-search w-full sm:w-64">
            <C3Combobox
              value={searchValue}
              onChange={onSearchValueChange}
              onQueryChange={onSearchQueryChange}
              options={searchOptions}
              placeholder="Buscar vecino, DNI o ID..."
              filterFn={(query, opt) =>
                opt.label.toLowerCase().includes(query.toLowerCase()) ||
                (opt.subLabel?.toLowerCase().includes(query.toLowerCase()) ?? false) ||
                opt.value.toLowerCase().includes(query.toLowerCase())
              }
              displayValue={val => {
                const opt = searchOptions.find(o => o.value === val);
                return opt?.label ?? val;
              }}
            />
          </div>

          {rol === 'ADMIN' && (
            <div className="w-full sm:w-44">
              <C3Listbox
                value={servicioFiltro}
                onChange={onServicioChange}
                options={SERVICIO_OPTIONS}
                placeholder="Servicio"
              />
            </div>
          )}

          <div className="w-full sm:w-48">
            <C3Listbox
              value={estadoFiltro}
              onChange={onEstadoChange}
              options={ESTADO_OPTIONS}
              placeholder="Estado exacto"
            />
          </div>

          <button
            type="button"
            onClick={() => onSetSoloCriticos(prev => !prev)}
            aria-pressed={soloCriticos}
            className={cn(
              'btn btn--sm',
              soloCriticos
                ? 'border border-c3-coaction bg-c3-coaction-bg text-c3-coaction'
                : 'btn--ghost'
            )}
          >
            <ShieldAlert size={13} aria-hidden="true" />
            Solo críticos
          </button>

          {hasActiveFilters && (
            <button type="button" onClick={onResetFilters} className="btn btn--ghost btn--sm">
              <RotateCcw size={13} aria-hidden="true" />
              Limpiar
            </button>
          )}

          <span className="c3-tabular ml-auto text-xs font-medium text-c3-text-muted">
            Mostrando <strong className="text-c3-text">{filteredCount}</strong> de {totalCount}
          </span>
        </div>
      </div>
    </>
  );
};
