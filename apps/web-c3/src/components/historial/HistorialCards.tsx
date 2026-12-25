import { CarFront, Clock3, Eye, UserRound, Volume2 } from 'lucide-react';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import {
  C3ServiceBadge,
  C3StatusBadge,
  formatDurationSeconds,
  getEstadoColor,
} from '../ui';
import { extractSafeMediaUrls } from '../../core/urlUtils';
import { formatTime } from './historialUtils';

interface HistorialCardsProps {
  emergencias: Emergencia[];
  patrulleros: Patrullero[];
  onSelectDetail: (emergencia: Emergencia) => void;
}

export const HistorialCards = ({
  emergencias,
  patrulleros,
  onSelectDetail,
}: HistorialCardsProps) => {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {emergencias.map(e => {
        const patInfo = patrulleros.find(p => p.uid === e.patrullaAsignadaId);
        const patDisplay = patInfo ? patInfo.nombre : e.patrullaAsignadaId || '—';
        const vecinoDisplay = e.vecinoNombre
          ? `${e.vecinoNombre}${e.vecinoDni ? ` (${e.vecinoDni})` : ''}`
          : e.vecinoId?.substring(0, 10) || '—';
        const audioUrls = extractSafeMediaUrls(
          e.audioUrl,
          e.evidenciasAudioUrls,
          e.evidenciasAudioUrlsCsv
        );
        const despachoSeg =
          e.horaAsignacionMs && e.timestampMs
            ? Math.round((e.horaAsignacionMs - e.timestampMs) / 1000)
            : 0;

        return (
          <article
            key={e.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs transition hover:shadow-md"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <C3ServiceBadge tipo={e.tipo} />
                <C3StatusBadge label={e.estado} color={getEstadoColor(e.estado)} />
              </div>

              <div>
                <div className="c3-tabular text-xs font-bold text-c3-text">
                  {formatTime(e.timestampMs)}
                </div>
                <div className="c3-tabular font-mono text-[11px] text-c3-text-muted">
                  ID #{e.id.substring(0, 8)}...
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl bg-c3-surface-subtle p-3 text-xs">
                <div className="flex items-center gap-1.5 text-c3-text">
                  <UserRound size={13} className="shrink-0 text-c3-text-muted" aria-hidden="true" />
                  <span className="truncate font-semibold">{vecinoDisplay}</span>
                </div>
                <div className="flex items-center gap-1.5 text-c3-text-secondary">
                  <CarFront size={13} className="shrink-0 text-c3-accent" aria-hidden="true" />
                  <span className="truncate">Patrulla: {patDisplay}</span>
                </div>
                {despachoSeg > 0 && (
                  <div className="flex items-center gap-1.5 text-c3-success font-semibold">
                    <Clock3 size={12} className="shrink-0" aria-hidden="true" />
                    <span className="c3-tabular">
                      Despacho: {formatDurationSeconds(despachoSeg)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-c3-border pt-2.5">
              {audioUrls.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {audioUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="c3-audio-link inline-flex items-center gap-1 text-xs"
                    >
                      <Volume2 size={14} aria-hidden="true" />{' '}
                      {audioUrls.length === 1 ? 'Escuchar' : `Audio ${idx + 1}`}
                    </a>
                  ))}
                </div>
              ) : (
                <span className="text-xs text-c3-text-muted">Sin audio</span>
              )}

              <button
                type="button"
                onClick={() => onSelectDetail(e)}
                className="btn btn--ghost btn--sm"
              >
                <Eye size={13} aria-hidden="true" /> Ver ficha
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
};
