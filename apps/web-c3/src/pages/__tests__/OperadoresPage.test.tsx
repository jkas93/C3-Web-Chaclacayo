import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OperadoresPage } from '../OperadoresPage';
import type { OperadorC3 } from '../../types/Usuario';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mocks = vi.hoisted(() => ({
  callableMock: vi.fn(),
  showToastMock: vi.fn(),
  operadoresData: [] as OperadorC3[],
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ isAdmin: true, user: { uid: 'op-admin' } }),
}));
vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/functions', () => ({
  httpsCallable: (_fn: unknown, name: string) => (payload: unknown) =>
    mocks.callableMock(name, payload),
}));
vi.mock('../../components/ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));

const sampleOperadores: OperadorC3[] = [
  {
    uid: 'op-admin',
    nombre: 'María Admin',
    email: 'admin@chaclacayo.gob.pe',
    rol: 'ADMIN',
    activo: true,
  },
  {
    uid: 'op-pol',
    nombre: 'Carlos Policía',
    email: 'policia@chaclacayo.gob.pe',
    rol: 'POLICIA',
    activo: true,
  },
  {
    uid: 'op-sal',
    nombre: 'Lucía Salud',
    email: 'salud@chaclacayo.gob.pe',
    rol: 'SALUD',
    activo: false,
  },
];

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  onSnapshot: vi.fn((_col: unknown, onNext: (snap: unknown) => void) => {
    onNext({
      docs: (mocks.operadoresData.length > 0 ? mocks.operadoresData : sampleOperadores).map(
        op => ({
          id: op.uid,
          data: () => op,
        })
      ),
    });
    return vi.fn();
  }),
}));

describe('OperadoresPage', () => {
  beforeEach(() => {
    mocks.callableMock.mockReset();
    mocks.showToastMock.mockReset();
    mocks.operadoresData = sampleOperadores;
    try {
      localStorage.removeItem('c3_view_operadores');
    } catch {
      // ignore
    }
  });

  it('enlaza a vista dedicada de creación, filtra y alterna vista lista/tarjetas', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OperadoresPage />
      </MemoryRouter>
    );

    const createLink = screen.getByRole('link', { name: 'Agregar nuevo operador C3' });
    expect(createLink).toHaveAttribute('href', '/operadores/nuevo');

    const table = screen.getByRole('table');
    expect(within(table).getByText('María Admin')).toBeInTheDocument();
    expect(within(table).getByText('Carlos Policía')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Inactivos/i }));
    expect(within(table).getByText('Lucía Salud')).toBeInTheDocument();
    expect(within(table).queryByText('Carlos Policía')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Todos/i }));
    await user.type(screen.getByLabelText('Buscar operador'), 'Carlos');
    expect(within(table).getByText('Carlos Policía')).toBeInTheDocument();
    expect(within(table).queryByText('María Admin')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Limpiar/i }));
    await user.click(screen.getByRole('button', { name: 'Vista en tarjetas' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('admin@chaclacayo.gob.pe')).toBeInTheDocument();
  });

  it('permite editar, desactivar con motivo y reactivar operadores no-ADMIN protegidos', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <OperadoresPage />
      </MemoryRouter>
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Protegida')).toBeInTheDocument();

    const editLink = within(table).getAllByRole('link', { name: /Editar/i })[0];
    expect(editLink).toHaveAttribute('href', '/operadores/op-pol/editar');

    // Desactivar operador activo
    await user.click(within(table).getByRole('button', { name: 'Desactivar' }));
    await user.type(
      await screen.findByLabelText(/Motivo de desactivación/i),
      'Rotación mensual de turnos'
    );
    await user.click(screen.getByRole('button', { name: 'Confirmar desactivación' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('cambiarEstadoOperadorC3', {
        uid: 'op-pol',
        activo: false,
        motivo: 'Rotación mensual de turnos',
      });
    });

    // Reactivar operador inactivo
    await user.click(within(table).getByRole('button', { name: 'Reactivar' }));
    await user.click(await screen.findByRole('button', { name: 'Confirmar reactivación' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('cambiarEstadoOperadorC3', {
        uid: 'op-sal',
        activo: true,
      });
    });
  });

  it('ordena columnas en todo el conjunto y pagina en lista y tarjetas', async () => {
    mocks.operadoresData = Array.from({ length: 22 }, (_, i) => ({
      uid: `op-${String(i + 1).padStart(2, '0')}`,
      nombre: `Operador ${String(22 - i).padStart(2, '0')}`,
      email: `op${i + 1}@chaclacayo.gob.pe`,
      rol: 'POLICIA',
      activo: true,
    }));

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OperadoresPage />
      </MemoryRouter>
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('Operador 22')).toBeInTheDocument();
    expect(within(table).queryByText('Operador 01')).not.toBeInTheDocument();

    // Al ordenar por Nombre ascendente, Operador 01 (que estaba en página 2) sube a página 1
    await user.click(within(table).getByRole('button', { name: 'Nombre' }));
    expect(within(table).getByText('Operador 01')).toBeInTheDocument();
    expect(within(table).queryByText('Operador 22')).not.toBeInTheDocument();

    // Avanzar a página 2 de la tabla
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(within(table).getByText('Operador 21')).toBeInTheDocument();
    expect(within(table).getByText('Operador 22')).toBeInTheDocument();

    // Cambiar a vista tarjetas y verificar paginación de 12 tarjetas
    await user.click(screen.getByRole('button', { name: 'Vista en tarjetas' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(12);
    expect(
      screen.getByText(
        (_content, element) =>
          element?.tagName === 'SPAN' &&
          /Página 1 de 2 \(22 operadores\)/.test(element.textContent ?? '')
      )
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(10);
  });
});
