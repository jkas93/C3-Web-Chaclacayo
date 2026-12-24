import { useEffect, useRef, useState } from 'react';
import { useEmergencias } from '../hooks/useEmergencias';
import { useAuth } from '../context/AuthContext';
import { COACCION_COLOR, ESTADOS_EMERGENCIA_SIN_UNIDAD, SERVICIO_CONFIG } from '../types/enums';
import type { TipoEmergencia } from '../types/enums';
import { Transition } from '@headlessui/react';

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

  // Solo emergencias que esperan despacho/atención o tienen coacción activa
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
  const overlayColor = isCoaccion ? COACCION_COLOR : (tipoConfig?.color ?? '#D32F2F');

  useEffect(() => {
    if (hasActiveEmergency) {
      audioRef.current?.play().catch(() => {
        // El navegador puede requerir interacción previa para reproducir audio.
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
        // Ignorar errores de almacenamiento de sesión
      }
      return next;
    });
  };

  return (
    <>
      <audio ref={audioRef} src="/audio/alarm.ogg" loop preload="auto" />

      {/* Overlay parpadeante no bloqueante */}
      <Transition show={hasActiveEmergency}>
        <div
          className="c3-emergency-flash-overlay"
          role="alert"
          aria-live="assertive"
          aria-label={`Nueva emergencia de ${tipoConfig?.label ?? 'servicio'}`}
          style={{ '--flash-color': overlayColor } as React.CSSProperties}
        />
      </Transition>

      {/* Banner superior en el flujo del stage (no tapa sidebar ni SLA) */}
      <Transition show={hasActiveEmergency}>
        <div
          className="c3-emergency-top-banner"
          style={{ '--banner-color': overlayColor } as React.CSSProperties}
          role="status"
        >
          <span>
            {isCoaccion ? '🚨' : (tipoConfig?.emoji ?? '🚨')}{' '}
            {isCoaccion ? 'ALERTA COACCIÓN' : `EMERGENCIA ${tipoConfig?.label?.toUpperCase() ?? ''}`} —{' '}
            {activeEmergencias.length} {activeEmergencias.length === 1 ? 'pendiente' : 'pendientes'}
          </span>
          <button
            type="button"
            onClick={handleSilenciar}
            className="c3-emergency-mute-pill"
            aria-label="Silenciar alarma"
          >
            🔕 Silenciar alarma ({activeEmergencias.length})
          </button>
        </div>
      </Transition>
    </>
  );
};
