import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

const authMock = vi.hoisted(() => ({
  user: { uid: 'test' } as { uid: string } | null,
  loading: false,
  isOperator: true,
  rol: null as string | null,
  logout: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authMock,
}));
vi.mock('../pages/LoginPage', () => ({ LoginPage: () => <div>Login</div> }));

describe('ProtectedRoute', () => {
  beforeEach(() => {
    authMock.user = { uid: 'test' };
    authMock.loading = false;
    authMock.isOperator = true;
    authMock.rol = null;
    authMock.logout.mockReset();
  });

  it('no permite una sección administrativa cuando falta el rol', () => {
    render(<ProtectedRoute allowedRoles={['ADMIN']}><div>Contenido privado</div></ProtectedRoute>);
    expect(screen.getByRole('alert')).toHaveTextContent('Acceso Restringido');
    expect(screen.queryByText('Contenido privado')).not.toBeInTheDocument();
  });

  it('renderiza login cuando no hay usuario autenticado', () => {
    authMock.user = null;
    render(<ProtectedRoute><div>Contenido privado</div></ProtectedRoute>);
    expect(screen.getByText('Login')).toBeInTheDocument();
  });

  it('deniega acceso cuando el usuario autenticado no es operador', () => {
    authMock.isOperator = false;
    render(<ProtectedRoute><div>Contenido privado</div></ProtectedRoute>);
    expect(screen.getByRole('alert')).toHaveTextContent('Acceso Denegado');
  });

  it('permite acceso cuando el rol coincide con allowedRoles', () => {
    authMock.rol = 'ADMIN';
    render(<ProtectedRoute allowedRoles={['ADMIN']}><div>Contenido privado</div></ProtectedRoute>);
    expect(screen.getByText('Contenido privado')).toBeInTheDocument();
  });
});
