import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
    evidenciasAudioUrls: [
      'https://storage.googleapis.com/c3-audio/clip1.ogg',
      'https://storage.googleapis.com/c3-audio/clip2.ogg',
    ],
    patrullaAsignadaId: 'unit-1',
    timestampMs: 1_700_000_100_000,
    motivoCierre: 'Atendido en zona sin novedad',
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
  beforeEach(() => {
    try {
      localStorage.removeItem('c3_view_incidentes');
    } catch {
      // ignore
    }
  });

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
    const clipLinks = within(resolvedP1Row).getAllByRole('link', { name: /Escuchar audio/i });
    expect(clipLinks).toHaveLength(2);
    expect(clipLinks[0]).toHaveAttribute('href', 'https://storage.googleapis.com/c3-audio/clip1.ogg');

    await user.click(screen.getByRole('button', { name: 'Abrir lista' }));
    const option = await screen.findByRole('option', { name: /Luis Gomez/i });
    await user.click(option);

    await waitFor(() => {
      expect(within(table).getByText('Luis Gomez')).toBeInTheDocument();
      expect(within(table).queryByText('Ana Perez')).toBeNull();
    });

    // Escribir encima tras seleccionar en combobox reemplaza la búsqueda previa
    const searchInput = screen.getByPlaceholderText('Buscar vecino, DNI o ID...');
    await user.clear(searchInput);
    await user.type(searchInput, 'Ana');
    await waitFor(() => {
      expect(within(table).getByText('Ana Perez')).toBeInTheDocument();
      expect(within(table).queryByText('Luis Gomez')).toBeNull();
    });
  });

  it('abre automáticamente el detalle desde ?incidente= y enlaza a Ver en Mapa', async () => {
    render(<TablaEmergencias initialIncidenteId="em-active-coac" />);

    expect(await screen.findByText('Trazabilidad SLA')).toBeInTheDocument();
    const mapLink = screen.getByRole('link', { name: /Ver en Mapa/i });
    expect(mapLink).toHaveAttribute('href', '/?incidente=em-active-coac');
  });

  it('permite filtrar por cola, cambiar a vista tarjetas y abrir ficha lateral del incidente', async () => {
    const user = userEvent.setup();
    render(<TablaEmergencias />);

    // Filtrar por pestaña Cerradas
    await user.click(screen.getByRole('tab', { name: /Cerradas/i }));
    expect(screen.getByText('Ana Perez')).toBeInTheDocument();
    expect(screen.queryByText('Luis Gomez')).not.toBeInTheDocument();

    // Volver a Todas
    await user.click(screen.getByRole('tab', { name: /Todas/i }));
    expect(screen.getByText('Luis Gomez')).toBeInTheDocument();

    // Cambiar a vista en tarjetas
    await user.click(screen.getByRole('button', { name: 'Vista en tarjetas' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Luis Gomez')).toBeInTheDocument();

    // Abrir ficha lateral (drawer)
    const detailButtons = screen.getAllByRole('button', { name: /Detalle/i });
    await user.click(detailButtons[1]);
    expect(await screen.findByText('Trazabilidad SLA')).toBeInTheDocument();
    expect(screen.getByText('Atendido en zona sin novedad')).toBeInTheDocument();
  });
});
