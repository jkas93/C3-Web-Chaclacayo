import { useMemo, memo, useState, useCallback, useRef, useEffect } from 'react';
import { useJsApiLoader, GoogleMap, DirectionsService, DirectionsRenderer, Polygon, Polyline } from '@react-google-maps/api';
import { useEmergencias } from '../hooks/useEmergencias';
import { usePatrulleros } from '../hooks/usePatrulleros';
import { useDespachoTracking } from '../data/store/realtimeSubscriptions';
import { useAuth } from '../context/AuthContext';
import { db, functions } from '../services/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import {
  EstadoEmergencia,
  EstadoPatrullero,
  ESTADOS_EMERGENCIA_SIN_UNIDAD,
  ESTADOS_EMERGENCIA_TERMINALES,
} from '../types/enums';
import { AlertaCoaccion } from './AlertaCoaccion';
import type { Emergencia } from '../types/Emergencia';
import type { Patrullero } from '../types/Patrullero';
import {
  Activity, Ambulance, CarFront, CheckCircle2, Clock3, Flame,
  MapPinned, Navigation, RadioTower, ShieldAlert, ShieldCheck, X
} from 'lucide-react';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_LIBRARIES,
  GOOGLE_MAPS_MAP_ID,
  MAP_CENTER_POSITION,
  decodePolyline,
} from '../core/mapsConfig';
import { getSafeMediaUrl } from '../core/urlUtils';
import { getFriendlyErrorMessage } from '../core/errorUtils';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import { useToast } from './ToastProvider';

// ── Funciones importadas de Utils ───────────────────────────────────────
import { getEmergenciaIcon, getUnidadIcon } from '../utils/MapMarkerUtils';
import { CustomAdvancedMarker } from './CustomAdvancedMarker';
import { C3Dialog, C3MetricCard } from './ui';

const mapContainerStyle = {
  height: '100%',
  width: '100%',
};

const ACTIVE_STATES = ['PENDIENTE', 'PENDIENTE_SIN_UNIDAD', 'DESPACHADA', 'COACCION', 'ESCALADA'] as const;

const metersBetween = (a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral) => {
  const earthRadius = 6_371_000;
  const toRadians = (value: number) => value * Math.PI / 180;
  const latDelta = toRadians(b.lat - a.lat);
  const lngDelta = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(latDelta / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(lngDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

interface Cuadrante {
  id: string;
  nombre: string;
  path: google.maps.LatLngLiteral[];
}

const MapDashboardInner = () => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const { rol, isAdmin } = useAuth();
  const { emergencias, error: emergenciasError } = useEmergencias(rol);
  const { patrulleros, error: patrullerosError } = usePatrulleros(rol);
  const { showToast } = useToast();

  const [selectedEmergenciaId, setSelectedEmergenciaId] = useState<string | null>(null);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [shouldFetchDirections, setShouldFetchDirections] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);

  const [cuadrantes, setCuadrantes] = useState<Cuadrante[]>([]);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [draftPolygon, setDraftPolygon] = useState<{ lat: number; lng: number }[]>([]);
  const [cuadranteDialogOpen, setCuadranteDialogOpen] = useState(false);
  const [cuadranteNombre, setCuadranteNombre] = useState('');
  const [savingCuadrante, setSavingCuadrante] = useState(false);

  const despachoTracking = useDespachoTracking(selectedEmergenciaId);
  const backendRoutePath = useMemo(
    () => (despachoTracking?.polyline ? decodePolyline(despachoTracking.polyline) : []),
    [despachoTracking]
  );

  useEffect(() => {
    const win = window as Window & { gm_authFailure?: () => void };
    const previous = win.gm_authFailure;
    win.gm_authFailure = () => {
      setMapsAuthFailed(true);
      if (typeof previous === 'function') previous();
    };
    return () => {
      win.gm_authFailure = previous;
    };
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'cuadrantes'),
      snap => {
        setCuadrantes(snap.docs.map(d => ({ id: d.id, ...d.data() } as Cuadrante)));
      },
      err => {
        showToast(getFriendlyErrorMessage(err, 'No se pudieron cargar los cuadrantes.'), 'error');
      }
    );
    return () => unsub();
  }, [showToast]);

  const handleMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (!isDrawingMode || !e.latLng) return;
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    setDraftPolygon(prev => [...prev, { lat, lng }]);
  }, [isDrawingMode]);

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

  const emergenciasFiltradas = useMemo(() =>
    emergencias.filter(
      e => e.latitud != null && e.longitud != null && !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)
    ),
    [emergencias]
  );

  const patrullerosFiltrados = useMemo(() =>
    patrulleros.filter(p => p.latitud != null && p.longitud != null),
    [patrulleros]
  );

  const colaOperativa = useMemo(
    () => emergenciasFiltradas.filter(e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)),
    [emergenciasFiltradas]
  );

  // Alertas de Salida de Cuadrante
  const alertasGeocerca = useMemo(() => {
    if (!window.google?.maps?.geometry) return [];

    const alertas: { patrullaId: string; nombre: string; cuadranteNombre: string }[] = [];

    patrullerosFiltrados.forEach(p => {
      if (p.cuadranteAsignadoId && p.estado === EstadoPatrullero.EN_SERVICIO) {
        const cuadrante = cuadrantes.find(c => c.id === p.cuadranteAsignadoId);
        if (cuadrante) {
          const latLng = new window.google.maps.LatLng(p.latitud, p.longitud);
          const polygon = new window.google.maps.Polygon({ paths: cuadrante.path });
          const isInside = window.google.maps.geometry.poly.containsLocation(latLng, polygon);

          if (!isInside) {
            alertas.push({ patrullaId: p.uid, nombre: p.nombre, cuadranteNombre: cuadrante.nombre });
          }
        }
      }
    });

    return alertas;
  }, [patrullerosFiltrados, cuadrantes]);

  // Tick cada 30s para actualizar tiempos sin Date.now() impuro en render
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  const selectedEmergencia = useMemo(
    () => emergencias.find(e => e.id === selectedEmergenciaId) ?? null,
    [emergencias, selectedEmergenciaId]
  );

  const mapRef = useRef<google.maps.Map | null>(null);
  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
  }, []);

  const mapOptions = useMemo<google.maps.MapOptions>(() => ({
    disableDefaultUI: true,
    zoomControl: true,
    mapId: GOOGLE_MAPS_MAP_ID,
    draggableCursor: isDrawingMode ? 'crosshair' : '',
  }), [isDrawingMode]);

  const prevEmergenciaIdsRef = useRef<Set<string>>(new Set());

  const hasCoaccion = emergencias.some(
    e => !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) && (e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true)
  );

  useEffect(() => {
    const currentActiveIds = new Set(
      emergencias
        .filter(e => (ACTIVE_STATES as readonly string[]).includes(e.estado))
        .map(e => e.id)
    );

    const newIds = [...currentActiveIds].filter(id => !prevEmergenciaIdsRef.current.has(id));

    if (newIds.length > 0 && prevEmergenciaIdsRef.current.size > 0) {
      const newEmergencia = emergencias.find(e => e.id === newIds[0]);
      if (newEmergencia && Number.isFinite(newEmergencia.latitud) && Number.isFinite(newEmergencia.longitud)) {
        setSelectedEmergenciaId(newEmergencia.id);
        setDirectionsResponse(null);
        setRouteInfo(null);
        setShouldFetchDirections(true);

        if (mapRef.current) {
          mapRef.current.panTo({ lat: newEmergencia.latitud, lng: newEmergencia.longitud });
          mapRef.current.setZoom(16);
        }
      }
    }

    prevEmergenciaIdsRef.current = currentActiveIds;
  }, [emergencias]);

  const prevPatrullaRef = useRef<string | null>(null);
  useEffect(() => {
    const currentPatrulla = selectedEmergencia?.patrullaAsignadaId ?? null;
    if (prevPatrullaRef.current !== null && currentPatrulla !== prevPatrullaRef.current) {
      setDirectionsResponse(null);
      setRouteInfo(null);
      setShouldFetchDirections(true);
    }
    prevPatrullaRef.current = currentPatrulla;
  }, [selectedEmergencia?.patrullaAsignadaId]);

  const stats = useMemo(() => ({
    pendientes: emergencias.filter(
      e => e.estado === EstadoEmergencia.PENDIENTE || e.estado === EstadoEmergencia.COACCION
    ).length,
    despachadas: emergencias.filter(e => e.estado === EstadoEmergencia.DESPACHADA).length,
    enSitio: emergencias.filter(e => e.estado === EstadoEmergencia.EN_SITIO).length,
    sinUnidad: emergencias.filter(e => e.estado === EstadoEmergencia.PENDIENTE_SIN_UNIDAD).length,
    patrullerosActivos: patrulleros.filter(p => p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO).length,
    patrullerosTotal: patrulleros.length,
  }), [emergencias, patrulleros]);

  const directionsCallback = useCallback((response: google.maps.DirectionsResult | null, status: google.maps.DirectionsStatus) => {
    if (status === 'OK' && response !== null) {
      setDirectionsResponse(response);
      setShouldFetchDirections(false);

      const leg = response.routes?.[0]?.legs?.[0];
      if (leg) {
        setRouteInfo({
          distance: leg.distance?.text || '',
          duration: leg.duration?.text || '',
        });
      }

      if (mapRef.current && response.routes?.[0]?.bounds) {
        mapRef.current.fitBounds(response.routes[0].bounds, { top: 80, bottom: 40, left: 40, right: 40 });
      }
    } else {
      setShouldFetchDirections(false);
    }
  }, []);

  const activePatrol = selectedEmergencia?.patrullaAsignadaId
    ? patrullerosFiltrados.find(p => p.uid === selectedEmergencia.patrullaAsignadaId)
    : null;
  const lastRouteInputRef = useRef<{
    origin: google.maps.LatLngLiteral;
    destination: google.maps.LatLngLiteral;
    updatedAt: number;
  } | null>(null);

  useEffect(() => {
    if (!selectedEmergencia || !activePatrol || backendRoutePath.length >= 2) {
      lastRouteInputRef.current = null;
      return;
    }
    const origin = { lat: activePatrol.latitud, lng: activePatrol.longitud };
    const destination = {
      lat: selectedEmergencia.latitudActual ?? selectedEmergencia.latitud,
      lng: selectedEmergencia.longitudActual ?? selectedEmergencia.longitud,
    };
    const previous = lastRouteInputRef.current;
    const routeChanged = !previous
      || metersBetween(previous.origin, origin) >= 35
      || metersBetween(previous.destination, destination) >= 35
      || now - previous.updatedAt >= 30_000;
    if (routeChanged) {
      lastRouteInputRef.current = { origin, destination, updatedAt: now };
      setDirectionsResponse(null);
      setRouteInfo(null);
      setShouldFetchDirections(true);
    }
  }, [
    selectedEmergencia,
    activePatrol,
    backendRoutePath.length,
    now,
  ]);

  const handleSelectEmergencia = useCallback((e: Emergencia) => {
    setSelectedEmergenciaId(e.id);
    setDirectionsResponse(null);
    setRouteInfo(null);
    setShouldFetchDirections(true);
    lastRouteInputRef.current = null;

    if (mapRef.current) {
      mapRef.current.panTo({ lat: e.latitudActual ?? e.latitud, lng: e.longitudActual ?? e.longitud });
      mapRef.current.setZoom(16);
    }
  }, []);

  const handleCloseMission = useCallback(() => {
    setSelectedEmergenciaId(null);
    setDirectionsResponse(null);
    setRouteInfo(null);
    setShouldFetchDirections(false);
    lastRouteInputRef.current = null;

    if (mapRef.current) {
      mapRef.current.panTo(MAP_CENTER_POSITION);
      mapRef.current.setZoom(15);
    }
  }, []);

  const elapsedTime = useMemo(() => {
    if (!selectedEmergencia) return '';
    const diff = now - selectedEmergencia.timestampMs;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Hace instantes';
    if (mins < 60) return `Hace ${mins} min`;
    return `Hace ${Math.floor(mins / 60)}h ${mins % 60}min`;
  }, [selectedEmergencia, now]);

  const safeAudioUrl = getSafeMediaUrl(selectedEmergencia?.audioUrl);
  const officialEtaText = despachoTracking?.etaMinutos != null
    ? `${despachoTracking.etaMinutos} min`
    : (selectedEmergencia?.etaMinutos != null ? `${selectedEmergencia.etaMinutos} min` : routeInfo?.duration);
  const officialDistanceText = despachoTracking?.distanciaMetros != null
    ? `${(despachoTracking.distanciaMetros / 1000).toFixed(1)} km`
    : (selectedEmergencia?.distanciaMetros != null ? `${(selectedEmergencia.distanciaMetros / 1000).toFixed(1)} km` : routeInfo?.distance);

  if (!GOOGLE_MAPS_API_KEY || loadError || mapsAuthFailed) {
    return (
      <div role="alert" style={{ padding: '1.5rem', margin: '1rem', borderRadius: '12px', background: '#fff5f5', border: '1px solid #fecaca', color: '#991b1b' }}>
        <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.05rem' }}>Google Maps no disponible</h2>
        <p style={{ margin: 0, fontSize: '0.9rem' }}>
          No se pudo inicializar el mapa táctico. Verifique la clave `VITE_GOOGLE_MAPS_API_KEY` y las restricciones del dominio en Google Cloud.
        </p>
      </div>
    );
  }
  if (!isLoaded) return <div style={{ padding: '1.5rem' }}>Cargando mapa táctico...</div>;

  return (
    <div className="c3-map-dashboard">
      {(emergenciasError || patrullerosError) && (
        <div role="alert" style={{ margin: '0.75rem 1rem 0', padding: '0.75rem 1rem', borderRadius: '8px', background: '#FFEBEE', color: '#B71C1C', fontSize: '0.85rem' }}>
          {emergenciasError || patrullerosError}
        </div>
      )}

      {/* ── Resumen operacional ──────────────────────────── */}
      <div
        role="status"
        aria-live="polite"
        className="c3-metrics mobile-padding-top"
      >
        {[
          { label: 'Pendientes', count: stats.pendientes, color: 'var(--c3-danger)', icon: <ShieldAlert size={21} /> },
          { label: 'Sin unidad', count: stats.sinUnidad, color: 'var(--c3-warning)', icon: <RadioTower size={21} /> },
          { label: 'Despachadas', count: stats.despachadas, color: 'var(--c3-info)', icon: <Navigation size={21} /> },
          { label: 'En sitio', count: stats.enSitio, color: 'var(--c3-coaction)', icon: <MapPinned size={21} /> },
          { label: 'Unidades activas', count: `${stats.patrullerosActivos}/${stats.patrullerosTotal}`, color: 'var(--c3-success)', icon: <CarFront size={21} /> }
        ].map(stat => (
          <C3MetricCard key={stat.label} label={stat.label} value={stat.count} icon={stat.icon} color={stat.color} />
        ))}
      </div>

      {/* ── Alertas de Geocerca (Fuera de cuadrante) ── */}
      {alertasGeocerca.length > 0 && (
        <div className="c3-geofence-alert" role="alert">
          <MapPinned size={18} aria-hidden="true" />
          <span>Unidades fuera de su cuadrante</span>
          {alertasGeocerca.map(a => (
            <span key={a.patrullaId} className="c3-geofence-alert__item">
              Unidad {a.nombre} fuera de {a.cuadranteNombre}
            </span>
          ))}
        </div>
      )}

      {hasCoaccion && <AlertaCoaccion />}

      {/* ── Panel de Misión Táctica ──────────────────────── */}
      {selectedEmergencia && (
        <div className="c3-mission-bar">
          <div className="c3-mission-bar__content">
            <div className="c3-mission-field">
              <div className="c3-mission-field__eyebrow">
                Misión Táctica Activa
              </div>
              <div className="c3-mission-field__value">
                {selectedEmergencia.vecinoNombre || selectedEmergencia.vecinoDni || 'Vecino Desconocido'}
              </div>
            </div>

            <div className="c3-mission-field">
              <span className="c3-mission-field__label">Estado</span>
              <span className="c3-mission-field__value">
                <Activity size={15} aria-hidden="true" />
                {selectedEmergencia.estado}
              </span>
            </div>

            <div className="c3-mission-field">
              <span className="c3-mission-field__label">Unidad asignada</span>
              <span className="c3-mission-field__value">
                <CarFront size={15} aria-hidden="true" />
                {activePatrol ? activePatrol.nombre : 'Sin asignar'}
              </span>
            </div>

            {(officialDistanceText || officialEtaText) && (
              <>
                {officialDistanceText && (
                  <div className="c3-mission-field">
                    <span className="c3-mission-field__label">Distancia</span>
                    <span className="c3-mission-field__value"><Navigation size={15} />{officialDistanceText}</span>
                  </div>
                )}
                {officialEtaText && (
                  <div className="c3-mission-field">
                    <span className="c3-mission-field__label">ETA</span>
                    <span className="c3-mission-field__value"><Clock3 size={15} />{officialEtaText}</span>
                  </div>
                )}
              </>
            )}

            <div className="c3-mission-field">
              <span className="c3-mission-field__label">Reportado</span>
              <span className="c3-mission-field__value"><Clock3 size={15} />{elapsedTime}</span>
            </div>

            {safeAudioUrl && (
              <div className="c3-mission-field">
                <span className="c3-mission-field__label">Evidencia SOS</span>
                <audio src={safeAudioUrl} controls style={{ height: '24px', maxWidth: '180px' }} />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleCloseMission}
            className="c3-mission-close"
            aria-label="Cerrar panel de misión"
          >
            <X size={18} aria-hidden="true" /> <span>Cerrar panel</span>
          </button>
        </div>
      )}

      {/* ── Mapa Táctico ──────────────────────────────────── */}
      <div className="c3-map-canvas" role="application" aria-label="Mapa táctico de Chaclacayo">
        <GoogleMap
          mapContainerStyle={mapContainerStyle}
          options={mapOptions}
          center={MAP_CENTER_POSITION}
          zoom={14}
          onClick={handleMapClick}
          onLoad={onMapLoad}
        >
          {backendRoutePath.length >= 2 && (
            <Polyline
              path={backendRoutePath}
              options={{ strokeColor: '#00BFFF', strokeWeight: 6, strokeOpacity: 0.85 }}
            />
          )}

          {selectedEmergencia && activePatrol && backendRoutePath.length < 2 && shouldFetchDirections && !directionsResponse && (
            <DirectionsService
              options={{
                destination: {
                  lat: selectedEmergencia.latitudActual ?? selectedEmergencia.latitud,
                  lng: selectedEmergencia.longitudActual ?? selectedEmergencia.longitud,
                },
                origin: { lat: activePatrol.latitud, lng: activePatrol.longitud },
                travelMode: google.maps.TravelMode.DRIVING,
              }}
              callback={directionsCallback}
            />
          )}

          {backendRoutePath.length < 2 && directionsResponse && (
            <DirectionsRenderer
              options={{
                directions: directionsResponse,
                suppressMarkers: true,
                polylineOptions: { strokeColor: '#00BFFF', strokeWeight: 6, strokeOpacity: 0.8 },
              }}
            />
          )}

          {emergenciasFiltradas.map((e) => {
            const isCoac = e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true;
            const isSelected = selectedEmergencia?.id === e.id;
            const iconData = getEmergenciaIcon(e.tipo, isSelected, isCoac);
            return (
              <CustomAdvancedMarker
                key={e.id}
                position={{ lat: e.latitudActual ?? e.latitud, lng: e.longitudActual ?? e.longitud }}
                iconData={iconData}
                zIndex={isSelected ? 1000 : 100}
                onClick={() => handleSelectEmergencia(e)}
              />
            );
          })}

          {patrullerosFiltrados.map((p) => {
            const isActive = p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO;
            const isAssigned = selectedEmergencia?.patrullaAsignadaId === p.uid;
            const iconData = getUnidadIcon(p.tipoServicio, isActive, isAssigned);
            return (
              <CustomAdvancedMarker
                key={p.uid}
                position={{ lat: p.latitud, lng: p.longitud }}
                iconData={iconData}
                zIndex={isAssigned ? 999 : 50}
              />
            );
          })}

          {cuadrantes.map(c => (
            <Polygon
              key={c.id}
              path={c.path}
              options={{
                fillColor: '#00BFFF',
                fillOpacity: 0.15,
                strokeColor: '#00BFFF',
                strokeOpacity: 0.8,
                strokeWeight: 2,
                clickable: false,
              }}
            />
          ))}

          {isDrawingMode && draftPolygon.length > 0 && (
            <Polygon
              path={draftPolygon}
              options={{
                fillColor: '#FF9800',
                fillOpacity: 0.3,
                strokeColor: '#FF9800',
                strokeWeight: 2,
                clickable: false,
              }}
            />
          )}
        </GoogleMap>

        {isAdmin && isDrawingMode && draftPolygon.length >= 3 && (
          <button
            type="button"
            onClick={onPolygonComplete}
            className="desktop-only c3-map-tool c3-map-tool--secondary"
          >
            <CheckCircle2 size={18} aria-hidden="true" /> Guardar cuadrante
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setIsDrawingMode(!isDrawingMode);
              setDraftPolygon([]);
            }}
            className={`desktop-only c3-map-tool c3-map-tool--primary ${isDrawingMode ? 'c3-map-tool--danger' : ''}`}
          >
            {isDrawingMode
              ? <><X size={18} aria-hidden="true" /> Cancelar dibujo</>
              : <><MapPinned size={18} aria-hidden="true" /> Dibujar cuadrante</>}
          </button>
        )}

        {colaOperativa.length > 0 && (
          <section className="c3-ops-queue" aria-label="Cola operativa de incidentes activos">
            <div className="c3-ops-queue__header">
              <h2 className="c3-ops-queue__title"><RadioTower size={18} aria-hidden="true" /> Cola operativa</h2>
              <span className="c3-nav-count">{colaOperativa.length}</span>
            </div>
            {colaOperativa.map(e => {
              const isSelected = selectedEmergencia?.id === e.id;
              const isCoac = e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true;
              const assignedPatrol = e.patrullaAsignadaId
                ? patrullerosFiltrados.find(p => p.uid === e.patrullaAsignadaId)
                : null;
              return (
                <button
                  type="button"
                  key={e.id}
                  onClick={() => handleSelectEmergencia(e)}
                  className={`c3-incident-card ${isSelected ? 'c3-incident-card--selected' : ''}`}
                  style={{
                    '--incident-color': isCoac
                      ? 'var(--c3-coaction)'
                      : (ESTADOS_EMERGENCIA_SIN_UNIDAD as readonly string[]).includes(e.estado)
                        ? 'var(--c3-warning)'
                        : e.estado === 'DESPACHADA'
                          ? 'var(--c3-info)'
                          : 'var(--c3-success)',
                  } as React.CSSProperties}
                  aria-pressed={isSelected}
                >
                  <div className="c3-incident-card__top">
                    <span className="c3-incident-card__service">
                      {e.tipo === 'BOMBEROS'
                        ? <Flame size={18} color="var(--c3-service-fire)" aria-hidden="true" />
                        : e.tipo === 'SALUD'
                          ? <Ambulance size={18} color="var(--c3-service-health)" aria-hidden="true" />
                          : <ShieldCheck size={18} color="var(--c3-service-police)" aria-hidden="true" />}
                      {e.tipo}
                    </span>
                    <span className="c3-incident-card__badge">{e.estado}</span>
                  </div>
                  <div className="c3-incident-card__meta">
                    <span className="c3-incident-card__unit">
                      {assignedPatrol ? <CarFront size={14} /> : <RadioTower size={14} />}
                      {assignedPatrol ? (assignedPatrol as Patrullero).nombre : 'Sin unidad'}
                    </span>
                    <span>{Math.max(0, Math.floor((now - e.timestampMs) / 60000))} min</span>
                  </div>
                </button>
              );
            })}
          </section>
        )}
      </div>

      <C3Dialog
        open={cuadranteDialogOpen}
        onClose={() => {
          if (!savingCuadrante) setCuadranteDialogOpen(false);
        }}
        title="Guardar cuadrante de patrullaje"
        maxWidth="420px"
      >
        <form onSubmit={handleSaveCuadrante} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label htmlFor="cuadrante-nombre" className="form-label">Nombre del cuadrante</label>
            <input
              id="cuadrante-nombre"
              className="form-input"
              value={cuadranteNombre}
              onChange={e => setCuadranteNombre(e.target.value)}
              placeholder="Ej. Cuadrante Alfa"
              minLength={3}
              maxLength={60}
              required
              autoFocus
              disabled={savingCuadrante}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setCuadranteDialogOpen(false)}
              disabled={savingCuadrante}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={savingCuadrante || cuadranteNombre.trim().length < 3}>
              {savingCuadrante ? 'Guardando...' : 'Guardar cuadrante'}
            </button>
          </div>
        </form>
      </C3Dialog>
    </div>
  );
};

export const MapDashboard = memo(() => (
  <MapsErrorBoundary>
    <MapDashboardInner />
  </MapsErrorBoundary>
));
