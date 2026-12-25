import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useJsApiLoader, GoogleMap } from '@react-google-maps/api';
import { httpsCallable } from 'firebase/functions';
import { AlertTriangle, Ambulance, Flame, PhoneCall, RefreshCw, ShieldCheck } from 'lucide-react';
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
      <div className="flex h-screen items-center justify-center bg-[#07111f] p-8 text-center text-white">
        No se pudo cargar el mapa público. Verifique la conexión o la clave de Google Maps.
      </div>
    );
  }
  if (!isLoaded) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#07111f] text-white">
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
      {unidades.map(p => {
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
  const [lastUpdatedMs, setLastUpdatedMs] = useState<number | null>(null);

  const cargarUnidades = useCallback(async () => {
    if (!token) {
      setIsValidToken(false);
      setLoadingToken(false);
      return false;
    }
    try {
      const result = await obtenerUnidadesPublicas({ token });
      setPatrulleros(result.data.unidades);
      setIsValidToken(true);
      setLastUpdatedMs(Date.now());
      return true;
    } catch {
      setIsValidToken(false);
      return false;
    } finally {
      setLoadingToken(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let intervalId: number | undefined;

    const poll = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      const ok = await cargarUnidades();
      inFlight = false;
      if (active && !ok && intervalId !== undefined) {
        window.clearInterval(intervalId);
        intervalId = undefined;
      }
    };

    void poll();
    intervalId = window.setInterval(() => {
      void poll();
    }, 10_000);

    return () => {
      active = false;
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [cargarUnidades]);

  const patrullerosFiltrados = patrulleros.filter(
    p => Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
  );
  const activeCount = patrullerosFiltrados.filter(
    p => p.estado !== EstadoPatrullero.FUERA_DE_SERVICIO
  ).length;

  if (loadingToken) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#07111f] text-white">
        <img src="/c3_logo.svg" alt="C3 Chaclacayo" className="h-14 w-14" />
        <h2 className="m-0 text-lg font-bold">Verificando enlace...</h2>
      </div>
    );
  }

  if (!isValidToken) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-[#07111f] p-6 text-center text-white">
        <AlertTriangle size={48} color="#e49b24" aria-hidden="true" />
        <h2 className="m-0 text-xl font-bold">Enlace no válido o expirado</h2>
        <p className="m-0 max-w-md text-sm text-slate-300">
          El enlace público de seguimiento al que intentas acceder ya no se encuentra disponible.
        </p>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            setLoadingToken(true);
            void cargarUnidades();
          }}
        >
          <RefreshCw size={16} aria-hidden="true" /> Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden font-sans">
      <header className="c3-public-header absolute left-4 right-4 top-4 z-20 mx-auto flex max-w-4xl items-center gap-3 rounded-2xl border border-white/15 bg-c3-navy-900/90 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
        <img src="/c3_logo.svg" alt="C3 Chaclacayo" className="h-11 w-11 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-base font-extrabold text-white">
            Rastreo Público de Seguridad
          </h1>
          <p className="m-0 mt-0.5 truncate text-xs text-sky-200/80">
            C3 Chaclacayo · En Vivo
            {lastUpdatedMs && (
              <span className="c3-tabular">
                {' '}
                · Actualizado{' '}
                {new Date(lastUpdatedMs).toLocaleTimeString('es-PE', { timeZone: 'America/Lima' })}
              </span>
            )}
          </p>
        </div>
        <span className="c3-tabular whitespace-nowrap rounded-full border border-c3-accent/40 bg-c3-accent/15 px-3 py-1 text-xs font-extrabold text-sky-100">
          {activeCount} activa{activeCount === 1 ? '' : 's'}
        </span>
      </header>

      <PublicTrackingMap unidades={patrullerosFiltrados} />

      <footer className="c3-public-footer absolute bottom-4 left-4 right-4 z-20 mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-c3-navy-900/90 px-4 py-2.5 text-xs text-white shadow-2xl backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck size={16} color="#1b5daa" aria-hidden="true" /> Policía / Serenazgo
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Ambulance size={16} color="#0f8b8d" aria-hidden="true" /> Salud SAMU
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Flame size={16} color="#e56a1c" aria-hidden="true" /> Bomberos
          </span>
        </div>
        <div className="flex items-center gap-2" aria-label="Líneas directas de emergencia">
          <a
            href="tel:105"
            className="inline-flex items-center gap-1 rounded-full bg-c3-police px-2.5 py-1 text-[11px] font-bold text-white no-underline transition hover:brightness-110"
          >
            <PhoneCall size={12} aria-hidden="true" /> 105
          </a>
          <a
            href="tel:106"
            className="inline-flex items-center gap-1 rounded-full bg-c3-health px-2.5 py-1 text-[11px] font-bold text-white no-underline transition hover:brightness-110"
          >
            <PhoneCall size={12} aria-hidden="true" /> 106
          </a>
          <a
            href="tel:116"
            className="inline-flex items-center gap-1 rounded-full bg-c3-fire px-2.5 py-1 text-[11px] font-bold text-white no-underline transition hover:brightness-110"
          >
            <PhoneCall size={12} aria-hidden="true" /> 116
          </a>
        </div>
      </footer>
    </div>
  );
};
