import { useState } from 'react';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import { SERVICIO_CONFIG, TipoServicio } from '../types/enums';
import type { Patrullero } from '../types/Patrullero';
import { PublicLinkManager } from '../components/PublicLinkManager';
import {
  C3Dialog,
  C3Listbox,
  C3RadioGroup,
  C3ServiceBadge,
  C3StatusBadge,
  renderServiceIcon,
} from '../components/ui';
import type { C3ListboxOption, C3RadioOption } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { Clock3, MapPin, Moon, Pencil, ShieldCheck, Sun, UserRound, WifiOff } from 'lucide-react';
import { cn } from '../lib/utils';

const formatTimeAgo = (timestampMs: number | undefined): string => {
  if (!timestampMs) return 'Sin datos';
  const diff = Date.now() - timestampMs;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `hace ${seconds} seg`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `hace ${hours}h ${minutes % 60}m`;
};

const isStale = (timestampMs: number | undefined): boolean => {
  if (!timestampMs) return true;
  return Date.now() - timestampMs > 30 * 60 * 1000;
};

const TURNO_OPTIONS: C3ListboxOption[] = [
  { value: 'DIA', label: 'Día' },
  { value: 'NOCHE', label: 'Noche' },
];

export const PatrullerosPage = () => {
  const { rol } = useAuth();
  const { patrulleros, loading, error: patrullerosError } = usePatrulleros(rol);
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    unidad: '',
    placa: '',
    cip: '',
    turno: 'DIA',
    tipoServicio: (rol === 'ADMIN' || !rol ? '' : rol) as TipoServicio | '',
    email: '',
    password: '',
  });

  const openCreateModal = () => {
    setFormData({
      nombre: '',
      unidad: '',
      placa: '',
      cip: '',
      turno: 'DIA',
      tipoServicio: (rol === 'ADMIN' || !rol ? '' : rol) as TipoServicio | '',
      email: '',
      password: '',
    });
    setIsEditing(false);
    setEditingUid(null);
    setErrorMsg(null);
    setShowModal(true);
  };

  const openEditModal = (p: Patrullero) => {
    setFormData({
      nombre: p.nombre,
      unidad: p.unidad || '',
      placa: p.placa || '',
      cip: p.cip || '',
      turno: p.turno || 'DIA',
      tipoServicio: p.tipoServicio,
      email: p.email || '',
      password: '',
    });
    setIsEditing(true);
    setEditingUid(p.uid);
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.nombre.trim() || !formData.tipoServicio || !formData.unidad.trim()) {
      setErrorMsg('Por favor completa todos los campos obligatorios (*).');
      return;
    }

    if (!isEditing) {
      if (!formData.email.trim() || !formData.password) {
        setErrorMsg('Email y contraseña son obligatorios para crear.');
        return;
      }
      if (formData.password.length < 8) {
        setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (isEditing) {
        const editarPatrulleroFn = httpsCallable(functions, 'editarPatrullero');
        await editarPatrulleroFn({
          uid: editingUid,
          nombre: formData.nombre.trim(),
          unidad: formData.unidad.trim(),
          placa: formData.placa.trim().toUpperCase(),
          cip: formData.cip.trim(),
          turno: formData.turno,
          tipoServicio: formData.tipoServicio,
        });
        showToast('Unidad actualizada correctamente.', 'success');
      } else {
        const crearPatrulleroFn = httpsCallable(functions, 'crearPatrullero');
        await crearPatrulleroFn({
          nombre: formData.nombre.trim(),
          unidad: formData.unidad.trim(),
          placa: formData.placa.trim().toUpperCase(),
          cip: formData.cip.trim(),
          turno: formData.turno,
          tipoServicio: formData.tipoServicio,
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        });
        showToast('Unidad creada correctamente.', 'success');
      }

      setShowModal(false);
    } catch (error) {
      setErrorMsg(
        getFriendlyErrorMessage(error, `Error al ${isEditing ? 'editar' : 'crear'} unidad.`)
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'DISPONIBLE':
        return 'var(--c3-state-success)';
      case 'EN_SERVICIO':
        return 'var(--c3-state-en-route)';
      default:
        return 'var(--c3-state-cancelled)';
    }
  };

  const unidadesActivas = patrulleros.filter(p => p.estado !== 'FUERA_DE_SERVICIO');
  const unidadesFuera = patrulleros.filter(p => p.estado === 'FUERA_DE_SERVICIO');

  const servicioOptions: C3RadioOption[] = (Object.values(TipoServicio) as TipoServicio[])
    .filter(tipo => rol === 'ADMIN' || tipo === rol)
    .map(tipo => {
      const cfg = SERVICIO_CONFIG[tipo];
      return {
        value: tipo,
        label: cfg.label,
        icon: renderServiceIcon(tipo, 20),
        color: cfg.color,
        bgColor: cfg.bgColor,
      };
    });

  const renderUnitCard = (p: Patrullero) => {
    const stale = isStale(p.ultimaActualizacion);
    const shouldWarn = stale && p.estado !== 'FUERA_DE_SERVICIO';
    const servCfg = SERVICIO_CONFIG[p.tipoServicio] ?? {
      emoji: '',
      label: p.tipoServicio,
      color: '#64748b',
      bgColor: '#f1f5f9',
    };

    return (
      <article
        key={p.uid}
        className={cn(
          'flex flex-col gap-2.5 rounded-2xl border border-c3-border border-l-4 bg-c3-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md',
          shouldWarn && 'opacity-80'
        )}
        style={{ borderLeftColor: servCfg.color }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <C3ServiceBadge tipo={p.tipoServicio} />
          <div className="flex items-center gap-1.5">
            {shouldWarn && (
              <C3StatusBadge label="Sin señal" color="var(--c3-danger)" icon={<WifiOff size={12} />} />
            )}
            {rol === 'ADMIN' && (
              <button
                type="button"
                onClick={() => openEditModal(p)}
                className="btn btn--ghost btn--sm"
              >
                <Pencil size={13} aria-hidden="true" /> Editar
              </button>
            )}
          </div>
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="m-0 mb-1 truncate text-base font-bold text-c3-text">
              {p.unidad || p.nombre}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="c3-tabular rounded-md border border-c3-border bg-c3-surface-subtle px-2 py-0.5 font-mono text-xs text-c3-text-secondary">
                Placa: {p.placa || 'S/N'}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-c3-text-secondary">
                {p.turno === 'NOCHE' ? <Moon size={12} /> : <Sun size={12} />}
                {p.turno || 'DIA'}
              </span>
            </div>
          </div>
          <C3StatusBadge label={p.estado} color={getEstadoColor(p.estado)} />
        </div>

        <div className="flex items-center gap-1.5 text-xs text-c3-text-secondary">
          <UserRound size={14} className="shrink-0" aria-hidden="true" />
          <strong className="text-c3-text">
            {p.tipoServicio === 'POLICIA'
              ? 'Oficial:'
              : p.tipoServicio === 'SALUD'
                ? 'Paramédico:'
                : p.tipoServicio === 'BOMBEROS'
                  ? 'Bombero:'
                  : 'Encargado:'}
          </strong>
          <span className="truncate">
            {p.nombre} {p.cip && p.cip !== '-' ? `(CIP ${p.cip})` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-c3-border pt-2.5 text-xs">
          <span className="c3-tabular inline-flex items-center gap-1 font-mono text-c3-text-secondary">
            <MapPin size={13} aria-hidden="true" />
            {Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
              ? `${p.latitud.toFixed(4)}, ${p.longitud.toFixed(4)}`
              : 'Sin GPS'}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium',
              shouldWarn ? 'font-bold text-c3-danger-text' : 'text-c3-text-muted'
            )}
          >
            <Clock3 size={12} aria-hidden="true" />
            {formatTimeAgo(p.ultimaActualizacion)}
          </span>
        </div>
      </article>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text" id="patrulleros-heading">
            Gestión de Unidades Móviles
          </h1>
          <C3StatusBadge label={`${unidadesActivas.length} en turno`} color="var(--c3-state-success)" />
        </div>
        {rol === 'ADMIN' && (
          <button
            id="add-patrullero-btn"
            type="button"
            onClick={openCreateModal}
            className="btn btn--primary"
            aria-label="Agregar nueva unidad móvil"
          >
            + Nueva Unidad
          </button>
        )}
      </header>

      <div className="c3-page-scroll flex-1 overflow-y-auto p-6" role="region" aria-labelledby="patrulleros-heading">
        <PublicLinkManager rol={rol} />

        {patrullerosError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
          >
            {patrullerosError}
          </div>
        )}

        {loading ? (
          <p role="status" className="text-sm text-c3-text-muted">
            Cargando unidades...
          </p>
        ) : patrulleros.length === 0 ? (
          <p className="text-sm text-c3-text-muted">
            No hay unidades registradas para este servicio.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {unidadesActivas.length > 0 && (
              <section aria-label="Unidades en servicio">
                <h2 className="m-0 mb-3 text-xs font-extrabold uppercase tracking-wider text-c3-text-secondary">
                  Unidades en turno ({unidadesActivas.length})
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {unidadesActivas.map(renderUnitCard)}
                </div>
              </section>
            )}

            {unidadesFuera.length > 0 && (
              <section aria-label="Unidades fuera de servicio">
                <h2 className="m-0 mb-3 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
                  Fuera de servicio ({unidadesFuera.length})
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {unidadesFuera.map(renderUnitCard)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      <C3Dialog
        open={showModal}
        onClose={() => {
          if (isSubmitting) return;
          setShowModal(false);
          setErrorMsg(null);
        }}
        title={isEditing ? 'Editar Unidad' : 'Nueva Unidad Móvil'}
        maxWidth="520px"
      >
        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
          >
            {errorMsg}
          </div>
        )}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="form-group">
            <C3RadioGroup
              label="Tipo de Servicio *"
              value={formData.tipoServicio}
              onChange={val => {
                if (rol === 'ADMIN') {
                  setFormData({ ...formData, tipoServicio: val as TipoServicio });
                }
              }}
              options={servicioOptions}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="form-group">
              <label htmlFor="pat-unidad" className="form-label">
                Unidad (Vehículo) <span className="text-c3-danger">*</span>
              </label>
              <input
                id="pat-unidad"
                required
                value={formData.unidad}
                onChange={e => setFormData({ ...formData, unidad: e.target.value })}
                className="form-input"
                placeholder="Ej. Unidad Alpha"
              />
            </div>

            <div className="form-group">
              <label htmlFor="pat-placa" className="form-label">
                Placa
              </label>
              <input
                id="pat-placa"
                value={formData.placa}
                onChange={e => setFormData({ ...formData, placa: e.target.value })}
                className="form-input"
                placeholder="Ej. EGA-342"
              />
            </div>
          </div>

          <div className="rounded-xl border border-c3-border bg-c3-surface-subtle p-4">
            <h3 className="m-0 mb-3 flex items-center gap-1.5 text-sm font-bold text-c3-text">
              <UserRound size={16} aria-hidden="true" /> Datos del Encargado
            </h3>
            <div className="form-group">
              <label htmlFor="pat-nombre" className="form-label">
                Nombre del Personal <span className="text-c3-danger">*</span>
              </label>
              <input
                id="pat-nombre"
                required
                value={formData.nombre}
                onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                className="form-input"
                placeholder="Ej. Juan Perez"
              />
            </div>
            <div className="form-group mt-3 mb-0">
              <label htmlFor="pat-cip" className="form-label">
                Identificador (CIP, DNI, etc)
              </label>
              <input
                id="pat-cip"
                value={formData.cip}
                onChange={e => setFormData({ ...formData, cip: e.target.value })}
                className="form-input"
                placeholder="Opcional"
              />
            </div>
          </div>

          <div className="form-group">
            <C3Listbox
              label="Turno"
              value={formData.turno}
              onChange={val => setFormData({ ...formData, turno: val })}
              options={TURNO_OPTIONS}
            />
          </div>

          {!isEditing && (
            <div className="rounded-xl border border-c3-warning/40 bg-c3-warning-bg p-4">
              <h3 className="m-0 mb-3 flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-200">
                <ShieldCheck size={16} aria-hidden="true" /> Credenciales de Acceso
              </h3>
              <div className="form-group">
                <label htmlFor="pat-email" className="form-label">
                  Correo electrónico <span className="text-c3-danger">*</span>
                </label>
                <input
                  id="pat-email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className="form-input"
                />
              </div>
              <div className="form-group mt-3 mb-0">
                <label htmlFor="pat-password" className="form-label">
                  Contraseña <span className="text-c3-danger">*</span>
                </label>
                <input
                  id="pat-password"
                  type="password"
                  required
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  className="form-input"
                  minLength={8}
                />
                <small className="text-xs text-c3-text-muted">Mínimo 8 caracteres</small>
              </div>
            </div>
          )}

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setShowModal(false)}
              className="btn btn--ghost"
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className="btn btn--primary">
              {isSubmitting ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Crear Unidad'}
            </button>
          </div>
        </form>
      </C3Dialog>
    </div>
  );
};
