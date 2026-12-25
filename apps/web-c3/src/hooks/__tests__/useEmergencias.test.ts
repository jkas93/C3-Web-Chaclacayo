import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useEmergencias } from '../useEmergencias';

const { databaseUnsubscribe, firestoreUnsubscribe, refMock } = vi.hoisted(() => ({
  databaseUnsubscribe: vi.fn(),
  firestoreUnsubscribe: vi.fn(),
  refMock: vi.fn((_db: unknown, path: string) => ({ path })),
}));

vi.mock('../../services/firebase', () => ({ db: {}, database: {} }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'emergencias'),
  limit: vi.fn(() => 'limit'),
  orderBy: vi.fn(() => 'orderBy'),
  where: vi.fn((field: string, op: string) => `${field}:${op}`),
  query: vi.fn((_col: unknown, ...constraints: unknown[]) => ({ constraints })),
  onSnapshot: vi.fn((q: { constraints?: unknown[] }, callback: (snap: unknown) => void) => {
    const isActiveQuery = q?.constraints?.includes('estado:in');
    if (isActiveQuery) {
      callback({
        docs: [
          {
            id: 'emergencia-e2e',
            data: () => ({
              estado: 'DESPACHADA',
              timestampMs: 20,
              tipo: 'POLICIA',
            }),
          },
        ],
      });
    } else {
      callback({
        docs: [
          {
            id: 'emergencia-e2e',
            data: () => ({
              estado: 'PENDIENTE',
              timestampMs: 10,
              tipo: 'POLICIA',
            }),
          },
          {
            id: 'emergencia-cerrada',
            data: () => ({
              estado: 'RESUELTA',
              timestampMs: 5,
              tipo: 'POLICIA',
            }),
          },
        ],
      });
    }
    return firestoreUnsubscribe;
  }),
}));

vi.mock('firebase/database', () => ({
  ref: refMock,
  onValue: vi.fn((refObj: { path: string }, callback: (snap: unknown) => void) => {
    if (refObj.path === 'tracking/emergencias') {
      callback({
        val: () => ({
          'emergencia-e2e': {
            latitud: -11.9765,
            longitud: -76.7725,
          },
        }),
      });
    } else if (refObj.path === 'tracking/emergencias/emergencia-e2e') {
      callback({
        val: () => ({
          latitud: -11.979,
          longitud: -76.775,
        }),
      });
    }
    return databaseUnsubscribe;
  }),
}));

describe('useEmergencias', () => {
  beforeEach(() => {
    databaseUnsubscribe.mockClear();
    firestoreUnsubscribe.mockClear();
    refMock.mockClear();
  });

  it('fusiona consulta activa y reciente para ADMIN con tracking RTDB raíz sin duplicados', async () => {
    const { result, unmount } = renderHook(() => useEmergencias('ADMIN'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(refMock).toHaveBeenCalledWith({}, 'tracking/emergencias');
    expect(result.current.emergencias).toHaveLength(2);
    expect(result.current.emergencias[0]).toEqual(
      expect.objectContaining({
        estado: 'DESPACHADA',
        id: 'emergencia-e2e',
        latitudActual: -11.9765,
        longitudActual: -76.7725,
      })
    );

    unmount();
    expect(firestoreUnsubscribe).toHaveBeenCalledTimes(2);
    expect(databaseUnsubscribe).toHaveBeenCalledOnce();
  });

  it('suscribe roles sectoriales solo a nodos RTDB por emergencia sin leer la raíz', async () => {
    const { result, unmount } = renderHook(() => useEmergencias('POLICIA'));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(refMock).not.toHaveBeenCalledWith({}, 'tracking/emergencias');
    expect(refMock).toHaveBeenCalledWith({}, 'tracking/emergencias/emergencia-e2e');
    expect(result.current.emergencias[0]).toEqual(
      expect.objectContaining({
        id: 'emergencia-e2e',
        latitudActual: -11.979,
        longitudActual: -76.775,
      })
    );

    unmount();
    expect(firestoreUnsubscribe).toHaveBeenCalledTimes(2);
    expect(databaseUnsubscribe).toHaveBeenCalledOnce();
  });
});
