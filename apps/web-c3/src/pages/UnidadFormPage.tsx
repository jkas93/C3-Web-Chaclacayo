import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions } from '../services/firebase';
import { useAuth } from '../context/AuthContext';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { SERVICIO_CONFIG, TipoServicio } from '../types/enums';
import type { Patrullero } from '../types/Patrullero';
import { C3Listbox, C3RadioGroup, renderServiceIcon } from '../components/ui';
import type { C3RadioOption } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { FORM_TURNO_OPTIONS } from '../components/patrulleros/unidadesUtils';
import { ArrowLeft, Car, Eye, EyeOff, ShieldCheck, UserRound } from 'lucide-react';

interface LocationState {
  unidad?: Patrullero;
}

interface UnidadFormInnerProps {
  uid?: string;
  isEditing: boolean;
  initialUnidad?: Patrullero;
  rol: string | null;
}

const UnidadFormInner = ({ uid, isEditing, initialUnidad, rol }: UnidadFormInnerProps) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty || isSubmitting) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty, isSubmitting]);

  const [formData, setFormData] = useState<{
    nombre: string;
    unidad: string;
    placa: string;
    cip: string;
    turno: string;
    tipoServicio: TipoServicio | '';
    email: string;
    password: string;
  }>(() => ({
    nombre: initialUnidad?.nombre ?? '',
    unidad: initialUnidad?.unidad ?? '',
    placa: initialUnidad?.placa && initialUnidad.placa !== '-' ? initialUnidad.placa : '',
    cip: initialUnidad?.cip && initialUnidad.cip !== '-' ? initialUnidad.cip : '',
    turno: initialUnidad?.turno ?? 'DIA',
    tipoServicio: (initialUnidad?.tipoServicio ??
      (rol === 'ADMIN' || !rol ? '' : rol)) as TipoServicio | '',
    email: initialUnidad?.email ?? '',
    password: '',
  }));

  const updateField = <K extends keyof typeof formData>(key: K, val: (typeof formData)[K]) => {
    setDirty(true);
    setFormData(prev => ({ ...prev, [key]: val }));
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.nombre.trim() || !formData.tipoServicio || !formData.unidad.trim()) {
      setErrorMsg('Por favor completa todos los campos obligatorios (*).');
      return;
    }

    if (!isEditing) {
      if (!formData.email.trim() || !formData.password) {
        setErrorMsg('Correo electrónico y contraseña son obligatorios para crear.');
        return;
      }
      if (formData.password.length < 8) {
        setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (isEditing && uid) {
        const editarPatrulleroFn = httpsCallable(functions, 'editarPatrullero');
        await editarPatrulleroFn({
          uid,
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

      setDirty(false);
      navigate('/patrulleros');
    } catch (error) {
      setErrorMsg(
        getFriendlyErrorMessage(error, `Error al ${isEditing ? 'editar' : 'crear'} la unidad.`)
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
        >
          {errorMsg}
        </div>
      )}

      {/* Sección 1: Servicio y Turno */}
      <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
        <div className="border-b border-c3-border pb-3">
          <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
            1. Servicio y Turno Operativo
          </h2>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Define el tipo de emergencia que atenderá esta unidad y su horario regular
          </p>
        </div>

        <C3RadioGroup
          label="Tipo de Servicio *"
          value={formData.tipoServicio}
          onChange={val => updateField('tipoServicio', val as TipoServicio)}
          options={servicioOptions}
        />

        <div className="max-w-xs">
          <C3Listbox
            label="Turno"
            value={formData.turno}
            onChange={val => updateField('turno', val)}
            options={FORM_TURNO_OPTIONS}
          />
        </div>
      </section>

      {/* Sección 2 y 3: Vehículo y Encargado */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-c3-border pb-3">
            <Car size={16} className="text-c3-accent" aria-hidden="true" />
            <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
              2. Identificación del Vehículo
            </h2>
          </div>

          <div className="form-group mb-0">
            <label htmlFor="pat-unidad" className="form-label">
              Unidad (Vehículo) <span className="text-c3-danger">*</span>
            </label>
            <input
              id="pat-unidad"
              required
              value={formData.unidad}
              onChange={e => updateField('unidad', e.target.value)}
              className="form-input"
              placeholder="Ej. Unidad Alpha"
            />
          </div>

          <div className="form-group mb-0">
            <label htmlFor="pat-placa" className="form-label">
              Placa
            </label>
            <input
              id="pat-placa"
              value={formData.placa}
              onChange={e => updateField('placa', e.target.value)}
              className="form-input font-mono uppercase"
              placeholder="Ej. EGA-342"
            />
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-c3-border pb-3">
            <UserRound size={16} className="text-c3-accent" aria-hidden="true" />
            <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
              3. Encargado de la Unidad
            </h2>
          </div>

          <div className="form-group mb-0">
            <label htmlFor="pat-nombre" className="form-label">
              Nombre del Personal <span className="text-c3-danger">*</span>
            </label>
            <input
              id="pat-nombre"
              required
              value={formData.nombre}
              onChange={e => updateField('nombre', e.target.value)}
              className="form-input"
              placeholder="Ej. Juan Pérez"
            />
          </div>

          <div className="form-group mb-0">
            <label htmlFor="pat-cip" className="form-label">
              Identificador (CIP, DNI, etc.)
            </label>
            <input
              id="pat-cip"
              value={formData.cip}
              onChange={e => updateField('cip', e.target.value)}
              className="form-input font-mono"
              placeholder="Opcional"
            />
          </div>
        </section>
      </div>

      {/* Sección 4: Credenciales (solo al crear) */}
      {!isEditing && (
        <section className="space-y-4 rounded-2xl border border-c3-warning/40 bg-c3-warning-bg/50 p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-c3-warning/30 pb-3">
            <ShieldCheck
              size={17}
              className="text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
            <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-200">
              4. Credenciales de Acceso Móvil
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-group mb-0">
              <label htmlFor="pat-email" className="form-label">
                Correo electrónico <span className="text-c3-danger">*</span>
              </label>
              <input
                id="pat-email"
                type="email"
                required
                value={formData.email}
                onChange={e => updateField('email', e.target.value)}
                className="form-input"
                placeholder="unidad@chaclacayo.gob.pe"
              />
            </div>

            <div className="form-group mb-0">
              <label htmlFor="pat-password" className="form-label">
                Contraseña <span className="text-c3-danger">*</span>
              </label>
              <div className="relative">
                <input
                  id="pat-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={e => updateField('password', e.target.value)}
                  className="form-input pr-10"
                  minLength={8}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-c3-text-muted hover:text-c3-text cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <small className="text-xs text-c3-text-muted">Mínimo 8 caracteres</small>
            </div>
          </div>
        </section>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-c3-border bg-c3-surface px-5 py-4 shadow-xs">
        <Link
          to="/patrulleros"
          className="btn btn--ghost no-underline"
          aria-disabled={isSubmitting}
        >
          Cancelar
        </Link>
        <button type="submit" disabled={isSubmitting} className="btn btn--primary">
          {isSubmitting ? 'Guardando...' : isEditing ? 'Guardar Cambios' : 'Crear Unidad'}
        </button>
      </div>
    </form>
  );
};

export const UnidadFormPage = () => {
  const { uid } = useParams<{ uid: string }>();
  const isEditing = Boolean(uid);
  const location = useLocation();
  const stateUnidad = (location.state as LocationState | null)?.unidad;

  const { rol } = useAuth();
  const { patrulleros, loading: patrullerosLoading } = usePatrulleros(rol);

  const existingFromHook = isEditing ? patrulleros.find(p => p.uid === uid) : undefined;
  const cachedUnidad = stateUnidad ?? existingFromHook;

  const [remoteResult, setRemoteResult] = useState<{
    uid: string;
    unidad: Patrullero | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isEditing || !uid || cachedUnidad || patrullerosLoading) return;
    let active = true;
    getDoc(doc(db, 'patrulleros', uid))
      .then(snap => {
        if (!active) return;
        setRemoteResult({
          uid,
          unidad: snap.exists() ? ({ uid: snap.id, ...snap.data() } as Patrullero) : null,
          error: null,
        });
      })
      .catch(err => {
        if (!active) return;
        setRemoteResult({
          uid,
          unidad: null,
          error: getFriendlyErrorMessage(err, 'No se pudo cargar los datos de la unidad.'),
        });
      });

    return () => {
      active = false;
    };
  }, [isEditing, uid, cachedUnidad, patrullerosLoading]);

  const hasRemoteForUid = remoteResult !== null && remoteResult.uid === uid;
  const resolvedUnidad = cachedUnidad ?? (hasRemoteForUid ? remoteResult.unidad : undefined);
  const fetchError = hasRemoteForUid ? remoteResult.error : null;
  const isLoading =
    isEditing && !resolvedUnidad && !fetchError && (patrullerosLoading || !hasRemoteForUid);
  const notFound = isEditing && !isLoading && !fetchError && resolvedUnidad === null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex items-center gap-3">
          <Link
            to="/patrulleros"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-c3-border bg-c3-surface-subtle px-3 text-xs font-bold text-c3-text no-underline transition hover:border-c3-border-strong hover:bg-c3-surface"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Volver a Unidades
          </Link>
          <div>
            <h1
              id="unidad-form-heading"
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
            >
              {isEditing ? 'Editar Unidad Móvil' : 'Nueva Unidad Móvil'}
            </h1>
            <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
              {isEditing
                ? 'Actualice los datos operativos del vehículo y personal asignado'
                : 'Registre un nuevo vehículo y sus credenciales para la aplicación de patrullaje'}
            </p>
          </div>
        </div>
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="unidad-form-heading"
      >
        <div className="mx-auto w-full max-w-4xl">
          {isLoading ? (
            <div className="rounded-2xl border border-c3-border bg-c3-surface p-8 text-center text-sm text-c3-text-muted">
              Cargando datos de la unidad...
            </div>
          ) : fetchError ? (
            <div
              role="alert"
              className="rounded-2xl border border-c3-danger/40 bg-c3-danger-bg p-6 text-center text-sm text-c3-danger-text"
            >
              {fetchError}
            </div>
          ) : notFound ? (
            <div className="rounded-2xl border border-c3-danger/40 bg-c3-danger-bg p-6 text-center text-sm text-c3-danger-text">
              No se encontró la unidad solicitada.{' '}
              <Link to="/patrulleros" className="font-bold underline">
                Regresar al listado
              </Link>
            </div>
          ) : (
            <UnidadFormInner
              key={resolvedUnidad?.uid ?? 'new'}
              uid={uid}
              isEditing={isEditing}
              initialUnidad={resolvedUnidad ?? undefined}
              rol={rol}
            />
          )}
        </div>
      </div>
    </div>
  );
};
