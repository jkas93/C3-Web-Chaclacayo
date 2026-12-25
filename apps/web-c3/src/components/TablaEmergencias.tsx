import { useState, useMemo, useCallback } from 'react';
import type { FormEvent } from 'react';
import { useEmergencias } from '../hooks/useEmergencias';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useViewMode } from '../hooks/useViewMode';
import { useNowTick } from '../hooks/useNowTick';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import { ESTADOS_EMERGENCIA_TERMINALES } from '../types/enums';
import { C3Pagination, type C3TabItem } from './ui';
import { ArrowUpDown, Inbox } from 'lucide-react';
import { useToast } from './ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
} from '@tanstack/react-table/legacy';
import { cn } from '../lib/utils';
import { IncidentesCards } from './emergencias/IncidentesCards';
import { IncidenteDetailDrawer } from './emergencias/IncidenteDetailDrawer';
import { IncidentesToolbar } from './emergencias/IncidentesToolbar';
import { OperacionEmergenciaDialog } from './emergencias/OperacionEmergenciaDialog';
import { createIncidentesColumns } from './emergencias/incidentesColumns';
import {
  CERRADAS_STATES,
  EN_CURSO_STATES,
  getPrioridadEstado,
  isCriticalIncident,
  matchesQueue,
  POR_ATENDER_STATES,
  QUEUE_KEYS,
  QUEUE_LABELS,
  type IncidentesQueueKey,
  type OperacionEmergencia,
} from './emergencias/incidentesUtils';

const gestionarEmergencia = httpsCallable(functions, 'gestionarEmergencia');

interface TablaEmergenciasProps {
  initialIncidenteId?: string | null;
  onDismissInitialIncidente?: () => void;
}

export const TablaEmergencias = ({
  initialIncidenteId = null,
  onDismissInitialIncidente,
}: TablaEmergenciasProps) => {
  const { rol } = useAuth();
  const { emergencias, loading, error: emergenciasError } = useEmergencias(rol);
  const { patrulleros } = usePatrulleros(rol);
  const { showToast } = useToast();
  const now = useNowTick(30_000);

  const [viewMode, setViewMode] = useViewMode('c3_view_incidentes', 'lista');
  const [queueIndex, setQueueIndex] = useState(0);
  const [estadoFiltro, setEstadoFiltro] = useState('TODOS');
  const [servicioFiltro, setServicioFiltro] = useState('TODOS');
  const [soloCriticos, setSoloCriticos] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);
  const [dismissedInitialId, setDismissedInitialId] = useState<string | null>(null);

  const activeDetailId =
    selectedDetailId ??
    (initialIncidenteId && initialIncidenteId !== dismissedInitialId ? initialIncidenteId : null);
  const selectedDetail = useMemo(
    () => (activeDetailId ? emergencias.find(e => e.id === activeDetailId) ?? null : null),
    [activeDetailId, emergencias]
  );

  const [operacion, setOperacion] = useState<{
    emergenciaId: string;
    tipo: OperacionEmergencia;
  } | null>(null);
  const [motivoOperacion, setMotivoOperacion] = useState('');
  const [esFalsaAlarma, setEsFalsaAlarma] = useState(false);
  const [operacionError, setOperacionError] = useState('');
  const [operacionEnCurso, setOperacionEnCurso] = useState(false);

  const marcarEnSitio = useCallback(
    async (emergenciaId: string) => {
      try {
        await gestionarEmergencia({ emergenciaId, accion: 'MARCAR_EN_SITIO' });
        showToast('Unidad marcada en sitio.', 'success');
      } catch (err) {
        showToast(getFriendlyErrorMessage(err, 'No se pudo actualizar la emergencia.'), 'error');
      }
    },
    [showToast]
  );

  const asignarManualmente = useCallback(
    async (emergenciaId: string, unidadId: string) => {
      try {
        await gestionarEmergencia({ emergenciaId, accion: 'ASIGNAR', unidadId });
        showToast('Unidad asignada correctamente.', 'success');
      } catch (err) {
        showToast(getFriendlyErrorMessage(err, 'No se pudo asignar la unidad.'), 'error');
      }
    },
    [showToast]
  );

  const abrirOperacion = useCallback((emergenciaId: string, tipo: OperacionEmergencia) => {
    setOperacion({ emergenciaId, tipo });
    setMotivoOperacion('');
    setEsFalsaAlarma(false);
    setOperacionError('');
  }, []);

  const cerrarOperacion = () => {
    if (operacionEnCurso) return;
    setOperacion(null);
    setMotivoOperacion('');
    setEsFalsaAlarma(false);
    setOperacionError('');
  };

  const ejecutarOperacion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!operacion) return;

    const motivo = motivoOperacion.trim();
    if (motivo.length < 5) {
      setOperacionError('Registre un motivo de al menos 5 caracteres.');
      return;
    }

    const accion =
      operacion.tipo === 'CANCELAR' && esFalsaAlarma ? 'FALSA_ALARMA' : operacion.tipo;

    setOperacionEnCurso(true);
    setOperacionError('');
    try {
      await gestionarEmergencia({ emergenciaId: operacion.emergenciaId, accion, motivo });
      setOperacion(null);
      setMotivoOperacion('');
      setEsFalsaAlarma(false);
      showToast('Operación registrada en auditoría.', 'success');
    } catch (err) {
      setOperacionError(getFriendlyErrorMessage(err, 'No se pudo completar la operación.'));
    } finally {
      setOperacionEnCurso(false);
    }
  };

  const queueActiva: IncidentesQueueKey = QUEUE_KEYS[queueIndex] ?? 'TODAS';

  const unidadMap = useMemo(() => {
    const map: Record<string, { nombre: string; tipoServicio: string }> = {};
    patrulleros.forEach(p => {
      map[p.uid] = { nombre: p.nombre, tipoServicio: p.tipoServicio };
    });
    return map;
  }, [patrulleros]);

  const searchOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: { value: string; label: string; subLabel?: string }[] = [];
    emergencias.forEach(e => {
      const key = e.vecinoId ?? e.vecinoNombre ?? e.id;
      if (!seen.has(key)) {
        seen.add(key);
        const shortId = `#${e.id.substring(0, 8)}`;
        opts.push({
          value: key,
          label: e.vecinoNombre || e.vecinoDni || `Incidente ${shortId}`,
          subLabel: e.vecinoDni ? `DNI ${e.vecinoDni} · ${shortId}` : shortId,
        });
      }
    });
    return opts;
  }, [emergencias]);

  const kpiCounts = useMemo(() => {
    let porAtender = 0;
    let enCurso = 0;
    let criticosActivos = 0;
    let cerradas = 0;

    emergencias.forEach(e => {
      if (POR_ATENDER_STATES.includes(e.estado)) porAtender++;
      if (EN_CURSO_STATES.includes(e.estado)) enCurso++;
      if (CERRADAS_STATES.includes(e.estado)) cerradas++;
      if (!ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) && isCriticalIncident(e)) {
        criticosActivos++;
      }
    });

    return { porAtender, enCurso, criticosActivos, cerradas };
  }, [emergencias]);

  const emergenciasFiltradas = useMemo(() => {
    let result = emergencias;

    if (queueActiva !== 'TODAS') {
      result = result.filter(e => matchesQueue(e.estado, queueActiva));
    }
    if (estadoFiltro !== 'TODOS') {
      result = result.filter(e => e.estado === estadoFiltro);
    }
    if (servicioFiltro !== 'TODOS') {
      result = result.filter(e => e.tipo === servicioFiltro);
    }
    if (soloCriticos) {
      result = result.filter(
        e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) && isCriticalIncident(e)
      );
    }

    const activeSearch = (searchQuery || searchValue).trim().toLowerCase();
    if (activeSearch !== '') {
      result = result.filter(
        e =>
          (e.vecinoNombre && e.vecinoNombre.toLowerCase().includes(activeSearch)) ||
          (e.vecinoDni && e.vecinoDni.includes(activeSearch)) ||
          (e.vecinoId && e.vecinoId.toLowerCase().includes(activeSearch)) ||
          e.id.toLowerCase().includes(activeSearch)
      );
    }

    return [...result].sort((a, b) => {
      const pA = getPrioridadEstado(a.estado, a.prioridad, a.esCoaccion);
      const pB = getPrioridadEstado(b.estado, b.prioridad, b.esCoaccion);
      if (pA !== pB) return pA - pB;
      return b.timestampMs - a.timestampMs;
    });
  }, [emergencias, queueActiva, estadoFiltro, servicioFiltro, soloCriticos, searchValue, searchQuery]);

  const hasActiveFilters =
    queueActiva !== 'TODAS' ||
    estadoFiltro !== 'TODOS' ||
    servicioFiltro !== 'TODOS' ||
    soloCriticos ||
    Boolean(searchValue || searchQuery);

  const resetFilters = () => {
    setQueueIndex(0);
    setEstadoFiltro('TODOS');
    setServicioFiltro('TODOS');
    setSoloCriticos(false);
    setSearchValue('');
    setSearchQuery('');
  };

  const tabs: C3TabItem[] = QUEUE_KEYS.map(key => ({
    key,
    label: QUEUE_LABELS[key],
    count:
      key === 'TODAS'
        ? emergencias.length
        : emergencias.filter(e => matchesQueue(e.estado, key)).length,
  }));

  const columns = useMemo(
    () =>
      createIncidentesColumns({
        patrulleros,
        unidadMap,
        now,
        onAssignUnit: (emergenciaId, unidadId) => void asignarManualmente(emergenciaId, unidadId),
        onMarkEnSitio: emergenciaId => void marcarEnSitio(emergenciaId),
        onOpenOperation: abrirOperacion,
        onSelectDetail: setSelectedDetailId,
      }),
    [patrulleros, unidadMap, asignarManualmente, marcarEnSitio, abrirOperacion, now]
  );

  const table = useLegacyTable({
    data: emergenciasFiltradas,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: 20,
      },
    },
  });

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-20 animate-pulse rounded-xl border border-c3-border bg-c3-surface" />
          ))}
        </div>
        <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface">
          <table className="data-table opacity-50">
            <thead>
              <tr>
                <th>Incidente</th>
                <th>Estado</th>
                <th>Vecino</th>
                <th>Unidad</th>
                <th>Evidencia</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4, 5].map(i => (
                <tr key={i}>
                  <td colSpan={6}>
                    <div className="c3-skeleton-row" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const visibleIncidents = table.getRowModel().rows.map(r => r.original);
  const selectedUnitName =
    selectedDetail?.patrullaAsignadaId
      ? (unidadMap[selectedDetail.patrullaAsignadaId]?.nombre ?? selectedDetail.patrullaAsignadaId)
      : null;
  const selectedSupportUnitName =
    selectedDetail?.patrullaApoyoId
      ? (unidadMap[selectedDetail.patrullaApoyoId]?.nombre ?? selectedDetail.patrullaApoyoId)
      : null;

  return (
    <div className="space-y-4" role="region" aria-label="Tabla de emergencias">
      {emergenciasError && (
        <div
          role="alert"
          className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
        >
          {emergenciasError}
        </div>
      )}

      <IncidentesToolbar
        rol={rol}
        kpiCounts={kpiCounts}
        queueActiva={queueActiva}
        queueIndex={queueIndex}
        soloCriticos={soloCriticos}
        viewMode={viewMode}
        tabs={tabs}
        searchValue={searchValue}
        searchOptions={searchOptions}
        servicioFiltro={servicioFiltro}
        estadoFiltro={estadoFiltro}
        hasActiveFilters={hasActiveFilters}
        filteredCount={emergenciasFiltradas.length}
        totalCount={emergencias.length}
        onSelectQueueIndex={setQueueIndex}
        onSetSoloCriticos={setSoloCriticos}
        onChangeViewMode={setViewMode}
        onSearchValueChange={val => {
          setSearchValue(val);
          if (!val) setSearchQuery('');
        }}
        onSearchQueryChange={setSearchQuery}
        onServicioChange={setServicioFiltro}
        onEstadoChange={setEstadoFiltro}
        onResetFilters={resetFilters}
      />

      {/* Contenido en Lista o Tarjetas */}
      {emergenciasFiltradas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-c3-border bg-c3-surface px-6 py-14 text-center text-sm text-c3-text-muted shadow-xs">
          <Inbox size={34} aria-hidden="true" className="opacity-60" />
          <span>
            {emergencias.length === 0
              ? 'Sin emergencias registradas.'
              : 'No se encontraron emergencias con los filtros actuales.'}
          </span>
          {hasActiveFilters && (
            <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm mt-1">
              Restablecer filtros
            </button>
          )}
        </div>
      ) : viewMode === 'tarjetas' ? (
        <IncidentesCards
          emergencias={visibleIncidents}
          patrulleros={patrulleros}
          unidadMap={unidadMap}
          now={now}
          onAssignUnit={(emergenciaId, unidadId) => void asignarManualmente(emergenciaId, unidadId)}
          onMarkEnSitio={emergenciaId => void marcarEnSitio(emergenciaId)}
          onOpenOperation={abrirOperacion}
          onSelectDetail={item => setSelectedDetailId(item.id)}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="data-table w-full border-collapse" aria-describedby="emergencias-caption">
              <caption id="emergencias-caption" className="sr-only">
                Registro de emergencias activas y resueltas del distrito de Chaclacayo
              </caption>
              <thead>
                {table.getHeaderGroups().map(headerGroup => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <th key={header.id} scope="col">
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 bg-transparent p-0 font-bold text-inherit cursor-pointer hover:text-c3-accent"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            <ArrowUpDown size={13} className="opacity-60" aria-hidden="true" />
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row, index) => {
                  const e = row.original;
                  const isCriticalActive =
                    !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) && isCriticalIncident(e);

                  return (
                    <tr
                      key={e.id}
                      className={cn('animated-row', isCriticalActive && 'row--coaccion')}
                      style={{
                        animationDelay: `${Math.min(index, 12) * 0.03}s`,
                        outline: e.requiereEscalamiento ? '2px solid var(--c3-danger)' : undefined,
                      }}
                    >
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <C3Pagination
        pageIndex={table.getState().pagination.pageIndex}
        pageCount={table.getPageCount()}
        totalItems={emergenciasFiltradas.length}
        itemLabel="incidentes"
        canPrevious={table.getCanPreviousPage()}
        canNext={table.getCanNextPage()}
        onPrevious={() => table.previousPage()}
        onNext={() => table.nextPage()}
      />

      <IncidenteDetailDrawer
        emergencia={selectedDetail}
        unidadNombre={selectedUnitName}
        unidadApoyoNombre={selectedSupportUnitName}
        onClose={() => {
          setSelectedDetailId(null);
          if (initialIncidenteId) {
            setDismissedInitialId(initialIncidenteId);
            onDismissInitialIncidente?.();
          }
        }}
        onMarkEnSitio={emergenciaId => void marcarEnSitio(emergenciaId)}
        onOpenOperation={abrirOperacion}
      />

      <OperacionEmergenciaDialog
        operacion={operacion}
        motivoOperacion={motivoOperacion}
        esFalsaAlarma={esFalsaAlarma}
        operacionEnCurso={operacionEnCurso}
        operacionError={operacionError}
        onChangeMotivo={setMotivoOperacion}
        onChangeFalsaAlarma={setEsFalsaAlarma}
        onClose={cerrarOperacion}
        onSubmit={ejecutarOperacion}
      />
    </div>
  );
};
