import { useContext, useEffect, useState } from 'react';
import { C3RealtimeContext, subscribePatrullerosRealtime } from '../data/store/realtimeSubscriptions';
import type { Patrullero } from '../types/Patrullero';
import type { RolOperador } from '../types/enums';

export const usePatrulleros = (rol: RolOperador | null) => {
  const shared = useContext(C3RealtimeContext);
  const [state, setState] = useState<{
    rol: RolOperador | null;
    items: Patrullero[];
    error: string | null;
  }>({ rol: null, items: [], error: null });

  useEffect(() => {
    if (shared || !rol) return;

    return subscribePatrullerosRealtime(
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
      patrulleros: shared.patrulleros,
      loading: shared.loadingPatrulleros,
      error: shared.patrullerosError,
    };
  }

  if (!rol) {
    return { patrulleros: [], loading: false, error: null };
  }

  return {
    patrulleros: state.rol === rol ? state.items : [],
    loading: state.rol !== rol,
    error: state.rol === rol ? state.error : null,
  };
};
