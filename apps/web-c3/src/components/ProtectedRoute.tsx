import { type ReactNode } from 'react';
import { Loader2, Lock, LogOut, ShieldOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: string[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { user, loading, isOperator, rol, logout } = useAuth();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Verificando acceso al sistema"
        className="flex h-screen flex-col items-center justify-center gap-3 bg-c3-navy-900 text-white"
      >
        <Loader2 size={28} className="animate-spin text-c3-cyan" aria-hidden="true" />
        <span className="text-sm font-semibold tracking-wide text-slate-200">
          Verificando acceso...
        </span>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (!isOperator) {
    return (
      <div
        role="alert"
        aria-label="Acceso denegado"
        className="flex h-screen flex-col items-center justify-center gap-4 bg-gradient-to-br from-c3-navy-900 to-c3-navy-700 p-8 text-center text-white"
      >
        <div className="grid h-16 w-16 place-items-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
          <ShieldOff size={32} aria-hidden="true" />
        </div>
        <h1 className="m-0 text-2xl font-extrabold tracking-tight">Acceso Denegado</h1>
        <p className="m-0 max-w-md text-sm text-slate-300">
          Su cuenta no tiene permisos de operador C3. Contacte al administrador del sistema para
          solicitar acceso.
        </p>
        <button
          id="denied-logout-button"
          type="button"
          onClick={logout}
          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 cursor-pointer"
        >
          <LogOut size={16} aria-hidden="true" />
          Cerrar Sesión
        </button>
      </div>
    );
  }

  if (allowedRoles && (!rol || !allowedRoles.includes(rol))) {
    return (
      <div
        role="alert"
        aria-label="Acceso restringido"
        className="flex h-screen flex-col items-center justify-center gap-4 bg-gradient-to-br from-c3-navy-900 to-c3-navy-700 p-8 text-center text-white"
      >
        <div className="grid h-16 w-16 place-items-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
          <Lock size={30} aria-hidden="true" />
        </div>
        <h1 className="m-0 text-2xl font-extrabold tracking-tight">Acceso Restringido</h1>
        <p className="m-0 max-w-md text-sm text-slate-300">
          Su rol actual ({rol ?? 'sin rol asignado'}) no tiene autorización para esta sección (
          {allowedRoles.join(', ')}).
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-2 inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 cursor-pointer"
        >
          <LogOut size={16} aria-hidden="true" />
          Cerrar Sesión
        </button>
      </div>
    );
  }

  return <>{children}</>;
};
