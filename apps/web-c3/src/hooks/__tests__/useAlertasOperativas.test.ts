import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAlertasOperativas } from '../useAlertasOperativas';

const mocks = vi.hoisted(() => ({
  unsub: vi.fn(),
  shouldError: false,
  whereMock: vi.fn((f: string, op: string, val: unknown) => `${f}${op}${String(val)}`),
}));

vi.mock('../../services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'alertas_operativas'),
  where: mocks.whereMock,
  query: vi.fn((_col: unknown, ...constraints: unknown[]) => ({ constraints })),
  onSnapshot: vi.fn(
    (_q: unknown, onNext: (snap: unknown) => void, onErr: (err: unknown) => void) => {
      if (mocks.shouldError) {
        onErr(new Error('permission-denied'));
      } else {
        onNext({
          docs: [
            {
              id: 'a-alta-2',
              data: () => ({ severidad: 'ALTA', detectadaEnMs: 200 }),
            },
            {
              id: 'a-critica-1',
              data: () => ({ severidad: 'CRITICA', detectadaEnMs: 300 }),
            },
            {
              id: 'a-alta-1',
              data: () => ({ severidad: 'ALTA', detectadaEnMs: 100 }),
            },
          ],
        });
      }
      return mocks.unsub;
    }
  ),
}));

describe('useAlertasOperativas', () => {
  beforeEach(() => {
    mocks.shouldError = false;
    mocks.unsub.mockClear();
    mocks.whereMock.mockClear();
  });

  it('filtra por servicio y ordena por severidad CRITICA -> ALTA -> MEDIA y antigüedad', async () => {
    const { result, unmount } = renderHook(() => useAlertasOperativas('BOMBEROS'));

    await waitFor(() => expect(result.current.alertas).toHaveLength(3));
    expect(mocks.whereMock).toHaveBeenCalledWith('tipo', '==', 'BOMBEROS');
    expect(result.current.alertas.map(a => a.id)).toEqual([
      'a-critica-1',
      'a-alta-1',
      'a-alta-2',
    ]);
    expect(result.current.error).toBeNull();

    unmount();
    expect(mocks.unsub).toHaveBeenCalledOnce();
  });

  it('reporta error controlado si falla la suscripción y devuelve vacío sin rol', async () => {
    const { result: emptyResult } = renderHook(() => useAlertasOperativas(null));
    expect(emptyResult.current.alertas).toEqual([]);

    mocks.shouldError = true;
    const { result } = renderHook(() => useAlertasOperativas('ADMIN'));
    await waitFor(() => {
      expect(result.current.error).toBe('No se pudieron sincronizar las alertas SLA.');
    });
    expect(result.current.alertas).toEqual([]);
  });
});
