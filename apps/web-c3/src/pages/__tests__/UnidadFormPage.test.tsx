import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnidadFormPage } from '../UnidadFormPage';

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
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
}));
vi.mock('../../components/ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));
vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({
    loading: false,
    patrulleros: [
      {
        uid: 'u-1',
        nombre: 'Cmdt. Ruiz',
        unidad: 'Alpha 01',
        placa: 'EGA-101',
        cip: '9988',
        tipoServicio: 'POLICIA',
        estado: 'DISPONIBLE',
        turno: 'DIA',
        latitud: -11.97,
        longitud: -76.77,
        tokenFCM: '',
        ultimaActualizacion: Date.now(),
      },
    ],
  }),
}));

describe('UnidadFormPage', () => {
  beforeEach(() => {
    mocks.callableMock.mockReset();
    mocks.showToastMock.mockReset();
  });

  it('crea una nueva unidad móvil desde la vista dedicada y vuelve al listado', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/patrulleros/nueva']}>
        <Routes>
          <Route path="/patrulleros/nueva" element={<UnidadFormPage />} />
          <Route path="/patrulleros" element={<div>Listado Unidades</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Nueva Unidad Móvil' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Policía/i }));
    await user.type(screen.getByLabelText(/Unidad \(Vehículo\)/i), 'Alpha 09');
    await user.type(screen.getByLabelText(/Placa/i), 'ega-909');
    await user.type(screen.getByLabelText(/Nombre del Personal/i), 'Carlos Díaz');
    await user.type(screen.getByLabelText(/Correo electrónico/i), 'ALPHA09@CHACLACAYO.GOB.PE');
    await user.type(screen.getByLabelText(/^Contraseña/i), 'Segura1234');
    await user.click(screen.getByRole('button', { name: 'Crear Unidad' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('crearPatrullero', {
        nombre: 'Carlos Díaz',
        unidad: 'Alpha 09',
        placa: 'EGA-909',
        cip: '',
        turno: 'DIA',
        tipoServicio: 'POLICIA',
        email: 'alpha09@chaclacayo.gob.pe',
        password: 'Segura1234',
      });
    });
    expect(await screen.findByText('Listado Unidades')).toBeInTheDocument();
  });

  it('precarga datos en modo edición y oculta credenciales de creación', async () => {
    mocks.callableMock.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/patrulleros/u-1/editar']}>
        <Routes>
          <Route path="/patrulleros/:uid/editar" element={<UnidadFormPage />} />
          <Route path="/patrulleros" element={<div>Listado Unidades</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Editar Unidad Móvil' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Contraseña/i)).not.toBeInTheDocument();

    const unidadInput = screen.getByLabelText(/Unidad \(Vehículo\)/i);
    expect(unidadInput).toHaveValue('Alpha 01');
    await user.clear(unidadInput);
    await user.type(unidadInput, 'Alpha 01 Renovada');
    await user.click(screen.getByRole('button', { name: 'Guardar Cambios' }));

    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith('editarPatrullero', {
        uid: 'u-1',
        nombre: 'Cmdt. Ruiz',
        unidad: 'Alpha 01 Renovada',
        placa: 'EGA-101',
        cip: '9988',
        turno: 'DIA',
        tipoServicio: 'POLICIA',
      });
    });
    expect(await screen.findByText('Listado Unidades')).toBeInTheDocument();
  });
});
