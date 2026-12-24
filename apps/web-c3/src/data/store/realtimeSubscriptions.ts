import { createContext, useContext, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { onValue, ref } from 'firebase/database';
import { database, db } from '../../services/firebase';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import type { AlertaOperativa } from '../../types/AlertaOperativa';
import type { RolOperador } from '../../types/enums';

export interface DespachoTracking {
  emergenciaId: string;
  patrullaId?: string;
  etaMinutos?: number;
  distanciaMetros?: number;
  progresoPct?: number;
  polyline?: string;
  rutaDisponible?: boolean;
  estimadoPor?: string;
  calculadoEnMs?: number;
}

export interface RealtimeStoreValue {
  emergencias: Emergencia[];
  loadingEmergencias: boolean;
  emergenciasError: string | null;
  patrulleros: Patrullero[];
  loadingPatrulleros: boolean;
  patrullerosError: string | null;
  alertas: AlertaOperativa[];
  alertasError: string | null;
  despachos: Record<string, DespachoTracking>;
}

export const C3RealtimeContext = createContext<RealtimeStoreValue | null>(null);

interface TrackingPoint {
  latitud?: number;
  longitud?: number;
  ultimaActualizacion?: number;
}

function mergeEmergencias(
  firestoreDocs: Emergencia[],
  tracking: Record<string, TrackingPoint | undefined>
): Emergencia[] {
  return firestoreDocs.map(e => {
    const t = tracking[e.id];
    if (t && Number.isFinite(Number(t.latitud)) && Number.isFinite(Number(t.longitud))) {
      return {
        ...e,
        latitudActual: Number(t.latitud),
        longitudActual: Number(t.longitud),
      };
    }
    return e;
  });
}

function mergePatrulleros(
  firestoreDocs: Patrullero[],
  tracking: Record<string, TrackingPoint | undefined>
): Patrullero[] {
  return firestoreDocs.map(p => {
    const t = tracking[p.uid];
    if (!t) return p;
    const rtdbTs = Number(t.ultimaActualizacion || 0);
    const fsTs = Number(p.ultimaActualizacion || 0);
    const hasCoords = Number.isFinite(Number(t.latitud)) && Number.isFinite(Number(t.longitud));
    return {
      ...p,
      ...(hasCoords ? { latitud: Number(t.latitud), longitud: Number(t.longitud) } : {}),
      ultimaActualizacion: Math.max(fsTs, Number.isFinite(rtdbTs) ? rtdbTs : 0),
    };
  });
}

export function subscribeEmergenciasRealtime(
  rol: RolOperador,
  onData: (items: Emergencia[]) => void,
  onError: (msg: string | null) => void
) {
  let latestFirestore: Emergencia[] = [];
  let latestTracking: Record<string, TrackingPoint> = {};

  const q = rol === 'ADMIN'
    ? query(collection(db, 'emergencias'), orderBy('timestampMs', 'desc'), limit(100))
    : query(collection(db, 'emergencias'), where('tipo', '==', rol), orderBy('timestampMs', 'desc'), limit(100));

  const unsubFs = onSnapshot(
    q,
    snapshot => {
      latestFirestore = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Emergencia));
      onData(mergeEmergencias(latestFirestore, latestTracking));
      onError(null);
    },
    () => onError('No se pudieron sincronizar las emergencias.')
  );

  const unsubRtdb = onValue(
    ref(database, 'tracking/emergencias'),
    snapshot => {
      latestTracking = (snapshot.val() as Record<string, TrackingPoint>) || {};
      if (latestFirestore.length > 0) {
        onData(mergeEmergencias(latestFirestore, latestTracking));
      }
    },
    () => onError('No se pudo conectar al seguimiento en vivo de emergencias.')
  );

  return () => {
    unsubFs();
    unsubRtdb();
  };
}

export function subscribePatrullerosRealtime(
  rol: RolOperador,
  onData: (items: Patrullero[]) => void,
  onError: (msg: string | null) => void
) {
  let latestFirestore: Patrullero[] = [];
  let latestTracking: Record<string, TrackingPoint> = {};

  const q = rol === 'ADMIN'
    ? query(collection(db, 'patrulleros'))
    : query(collection(db, 'patrulleros'), where('tipoServicio', '==', rol));

  const unsubFs = onSnapshot(
    q,
    snapshot => {
      latestFirestore = snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as Patrullero));
      onData(mergePatrulleros(latestFirestore, latestTracking));
      onError(null);
    },
    () => onError('No se pudieron sincronizar las unidades móviles.')
  );

  const unsubRtdb = onValue(
    ref(database, 'tracking/patrulleros'),
    snapshot => {
      latestTracking = (snapshot.val() as Record<string, TrackingPoint>) || {};
      if (latestFirestore.length > 0) {
        onData(mergePatrulleros(latestFirestore, latestTracking));
      }
    },
    () => onError('No se pudo conectar al seguimiento GPS de unidades.')
  );

  return () => {
    unsubFs();
    unsubRtdb();
  };
}

export const useDespachoTracking = (emergenciaId: string | null) => {
  const ctx = useContext(C3RealtimeContext);
  const [singleDespacho, setSingleDespacho] = useState<{ id: string; data: DespachoTracking | null }>({
    id: '',
    data: null,
  });

  const cached = emergenciaId ? ctx?.despachos?.[emergenciaId] : undefined;

  useEffect(() => {
    if (!emergenciaId || cached) return;
    const unsub = onValue(
      ref(database, `tracking/despachos/${emergenciaId}`),
      snap => setSingleDespacho({ id: emergenciaId, data: (snap.val() as DespachoTracking | null) ?? null }),
      () => setSingleDespacho({ id: emergenciaId, data: null })
    );
    return () => unsub();
  }, [emergenciaId, cached]);

  if (!emergenciaId) return null;
  if (cached) return cached;
  return singleDespacho.id === emergenciaId ? singleDespacho.data : null;
};
