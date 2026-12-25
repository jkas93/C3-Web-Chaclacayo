import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import HistorialCharts from '../HistorialCharts';
import type { Emergencia } from '../../types/Emergencia';

describe('HistorialCharts', () => {
  it('no renderiza gráficos cuando la lista está vacía', () => {
    const { container } = render(<HistorialCharts emergencias={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('muestra secciones de volumen diario y distribución por servicio cuando hay datos', () => {
    const emergencias: Emergencia[] = [
      {
        id: 'e1',
        tipo: 'POLICIA',
        estado: 'RESUELTA',
        latitud: -11.97,
        longitud: -76.77,
        timestampMs: Date.now(),
      },
      {
        id: 'e2',
        tipo: 'SALUD',
        estado: 'RESUELTA',
        latitud: -11.97,
        longitud: -76.77,
        timestampMs: Date.now(),
      },
    ];

    render(<HistorialCharts emergencias={emergencias} />);
    expect(screen.getByRole('region', { name: 'Tendencia de emergencias' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Distribución por servicio' })).toBeInTheDocument();
    expect(screen.getByText('2 registros')).toBeInTheDocument();
  });
});
