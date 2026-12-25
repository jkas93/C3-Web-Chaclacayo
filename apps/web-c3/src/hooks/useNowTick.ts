import { useEffect, useState } from 'react';

/**
 * Devuelve un timestamp actualizado periódicamente para refrescar tiempos relativos y señales vencidas.
 */
export const useNowTick = (intervalMs = 30_000): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
};
