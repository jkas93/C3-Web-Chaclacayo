import { CarFront, Clock3, FileText, MapPin, UserRound, Volume2 } from 'lucide-react';
import type { Emergencia } from '../../types/Emergencia';
import {
  C3DetailDrawer,
  C3ServiceBadge,
  C3StatusBadge,
  formatDurationSeconds,
  getEstadoColor,
} from '../ui';
import { extractSafeMediaUrls } from '../../core/urlUtils';
import { formatTime } from './historialUtils';

interface HistorialDetailDrawerProps {
  emergencia: Emergencia | null;
  patrullaNombre: string;
  onClose: () => void;
}

export const HistorialDetailDrawer = ({
  emergencia,
  patrullaNombre,
  onClose,
}: HistorialDetailDrawerProps) => {
  if (!emergencia) return null;

  const audioUrls = extractSafeMediaUrls(
    emergencia.audioUrl,
    emergencia.evidenciasAudioUrls,
    emergencia.evidenciasAudioUrlsCsv
  );
  const despachoSeg =
    emergencia.horaAsignacionMs && emergencia.timestampMs
      ? Math.round((emergencia.horaAsignacionMs - emergencia.timestampMs) / 1000)
      : 0;
  const llegadaSeg =
    emergencia.horaLlegadaMs && emergencia.horaAsignacionMs
      ? Math.round((emergencia.horaLlegadaMs - emergencia.horaAsignacionMs) / 1000)
      : 0;
  const totalSeg =
    emergencia.horaCierreMs && emergencia.timestampMs
      ? Math.round((emergencia.horaCierreMs - emergencia.timestampMs) / 1000)
      : 0;

  return (
    <C3DetailDrawer
      open={Boolean(emergencia)}
      onClose={onClose}
      title={emergencia.vecinoNombre || 'Detalle de Emergencia Histórica'}
      subtitle={`ID: ${emergencia.id}`}
      headerBadge={
        <>
          <C3ServiceBadge tipo={emergencia.tipo} />
          <C3StatusBadge label={emergencia.estado} color={getEstadoColor(emergencia.estado)} />
        </>
      }
    >
      <div className="space-y-4 text-xs">
        <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <UserRound size={13} aria-hidden="true" /> Participantes y Ubicación
          </h3>
          <div className="grid grid-cols-1 gap-2">
            <div>
              <span className="block text-c3-text-muted">Vecino</span>
              <strong className="text-sm text-c3-text">
                {emergencia.vecinoNombre
                  ? `${emergencia.vecinoNombre}${emergencia.vecinoDni ? ` (DNI ${emergencia.vecinoDni})` : ''}`
                  : emergencia.vecinoId || '—'}
              </strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">Patrulla Asignada</span>
              <strong className="inline-flex items-center gap-1 text-sm text-c3-text">
                <CarFront size={13} className="text-c3-accent" aria-hidden="true" />
                {patrullaNombre}
              </strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">Coordenadas registradas</span>
              <span className="c3-tabular inline-flex items-center gap-1 font-mono text-c3-text">
                <MapPin size={12} className="text-c3-accent" aria-hidden="true" />
                {Number.isFinite(emergencia.latitud) && Number.isFinite(emergencia.longitud)
                  ? `${emergencia.latitud.toFixed(6)}, ${emergencia.longitud.toFixed(6)}`
                  : 'Sin GPS'}
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2.5 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Clock3 size={13} aria-hidden="true" /> Tiempos y Métricas SLA
          </h3>
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-c3-border bg-c3-surface p-2.5 text-center">
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Despacho
              </span>
              <strong className="c3-tabular text-sm text-c3-success">
                {formatDurationSeconds(despachoSeg)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Traslado
              </span>
              <strong className="c3-tabular text-sm text-c3-info">
                {formatDurationSeconds(llegadaSeg)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-c3-text-muted">
                Ciclo total
              </span>
              <strong className="c3-tabular text-sm text-c3-text">
                {formatDurationSeconds(totalSeg)}
              </strong>
            </div>
          </div>
          <ol className="m-0 list-none space-y-2 p-0 pt-1">
            <li className="flex justify-between gap-2">
              <span className="text-c3-text-secondary">Reportado</span>
              <span className="c3-tabular font-mono text-c3-text">
                {formatTime(emergencia.timestampMs)}
              </span>
            </li>
            {emergencia.horaAsignacionMs && (
              <li className="flex justify-between gap-2">
                <span className="text-c3-text-secondary">Asignado</span>
                <span className="c3-tabular font-mono text-c3-text">
                  {formatTime(emergencia.horaAsignacionMs)}
                </span>
              </li>
            )}
            {emergencia.horaLlegadaMs && (
              <li className="flex justify-between gap-2">
                <span className="text-c3-text-secondary">En sitio</span>
                <span className="c3-tabular font-mono text-c3-text">
                  {formatTime(emergencia.horaLlegadaMs)}
                </span>
              </li>
            )}
            {emergencia.horaEscalamientoMs && (
              <li className="flex justify-between gap-2">
                <span className="text-c3-text-secondary">Escalado</span>
                <span className="c3-tabular font-mono text-c3-text">
                  {formatTime(emergencia.horaEscalamientoMs)}
                </span>
              </li>
            )}
            {emergencia.horaCierreMs && (
              <li className="flex justify-between gap-2">
                <span className="text-c3-text-secondary">Cerrado</span>
                <span className="c3-tabular font-mono text-c3-text">
                  {formatTime(emergencia.horaCierreMs)}
                </span>
              </li>
            )}
          </ol>
        </section>

        {(emergencia.motivoCierre || emergencia.motivoEscalamiento || audioUrls.length > 0) && (
          <section className="space-y-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
            <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
              <FileText size={13} aria-hidden="true" /> Auditoría y Evidencia
            </h3>
            {emergencia.motivoEscalamiento && (
              <p className="m-0 text-c3-text">
                <strong>Escalamiento:</strong> {emergencia.motivoEscalamiento}
              </p>
            )}
            {emergencia.motivoCierre && (
              <p className="m-0 text-c3-text">
                <strong>Cierre{emergencia.esFalsaAlarma ? ' (Falsa alarma)' : ''}:</strong>{' '}
                {emergencia.motivoCierre}
              </p>
            )}
            {audioUrls.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {audioUrls.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="c3-audio-link inline-flex items-center gap-1.5 font-bold"
                  >
                    <Volume2 size={14} aria-hidden="true" />{' '}
                    {audioUrls.length === 1
                      ? 'Escuchar audio guardado'
                      : `Escuchar audio ${idx + 1} guardado`}
                  </a>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </C3DetailDrawer>
  );
};
