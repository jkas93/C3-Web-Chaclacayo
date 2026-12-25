import { useMemo, useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useUsuarios } from '../hooks/useUsuarios';
import { useViewMode } from '../hooks/useViewMode';
import { useAuth } from '../context/AuthContext';
import { doc, getDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../services/firebase';
import type { Usuario } from '../types/Usuario';
import {
  C3Listbox,
  C3MetricCard,
  C3Pagination,
  C3StatusBadge,
  C3Tabs,
  C3ViewToggle,
} from '../components/ui';
import type { C3TabItem } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { VecinosTable } from '../components/usuarios/VecinosTable';
import { VecinosCards } from '../components/usuarios/VecinosCards';
import { VecinoDetailDrawer } from '../components/usuarios/VecinoDetailDrawer';
import {
  DesactivarVecinoDialog,
  ProvisionarClaveDialog,
  ResetDispositivoDialog,
} from '../components/usuarios/VecinoSecurityDialogs';
import {
  sortVecinos,
  VECINO_ESTADO_TABS,
  VECINO_SORT_OPTIONS,
  type VecinoEstadoFilter,
  type VecinoSortKey,
} from '../components/usuarios/vecinosUtils';
import {
  Inbox,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Users,
  UserX,
  WifiOff,
} from 'lucide-react';
import { cn } from '../lib/utils';

const ITEMS_PER_PAGE_CARDS = 12;

export const UsuariosPage = () => {
  const { usuarios, loading, error: usuariosError, truncated } = useUsuarios();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useViewMode('c3_view_vecinos', 'lista');

  const [estadoTabIndex, setEstadoTabIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<VecinoSortKey>('RECIENTES');
  const [soloConEmergencia, setSoloConEmergencia] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedDetail, setSelectedDetail] = useState<Usuario | null>(null);
  const [directDniLookup, setDirectDniLookup] = useState<{
    dni: string;
    usuario: Usuario | null;
  } | null>(null);

  const trimmedSearch = searchTerm.trim();
  const isExactDniQuery = /^\d{8}$/.test(trimmedSearch);
  const hasInLoaded = useMemo(
    () => (isExactDniQuery ? usuarios.some(u => u.dni === trimmedSearch) : true),
    [isExactDniQuery, usuarios, trimmedSearch]
  );

  useEffect(() => {
    if (!isExactDniQuery || hasInLoaded) return;
    let active = true;
    getDoc(doc(db, 'usuarios', trimmedSearch))
      .then(snap => {
        if (!active) return;
        setDirectDniLookup({
          dni: trimmedSearch,
          usuario: snap.exists() ? ({ uid: snap.id, ...snap.data() } as Usuario) : null,
        });
      })
      .catch(() => {
        if (!active) return;
        setDirectDniLookup({ dni: trimmedSearch, usuario: null });
      });
    return () => {
      active = false;
    };
  }, [isExactDniQuery, hasInLoaded, trimmedSearch]);

  // Security confirmation states
  const [resettingDni, setResettingDni] = useState<string | null>(null);
  const [resetTargetDni, setResetTargetDni] = useState<string | null>(null);
  const [provisioningDni, setProvisioningDni] = useState<string | null>(null);
  const [isProvisionOpen, setIsProvisionOpen] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    dni: '',
    claveTemporal: '',
    confirmarClave: '',
  });
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [provisionNotice, setProvisionNotice] = useState<string | null>(null);
  const [deactivatingDni, setDeactivatingDni] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<{
    dni: string;
    motivo: string;
    error: string | null;
  } | null>(null);

  const estadoFiltro: VecinoEstadoFilter =
    VECINO_ESTADO_TABS[estadoTabIndex]?.key ?? 'TODOS';

  const counts = useMemo(() => {
    let vinculados = 0;
    let sinDispositivo = 0;
    let inactivos = 0;

    usuarios.forEach(u => {
      if (u.deviceId) vinculados++;
      else sinDispositivo++;
      if (u.activo === false) inactivos++;
    });

    return {
      total: usuarios.length,
      vinculados,
      sinDispositivo,
      inactivos,
    };
  }, [usuarios]);

  const matchedExtraVecino = useMemo(
    () =>
      isExactDniQuery &&
      !hasInLoaded &&
      directDniLookup?.dni === trimmedSearch &&
      directDniLookup.usuario
        ? directDniLookup.usuario
        : null,
    [isExactDniQuery, hasInLoaded, directDniLookup, trimmedSearch]
  );

  const usuariosFiltrados = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const pool = matchedExtraVecino ? [matchedExtraVecino, ...usuarios] : usuarios;
    const filtered = pool.filter(u => {
      if (estadoFiltro === 'VINCULADOS' && !u.deviceId) return false;
      if (estadoFiltro === 'SIN_DISPOSITIVO' && Boolean(u.deviceId)) return false;
      if (estadoFiltro === 'INACTIVOS' && u.activo !== false) return false;
      if (soloConEmergencia && !u.contactoEmergenciaNombre) return false;
      if (!q) return true;
      return (
        u.dni.toLowerCase().includes(q) ||
        u.nombre.toLowerCase().includes(q) ||
        u.telefono.toLowerCase().includes(q) ||
        (u.direccion?.toLowerCase().includes(q) ?? false)
      );
    });

    return sortVecinos(filtered, sortBy);
  }, [usuarios, matchedExtraVecino, estadoFiltro, soloConEmergencia, searchTerm, sortBy]);

  const pageCount = Math.max(1, Math.ceil(usuariosFiltrados.length / ITEMS_PER_PAGE_CARDS));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const paginatedVecinos = usuariosFiltrados.slice(
    safePageIndex * ITEMS_PER_PAGE_CARDS,
    (safePageIndex + 1) * ITEMS_PER_PAGE_CARDS
  );

  const hasActiveFilters =
    estadoFiltro !== 'TODOS' ||
    soloConEmergencia ||
    searchTerm.trim() !== '' ||
    sortBy !== 'RECIENTES';

  const resetFilters = () => {
    setEstadoTabIndex(0);
    setSoloConEmergencia(false);
    setSearchTerm('');
    setSortBy('RECIENTES');
    setPageIndex(0);
  };

  const handleResetDispositivo = async () => {
    if (!resetTargetDni) return;
    const dni = resetTargetDni;
    setResettingDni(dni);
    try {
      const resetFn = httpsCallable(functions, 'resetearDispositivoVecino');
      await resetFn({ vecinoDni: dni });
      setResetTargetDni(null);
      showToast(`Dispositivo del vecino ${dni} reseteado correctamente.`, 'success');
    } catch (error) {
      showToast(getFriendlyErrorMessage(error, 'No se pudo resetear el dispositivo.'), 'error');
    } finally {
      setResettingDni(null);
    }
  };

  const openProvisionModal = useCallback((dni: string) => {
    setProvisionError(null);
    setProvisionForm({ dni, claveTemporal: '', confirmarClave: '' });
    setIsProvisionOpen(true);
  }, []);

  const handleProvisionarAcceso = async (e: React.FormEvent) => {
    e.preventDefault();
    const { dni, claveTemporal, confirmarClave } = provisionForm;
    setProvisionError(null);
    setProvisionNotice(null);
    if (claveTemporal.length < 8 || claveTemporal.length > 128) {
      return setProvisionError('La clave temporal debe tener entre 8 y 128 caracteres.');
    }
    if (/\s/.test(claveTemporal)) {
      return setProvisionError('La clave temporal no puede contener espacios.');
    }
    if (claveTemporal !== confirmarClave) {
      return setProvisionError('Las claves temporales no coinciden.');
    }

    setProvisioningDni(dni);
    try {
      const provisionar = httpsCallable(functions, 'provisionarAccesoVecino');
      await provisionar({ dni, claveTemporal });
      setIsProvisionOpen(false);
      setProvisionForm({ dni: '', claveTemporal: '', confirmarClave: '' });
      setProvisionNotice(
        `Acceso de ${dni} provisionado. Entregue la clave temporal personalmente al vecino.`
      );
      showToast(`Acceso temporal provisionado para ${dni}.`, 'success');
    } catch (error) {
      setProvisionError(getFriendlyErrorMessage(error, 'No se pudo provisionar el acceso.'));
    } finally {
      setProvisioningDni(null);
    }
  };

  const handleDesactivarVecino = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deactivateTarget) return;
    const motivo = deactivateTarget.motivo.trim();
    if (motivo.length < 5) {
      setDeactivateTarget({
        ...deactivateTarget,
        error: 'Indique un motivo de al menos 5 caracteres.',
      });
      return;
    }

    setDeactivatingDni(deactivateTarget.dni);
    try {
      const desactivar = httpsCallable(functions, 'desactivarVecino');
      await desactivar({ dni: deactivateTarget.dni, motivo });
      showToast(`Vecino ${deactivateTarget.dni} desactivado y sesión revocada.`, 'success');
      setDeactivateTarget(null);
    } catch (error) {
      setDeactivateTarget(prev =>
        prev
          ? {
              ...prev,
              error: getFriendlyErrorMessage(error, 'No se pudo desactivar al vecino.'),
            }
          : null
      );
    } finally {
      setDeactivatingDni(null);
    }
  };

  const tabs: C3TabItem[] = VECINO_ESTADO_TABS.map(tab => {
    let count = counts.total;
    if (tab.key === 'VINCULADOS') count = counts.vinculados;
    else if (tab.key === 'SIN_DISPOSITIVO') count = counts.sinDispositivo;
    else if (tab.key === 'INACTIVOS') count = counts.inactivos;
    return { key: tab.key, label: tab.label, count };
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
              id="usuarios-heading"
            >
              Registro de Vecinos
            </h1>
            <C3StatusBadge label={`Total: ${counts.total}`} color="var(--c3-info)" />
          </div>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Padrón vecinal, vinculación de dispositivos y credenciales de emergencia
          </p>
        </div>

        {isAdmin && (
          <Link to="/usuarios/nuevo" className="btn btn--primary no-underline">
            <Plus size={16} aria-hidden="true" /> Registrar Vecino
          </Link>
        )}
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="usuarios-heading"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-4">
          {usuariosError && (
            <div
              role="alert"
              className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
            >
              {usuariosError}
            </div>
          )}

          {truncated && (
            <div
              role="status"
              className="rounded-xl border border-c3-warning/40 bg-c3-warning-bg px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200"
            >
              Mostrando los últimos 200 registros del padrón. Puede ingresar un DNI exacto de 8
              dígitos en el buscador para consultar fuera de este lote.
            </div>
          )}

          {matchedExtraVecino && (
            <div
              role="status"
              className="rounded-xl border border-c3-info/40 bg-c3-accent-soft px-4 py-2.5 text-xs font-medium text-c3-text"
            >
              Vecino <strong>{matchedExtraVecino.nombre}</strong> (DNI {matchedExtraVecino.dni})
              localizado mediante consulta directa en Firestore.
            </div>
          )}

          {provisionNotice && (
            <div
              role="status"
              className="rounded-xl border border-c3-success/40 bg-c3-success-bg px-4 py-2.5 text-xs font-semibold text-c3-success"
            >
              {provisionNotice}
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <C3MetricCard
              label="Total Padrón"
              value={counts.total}
              color="var(--c3-info)"
              icon={<Users size={18} />}
              active={estadoFiltro === 'TODOS' && !soloConEmergencia}
              onClick={resetFilters}
            />
            <C3MetricCard
              label="Vinculados"
              value={counts.vinculados}
              color="var(--c3-state-success)"
              icon={<Smartphone size={18} />}
              active={estadoFiltro === 'VINCULADOS'}
              onClick={() => {
                setEstadoTabIndex(estadoFiltro === 'VINCULADOS' ? 0 : 1);
                setPageIndex(0);
              }}
            />
            <C3MetricCard
              label="Sin Dispositivo"
              value={counts.sinDispositivo}
              color="var(--c3-state-en-route)"
              icon={<WifiOff size={18} />}
              active={estadoFiltro === 'SIN_DISPOSITIVO'}
              onClick={() => {
                setEstadoTabIndex(estadoFiltro === 'SIN_DISPOSITIVO' ? 0 : 2);
                setPageIndex(0);
              }}
            />
            <C3MetricCard
              label="Inactivos"
              value={counts.inactivos}
              color="var(--c3-danger)"
              icon={<UserX size={18} />}
              active={estadoFiltro === 'INACTIVOS'}
              onClick={() => {
                setEstadoTabIndex(estadoFiltro === 'INACTIVOS' ? 0 : 3);
                setPageIndex(0);
              }}
            />
          </div>

          {/* Barra de filtros */}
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
                ariaLabel="Filtros de estado de vecinos"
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
              <div className="relative w-full sm:w-72">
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
                  placeholder="Buscar por DNI, nombre, teléfono o dirección..."
                  aria-label="Buscar vecino"
                />
              </div>

              <div className="w-full sm:w-48">
                <C3Listbox
                  value={sortBy}
                  onChange={val => {
                    setSortBy(val as VecinoSortKey);
                    setPageIndex(0);
                  }}
                  options={VECINO_SORT_OPTIONS}
                  placeholder="Ordenar por"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSoloConEmergencia(prev => !prev);
                  setPageIndex(0);
                }}
                aria-pressed={soloConEmergencia}
                className={cn(
                  'btn btn--sm',
                  soloConEmergencia
                    ? 'border border-c3-accent bg-c3-accent-soft text-c3-accent'
                    : 'btn--ghost'
                )}
              >
                <Phone size={13} aria-hidden="true" />
                Con contacto emergencia
              </button>

              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm">
                  <RotateCcw size={13} aria-hidden="true" />
                  Limpiar
                </button>
              )}

              <span className="c3-tabular ml-auto text-xs font-medium text-c3-text-muted">
                Mostrando <strong className="text-c3-text">{usuariosFiltrados.length}</strong> de{' '}
                {usuarios.length}
              </span>
            </div>
          </div>

          {loading ? (
            <p role="status" aria-live="polite" className="text-sm text-c3-text-muted">
              Cargando vecinos...
            </p>
          ) : usuariosFiltrados.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-c3-border bg-c3-surface px-6 py-12 text-center text-sm text-c3-text-muted shadow-xs">
              <Inbox size={32} aria-hidden="true" className="opacity-60" />
              <span>
                {usuarios.length === 0
                  ? 'No hay vecinos registrados.'
                  : 'Sin coincidencias para el filtro aplicado.'}
              </span>
              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm mt-1">
                  Restablecer filtros
                </button>
              )}
            </div>
          ) : viewMode === 'tarjetas' ? (
            <>
              <VecinosCards
                vecinos={paginatedVecinos}
                isAdmin={isAdmin}
                provisioningDni={provisioningDni}
                deactivatingDni={deactivatingDni}
                onSelectDetail={setSelectedDetail}
                onOpenProvision={openProvisionModal}
                onOpenDeactivate={dni => setDeactivateTarget({ dni, motivo: '', error: null })}
                onOpenResetDevice={dni => setResetTargetDni(dni)}
              />
              <C3Pagination
                pageIndex={safePageIndex}
                pageCount={pageCount}
                totalItems={usuariosFiltrados.length}
                itemLabel="vecinos"
                canPrevious={safePageIndex > 0}
                canNext={safePageIndex < pageCount - 1}
                onPrevious={() => setPageIndex(p => Math.max(0, p - 1))}
                onNext={() => setPageIndex(p => Math.min(pageCount - 1, p + 1))}
              />
            </>
          ) : (
            <VecinosTable
              vecinos={usuariosFiltrados}
              isAdmin={isAdmin}
              provisioningDni={provisioningDni}
              deactivatingDni={deactivatingDni}
              onSelectDetail={setSelectedDetail}
              onOpenProvision={openProvisionModal}
              onOpenDeactivate={dni => setDeactivateTarget({ dni, motivo: '', error: null })}
              onOpenResetDevice={dni => setResetTargetDni(dni)}
            />
          )}
        </div>
      </div>

      <VecinoDetailDrawer
        vecino={selectedDetail}
        isAdmin={isAdmin}
        onClose={() => setSelectedDetail(null)}
        onOpenProvision={openProvisionModal}
        onOpenResetDevice={dni => setResetTargetDni(dni)}
        onOpenDeactivate={dni => setDeactivateTarget({ dni, motivo: '', error: null })}
      />

      <ProvisionarClaveDialog
        open={isProvisionOpen}
        dni={provisionForm.dni}
        claveTemporal={provisionForm.claveTemporal}
        confirmarClave={provisionForm.confirmarClave}
        error={provisionError}
        busy={provisioningDni !== null}
        onChange={patch => setProvisionForm(prev => ({ ...prev, ...patch }))}
        onClose={() => {
          if (provisioningDni === null) setIsProvisionOpen(false);
        }}
        onSubmit={handleProvisionarAcceso}
      />

      <DesactivarVecinoDialog
        target={deactivateTarget}
        busy={deactivatingDni !== null}
        onChangeMotivo={motivo =>
          setDeactivateTarget(prev => (prev ? { ...prev, motivo, error: null } : null))
        }
        onClose={() => {
          if (deactivatingDni === null) setDeactivateTarget(null);
        }}
        onSubmit={handleDesactivarVecino}
      />

      <ResetDispositivoDialog
        targetDni={resetTargetDni}
        busy={resettingDni !== null}
        onClose={() => {
          if (resettingDni === null) setResetTargetDni(null);
        }}
        onConfirm={() => void handleResetDispositivo()}
      />
    </div>
  );
};
