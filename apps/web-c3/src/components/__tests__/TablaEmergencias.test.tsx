import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TablaEmergencias } from '../TablaEmergencias';
import type { Emergencia } from '../../types/Emergencia';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  gestionarEmergenciaMock: vi.fn(),
  showToastMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ functions: {} }));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => mocks.gestionarEmergenciaMock,
}));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
}));
vi.mock('../ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));
vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({
    patrulleros: [
      {
        uid: 'unit-1',
        nombre: 'Sereno Alfa',
        tipoServicio: 'POLICIA',
        estado: 'DISPONIBLE',
        latitud: -11.97,
        longitud: -76.77,
        tokenFCM: '',
        turno: 'DIA',
        ultimaActualizacion: Date.now(),
      },
    ],
    loading: false,
    error: null,
  }),
}));

const sampleEmergencias: Emergencia[] = [
  {
    id: 'em-resolved-p1',
    vecinoId: 'vec-resolved-uid',
    vecinoNombre: 'Ana Perez',
    latitud: -11.9765,
    longitud: -76.7725,
    estado: 'RESUELTA',
    prioridad: 'P1',
    tipo: 'POLICIA',
    audioUrl: 'javascript:alert(1)',
    patrullaAsignadaId: 'unit-1',
    timestampMs: 1_700_000_100_000,
  },
  {
    id: 'em-active-coac',
    vecinoId: 'vec-coac-uid',
    vecinoNombre: 'Luis Gomez',
    latitud: -11.975,
    longitud: -76.771,
    estado: 'COACCION',
    esCoaccion: true,
    prioridad: 'P1',
    tipo: 'POLICIA',
    audioUrl: 'https://storage.googleapis.com/c3-audio/evidencia.ogg',
    patrullaAsignadaId: null,
    timestampMs: 1_700_000_000_000,
  },
];

vi.mock('../../hooks/useEmergencias', () => ({
  useEmergencias: () => ({
    emergencias: sampleEmergencias,
    loading: false,
    error: null,
  }),
}));

describe('TablaEmergencias', () => {
  it('bloquea URLs inseguras, no resalta P1 resueltas y permite buscar por vecinoId', async () => {
    const user = userEvent.setup();
    render(<TablaEmergencias />);

    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);

    const activeCoacRow = rows[1];
    expect(activeCoacRow).toHaveClass('row--coaccion');
    const safeLink = within(activeCoacRow).getByRole('link', { name: 'Escuchar audio del incidente' });
    expect(safeLink).toHaveAttribute('href', 'https://storage.googleapis.com/c3-audio/evidencia.ogg');

    const resolvedP1Row = rows[2];
    expect(resolvedP1Row).not.toHaveClass('row--coaccion');
    expect(within(resolvedP1Row).queryByRole('link', { name: 'Escuchar audio del incidente' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Abrir lista' }));
    const option = await screen.findByRole('option', { name: /Luis Gomez/i });
    await user.click(option);

    await waitFor(() => {
      expect(within(table).getByText('Luis Gomez')).toBeInTheDocument();
      expect(within(table).queryByText('Ana Perez')).toBeNull();
    });
  });
});
