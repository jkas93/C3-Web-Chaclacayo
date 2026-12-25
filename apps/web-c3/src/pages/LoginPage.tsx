import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LazyMotion, domAnimation, m } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: unknown) {
      const firebaseError = err as { code?: string };
      switch (firebaseError.code) {
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
          setError('Credenciales inválidas. Solo personal autorizado.');
          break;
        case 'auth/user-not-found':
          setError('Usuario no encontrado en el sistema.');
          break;
        case 'auth/too-many-requests':
          setError('Demasiados intentos fallidos. Intente en unos minutos.');
          break;
        case 'auth/network-request-failed':
          setError('Error de conexión. Verifique su red.');
          break;
        default:
          setError('Error al iniciar sesión. Intente nuevamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <LazyMotion features={domAnimation}>
      <div className="min-h-screen w-full grid grid-cols-1 md:grid-cols-[1.35fr_1fr] bg-white">
        {/* Panel izquierdo: Fotografía editorial institucional */}
        <div className="relative hidden md:block overflow-hidden bg-neutral-950">
          <img
            src="/login-hero.jpg"
            alt="Centro de Comando y Control C3 Chaclacayo"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25" />
        </div>

        {/* Panel derecho: Formulario limpio centrado sobre fondo blanco */}
        <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-10 sm:px-12">
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="w-full max-w-[360px]"
          >
            {/* Logo + Marca institucional */}
            <div className="flex flex-col items-center text-center">
              <img
                src="/c3_logo.svg"
                alt="C3 Chaclacayo Logo"
                className="h-14 w-14 object-contain"
              />
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                C3 <span className="text-[#1860A8]">CHACLACAYO</span>
              </p>
              <h1 className="mt-4 text-xl font-bold text-slate-900">
                Iniciar Sesión
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Ingresa con tu usuario institucional de la Central C3.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              aria-label="Formulario de inicio de sesión"
              className="mt-7 space-y-4"
            >
              {error && (
                <div
                  role="alert"
                  aria-live="assertive"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {error}
                </div>
              )}

              {/* Campo Correo */}
              <div>
                <label
                  htmlFor="email-input"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  Correo institucional
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition-all focus-within:border-[#1860A8] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#1860A8]/15">
                  <Mail className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    id="email-input"
                    type="email"
                    placeholder="operador@chaclacayo.gob.pe"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                    autoComplete="email"
                    aria-required="true"
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {/* Campo Contraseña */}
              <div>
                <label
                  htmlFor="password-input"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-700"
                >
                  Contraseña
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition-all focus-within:border-[#1860A8] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#1860A8]/15">
                  <Lock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                    autoComplete="current-password"
                    aria-required="true"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    className="text-slate-400 transition-colors hover:text-[#1860A8] cursor-pointer"
                    disabled={loading}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {/* Botón Iniciar Sesión */}
              <button
                id="login-button"
                type="submit"
                disabled={loading}
                aria-busy={loading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1860A8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#124C88] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={18} aria-hidden="true" />
                ) : (
                  <>
                    <span>Iniciar Sesión</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            {/* Pie institucional */}
            <div className="mt-7 space-y-2 text-center text-[11px] leading-relaxed text-slate-400">
              <p className="m-0">
                ¿Problemas para acceder? Solicita soporte en la Central C3 — Municipalidad de Chaclacayo.
              </p>
              <p className="m-0">© 2026 C3 Chaclacayo · Centro de Comando y Control</p>
            </div>
          </m.div>
        </div>
      </div>
    </LazyMotion>
  );
};
