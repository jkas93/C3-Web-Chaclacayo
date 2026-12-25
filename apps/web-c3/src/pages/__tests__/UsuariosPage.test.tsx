import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsuariosPage } from '../UsuariosPage';
import type { Usuario } from '../../types/Usuario';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  getDocMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn((...args: unknown[]) => ({ args })),
  getDoc: (...args: unknown[]) => mocks.getDocMock(...args),
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isAdmin: true }),
}));
vi.mock('../../components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

const sampleUsuarios: Usuario[] = [
  {
    uid: 'uid-1',
    nombre: 'María López',
    dni: '70000011',
    telefono: '987654321',
    direccion: 'Av. Nicolás Ayllón 120',
    contactoEmergenciaNombre: 'Pedro López',
    contactoEmergenciaTelefono: '911222333',
    tokenFCM: '',
    deviceId: 'dev-abc12345',
    creadoEnMs: 1_700_000_200_000,
    activo: true,
  },
  {
    uid: 'uid-2',
    nombre: 'Juan Quispe',
    dni: '70000022',
    telefono: '912345678',
    direccion: 'Jr. Los Sauces 45',
    tokenFCM: '',
    deviceId: '',
    creadoEnMs: 1_700_000_100_000,
    activo: true,
  },
  {
    uid: 'uid-3',
    nombre: 'Rosa Paredes',
    dni: '70000033',
    telefono: '999111222',
    direccion: 'Calle Lima 80',
    tokenFCM: '',
    deviceId: '',
    creadoEnMs: 1_700_000_000_000,
    activo: false,
  },
];

vi.mock('../../hooks/useUsuarios', () => ({
  useUsuarios: () => ({
    usuarios: sampleUsuarios,
    loading: false,
    error: null,
    truncated: false,
  }),
}));

describe('UsuariosPage', () => {
  beforeEach(() => {
    try {
      localStorage.removeItem('c3_view_vecinos');
    } catch {
      // ignore
    }
  });

  it('enlaza alta y edición a vistas dedicadas, filtra y abre ficha lateral y vista tarjetas', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <UsuariosPage />
      </MemoryRouter>
    );

    // Enlace a vista dedicada de creación (sin popups)
    const createLink = screen.getByRole('link', { name: /Registrar Vecino/i });
    expect(createLink).toHaveAttribute('href', '/usuarios/nuevo');

    const table = screen.getByRole('table');
    expect(within(table).getByText('María López')).toBeInTheDocument();
    expect(within(table).getByText('Juan Quispe')).toBeInTheDocument();

    const editLinks = within(table).getAllByRole('link', { name: /Editar/i });
    expect(editLinks[0]).toHaveAttribute('href', '/usuarios/70000011/editar');

    // Filtro por contacto de emergencia
    await user.click(screen.getByRole('button', { name: /Con contacto emergencia/i }));
    expect(within(table).getByText('María López')).toBeInTheDocument();
    expect(within(table).queryByText('Juan Quispe')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Con contacto emergencia/i }));

    // Ordenamiento por encabezado de columna Vecino
    await user.click(within(table).getByRole('button', { name: /^Vecino/i }));
    const orderedRows = within(table).getAllByRole('row');
    expect(within(orderedRows[1]).getByText('Juan Quispe')).toBeInTheDocument();

    // Cambiar a vista Tarjetas
    await user.click(screen.getByRole('button', { name: 'Vista en tarjetas' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Av. Nicolás Ayllón 120')).toBeInTheDocument();

    // Abrir drawer de ficha completa
    const fichaButtons = screen.getAllByRole('button', { name: /Ficha/i });
    await user.click(fichaButtons[0]);
    expect(await screen.findByText('Vinculación y Auditoría')).toBeInTheDocument();
    expect(screen.getByText('dev-abc12345')).toBeInTheDocument();
  });

  it('consulta directamente Firestore cuando se busca un DNI exacto fuera del lote cargado', async () => {
    mocks.getDocMock.mockResolvedValue({
      exists: () => true,
      id: '79999999',
      data: () => ({
        dni: '79999999',
        nombre: 'Elena Torres Directa',
        telefono: '955444333',
        direccion: 'Pasaje El Sol 12',
        tokenFCM: '',
        creadoEnMs: 1_700_000_300_000,
        activo: true,
      }),
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <UsuariosPage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText('Buscar vecino'), '79999999');
    const table = screen.getByRole('table');
    expect(await within(table).findByText('Elena Torres Directa')).toBeInTheDocument();
    expect(
      screen.getByText(/localizado mediante consulta directa en Firestore/i)
    ).toBeInTheDocument();
  });
});
