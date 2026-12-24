import { describe, expect, it } from 'vitest';
import { getUnidadIcon, nearestBearing } from './MapMarkerUtils';

describe('orientación de unidades', () => {
  it('gira por el ángulo corto al cruzar el norte', () => {
    expect(nearestBearing(359, 1)).toBe(361);
    expect(nearestBearing(1, 359)).toBe(-1);
    expect(nearestBearing(1081, 359)).toBe(1079);
  });
  it('corrige el frente invertido del dibujo policial sin invertir ambulancia o bomberos', () => {
    expect(getUnidadIcon('POLICIA', true).htmlContent).toContain('transform: rotate(180deg)');
    expect(getUnidadIcon('SALUD', true).htmlContent).not.toContain('transform: rotate(180deg)');
    expect(getUnidadIcon('BOMBEROS', true).htmlContent).not.toContain('transform: rotate(180deg)');
  });
});
