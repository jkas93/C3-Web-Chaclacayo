import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { CommandPalette } from '../CommandPalette';

const { mockNavigate, authState } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  authState: { rol: 'ADMIN' as 'ADMIN' | 'SALUD' },
}));

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: authState.rol }),
}));

vi.mock('../../hooks/useEmergencias', () => ({
  useEmergencias: () => ({
    emergencias: [
      {
        id: 'emg-001',
        tipo: 'POLICIA',
        estado: 'PENDIENTE',
        vecinoNombre: 'Ana Torres',
        latitud: -11.97,
        longitud: -76.77,
        timestampMs: Date.now(),
      },
    ],
  }),
}));

vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({
    patrulleros: [
      {
        uid: 'pat-1',
        nombre: 'Cmdt. Ruiz',
        unidad: 'Alpha 01',
        placa: 'EGA-100',
        tipoServicio: 'POLICIA',
        estado: 'DISPONIBLE',
        latitud: -11.97,
        longitud: -76.77,
      },
    ],
  }),
}));

describe('CommandPalette', () => {
  beforeEach(() => {
    authState.rol = 'ADMIN';
    mockNavigate.mockClear();
  });

  it('muestra rutas, emergencias activas, unidades y ejecuta el cambio de tema', () => {
    const onOpenChange = vi.fn();
    const onToggleTheme = vi.fn();

    render(
      <MemoryRouter>
        <CommandPalette
          open
          onOpenChange={onOpenChange}
          theme="light"
          onToggleTheme={onToggleTheme}
        />
      </MemoryRouter>
    );

    expect(screen.getByPlaceholderText(/Ir a vista/i)).toBeInTheDocument();
    expect(screen.getByText(/Ana Torres · Policía/i)).toBeInTheDocument();
    expect(screen.getByText('Alpha 01')).toBeInTheDocument();
    expect(screen.getByText('Gestión de Operadores')).toBeInTheDocument();
    expect(screen.getByText('Nuevo Operador C3')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Activar Sala Nocturna'));
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('oculta rutas de ADMIN para operadores sectoriales y navega con enlaces contextuales', () => {
    authState.rol = 'SALUD';
    const onOpenChange = vi.fn();

    render(
      <MemoryRouter>
        <CommandPalette
          open
          onOpenChange={onOpenChange}
          theme="dark"
          onToggleTheme={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText('Vecinos Registrados')).not.toBeInTheDocument();
    expect(screen.queryByText('Gestión de Operadores')).not.toBeInTheDocument();
    expect(screen.queryByText('Registrar Nuevo Vecino')).not.toBeInTheDocument();
    expect(screen.queryByText('Nuevo Operador C3')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(/Ana Torres · Policía/i));
    expect(mockNavigate).toHaveBeenCalledWith('/emergencias?incidente=emg-001');

    fireEvent.click(screen.getByText('Alpha 01'));
    expect(mockNavigate).toHaveBeenCalledWith('/patrulleros?unidad=pat-1');
  });
});
