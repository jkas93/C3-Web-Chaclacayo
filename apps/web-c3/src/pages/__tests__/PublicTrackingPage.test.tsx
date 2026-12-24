import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicTrackingPage } from '../PublicTrackingPage';

const mocks = vi.hoisted(() => ({
  tokenParam: 'token-valido' as string | undefined,
  obtenerUnidadesPublicas: vi.fn(),
  useJsApiLoader: vi.fn(() => ({ isLoaded: true, loadError: undefined })),
}));

vi.mock('react-router-dom', () => ({
  useParams: () => ({ token: mocks.tokenParam }),
}));
vi.mock('../../services/firebase', () => ({ functions: {} }));
vi.mock('../../core/mapsConfig', () => ({
  GOOGLE_MAPS_API_KEY: 'test-maps-key',
  GOOGLE_MAPS_MAP_ID: 'DEMO_MAP_ID',
  GOOGLE_MAPS_LIBRARIES: ['marker', 'geometry'],
  MAP_CENTER_POSITION: { lat: -11.9765, lng: -76.7725 },
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => mocks.obtenerUnidadesPublicas,
}));
vi.mock('@react-google-maps/api', () => ({
  useJsApiLoader: () => mocks.useJsApiLoader(),
  GoogleMap: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="public-google-map">{children}</div>
  ),
}));
vi.mock('../../components/CustomAdvancedMarker', () => ({
  CustomAdvancedMarker: () => <div data-testid="public-marker" />,
}));

describe('PublicTrackingPage', () => {
  beforeEach(() => {
    mocks.tokenParam = 'token-valido';
    mocks.obtenerUnidadesPublicas.mockReset();
    mocks.useJsApiLoader.mockClear();
  });

  it('no carga Google Maps cuando el enlace público es inválido o expiró', async () => {
    mocks.obtenerUnidadesPublicas.mockRejectedValue(new Error('not-found'));

    render(<PublicTrackingPage />);

    expect(await screen.findByText('Enlace no válido o expirado')).toBeInTheDocument();
    expect(mocks.useJsApiLoader).not.toHaveBeenCalled();
  });

  it('renderiza el mapa y marcadores cuando el token público es válido', async () => {
    mocks.obtenerUnidadesPublicas.mockResolvedValue({
      data: {
        expiresAtMs: Date.now() + 60_000,
        unidades: [
          {
            id: 'pat-1',
            tipoServicio: 'POLICIA',
            estado: 'DISPONIBLE',
            latitud: -11.9765,
            longitud: -76.7725,
            ultimaActualizacion: Date.now(),
          },
        ],
      },
    });

    render(<PublicTrackingPage />);

    await waitFor(() => expect(screen.getByText('Rastreo Público de Seguridad')).toBeInTheDocument());
    expect(screen.getAllByTestId('public-marker')).toHaveLength(1);
  });
});
