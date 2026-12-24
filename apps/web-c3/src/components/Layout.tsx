import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
import { EmergencyAlertOverlay } from './EmergencyAlertOverlay';
import { ESTADOS_EMERGENCIA_SIN_UNIDAD, SERVICIO_CONFIG } from '../types/enums';
import { useEmergencias } from '../hooks/useEmergencias';
import { useAlertasOperativas } from '../hooks/useAlertasOperativas';
import { AlertasSlaBanner } from './AlertasSlaBanner';
import {
  Map, AlertTriangle, Car, Users, History,
  Shield, LogOut, Menu, X, ChevronDown, User
} from 'lucide-react';
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Transition,
  TransitionChild,
} from '@headlessui/react';
import { C3Menu, C3Transition } from './ui';

interface NavItem {
  path: string;
  label: string;
  id: string;
  icon: React.ReactNode;
  count?: number;
}

interface SidebarContentProps {
  navItems: NavItem[];
  rolLabel: { label: string } | null;
  onNavClick: () => void;
  onClose?: () => void;
  showCloseBtn?: boolean;
  userMenuItems: Array<{
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
    danger?: boolean;
  }>;
}

const SidebarContent = ({
  navItems,
  rolLabel,
  onNavClick,
  onClose,
  showCloseBtn = false,
  userMenuItems,
}: SidebarContentProps) => {
  const location = useLocation();
  return (
    <>
      {/* Botón cerrar (solo en mobile) */}
      {showCloseBtn && onClose && (
        <button
          onClick={onClose}
          className="c3-sidebar-close"
          aria-label="Cerrar menú"
        >
          <X size={20} />
        </button>
      )}

      {/* Header */}
      <div className="app-sidebar__header c3-sidebar-brand">
        <img src="/c3_logo.png" alt="Identidad C3" className="c3-sidebar-brand__logo" />
        <div>
          <h2 className="app-sidebar__title">C3 Chaclacayo</h2>
          <span className="app-sidebar__subtitle">Centro de Comando</span>
        </div>
      </div>

      {/* Badge de rol */}
      {rolLabel && (
        <div className="c3-role-badge">
          <Shield size={14} aria-hidden="true" />
          {rolLabel.label}
        </div>
      )}

      {/* Navigation */}
      <nav className="app-sidebar__nav" aria-label="Navegación principal">
        {navItems.map(item => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              id={item.id}
              to={item.path}
              className={`app-sidebar__link ${isActive ? 'app-sidebar__link--active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={onNavClick}
            >
              <div className="c3-nav-label">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.count != null && item.count > 0 && (
                <span className="c3-nav-count" aria-label={`${item.count} incidentes pendientes`}>
                  {item.count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer: User menu */}
      <div className="app-sidebar__footer">
        <C3Menu
          trigger={
            <span className="c3-user-menu-trigger">
              <span className="c3-user-avatar" aria-hidden="true">
                <User size={16} />
              </span>
              <span className="c3-user-menu-trigger__label">
                {rolLabel?.label ?? 'Usuario'}
              </span>
              <ChevronDown size={16} aria-hidden="true" />
            </span>
          }
          triggerAriaLabel="Menú de usuario"
          items={userMenuItems}
          anchor="top start"
        />
      </div>
    </>
  );
};

export const Layout = () => {
  const { logout, rol, isAdmin } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { emergencias } = useEmergencias(rol);
  const { alertas: alertasSla, error: alertasSlaError } = useAlertasOperativas(rol);

  const pendientesCount = emergencias.filter(e =>
    ESTADOS_EMERGENCIA_SIN_UNIDAD.includes(e.estado)
  ).length;

  const rolLabel = isAdmin
    ? { label: 'Administrador' }
    : rol
      ? { label: `Operador ${SERVICIO_CONFIG[rol as keyof typeof SERVICIO_CONFIG]?.label ?? rol}` }
      : null;

  const navItems: NavItem[] = [
    { path: '/',            label: 'Mapa Táctico', id: 'nav-map',         icon: <Map size={20} /> },
    { path: '/emergencias', label: 'Incidentes',   id: 'nav-emergencias', icon: <AlertTriangle size={20} />, count: pendientesCount },
    { path: '/patrulleros', label: 'Unidades',     id: 'nav-patrulleros', icon: <Car size={20} /> },
    ...(isAdmin ? [{ path: '/usuarios', label: 'Vecinos', id: 'nav-usuarios', icon: <Users size={20} /> }] : []),
    { path: '/historial',   label: 'Historial',    id: 'nav-historial',   icon: <History size={20} /> },
    ...(isAdmin ? [{ path: '/operadores', label: 'Operadores', id: 'nav-operadores', icon: <Shield size={20} /> }] : []),
  ];

  const userMenuItems = [
    {
      label: 'Cerrar Sesión',
      icon: <LogOut size={16} />,
      onClick: logout,
      danger: true,
    },
  ];

  const sidebarProps = {
    navItems,
    rolLabel,
    onNavClick: () => setSidebarOpen(false),
    userMenuItems,
  };

  return (
    <div className="c3-app-shell">
      <div className="app-layout">
        <a href="#main-content" className="skip-link">
          Saltar al contenido principal
        </a>

        {/* Mobile menu toggle button */}
        <button
          className="mobile-toggle-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir menú de navegación"
          aria-expanded={sidebarOpen}
          id="mobile-menu-toggle"
        >
          <Menu size={24} />
        </button>

        {/* Desktop Sidebar */}
        <aside className="app-sidebar desktop-sidebar" aria-label="Barra lateral de navegación">
          <SidebarContent {...sidebarProps} />
        </aside>

        {/* Mobile Sidebar — Dialog con Transition de Headless UI */}
        <Transition show={sidebarOpen} as="div">
          <Dialog
            onClose={() => setSidebarOpen(false)}
            className="c3-sidebar-dialog-root"
            aria-label="Menú de navegación móvil"
          >
            {/* Backdrop */}
            <TransitionChild>
              <DialogBackdrop className="c3-sidebar-backdrop" />
            </TransitionChild>

            {/* Sidebar panel deslizante */}
            <TransitionChild>
              <DialogPanel
                className="app-sidebar mobile-sidebar"
                style={{
                  position: 'fixed',
                  top: 0, left: 0, bottom: 0,
                  zIndex: 1060,
                }}
              >
                <SidebarContent
                  {...sidebarProps}
                  showCloseBtn
                  onClose={() => setSidebarOpen(false)}
                />
              </DialogPanel>
            </TransitionChild>
          </Dialog>
        </Transition>

        {/* Main Content con transición de página */}
        <main id="main-content" className="app-main" role="main" tabIndex={-1}>
          <div className="c3-page-stage">
            <EmergencyAlertOverlay />
            <AlertasSlaBanner alertas={alertasSla} error={alertasSlaError} />
            <C3Transition show key={location.pathname} preset="fadeSlideUp">
              <div className="c3-page-stage__body">
                <Outlet />
              </div>
            </C3Transition>
          </div>
        </main>
      </div>
    </div>
  );
};
