import { createContext, useContext, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { onValue, ref } from 'firebase/database';
import { database, db } from '../../services/firebase';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import type { AlertaOperativa } from '../../types/AlertaOperativa';
import {
  ESTADOS_EMERGENCIA_ACTIVOS,
  ESTADOS_EMERGENCIA_TERMINALES,
  type RolOperador,
} from '../../types/enums';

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
  activeDocs: Emergencia[],
  recentDocs: Emergencia[],
  tracking: Record<string, TrackingPoint | undefined>
): Emergencia[] {
  const byId = new Map<string, Emergencia>();
  recentDocs.forEach(e => byId.set(e.id, e));
  activeDocs.forEach(e => byId.set(e.id, e));

  return [...byId.values()]
    .sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0))
    .map(e => {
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
  let activeFirestore: Emergencia[] = [];
  let recentFirestore: Emergencia[] = [];
  const latestTracking: Record<string, TrackingPoint | undefined> = {};
  const childRtdbUnsubs = new Map<string, () => void>();
  let disposed = false;

  const emit = () => {
    if (disposed) return;
    onData(mergeEmergencias(activeFirestore, recentFirestore, latestTracking));
  };

  // Para operadores sectoriales (POLICIA/SALUD/BOMBEROS), database.rules.json solo
  // permite leer nodos individuales tracking/emergencias/{emergenciaId} cuyo despacho
  // coincida con el tipo de servicio, no la raíz tracking/emergencias.
  const syncPerEmergencyTracking = () => {
    if (rol === 'ADMIN') return;
    const activeIds = new Set(
      activeFirestore
        .filter(e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado))
        .map(e => e.id)
    );

    childRtdbUnsubs.forEach((unsub, id) => {
      if (!activeIds.has(id)) {
        unsub();
        childRtdbUnsubs.delete(id);
        delete latestTracking[id];
      }
    });

    activeIds.forEach(id => {
      if (childRtdbUnsubs.has(id)) return;
      const unsub = onValue(
        ref(database, `tracking/emergencias/${id}`),
        snapshot => {
          const val = snapshot.val() as TrackingPoint | null;
          if (val) {
            latestTracking[id] = val;
          } else {
            delete latestTracking[id];
          }
          emit();
        },
        () => {
          // Nodo aun sin tracking o sin contexto de despacho; no bloquear la consola.
        }
      );
      childRtdbUnsubs.set(id, unsub);
    });
  };

  const activeQuery =
    rol === 'ADMIN'
      ? query(
          collection(db, 'emergencias'),
          where('estado', 'in', [...ESTADOS_EMERGENCIA_ACTIVOS])
        )
      : query(
          collection(db, 'emergencias'),
          where('tipo', '==', rol),
          where('estado', 'in', [...ESTADOS_EMERGENCIA_ACTIVOS])
        );

  const recentQuery =
    rol === 'ADMIN'
      ? query(collection(db, 'emergencias'), orderBy('timestampMs', 'desc'), limit(100))
      : query(
          collection(db, 'emergencias'),
          where('tipo', '==', rol),
          orderBy('timestampMs', 'desc'),
          limit(100)
        );

  const unsubActiveFs = onSnapshot(
    activeQuery,
    snapshot => {
      activeFirestore = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Emergencia));
      syncPerEmergencyTracking();
      emit();
      onError(null);
    },
    () => onError('No se pudieron sincronizar las emergencias activas.')
  );

  const unsubRecentFs = onSnapshot(
    recentQuery,
    snapshot => {
      recentFirestore = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Emergencia));
      emit();
      onError(null);
    },
    () => onError('No se pudieron sincronizar las emergencias.')
  );

  let unsubAdminRtdb: (() => void) | null = null;
  if (rol === 'ADMIN') {
    unsubAdminRtdb = onValue(
      ref(database, 'tracking/emergencias'),
      snapshot => {
        const val = (snapshot.val() as Record<string, TrackingPoint>) || {};
        Object.keys(latestTracking).forEach(k => delete latestTracking[k]);
        Object.assign(latestTracking, val);
        if (activeFirestore.length > 0 || recentFirestore.length > 0) {
          emit();
        }
      },
      () => onError('No se pudo conectar al seguimiento en vivo de emergencias.')
    );
  }

  return () => {
    disposed = true;
    unsubActiveFs();
    unsubRecentFs();
    if (unsubAdminRtdb) unsubAdminRtdb();
    childRtdbUnsubs.forEach(unsub => unsub());
    childRtdbUnsubs.clear();
  };
}

export function subscribePatrullerosRealtime(
  rol: RolOperador,
  onData: (items: Patrullero[]) => void,
  onError: (msg: string | null) => void
) {
  let latestFirestore: Patrullero[] = [];
  let latestTracking: Record<string, TrackingPoint> = {};

  const q =
    rol === 'ADMIN'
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
