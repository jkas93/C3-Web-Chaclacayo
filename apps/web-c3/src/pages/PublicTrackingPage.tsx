import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useJsApiLoader, GoogleMap } from '@react-google-maps/api';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';
import { CustomAdvancedMarker } from '../components/CustomAdvancedMarker';
import { getUnidadIcon } from '../utils/MapMarkerUtils';
import { EstadoPatrullero } from '../types/enums';
import type { TipoServicio } from '../types/enums';
import {
  GOOGLE_MAPS_API_KEY,
  GOOGLE_MAPS_LIBRARIES,
  GOOGLE_MAPS_MAP_ID,
  MAP_CENTER_POSITION,
} from '../core/mapsConfig';

const mapContainerStyle = {
  height: '100vh',
  width: '100%',
};

const options: google.maps.MapOptions = {
  disableDefaultUI: true,
  zoomControl: true,
  mapId: GOOGLE_MAPS_MAP_ID,
};

interface UnidadPublica {
  id: string;
  tipoServicio: TipoServicio;
  estado: string;
  latitud: number;
  longitud: number;
  ultimaActualizacion: number;
}

const obtenerUnidadesPublicas = httpsCallable<
  { token: string },
  { unidades: UnidadPublica[]; expiresAtMs: number }
>(functions, 'obtenerUnidadesPublicas');

const PublicTrackingMap = ({ unidades }: { unidades: UnidadPublica[] }) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });

  if (!GOOGLE_MAPS_API_KEY || loadError) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', color: 'white', padding: '2rem', textAlign: 'center' }}>
        No se pudo cargar el mapa público. Verifique la conexión o la clave de Google Maps.
      </div>
    );
  }
  if (!isLoaded) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', color: 'white' }}>
        Cargando mapa público...
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      options={options}
      center={MAP_CENTER_POSITION}
      zoom={15}
    >
      {unidades.map((p) => {
        const isActive = p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO;
        const iconData = getUnidadIcon(p.tipoServicio, isActive, false);

        return (
          <CustomAdvancedMarker
            key={p.id}
            position={{ lat: p.latitud, lng: p.longitud }}
            iconData={iconData}
            zIndex={50}
          />
        );
      })}
    </GoogleMap>
  );
};

export const PublicTrackingPage = () => {
  const { token } = useParams<{ token: string }>();
  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);
  const [loadingToken, setLoadingToken] = useState(true);
  const [patrulleros, setPatrulleros] = useState<UnidadPublica[]>([]);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let intervalId: number | undefined;

    const cargarUnidades = async () => {
      if (!token) {
        if (active) {
          setIsValidToken(false);
          setLoadingToken(false);
        }
        return;
      }
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await obtenerUnidadesPublicas({ token });
        if (!active) return;
        setPatrulleros(result.data.unidades);
        setIsValidToken(true);
      } catch {
        if (active) {
          setIsValidToken(false);
          if (intervalId !== undefined) {
            window.clearInterval(intervalId);
            intervalId = undefined;
          }
        }
      } finally {
        inFlight = false;
        if (active) setLoadingToken(false);
      }
    };

    void cargarUnidades();
    intervalId = window.setInterval(() => {
      void cargarUnidades();
    }, 10_000);

    return () => {
      active = false;
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [token]);

  const patrullerosFiltrados = patrulleros.filter(
    p => Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
  );

  if (loadingToken) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', color: 'white', fontFamily: 'sans-serif' }}>
        <h2>Verificando enlace...</h2>
      </div>
    );
  }

  if (!isValidToken) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', color: 'white', fontFamily: 'sans-serif', textAlign: 'center', padding: '1.5rem' }}>
        <h1 style={{ fontSize: '3rem', margin: '0' }}>⚠️</h1>
        <h2>Enlace no válido o expirado</h2>
        <p style={{ color: '#94a3b8' }}>El enlace público de seguimiento al que intentas acceder ya no se encuentra disponible.</p>
      </div>
    );
  }

  return (
    <div style={{ height: '100vh', width: '100vw', position: 'relative' }}>
      <div style={{
        position: 'absolute',
        top: '24px',
        left: '24px',
        zIndex: 10,
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(12px)',
        padding: '16px 24px',
        borderRadius: '16px',
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        color: 'white',
        fontFamily: 'system-ui, sans-serif'
      }}>
        <div style={{ width: '48px', height: '48px', backgroundColor: '#00BFFF', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px' }}>
          🛡️
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 'bold' }}>Rastreo Público de Seguridad</h1>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#94a3b8' }}>Municipalidad de Chaclacayo - En Vivo</p>
        </div>
      </div>

      <PublicTrackingMap unidades={patrullerosFiltrados} />
      
      {/* Footer / Leyenda */}
      <div style={{
        position: 'absolute',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10,
        backgroundColor: 'rgba(255,255,255,0.95)',
        backdropFilter: 'blur(8px)',
        padding: '8px 24px',
        borderRadius: '30px',
        boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
        display: 'flex',
        gap: '24px',
        fontFamily: 'system-ui, sans-serif',
        fontSize: '0.85rem',
        fontWeight: 600,
        color: '#334155'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2rem' }}>🚔</span> Policía/Serenazgo
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2rem' }}>🚑</span> Salud
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '1.2rem' }}>🚒</span> Bomberos
        </div>
      </div>
    </div>
  );
};
