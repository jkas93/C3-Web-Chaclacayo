import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../services/firebase';
import { EstadoPatrullero } from '../types/enums';
import type { Patrullero } from '../types/Patrullero';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { useToast } from '../components/ToastProvider';

export interface Cuadrante {
  id: string;
  nombre: string;
  path: google.maps.LatLngLiteral[];
}

export interface AlertaGeocerca {
  patrullaId: string;
  nombre: string;
  cuadranteNombre: string;
}

export const useCuadrantes = (patrulleros: Patrullero[]) => {
  const { showToast } = useToast();
  const [cuadrantes, setCuadrantes] = useState<Cuadrante[]>([]);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [draftPolygon, setDraftPolygon] = useState<{ lat: number; lng: number }[]>([]);
  const [cuadranteDialogOpen, setCuadranteDialogOpen] = useState(false);
  const [cuadranteNombre, setCuadranteNombre] = useState('');
  const [savingCuadrante, setSavingCuadrante] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'cuadrantes'),
      snap => {
        setCuadrantes(snap.docs.map(d => ({ id: d.id, ...d.data() }) as Cuadrante));
      },
      err => {
        showToast(getFriendlyErrorMessage(err, 'No se pudieron cargar los cuadrantes.'), 'error');
      }
    );
    return () => unsub();
  }, [showToast]);

  const handleMapClick = useCallback(
    (e: google.maps.MapMouseEvent) => {
      if (!isDrawingMode || !e.latLng) return;
      const lat = e.latLng.lat();
      const lng = e.latLng.lng();
      setDraftPolygon(prev => [...prev, { lat, lng }]);
    },
    [isDrawingMode]
  );

  const onPolygonComplete = useCallback(() => {
    if (draftPolygon.length < 3) {
      showToast('Un cuadrante necesita al menos 3 puntos.', 'error');
      return;
    }
    setCuadranteNombre('');
    setCuadranteDialogOpen(true);
  }, [draftPolygon.length, showToast]);

  const handleSaveCuadrante = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombre = cuadranteNombre.trim();
    if (nombre.length < 3) {
      showToast('Ingrese un nombre de al menos 3 caracteres.', 'error');
      return;
    }
    setSavingCuadrante(true);
    try {
      const crearCuadrante = httpsCallable(functions, 'crearCuadrante');
      await crearCuadrante({ nombre, path: draftPolygon });
      showToast(`Cuadrante "${nombre}" guardado.`, 'success');
      setCuadranteDialogOpen(false);
      setIsDrawingMode(false);
      setDraftPolygon([]);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'Error al guardar el cuadrante.'), 'error');
    } finally {
      setSavingCuadrante(false);
    }
  };

  // Evalúa geocerca para toda unidad activa en turno (DISPONIBLE o EN_SERVICIO).
  const alertasGeocerca = useMemo<AlertaGeocerca[]>(() => {
    if (!window.google?.maps?.geometry) return [];
    const alertas: AlertaGeocerca[] = [];

    patrulleros.forEach(p => {
      if (p.cuadranteAsignadoId && p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO) {
        const cuadrante = cuadrantes.find(c => c.id === p.cuadranteAsignadoId);
        if (cuadrante) {
          const latLng = new window.google.maps.LatLng(p.latitud, p.longitud);
          const polygon = new window.google.maps.Polygon({ paths: cuadrante.path });
          const isInside = window.google.maps.geometry.poly.containsLocation(latLng, polygon);

          if (!isInside) {
            alertas.push({
              patrullaId: p.uid,
              nombre: p.unidad || p.nombre,
              cuadranteNombre: cuadrante.nombre,
            });
          }
        }
      }
    });

    return alertas;
  }, [patrulleros, cuadrantes]);

  return {
    cuadrantes,
    isDrawingMode,
    setIsDrawingMode,
    draftPolygon,
    setDraftPolygon,
    cuadranteDialogOpen,
    setCuadranteDialogOpen,
    cuadranteNombre,
    setCuadranteNombre,
    savingCuadrante,
    alertasGeocerca,
    handleMapClick,
    onPolygonComplete,
    handleSaveCuadrante,
  };
};
