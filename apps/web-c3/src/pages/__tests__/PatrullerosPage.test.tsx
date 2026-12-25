import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PatrullerosPage } from '../PatrullerosPage';
import type { Patrullero } from '../../types/Patrullero';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
}));

vi.mock('../../components/PublicLinkManager', () => ({
  PublicLinkManager: () => <div data-testid="public-link-manager" />,
}));

const now = Date.now();

const sampleUnits: Patrullero[] = [
  {
    uid: 'u-1',
    nombre: 'Cmdt. Ruiz',
    unidad: 'Alpha 01',
    placa: 'EGA-101',
    cip: '12345',
    tipoServicio: 'POLICIA',
    estado: 'DISPONIBLE',
    turno: 'DIA',
    latitud: -11.9765,
    longitud: -76.7725,
    tokenFCM: '',
    ultimaActualizacion: now - 60_000,
  },
  {
    uid: 'u-2',
    nombre: 'Lic. Vega',
    unidad: 'Ambulancia 02',
    placa: 'EUB-202',
    tipoServicio: 'SALUD',
    estado: 'EN_SERVICIO',
    turno: 'NOCHE',
    latitud: -11.975,
    longitud: -76.771,
    tokenFCM: '',
    ultimaActualizacion: now - 45 * 60_000, // sin señal (>30 min)
  },
  {
    uid: 'u-3',
    nombre: 'Cap. Soto',
    unidad: 'Bomba 03',
    placa: 'EGB-303',
    tipoServicio: 'BOMBEROS',
    estado: 'FUERA_DE_SERVICIO',
    turno: 'DIA',
    latitud: -11.978,
    longitud: -76.774,
    tokenFCM: '',
    ultimaActualizacion: now - 120 * 60_000,
  },
];

vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({
    patrulleros: sampleUnits,
    loading: false,
    error: null,
  }),
}));

describe('PatrullerosPage', () => {
  beforeEach(() => {
    try {
      localStorage.removeItem('c3_view_unidades');
    } catch {
      // ignore
    }
  });

  it('enlaza creación y edición a vistas dedicadas y soporta filtros y cambio tarjetas/lista', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <PatrullerosPage />
      </MemoryRouter>
    );

    // Enlaces a vistas dedicadas (no popups)
    const createLink = screen.getByRole('link', { name: 'Agregar nueva unidad móvil' });
    expect(createLink).toHaveAttribute('href', '/patrulleros/nueva');

    const editLinks = screen.getAllByRole('link', { name: /Editar/i });
    expect(editLinks[0]).toHaveAttribute('href', '/patrulleros/u-1/editar');

    // Vista tarjetas por defecto muestra las 3 unidades
    expect(screen.getByText('Alpha 01')).toBeInTheDocument();
    expect(screen.getByText('Ambulancia 02')).toBeInTheDocument();
    expect(screen.getByText('Bomba 03')).toBeInTheDocument();

    // Filtro por búsqueda
    await user.type(screen.getByLabelText('Buscar unidad móvil'), 'Ambulancia');
    expect(screen.getByText('Ambulancia 02')).toBeInTheDocument();
    expect(screen.queryByText('Alpha 01')).not.toBeInTheDocument();

    // Limpiar filtros
    await user.click(screen.getByRole('button', { name: /Limpiar/i }));
    expect(screen.getByText('Alpha 01')).toBeInTheDocument();

    // Filtro rápido "Sin señal"
    await user.click(screen.getByRole('button', { name: /^Sin señal$/i }));
    expect(screen.getByText('Ambulancia 02')).toBeInTheDocument();
    expect(screen.queryByText('Alpha 01')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Sin señal$/i }));

    // Cambiar a vista Lista (tabla) con ordenamiento por columna
    await user.click(screen.getByRole('button', { name: 'Vista en lista' }));
    const table = screen.getByRole('table');
    expect(within(table).getByText('Alpha 01')).toBeInTheDocument();
    expect(within(table).getByText('EGA-101', { exact: false })).toBeInTheDocument();

    const sortBtn = within(table).getByRole('button', { name: /Unidad \/ Placa/i });
    await user.click(sortBtn);
    await user.click(sortBtn);
    const sortedRows = within(table).getAllByRole('row');
    expect(within(sortedRows[1]).getByText('Bomba 03')).toBeInTheDocument();
  });
});
