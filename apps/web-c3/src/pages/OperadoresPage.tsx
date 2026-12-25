import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { httpsCallable } from 'firebase/functions';
import { collection, onSnapshot } from 'firebase/firestore';
import { functions, db } from '../services/firebase';
import { RolOperador, SERVICIO_CONFIG } from '../types/enums';
import type { OperadorC3 } from '../types/Usuario';
import {
  C3Dialog,
  C3RadioGroup,
  C3ServiceBadge,
  C3StatusBadge,
  renderServiceIcon,
} from '../components/ui';
import type { C3RadioOption } from '../components/ui';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useToast } from '../components/ToastProvider';

const ROLES_CREABLES: Array<Exclude<RolOperador, 'ADMIN'>> = ['POLICIA', 'SALUD', 'BOMBEROS'];

export const OperadoresPage = () => {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [operadores, setOperadores] = useState<OperadorC3[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    email: '',
    password: '',
    confirmPassword: '',
    rol: '' as Exclude<RolOperador, 'ADMIN'> | '',
  });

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

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-sm text-c3-text-muted">
        Solo el Administrador puede acceder a esta sección.
      </div>
    );
  }

  const handleCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!formData.nombre.trim() || !formData.email.trim() || !formData.password || !formData.rol) {
      setErrorMsg('Todos los campos son obligatorios.');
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
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setErrorMsg('El correo electrónico no tiene un formato válido.');
      return;
    }

    try {
      setIsSubmitting(true);
      const crearFn = httpsCallable(functions, 'crearOperadorC3');
      await crearFn({
        nombre: formData.nombre.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        rol: formData.rol,
      });
      setShowModal(false);
      setFormData({ nombre: '', email: '', password: '', confirmPassword: '', rol: '' });
      showToast('Operador C3 creado correctamente.', 'success');
    } catch (error) {
      setErrorMsg(getFriendlyErrorMessage(error, 'Error desconocido al crear el operador.'));
    } finally {
      setIsSubmitting(false);
    }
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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="page-header flex flex-wrap items-center justify-between gap-3 border-b border-c3-border bg-c3-surface px-6 py-4">
        <div className="flex items-center gap-3">
          <h1 className="page-header__title m-0 text-xl font-extrabold tracking-tight text-c3-text" id="operadores-heading">
            Operadores C3
          </h1>
          <C3StatusBadge label={`${operadores.length} registrados`} color="var(--c3-info)" />
        </div>
        <button
          id="add-operador-btn"
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setShowPassword(false);
            setShowModal(true);
          }}
          className="btn btn--primary"
          aria-label="Agregar nuevo operador C3"
        >
          + Nuevo Operador
        </button>
      </header>

      <div className="c3-page-scroll flex-1 overflow-y-auto p-6">
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-c3-warning/40 border-l-4 border-l-c3-warning bg-c3-warning-bg px-4 py-3 text-xs text-c3-text">
          <ShieldCheck size={18} className="shrink-0 text-c3-warning" aria-hidden="true" />
          <div>
            <strong>Nota de seguridad:</strong> Los operadores de servicio (Policía, Salud, Bomberos)
            solo podrán ver las emergencias y unidades de su propio servicio. Los operadores ADMIN no
            se pueden crear desde aquí.
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-3 text-sm text-c3-danger-text"
          >
            {loadError}
          </div>
        )}

        {loading ? (
          <p role="status" className="text-sm text-c3-text-muted">
            Cargando operadores...
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-c3-border bg-c3-surface shadow-xs">
            <div className="overflow-x-auto">
              <table className="data-table w-full border-collapse">
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Correo</th>
                    <th scope="col">Rol / Servicio</th>
                    <th scope="col">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {operadores.map(op => (
                    <tr key={op.uid}>
                      <td className="font-bold text-c3-text">{op.nombre}</td>
                      <td className="text-sm text-c3-text-secondary">{op.email}</td>
                      <td>
                        <C3ServiceBadge tipo={op.rol} />
                      </td>
                      <td>
                        <C3StatusBadge
                          label={op.activo ? 'Activo' : 'Inactivo'}
                          color={op.activo ? 'var(--c3-state-success)' : 'var(--c3-danger)'}
                        />
                      </td>
                    </tr>
                  ))}
                  {operadores.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-sm text-c3-text-muted">
                        No hay operadores registrados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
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
        title="Nuevo Operador C3"
        maxWidth="480px"
      >
        {errorMsg && (
          <div
            role="alert"
            aria-live="assertive"
            className="mb-4 rounded-xl border border-c3-danger bg-c3-danger-bg px-3.5 py-2.5 text-xs font-medium text-c3-danger-text"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleCrear} className="flex flex-col gap-4">
          <div className="form-group">
            <C3RadioGroup
              label="Servicio / Rol *"
              value={formData.rol}
              onChange={val =>
                setFormData({ ...formData, rol: val as Exclude<RolOperador, 'ADMIN'> })
              }
              options={rolOptions}
            />
          </div>

          <div className="form-group">
            <label htmlFor="op-nombre" className="form-label">
              Nombre completo <span className="text-c3-danger">*</span>
            </label>
            <input
              id="op-nombre"
              required
              value={formData.nombre}
              onChange={e => setFormData({ ...formData, nombre: e.target.value })}
              className="form-input"
              placeholder="Ej. Carlos Mendoza"
            />
          </div>

          <div className="form-group">
            <label htmlFor="op-email" className="form-label">
              Correo electrónico <span className="text-c3-danger">*</span>
            </label>
            <input
              id="op-email"
              type="email"
              required
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              className="form-input"
              placeholder="operador@chaclacayo.gob.pe"
            />
          </div>

          <div className="form-group">
            <label htmlFor="op-password" className="form-label">
              Contraseña <span className="text-c3-danger">*</span>
            </label>
            <div className="relative">
              <input
                id="op-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={formData.password}
                onChange={e => setFormData({ ...formData, password: e.target.value })}
                className="form-input pr-10"
                minLength={8}
              />
              <button
                type="button"
                className="c3-password-toggle"
                onClick={() => setShowPassword(prev => !prev)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
              </button>
            </div>
            <small className="text-xs text-c3-text-muted">Mínimo 8 caracteres</small>
          </div>

          <div className="form-group">
            <label htmlFor="op-confirm-password" className="form-label">
              Confirmar contraseña <span className="text-c3-danger">*</span>
            </label>
            <input
              id="op-confirm-password"
              type="password"
              required
              value={formData.confirmPassword}
              onChange={e => setFormData({ ...formData, confirmPassword: e.target.value })}
              className="form-input"
              style={
                formData.confirmPassword && formData.password !== formData.confirmPassword
                  ? { borderColor: 'var(--c3-danger)' }
                  : {}
              }
            />
            {formData.confirmPassword && formData.password !== formData.confirmPassword && (
              <small className="text-xs text-c3-danger-text">Las contraseñas no coinciden</small>
            )}
          </div>

          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setShowModal(false);
                setErrorMsg(null);
              }}
              className="btn btn--ghost"
            >
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className="btn btn--primary" aria-busy={isSubmitting}>
              {isSubmitting ? 'Creando operador...' : 'Crear Operador'}
            </button>
          </div>
        </form>
      </C3Dialog>
    </div>
  );
};
