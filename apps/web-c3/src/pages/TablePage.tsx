import { useSearchParams } from 'react-router-dom';
import { TablaEmergencias } from '../components/TablaEmergencias';
import { useAuth } from '../context/AuthContext';
import { useEmergencias } from '../hooks/useEmergencias';
import { ESTADOS_EMERGENCIA_SIN_UNIDAD, ESTADOS_EMERGENCIA_TERMINALES } from '../types/enums';
import { C3StatusBadge } from '../components/ui';

export const TablePage = () => {
  const { rol } = useAuth();
  const { emergencias } = useEmergencias(rol);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialIncidenteId = searchParams.get('incidente');

  const handleDismissInitial = () => {
    if (!initialIncidenteId) return;
    const next = new URLSearchParams(searchParams);
    next.delete('incidente');
    setSearchParams(next, { replace: true });
  };

  const activas = emergencias.filter(e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)).length;
  const sinUnidad = emergencias.filter(e => ESTADOS_EMERGENCIA_SIN_UNIDAD.includes(e.estado)).length;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
              id="incidentes-heading"
            >
              Registro de Incidentes
            </h1>
            <C3StatusBadge label={`${activas} activos`} color="var(--c3-info)" />
            {sinUnidad > 0 && (
              <C3StatusBadge label={`${sinUnidad} sin unidad`} color="var(--c3-danger)" />
            )}
          </div>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Priorización operativa por severidad, coacción y estado de despacho
          </p>
        </div>
      </header>
      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="incidentes-heading"
      >
        <div className="mx-auto w-full max-w-[1440px]">
          <TablaEmergencias
            initialIncidenteId={initialIncidenteId}
            onDismissInitialIncidente={handleDismissInitial}
          />
        </div>
      </div>
    </div>
  );
};
