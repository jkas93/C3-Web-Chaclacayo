import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { CommandPalette } from '../CommandPalette';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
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

    fireEvent.click(screen.getByText('Activar Sala Nocturna'));
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
