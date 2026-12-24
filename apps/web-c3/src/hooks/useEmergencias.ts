import { useContext, useEffect, useState } from 'react';
import { C3RealtimeContext, subscribeEmergenciasRealtime } from '../data/store/realtimeSubscriptions';
import type { Emergencia } from '../types/Emergencia';
import type { RolOperador } from '../types/enums';

export const useEmergencias = (rol: RolOperador | null) => {
  const shared = useContext(C3RealtimeContext);
  const [state, setState] = useState<{
    rol: RolOperador | null;
    items: Emergencia[];
    error: string | null;
  }>({ rol: null, items: [], error: null });

  useEffect(() => {
    if (shared || !rol) return;

    return subscribeEmergenciasRealtime(
      rol,
      items => setState({ rol, items, error: null }),
      err => {
        if (err) {
          setState(prev => ({ rol, items: prev.rol === rol ? prev.items : [], error: err }));
        }
      }
    );
  }, [rol, shared]);

  if (shared) {
    return {
      emergencias: shared.emergencias,
      loading: shared.loadingEmergencias,
      error: shared.emergenciasError,
    };
  }

  if (!rol) {
    return { emergencias: [], loading: false, error: null };
  }

  return {
    emergencias: state.rol === rol ? state.items : [],
    loading: state.rol !== rol,
    error: state.rol === rol ? state.error : null,
  };
};
