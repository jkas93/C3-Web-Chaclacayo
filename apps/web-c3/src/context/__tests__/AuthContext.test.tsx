import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../AuthContext';

const mocks = vi.hoisted(() => ({
  onAuthCallback: null as ((user: unknown) => void | Promise<void>) | null,
  signInWithEmailAndPasswordMock: vi.fn(),
  signOutMock: vi.fn(),
  getDocMock: vi.fn(),
  sincronizarMock: vi.fn(),
}));

vi.mock('../../services/firebase', () => ({ auth: {}, db: {}, functions: {} }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, cb: (user: unknown) => void) => {
    mocks.onAuthCallback = cb;
    return vi.fn();
  }),
  signInWithEmailAndPassword: (...args: unknown[]) => mocks.signInWithEmailAndPasswordMock(...args),
  signOut: (...args: unknown[]) => mocks.signOutMock(...args),
}));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn((...args: unknown[]) => ({ args })),
  getDoc: (...args: unknown[]) => mocks.getDocMock(...args),
}));
vi.mock('firebase/functions', () => ({
  httpsCallable: () => mocks.sincronizarMock,
}));

const AuthConsumer = () => {
  const { loading, isOperator, claimsReady, rol, isAdmin, login } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="isOperator">{String(isOperator)}</span>
      <span data-testid="claimsReady">{String(claimsReady)}</span>
      <span data-testid="rol">{rol ?? 'NONE'}</span>
      <span data-testid="isAdmin">{String(isAdmin)}</span>
      <button type="button" onClick={() => void login('op@chaclacayo.gob.pe', 'Secreta123')}>
        DoLogin
      </button>
    </div>
  );
};

describe('AuthContext', () => {
  beforeEach(() => {
    mocks.onAuthCallback = null;
    mocks.signInWithEmailAndPasswordMock.mockReset();
    mocks.signOutMock.mockReset();
    mocks.getDocMock.mockReset();
    mocks.sincronizarMock.mockReset();
  });

  it('sincroniza claims cuando el rol del token difiere del documento operador activo', async () => {
    const getIdTokenMock = vi.fn().mockResolvedValue('fresh-jwt');
    mocks.getDocMock.mockResolvedValue({
      exists: () => true,
      data: () => ({ activo: true, rol: 'ADMIN' }),
    });
    mocks.sincronizarMock.mockResolvedValue({ data: { success: true } });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await act(async () => {
      await mocks.onAuthCallback?.({
        uid: 'op-1',
        getIdTokenResult: vi.fn().mockResolvedValue({ claims: {} }),
        getIdToken: getIdTokenMock,
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(mocks.sincronizarMock).toHaveBeenCalledTimes(1);
    expect(getIdTokenMock).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('isOperator')).toHaveTextContent('true');
    expect(screen.getByTestId('claimsReady')).toHaveTextContent('true');
    expect(screen.getByTestId('rol')).toHaveTextContent('ADMIN');
    expect(screen.getByTestId('isAdmin')).toHaveTextContent('true');
  });

  it('deniega operadores inactivos y no falla login si sincronizarClaimsSesion falla transitoriamente', async () => {
    mocks.getDocMock.mockResolvedValue({
      exists: () => true,
      data: () => ({ activo: false, rol: 'POLICIA' }),
    });
    mocks.signInWithEmailAndPasswordMock.mockResolvedValue({
      user: { getIdToken: vi.fn().mockResolvedValue('jwt') },
    });
    mocks.sincronizarMock.mockRejectedValue(new Error('network glitch'));

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await act(async () => {
      await mocks.onAuthCallback?.({
        uid: 'op-inactivo',
        getIdTokenResult: vi.fn(),
        getIdToken: vi.fn(),
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('isOperator')).toHaveTextContent('false');
    expect(screen.getByTestId('rol')).toHaveTextContent('NONE');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'DoLogin' }));
    });
    expect(mocks.signInWithEmailAndPasswordMock).toHaveBeenCalledWith(
      {},
      'op@chaclacayo.gob.pe',
      'Secreta123'
    );
    expect(mocks.sincronizarMock).toHaveBeenCalledTimes(1);
  });
});
