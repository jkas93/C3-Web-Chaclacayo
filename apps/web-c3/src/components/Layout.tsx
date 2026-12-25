import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEffect, useState } from 'react';
import { EmergencyAlertOverlay } from './EmergencyAlertOverlay';
import { ESTADOS_EMERGENCIA_SIN_UNIDAD, SERVICIO_CONFIG } from '../types/enums';
import { useEmergencias } from '../hooks/useEmergencias';
import { useAlertasOperativas } from '../hooks/useAlertasOperativas';
import { AlertasSlaBanner } from './AlertasSlaBanner';
import { CommandPalette } from './CommandPalette';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Map,
  AlertTriangle,
  Car,
  Users,
  History,
  Shield,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Moon,
  Sun,
  Search,
} from 'lucide-react';
import { C3Menu, C3Transition } from './ui';
import { cn } from '../lib/utils';

type NavGroupName = 'Principal' | 'Gestión Operativa' | 'Administración';

interface NavItem {
  path: string;
  label: string;
  id: string;
  group: NavGroupName;
  icon: React.ReactNode;
  count?: number;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Mapa Táctico en Vivo',
  '/emergencias': 'Consola de Incidentes',
  '/patrulleros': 'Unidades Móviles',
  '/usuarios': 'Vecinos Registrados',
  '/historial': 'Historial y Analítica SLA',
  '/operadores': 'Gestión de Operadores',
};

const GROUP_ORDER: NavGroupName[] = ['Principal', 'Gestión Operativa', 'Administración'];

export const Layout = () => {
  const { logout, rol, isAdmin } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    group: string;
    label: string;
    top: number;
  } | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('c3_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [isDarkRoom, setIsDarkRoom] = useState<boolean>(() => {
    try {
      return localStorage.getItem('c3_theme_mode') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkRoom ? 'dark' : 'light';
    try {
      localStorage.setItem('c3_theme_mode', isDarkRoom ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDarkRoom]);

  const toggleSidebarCollapse = () => {
    setHoveredTooltip(null);
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('c3_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const { emergencias } = useEmergencias(rol);
  const { alertas: alertasSla, error: alertasSlaError } = useAlertasOperativas(rol);

  const pendientesCount = emergencias.filter(e =>
    ESTADOS_EMERGENCIA_SIN_UNIDAD.includes(e.estado)
  ).length;

  const rolLabel = isAdmin
    ? 'Administrador'
    : rol
      ? `Operador ${SERVICIO_CONFIG[rol as keyof typeof SERVICIO_CONFIG]?.label ?? rol}`
      : 'Central C3';

  const shortRoleLabel = isAdmin
    ? 'ADMIN'
    : rol
      ? (SERVICIO_CONFIG[rol as keyof typeof SERVICIO_CONFIG]?.label ?? rol).toUpperCase()
      : 'C3';

  const userInitial = rolLabel.charAt(0).toUpperCase();

  const navItems: NavItem[] = [
    {
      path: '/',
      label: 'Mapa Táctico',
      id: 'nav-map',
      group: 'Principal',
      icon: <Map size={18} strokeWidth={1.85} />,
    },
    {
      path: '/emergencias',
      label: 'Incidentes',
      id: 'nav-emergencias',
      group: 'Principal',
      icon: <AlertTriangle size={18} strokeWidth={1.85} />,
      count: pendientesCount,
    },
    {
      path: '/patrulleros',
      label: 'Unidades',
      id: 'nav-patrulleros',
      group: 'Gestión Operativa',
      icon: <Car size={18} strokeWidth={1.85} />,
    },
    ...(isAdmin
      ? [
          {
            path: '/usuarios',
            label: 'Vecinos',
            id: 'nav-usuarios',
            group: 'Gestión Operativa' as NavGroupName,
            icon: <Users size={18} strokeWidth={1.85} />,
          },
        ]
      : []),
    {
      path: '/historial',
      label: 'Historial',
      id: 'nav-historial',
      group: 'Gestión Operativa',
      icon: <History size={18} strokeWidth={1.85} />,
    },
    ...(isAdmin
      ? [
          {
            path: '/operadores',
            label: 'Operadores',
            id: 'nav-operadores',
            group: 'Administración' as NavGroupName,
            icon: <Shield size={18} strokeWidth={1.85} />,
          },
        ]
      : []),
  ];

  const groups = GROUP_ORDER.map(groupName => ({
    name: groupName,
    items: navItems.filter(item => item.group === groupName),
  })).filter(g => g.items.length > 0);

  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Centro de Control';

  const userMenuItems = [
    {
      label: isDarkRoom ? 'Cambiar a Modo Claro' : 'Activar Sala Nocturna',
      icon: isDarkRoom ? <Sun size={15} /> : <Moon size={15} />,
      onClick: () => setIsDarkRoom(prev => !prev),
    },
    {
      label: 'Cerrar Sesión',
      icon: <LogOut size={15} />,
      onClick: logout,
      danger: true,
      dividerBefore: true,
    },
  ];

  const renderSidebarInner = (isMobileDrawer: boolean) => {
    const collapsed = isMobileDrawer ? false : sidebarCollapsed;
    return (
      <>
        {/* Brand Header */}
        <div
          className={cn(
            'flex items-center justify-between border-b border-white/10 shrink-0',
            collapsed
              ? 'p-4 lg:p-0 lg:pb-3.5 lg:mb-3 lg:justify-center lg:w-full'
              : 'p-4 lg:px-1 lg:pt-0.5 lg:pb-4 lg:mb-3'
          )}
        >
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            title="C3 Chaclacayo · Inicio"
            className={cn(
              'flex items-center gap-3 min-w-0 group no-underline',
              collapsed &&
                'lg:w-10 lg:h-10 lg:rounded-full lg:bg-white/10 lg:hover:bg-white/15 lg:justify-center lg:gap-0 lg:transition-all'
            )}
          >
            <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
              <img src="/c3_logo.svg" alt="Identidad C3" className="w-8 h-8 object-contain drop-shadow-xs" />
            </div>
            <div className={cn('min-w-0', collapsed && 'lg:hidden')}>
              <div className="flex items-center gap-1.5">
                <span className="text-[16px] font-black text-white tracking-tight leading-none">
                  C3 Chaclacayo
                </span>
                <span className="text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-amber-400 text-[#0B2341] tracking-wider leading-none">
                  CENTRAL
                </span>
              </div>
              <p className="text-[11px] text-slate-300/75 font-medium mt-1 mb-0 leading-none truncate">
                Comando y Control
              </p>
            </div>
          </Link>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar menú"
              className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Status Pill (Visible when expanded) */}
        <div
          className={cn(
            'px-3 py-2 mb-2 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-between text-[11.5px] shrink-0',
            collapsed ? 'lg:hidden' : 'mx-3 lg:mx-0'
          )}
        >
          <span className="flex items-center gap-1.5 text-slate-200 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Operación 24/7
          </span>
          <span className="font-semibold text-sky-200 bg-white/10 px-2 py-0.5 rounded-md text-[10.5px]">
            En vivo
          </span>
        </div>

        {/* Scrollable Navigation */}
        <nav
          id={isMobileDrawer ? 'c3-mobile-navigation' : 'c3-sidebar-navigation'}
          aria-label="Navegación principal"
          onScroll={() => {
            if (hoveredTooltip) setHoveredTooltip(null);
          }}
          className={cn(
            'sidebar-nav-scroll flex-1 min-h-0 overflow-y-auto w-full',
            collapsed
              ? 'px-3 py-3 space-y-5 lg:px-0 lg:py-1 lg:space-y-1.5'
              : 'px-3 py-2 space-y-4 lg:px-0 lg:py-1'
          )}
        >
          {groups.map((group, groupIndex) => (
            <div key={group.name} className={collapsed ? 'lg:space-y-1.5' : 'space-y-1'}>
              {collapsed && groupIndex > 0 && (
                <div
                  className="hidden lg:block w-6 h-px bg-white/15 mx-auto my-2"
                  aria-hidden="true"
                />
              )}
              <h3
                className={cn(
                  'px-3 m-0 text-[10.5px] font-bold text-slate-400/85 uppercase tracking-wider',
                  collapsed && 'lg:sr-only'
                )}
              >
                {group.name}
              </h3>

              <div className={collapsed ? 'space-y-1 lg:space-y-1.5' : 'space-y-1 pt-0.5'}>
                {group.items.map(item => {
                  const isActive =
                    item.path === '/'
                      ? location.pathname === '/'
                      : location.pathname === item.path ||
                        location.pathname.startsWith(item.path + '/');

                  return (
                    <Link
                      key={item.path}
                      id={isMobileDrawer ? undefined : item.id}
                      to={item.path}
                      onClick={() => setSidebarOpen(false)}
                      onMouseEnter={e => {
                        if (!collapsed) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const asideRect = e.currentTarget.closest('aside')?.getBoundingClientRect();
                        if (asideRect) {
                          setHoveredTooltip({
                            group: group.name,
                            label: item.label,
                            top: rect.top - asideRect.top + rect.height / 2,
                          });
                        }
                      }}
                      onMouseLeave={() => {
                        if (collapsed) setHoveredTooltip(null);
                      }}
                      onFocus={e => {
                        if (!collapsed) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const asideRect = e.currentTarget.closest('aside')?.getBoundingClientRect();
                        if (asideRect) {
                          setHoveredTooltip({
                            group: group.name,
                            label: item.label,
                            top: rect.top - asideRect.top + rect.height / 2,
                          });
                        }
                      }}
                      onBlur={() => {
                        if (collapsed) setHoveredTooltip(null);
                      }}
                      aria-label={collapsed ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'group relative flex items-center no-underline transition-all duration-200',
                        collapsed
                          ? 'justify-between px-3 py-2.5 rounded-xl text-[14px] lg:mx-auto lg:w-[42px] lg:h-[42px] lg:p-0 lg:justify-center lg:rounded-full'
                          : 'justify-between gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px]',
                        isActive
                          ? collapsed
                            ? 'bg-[#1860A8] text-white font-semibold lg:scale-105 lg:shadow-[0_0_0_4px_rgba(24,96,168,0.28),0_8px_18px_-4px_rgba(24,96,168,0.55)]'
                            : 'bg-[#1860A8] text-white font-semibold shadow-[0_6px_16px_-4px_rgba(24,96,168,0.55)]'
                          : collapsed
                            ? 'text-slate-300 font-medium hover:bg-white/12 hover:text-white lg:hover:scale-105'
                            : 'text-slate-300 font-medium hover:bg-white/12 hover:text-white hover:translate-x-[3px]'
                      )}
                    >
                      <div
                        className={cn(
                          'flex items-center gap-[11px] min-w-0',
                          collapsed && 'lg:justify-center lg:gap-0'
                        )}
                      >
                        <span
                          className={cn(
                            'shrink-0 transition-colors flex items-center',
                            isActive ? 'text-white' : 'text-slate-300/85 group-hover:text-white'
                          )}
                        >
                          {item.icon}
                        </span>
                        <span className={cn('truncate leading-snug', collapsed && 'lg:sr-only')}>
                          {item.label}
                        </span>
                      </div>

                      {item.count != null && item.count > 0 ? (
                        <span
                          className={cn(
                            'c3-tabular inline-flex min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10.5px] font-extrabold text-white shadow-xs',
                            collapsed && 'lg:absolute lg:-right-1 lg:-top-1 lg:h-4 lg:min-w-[16px] lg:px-1 lg:text-[9.5px]'
                          )}
                          aria-label={`${item.count} incidentes pendientes`}
                        >
                          {item.count}
                        </span>
                      ) : (
                        isActive &&
                        !collapsed && (
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-200 shrink-0" />
                        )
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Floating Tooltip for Collapsed Mode */}
        {!isMobileDrawer && collapsed && hoveredTooltip && (
          <div
            role="tooltip"
            style={{ top: hoveredTooltip.top }}
            className="hidden lg:block pointer-events-none absolute left-[calc(100%+14px)] -translate-y-1/2 z-[60] whitespace-nowrap rounded-2xl bg-[#081A33] px-3.5 py-2 text-xs text-white border border-white/15 shadow-[0_12px_24px_-6px_rgba(4,20,38,0.55)]"
          >
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-sky-300/80 leading-none mb-1">
              {hoveredTooltip.group}
            </span>
            <span className="block font-semibold leading-none">{hoveredTooltip.label}</span>
          </div>
        )}

        {/* Sidebar Footer */}
        <div
          className={cn(
            'border-t border-white/10 shrink-0 w-full',
            collapsed
              ? 'p-3 lg:pt-3 lg:pb-0 lg:px-0 lg:mt-2 lg:flex lg:justify-center'
              : 'p-3 lg:pt-3 lg:pb-0 lg:px-1 lg:mt-2'
          )}
        >
          <div
            className={cn(
              'hidden lg:flex items-center justify-between gap-2',
              collapsed && 'lg:justify-center'
            )}
          >
            {!collapsed && (
              <div className="min-w-0 px-1">
                <p className="m-0 text-xs font-semibold text-white/90 truncate">{rolLabel}</p>
                <p className="m-0 text-[10.5px] text-slate-300/70 truncate">
                  Central Chaclacayo
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={logout}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className={cn(
                'inline-flex items-center justify-center border border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer',
                collapsed ? 'w-10 h-10 rounded-full' : 'px-2.5 py-2 rounded-xl text-xs font-semibold gap-1.5'
              )}
            >
              <LogOut size={15} strokeWidth={1.9} />
            </button>
          </div>

          {/* Mobile quick footer */}
          <div className="lg:hidden space-y-1.5">
            <button
              type="button"
              onClick={() => setIsDarkRoom(prev => !prev)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              {isDarkRoom ? <Sun size={15} /> : <Moon size={15} />}
              <span>{isDarkRoom ? 'Modo Claro Táctico' : 'Activar Sala Nocturna'}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-c3-bg text-c3-text flex flex-col antialiased">
      <a href="#main-content" className="skip-link">
        Saltar al contenido principal
      </a>

      {/* Mobile Top Bar (matches icm360) */}
      <header className="lg:hidden sticky top-0 z-40 bg-c3-surface/95 backdrop-blur border-b border-c3-border px-4 h-16 flex items-center justify-between shadow-xs shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            id="mobile-menu-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú de navegación"
            aria-expanded={sidebarOpen}
            className="p-2 -ml-2 rounded-xl text-c3-text-secondary hover:bg-c3-surface-subtle hover:text-c3-primary transition-colors cursor-pointer"
          >
            <Menu size={22} />
          </button>
          <Link to="/" className="flex items-center gap-2.5 no-underline">
            <img src="/c3_logo.svg" alt="C3 Chaclacayo" className="w-8 h-8 object-contain shrink-0" />
            <span className="font-black text-c3-text text-base tracking-tight">C3 Chaclacayo</span>
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Buscar"
            className="p-2 rounded-xl text-c3-text-secondary hover:bg-c3-surface-subtle cursor-pointer"
          >
            <Search size={18} />
          </button>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-c3-accent-soft text-c3-accent border border-c3-border">
            {shortRoleLabel}
          </span>
          <div className="w-8 h-8 rounded-full bg-[#0B2341] text-white font-bold flex items-center justify-center text-xs shadow-xs">
            {userInitial}
          </div>
        </div>
      </header>

      {/* Floating Capsule Sidebar (Desktop) */}
      <aside
        aria-label="Barra lateral de navegación"
        className={cn(
          'hidden lg:flex fixed z-50 flex-col text-white bg-gradient-to-b from-[#081A33] to-[#0B2341] border border-white/10 shadow-[0_20px_40px_-14px_rgba(4,20,38,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] transition-[width,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] top-3.5 bottom-3.5 left-3.5 h-[calc(100dvh-28px)] overflow-visible',
          sidebarCollapsed
            ? 'w-[68px] rounded-full px-2.5 py-3.5 items-center'
            : 'w-[248px] rounded-[24px] px-3.5 py-4 items-stretch'
        )}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Sidebar Drawer (Radix Dialog) */}
      <Dialog.Root open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="lg:hidden fixed inset-0 z-[1055] bg-slate-900/60 backdrop-blur-xs" />
          <Dialog.Content
            aria-describedby={undefined}
            aria-label="Menú de navegación móvil"
            className="lg:hidden fixed inset-y-0 left-0 z-[1060] w-72 flex flex-col text-white bg-gradient-to-b from-[#081A33] to-[#0B2341] border-r border-white/10 shadow-2xl shadow-black/50 outline-none"
          >
            <Dialog.Title className="sr-only">Menú de navegación</Dialog.Title>
            {renderSidebarInner(true)}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Main Column shifted to clear floating capsule sidebar */}
      <div
        className={cn(
          'flex-1 flex flex-col min-h-0 min-w-0 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          sidebarCollapsed ? 'lg:pl-[96px]' : 'lg:pl-[276px]'
        )}
      >
        {/* Desktop Sticky TopHeader (matches icm360) */}
        <header className="hidden lg:flex sticky top-0 z-30 h-16 shrink-0 bg-c3-surface/90 backdrop-blur-md border-b border-c3-border px-6 items-center justify-between">
          <div className="flex items-center gap-3 text-xs min-w-0">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Colapsar barra lateral'}
              aria-expanded={!sidebarCollapsed}
              aria-controls="c3-sidebar-navigation"
              title={sidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}
              className="w-[34px] h-[34px] rounded-full border border-c3-border bg-c3-surface text-c3-text-secondary inline-flex items-center justify-center shrink-0 shadow-2xs transition-all duration-200 hover:bg-c3-surface-subtle hover:border-[#0B2341] hover:text-c3-text hover:scale-105 cursor-pointer"
            >
              <ChevronLeft
                size={15}
                strokeWidth={2}
                className={cn(
                  'transition-transform duration-200',
                  sidebarCollapsed ? 'rotate-180' : 'rotate-0'
                )}
              />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-c3-text-muted shrink-0">C3 Chaclacayo</span>
              <ChevronRight size={14} className="text-c3-border-strong shrink-0" />
              <span className="font-bold text-c3-text text-sm truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Abrir búsqueda rápida"
              className="inline-flex items-center gap-2 rounded-full border border-c3-border bg-c3-surface-subtle px-3 py-1.5 text-xs font-medium text-c3-text-secondary transition hover:border-c3-border-strong hover:text-c3-text cursor-pointer"
            >
              <Search size={13} aria-hidden="true" />
              <span>Buscar...</span>
              <kbd className="rounded border border-c3-border bg-c3-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-c3-text-muted">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsDarkRoom(prev => !prev)}
              aria-pressed={isDarkRoom}
              title={isDarkRoom ? 'Cambiar a modo claro' : 'Activar Sala Nocturna'}
              className="inline-flex items-center gap-1.5 rounded-full border border-c3-border bg-c3-surface px-3 py-1.5 text-xs font-semibold text-c3-text-secondary transition hover:bg-c3-surface-subtle hover:text-c3-text cursor-pointer"
            >
              {isDarkRoom ? (
                <Sun size={14} className="text-amber-400" aria-hidden="true" />
              ) : (
                <Moon size={14} className="text-[#1860A8]" aria-hidden="true" />
              )}
              <span>{isDarkRoom ? 'Sala Diurna' : 'Sala Nocturna'}</span>
            </button>

            <div className="pl-3 border-l border-c3-border">
              <C3Menu
                trigger={
                  <span className="flex items-center gap-2.5 p-1 rounded-2xl hover:bg-c3-surface-subtle transition-colors">
                    <span className="text-right">
                      <span className="block text-xs font-bold text-c3-text leading-none">
                        {rolLabel}
                      </span>
                      <span className="text-[10px] font-bold text-[#1860A8] dark:text-sky-300 bg-c3-accent-soft px-1.5 py-0.5 rounded mt-1 inline-block">
                        {shortRoleLabel}
                      </span>
                    </span>
                    <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0B2341] to-[#1860A8] text-white font-bold flex items-center justify-center text-xs shadow-xs">
                      {userInitial}
                    </span>
                    <ChevronDown size={14} className="text-c3-text-muted" aria-hidden="true" />
                  </span>
                }
                triggerAriaLabel="Menú de usuario"
                items={userMenuItems}
                anchor="bottom end"
              />
            </div>
          </div>
        </header>

        {/* Main View */}
        <main id="main-content" className="app-main flex-1 min-h-0 flex flex-col overflow-hidden" role="main" tabIndex={-1}>
          <div className="c3-page-stage flex h-full min-h-0 flex-1 flex-col">
            <EmergencyAlertOverlay />
            <AlertasSlaBanner alertas={alertasSla} error={alertasSlaError} />
            <div className="min-h-0 flex-1 overflow-hidden">
              <C3Transition show key={location.pathname} preset="fadeSlideUp">
                <div className="c3-page-stage__body h-full min-h-0">
                  <Outlet />
                </div>
              </C3Transition>
            </div>
          </div>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        theme={isDarkRoom ? 'dark' : 'light'}
        onToggleTheme={() => setIsDarkRoom(prev => !prev)}
      />
    </div>
  );
};
