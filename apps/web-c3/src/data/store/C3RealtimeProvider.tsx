import { useEffect, useState, type ReactNode } from 'react';
import { collection, onSnapshot, query, where, type Query } from 'firebase/firestore';
import { onValue, ref } from 'firebase/database';
import { database, db } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import type { AlertaOperativa } from '../../types/AlertaOperativa';
import type { RolOperador } from '../../types/enums';
import {
  C3RealtimeContext,
  type DespachoTracking,
  subscribeEmergenciasRealtime,
  subscribePatrullerosRealtime,
} from './realtimeSubscriptions';

interface ScopedState<T> {
  rol: RolOperador | null;
  items: T[];
  error: string | null;
}

export const C3RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const { rol, claimsReady } = useAuth();
  const activeRol = rol && claimsReady ? rol : null;

  const [emState, setEmState] = useState<ScopedState<Emergencia>>({ rol: null, items: [], error: null });
  const [patState, setPatState] = useState<ScopedState<Patrullero>>({ rol: null, items: [], error: null });
  const [alState, setAlState] = useState<ScopedState<AlertaOperativa>>({ rol: null, items: [], error: null });
  const [despachosState, setDespachosState] = useState<{
    rol: RolOperador | null;
    items: Record<string, DespachoTracking>;
  }>({ rol: null, items: {} });

  useEffect(() => {
    if (!activeRol) return;

    const unsubEm = subscribeEmergenciasRealtime(
      activeRol,
      items => setEmState({ rol: activeRol, items, error: null }),
      err => {
        if (err) {
          setEmState(prev => ({ rol: activeRol, items: prev.rol === activeRol ? prev.items : [], error: err }));
        }
      }
    );

    const unsubPat = subscribePatrullerosRealtime(
      activeRol,
      items => setPatState({ rol: activeRol, items, error: null }),
      err => {
        if (err) {
          setPatState(prev => ({ rol: activeRol, items: prev.rol === activeRol ? prev.items : [], error: err }));
        }
      }
    );

    const baseAlertas = collection(db, 'alertas_operativas');
    const alertQuery: Query = activeRol === 'ADMIN'
      ? query(baseAlertas, where('activa', '==', true))
      : query(baseAlertas, where('activa', '==', true), where('tipo', '==', activeRol));

    const unsubAlertas = onSnapshot(
      alertQuery,
      snapshot => {
        const next = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AlertaOperativa));
        next.sort((a, b) => {
          const nivel = { CRITICA: 0, ALTA: 1, MEDIA: 2 };
          return nivel[a.severidad] - nivel[b.severidad] || a.detectadaEnMs - b.detectadaEnMs;
        });
        setAlState({ rol: activeRol, items: next, error: null });
      },
      () => {
        setAlState({ rol: activeRol, items: [], error: 'No se pudieron sincronizar las alertas SLA.' });
      }
    );

    let unsubDespachos = () => {};
    if (activeRol === 'ADMIN') {
      unsubDespachos = onValue(
        ref(database, 'tracking/despachos'),
        snapshot => {
          setDespachosState({
            rol: activeRol,
            items: (snapshot.val() as Record<string, DespachoTracking>) || {},
          });
        },
        () => {}
      );
    }

    return () => {
      unsubEm();
      unsubPat();
      unsubAlertas();
      unsubDespachos();
    };
  }, [activeRol]);

  const emergencias = activeRol && emState.rol === activeRol ? emState.items : [];
  const emergenciasError = activeRol && emState.rol === activeRol ? emState.error : null;
  const loadingEmergencias = Boolean(activeRol) && emState.rol !== activeRol;

  const patrulleros = activeRol && patState.rol === activeRol ? patState.items : [];
  const patrullerosError = activeRol && patState.rol === activeRol ? patState.error : null;
  const loadingPatrulleros = Boolean(activeRol) && patState.rol !== activeRol;

  const alertas = activeRol && alState.rol === activeRol ? alState.items : [];
  const alertasError = activeRol && alState.rol === activeRol ? alState.error : null;
  const despachos = activeRol === 'ADMIN' && despachosState.rol === activeRol ? despachosState.items : {};

  return (
    <C3RealtimeContext.Provider
      value={{
        emergencias,
        loadingEmergencias,
        emergenciasError,
        patrulleros,
        loadingPatrulleros,
        patrullerosError,
        alertas,
        alertasError,
        despachos,
      }}
    >
      {children}
    </C3RealtimeContext.Provider>
  );
};
