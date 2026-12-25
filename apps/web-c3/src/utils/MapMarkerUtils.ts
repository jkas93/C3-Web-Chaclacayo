import palette from '../../../../packages/c3-contracts/palette.json';

export function getEmergenciaIcon(tipo: string, isSelected: boolean, isCoac: boolean) {
  const size = isSelected ? 60 : 48;
  let svgContent: string;

  if (isCoac) {
    const c = palette.coaccion.color;
    svgContent = `
      <circle cx="28" cy="28" r="27" fill="${c}" opacity="0.28"/>
      <circle cx="28" cy="28" r="21" fill="${c}"/>
      <circle cx="28" cy="28" r="21" fill="none" stroke="white" stroke-width="2.5"/>
      <path d="M28 17L39 36H17L28 17Z" fill="none" stroke="white" stroke-width="2.2" stroke-linejoin="round"/>
      <rect x="27" y="23.5" width="2" height="6.5" rx="1" fill="white"/>
      <circle cx="28" cy="33" r="1.25" fill="white"/>
    `;
  } else if (tipo === 'BOMBEROS') {
    const c = palette.servicios.BOMBEROS.color;
    svgContent = `
      <circle cx="28" cy="28" r="27" fill="${c}" opacity="0.24"/>
      <circle cx="28" cy="28" r="21" fill="${c}"/>
      <circle cx="28" cy="28" r="21" fill="none" stroke="white" stroke-width="2.5"/>
      <path d="M30 16.5C30 16.5 36.5 21 36.5 28C36.5 32.7 32.7 36.5 28 36.5C23.3 36.5 19.5 32.7 19.5 28C19.5 25.5 20.6 23.2 22.2 21.5C22.1 23.3 22.9 24.6 24.3 25.2C24.1 22.1 26.2 18.8 30 16.5ZM28 28.1C26.3 29.2 25.5 30.6 25.5 31.9C25.5 33.4 26.6 34.4 28 34.4C29.4 34.4 30.5 33.4 30.5 31.9C30.5 30.4 29.6 29.1 28 28.1Z" fill="white"/>
    `;
  } else if (tipo === 'SALUD') {
    const c = palette.servicios.SALUD.color;
    svgContent = `
      <circle cx="28" cy="28" r="27" fill="${c}" opacity="0.2"/>
      <circle cx="28" cy="28" r="21" fill="white"/>
      <circle cx="28" cy="28" r="21" fill="none" stroke="${c}" stroke-width="2.8"/>
      <rect x="24" y="17" width="8" height="22" rx="2.5" fill="${c}"/>
      <rect x="17" y="24" width="22" height="8" rx="2.5" fill="${c}"/>
    `;
  } else {
    const c = palette.servicios.POLICIA.color;
    svgContent = `
      <circle cx="28" cy="28" r="27" fill="${c}" opacity="0.24"/>
      <circle cx="28" cy="28" r="21" fill="${c}"/>
      <circle cx="28" cy="28" r="21" fill="none" stroke="white" stroke-width="2.5"/>
      <path d="M28 16.5L37.5 20.5V27.2C37.5 33.1 33.4 38.4 28 40C22.6 38.4 18.5 33.1 18.5 27.2V20.5L28 16.5Z" fill="none" stroke="white" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="28" cy="27.5" r="3" fill="white"/>
    `;
  }

  return {
    size,
    htmlContent: `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 56 56">${svgContent}</svg>`
  };
}

export function getUnidadIcon(tipoServicio: string, isActive: boolean, isAssigned: boolean = false) {
  const size = isAssigned ? 54 : 44;
  let imgSource = '/vehicles/police.svg';
  if (tipoServicio === 'SALUD') {
    imgSource = '/vehicles/health.svg';
  } else if (tipoServicio === 'BOMBEROS') {
    imgSource = '/vehicles/fire.svg';
  }

  const htmlContent = `
    <div class="marker-rotation-container" style="position: relative; width: ${size}px; height: ${size}px; display: flex; align-items: center; justify-content: center; transform: rotate(0deg);">
      ${isAssigned ? `<div style="position: absolute; width: 100%; height: 100%; border: 3px solid #18c7e8; border-radius: 50%; box-sizing: border-box; box-shadow: 0 0 0 4px rgba(24,199,232,0.22);"></div>` : ''}
      <img src="${imgSource}" alt="Unidad ${tipoServicio}" style="width: 100%; height: 100%; object-fit: contain; transform: rotate(0deg); filter: ${isActive ? 'drop-shadow(0px 4px 8px rgba(8,26,53,0.32))' : 'grayscale(100%) opacity(65%) drop-shadow(0px 2px 4px rgba(8,26,53,0.2))'};" />
    </div>
  `;

  return {
    size,
    htmlContent
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function nearestBearing(from: number, to: number): number {
  return from + ((((to - from) % 360) + 540) % 360) - 180;
}

export function calculateBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) - Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  const brng = toDeg(Math.atan2(y, x));
  return (brng + 360) % 360;
}
