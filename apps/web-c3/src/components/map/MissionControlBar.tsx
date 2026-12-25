import { Activity, ArrowUpRight, CarFront, Clock3, Navigation, X } from 'lucide-react';
import type { Emergencia } from '../../types/Emergencia';
import type { Patrullero } from '../../types/Patrullero';
import { SafeRouterLink } from '../ui';

interface MissionControlBarProps {
  emergencia: Emergencia;
  activePatrol: Patrullero | null;
  officialDistanceText?: string;
  officialEtaText?: string;
  elapsedTime: string;
  safeAudioUrl: string | null;
  onClose: () => void;
}

export const MissionControlBar = ({
  emergencia,
  activePatrol,
  officialDistanceText,
  officialEtaText,
  elapsedTime,
  safeAudioUrl,
  onClose,
}: MissionControlBarProps) => {
  return (
    <div className="c3-mission-bar flex flex-wrap items-center justify-between gap-3 rounded-xl border border-c3-border-strong bg-c3-navy-900 px-4 py-3 text-white shadow-md">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-c3-accent">
            Misión Táctica Activa
          </div>
          <div className="text-sm font-bold text-white">
            {emergencia.vecinoNombre || emergencia.vecinoDni || 'Vecino Desconocido'}
          </div>
        </div>

        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Estado
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
            <Activity size={14} className="text-c3-accent" aria-hidden="true" />
            {emergencia.estado}
          </span>
        </div>

        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Unidad asignada
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
            <CarFront size={14} className="text-c3-accent" aria-hidden="true" />
            {activePatrol ? activePatrol.nombre : 'Sin asignar'}
          </span>
        </div>

        {officialDistanceText && (
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Distancia
            </span>
            <span className="c3-tabular inline-flex items-center gap-1 text-xs font-bold text-white">
              <Navigation size={14} className="text-c3-accent" aria-hidden="true" />
              {officialDistanceText}
            </span>
          </div>
        )}

        {officialEtaText && (
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              ETA
            </span>
            <span className="c3-tabular inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
              <Clock3 size={14} aria-hidden="true" />
              {officialEtaText}
            </span>
          </div>
        )}

        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
            Reportado
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-100">
            <Clock3 size={14} aria-hidden="true" />
            {elapsedTime}
          </span>
        </div>

        {safeAudioUrl && (
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Evidencia SOS
            </span>
            <audio src={safeAudioUrl} controls className="h-6 max-w-[180px]" />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SafeRouterLink
          to={`/emergencias?incidente=${encodeURIComponent(emergencia.id)}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-c3-accent/40 bg-c3-accent/20 px-3 py-1.5 text-xs font-bold text-white no-underline transition hover:bg-c3-accent/30"
        >
          <span>Gestionar</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </SafeRouterLink>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 cursor-pointer"
          aria-label="Cerrar panel de misión"
        >
          <X size={16} aria-hidden="true" />
          <span>Cerrar panel</span>
        </button>
      </div>
    </div>
  );
};
