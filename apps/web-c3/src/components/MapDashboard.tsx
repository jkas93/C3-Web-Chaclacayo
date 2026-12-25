import { useMemo, memo, useState, useCallback, useRef, useEffect } from 'react';
import {
  useJsApiLoader,
  GoogleMap,
  DirectionsService,
  DirectionsRenderer,
  Polygon,
  Polyline,
} from '@react-google-maps/api';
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
  ESTADOS_EMERGENCIA_TERMINALES,
} from '../types/enums';
import { AlertaCoaccion } from './AlertaCoaccion';
import type { Emergencia } from '../types/Emergencia';
import {
  CarFront,
  CheckCircle2,
  Compass,
  Layers,
  MapPinned,
  Navigation,
  RadioTower,
  ShieldAlert,
  Undo2,
  X,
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
import { getEmergenciaIcon } from '../utils/MapMarkerUtils';
import { CustomAdvancedMarker } from './CustomAdvancedMarker';
import { C3Dialog, C3MetricCard, C3ServiceBadge, C3StatusBadge } from './ui';
import { TacticalQueuePanel } from './map/TacticalQueuePanel';
import { MissionControlBar } from './map/MissionControlBar';
import { PatrolClusterLayer } from './map/PatrolClusterLayer';
import { cn } from '../lib/utils';

const mapContainerStyle = {
  height: '100%',
  width: '100%',
};

const ACTIVE_STATES = [
  'PENDIENTE',
  'PENDIENTE_SIN_UNIDAD',
  'DESPACHADA',
  'COACCION',
  'ESCALADA',
] as const;

const metersBetween = (a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral) => {
  const earthRadius = 6_371_000;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const latDelta = toRadians(b.lat - a.lat);
  const lngDelta = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(lngDelta / 2) ** 2;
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
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(
    null
  );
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
  const [activeKpiFilter, setActiveKpiFilter] = useState<string | null>(null);
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const [queueQuery, setQueueQuery] = useState('');
  const [selectedPatrolId, setSelectedPatrolId] = useState<string | null>(null);
  const [clusterPatrols, setClusterPatrols] = useState(true);
  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(
    () => document.documentElement.dataset.theme === 'dark'
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDarkTheme(document.documentElement.dataset.theme === 'dark');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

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

  const emergenciasFiltradas = useMemo(
    () =>
      emergencias.filter(e => {
        if (
          e.latitud == null ||
          e.longitud == null ||
          ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)
        ) {
          return false;
        }
        if (!activeKpiFilter) return true;
        if (activeKpiFilter === 'PENDIENTE') {
          return (
            e.estado === EstadoEmergencia.PENDIENTE || e.estado === EstadoEmergencia.COACCION
          );
        }
        return e.estado === activeKpiFilter;
      }),
    [emergencias, activeKpiFilter]
  );

  const patrullerosFiltrados = useMemo(
    () => patrulleros.filter(p => p.latitud != null && p.longitud != null),
    [patrulleros]
  );

  const selectedPatrolPopover = useMemo(
    () => patrullerosFiltrados.find(p => p.uid === selectedPatrolId) ?? null,
    [patrullerosFiltrados, selectedPatrolId]
  );

  const colaOperativa = useMemo(() => {
    const term = queueQuery.trim().toLowerCase();
    return emergenciasFiltradas.filter(e => {
      if (ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)) return false;
      if (!term) return true;
      return (
        e.tipo.toLowerCase().includes(term) ||
        e.estado.toLowerCase().includes(term) ||
        (e.vecinoNombre?.toLowerCase().includes(term) ?? false) ||
        e.id.toLowerCase().includes(term)
      );
    });
  }, [emergenciasFiltradas, queueQuery]);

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
            alertas.push({
              patrullaId: p.uid,
              nombre: p.nombre,
              cuadranteNombre: cuadrante.nombre,
            });
          }
        }
      }
    });

    return alertas;
  }, [patrullerosFiltrados, cuadrantes]);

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
    setMapInstance(map);
  }, []);

  const mapOptions = useMemo<google.maps.MapOptions>(
    () =>
      ({
        disableDefaultUI: true,
        zoomControl: true,
        mapId: GOOGLE_MAPS_MAP_ID,
        draggableCursor: isDrawingMode ? 'crosshair' : '',
        colorScheme: isDarkTheme ? 'DARK' : 'LIGHT',
      }) as google.maps.MapOptions,
    [isDrawingMode, isDarkTheme]
  );

  const prevEmergenciaIdsRef = useRef<Set<string>>(new Set());

  const hasCoaccion = emergencias.some(
    e =>
      !ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado) &&
      (e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true)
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
      if (
        newEmergencia &&
        Number.isFinite(newEmergencia.latitud) &&
        Number.isFinite(newEmergencia.longitud)
      ) {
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

  const stats = useMemo(
    () => ({
      pendientes: emergencias.filter(
        e => e.estado === EstadoEmergencia.PENDIENTE || e.estado === EstadoEmergencia.COACCION
      ).length,
      despachadas: emergencias.filter(e => e.estado === EstadoEmergencia.DESPACHADA).length,
      enSitio: emergencias.filter(e => e.estado === EstadoEmergencia.EN_SITIO).length,
      sinUnidad: emergencias.filter(e => e.estado === EstadoEmergencia.PENDIENTE_SIN_UNIDAD).length,
      patrullerosActivos: patrulleros.filter(
        p => p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO
      ).length,
      patrullerosTotal: patrulleros.length,
    }),
    [emergencias, patrulleros]
  );

  const directionsCallback = useCallback(
    (response: google.maps.DirectionsResult | null, status: google.maps.DirectionsStatus) => {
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
          mapRef.current.fitBounds(response.routes[0].bounds, {
            top: 80,
            bottom: 40,
            left: 40,
            right: 40,
          });
        }
      } else {
        setShouldFetchDirections(false);
      }
    },
    []
  );

  const activePatrol = selectedEmergencia?.patrullaAsignadaId
    ? patrullerosFiltrados.find(p => p.uid === selectedEmergencia.patrullaAsignadaId) ?? null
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
    const routeChanged =
      !previous ||
      metersBetween(previous.origin, origin) >= 35 ||
      metersBetween(previous.destination, destination) >= 35 ||
      now - previous.updatedAt >= 30_000;
    if (routeChanged) {
      lastRouteInputRef.current = { origin, destination, updatedAt: now };
      setDirectionsResponse(null);
      setRouteInfo(null);
      setShouldFetchDirections(true);
    }
  }, [selectedEmergencia, activePatrol, backendRoutePath.length, now]);

  const handleSelectEmergencia = useCallback((e: Emergencia) => {
    setSelectedEmergenciaId(e.id);
    setDirectionsResponse(null);
    setRouteInfo(null);
    setShouldFetchDirections(true);
    lastRouteInputRef.current = null;

    if (mapRef.current) {
      mapRef.current.panTo({
        lat: e.latitudActual ?? e.latitud,
        lng: e.longitudActual ?? e.longitud,
      });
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

  const handleSelectPatrol = useCallback((uid: string) => {
    setSelectedPatrolId(prev => (prev === uid ? null : uid));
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
  const officialEtaText =
    despachoTracking?.etaMinutos != null
      ? `${despachoTracking.etaMinutos} min`
      : selectedEmergencia?.etaMinutos != null
        ? `${selectedEmergencia.etaMinutos} min`
        : routeInfo?.duration;
  const officialDistanceText =
    despachoTracking?.distanciaMetros != null
      ? `${(despachoTracking.distanciaMetros / 1000).toFixed(1)} km`
      : selectedEmergencia?.distanciaMetros != null
        ? `${(selectedEmergencia.distanciaMetros / 1000).toFixed(1)} km`
        : routeInfo?.distance;

  if (!GOOGLE_MAPS_API_KEY || loadError || mapsAuthFailed) {
    return (
      <div
        role="alert"
        className="m-4 rounded-2xl border border-c3-danger/40 bg-c3-danger-bg p-6 text-c3-danger-text"
      >
        <h2 className="m-0 mb-2 text-base font-bold">Google Maps no disponible</h2>
        <p className="m-0 text-sm">
          No se pudo inicializar el mapa táctico. Verifique la clave `VITE_GOOGLE_MAPS_API_KEY` y
          las restricciones del dominio en Google Cloud.
        </p>
      </div>
    );
  }
  if (!isLoaded) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm font-medium text-c3-text-muted">
        Cargando mapa táctico...
      </div>
    );
  }

  return (
    <div className="c3-map-dashboard flex h-full min-h-0 flex-col gap-3 p-3.5 md:p-4">
      {(emergenciasError || patrullerosError) && (
        <div
          role="alert"
          className="rounded-xl border border-c3-danger bg-c3-danger-bg px-4 py-2.5 text-sm font-medium text-c3-danger-text"
        >
          {emergenciasError || patrullerosError}
        </div>
      )}

      {/* KPI Cards */}
      <div
        role="status"
        aria-live="polite"
        className="mobile-padding-top grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
      >
        {[
          {
            key: 'PENDIENTE',
            label: 'Pendientes',
            count: stats.pendientes,
            color: 'var(--c3-state-pending)',
            icon: <ShieldAlert size={19} />,
          },
          {
            key: 'PENDIENTE_SIN_UNIDAD',
            label: 'Sin unidad',
            count: stats.sinUnidad,
            color: 'var(--c3-state-en-route)',
            icon: <RadioTower size={19} />,
          },
          {
            key: 'DESPACHADA',
            label: 'Despachadas',
            count: stats.despachadas,
            color: 'var(--c3-info)',
            icon: <Navigation size={19} />,
          },
          {
            key: 'EN_SITIO',
            label: 'En sitio',
            count: stats.enSitio,
            color: 'var(--c3-state-en-sitio)',
            icon: <MapPinned size={19} />,
          },
          {
            key: null,
            label: 'Unidades activas',
            count: `${stats.patrullerosActivos}/${stats.patrullerosTotal}`,
            color: 'var(--c3-state-success)',
            icon: <CarFront size={19} />,
          },
        ].map(stat => (
          <C3MetricCard
            key={stat.label}
            label={stat.label}
            value={stat.count}
            icon={stat.icon}
            color={stat.color}
            active={stat.key ? activeKpiFilter === stat.key : false}
            onClick={() => {
              if (stat.key === null) {
                setActiveKpiFilter(null);
              } else {
                setActiveKpiFilter(prev => (prev === stat.key ? null : stat.key));
              }
            }}
          />
        ))}
      </div>

      {alertasGeocerca.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border border-c3-warning/50 bg-c3-warning-bg px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200"
          role="alert"
        >
          <MapPinned size={16} aria-hidden="true" />
          <span>Unidades fuera de su cuadrante:</span>
          {alertasGeocerca.map(a => (
            <span
              key={a.patrullaId}
              className="rounded-full border border-current/25 bg-c3-surface/80 px-2.5 py-0.5"
            >
              Unidad {a.nombre} fuera de {a.cuadranteNombre}
            </span>
          ))}
        </div>
      )}

      {hasCoaccion && <AlertaCoaccion />}

      {selectedEmergencia && (
        <MissionControlBar
          emergencia={selectedEmergencia}
          activePatrol={activePatrol}
          officialDistanceText={officialDistanceText}
          officialEtaText={officialEtaText}
          elapsedTime={elapsedTime}
          safeAudioUrl={safeAudioUrl}
          onClose={handleCloseMission}
        />
      )}

      {/* Map Canvas */}
      <div
        className="c3-map-canvas relative min-h-[380px] flex-1 overflow-hidden rounded-2xl border border-c3-border shadow-md"
        role="application"
        aria-label="Mapa táctico de Chaclacayo"
      >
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
              options={{ strokeColor: '#18c7e8', strokeWeight: 6, strokeOpacity: 0.9 }}
            />
          )}

          {selectedEmergencia &&
            activePatrol &&
            backendRoutePath.length < 2 &&
            shouldFetchDirections &&
            !directionsResponse && (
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
                polylineOptions: { strokeColor: '#18c7e8', strokeWeight: 6, strokeOpacity: 0.85 },
              }}
            />
          )}

          {emergenciasFiltradas.map(e => {
            const isCoac = e.estado === EstadoEmergencia.COACCION || e.esCoaccion === true;
            const isSelected = selectedEmergencia?.id === e.id;
            const iconData = getEmergenciaIcon(e.tipo, isSelected, isCoac);
            return (
              <CustomAdvancedMarker
                key={e.id}
                position={{
                  lat: e.latitudActual ?? e.latitud,
                  lng: e.longitudActual ?? e.longitud,
                }}
                iconData={iconData}
                zIndex={isSelected ? 1000 : 100}
                onClick={() => {
                  setSelectedPatrolId(null);
                  handleSelectEmergencia(e);
                }}
              />
            );
          })}

          <PatrolClusterLayer
            map={mapInstance}
            patrulleros={patrullerosFiltrados}
            assignedPatrolUid={selectedEmergencia?.patrullaAsignadaId ?? null}
            clusterEnabled={clusterPatrols}
            onSelectPatrol={handleSelectPatrol}
          />

          {cuadrantes.map(c => (
            <Polygon
              key={c.id}
              path={c.path}
              options={{
                fillColor: '#18c7e8',
                fillOpacity: 0.14,
                strokeColor: '#18c7e8',
                strokeOpacity: 0.82,
                strokeWeight: 2,
                clickable: false,
              }}
            />
          ))}

          {isDrawingMode && draftPolygon.length > 0 && (
            <Polygon
              path={draftPolygon}
              options={{
                fillColor: '#e49b24',
                fillOpacity: 0.28,
                strokeColor: '#e49b24',
                strokeWeight: 2.5,
                clickable: false,
              }}
            />
          )}
        </GoogleMap>

        {selectedPatrolPopover && (
          <div
            className="absolute bottom-16 left-3 z-[35] w-72 rounded-2xl border border-c3-border bg-c3-surface/95 p-4 text-c3-text shadow-2xl backdrop-blur-md"
            role="dialog"
            aria-label={`Detalle de unidad ${selectedPatrolPopover.unidad || selectedPatrolPopover.nombre}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <C3ServiceBadge tipo={selectedPatrolPopover.tipoServicio} />
                <h3 className="m-0 mt-2 truncate text-base font-extrabold text-c3-text">
                  {selectedPatrolPopover.unidad || selectedPatrolPopover.nombre}
                </h3>
                <span className="c3-tabular block truncate text-xs text-c3-text-secondary">
                  Placa: {selectedPatrolPopover.placa || 'S/N'} · {selectedPatrolPopover.nombre}
                </span>
              </div>
              <button
                type="button"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-c3-border bg-c3-surface-subtle text-c3-text-muted transition hover:text-c3-text cursor-pointer"
                onClick={() => setSelectedPatrolId(null)}
                aria-label="Cerrar tarjeta de unidad"
              >
                <X size={14} />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-c3-border pt-2.5">
              <C3StatusBadge
                label={selectedPatrolPopover.estado}
                color={
                  selectedPatrolPopover.estado === 'DISPONIBLE'
                    ? 'var(--c3-state-success)'
                    : selectedPatrolPopover.estado === 'EN_SERVICIO'
                      ? 'var(--c3-state-en-route)'
                      : 'var(--c3-state-cancelled)'
                }
              />
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  mapRef.current?.panTo({
                    lat: selectedPatrolPopover.latitud,
                    lng: selectedPatrolPopover.longitud,
                  });
                  mapRef.current?.setZoom(16);
                }}
              >
                <Navigation size={13} aria-hidden="true" /> Centrar
              </button>
            </div>
          </div>
        )}

        {/* Map Controls Strip */}
        <div className="absolute left-3 top-3 z-[25] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              mapRef.current?.panTo(MAP_CENTER_POSITION);
              mapRef.current?.setZoom(14);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-c3-border bg-c3-surface/92 px-3 py-1.5 text-xs font-bold text-c3-text shadow-md backdrop-blur-md transition hover:border-c3-accent cursor-pointer"
            title="Centrar vista en Chaclacayo"
          >
            <Compass size={14} className="text-c3-accent" aria-hidden="true" />
            <span>Chaclacayo</span>
          </button>

          <button
            type="button"
            onClick={() => setClusterPatrols(prev => !prev)}
            aria-pressed={clusterPatrols}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-md transition cursor-pointer',
              clusterPatrols
                ? 'border-c3-accent/60 bg-c3-surface/92 text-c3-text'
                : 'border-c3-border bg-c3-surface/85 text-c3-text-secondary'
            )}
          >
            <Layers size={14} className="text-c3-accent" aria-hidden="true" />
            <span>{clusterPatrols ? 'Agrupación activa' : 'Marcadores individuales'}</span>
          </button>
        </div>

        {/* Admin Quadrant Tools */}
        {isAdmin && (
          <div className="desktop-only absolute bottom-3 right-3 z-[25] flex flex-col items-end gap-2">
            {isDrawingMode && draftPolygon.length >= 1 && (
              <button
                type="button"
                onClick={() => setDraftPolygon(prev => prev.slice(0, -1))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-c3-navy-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
              >
                <Undo2 size={15} aria-hidden="true" /> Deshacer punto ({draftPolygon.length})
              </button>
            )}

            {isDrawingMode && draftPolygon.length >= 3 && (
              <button
                type="button"
                onClick={onPolygonComplete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-c3-success px-3.5 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
              >
                <CheckCircle2 size={16} aria-hidden="true" /> Guardar cuadrante (
                {draftPolygon.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setIsDrawingMode(!isDrawingMode);
                setDraftPolygon([]);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer',
                isDrawingMode ? 'bg-c3-danger' : 'bg-c3-navy-800 border border-white/15'
              )}
            >
              {isDrawingMode ? (
                <>
                  <X size={16} aria-hidden="true" /> Cancelar dibujo
                </>
              ) : (
                <>
                  <MapPinned size={16} aria-hidden="true" /> Dibujar cuadrante
                </>
              )}
            </button>
          </div>
        )}

        {/* Map Legend */}
        <div
          className="absolute bottom-3 left-3 z-[25] flex flex-wrap items-center gap-3 rounded-xl border border-c3-border bg-c3-surface/92 px-3 py-1.5 text-[11px] font-semibold text-c3-text shadow-md backdrop-blur-md"
          aria-label="Leyenda del mapa táctico"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-c3-police" /> Policía
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-c3-health" /> Salud
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-c3-fire" /> Bomberos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-c3-coaction" /> Coacción
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-c3-accent" /> Ruta/Asignada
          </span>
        </div>

        {(colaOperativa.length > 0 || queueQuery || activeKpiFilter) && (
          <TacticalQueuePanel
            colaOperativa={colaOperativa}
            patrulleros={patrullerosFiltrados}
            selectedEmergenciaId={selectedEmergencia?.id ?? null}
            activeKpiFilter={activeKpiFilter}
            queueCollapsed={queueCollapsed}
            queueQuery={queueQuery}
            now={now}
            onToggleCollapse={() => setQueueCollapsed(prev => !prev)}
            onQueueQueryChange={setQueueQuery}
            onClearKpiFilter={() => setActiveKpiFilter(null)}
            onSelectEmergencia={handleSelectEmergencia}
          />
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
        <form onSubmit={handleSaveCuadrante} className="flex flex-col gap-4">
          <div className="form-group">
            <label htmlFor="cuadrante-nombre" className="form-label">
              Nombre del cuadrante
            </label>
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
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setCuadranteDialogOpen(false)}
              disabled={savingCuadrante}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={savingCuadrante || cuadranteNombre.trim().length < 3}
            >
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
