import { useState } from 'react';
import type { C3ViewMode } from '../components/ui/C3ViewToggle';

/**
 * Persiste la preferencia de visualización (lista vs tarjetas) por módulo en localStorage.
 */
export const useViewMode = (
  storageKey: string,
  defaultMode: C3ViewMode
): [C3ViewMode, (mode: C3ViewMode) => void] => {
  const [mode, setMode] = useState<C3ViewMode>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === 'lista' || saved === 'tarjetas') return saved;
    } catch {
      // ignore storage errors
    }
    return defaultMode;
  });

  const updateMode = (next: C3ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // ignore storage errors
    }
  };

  return [mode, updateMode];
};
