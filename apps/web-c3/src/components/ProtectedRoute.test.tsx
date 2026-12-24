import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'test' }, loading: false, isOperator: true, rol: null, logout: vi.fn() }),
}));
vi.mock('../pages/LoginPage', () => ({ LoginPage: () => <div>Login</div> }));

it('no permite una sección administrativa cuando falta el rol', () => {
  render(<ProtectedRoute allowedRoles={['ADMIN']}><div>Contenido privado</div></ProtectedRoute>);
  expect(screen.getByRole('alert')).toHaveTextContent('Acceso Restringido');
  expect(screen.queryByText('Contenido privado')).not.toBeInTheDocument();
});
