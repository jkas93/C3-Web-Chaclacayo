import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions } from '../services/firebase';
import { RolOperador, SERVICIO_CONFIG } from '../types/enums';
import type { OperadorC3 } from '../types/Usuario';
import { C3RadioGroup, renderServiceIcon } from '../components/ui';
import type { C3RadioOption } from '../components/ui';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck, UserRound } from 'lucide-react';

const ROLES_CREABLES: Array<Exclude<RolOperador, 'ADMIN'>> = ['POLICIA', 'SALUD', 'BOMBEROS'];

interface LocationState {
  operador?: OperadorC3;
}

interface OperadorFormInnerProps {
  uid?: string;
  isEditing: boolean;
  initialOperador?: OperadorC3;
}

const OperadorFormInner = ({ uid, isEditing, initialOperador }: OperadorFormInnerProps) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [formData, setFormData] = useState({
    nombre: initialOperador?.nombre ?? '',
    email: initialOperador?.email ?? '',
    password: '',
    confirmPassword: '',
    rol: (initialOperador && initialOperador.rol !== 'ADMIN'
      ? initialOperador.rol
      : '') as Exclude<RolOperador, 'ADMIN'> | '',
  });

  useEffect(() => {
    if (!dirty || isSubmitting) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty, isSubmitting]);

  const updateField = <K extends keyof typeof formData>(key: K, val: (typeof formData)[K]) => {
    setDirty(true);
    setFormData(prev => ({ ...prev, [key]: val }));
  };

  const rolOptions: C3RadioOption[] = ROLES_CREABLES.map(r => {
    const cfg = SERVICIO_CONFIG[r];
    return {
      value: r,
      label: cfg.label,
      icon: renderServiceIcon(r, 20),
      color: cfg.color,
      bgColor: cfg.bgColor,
    };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.nombre.trim() || !formData.rol) {
      setErrorMsg('Todos los campos son obligatorios.');
      return;
    }

    if (!isEditing) {
      if (!formData.email.trim() || !formData.password) {
        setErrorMsg('Todos los campos son obligatorios.');
        return;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setErrorMsg('El correo electrónico no tiene un formato válido.');
        return;
      }
      if (formData.password.length < 8) {
        setErrorMsg('La contraseña debe tener al menos 8 caracteres.');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setErrorMsg('Las contraseñas no coinciden.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      if (isEditing && uid) {
        const editarFn = httpsCallable(functions, 'editarOperadorC3');
        await editarFn({
          uid,
          nombre: formData.nombre.trim(),
          rol: formData.rol,
        });
        setDirty(false);
        showToast('Operador C3 actualizado correctamente.', 'success');
      } else {
        const crearFn = httpsCallable(functions, 'crearOperadorC3');
        await crearFn({
          nombre: formData.nombre.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          rol: formData.rol,
        });
        setDirty(false);
        showToast('Operador C3 creado correctamente.', 'success');
      }
      navigate('/operadores');
    } catch (error) {
      setErrorMsg(
        getFriendlyErrorMessage(
          error,
          `Error desconocido al ${isEditing ? 'actualizar' : 'crear'} el operador.`
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const passwordMismatch =
    !isEditing &&
    Boolean(formData.confirmPassword) &&
    formData.password !== formData.confirmPassword;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm font-medium text-c3-danger-text"
        >
          {errorMsg}
        </div>
      )}

      <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
        <div className="border-b border-c3-border pb-3">
          <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
            1. Servicio y Rol Operativo
          </h2>
          <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
            Seleccione la central que supervisará este operador
          </p>
        </div>

        <C3RadioGroup
          label="Servicio / Rol *"
          value={formData.rol}
          onChange={val => updateField('rol', val as Exclude<RolOperador, 'ADMIN'>)}
          options={rolOptions}
        />
      </section>

      <div className={isEditing ? 'grid grid-cols-1 gap-5' : 'grid grid-cols-1 gap-5 md:grid-cols-2'}>
        <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
          <div className="flex items-center gap-2 border-b border-c3-border pb-3">
            <UserRound size={16} className="text-c3-accent" aria-hidden="true" />
            <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
              2. Datos del Operador
            </h2>
          </div>

          <div className="form-group mb-0">
            <label htmlFor="op-nombre" className="form-label">
              Nombre completo <span className="text-c3-danger">*</span>
            </label>
            <input
              id="op-nombre"
              required
              value={formData.nombre}
              onChange={e => updateField('nombre', e.target.value)}
              className="form-input"
              placeholder="Ej. Carlos Mendoza"
            />
          </div>

          <div className="form-group mb-0">
            <label htmlFor="op-email" className="form-label">
              Correo electrónico {!isEditing && <span className="text-c3-danger">*</span>}
            </label>
            <input
              id="op-email"
              type="email"
              required={!isEditing}
              disabled={isEditing}
              value={formData.email}
              onChange={e => updateField('email', e.target.value)}
              className="form-input"
              placeholder="operador@chaclacayo.gob.pe"
            />
            {isEditing && (
              <small className="text-xs text-c3-text-muted">
                El correo de acceso es inmutable desde consola.
              </small>
            )}
          </div>
        </section>

        {!isEditing && (
          <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-c3-border pb-3">
              <KeyRound size={16} className="text-c3-info" aria-hidden="true" />
              <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
                3. Credenciales de Acceso
              </h2>
            </div>

            <div className="form-group mb-0">
              <label htmlFor="op-password" className="form-label">
                Contraseña <span className="text-c3-danger">*</span>
              </label>
              <div className="relative">
                <input
                  id="op-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={formData.password}
                  onChange={e => updateField('password', e.target.value)}
                  className="form-input pr-10"
                  minLength={8}
                />
                <button
                  type="button"
                  className="c3-password-toggle"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? (
                    <EyeOff size={17} aria-hidden="true" />
                  ) : (
                    <Eye size={17} aria-hidden="true" />
                  )}
                </button>
              </div>
              <small className="text-xs text-c3-text-muted">Mínimo 8 caracteres</small>
            </div>

            <div className="form-group mb-0">
              <label htmlFor="op-confirm-password" className="form-label">
                Confirmar contraseña <span className="text-c3-danger">*</span>
              </label>
              <input
                id="op-confirm-password"
                type="password"
                required
                value={formData.confirmPassword}
                onChange={e => updateField('confirmPassword', e.target.value)}
                className="form-input"
                aria-invalid={passwordMismatch}
              />
              {passwordMismatch && (
                <small className="text-xs text-c3-danger-text">
                  Las contraseñas no coinciden
                </small>
              )}
            </div>
          </section>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-c3-border bg-c3-surface px-5 py-4 shadow-xs">
        <Link to="/operadores" className="btn btn--ghost no-underline" aria-disabled={isSubmitting}>
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn--primary"
          aria-busy={isSubmitting}
        >
          {isSubmitting
            ? isEditing
              ? 'Guardando...'
              : 'Creando operador...'
            : isEditing
              ? 'Guardar Cambios'
              : 'Crear Operador'}
        </button>
      </div>
    </form>
  );
};

export const OperadorFormPage = () => {
  const { uid } = useParams<{ uid: string }>();
  const isEditing = Boolean(uid);
  const location = useLocation();
  const stateOperador = (location.state as LocationState | null)?.operador;

  const [remoteResult, setRemoteResult] = useState<{
    uid: string;
    operador: OperadorC3 | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isEditing || !uid || stateOperador) return;
    let active = true;
    getDoc(doc(db, 'operadores_c3', uid))
      .then(snap => {
        if (!active) return;
        setRemoteResult({
          uid,
          operador: snap.exists() ? ({ uid: snap.id, ...snap.data() } as OperadorC3) : null,
          error: null,
        });
      })
      .catch(err => {
        if (!active) return;
        setRemoteResult({
          uid,
          operador: null,
          error: getFriendlyErrorMessage(err, 'No se pudo cargar los datos del operador.'),
        });
      });

    return () => {
      active = false;
    };
  }, [isEditing, uid, stateOperador]);

  const hasRemoteForUid = remoteResult !== null && remoteResult.uid === uid;
  const resolvedOperador = stateOperador ?? (hasRemoteForUid ? remoteResult.operador : undefined);
  const fetchError = hasRemoteForUid ? remoteResult.error : null;
  const isLoading = isEditing && !resolvedOperador && !fetchError && !hasRemoteForUid;
  const notFound = isEditing && !isLoading && !fetchError && resolvedOperador === null;
  const isProtectedAdmin = isEditing && resolvedOperador?.rol === 'ADMIN';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex items-center gap-3">
          <Link
            to="/operadores"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-c3-border bg-c3-surface-subtle px-3 text-xs font-bold text-c3-text no-underline transition hover:border-c3-border-strong hover:bg-c3-surface"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Volver a Operadores
          </Link>
          <div>
            <h1
              id="operador-form-heading"
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
            >
              {isEditing ? 'Editar Operador C3' : 'Nuevo Operador C3'}
            </h1>
            <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
              {isEditing
                ? 'Actualice el nombre visible y la central de servicio asignada'
                : 'Alta de usuario de central con aislamiento automático por servicio operativo'}
            </p>
          </div>
        </div>
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="operador-form-heading"
      >
        <div className="mx-auto w-full max-w-4xl space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-c3-warning/40 border-l-4 border-l-c3-warning bg-c3-warning-bg px-4 py-3 text-xs text-c3-text">
            <ShieldCheck size={18} className="shrink-0 text-c3-warning" aria-hidden="true" />
            <div>
              <strong>Aislamiento por rol:</strong> El operador solo visualizará incidentes y
              unidades de su propio servicio. Los roles ADMIN se gestionan fuera de consola.
            </div>
          </div>

          {isLoading ? (
            <div className="rounded-2xl border border-c3-border bg-c3-surface p-8 text-center text-sm text-c3-text-muted">
              Cargando ficha del operador...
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
              No se encontró al operador solicitado.{' '}
              <Link to="/operadores" className="font-bold underline">
                Volver al listado
              </Link>
            </div>
          ) : isProtectedAdmin ? (
            <div
              role="alert"
              className="rounded-2xl border border-c3-warning/40 bg-c3-warning-bg p-6 text-center text-sm text-c3-text"
            >
              Las cuentas ADMIN no se modifican desde este formulario.{' '}
              <Link to="/operadores" className="font-bold underline">
                Volver al listado
              </Link>
            </div>
          ) : (
            <OperadorFormInner
              key={resolvedOperador?.uid ?? 'new'}
              uid={uid}
              isEditing={isEditing}
              initialOperador={resolvedOperador ?? undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
};
