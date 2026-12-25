import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VecinoFormPage } from '../VecinoFormPage';

const mocks = vi.hoisted(() => ({
  callableMock: vi.fn(),
  showToastMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/functions', () => ({
  httpsCallable: (_fn: unknown, name: string) => (payload: unknown) =>
    mocks.callableMock(name, payload),
}));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  getDoc: vi.fn(),
}));
vi.mock('../../components/ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));
vi.mock('../../hooks/useUsuarios', () => ({
  useUsuarios: () => ({
    loading: false,
    usuarios: [
      {
        uid: 'uid-1',
        dni: '70000027',
        nombre: 'Vecino Prueba',
        telefono: '987654321',
        direccion: 'Av. Central 100',
        correo: 'vecino@test.pe',
        fechaNacimiento: '',
        contactoEmergenciaNombre: 'Ana Prueba',
        contactoEmergenciaTelefono: '911222333',
        tokenFCM: '',
        creadoEnMs: Date.now(),
      },
    ],
  }),
}));

describe('VecinoFormPage', () => {
  beforeEach(() => {
    mocks.callableMock.mockReset();
    mocks.showToastMock.mockReset();
  });

  it('valida y registra un nuevo vecino desde la vista completa', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/usuarios/nuevo']}>
        <Routes>
          <Route path="/usuarios/nuevo" element={<VecinoFormPage />} />
          <Route path="/usuarios" element={<div>Padrón Vecinos</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Registrar Nuevo Vecino' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^DNI/i), '71234567');
    await user.type(screen.getByLabelText(/Nombre Completo/i), 'Lucía Campos');
    await user.type(screen.getByLabelText(/Teléfono Celular/i), '987654321');
    await user.type(screen.getByLabelText(/Dirección Domiciliaria/i), 'Av. Los Girasoles 50');
    await user.type(screen.getByLabelText(/Clave temporal de acceso/i), 'ClaveSegura2026');
    await user.type(screen.getByLabelText(/PIN Normal/i), '1234');
    await user.type(screen.getByLabelText(/PIN Coacción/i), '1234');

    await user.click(screen.getByRole('button', { name: 'Registrar Vecino' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El PIN de coacción debe ser distinto al normal.'
    );

    const coacInput = screen.getByLabelText(/PIN Coacción/i);
    await user.clear(coacInput);
    await user.type(coacInput, '5678');
    await user.click(screen.getByRole('button', { name: 'Registrar Vecino' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('crearVecino', {
        nombre: 'Lucía Campos',
        dni: '71234567',
        telefono: '987654321',
        direccion: 'Av. Los Girasoles 50',
        correo: '',
        fechaNacimiento: '',
        contactoEmergenciaNombre: '',
        contactoEmergenciaTelefono: '',
        claveTemporal: 'ClaveSegura2026',
        pinNormal: '1234',
        pinCoaccion: '5678',
      });
    });
    expect(await screen.findByText('Padrón Vecinos')).toBeInTheDocument();
  });

  it('bloquea el DNI en modo edición y actualiza datos con editarVecino', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/usuarios/70000027/editar']}>
        <Routes>
          <Route path="/usuarios/:dni/editar" element={<VecinoFormPage />} />
          <Route path="/usuarios" element={<div>Padrón Vecinos</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: 'Editar Vecino · DNI 70000027' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^DNI/i)).toBeDisabled();
    expect(screen.queryByLabelText(/PIN Normal/i)).not.toBeInTheDocument();

    const dirInput = screen.getByLabelText(/Dirección Domiciliaria/i);
    await user.clear(dirInput);
    await user.type(dirInput, 'Av. Central 250');
    await user.click(screen.getByRole('button', { name: 'Guardar Cambios' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('editarVecino', {
        dni: '70000027',
        nombre: 'Vecino Prueba',
        telefono: '987654321',
        direccion: 'Av. Central 250',
        correo: 'vecino@test.pe',
        fechaNacimiento: '',
        contactoEmergenciaNombre: 'Ana Prueba',
        contactoEmergenciaTelefono: '911222333',
      });
    });
    expect(await screen.findByText('Padrón Vecinos')).toBeInTheDocument();
  });
});
