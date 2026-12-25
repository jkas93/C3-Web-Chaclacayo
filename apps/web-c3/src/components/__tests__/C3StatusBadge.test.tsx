import { render, screen } from '@testing-library/react';
import { WifiOff } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { C3StatusBadge } from '../ui/C3StatusBadge';

describe('C3StatusBadge', () => {
  it('renderiza la etiqueta sin punto circular lateral decorativo', () => {
    const { container } = render(
      <C3StatusBadge label="Activo" color="var(--c3-state-success)" />
    );

    expect(screen.getByText('Activo')).toBeInTheDocument();
    const badge = container.querySelector('.c3-status-badge');
    expect(badge).not.toBeNull();
    expect(badge?.children).toHaveLength(1);
    expect(badge?.querySelector('.h-1\\.5')).toBeNull();
  });

  it('conserva el icono cuando se pasa explícitamente', () => {
    render(
      <C3StatusBadge
        label="Sin señal"
        color="var(--c3-danger)"
        icon={<WifiOff data-testid="status-icon" size={12} />}
      />
    );

    expect(screen.getByText('Sin señal')).toBeInTheDocument();
    expect(screen.getByTestId('status-icon')).toBeInTheDocument();
  });
});
