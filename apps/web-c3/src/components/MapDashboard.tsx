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
import { useNowTick } from '../hooks/useNowTick';
import { useCuadrantes } from '../hooks/useCuadrantes';
import { useDespachoTracking } from '../data/store/realtimeSubscriptions';
import { useAuth } from '../context/AuthContext';
import {
  EstadoEmergencia,
  EstadoPatrullero,
  ESTADOS_EMERGENCIA_ACTIVOS,
  ESTADOS_EMERGENCIA_TERMINALES,
} from '../types/enums';
import { AlertaCoaccion } from './AlertaCoaccion';
import type { Emergencia } from '../types/Emergencia';
import { MapPinned } from 'lucide-react';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_LIBRARIES,
  GOOGLE_MAPS_MAP_ID,
  MAP_CENTER_POSITION,
  decodePolyline,
} from '../core/mapsConfig';
import { extractSafeMediaUrls } from '../core/urlUtils';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import { getEmergenciaIcon } from '../utils/MapMarkerUtils';
import { CustomAdvancedMarker } from './CustomAdvancedMarker';
import { TacticalQueuePanel } from './map/TacticalQueuePanel';
import { MissionControlBar } from './map/MissionControlBar';
import { PatrolClusterLayer } from './map/PatrolClusterLayer';
import { PatrolPopoverCard } from './map/PatrolPopoverCard';
import { MapKpiStrip } from './map/MapKpiStrip';
import { MapControlsOverlay } from './map/MapControlsOverlay';
import { CuadranteDialog } from './map/CuadranteDialog';

const mapContainerStyle = {
  height: '100%',
  width: '100%',
};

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

interface MapDashboardProps {
  initialIncidenteId?: string | null;
  onDismissInitialIncidente?: () => void;
}

const MapDashboardInner = ({
  initialIncidenteId = null,
  onDismissInitialIncidente,
}: MapDashboardProps) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  const { rol, isAdmin } = useAuth();
  const { emergencias, error: emergenciasError } = useEmergencias(rol);
  const { patrulleros, error: patrullerosError } = usePatrulleros(rol);
  const now = useNowTick(30_000);

  const [selectedEmergenciaId, setSelectedEmergenciaId] = useState<string | null>(null);
  const [dismissedInitialId, setDismissedInitialId] = useState<string | null>(null);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(
    null
  );
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [shouldFetchDirections, setShouldFetchDirections] = useState(false);
  const [mapsAuthFailed, setMapsAuthFailed] = useState(false);

  const [activeKpiFilter, setActiveKpiFilter] = useState<string | null>(null);
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const [queueQuery, setQueueQuery] = useState('');
  const [selectedPatrolId, setSelectedPatrolId] = useState<string | null>(null);
  const [clusterPatrols, setClusterPatrols] = useState(true);
  const [hideOfflinePatrols, setHideOfflinePatrols] = useState(false);
  const [mapInstance, setMapInstance] = useState<google.maps.Map | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(
    () => document.documentElement.dataset.theme === 'dark'
  );

  const effectiveSelectedEmergenciaId =
    selectedEmergenciaId ??
    (initialIncidenteId && initialIncidenteId !== dismissedInitialId
      ? initialIncidenteId
      : null);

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

  const despachoTracking = useDespachoTracking(effectiveSelectedEmergenciaId);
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

  const emergenciasActivasFiltradas = useMemo(
    () =>
      emergencias.filter(e => {
        if (ESTADOS_EMERGENCIA_TERMINALES.includes(e.estado)) {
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

  const emergenciasFiltradas = useMemo(
    () =>
      emergenciasActivasFiltradas.filter(
        e => Number.isFinite(e.latitud) && Number.isFinite(e.longitud)
      ),
    [emergenciasActivasFiltradas]
  );

  const patrullerosFiltrados = useMemo(
    () =>
      patrulleros.filter(p => Number.isFinite(p.latitud) && Number.isFinite(p.longitud)),
    [patrulleros]
  );

  const patrullerosVisibles = useMemo(
    () =>
      hideOfflinePatrols
        ? patrullerosFiltrados.filter(p => p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO)
        : patrullerosFiltrados,
    [patrullerosFiltrados, hideOfflinePatrols]
  );

  const {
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
  } = useCuadrantes(patrullerosFiltrados);

  const selectedPatrolPopover = useMemo(
    () => patrullerosFiltrados.find(p => p.uid === selectedPatrolId) ?? null,
    [patrullerosFiltrados, selectedPatrolId]
  );

  const colaOperativa = useMemo(() => {
    const term = queueQuery.trim().toLowerCase();
    return emergenciasActivasFiltradas.filter(e => {
      if (!term) return true;
      return (
        e.tipo.toLowerCase().includes(term) ||
        e.estado.toLowerCase().includes(term) ||
        (e.vecinoNombre?.toLowerCase().includes(term) ?? false) ||
        e.id.toLowerCase().includes(term)
      );
    });
  }, [emergenciasActivasFiltradas, queueQuery]);

  const selectedEmergencia = useMemo(
    () =>
      effectiveSelectedEmergenciaId
        ? emergencias.find(e => e.id === effectiveSelectedEmergenciaId) ?? null
        : null,
    [emergencias, effectiveSelectedEmergenciaId]
  );

  const mapRef = useRef<google.maps.Map | null>(null);
  const onMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    setMapInstance(map);
  }, []);

  const pannedInitialRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      !initialIncidenteId ||
      initialIncidenteId === dismissedInitialId ||
      !mapInstance ||
      !selectedEmergencia ||
      selectedEmergencia.id !== initialIncidenteId ||
      pannedInitialRef.current === initialIncidenteId
    ) {
      return;
    }
    const lat = selectedEmergencia.latitudActual ?? selectedEmergencia.latitud;
    const lng = selectedEmergencia.longitudActual ?? selectedEmergencia.longitud;
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      pannedInitialRef.current = initialIncidenteId;
      mapInstance.panTo({ lat, lng });
      mapInstance.setZoom(16);
    }
  }, [initialIncidenteId, dismissedInitialId, mapInstance, selectedEmergencia]);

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
        .filter(e => ESTADOS_EMERGENCIA_ACTIVOS.includes(e.estado))
        .map(e => e.id)
    );

    const newIds = [...currentActiveIds].filter(id => !prevEmergenciaIdsRef.current.has(id));

    if (newIds.length > 0 && prevEmergenciaIdsRef.current.size > 0) {
      const newEmergencia = emergencias.find(e => e.id === newIds[0]);
      if (newEmergencia) {
        setSelectedEmergenciaId(newEmergencia.id);
        setDirectionsResponse(null);
        setRouteInfo(null);

        if (
          Number.isFinite(newEmergencia.latitud) &&
          Number.isFinite(newEmergencia.longitud)
        ) {
          setShouldFetchDirections(true);
          if (mapRef.current) {
            mapRef.current.panTo({ lat: newEmergencia.latitud, lng: newEmergencia.longitud });
            mapRef.current.setZoom(16);
          }
        } else {
          setShouldFetchDirections(false);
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

  const hasSelectedGps = Boolean(
    selectedEmergencia &&
      Number.isFinite(selectedEmergencia.latitudActual ?? selectedEmergencia.latitud) &&
      Number.isFinite(selectedEmergencia.longitudActual ?? selectedEmergencia.longitud)
  );

  useEffect(() => {
    if (!selectedEmergencia || !hasSelectedGps || !activePatrol || backendRoutePath.length >= 2) {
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
  }, [selectedEmergencia, hasSelectedGps, activePatrol, backendRoutePath.length, now]);

  const handleSelectEmergencia = useCallback((e: Emergencia) => {
    setSelectedEmergenciaId(e.id);
    setDirectionsResponse(null);
    setRouteInfo(null);
    lastRouteInputRef.current = null;

    const targetLat = e.latitudActual ?? e.latitud;
    const targetLng = e.longitudActual ?? e.longitud;
    if (Number.isFinite(targetLat) && Number.isFinite(targetLng)) {
      setShouldFetchDirections(true);
      if (mapRef.current) {
        mapRef.current.panTo({ lat: targetLat, lng: targetLng });
        mapRef.current.setZoom(16);
      }
    } else {
      setShouldFetchDirections(false);
    }
  }, []);

  const handleCloseMission = useCallback(() => {
    setSelectedEmergenciaId(null);
    if (initialIncidenteId) {
      setDismissedInitialId(initialIncidenteId);
      onDismissInitialIncidente?.();
    }
    setDirectionsResponse(null);
    setRouteInfo(null);
    setShouldFetchDirections(false);
    lastRouteInputRef.current = null;

    if (mapRef.current) {
      mapRef.current.panTo(MAP_CENTER_POSITION);
      mapRef.current.setZoom(15);
    }
  }, [initialIncidenteId, onDismissInitialIncidente]);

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

  const safeAudioUrl = useMemo(() => {
    if (!selectedEmergencia) return null;
    return (
      extractSafeMediaUrls(
        selectedEmergencia.audioUrl,
        selectedEmergencia.evidenciasAudioUrls,
        selectedEmergencia.evidenciasAudioUrlsCsv
      )[0] ?? null
    );
  }, [selectedEmergencia]);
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

      <MapKpiStrip
        stats={stats}
        activeKpiFilter={activeKpiFilter}
        onSelectFilter={key => {
          if (key === null) {
            setActiveKpiFilter(null);
          } else {
            setActiveKpiFilter(prev => (prev === key ? null : key));
          }
        }}
      />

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

      {hasCoaccion && <AlertaCoaccion playSound={false} />}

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
            hasSelectedGps &&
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
            patrulleros={patrullerosVisibles}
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
          <PatrolPopoverCard
            patrol={selectedPatrolPopover}
            onClose={() => setSelectedPatrolId(null)}
            onCenter={patrol => {
              mapRef.current?.panTo({
                lat: patrol.latitud,
                lng: patrol.longitud,
              });
              mapRef.current?.setZoom(16);
            }}
          />
        )}

        <MapControlsOverlay
          isAdmin={isAdmin}
          clusterPatrols={clusterPatrols}
          hideOfflinePatrols={hideOfflinePatrols}
          isDrawingMode={isDrawingMode}
          draftPointsCount={draftPolygon.length}
          onCenterDistrict={() => {
            mapRef.current?.panTo(MAP_CENTER_POSITION);
            mapRef.current?.setZoom(14);
          }}
          onToggleCluster={() => setClusterPatrols(prev => !prev)}
          onToggleHideOffline={() => setHideOfflinePatrols(prev => !prev)}
          onUndoPoint={() => setDraftPolygon(prev => prev.slice(0, -1))}
          onCompletePolygon={onPolygonComplete}
          onToggleDrawMode={() => {
            setIsDrawingMode(!isDrawingMode);
            setDraftPolygon([]);
          }}
        />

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

      <CuadranteDialog
        open={cuadranteDialogOpen}
        cuadranteNombre={cuadranteNombre}
        savingCuadrante={savingCuadrante}
        onChangeNombre={setCuadranteNombre}
        onClose={() => {
          if (!savingCuadrante) setCuadranteDialogOpen(false);
        }}
        onSubmit={handleSaveCuadrante}
      />
    </div>
  );
};

export const MapDashboard = memo(
  ({ initialIncidenteId = null, onDismissInitialIncidente }: MapDashboardProps) => (
    <MapsErrorBoundary>
      <MapDashboardInner
        initialIncidenteId={initialIncidenteId}
        onDismissInitialIncidente={onDismissInitialIncidente}
      />
    </MapsErrorBoundary>
  )
);
