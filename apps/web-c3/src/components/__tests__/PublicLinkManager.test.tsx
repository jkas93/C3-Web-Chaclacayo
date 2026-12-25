import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicLinkManager } from '../PublicLinkManager';

const mocks = vi.hoisted(() => ({
  onSnapshotCallback: null as ((snap: unknown) => void) | null,
  callableMock: vi.fn(),
  showToastMock: vi.fn(),
  clipboardWriteTextMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ db: {}, functions: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  onSnapshot: vi.fn((_q: unknown, cb: (snap: unknown) => void) => {
    mocks.onSnapshotCallback = cb;
    cb({ docs: [] });
    return vi.fn();
  }),
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => mocks.callableMock,
}));
vi.mock('../ToastProvider', () => ({
  useToast: () => ({ showToast: mocks.showToastMock }),
}));

describe('PublicLinkManager', () => {
  beforeEach(() => {
    mocks.callableMock.mockReset();
    mocks.showToastMock.mockReset();
    mocks.clipboardWriteTextMock.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: mocks.clipboardWriteTextMock },
      configurable: true,
    });
  });

  it('no se renderiza para roles distintos a ADMIN', () => {
    const { container } = render(<PublicLinkManager rol="POLICIA" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('genera enlace público y revoca enlaces vigentes desde diálogo de confirmación', async () => {
    mocks.callableMock
      .mockResolvedValueOnce({ data: { token: 'tok-abc' } })
      .mockResolvedValueOnce({ data: { success: true } });

    render(<PublicLinkManager rol="ADMIN" />);
    expect(screen.getByText('Sin enlace activo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Generar Enlace' }));
    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith({ accion: 'CREAR' });
    });
    expect(mocks.clipboardWriteTextMock).toHaveBeenCalledWith(
      `${window.location.origin}/publico/tok-abc`
    );

    mocks.onSnapshotCallback?.({
      docs: [
        {
          id: 'tok-vigente',
          data: () => ({ expiresAtMs: Date.now() + 600_000 }),
        },
      ],
    });

    expect(await screen.findByText(/Activo hasta/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Copiar URL/i }));
    expect(mocks.clipboardWriteTextMock).toHaveBeenCalledWith(
      `${window.location.origin}/publico/tok-vigente`
    );

    fireEvent.click(screen.getByRole('button', { name: /Caducar Enlace/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Sí, caducar enlace/i }));
    await waitFor(() => {
      expect(mocks.callableMock).toHaveBeenCalledWith({
        accion: 'REVOCAR',
        token: 'tok-vigente',
      });
    });
  });
});
