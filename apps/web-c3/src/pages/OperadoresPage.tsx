import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useViewMode } from '../hooks/useViewMode';
import { collection, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../services/firebase';
import { RolOperador, SERVICIO_CONFIG } from '../types/enums';
import type { OperadorC3 } from '../types/Usuario';
import {
  C3Dialog,
  C3Listbox,
  C3MetricCard,
  C3Pagination,
  C3ServiceBadge,
  C3StatusBadge,
  C3Tabs,
  C3ViewToggle,
} from '../components/ui';
import { OperadoresTable } from '../components/operadores/OperadoresTable';
import type { C3ListboxOption, C3TabItem } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import {
  Inbox,
  Mail,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';

type OperadorEstadoFilter = 'TODOS' | 'ACTIVOS' | 'INACTIVOS';

const ESTADO_TABS: { key: OperadorEstadoFilter; label: string }[] = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'ACTIVOS', label: 'Activos' },
  { key: 'INACTIVOS', label: 'Inactivos' },
];

const ITEMS_PER_PAGE_CARDS = 12;

const ROL_FILTER_OPTIONS: C3ListboxOption[] = [
  { value: 'TODOS', label: 'Todos los roles' },
  { value: RolOperador.ADMIN, label: 'Administrador C3' },
  { value: RolOperador.POLICIA, label: SERVICIO_CONFIG.POLICIA.label },
  { value: RolOperador.SALUD, label: SERVICIO_CONFIG.SALUD.label },
  { value: RolOperador.BOMBEROS, label: SERVICIO_CONFIG.BOMBEROS.label },
];

export const OperadoresPage = () => {
  const { isAdmin, user } = useAuth();
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useViewMode('c3_view_operadores', 'lista');
  const [operadores, setOperadores] = useState<OperadorC3[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [estadoTabIndex, setEstadoTabIndex] = useState(0);
  const [rolFiltro, setRolFiltro] = useState('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);
  const [statusDialog, setStatusDialog] = useState<{
    operador: OperadorC3;
    nextActivo: boolean;
    motivo: string;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(
      collection(db, 'operadores_c3'),
      snap => {
        setOperadores(snap.docs.map(d => ({ uid: d.id, ...d.data() } as OperadorC3)));
        setLoadError(null);
        setLoading(false);
      },
      err => {
        setLoadError(getFriendlyErrorMessage(err, 'No se pudo cargar la lista de operadores.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [isAdmin]);

  const counts = useMemo(() => {
    let activos = 0;
    let inactivos = 0;
    let admins = 0;

    operadores.forEach(op => {
      if (op.activo !== false) activos++;
      else inactivos++;
      if (op.rol === RolOperador.ADMIN) admins++;
    });

    return {
      total: operadores.length,
      activos,
      inactivos,
      admins,
    };
  }, [operadores]);

  const estadoFiltro: OperadorEstadoFilter = ESTADO_TABS[estadoTabIndex]?.key ?? 'TODOS';

  const operadoresFiltrados = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return operadores.filter(op => {
      if (estadoFiltro === 'ACTIVOS' && op.activo === false) return false;
      if (estadoFiltro === 'INACTIVOS' && op.activo !== false) return false;
      if (rolFiltro !== 'TODOS' && op.rol !== rolFiltro) return false;
      if (!q) return true;
      return (
        op.nombre.toLowerCase().includes(q) ||
        op.email.toLowerCase().includes(q) ||
        op.rol.toLowerCase().includes(q)
      );
    });
  }, [operadores, estadoFiltro, rolFiltro, searchTerm]);

  const pageCount = Math.max(1, Math.ceil(operadoresFiltrados.length / ITEMS_PER_PAGE_CARDS));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const paginatedOperadores = operadoresFiltrados.slice(
    safePageIndex * ITEMS_PER_PAGE_CARDS,
    (safePageIndex + 1) * ITEMS_PER_PAGE_CARDS
  );

  const hasActiveFilters =
    estadoFiltro !== 'TODOS' || rolFiltro !== 'TODOS' || searchTerm.trim() !== '';

  const resetFilters = () => {
    setEstadoTabIndex(0);
    setRolFiltro('TODOS');
    setSearchTerm('');
    setPageIndex(0);
  };

  const handleConfirmEstado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusDialog) return;
    const { operador, nextActivo, motivo } = statusDialog;
    const trimmed = motivo.trim();
    if (!nextActivo && trimmed.length < 5) {
      setStatusDialog(prev =>
        prev ? { ...prev, error: 'Registre un motivo de al menos 5 caracteres.' } : null
      );
      return;
    }

    setTogglingUid(operador.uid);
    try {
      const cambiarEstado = httpsCallable(functions, 'cambiarEstadoOperadorC3');
      await cambiarEstado({
        uid: operador.uid,
        activo: nextActivo,
        ...(nextActivo ? {} : { motivo: trimmed }),
      });
      setStatusDialog(null);
      showToast(
        nextActivo
          ? `Operador ${operador.nombre} reactivado.`
          : `Operador ${operador.nombre} desactivado.`,
        'success'
      );
    } catch (error) {
      setStatusDialog(prev =>
        prev
          ? { ...prev, error: getFriendlyErrorMessage(error, 'No se pudo actualizar el estado.') }
          : null
      );
    } finally {
      setTogglingUid(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-sm text-c3-text-muted">
        Solo el Administrador puede acceder a esta sección.
      </div>
    );
  }

  const tabs: C3TabItem[] = ESTADO_TABS.map(t => ({
    key: t.key,
    label: t.label,
    count:
      t.key === 'TODOS'
        ? counts.total
        : t.key === 'ACTIVOS'
          ? counts.activos
          : counts.inactivos,
  }));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
              id="operadores-heading"
            >
              Operadores C3
            </h1>
            <C3StatusBadge label={`${counts.total} registrados`} color="var(--c3-info)" />
          </div>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Personal autorizado en consola con control de acceso basado en rol de servicio
          </p>
        </div>
        <Link
          id="add-operador-btn"
          to="/operadores/nuevo"
          className="btn btn--primary no-underline"
          aria-label="Agregar nuevo operador C3"
        >
          <Plus size={16} aria-hidden="true" /> Nuevo Operador
        </Link>
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="operadores-heading"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-c3-warning/40 border-l-4 border-l-c3-warning bg-c3-warning-bg px-4 py-3 text-xs text-c3-text">
            <ShieldCheck size={18} className="shrink-0 text-c3-warning" aria-hidden="true" />
            <div>
              <strong>Nota de seguridad:</strong> Los operadores de servicio (Policía, Salud,
              Bomberos) solo podrán ver las emergencias y unidades de su propio servicio. Los
              operadores ADMIN no se pueden crear desde aquí.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <C3MetricCard
              label="Total Operadores"
              value={counts.total}
              color="var(--c3-info)"
              icon={<Users size={18} />}
              active={estadoFiltro === 'TODOS' && rolFiltro === 'TODOS'}
              onClick={resetFilters}
            />
            <C3MetricCard
              label="Activos"
              value={counts.activos}
              color="var(--c3-state-success)"
              icon={<UserCheck size={18} />}
              active={estadoFiltro === 'ACTIVOS'}
              onClick={() => setEstadoTabIndex(estadoFiltro === 'ACTIVOS' ? 0 : 1)}
            />
            <C3MetricCard
              label="Inactivos"
              value={counts.inactivos}
              color="var(--c3-danger)"
              icon={<UserX size={18} />}
              active={estadoFiltro === 'INACTIVOS'}
              onClick={() => setEstadoTabIndex(estadoFiltro === 'INACTIVOS' ? 0 : 2)}
            />
            <C3MetricCard
              label="Administradores"
              value={counts.admins}
              color="var(--c3-coaction)"
              icon={<Shield size={18} />}
              active={rolFiltro === RolOperador.ADMIN}
              onClick={() =>
                setRolFiltro(prev => (prev === RolOperador.ADMIN ? 'TODOS' : RolOperador.ADMIN))
              }
            />
          </div>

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
                ariaLabel="Filtros de estado de operadores"
              />
              <C3ViewToggle value={viewMode} onChange={setViewMode} />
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
                  placeholder="Buscar por nombre o correo..."
                  aria-label="Buscar operador"
                />
              </div>

              <div className="w-full sm:w-52">
                <C3Listbox
                  value={rolFiltro}
                  onChange={val => {
                    setRolFiltro(val);
                    setPageIndex(0);
                  }}
                  options={ROL_FILTER_OPTIONS}
                  placeholder="Rol / Servicio"
                />
              </div>

              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm">
                  <RotateCcw size={13} aria-hidden="true" />
                  Limpiar
                </button>
              )}

              <span className="c3-tabular ml-auto text-xs font-medium text-c3-text-muted">
                Mostrando <strong className="text-c3-text">{operadoresFiltrados.length}</strong> de{' '}
                {operadores.length}
              </span>
            </div>
          </div>

          {loadError && (
            <div
              role="alert"
              className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
            >
              {loadError}
            </div>
          )}

          {loading ? (
            <p role="status" className="text-sm text-c3-text-muted">
              Cargando operadores...
            </p>
          ) : operadoresFiltrados.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-c3-border bg-c3-surface px-6 py-12 text-center text-sm text-c3-text-muted shadow-xs">
              <Inbox size={32} aria-hidden="true" className="opacity-60" />
              <span>
                {operadores.length === 0
                  ? 'No hay operadores registrados.'
                  : 'No hay operadores que coincidan con los filtros actuales.'}
              </span>
              {hasActiveFilters && (
                <button type="button" onClick={resetFilters} className="btn btn--ghost btn--sm mt-1">
                  Restablecer filtros
                </button>
              )}
            </div>
          ) : viewMode === 'tarjetas' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paginatedOperadores.map(op => {
                  const accentColor =
                    op.rol === RolOperador.ADMIN
                      ? 'var(--c3-coaction)'
                      : (SERVICIO_CONFIG[op.rol]?.color ?? 'var(--c3-info)');
                  return (
                    <article
                      key={op.uid}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-c3-border border-l-4 bg-c3-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
                      style={{ borderLeftColor: accentColor }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <C3ServiceBadge tipo={op.rol} />
                        <C3StatusBadge
                          label={op.activo !== false ? 'Activo' : 'Inactivo'}
                          color={op.activo !== false ? 'var(--c3-state-success)' : 'var(--c3-danger)'}
                        />
                      </div>
                      <div>
                        <h3 className="m-0 truncate text-base font-bold text-c3-text">{op.nombre}</h3>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-c3-text-secondary">
                          <Mail size={13} className="shrink-0 text-c3-text-muted" aria-hidden="true" />
                          <span className="truncate">{op.email}</span>
                        </div>
                      </div>
                      {op.rol !== RolOperador.ADMIN && op.uid !== user?.uid && (
                        <div className="flex items-center justify-end gap-1.5 border-t border-c3-border pt-2.5">
                          <Link
                            to={`/operadores/${encodeURIComponent(op.uid)}/editar`}
                            state={{ operador: op }}
                            className="btn btn--ghost btn--sm no-underline"
                          >
                            <Pencil size={13} aria-hidden="true" /> Editar
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              setStatusDialog({
                                operador: op,
                                nextActivo: op.activo === false,
                                motivo: '',
                                error: null,
                              })
                            }
                            disabled={togglingUid === op.uid}
                            className={
                              op.activo !== false ? 'btn btn--danger btn--sm' : 'btn btn--ghost btn--sm'
                            }
                          >
                            {op.activo !== false ? 'Desactivar' : 'Reactivar'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              <C3Pagination
                pageIndex={safePageIndex}
                pageCount={pageCount}
                totalItems={operadoresFiltrados.length}
                itemLabel="operadores"
                canPrevious={safePageIndex > 0}
                canNext={safePageIndex < pageCount - 1}
                onPrevious={() => setPageIndex(p => Math.max(0, p - 1))}
                onNext={() => setPageIndex(p => Math.min(pageCount - 1, p + 1))}
              />
            </div>
          ) : (
            <OperadoresTable
              operadores={operadoresFiltrados}
              currentUserUid={user?.uid}
              togglingUid={togglingUid}
              onRequestStatusChange={(op, nextActivo) =>
                setStatusDialog({
                  operador: op,
                  nextActivo,
                  motivo: '',
                  error: null,
                })
              }
            />
          )}
        </div>
      </div>

      <C3Dialog
        open={statusDialog !== null}
        onClose={() => {
          if (togglingUid === null) setStatusDialog(null);
        }}
        title={
          statusDialog?.nextActivo ? 'Reactivar operador C3' : 'Desactivar operador C3'
        }
        maxWidth="460px"
      >
        {statusDialog && (
          <form onSubmit={handleConfirmEstado} className="space-y-4">
            <p className="mt-0 text-sm text-c3-text-secondary">
              {statusDialog.nextActivo ? (
                <>
                  ¿Desea reactivar el acceso de <strong>{statusDialog.operador.nombre}</strong> (
                  {statusDialog.operador.email})?
                </>
              ) : (
                <>
                  Se revocarán las sesiones activas de{' '}
                  <strong>{statusDialog.operador.nombre}</strong> ({statusDialog.operador.email}).
                </>
              )}
            </p>

            {statusDialog.error && (
              <div
                role="alert"
                className="rounded-xl border border-c3-danger bg-c3-danger-bg px-3 py-2 text-xs text-c3-danger-text"
              >
                {statusDialog.error}
              </div>
            )}

            {!statusDialog.nextActivo && (
              <div className="form-group mb-0">
                <label htmlFor="op-status-motivo" className="form-label">
                  Motivo de desactivación <span className="text-c3-danger">*</span>
                </label>
                <textarea
                  id="op-status-motivo"
                  rows={3}
                  minLength={5}
                  maxLength={500}
                  required
                  value={statusDialog.motivo}
                  onChange={e =>
                    setStatusDialog(prev =>
                      prev ? { ...prev, motivo: e.target.value, error: null } : null
                    )
                  }
                  className="form-input resize-y"
                  placeholder="Ej. Cese de funciones o rotación de turno"
                  disabled={togglingUid !== null}
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setStatusDialog(null)}
                disabled={togglingUid !== null}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={statusDialog.nextActivo ? 'btn btn--primary' : 'btn btn--danger'}
                disabled={togglingUid !== null}
              >
                {togglingUid !== null
                  ? 'Procesando...'
                  : statusDialog.nextActivo
                    ? 'Confirmar reactivación'
                    : 'Confirmar desactivación'}
              </button>
            </div>
          </form>
        )}
      </C3Dialog>
    </div>
  );
};
