import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { httpsCallable } from 'firebase/functions';
import { doc, getDoc } from 'firebase/firestore';
import { db, functions } from '../services/firebase';
import { useUsuarios } from '../hooks/useUsuarios';
import type { Usuario } from '../types/Usuario';
import { useToast } from '../components/ToastProvider';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { PHONE_REGEX } from '../components/usuarios/vecinosUtils';
import { ArrowLeft, Eye, EyeOff, KeyRound, Phone, ShieldAlert, UserRound } from 'lucide-react';

interface LocationState {
  vecino?: Usuario;
}

interface VecinoFormInnerProps {
  paramDni?: string;
  isEditing: boolean;
  initialVecino?: Usuario;
}

const VecinoFormInner = ({ paramDni, isEditing, initialVecino }: VecinoFormInnerProps) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showClave, setShowClave] = useState(false);
  const [showPines, setShowPines] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!dirty || submitting) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty, submitting]);

  const [form, setForm] = useState(() => ({
    dni: initialVecino?.dni ?? paramDni ?? '',
    nombre: initialVecino?.nombre ?? '',
    telefono: initialVecino?.telefono ?? '',
    direccion: initialVecino?.direccion ?? '',
    correo: initialVecino?.correo ?? '',
    fechaNacimiento: initialVecino?.fechaNacimiento ?? '',
    contactoEmergenciaNombre: initialVecino?.contactoEmergenciaNombre ?? '',
    contactoEmergenciaTelefono: initialVecino?.contactoEmergenciaTelefono ?? '',
    claveTemporal: '',
    pinNormal: '',
    pinCoaccion: '',
  }));

  const updateField = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) => {
    setDirty(true);
    setForm(prev => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!form.nombre.trim() || !form.telefono.trim() || !form.direccion.trim()) {
      setErrorMsg('Complete los campos obligatorios (*).');
      return;
    }

    if (!isEditing) {
      if (
        !form.dni.trim() ||
        !form.claveTemporal ||
        !form.pinNormal.trim() ||
        !form.pinCoaccion.trim()
      ) {
        setErrorMsg('Complete los campos obligatorios (*).');
        return;
      }
      if (!/^\d{8}$/.test(form.dni.trim())) {
        setErrorMsg('El DNI debe tener exactamente 8 dígitos.');
        return;
      }
    }

    if (!PHONE_REGEX.test(form.telefono.trim())) {
      setErrorMsg('Teléfono inválido (debe tener 9 dígitos y empezar con 9).');
      return;
    }
    if (
      form.contactoEmergenciaTelefono.trim() &&
      !PHONE_REGEX.test(form.contactoEmergenciaTelefono.trim())
    ) {
      setErrorMsg('El teléfono de contacto de emergencia debe tener 9 dígitos y empezar con 9.');
      return;
    }

    if (!isEditing) {
      if (form.pinNormal.length !== 4 || form.pinCoaccion.length !== 4) {
        setErrorMsg('Los PINs deben ser exactamente de 4 dígitos.');
        return;
      }
      if (form.pinNormal === form.pinCoaccion) {
        setErrorMsg('El PIN de coacción debe ser distinto al normal.');
        return;
      }
      if (form.claveTemporal.length < 8 || form.claveTemporal.length > 128) {
        setErrorMsg('La clave temporal debe tener entre 8 y 128 caracteres.');
        return;
      }
      if (/\s/.test(form.claveTemporal)) {
        setErrorMsg('La clave temporal no puede contener espacios.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isEditing && paramDni) {
        const editarVecino = httpsCallable(functions, 'editarVecino');
        await editarVecino({
          dni: paramDni,
          nombre: form.nombre.trim(),
          telefono: form.telefono.trim(),
          direccion: form.direccion.trim(),
          correo: form.correo.trim(),
          fechaNacimiento: form.fechaNacimiento,
          contactoEmergenciaNombre: form.contactoEmergenciaNombre.trim(),
          contactoEmergenciaTelefono: form.contactoEmergenciaTelefono.trim(),
        });
        showToast('Vecino actualizado correctamente.', 'success');
      } else {
        const crearVecino = httpsCallable(functions, 'crearVecino');
        await crearVecino({
          nombre: form.nombre.trim(),
          dni: form.dni.trim(),
          telefono: form.telefono.trim(),
          direccion: form.direccion.trim(),
          correo: form.correo.trim(),
          fechaNacimiento: form.fechaNacimiento,
          contactoEmergenciaNombre: form.contactoEmergenciaNombre.trim(),
          contactoEmergenciaTelefono: form.contactoEmergenciaTelefono.trim(),
          claveTemporal: form.claveTemporal,
          pinNormal: form.pinNormal,
          pinCoaccion: form.pinCoaccion,
        });
        showToast('Vecino registrado correctamente.', 'success');
      }
      setDirty(false);
      navigate('/usuarios');
    } catch (err: unknown) {
      setErrorMsg(
        getFriendlyErrorMessage(
          err,
          `Error al ${isEditing ? 'actualizar' : 'registrar'} al vecino.`
        )
      );
    } finally {
      setSubmitting(false);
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

      {/* Sección 1: Identidad y Domicilio */}
      <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-c3-border pb-3">
          <UserRound size={16} className="text-c3-info" aria-hidden="true" />
          <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
            1. Identidad y Domicilio
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="form-group mb-0">
            <label htmlFor="vec-dni" className="form-label">
              DNI <span className="text-c3-danger">*</span>
            </label>
            <input
              id="vec-dni"
              className="form-input font-mono"
              type="text"
              maxLength={8}
              value={form.dni}
              disabled={isEditing}
              onChange={e => updateField('dni', e.target.value.replace(/\D/g, ''))}
              placeholder="8 dígitos"
              required
            />
            {!isEditing && form.dni.length > 0 && !/^\d{8}$/.test(form.dni) && (
              <small className="text-xs text-c3-danger-text">
                Debe tener 8 dígitos ({form.dni.length}/8)
              </small>
            )}
          </div>

          <div className="form-group mb-0">
            <label htmlFor="vec-nombre" className="form-label">
              Nombre Completo <span className="text-c3-danger">*</span>
            </label>
            <input
              id="vec-nombre"
              className="form-input"
              type="text"
              value={form.nombre}
              onChange={e => updateField('nombre', e.target.value)}
              placeholder="Nombres y apellidos"
              required
            />
          </div>

          <div className="form-group mb-0">
            <label htmlFor="vec-telefono" className="form-label">
              Teléfono Celular <span className="text-c3-danger">*</span>
            </label>
            <input
              id="vec-telefono"
              className="form-input font-mono"
              type="text"
              maxLength={9}
              value={form.telefono}
              onChange={e => updateField('telefono', e.target.value.replace(/\D/g, ''))}
              placeholder="9XXXXXXXX"
              required
            />
            {form.telefono.length > 0 && !PHONE_REGEX.test(form.telefono) && (
              <small className="text-xs text-c3-danger-text">
                Debe tener 9 dígitos e iniciar con 9
              </small>
            )}
          </div>

          <div className="form-group mb-0">
            <label htmlFor="vec-fecha-nac" className="form-label">
              Fecha de Nacimiento
            </label>
            <input
              id="vec-fecha-nac"
              className="form-input"
              type="date"
              value={form.fechaNacimiento}
              onChange={e => updateField('fechaNacimiento', e.target.value)}
            />
          </div>

          <div className="form-group mb-0 md:col-span-2">
            <label htmlFor="vec-direccion" className="form-label">
              Dirección Domiciliaria <span className="text-c3-danger">*</span>
            </label>
            <input
              id="vec-direccion"
              className="form-input"
              type="text"
              value={form.direccion}
              onChange={e => updateField('direccion', e.target.value)}
              placeholder="Av. / Jr. / Mz. / Lt. — Chaclacayo"
              required
            />
          </div>

          <div className="form-group mb-0 md:col-span-2">
            <label htmlFor="vec-correo" className="form-label">
              Correo Electrónico
            </label>
            <input
              id="vec-correo"
              className="form-input"
              type="email"
              value={form.correo}
              onChange={e => updateField('correo', e.target.value)}
              placeholder="Opcional"
            />
          </div>
        </div>
      </section>

      {/* Sección 2: Contacto de Emergencia */}
      <section className="space-y-4 rounded-2xl border border-c3-border bg-c3-surface p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-c3-border pb-3">
          <Phone size={16} className="text-c3-success" aria-hidden="true" />
          <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
            2. Contacto de Emergencia (Opcional)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="form-group mb-0">
            <label htmlFor="vec-contacto-nombre" className="form-label">
              Nombre del Contacto
            </label>
            <input
              id="vec-contacto-nombre"
              className="form-input"
              type="text"
              value={form.contactoEmergenciaNombre}
              onChange={e => updateField('contactoEmergenciaNombre', e.target.value)}
              placeholder="Familiar o persona de confianza"
            />
          </div>

          <div className="form-group mb-0">
            <label htmlFor="vec-contacto-tel" className="form-label">
              Teléfono del Contacto
            </label>
            <input
              id="vec-contacto-tel"
              className="form-input font-mono"
              type="text"
              maxLength={9}
              value={form.contactoEmergenciaTelefono}
              onChange={e =>
                updateField('contactoEmergenciaTelefono', e.target.value.replace(/\D/g, ''))
              }
              placeholder="9XXXXXXXX"
            />
            {form.contactoEmergenciaTelefono.length > 0 &&
              !PHONE_REGEX.test(form.contactoEmergenciaTelefono) && (
                <small className="text-xs text-c3-danger-text">
                  Debe tener 9 dígitos e iniciar con 9
                </small>
              )}
          </div>
        </div>
      </section>

      {/* Sección 3: Seguridad (solo al crear) */}
      {!isEditing && (
        <section className="space-y-4 rounded-2xl border border-c3-coaction/30 bg-c3-coaction-bg/35 p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-c3-border pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} className="text-c3-coaction" aria-hidden="true" />
              <h2 className="m-0 text-sm font-extrabold uppercase tracking-wider text-c3-text">
                3. Seguridad y Acceso Móvil
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowPines(prev => !prev)}
              className="btn btn--ghost btn--sm"
            >
              {showPines ? <EyeOff size={13} /> : <Eye size={13} />}
              {showPines ? 'Ocultar PINs' : 'Mostrar PINs'}
            </button>
          </div>

          <div className="form-group mb-0">
            <label htmlFor="vec-clave-temporal" className="form-label flex items-center gap-1.5">
              <KeyRound size={13} aria-hidden="true" />
              Clave temporal de acceso <span className="text-c3-danger">*</span>
            </label>
            <div className="relative">
              <input
                id="vec-clave-temporal"
                className="form-input pr-10"
                type={showClave ? 'text' : 'password'}
                minLength={8}
                maxLength={128}
                value={form.claveTemporal}
                onChange={e => updateField('claveTemporal', e.target.value)}
                placeholder="Mínimo 8 caracteres, sin espacios"
                required
              />
              <button
                type="button"
                onClick={() => setShowClave(prev => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-c3-text-muted hover:text-c3-text cursor-pointer"
                aria-label={showClave ? 'Ocultar clave temporal' : 'Mostrar clave temporal'}
              >
                {showClave ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <small className="text-xs text-c3-text-muted">
              Entréguela personalmente al vecino; no se almacena en el navegador.
            </small>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="form-group mb-0">
              <label htmlFor="vec-pin-normal" className="form-label">
                PIN Normal (4 dígitos) <span className="text-c3-danger">*</span>
              </label>
              <input
                id="vec-pin-normal"
                className="form-input font-mono"
                type={showPines ? 'text' : 'password'}
                maxLength={4}
                value={form.pinNormal}
                onChange={e => updateField('pinNormal', e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                required
              />
            </div>

            <div className="form-group mb-0">
              <label htmlFor="vec-pin-coaccion" className="form-label">
                PIN Coacción (4 dígitos) <span className="text-c3-danger">*</span>
              </label>
              <input
                id="vec-pin-coaccion"
                className="form-input font-mono"
                type={showPines ? 'text' : 'password'}
                maxLength={4}
                value={form.pinCoaccion}
                onChange={e => updateField('pinCoaccion', e.target.value.replace(/\D/g, ''))}
                placeholder="••••"
                required
              />
              {form.pinNormal.length === 4 &&
              form.pinCoaccion.length === 4 &&
              form.pinNormal === form.pinCoaccion ? (
                <small className="text-xs text-c3-danger-text">
                  El PIN de coacción debe ser distinto al PIN normal.
                </small>
              ) : (
                <small className="text-xs text-c3-text-muted">
                  Debe ser distinto al PIN normal; activa alerta silenciosa.
                </small>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-c3-border bg-c3-surface px-5 py-4 shadow-xs">
        <Link to="/usuarios" className="btn btn--ghost no-underline" aria-disabled={submitting}>
          Cancelar
        </Link>
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting
            ? isEditing
              ? 'Guardando...'
              : 'Registrando...'
            : isEditing
              ? 'Guardar Cambios'
              : 'Registrar Vecino'}
        </button>
      </div>
    </form>
  );
};

export const VecinoFormPage = () => {
  const { dni: paramDni } = useParams<{ dni: string }>();
  const isEditing = Boolean(paramDni);
  const location = useLocation();
  const stateVecino = (location.state as LocationState | null)?.vecino;

  const { usuarios, loading: usuariosLoading } = useUsuarios();

  const existingFromHook = isEditing ? usuarios.find(u => u.dni === paramDni) : undefined;
  const cachedVecino = stateVecino ?? existingFromHook;

  const [remoteResult, setRemoteResult] = useState<{
    dni: string;
    vecino: Usuario | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isEditing || !paramDni || cachedVecino || usuariosLoading) return;
    let active = true;
    getDoc(doc(db, 'usuarios', paramDni))
      .then(snap => {
        if (!active) return;
        setRemoteResult({
          dni: paramDni,
          vecino: snap.exists() ? ({ uid: snap.id, ...snap.data() } as Usuario) : null,
          error: null,
        });
      })
      .catch(err => {
        if (!active) return;
        setRemoteResult({
          dni: paramDni,
          vecino: null,
          error: getFriendlyErrorMessage(err, 'No se pudo cargar los datos del vecino.'),
        });
      });

    return () => {
      active = false;
    };
  }, [isEditing, paramDni, cachedVecino, usuariosLoading]);

  const hasRemoteForDni = remoteResult !== null && remoteResult.dni === paramDni;
  const resolvedVecino = cachedVecino ?? (hasRemoteForDni ? remoteResult.vecino : undefined);
  const fetchError = hasRemoteForDni ? remoteResult.error : null;
  const isLoading =
    isEditing && !resolvedVecino && !fetchError && (usuariosLoading || !hasRemoteForDni);
  const notFound = isEditing && !isLoading && !fetchError && resolvedVecino === null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex items-center gap-3">
          <Link
            to="/usuarios"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-c3-border bg-c3-surface-subtle px-3 text-xs font-bold text-c3-text no-underline transition hover:border-c3-border-strong hover:bg-c3-surface"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Volver a Vecinos
          </Link>
          <div>
            <h1
              id="vecino-form-heading"
              className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text"
            >
              {isEditing ? `Editar Vecino · DNI ${paramDni}` : 'Registrar Nuevo Vecino'}
            </h1>
            <p className="m-0 mt-0.5 text-xs text-c3-text-muted">
              {isEditing
                ? 'Actualice el perfil de contacto y referencia de emergencia. El DNI y los PINs son inmutables.'
                : 'Alta ciudadana en el padrón de seguridad vecinal de Chaclacayo'}
            </p>
          </div>
        </div>
      </header>

      <div
        className="c3-page-scroll flex-1 overflow-y-auto p-4 sm:p-6"
        role="region"
        aria-labelledby="vecino-form-heading"
      >
        <div className="mx-auto w-full max-w-4xl">
          {isLoading ? (
            <div className="rounded-2xl border border-c3-border bg-c3-surface p-8 text-center text-sm text-c3-text-muted">
              Cargando ficha del vecino...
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
              No se encontró al vecino con DNI {paramDni}.{' '}
              <Link to="/usuarios" className="font-bold underline">
                Regresar al padrón
              </Link>
            </div>
          ) : (
            <VecinoFormInner
              key={resolvedVecino?.dni ?? 'new'}
              paramDni={paramDni}
              isEditing={isEditing}
              initialVecino={resolvedVecino ?? undefined}
            />
          )}
        </div>
      </div>
    </div>
  );
};
