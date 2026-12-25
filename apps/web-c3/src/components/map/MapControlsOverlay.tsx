import { CheckCircle2, Compass, EyeOff, Layers, MapPinned, Undo2, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MapControlsOverlayProps {
  isAdmin: boolean;
  clusterPatrols: boolean;
  hideOfflinePatrols: boolean;
  isDrawingMode: boolean;
  draftPointsCount: number;
  onCenterDistrict: () => void;
  onToggleCluster: () => void;
  onToggleHideOffline: () => void;
  onUndoPoint: () => void;
  onCompletePolygon: () => void;
  onToggleDrawMode: () => void;
}

export const MapControlsOverlay = ({
  isAdmin,
  clusterPatrols,
  hideOfflinePatrols,
  isDrawingMode,
  draftPointsCount,
  onCenterDistrict,
  onToggleCluster,
  onToggleHideOffline,
  onUndoPoint,
  onCompletePolygon,
  onToggleDrawMode,
}: MapControlsOverlayProps) => {
  return (
    <>
      <div className="absolute left-3 top-3 z-[25] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCenterDistrict}
          className="inline-flex items-center gap-1.5 rounded-xl border border-c3-border bg-c3-surface/92 px-3 py-1.5 text-xs font-bold text-c3-text shadow-md backdrop-blur-md transition hover:border-c3-accent cursor-pointer"
          title="Centrar vista en Chaclacayo"
        >
          <Compass size={14} className="text-c3-accent" aria-hidden="true" />
          <span>Chaclacayo</span>
        </button>

        <button
          type="button"
          onClick={onToggleCluster}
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

        <button
          type="button"
          onClick={onToggleHideOffline}
          aria-pressed={hideOfflinePatrols}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-md backdrop-blur-md transition cursor-pointer',
            hideOfflinePatrols
              ? 'border-c3-accent/60 bg-c3-surface/92 text-c3-text'
              : 'border-c3-border bg-c3-surface/85 text-c3-text-secondary'
          )}
        >
          <EyeOff size={14} className="text-c3-accent" aria-hidden="true" />
          <span>{hideOfflinePatrols ? 'Solo en turno' : 'Ver fuera de servicio'}</span>
        </button>
      </div>

      {isAdmin && (
        <div className="desktop-only absolute bottom-3 right-3 z-[25] flex flex-col items-end gap-2">
          {isDrawingMode && draftPointsCount >= 1 && (
            <button
              type="button"
              onClick={onUndoPoint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-c3-navy-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
            >
              <Undo2 size={15} aria-hidden="true" /> Deshacer punto ({draftPointsCount})
            </button>
          )}

          {isDrawingMode && draftPointsCount >= 3 && (
            <button
              type="button"
              onClick={onCompletePolygon}
              className="inline-flex items-center gap-1.5 rounded-xl bg-c3-success px-3.5 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-110 cursor-pointer"
            >
              <CheckCircle2 size={16} aria-hidden="true" /> Guardar cuadrante (
              {draftPointsCount})
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDrawMode}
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
    </>
  );
};
