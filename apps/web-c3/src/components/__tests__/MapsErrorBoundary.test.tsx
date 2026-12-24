import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MapsErrorBoundary } from '../MapsErrorBoundary';

function ExplodingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Maps script failure');
  }
  return <div>Mapa operativo cargado</div>;
}

describe('MapsErrorBoundary', () => {
  it('muestra alerta de fallback y permite reintentar cuando el hijo deja de fallar', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;

    const { rerender } = render(
      <MapsErrorBoundary>
        <ExplodingChild shouldThrow={shouldThrow} />
      </MapsErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar el mapa interactivo');

    shouldThrow = false;
    rerender(
      <MapsErrorBoundary>
        <ExplodingChild shouldThrow={shouldThrow} />
      </MapsErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar carga' }));
    expect(screen.getByText('Mapa operativo cargado')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
