import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmergencyAlertOverlay } from '../EmergencyAlertOverlay';
import type { Emergencia } from '../../types/Emergencia';

const mocks = vi.hoisted(() => ({
  emergencias: [] as Emergencia[],
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
}));
vi.mock('../../hooks/useEmergencias', () => ({
  useEmergencias: () => ({ emergencias: mocks.emergencias }),
}));

describe('EmergencyAlertOverlay', () => {
  beforeEach(() => {
    sessionStorage.clear();
    Object.defineProperty(window.HTMLMediaElement.prototype, 'play', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });
    Object.defineProperty(window.HTMLMediaElement.prototype, 'pause', {
      value: vi.fn(),
      configurable: true,
    });
    mocks.emergencias = [
      {
        id: 'em-pend-1',
        vecinoId: 'v1',
        latitud: -11.97,
        longitud: -76.77,
        estado: 'PENDIENTE',
        tipo: 'SALUD',
        audioUrl: null,
        patrullaAsignadaId: null,
        timestampMs: 2_000,
      },
      {
        id: 'em-coac-2',
        vecinoId: 'v2',
        latitud: -11.971,
        longitud: -76.771,
        estado: 'COACCION',
        esCoaccion: true,
        tipo: 'POLICIA',
        audioUrl: null,
        patrullaAsignadaId: null,
        timestampMs: 1_000,
      },
    ];
  });

  it('prioriza COACCION sobre PENDIENTE, permite silenciar y reactivar la alarma', () => {
    render(
      <MemoryRouter>
        <EmergencyAlertOverlay />
      </MemoryRouter>
    );

    expect(screen.getByText('ALERTA SILENCIOSA COACCIÓN')).toBeInTheDocument();
    expect(screen.getByText(/— 2 pendientes/i)).toBeInTheDocument();
    const atenderLink = screen.getByRole('link', { name: 'Atender ahora' });
    expect(atenderLink).toHaveAttribute('href', '/emergencias');

    fireEvent.click(screen.getByRole('button', { name: 'Silenciar alarma' }));

    expect(screen.queryByText('ALERTA SILENCIOSA COACCIÓN')).not.toBeInTheDocument();
    expect(screen.getByText(/2 alertas activas con alarma silenciada/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reactivar alarma/i }));
    expect(screen.getByText('ALERTA SILENCIOSA COACCIÓN')).toBeInTheDocument();
  });
});
