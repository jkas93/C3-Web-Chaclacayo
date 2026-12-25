import { describe, expect, it } from 'vitest';
import { getUnidadIcon, nearestBearing } from './MapMarkerUtils';

describe('orientación de unidades', () => {
  it('gira por el ángulo corto al cruzar el norte', () => {
    expect(nearestBearing(359, 1)).toBe(361);
    expect(nearestBearing(1, 359)).toBe(-1);
    expect(nearestBearing(1081, 359)).toBe(1079);
  });
  it('usa vectores peruanos orientados al norte en los tres servicios sin parches de rotación', () => {
    const policeHtml = getUnidadIcon('POLICIA', true).htmlContent;
    const healthHtml = getUnidadIcon('SALUD', true).htmlContent;
    const fireHtml = getUnidadIcon('BOMBEROS', true).htmlContent;

    expect(policeHtml).toContain('/vehicles/police.svg');
    expect(healthHtml).toContain('/vehicles/health.svg');
    expect(fireHtml).toContain('/vehicles/fire.svg');
    expect(policeHtml).not.toContain('transform: rotate(180deg)');
    expect(healthHtml).not.toContain('transform: rotate(180deg)');
    expect(fireHtml).not.toContain('transform: rotate(180deg)');
  });
});
