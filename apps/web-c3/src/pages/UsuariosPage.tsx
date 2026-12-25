import { useMemo, useState, useCallback } from 'react';
import { useUsuarios } from '../hooks/useUsuarios';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import type { Usuario } from '../types/Usuario';
import { C3Dialog, C3StatusBadge } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Pencil,
  Phone,
  RotateCcw,
  Search,
  Smartphone,
  UserX,
} from 'lucide-react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import { cn } from '../lib/utils';

const PHONE_REGEX = /^9\d{8}$/;

export const UsuariosPage = () => {
  const { usuarios, loading, error: usuariosError, truncated } = useUsuarios();
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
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
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<
    'TODOS' | 'VINCULADOS' | 'SIN_DISPOSITIVO' | 'INACTIVOS'
  >('TODOS');

  // --- REGISTRO STATE ---
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [regForm, setRegForm] = useState({
    nombre: '',
    dni: '',
    telefono: '',
    direccion: '',
    correo: '',
    fechaNacimiento: '',
    contactoEmergenciaNombre: '',
    contactoEmergenciaTelefono: '',
    claveTemporal: '',
    pinNormal: '',
    pinCoaccion: '',
  });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // --- EDICIÓN STATE ---
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    nombre: '',
    telefono: '',
    direccion: '',
    correo: '',
    fechaNacimiento: '',
    contactoEmergenciaNombre: '',
    contactoEmergenciaTelefono: '',
    dni: '',
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    const {
      nombre,
      dni,
      telefono,
      direccion,
      correo,
      fechaNacimiento,
      contactoEmergenciaNombre,
      contactoEmergenciaTelefono,
      claveTemporal,
      pinNormal,
      pinCoaccion,
    } = regForm;

    if (
      !nombre.trim() ||
      !dni.trim() ||
      !telefono.trim() ||
      !direccion.trim() ||
      !claveTemporal ||
      !pinNormal.trim() ||
      !pinCoaccion.trim()
    ) {
      return setRegError('Complete los campos obligatorios (*).');
    }
    if (!/^\d{8}$/.test(dni.trim())) return setRegError('El DNI debe tener exactamente 8 dígitos.');
    if (!PHONE_REGEX.test(telefono.trim())) {
      return setRegError('Teléfono inválido (debe tener 9 dígitos y empezar con 9).');
    }
    if (
      contactoEmergenciaTelefono.trim() &&
      !PHONE_REGEX.test(contactoEmergenciaTelefono.trim())
    ) {
      return setRegError(
        'El teléfono de contacto de emergencia debe tener 9 dígitos y empezar con 9.'
      );
    }
    if (pinNormal.length !== 4 || pinCoaccion.length !== 4) {
      return setRegError('Los PINs deben ser exactamente de 4 dígitos.');
    }
    if (pinNormal === pinCoaccion) {
      return setRegError('El PIN de coacción debe ser distinto al normal.');
    }
    if (claveTemporal.length < 8 || claveTemporal.length > 128) {
      return setRegError('La clave temporal debe tener entre 8 y 128 caracteres.');
    }
    if (/\s/.test(claveTemporal)) {
      return setRegError('La clave temporal no puede contener espacios.');
    }

    setRegLoading(true);
    try {
      const crearVecino = httpsCallable(functions, 'crearVecino');
      await crearVecino({
        nombre,
        dni,
        telefono,
        direccion,
        correo,
        fechaNacimiento,
        contactoEmergenciaNombre,
        contactoEmergenciaTelefono,
        claveTemporal,
        pinNormal,
        pinCoaccion,
      });

      showToast('Vecino registrado correctamente.', 'success');
      setIsRegisterOpen(false);
      setRegForm({
        nombre: '',
        dni: '',
        telefono: '',
        direccion: '',
        correo: '',
        fechaNacimiento: '',
        contactoEmergenciaNombre: '',
        contactoEmergenciaTelefono: '',
        claveTemporal: '',
        pinNormal: '',
        pinCoaccion: '',
      });
    } catch (err: unknown) {
      setRegError(getFriendlyErrorMessage(err, 'Error al registrar al vecino.'));
    } finally {
      setRegLoading(false);
    }
  };

  const openEditModal = useCallback((u: Usuario) => {
    setEditError(null);
    setEditForm({
      dni: u.dni,
      nombre: u.nombre || '',
      telefono: u.telefono || '',
      direccion: u.direccion || '',
      correo: u.correo || '',
      fechaNacimiento: u.fechaNacimiento || '',
      contactoEmergenciaNombre: u.contactoEmergenciaNombre || '',
      contactoEmergenciaTelefono: u.contactoEmergenciaTelefono || '',
    });
    setIsEditOpen(true);
  }, []);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);

    const {
      dni,
      nombre,
      telefono,
      direccion,
      correo,
      fechaNacimiento,
      contactoEmergenciaNombre,
      contactoEmergenciaTelefono,
    } = editForm;

    if (!nombre.trim() || !telefono.trim() || !direccion.trim()) {
      return setEditError('Complete los campos obligatorios (*).');
    }
    if (!PHONE_REGEX.test(telefono.trim())) {
      return setEditError('Teléfono inválido (9 dígitos, empieza con 9).');
    }
    if (
      contactoEmergenciaTelefono.trim() &&
      !PHONE_REGEX.test(contactoEmergenciaTelefono.trim())
    ) {
      return setEditError(
        'El teléfono de contacto de emergencia debe tener 9 dígitos y empezar con 9.'
      );
    }

    setEditLoading(true);
    try {
      const editarVecino = httpsCallable(functions, 'editarVecino');
      await editarVecino({
        dni,
        nombre,
        telefono,
        direccion,
        correo,
        fechaNacimiento,
        contactoEmergenciaNombre,
        contactoEmergenciaTelefono,
      });

      showToast('Vecino actualizado correctamente.', 'success');
      setIsEditOpen(false);
    } catch (err: unknown) {
      setEditError(getFriendlyErrorMessage(err, 'Error al actualizar al vecino.'));
    } finally {
      setEditLoading(false);
    }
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

  const usuariosFiltrados = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return usuarios.filter(u => {
      if (estadoFiltro === 'VINCULADOS' && !u.deviceId) return false;
      if (estadoFiltro === 'SIN_DISPOSITIVO' && Boolean(u.deviceId)) return false;
      if (estadoFiltro === 'INACTIVOS' && u.activo !== false) return false;
      if (!q) return true;
      return (
        u.dni.toLowerCase().includes(q) ||
        u.nombre.toLowerCase().includes(q) ||
        u.telefono.toLowerCase().includes(q) ||
        (u.direccion?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [usuarios, searchTerm, estadoFiltro]);

  const columns = useMemo<LegacyColumnDef<Usuario>[]>(() => {
    const base: LegacyColumnDef<Usuario>[] = [
      {
        accessorKey: 'dni',
        header: 'DNI',
        cell: ({ row }) => (
          <span className="c3-tabular font-mono font-bold text-c3-text">{row.original.dni}</span>
        ),
      },
      {
        accessorKey: 'nombre',
        header: 'Nombre',
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div>
              <div className="font-semibold text-c3-text">
                {u.nombre}
                {u.activo === false && (
                  <span className="ml-2 rounded-md bg-c3-danger-bg px-1.5 py-0.5 text-[11px] font-bold text-c3-danger-text">
                    Inactivo
                  </span>
                )}
              </div>
              {u.contactoEmergenciaNombre && (
                <small className="mt-0.5 inline-flex items-center gap-1 text-xs text-c3-text-muted">
                  <Phone size={11} aria-hidden="true" />
                  Emergencia: {u.contactoEmergenciaNombre}
                  {u.contactoEmergenciaTelefono ? ` (${u.contactoEmergenciaTelefono})` : ''}
                </small>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'telefono',
        header: 'Teléfono',
        cell: ({ row }) => (
          <span className="c3-tabular font-mono text-xs text-c3-text">{row.original.telefono}</span>
        ),
      },
      {
        accessorKey: 'direccion',
        header: 'Dirección',
        cell: ({ row }) => (
          <span className="text-sm text-c3-text-secondary">{row.original.direccion}</span>
        ),
      },
      {
        accessorKey: 'creadoEnMs',
        header: 'Fecha Registro',
        cell: ({ row }) => (
          <span className="c3-tabular text-xs text-c3-text-secondary">
            {new Date(row.original.creadoEnMs).toLocaleString('es-PE', {
              timeZone: 'America/Lima',
            })}
          </span>
        ),
      },
    ];

    if (isAdmin) {
      base.push(
        {
          id: 'dispositivo',
          header: 'Dispositivo',
          enableSorting: false,
          cell: ({ row }) => {
            const u = row.original;
            return u.deviceId ? (
              <C3StatusBadge
                label={u.deviceId.slice(0, 8)}
                color="var(--c3-state-success)"
                icon={<Smartphone size={12} />}
              />
            ) : (
              <C3StatusBadge label="Sin vincular" color="var(--c3-state-en-route)" />
            );
          },
        },
        {
          id: 'acciones',
          header: 'Acciones',
          enableSorting: false,
          cell: ({ row }) => {
            const u = row.original;
            return (
              <span className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm border-c3-coaction text-c3-coaction"
                  onClick={() => openProvisionModal(u.dni)}
                  disabled={provisioningDni === u.dni}
                  title="Crear o restablecer la clave de acceso"
                >
                  <KeyRound size={12} aria-hidden="true" />
                  {provisioningDni === u.dni ? 'Procesando...' : 'Clave acceso'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm border-c3-info text-c3-info"
                  onClick={() => openEditModal(u)}
                  title="Editar datos del vecino"
                >
                  <Pencil size={12} aria-hidden="true" /> Editar
                </button>

                {u.activo !== false && (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => setDeactivateTarget({ dni: u.dni, motivo: '', error: null })}
                    disabled={deactivatingDni === u.dni}
                    title="Desactivar cuenta y bloquear el acceso"
                  >
                    <UserX size={12} aria-hidden="true" />
                    {deactivatingDni === u.dni ? 'Desactivando...' : 'Desactivar'}
                  </button>
                )}

                {u.deviceId && (
                  <button
                    type="button"
                    id={`reset-device-${u.dni}`}
                    className="btn btn--ghost btn--sm border-amber-600 text-amber-700 dark:text-amber-300"
                    onClick={() => setResetTargetDni(u.dni)}
                    title="Liberar dispositivo"
                  >
                    <RotateCcw size={12} aria-hidden="true" /> Reset
                  </button>
                )}
              </span>
            );
          },
        }
      );
    }

    return base;
  }, [isAdmin, openEditModal, openProvisionModal, provisioningDni, deactivatingDni]);

  const table = useLegacyTable({
    data: usuariosFiltrados,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: 25,
      },
    },
  });

  const colSpanTotal = isAdmin ? 7 : 5;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text" id="usuarios-heading">
            Registro de Vecinos
          </h1>
          <C3StatusBadge label={`Total: ${usuarios.length}`} color="var(--c3-info)" />
        </div>
        {isAdmin && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setIsRegisterOpen(true)}
          >
            + Registrar Vecino
          </button>
        )}
      </header>

      <div className="c3-page-scroll flex-1 overflow-y-auto p-6" role="region" aria-labelledby="usuarios-heading">
        {usuariosError && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
          >
            {usuariosError}
          </div>
        )}

        {truncated && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-c3-warning/40 bg-c3-warning-bg px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200"
          >
            Mostrando los últimos 200 registros del padrón.
          </div>
        )}

        {provisionNotice && (
          <div
            role="status"
            className="mb-3 rounded-xl border border-c3-success/40 bg-c3-success-bg px-4 py-2.5 text-xs font-semibold text-c3-success"
          >
            {provisionNotice}
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface p-3.5 shadow-xs">
          <div className="relative w-full max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-c3-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              className="form-input w-full rounded-xl pl-9 text-sm"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por DNI, nombre o teléfono..."
              aria-label="Buscar vecino"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'TODOS', label: 'Todos' },
                { id: 'VINCULADOS', label: 'Vinculados' },
                { id: 'SIN_DISPOSITIVO', label: 'Sin dispositivo' },
                { id: 'INACTIVOS', label: 'Inactivos' },
              ] as const
            ).map(pill => (
              <button
                key={pill.id}
                type="button"
                className={cn('btn btn--sm', estadoFiltro === pill.id ? 'btn--primary' : 'btn--ghost')}
                onClick={() => setEstadoFiltro(pill.id)}
                aria-pressed={estadoFiltro === pill.id}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p role="status" aria-live="polite" className="text-sm text-c3-text-muted">
            Cargando vecinos...
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
            <div className="overflow-x-auto">
              <table className="data-table w-full border-collapse" aria-describedby="usuarios-caption">
                <caption id="usuarios-caption" className="sr-only">
                  Listado de vecinos registrados en el sistema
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
                  {table.getRowModel().rows.map(row => (
                    <tr key={row.id} style={{ opacity: row.original.activo === false ? 0.65 : 1 }}>
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {usuariosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={colSpanTotal} className="px-6 py-8 text-center text-sm text-c3-text-muted">
                        {usuarios.length === 0
                          ? 'No hay vecinos registrados.'
                          : 'Sin coincidencias para el filtro aplicado.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {table.getPageCount() > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-c3-border px-4 py-3 text-xs text-c3-text-secondary">
                <span className="c3-tabular">
                  Página {table.getState().pagination.pageIndex + 1} de {table.getPageCount()} (
                  {usuariosFiltrados.length} vecinos)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                    className="btn btn--ghost btn--sm"
                  >
                    <ChevronLeft size={14} aria-hidden="true" /> Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                    className="btn btn--ghost btn--sm"
                  >
                    Siguiente <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* --- MODAL REGISTRAR --- */}
      <C3Dialog
        open={isRegisterOpen}
        onClose={() => {
          if (!regLoading) {
            setIsRegisterOpen(false);
            setRegError(null);
          }
        }}
        title="Registrar Nuevo Vecino"
        maxWidth="640px"
      >
        {regError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
          >
            {regError}
          </div>
        )}
        <form onSubmit={handleRegister}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="m-0 mb-3 border-b border-c3-border pb-1.5 text-sm font-bold text-c3-info">
                Datos Principales (*)
              </h3>
              <div className="form-group">
                <label htmlFor="reg-dni" className="form-label">
                  DNI (*)
                </label>
                <input
                  id="reg-dni"
                  className="form-input"
                  type="text"
                  maxLength={8}
                  value={regForm.dni}
                  onChange={e => setRegForm({ ...regForm, dni: e.target.value.replace(/\D/g, '') })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-nombre" className="form-label">
                  Nombre Completo (*)
                </label>
                <input
                  id="reg-nombre"
                  className="form-input"
                  type="text"
                  value={regForm.nombre}
                  onChange={e => setRegForm({ ...regForm, nombre: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-telefono" className="form-label">
                  Teléfono (*)
                </label>
                <input
                  id="reg-telefono"
                  className="form-input"
                  type="text"
                  maxLength={9}
                  value={regForm.telefono}
                  onChange={e =>
                    setRegForm({ ...regForm, telefono: e.target.value.replace(/\D/g, '') })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-direccion" className="form-label">
                  Dirección (*)
                </label>
                <input
                  id="reg-direccion"
                  className="form-input"
                  type="text"
                  value={regForm.direccion}
                  onChange={e => setRegForm({ ...regForm, direccion: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <h3 className="m-0 mb-3 border-b border-c3-border pb-1.5 text-sm font-bold text-c3-success">
                Perfil y Emergencia
              </h3>
              <div className="form-group">
                <label htmlFor="reg-correo" className="form-label">
                  Correo Electrónico
                </label>
                <input
                  id="reg-correo"
                  className="form-input"
                  type="email"
                  value={regForm.correo}
                  onChange={e => setRegForm({ ...regForm, correo: e.target.value })}
                  placeholder="Opcional"
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-fecha-nac" className="form-label">
                  Fecha de Nacimiento
                </label>
                <input
                  id="reg-fecha-nac"
                  className="form-input"
                  type="date"
                  value={regForm.fechaNacimiento}
                  onChange={e => setRegForm({ ...regForm, fechaNacimiento: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-contacto-nombre" className="form-label">
                  Contacto: Nombre
                </label>
                <input
                  id="reg-contacto-nombre"
                  className="form-input"
                  type="text"
                  value={regForm.contactoEmergenciaNombre}
                  onChange={e =>
                    setRegForm({ ...regForm, contactoEmergenciaNombre: e.target.value })
                  }
                  placeholder="Familiar, amigo..."
                />
              </div>
              <div className="form-group">
                <label htmlFor="reg-contacto-tel" className="form-label">
                  Contacto: Teléfono
                </label>
                <input
                  id="reg-contacto-tel"
                  className="form-input"
                  type="text"
                  maxLength={9}
                  value={regForm.contactoEmergenciaTelefono}
                  onChange={e =>
                    setRegForm({
                      ...regForm,
                      contactoEmergenciaTelefono: e.target.value.replace(/\D/g, ''),
                    })
                  }
                  placeholder="999888777"
                />
              </div>
            </div>
          </div>

          <div className="form-group mt-2">
            <label htmlFor="reg-clave-temporal" className="form-label">
              Clave temporal de acceso (*)
            </label>
            <input
              id="reg-clave-temporal"
              className="form-input"
              type="password"
              minLength={8}
              maxLength={128}
              value={regForm.claveTemporal}
              onChange={e => setRegForm({ ...regForm, claveTemporal: e.target.value })}
              placeholder="Mínimo 8 caracteres, sin espacios"
              required
            />
            <small className="text-xs text-c3-text-muted">
              Entréguela personalmente al vecino; no se almacena en el navegador.
            </small>
          </div>

          <h3 className="m-0 mt-4 mb-3 border-b border-c3-border pb-1.5 text-sm font-bold text-c3-danger-text">
            Seguridad de Pines (*)
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label htmlFor="reg-pin-normal" className="form-label">
                PIN Normal (*)
              </label>
              <input
                id="reg-pin-normal"
                className="form-input"
                type="password"
                maxLength={4}
                value={regForm.pinNormal}
                onChange={e =>
                  setRegForm({ ...regForm, pinNormal: e.target.value.replace(/\D/g, '') })
                }
                placeholder="4 dígitos"
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="reg-pin-coaccion" className="form-label">
                PIN Coacción (*)
              </label>
              <input
                id="reg-pin-coaccion"
                className="form-input"
                type="password"
                maxLength={4}
                value={regForm.pinCoaccion}
                onChange={e =>
                  setRegForm({ ...regForm, pinCoaccion: e.target.value.replace(/\D/g, '') })
                }
                placeholder="4 dígitos"
                required
              />
            </div>
          </div>

          <div className="mt-6 flex gap-2">
            <button type="submit" className="btn btn--primary flex-1" disabled={regLoading}>
              {regLoading ? 'Registrando...' : 'Registrar Vecino'}
            </button>
            <button
              type="button"
              className="btn btn--ghost flex-1"
              onClick={() => setIsRegisterOpen(false)}
              disabled={regLoading}
            >
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL PROVISIONAR ACCESO --- */}
      <C3Dialog
        open={isProvisionOpen}
        onClose={() => {
          if (provisioningDni === null) setIsProvisionOpen(false);
        }}
        title="Crear clave temporal"
        maxWidth="460px"
      >
        <p className="mb-4 mt-0 text-sm text-c3-text-muted">
          Vecino con DNI {provisionForm.dni}. La clave se invalidará cuando el vecino cree su clave
          personal.
        </p>
        {provisionError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
          >
            {provisionError}
          </div>
        )}
        <form onSubmit={handleProvisionarAcceso}>
          <div className="form-group">
            <label className="form-label" htmlFor="provision-access-key">
              Nueva clave temporal
            </label>
            <input
              id="provision-access-key"
              className="form-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              value={provisionForm.claveTemporal}
              onChange={e => setProvisionForm({ ...provisionForm, claveTemporal: e.target.value })}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="provision-access-key-confirm">
              Confirmar clave temporal
            </label>
            <input
              id="provision-access-key-confirm"
              className="form-input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              value={provisionForm.confirmarClave}
              onChange={e =>
                setProvisionForm({ ...provisionForm, confirmarClave: e.target.value })
              }
              required
            />
          </div>
          <small className="text-xs text-c3-text-muted">
            Entréguela personalmente; la consola no la almacenará ni volverá a mostrarla.
          </small>
          <div className="mt-6 flex gap-2">
            <button
              type="submit"
              className="btn btn--primary flex-1"
              disabled={provisioningDni !== null}
            >
              {provisioningDni ? 'Provisionando...' : 'Confirmar acceso'}
            </button>
            <button
              type="button"
              className="btn btn--ghost flex-1"
              onClick={() => setIsProvisionOpen(false)}
              disabled={provisioningDni !== null}
            >
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL EDITAR --- */}
      <C3Dialog
        open={isEditOpen}
        onClose={() => {
          if (!editLoading) setIsEditOpen(false);
        }}
        title={`Editar Vecino (DNI: ${editForm.dni})`}
        maxWidth="620px"
      >
        <p className="mb-4 mt-0 text-xs text-c3-text-muted">
          Nota: El DNI y los PINs no se pueden editar por seguridad.
        </p>

        {editError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
          >
            {editError}
          </div>
        )}

        <form onSubmit={handleEditSubmit}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="m-0 mb-3 border-b border-c3-border pb-1.5 text-sm font-bold text-c3-info">
                Datos Principales (*)
              </h3>
              <div className="form-group">
                <label htmlFor="edit-nombre" className="form-label">
                  Nombre Completo (*)
                </label>
                <input
                  id="edit-nombre"
                  className="form-input"
                  type="text"
                  value={editForm.nombre}
                  onChange={e => setEditForm({ ...editForm, nombre: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-telefono" className="form-label">
                  Teléfono (*)
                </label>
                <input
                  id="edit-telefono"
                  className="form-input"
                  type="text"
                  maxLength={9}
                  value={editForm.telefono}
                  onChange={e =>
                    setEditForm({ ...editForm, telefono: e.target.value.replace(/\D/g, '') })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-direccion" className="form-label">
                  Dirección (*)
                </label>
                <input
                  id="edit-direccion"
                  className="form-input"
                  type="text"
                  value={editForm.direccion}
                  onChange={e => setEditForm({ ...editForm, direccion: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <h3 className="m-0 mb-3 border-b border-c3-border pb-1.5 text-sm font-bold text-c3-success">
                Perfil y Emergencia
              </h3>
              <div className="form-group">
                <label htmlFor="edit-correo" className="form-label">
                  Correo Electrónico
                </label>
                <input
                  id="edit-correo"
                  className="form-input"
                  type="email"
                  value={editForm.correo}
                  onChange={e => setEditForm({ ...editForm, correo: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-fecha-nac" className="form-label">
                  Fecha de Nacimiento
                </label>
                <input
                  id="edit-fecha-nac"
                  className="form-input"
                  type="date"
                  value={editForm.fechaNacimiento}
                  onChange={e => setEditForm({ ...editForm, fechaNacimiento: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-contacto-nombre" className="form-label">
                  Contacto: Nombre
                </label>
                <input
                  id="edit-contacto-nombre"
                  className="form-input"
                  type="text"
                  value={editForm.contactoEmergenciaNombre}
                  onChange={e =>
                    setEditForm({ ...editForm, contactoEmergenciaNombre: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="edit-contacto-tel" className="form-label">
                  Contacto: Teléfono
                </label>
                <input
                  id="edit-contacto-tel"
                  className="form-input"
                  type="text"
                  maxLength={9}
                  value={editForm.contactoEmergenciaTelefono}
                  onChange={e =>
                    setEditForm({
                      ...editForm,
                      contactoEmergenciaTelefono: e.target.value.replace(/\D/g, ''),
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="mt-6 flex gap-2">
            <button type="submit" className="btn btn--primary flex-1" disabled={editLoading}>
              {editLoading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
            <button
              type="button"
              className="btn btn--ghost flex-1"
              onClick={() => setIsEditOpen(false)}
              disabled={editLoading}
            >
              Cancelar
            </button>
          </div>
        </form>
      </C3Dialog>

      {/* --- MODAL DESACTIVAR VECINO --- */}
      <C3Dialog
        open={deactivateTarget !== null}
        onClose={() => {
          if (deactivatingDni === null) setDeactivateTarget(null);
        }}
        title={`Desactivar vecino (DNI ${deactivateTarget?.dni ?? ''})`}
        maxWidth="480px"
      >
        {deactivateTarget && (
          <form onSubmit={handleDesactivarVecino} className="flex flex-col gap-4">
            <p className="m-0 text-sm text-c3-text-muted">
              Se bloqueará el inicio de sesión del vecino y se revocarán sus sesiones activas.
            </p>
            {deactivateTarget.error && (
              <div
                role="alert"
                className="rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs text-c3-danger-text"
              >
                {deactivateTarget.error}
              </div>
            )}
            <div className="form-group">
              <label htmlFor="desactivar-motivo" className="form-label">
                Motivo de desactivación (*)
              </label>
              <textarea
                id="desactivar-motivo"
                className="form-input"
                rows={3}
                minLength={5}
                value={deactivateTarget.motivo}
                onChange={e =>
                  setDeactivateTarget({
                    ...deactivateTarget,
                    motivo: e.target.value,
                    error: null,
                  })
                }
                required
                autoFocus
                disabled={deactivatingDni !== null}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setDeactivateTarget(null)}
                disabled={deactivatingDni !== null}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn--danger"
                disabled={
                  deactivatingDni !== null || deactivateTarget.motivo.trim().length < 5
                }
              >
                {deactivatingDni ? 'Desactivando...' : 'Desactivar vecino'}
              </button>
            </div>
          </form>
        )}
      </C3Dialog>

      {/* --- MODAL RESET DISPOSITIVO --- */}
      <C3Dialog
        open={resetTargetDni !== null}
        onClose={() => {
          if (resettingDni === null) setResetTargetDni(null);
        }}
        title="Liberar dispositivo vinculado"
        maxWidth="440px"
      >
        <p className="mt-0 text-sm text-c3-text-muted">
          ¿Confirma desvincular el dispositivo del vecino con DNI <strong>{resetTargetDni}</strong>?
          Podrá iniciar sesión desde un teléfono distinto.
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setResetTargetDni(null)}
            disabled={resettingDni !== null}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void handleResetDispositivo()}
            disabled={resettingDni !== null}
          >
            {resettingDni ? 'Reseteando...' : 'Confirmar reset'}
          </button>
        </div>
      </C3Dialog>
    </div>
  );
};
