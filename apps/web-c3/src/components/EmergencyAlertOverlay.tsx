import { useEffect, useRef, useState } from 'react';
import { useEmergencias } from '../hooks/useEmergencias';
import { useAuth } from '../context/AuthContext';
import { ESTADOS_EMERGENCIA_SIN_UNIDAD, SERVICIO_CONFIG } from '../types/enums';
import type { TipoEmergencia } from '../types/enums';
import { Transition } from '@headlessui/react';
import { ShieldAlert, Siren, VolumeX } from 'lucide-react';

const ACK_STORAGE_KEY = 'c3_acknowledged_alerts_v1';

function loadAcknowledgedKeys(): Set<string> {
  try {
    const raw = sessionStorage.getItem(ACK_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export const EmergencyAlertOverlay = () => {
  const { rol } = useAuth();
  const { emergencias } = useEmergencias(rol);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [acknowledgedKeys, setAcknowledgedKeys] = useState<Set<string>>(loadAcknowledgedKeys);

  const activeEmergencias = emergencias.filter(e => {
    const esSinUnidad = ESTADOS_EMERGENCIA_SIN_UNIDAD.includes(e.estado);
    const esCoaccionActiva = (e.esCoaccion === true || e.estado === 'COACCION')
      && e.estado !== 'RESUELTA' && e.estado !== 'CANCELADA';
    if (!esSinUnidad && !esCoaccionActiva) return false;
    return !acknowledgedKeys.has(`${e.id}:${e.estado}`);
  });
  const hasActiveEmergency = activeEmergencias.length > 0;

  const latestEmergencia = hasActiveEmergency ? activeEmergencias[0] : null;
  const tipoConfig = latestEmergencia
    ? SERVICIO_CONFIG[latestEmergencia.tipo as TipoEmergencia]
    : null;

  const isCoaccion = latestEmergencia?.esCoaccion === true || latestEmergencia?.estado === 'COACCION';
  const overlayColor = isCoaccion ? 'var(--c3-coaction-dark)' : (tipoConfig?.color ?? 'var(--c3-danger-dark)');

  useEffect(() => {
    if (hasActiveEmergency) {
      audioRef.current?.play().catch(() => {
        // Browser may require user interaction prior to autoplay.
      });
    } else if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [hasActiveEmergency]);

  const handleSilenciar = () => {
    setAcknowledgedKeys(previous => {
      const next = new Set(previous);
      activeEmergencias.forEach(e => next.add(`${e.id}:${e.estado}`));
      try {
        sessionStorage.setItem(ACK_STORAGE_KEY, JSON.stringify([...next].slice(-100)));
      } catch {
        // Ignore session storage errors
      }
      return next;
    });
  };

  return (
    <>
      <audio ref={audioRef} src="/audio/alarm.ogg" loop preload="auto" />

      <Transition show={hasActiveEmergency}>
        <div
          className="c3-emergency-flash-overlay"
          role="alert"
          aria-live="assertive"
          aria-label={`Nueva emergencia de ${tipoConfig?.label ?? 'servicio'}`}
          style={{ '--flash-color': isCoaccion ? 'rgba(122, 61, 184, 0.72)' : 'rgba(217, 45, 60, 0.65)' } as React.CSSProperties}
        />
      </Transition>

      <Transition show={hasActiveEmergency}>
        <div
          className="c3-emergency-top-banner"
          style={{ '--banner-color': overlayColor } as React.CSSProperties}
          role="status"
        >
          <span className="c3-emergency-top-banner__label">
            {isCoaccion ? <ShieldAlert size={18} aria-hidden="true" /> : <Siren size={18} aria-hidden="true" />}
            <strong>
              {isCoaccion ? 'ALERTA SILENCIOSA COACCIÓN' : `EMERGENCIA ${(tipoConfig?.label ?? '').toUpperCase()}`}
            </strong>
            <span className="c3-tabular">
              — {activeEmergencias.length} {activeEmergencias.length === 1 ? 'pendiente' : 'pendientes'}
            </span>
          </span>
          <button
            type="button"
            onClick={handleSilenciar}
            className="c3-emergency-mute-pill"
            aria-label="Silenciar alarma"
          >
            <VolumeX size={15} aria-hidden="true" />
            <span>Silenciar alarma ({activeEmergencias.length})</span>
          </button>
        </div>
      </Transition>
    </>
  );
};
