import { useContext, useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, type Query } from 'firebase/firestore';
import { db } from '../services/firebase';
import { C3RealtimeContext } from '../data/store/realtimeSubscriptions';
import type { RolOperador } from '../types/enums';
import type { AlertaOperativa } from '../types/AlertaOperativa';

export const useAlertasOperativas = (rol: RolOperador | null) => {
  const shared = useContext(C3RealtimeContext);
  const [state, setState] = useState<{
    rol: RolOperador | null;
    items: AlertaOperativa[];
    error: string | null;
  }>({ rol: null, items: [], error: null });

  useEffect(() => {
    if (shared || !rol) return;

    const base = collection(db, 'alertas_operativas');
    const alertQuery: Query = rol === 'ADMIN'
      ? query(base, where('activa', '==', true))
      : query(base, where('activa', '==', true), where('tipo', '==', rol));

    return onSnapshot(
      alertQuery,
      snapshot => {
        const next = snapshot.docs.map(document => ({
          id: document.id,
          ...document.data(),
        } as AlertaOperativa));
        next.sort((a, b) => {
          const nivel = { CRITICA: 0, ALTA: 1, MEDIA: 2 };
          return nivel[a.severidad] - nivel[b.severidad]
            || a.detectadaEnMs - b.detectadaEnMs;
        });
        setState({ rol, items: next, error: null });
      },
      () => {
        setState({ rol, items: [], error: 'No se pudieron sincronizar las alertas SLA.' });
      }
    );
  }, [rol, shared]);

  if (shared) {
    return { alertas: shared.alertas, error: shared.alertasError };
  }

  if (!rol) {
    return { alertas: [], error: null };
  }

  return {
    alertas: state.rol === rol ? state.items : [],
    error: state.rol === rol ? state.error : null,
  };
};
