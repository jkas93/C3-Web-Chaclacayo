import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MapDashboard } from '../MapDashboard';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

(globalThis as unknown as { google: unknown }).google = {
  maps: {
    TravelMode: { DRIVING: 'DRIVING' },
  },
};

const sampleEmergencias: Emergencia[] = [
  {
    id: 'em-coac-1',
    vecinoId: 'vec-1',
    vecinoNombre: 'Carlos Ruiz',
    latitud: -11.9765,
    longitud: -76.7725,
    estado: 'COACCION',
    esCoaccion: true,
    prioridad: 'P1',
    tipo: 'POLICIA',
    patrullaAsignadaId: 'pat-1',
    timestampMs: Date.now() - 120_000,
  },
  {
    id: 'em-pend-2',
    vecinoId: 'vec-2',
    vecinoNombre: 'Maria Diaz',
    latitud: -11.977,
    longitud: -76.773,
    estado: 'PENDIENTE_SIN_UNIDAD',
    prioridad: 'P2',
    tipo: 'SALUD',
    patrullaAsignadaId: null,
    timestampMs: Date.now() - 60_000,
  },
  {
    id: 'em-nogps-3',
    vecinoId: 'vec-3',
    vecinoNombre: 'Pedro SinGps',
    latitud: Number.NaN,
    longitud: Number.NaN,
    ubicacionDisponible: false,
    estado: 'PENDIENTE',
    tipo: 'BOMBEROS',
    patrullaAsignadaId: null,
    timestampMs: Date.now() - 30_000,
  },
];

const samplePatrulleros: Patrullero[] = [
  {
    uid: 'pat-1',
    nombre: 'Unidad Alfa',
    unidad: 'Móvil 01',
    placa: 'EUA-123',
    tipoServicio: 'POLICIA',
    estado: 'EN_SERVICIO',
    latitud: -11.975,
    longitud: -76.771,
    tokenFCM: 'fcm-1',
    turno: 'DIA',
    ultimaActualizacion: Date.now(),
  },
];

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN', isAdmin: true }),
}));
vi.mock('../../hooks/useEmergencias', () => ({
  useEmergencias: () => ({ emergencias: sampleEmergencias, error: null }),
}));
vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({ patrulleros: samplePatrulleros, error: null }),
}));
vi.mock('../../data/store/realtimeSubscriptions', () => ({
  useDespachoTracking: () => ({ etaMinutos: 4, distanciaMetros: 1200, polyline: '' }),
}));
vi.mock('../ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));
vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  onSnapshot: vi.fn(() => () => {}),
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: vi.fn(() => vi.fn()),
}));
vi.mock('../../core/mapsConfig', () => ({
  GOOGLE_MAPS_API_KEY: 'test-maps-key',
  GOOGLE_MAPS_MAP_ID: 'DEMO_MAP_ID',
  GOOGLE_MAPS_LIBRARIES: ['marker', 'geometry'],
  MAP_CENTER_POSITION: { lat: -11.9765, lng: -76.7725 },
  decodePolyline: () => [],
}));
vi.mock('@react-google-maps/api', () => ({
  useJsApiLoader: () => ({ isLoaded: true, loadError: undefined }),
  GoogleMap: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="tactical-map">{children}</div>
  ),
  DirectionsService: () => null,
  DirectionsRenderer: () => null,
  Polygon: () => null,
  Polyline: () => null,
}));
vi.mock('../CustomAdvancedMarker', () => ({
  CustomAdvancedMarker: () => <div data-testid="map-marker" />,
}));

describe('MapDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra alerta de coacción, cola operativa y panel táctico al seleccionar incidente', () => {
    render(<MapDashboard />);

    expect(screen.getByText(/ALERTA DE COACCIÓN ACTIVA/i)).toBeInTheDocument();
    expect(screen.getByTestId('tactical-map')).toBeInTheDocument();

    const carlosCard = screen.getByRole('button', { name: /Carlos Ruiz/i });
    fireEvent.click(carlosCard);

    expect(screen.getByText('Misión Táctica Activa')).toBeInTheDocument();
    expect(screen.getByText('1.2 km')).toBeInTheDocument();
    expect(screen.getByText('4 min')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar panel de misión' }));
    expect(screen.queryByText('Misión Táctica Activa')).not.toBeInTheDocument();
  });

  it('filtra la cola operativa desde el buscador', () => {
    render(<MapDashboard />);

    const searchInput = screen.getByLabelText('Filtrar cola operativa');
    fireEvent.change(searchInput, { target: { value: 'Maria' } });

    expect(screen.getByRole('button', { name: /Maria Diaz/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Carlos Ruiz/i })).not.toBeInTheDocument();
  });

  it('mantiene incidentes sin GPS visibles en cola operativa con enlace Gestionar', () => {
    render(<MapDashboard />);

    const noGpsCard = screen.getByRole('button', { name: /Pedro SinGps/i });
    expect(noGpsCard).toHaveTextContent('Sin GPS');
    fireEvent.click(noGpsCard);

    expect(screen.getByText('Misión Táctica Activa')).toBeInTheDocument();
    const manageLink = screen.getByRole('link', { name: /Gestionar/i });
    expect(manageLink).toHaveAttribute('href', '/emergencias?incidente=em-nogps-3');
  });
});
