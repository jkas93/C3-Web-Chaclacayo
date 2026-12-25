import { render, screen } from '@testing-library/react';
import { useContext } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { C3RealtimeProvider } from '../C3RealtimeProvider';
import { C3RealtimeContext } from '../realtimeSubscriptions';
import type { RolOperador } from '../../../types/enums';

const mocks = vi.hoisted(() => ({
  authState: { rol: null as RolOperador | null, claimsReady: false },
  unsubEm: vi.fn(),
  unsubPat: vi.fn(),
  unsubAlertas: vi.fn(),
  unsubDespachos: vi.fn(),
  refMock: vi.fn((_db: unknown, path: string) => ({ path })),
  subscribeEmMock: vi.fn(),
  subscribePatMock: vi.fn(),
}));

vi.mock('../../../services/firebase', () => ({ db: {}, database: {} }));
vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mocks.authState,
}));
vi.mock('../realtimeSubscriptions', async importOriginal => {
  const actual = await importOriginal<typeof import('../realtimeSubscriptions')>();
  return {
    ...actual,
    subscribeEmergenciasRealtime: (
      rol: RolOperador,
      onData: (items: unknown[]) => void,
      onError: (msg: string | null) => void
    ) => {
      mocks.subscribeEmMock(rol);
      onData([{ id: 'em-1', tipo: rol === 'ADMIN' ? 'POLICIA' : rol }]);
      onError(null);
      return mocks.unsubEm;
    },
    subscribePatrullerosRealtime: (
      rol: RolOperador,
      onData: (items: unknown[]) => void,
      onError: (msg: string | null) => void
    ) => {
      mocks.subscribePatMock(rol);
      onData([{ uid: 'pat-1' }]);
      onError(null);
      return mocks.unsubPat;
    },
  };
});
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => 'alertas_operativas'),
  query: vi.fn((_col: unknown, ...constraints: unknown[]) => ({ constraints })),
  where: vi.fn((f: string, _op: string, v: unknown) => `${f}=${String(v)}`),
  onSnapshot: vi.fn((_q: unknown, cb: (snap: unknown) => void) => {
    cb({
      docs: [
        {
          id: 'al-media',
          data: () => ({ severidad: 'MEDIA', detectadaEnMs: 100 }),
        },
        {
          id: 'al-critica',
          data: () => ({ severidad: 'CRITICA', detectadaEnMs: 200 }),
        },
      ],
    });
    return mocks.unsubAlertas;
  }),
}));
vi.mock('firebase/database', () => ({
  ref: mocks.refMock,
  onValue: vi.fn((_refObj: unknown, cb: (snap: unknown) => void) => {
    cb({ val: () => ({ 'em-1': { etaMinutos: 3 } }) });
    return mocks.unsubDespachos;
  }),
}));

const StoreReader = () => {
  const store = useContext(C3RealtimeContext);
  return (
    <div>
      <span data-testid="em-count">{store?.emergencias.length ?? -1}</span>
      <span data-testid="pat-count">{store?.patrulleros.length ?? -1}</span>
      <span data-testid="first-alert">{store?.alertas[0]?.id ?? 'none'}</span>
      <span data-testid="despacho-eta">{store?.despachos['em-1']?.etaMinutos ?? 'none'}</span>
    </div>
  );
};

describe('C3RealtimeProvider', () => {
  beforeEach(() => {
    mocks.authState = { rol: null, claimsReady: false };
    mocks.unsubEm.mockClear();
    mocks.unsubPat.mockClear();
    mocks.unsubAlertas.mockClear();
    mocks.unsubDespachos.mockClear();
    mocks.refMock.mockClear();
    mocks.subscribeEmMock.mockClear();
    mocks.subscribePatMock.mockClear();
  });

  it('espera claimsReady antes de abrir suscripciones en tiempo real', () => {
    mocks.authState = { rol: 'ADMIN', claimsReady: false };
    render(
      <C3RealtimeProvider>
        <StoreReader />
      </C3RealtimeProvider>
    );

    expect(mocks.subscribeEmMock).not.toHaveBeenCalled();
    expect(mocks.subscribePatMock).not.toHaveBeenCalled();
    expect(mocks.refMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('em-count')).toHaveTextContent('0');
  });

  it('restringe tracking/despachos a ADMIN y limpia suscripciones al desmontar', () => {
    mocks.authState = { rol: 'POLICIA', claimsReady: true };
    const { rerender, unmount } = render(
      <C3RealtimeProvider>
        <StoreReader />
      </C3RealtimeProvider>
    );

    expect(mocks.refMock).not.toHaveBeenCalled();
    expect(screen.getByTestId('first-alert')).toHaveTextContent('al-critica');
    expect(screen.getByTestId('despacho-eta')).toHaveTextContent('none');

    mocks.authState = { rol: 'ADMIN', claimsReady: true };
    rerender(
      <C3RealtimeProvider>
        <StoreReader />
      </C3RealtimeProvider>
    );

    expect(mocks.refMock).toHaveBeenCalledWith({}, 'tracking/despachos');
    expect(screen.getByTestId('despacho-eta')).toHaveTextContent('3');

    unmount();
    expect(mocks.unsubEm).toHaveBeenCalled();
    expect(mocks.unsubPat).toHaveBeenCalled();
    expect(mocks.unsubAlertas).toHaveBeenCalled();
    expect(mocks.unsubDespachos).toHaveBeenCalled();
  });
});
