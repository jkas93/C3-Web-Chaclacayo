import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OperadorFormPage } from '../OperadorFormPage';

const mocks = vi.hoisted(() => ({
  callableMock: vi.fn(),
  showToastMock: vi.fn(),
  getDocMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn((...args: unknown[]) => ({ args })),
  getDoc: (...args: unknown[]) => mocks.getDocMock(...args),
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: (_fn: unknown, name: string) => (payload: unknown) =>
    mocks.callableMock(name, payload),
}));
vi.mock('../../components/ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));

describe('OperadorFormPage', () => {
  beforeEach(() => {
    mocks.callableMock.mockReset();
    mocks.showToastMock.mockReset();
    mocks.getDocMock.mockReset();
  });

  it('valida contraseñas coincidentes y crea operador mediante crearOperadorC3', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true, uid: 'op-new' } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/operadores/nuevo']}>
        <Routes>
          <Route path="/operadores/nuevo" element={<OperadorFormPage />} />
          <Route path="/operadores" element={<div>Listado Operadores</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Nuevo Operador C3' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Salud/i }));
    await user.type(screen.getByLabelText(/Nombre completo/i), 'Carlos Mendoza');
    await user.type(screen.getByLabelText(/Correo electrónico/i), 'CMENDOZA@CHACLACAYO.GOB.PE');
    await user.type(screen.getByLabelText(/^Contraseña/i), 'ClaveSegura2026');
    await user.type(screen.getByLabelText(/Confirmar contraseña/i), 'OtraClave2026');

    expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Crear Operador' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.');

    const confirmInput = screen.getByLabelText(/Confirmar contraseña/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'ClaveSegura2026');
    await user.click(screen.getByRole('button', { name: 'Crear Operador' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('crearOperadorC3', {
        nombre: 'Carlos Mendoza',
        email: 'cmendoza@chaclacayo.gob.pe',
        password: 'ClaveSegura2026',
        rol: 'SALUD',
      });
    });
    expect(mocks.showToastMock).toHaveBeenCalledWith(
      'Operador C3 creado correctamente.',
      'success'
    );
    expect(await screen.findByText('Listado Operadores')).toBeInTheDocument();
  });

  it('precarga operador existente para edición y bloquea cuentas ADMIN', async () => {
    mocks.getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: 'op-pol',
      data: () => ({
        uid: 'op-pol',
        nombre: 'Carlos Policía',
        email: 'policia@chaclacayo.gob.pe',
        rol: 'POLICIA',
        activo: true,
      }),
    });
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/operadores/op-pol/editar']}>
        <Routes>
          <Route path="/operadores/:uid/editar" element={<OperadorFormPage />} />
          <Route path="/operadores" element={<div>Listado Operadores</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: 'Editar Operador C3' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Correo electrónico/i)).toBeDisabled();
    expect(screen.queryByLabelText(/^Contraseña/i)).not.toBeInTheDocument();

    const nombreInput = screen.getByLabelText(/Nombre completo/i);
    await user.clear(nombreInput);
    await user.type(nombreInput, 'Carlos Actualizado');
    await user.click(screen.getByRole('radio', { name: /Bomberos/i }));
    await user.click(screen.getByRole('button', { name: 'Guardar Cambios' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('editarOperadorC3', {
        uid: 'op-pol',
        nombre: 'Carlos Actualizado',
        rol: 'BOMBEROS',
      });
    });

    // Bloquea edición sobre rol ADMIN
    mocks.getDocMock.mockResolvedValueOnce({
      exists: () => true,
      id: 'op-admin',
      data: () => ({
        uid: 'op-admin',
        nombre: 'Admin Principal',
        email: 'admin@chaclacayo.gob.pe',
        rol: 'ADMIN',
        activo: true,
      }),
    });

    render(
      <MemoryRouter initialEntries={['/operadores/op-admin/editar']}>
        <Routes>
          <Route path="/operadores/:uid/editar" element={<OperadorFormPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/Las cuentas ADMIN no se modifican desde este formulario/i)
    ).toBeInTheDocument();
  });
});
