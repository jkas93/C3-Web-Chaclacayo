import type { Usuario } from '../../types/Usuario';
import type { C3ListboxOption } from '../ui';

export const PHONE_REGEX = /^9\d{8}$/;

export type VecinoEstadoFilter = 'TODOS' | 'VINCULADOS' | 'SIN_DISPOSITIVO' | 'INACTIVOS';
export type VecinoSortKey = 'RECIENTES' | 'NOMBRE_ASC' | 'DNI_ASC';

export const VECINO_ESTADO_TABS: readonly { key: VecinoEstadoFilter; label: string }[] = [
  { key: 'TODOS', label: 'Todos' },
  { key: 'VINCULADOS', label: 'Vinculados' },
  { key: 'SIN_DISPOSITIVO', label: 'Sin dispositivo' },
  { key: 'INACTIVOS', label: 'Inactivos' },
];

export const VECINO_SORT_OPTIONS: C3ListboxOption[] = [
  { value: 'RECIENTES', label: 'Más recientes' },
  { value: 'NOMBRE_ASC', label: 'Nombre (A-Z)' },
  { value: 'DNI_ASC', label: 'DNI (ascendente)' },
];

export const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
};

export const formatRegistroDate = (ms?: number): string => {
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const formatRegistroDateTime = (ms?: number): string => {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima' });
};

export const sortVecinos = (items: Usuario[], sortBy: VecinoSortKey): Usuario[] => {
  return [...items].sort((a, b) => {
    if (sortBy === 'NOMBRE_ASC') {
      return a.nombre.localeCompare(b.nombre, 'es');
    }
    if (sortBy === 'DNI_ASC') {
      return a.dni.localeCompare(b.dni);
    }
    return (b.creadoEnMs || 0) - (a.creadoEnMs || 0);
  });
};
