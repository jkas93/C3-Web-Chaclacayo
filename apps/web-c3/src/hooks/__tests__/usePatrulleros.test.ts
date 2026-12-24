import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePatrulleros } from '../usePatrulleros';

const { databaseUnsubscribe, firestoreUnsubscribe } = vi.hoisted(() => ({
  databaseUnsubscribe: vi.fn(),
  firestoreUnsubscribe: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ db: {}, database: {} }));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  onSnapshot: vi.fn((_query, callback) => {
    callback({
      docs: [
        {
          id: 'pat-1',
          data: () => ({
            nombre: 'Patrulla Norte',
            tipoServicio: 'POLICIA',
            estado: 'EN_SERVICIO',
            latitud: -11.98,
            longitud: -76.78,
            tokenFCM: '',
            turno: 'DIA',
            ultimaActualizacion: 1000,
          }),
        },
      ],
    });
    return firestoreUnsubscribe;
  }),
  query: vi.fn(),
  where: vi.fn(),
}));

vi.mock('firebase/database', () => ({
  onValue: vi.fn((_ref, callback) => {
    callback({
      val: () => ({
        'pat-1': {
          latitud: -11.9765,
          longitud: -76.7725,
          ultimaActualizacion: 5000,
        },
      }),
    });
    return databaseUnsubscribe;
  }),
  ref: vi.fn(),
}));

describe('usePatrulleros', () => {
  it('fusiona coordenadas en vivo desde RTDB y conserva el timestamp mayor', async () => {
    const { result, rerender, unmount } = renderHook(
      ({ rol }) => usePatrulleros(rol),
      { initialProps: { rol: 'ADMIN' as 'ADMIN' | null } }
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.patrulleros).toEqual([
      expect.objectContaining({
        uid: 'pat-1',
        latitud: -11.9765,
        longitud: -76.7725,
        ultimaActualizacion: 5000,
      }),
    ]);

    rerender({ rol: null });
    expect(result.current.patrulleros).toEqual([]);
    expect(result.current.loading).toBe(false);

    unmount();
    expect(firestoreUnsubscribe).toHaveBeenCalled();
    expect(databaseUnsubscribe).toHaveBeenCalled();
  });
});
