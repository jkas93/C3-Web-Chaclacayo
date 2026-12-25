import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AlertasSlaBanner } from '../AlertasSlaBanner';
import type { AlertaOperativa } from '../../types/AlertaOperativa';

const sampleAlertas: AlertaOperativa[] = [
  {
    id: 'P1_SIN_RESPUESTA_e1',
    emergenciaId: 'e1',
    tipo: 'POLICIA',
    estadoEmergencia: 'COACCION',
    codigo: 'P1_SIN_RESPUESTA',
    severidad: 'CRITICA',
    detectadaEnMs: 1_700_000_000_000,
    activa: true,
  },
  {
    id: 'COLA_SIN_UNIDAD_e2',
    emergenciaId: 'e2',
    tipo: 'SALUD',
    estadoEmergencia: 'PENDIENTE_SIN_UNIDAD',
    codigo: 'COLA_SIN_UNIDAD',
    severidad: 'ALTA',
    detectadaEnMs: 1_700_000_010_000,
    activa: true,
  },
  {
    id: 'LLEGADA_DEMORADA_e3',
    emergenciaId: 'e3',
    tipo: 'BOMBEROS',
    estadoEmergencia: 'DESPACHADA',
    codigo: 'LLEGADA_DEMORADA',
    severidad: 'ALTA',
    detectadaEnMs: 1_700_000_020_000,
    activa: true,
  },
];

describe('AlertasSlaBanner', () => {
  it('muestra alertas SLA críticas y permite expandir las restantes', () => {
    render(
      <MemoryRouter>
        <AlertasSlaBanner alertas={sampleAlertas} error={null} />
      </MemoryRouter>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('3 alertas SLA activas');
    expect(screen.getByText(/POLICIA: P1 sin respuesta/i)).toBeInTheDocument();
    expect(screen.queryByText(/BOMBEROS: Llegada demorada/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+1 más/i }));
    expect(screen.getByText(/BOMBEROS: Llegada demorada/i)).toBeInTheDocument();
  });

  it('muestra error de carga cuando existe fallo de suscripción SLA', () => {
    render(
      <MemoryRouter>
        <AlertasSlaBanner alertas={[]} error="Error al leer alertas SLA" />
      </MemoryRouter>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Error al leer alertas SLA');
  });
});
