import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HistorialPage } from '../HistorialPage';

globalThis.ResizeObserver ??= class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { getDocsMock } = vi.hoisted(() => ({ getDocsMock: vi.fn() }));

vi.mock('../../services/firebase', () => ({ db: {} }));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ rol: 'ADMIN' }),
}));
vi.mock('../../hooks/usePatrulleros', () => ({
  usePatrulleros: () => ({
    loading: false,
    patrulleros: [
      { nombre: 'Agente Sintético E2E', uid: 'unidad-e2e' },
    ],
  }),
}));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args) => ({ args, kind: 'collection' })),
  getDocs: getDocsMock,
  limit: vi.fn((...args) => ({ args, kind: 'limit' })),
  orderBy: vi.fn((...args) => ({ args, kind: 'orderBy' })),
  query: vi.fn((...args) => ({ args, kind: 'query' })),
  where: vi.fn((...args) => ({ args, kind: 'where' })),
}));

describe('HistorialPage', () => {
  beforeEach(() => {
    try {
      localStorage.removeItem('c3_view_historial');
    } catch {
      // ignore
    }
    const now = Date.now();
    getDocsMock.mockResolvedValue({
      docs: [
        {
          data: () => ({
            estado: 'RESUELTA',
            horaAsignacionMs: now + 30_000,
            horaCierreMs: now + 120_000,
            motivoCierre: 'Resuelto sin novedad',
            patrullaAsignadaId: 'unidad-e2e',
            timestampMs: now,
            tipo: 'POLICIA',
            vecinoDni: '70000027',
            vecinoId: 'vecino-e2e',
            vecinoNombre: 'Vecino Sintético E2E',
          }),
          id: '7e5d3943-b0d9-4627-8757-72d6c9fb8995',
        },
      ],
    });
  });

  it('presenta una emergencia resuelta con participantes y métricas', async () => {
    render(<HistorialPage />);

    const table = await screen.findByRole('table');
    expect(within(table).getByText('RESUELTA')).toBeInTheDocument();
    expect(
      within(table).getByText('Vecino Sintético E2E (70000027)'),
    ).toBeInTheDocument();
    expect(
      within(table).getByText('Agente Sintético E2E'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Total Emergencias').nextElementSibling,
    ).toHaveTextContent('1');
    expect(
      screen.getByText('SLA Promedio (Despacho)').nextElementSibling,
    ).toHaveTextContent('30s');
  });

  it('mantiene gráficos colapsados por defecto, permite alternar tarjetas y abrir ficha SLA', async () => {
    const user = userEvent.setup();
    render(<HistorialPage />);

    await screen.findByRole('table');
    expect(screen.queryByRole('region', { name: 'Tendencia de emergencias' })).not.toBeInTheDocument();

    // Expandir gráficos (lazy import de recharts bajo carga paralela)
    await user.click(screen.getByRole('button', { name: /Ver gráficos/i }));
    expect(
      await screen.findByRole('region', { name: 'Tendencia de emergencias' }, { timeout: 5000 })
    ).toBeInTheDocument();

    // Cambiar a vista en tarjetas
    await user.click(screen.getByRole('button', { name: 'Vista en tarjetas' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByText('Vecino Sintético E2E (70000027)')).toBeInTheDocument();

    // Abrir ficha SLA
    await user.click(screen.getByRole('button', { name: /Ver ficha/i }));
    expect(await screen.findByText('Tiempos y Métricas SLA')).toBeInTheDocument();
    expect(screen.getByText('Resuelto sin novedad')).toBeInTheDocument();
  });

  it('valida rango de fechas inválido y neutraliza fórmulas al exportar CSV', async () => {
    const user = userEvent.setup();
    const now = Date.now();
    getDocsMock.mockResolvedValue({
      docs: [
        {
          id: 'em-csv-1',
          data: () => ({
            estado: 'RESUELTA',
            tipo: 'POLICIA',
            timestampMs: now,
            vecinoNombre: '=HYPERLINK("http://evil")',
            motivoCierre: '+SUM(A1)',
          }),
        },
      ],
    });

    const createObjectUrlSpy = vi.fn(() => 'blob:mock-csv');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlSpy,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlSpy,
      configurable: true,
    });

    render(<HistorialPage />);
    await screen.findByRole('table');

    const exportBtn = screen.getByRole('button', { name: /Exportar CSV/i });
    await user.click(exportBtn);
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    const blobArg = createObjectUrlSpy.mock.calls[0]?.[0] as Blob;
    const csvText = await blobArg.text();
    expect(csvText).toContain('"\'=HYPERLINK(""http://evil"")"');
    expect(csvText).toContain('"\'+SUM(A1)"');

    const desde = screen.getByLabelText('Desde') as HTMLInputElement;
    const hasta = screen.getByLabelText('Hasta') as HTMLInputElement;
    await user.clear(desde);
    await user.type(desde, '2026-12-20');
    await user.clear(hasta);
    await user.type(hasta, '2026-12-10');
    await user.click(screen.getByRole('button', { name: /Buscar/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La fecha inicial no puede ser posterior a la fecha final.'
    );
  });
});
