import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useViewMode } from '../hooks/useViewMode';
import { useNowTick } from '../hooks/useNowTick';
import { useAuth } from '../context/AuthContext';
import { EstadoPatrullero } from '../types/enums';
import { PublicLinkManager } from '../components/PublicLinkManager';
import {
  C3Listbox,
  C3MetricCard,
  C3Pagination,
  C3StatusBadge,
  C3Tabs,
  C3ViewToggle,
} from '../components/ui';
import type { C3TabItem } from '../components/ui';
import { UnidadCard } from '../components/patrulleros/UnidadCard';
import { UnidadesTable } from '../components/patrulleros/UnidadesTable';
import { UnidadDetailDrawer } from '../components/patrulleros/UnidadDetailDrawer';
import {
  isStaleSignal,
  UNIDAD_ESTADO_TABS,
  UNIDAD_SERVICIO_OPTIONS,
  UNIDAD_TURNO_OPTIONS,
  type UnidadEstadoFilter,
} from '../components/patrulleros/unidadesUtils';
import {
  CarFront,
  CheckCircle2,
  Inbox,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  WifiOff,
} from 'lucide-react';
import { cn } from '../lib/utils';

const ITEMS_PER_PAGE_CARDS = 12;

export const PatrullerosPage = () => {
  const { rol } = useAuth();
  const { patrulleros, loading, error: patrullerosError } = usePatrulleros(rol);
  const [viewMode, setViewMode] = useViewMode('c3_view_unidades', 'tarjetas');
  const now = useNowTick(30_000);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUnidadId = searchParams.get('unidad');

  const [estadoTabIndex, setEstadoTabIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [servicioFiltro, setServicioFiltro] = useState('TODOS');
  const [turnoFiltro, setTurnoFiltro] = useState('TODOS');
  const [soloSinSenal, setSoloSinSenal] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedUnidadId, setSelectedUnidadId] = useState<string | null>(null);
  const [dismissedInitialId, setDismissedInitialId] = useState<string | null>(null);

  const activeUnidadId =
    selectedUnidadId ??
    (initialUnidadId && initialUnidadId !== dismissedInitialId ? initialUnidadId : null);
  const selectedUnidad = useMemo(
    () => (activeUnidadId ? patrulleros.find(p => p.uid === activeUnidadId) ?? null : null),
    [activeUnidadId, patrulleros]
  );

  const estadoActivo: UnidadEstadoFilter =
    UNIDAD_ESTADO_TABS[estadoTabIndex]?.key ?? 'TODAS';

  const counts = useMemo(() => {
    let disponibles = 0;
    let enServicio = 0;
    let fuera = 0;
    let sinSenal = 0;

    patrulleros.forEach(p => {
      if (p.estado === EstadoPatrullero.DISPONIBLE) disponibles++;
      else if (p.estado === EstadoPatrullero.EN_SERVICIO) enServicio++;
      else fuera++;

      if (p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO && isStaleSignal(p.ultimaActualizacion, now)) {
        sinSenal++;
      }
    });

    return {
      total: patrulleros.length,
      enTurno: disponibles + enServicio,
      disponibles,
      enServicio,
      fuera,
      sinSenal,
    };
  }, [patrulleros, now]);

  const unidadesFiltradas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return patrulleros.filter(p => {
      if (estadoActivo === 'EN_TURNO' && p.estado === EstadoPatrullero.FUERA_DE_SERVICIO) {
        return false;
      }
      if (
        estadoActivo !== 'TODAS' &&
        estadoActivo !== 'EN_TURNO' &&
        p.estado !== estadoActivo
      ) {
        return false;
      }
      if (servicioFiltro !== 'TODOS' && p.tipoServicio !== servicioFiltro) {
        return false;
      }
      if (turnoFiltro !== 'TODOS' && (p.turno || 'DIA') !== turnoFiltro) {
        return false;
      }
      if (
        soloSinSenal &&
        !(p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO && isStaleSignal(p.ultimaActualizacion, now))
      ) {
        return false;
      }
      if (!q) return true;

      return (
        (p.unidad?.toLowerCase().includes(q) ?? false) ||
        p.nombre.toLowerCase().includes(q) ||
        (p.placa?.toLowerCase().includes(q) ?? false) ||
        (p.cip?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [patrulleros, estadoActivo, servicioFiltro, turnoFiltro, soloSinSenal, searchTerm, now]);

  const pageCount = Math.max(1, Math.ceil(unidadesFiltradas.length / ITEMS_PER_PAGE_CARDS));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const paginatedUnidades = unidadesFiltradas.slice(
    safePageIndex * ITEMS_PER_PAGE_CARDS,
    (safePageIndex + 1) * ITEMS_PER_PAGE_CARDS
  );

  const hasActiveFilters =
    estadoActivo !== 'TODAS' ||
    servicioFiltro !== 'TODOS' ||
    turnoFiltro !== 'TODOS' ||
    soloSinSenal ||
    searchTerm.trim() !== '';

  const resetFilters = () => {
    setEstadoTabIndex(0);
    setServicioFiltro('TODOS');
    setTurnoFiltro('TODOS');
    setSoloSinSenal(false);
    setSearchTerm('');
    setPageIndex(0);
  };

  const tabs: C3TabItem[] = UNIDAD_ESTADO_TABS.map(tab => {
    let count = counts.total;
    if (tab.key === 'EN_TURNO') count = counts.enTurno;
    else if (tab.key === 'DISPONIBLE') count = counts.disponibles;
    else if (tab.key === 'EN_SERVICIO') count = counts.enServicio;
    else if (tab.key === 'FUERA_DE_SERVICIO') count = counts.fuera;
    return { key: tab.key, label: tab.label, count };
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
              id="patrulleros-heading"
            >
              Gestión de Unidades Móviles
            </h1>
            <C3StatusBadge label={`${counts.enTurno} en turno`} color="var(--c3-state-success)" />
          </div>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Flota municipal y servicios integrados con monitoreo de señal GPS
          </p>
        </div>

        {rol === 'ADMIN' && (
          <Link
            id="add-patrullero-btn"
            to="/patrulleros/nueva"
            className="btn btn--primary no-underline"
            aria-label="Agregar nueva unidad móvil"
          >
            <Plus size={16} aria-hidden="true" /> Nueva Unidad
          </Link>
        )}
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="patrulleros-heading"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-4">
          <PublicLinkManager rol={rol} />

          {/* KPI Quick Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <C3MetricCard
              label="Total Unidades"
              value={counts.total}
              color="var(--c3-info)"
              icon={<CarFront size={18} />}
              active={estadoActivo === 'TODAS' && !soloSinSenal}
              onClick={resetFilters}
            />
            <C3MetricCard
              label="Disponibles"
              value={counts.disponibles}
              color="var(--c3-state-success)"
              icon={<CheckCircle2 size={18} />}
              active={estadoActivo === 'DISPONIBLE' && !soloSinSenal}
              onClick={() => {
                setSoloSinSenal(false);
                setEstadoTabIndex(estadoActivo === 'DISPONIBLE' ? 0 : 2);
                setPageIndex(0);
              }}
            />
            <C3MetricCard
              label="En Servicio"
              value={counts.enServicio}
              color="var(--c3-state-en-route)"
              icon={<Navigation size={18} />}
              active={estadoActivo === 'EN_SERVICIO' && !soloSinSenal}
              onClick={() => {
                setSoloSinSenal(false);
                setEstadoTabIndex(estadoActivo === 'EN_SERVICIO' ? 0 : 3);
                setPageIndex(0);
              }}
            />
            <C3MetricCard
              label="Sin Señal GPS"
              value={counts.sinSenal}
              color="var(--c3-danger)"
              icon={<WifiOff size={18} />}
              active={soloSinSenal}
              onClick={() => {
                setEstadoTabIndex(0);
                setSoloSinSenal(prev => !prev);
                setPageIndex(0);
              }}
            />
          </div>

          {/* Barra de filtros en 2 niveles */}
          <div className="space-y-3 rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <C3Tabs
                tabs={tabs}
                selectedIndex={estadoTabIndex}
                onChange={idx => {
                  setEstadoTabIndex(idx);
                  setPageIndex(0);
                }}
                filterMode
                ariaLabel="Filtros de disponibilidad de unidades"
              />
              <C3ViewToggle
                value={viewMode}
                onChange={next => {
                  setViewMode(next);
                  setPageIndex(0);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-c3-border pt-3">
              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-c3-text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="form-input h-10 w-full rounded-xl pl-9 text-sm"
                  value={searchTerm}
                  onChange={e => {
                    setSearchTerm(e.target.value);
                    setPageIndex(0);
                  }}
                  placeholder="Buscar unidad, placa o encargado..."
                  aria-label="Buscar unidad móvil"
                />
              </div>

              {rol === 'ADMIN' && (
                <div className="w-full sm:w-44">
                  <C3Listbox
                    value={servicioFiltro}
                    onChange={val => {
                      setServicioFiltro(val);
                      setPageIndex(0);
                    }}
                    options={UNIDAD_SERVICIO_OPTIONS}
                    placeholder="Servicio"
                  />
                </div>
              )}

              <div className="w-full sm:w-44">
                <C3Listbox
                  value={turnoFiltro}
                  onChange={val => {
                    setTurnoFiltro(val);
                    setPageIndex(0);
                  }}
                  options={UNIDAD_TURNO_OPTIONS}
                  placeholder="Turno"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSoloSinSenal(prev => !prev);
                  setPageIndex(0);
                }}
                aria-pressed={soloSinSenal}
                className={cn(
                  'btn btn--sm',
                  soloSinSenal
                    ? 'border border-c3-danger bg-c3-danger-bg text-c3-danger-text'
                    : 'btn--ghost'
                )}
              >
                <WifiOff size={13} aria-hidden="true" />
                Sin señal
              </button>

              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm">
                  <RotateCcw size={13} aria-hidden="true" />
                  Limpiar
                </button>
              )}

              <span className="c3-tabular ml-auto text-xs font-medium text-c3-text-muted">
                Mostrando <strong className="text-c3-text">{unidadesFiltradas.length}</strong> de{' '}
                {patrulleros.length}
              </span>
            </div>
          </div>

          {patrullerosError && (
            <div
              role="alert"
              className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
            >
              {patrullerosError}
            </div>
          )}

          {loading ? (
            <p role="status" className="text-sm text-c3-text-muted">
              Cargando unidades...
            </p>
          ) : unidadesFiltradas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-c3-border bg-c3-surface px-6 py-12 text-center text-sm text-c3-text-muted shadow-xs">
              <Inbox size={32} aria-hidden="true" className="opacity-60" />
              <span>
                {patrulleros.length === 0
                  ? 'No hay unidades registradas para este servicio.'
                  : 'No hay unidades que coincidan con los filtros aplicados.'}
              </span>
              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm mt-1">
                  Restablecer filtros
                </button>
              )}
            </div>
          ) : viewMode === 'lista' ? (
            <UnidadesTable
              unidades={unidadesFiltradas}
              canEdit={rol === 'ADMIN'}
              now={now}
              onSelectDetail={u => setSelectedUnidadId(u.uid)}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paginatedUnidades.map(p => (
                  <UnidadCard
                    key={p.uid}
                    unidad={p}
                    canEdit={rol === 'ADMIN'}
                    now={now}
                    onSelectDetail={u => setSelectedUnidadId(u.uid)}
                  />
                ))}
              </div>
              <C3Pagination
                pageIndex={safePageIndex}
                pageCount={pageCount}
                totalItems={unidadesFiltradas.length}
                itemLabel="unidades"
                canPrevious={safePageIndex > 0}
                canNext={safePageIndex < pageCount - 1}
                onPrevious={() => setPageIndex(p => Math.max(0, p - 1))}
                onNext={() => setPageIndex(p => Math.min(pageCount - 1, p + 1))}
              />
            </>
          )}
        </div>
      </div>

      <UnidadDetailDrawer
        unidad={selectedUnidad}
        canEdit={rol === 'ADMIN'}
        now={now}
        onClose={() => {
          setSelectedUnidadId(null);
          if (initialUnidadId) {
            setDismissedInitialId(initialUnidadId);
            const next = new URLSearchParams(searchParams);
            next.delete('unidad');
            setSearchParams(next, { replace: true });
          }
        }}
      />
    </div>
  );
};
