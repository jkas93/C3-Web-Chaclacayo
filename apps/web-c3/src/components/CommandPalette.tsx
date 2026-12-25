import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Command } from 'cmdk';
import {
  Map,
  ClipboardList,
  Car,
  Users,
  History,
  Shield,
  Moon,
  Sun,
  Search,
  Siren,
  Navigation,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useEmergencias } from '../hooks/useEmergencias';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { ESTADOS_EMERGENCIA_TERMINALES, EstadoPatrullero, SERVICIO_CONFIG } from '../types/enums';
import type { TipoEmergencia } from '../types/enums';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

/**
 * CommandPalette — Búsqueda global y navegación rápida (Ctrl+K / ⌘K) con cmdk + Radix Dialog.
 */
export const CommandPalette = ({
  open,
  onOpenChange,
  theme,
  onToggleTheme,
}: CommandPaletteProps) => {
  const navigate = useNavigate();
  const { rol } = useAuth();
  const { emergencias } = useEmergencias(rol);
  const { patrulleros } = usePatrulleros(rol);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const activeEmergencias = emergencias
    .filter(e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado))
    .slice(0, 8);

  const activePatrols = patrulleros
    .filter(p => p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO)
    .slice(0, 8);

  const runAndClose = (fn: () => void) => {
    fn();
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9500] bg-slate-950/60 backdrop-blur-[3px]" />
        <div className="fixed inset-0 z-[9501] flex items-start justify-center px-4 pt-[12vh]">
          <Dialog.Content
            aria-describedby={undefined}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-c3-border bg-c3-surface text-c3-text shadow-2xl outline-none"
          >
            <Dialog.Title className="sr-only">Paleta de comandos C3</Dialog.Title>
            <Command label="Comandos C3 Chaclacayo" className="flex flex-col">
              <div className="flex items-center gap-2.5 border-b border-c3-border px-4 py-3">
                <Search size={17} className="shrink-0 text-c3-accent" aria-hidden="true" />
                <Command.Input
                  placeholder="Ir a vista, buscar emergencia activa, unidad o acción..."
                  className="w-full bg-transparent text-sm text-c3-text placeholder:text-c3-text-muted focus:outline-none"
                  autoFocus
                />
                <kbd className="hidden rounded-md border border-c3-border bg-c3-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-c3-text-muted sm:inline-block">
                  ESC
                </kbd>
              </div>

              <Command.List className="max-h-[360px] overflow-y-auto p-2">
                <Command.Empty className="py-8 text-center text-sm text-c3-text-muted">
                  Sin coincidencias en C3 Chaclacayo.
                </Command.Empty>

                <Command.Group
                  key="group-nav"
                  heading="Navegación operativa"
                  className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-c3-text-muted"
                >
                  <Command.Item
                    key="nav-map"
                    value="mapa tactico en vivo"
                    onSelect={() => runAndClose(() => navigate('/'))}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                  >
                    <Map size={16} className="text-c3-accent" aria-hidden="true" />
                    <span className="flex-1 font-medium">Mapa Táctico en Vivo</span>
                    <span className="text-xs text-c3-text-muted">/</span>
                  </Command.Item>
                  <Command.Item
                    key="nav-emergencias"
                    value="consola emergencias despacho tabla"
                    onSelect={() => runAndClose(() => navigate('/emergencias'))}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                  >
                    <ClipboardList size={16} className="text-c3-danger" aria-hidden="true" />
                    <span className="flex-1 font-medium">Consola de Emergencias</span>
                    <span className="c3-tabular text-xs text-c3-text-muted">
                      {activeEmergencias.length} activas
                    </span>
                  </Command.Item>
                  <Command.Item
                    key="nav-patrulleros"
                    value="unidades moviles patrulleros"
                    onSelect={() => runAndClose(() => navigate('/patrulleros'))}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                  >
                    <Car size={16} className="text-c3-police" aria-hidden="true" />
                    <span className="flex-1 font-medium">Unidades Móviles</span>
                    <span className="c3-tabular text-xs text-c3-text-muted">
                      {activePatrols.length} activas
                    </span>
                  </Command.Item>
                  {rol === 'ADMIN' && (
                    <Command.Item
                      key="nav-usuarios"
                      value="vecinos ciudadanos usuarios"
                      onSelect={() => runAndClose(() => navigate('/usuarios'))}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                    >
                      <Users size={16} className="text-c3-health" aria-hidden="true" />
                      <span className="flex-1 font-medium">Vecinos Registrados</span>
                    </Command.Item>
                  )}
                  <Command.Item
                    key="nav-historial"
                    value="historial reportes analitica sla"
                    onSelect={() => runAndClose(() => navigate('/historial'))}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                  >
                    <History size={16} className="text-c3-info" aria-hidden="true" />
                    <span className="flex-1 font-medium">Historial y Analítica SLA</span>
                  </Command.Item>
                  {rol === 'ADMIN' && (
                    <Command.Item
                      key="nav-operadores"
                      value="operadores administradores personal"
                      onSelect={() => runAndClose(() => navigate('/operadores'))}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                    >
                      <Shield size={16} className="text-c3-coaction" aria-hidden="true" />
                      <span className="flex-1 font-medium">Gestión de Operadores</span>
                    </Command.Item>
                  )}
                </Command.Group>

                {activeEmergencias.length > 0 && (
                  <Command.Group
                    key="group-emergencias"
                    heading="Emergencias activas"
                    className="mt-1 border-t border-c3-border pt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-c3-text-muted"
                  >
                    {activeEmergencias.map(e => {
                      const cfg = SERVICIO_CONFIG[e.tipo as TipoEmergencia];
                      return (
                        <Command.Item
                          key={e.id}
                          value={`emergencia ${e.id} ${e.tipo} ${e.vecinoNombre ?? ''} ${e.estado}`}
                          onSelect={() =>
                            runAndClose(() =>
                              navigate(`/emergencias?incidente=${encodeURIComponent(e.id)}`)
                            )
                          }
                          className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                        >
                          <Siren
                            size={15}
                            style={{ color: cfg?.color ?? 'var(--c3-danger)' }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-semibold">
                              {e.vecinoNombre || 'Ciudadano'} · {cfg?.label ?? e.tipo}
                            </div>
                            <div className="truncate font-mono text-[11px] text-c3-text-muted">
                              {e.estado} {e.unidadAsignada ? `· ${e.unidadAsignada}` : ''}
                            </div>
                          </div>
                        </Command.Item>
                      );
                    })}
                  </Command.Group>
                )}

                {activePatrols.length > 0 && (
                  <Command.Group
                    key="group-patrols"
                    heading="Unidades en turno"
                    className="mt-1 border-t border-c3-border pt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-c3-text-muted"
                  >
                    {activePatrols.map(p => (
                      <Command.Item
                        key={p.uid || p.id || p.nombre}
                        value={`unidad ${p.unidad ?? ''} ${p.nombre} ${p.placa ?? ''} ${p.tipoServicio}`}
                        onSelect={() =>
                          runAndClose(() =>
                            navigate(`/patrulleros?unidad=${encodeURIComponent(p.uid || p.id || '')}`)
                          )
                        }
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                      >
                        <Navigation size={15} className="text-c3-accent" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{p.unidad || p.nombre}</div>
                          <div className="truncate text-[11px] text-c3-text-muted">
                            {p.nombre} {p.placa ? `· ${p.placa}` : ''} · {p.estado}
                          </div>
                        </div>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                <Command.Group
                  key="group-actions"
                  heading="Acciones rápidas"
                  className="mt-1 border-t border-c3-border pt-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-c3-text-muted"
                >
                  {rol === 'ADMIN' && (
                    <Command.Item
                      key="action-new-unidad"
                      value="crear nueva unidad movil patrullero"
                      onSelect={() => runAndClose(() => navigate('/patrulleros/nueva'))}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                    >
                      <PlusCircle size={16} className="text-c3-police" aria-hidden="true" />
                      <span className="font-medium">Nueva Unidad Móvil</span>
                    </Command.Item>
                  )}
                  {rol === 'ADMIN' && (
                    <Command.Item
                      key="action-new-vecino"
                      value="registrar nuevo vecino ciudadano"
                      onSelect={() => runAndClose(() => navigate('/usuarios/nuevo'))}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                    >
                      <PlusCircle size={16} className="text-c3-health" aria-hidden="true" />
                      <span className="font-medium">Registrar Nuevo Vecino</span>
                    </Command.Item>
                  )}
                  {rol === 'ADMIN' && (
                    <Command.Item
                      key="action-new-operador"
                      value="crear nuevo operador c3 usuario consola"
                      onSelect={() => runAndClose(() => navigate('/operadores/nuevo'))}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                    >
                      <PlusCircle size={16} className="text-c3-coaction" aria-hidden="true" />
                      <span className="font-medium">Nuevo Operador C3</span>
                    </Command.Item>
                  )}
                  <Command.Item
                    key="action-toggle-theme"
                    value="tema sala nocturna oscuro claro"
                    onSelect={() => runAndClose(onToggleTheme)}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-c3-text data-[selected=true]:bg-c3-accent-soft/70"
                  >
                    {theme === 'dark' ? (
                      <Sun size={16} className="text-c3-warning" aria-hidden="true" />
                    ) : (
                      <Moon size={16} className="text-c3-accent" aria-hidden="true" />
                    )}
                    <span className="font-medium">
                      {theme === 'dark' ? 'Cambiar a Sala Diurna' : 'Activar Sala Nocturna'}
                    </span>
                  </Command.Item>
                </Command.Group>
              </Command.List>
            </Command>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
