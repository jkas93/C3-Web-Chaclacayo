import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useThemeMode } from '../hooks/useThemeMode';
import { LazyMotion, domAnimation, m } from 'motion/react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Moon, Sun } from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { isDarkRoom, toggleTheme } = useThemeMode();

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
      <div className="min-h-screen w-full grid grid-cols-1 md:grid-cols-[1.35fr_1fr] bg-c3-surface">
        {/* Panel izquierdo: Fotografía editorial institucional */}
        <div className="relative hidden md:block overflow-hidden bg-neutral-950">
          <img
            src="/login-hero.jpg"
            alt="Centro de Comando y Control C3 Chaclacayo"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/25" />
        </div>

        {/* Panel derecho: Formulario limpio centrado */}
        <div className="relative flex min-h-screen flex-col items-center justify-center bg-c3-surface px-6 pt-16 pb-10 sm:px-12 sm:py-10">
          <button
            type="button"
            id="login-theme-toggle"
            onClick={toggleTheme}
            aria-pressed={isDarkRoom}
            aria-label={isDarkRoom ? 'Cambiar a Sala Diurna' : 'Activar Sala Nocturna'}
            title={isDarkRoom ? 'Cambiar a modo claro' : 'Activar Sala Nocturna'}
            className="absolute right-4 top-4 sm:right-6 sm:top-6 inline-flex items-center gap-1.5 rounded-full border border-c3-border bg-c3-surface-subtle px-3 py-1.5 text-xs font-semibold text-c3-text-secondary transition hover:bg-c3-surface hover:text-c3-text cursor-pointer"
          >
            {isDarkRoom ? (
              <Sun size={14} className="text-amber-400" aria-hidden="true" />
            ) : (
              <Moon size={14} className="text-c3-accent" aria-hidden="true" />
            )}
            <span>{isDarkRoom ? 'Sala Diurna' : 'Sala Nocturna'}</span>
          </button>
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
              <p className="mt-3 text-2xl font-extrabold tracking-tight text-c3-text">
                C3 <span className="text-c3-accent">CHACLACAYO</span>
              </p>
              <h1 className="mt-4 text-xl font-bold text-c3-text">
                Iniciar Sesión
              </h1>
              <p className="mt-1 text-xs text-c3-text-muted">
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
                  className="rounded-lg border border-c3-danger/40 bg-c3-danger-bg px-3.5 py-2.5 text-xs text-c3-danger-text"
                >
                  {error}
                </div>
              )}

              {/* Campo Correo */}
              <div>
                <label
                  htmlFor="email-input"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-c3-text-secondary"
                >
                  Correo institucional
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-c3-border bg-c3-surface-subtle px-3.5 py-2.5 transition-all focus-within:border-c3-accent focus-within:bg-c3-surface focus-within:ring-2 focus-within:ring-c3-accent/15">
                  <Mail className="h-4 w-4 shrink-0 text-c3-text-muted" aria-hidden="true" />
                  <input
                    id="email-input"
                    type="email"
                    placeholder="operador@chaclacayo.gob.pe"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-transparent text-sm text-c3-text outline-none placeholder:text-c3-text-muted"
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
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-c3-text-secondary"
                >
                  Contraseña
                </label>
                <div className="flex items-center gap-2.5 rounded-lg border border-c3-border bg-c3-surface-subtle px-3.5 py-2.5 transition-all focus-within:border-c3-accent focus-within:bg-c3-surface focus-within:ring-2 focus-within:ring-c3-accent/15">
                  <Lock className="h-4 w-4 shrink-0 text-c3-text-muted" aria-hidden="true" />
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-transparent text-sm text-c3-text outline-none placeholder:text-c3-text-muted"
                    autoComplete="current-password"
                    aria-required="true"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    className="text-c3-text-muted transition-colors hover:text-c3-accent cursor-pointer"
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
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#1b5daa] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#144885] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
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
            <div className="mt-7 space-y-2 text-center text-[11px] leading-relaxed text-c3-text-muted">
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
