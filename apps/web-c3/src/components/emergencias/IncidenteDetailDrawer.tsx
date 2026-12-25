import {
  AlertTriangle,
  Clock3,
  MapPin,
  ShieldAlert,
  UserRound,
  Volume2,
  CarFront,
  FileText,
} from 'lucide-react';
import { EstadoEmergencia, SERVICIO_CONFIG } from '../../types/enums';
import type { TipoEmergencia } from '../../types/enums';
import type { Emergencia } from '../../types/Emergencia';
import { C3DetailDrawer, C3ServiceBadge, C3StatusBadge, SafeRouterLink, getEstadoColor } from '../ui';
import {
  canCancelIncident,
  canEscalateIncident,
  extractSafeAudioUrls,
  formatLimaDateTime,
  getNextAction,
  type OperacionEmergencia,
} from './incidentesUtils';

interface IncidenteDetailDrawerProps {
  emergencia: Emergencia | null;
  unidadNombre: string | null;
  unidadApoyoNombre?: string | null;
  onClose: () => void;
  onMarkEnSitio: (emergenciaId: string) => void;
  onOpenOperation: (emergenciaId: string, tipo: OperacionEmergencia) => void;
}

export const IncidenteDetailDrawer = ({
  emergencia,
  unidadNombre,
  unidadApoyoNombre,
  onClose,
  onMarkEnSitio,
  onOpenOperation,
}: IncidenteDetailDrawerProps) => {
  if (!emergencia) return null;

  const audioUrls = extractSafeAudioUrls(emergencia);
  const hasGps = Number.isFinite(emergencia.latitud) && Number.isFinite(emergencia.longitud);
  const nextAction = getNextAction(emergencia.estado);
  const servLabel = SERVICIO_CONFIG[emergencia.tipo as TipoEmergencia]?.label ?? emergencia.tipo;

  const timelineSteps = [
    { label: 'Reportado', ms: emergencia.timestampMs },
    { label: 'Sin unidad', ms: emergencia.horaSinUnidadMs },
    { label: 'Unidad asignada', ms: emergencia.horaAsignacionMs },
    { label: 'En sitio', ms: emergencia.horaLlegadaMs },
    { label: 'Escalado', ms: emergencia.horaEscalamientoMs },
    { label: 'Cerrado', ms: emergencia.horaCierreMs },
  ].filter(step => Boolean(step.ms));

  return (
    <C3DetailDrawer
      open={Boolean(emergencia)}
      onClose={onClose}
      title={emergencia.vecinoNombre || `Incidente ${servLabel}`}
      subtitle={`ID: ${emergencia.id}`}
      headerBadge={
        <>
          <C3ServiceBadge tipo={emergencia.tipo} />
          <C3StatusBadge label={emergencia.estado} color={getEstadoColor(emergencia.estado)} />
          {emergencia.prioridad && (
            <C3StatusBadge
              label={emergencia.prioridad}
              color={emergencia.prioridad === 'P1' ? 'var(--c3-danger)' : 'var(--c3-warning)'}
            />
          )}
          {(emergencia.esCoaccion || emergencia.estado === EstadoEmergencia.COACCION) && (
            <C3StatusBadge
              label="COACCIÓN"
              color="var(--c3-coaction)"
              icon={<ShieldAlert size={11} />}
            />
          )}
        </>
      }
      footer={
        <>
          {hasGps && (
            <SafeRouterLink
              to={`/?incidente=${encodeURIComponent(emergencia.id)}`}
              onClick={onClose}
              className="btn btn--ghost btn--sm no-underline"
            >
              <MapPin size={13} aria-hidden="true" /> Ver en Mapa
            </SafeRouterLink>
          )}
          {canEscalateIncident(emergencia) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOperation(emergencia.id, 'ESCALAR');
              }}
              className="btn btn--ghost btn--sm border-amber-500/40 bg-c3-warning-bg text-amber-800 dark:text-amber-200"
            >
              Escalar
            </button>
          )}
          {canCancelIncident(emergencia.estado) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOperation(emergencia.id, 'CANCELAR');
              }}
              className="btn btn--danger btn--sm"
            >
              Cancelar
            </button>
          )}
          {nextAction && (
            <button
              type="button"
              onClick={() => {
                onClose();
                if (nextAction.nextEstado === EstadoEmergencia.EN_SITIO) {
                  onMarkEnSitio(emergencia.id);
                } else {
                  onOpenOperation(emergencia.id, 'RESOLVER');
                }
              }}
              className="btn btn--primary btn--sm"
            >
              {nextAction.label}
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5 text-sm">
        {/* Alerta de notificación FCM */}
        {emergencia.estado === 'DESPACHADA' && emergencia.notificacionDespacho && (
          <div
            role={emergencia.notificacionDespacho === 'ERROR_ENVIO' ? 'alert' : undefined}
            className={
              emergencia.notificacionDespacho === 'ERROR_ENVIO'
                ? 'flex items-start gap-2 rounded-xl border border-c3-danger/40 bg-c3-danger-bg p-3 text-xs text-c3-danger-text'
                : 'flex items-start gap-2 rounded-xl border border-c3-border bg-c3-surface-subtle p-3 text-xs text-c3-text-secondary'
            }
          >
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              {emergencia.notificacionDespacho === 'ERROR_ENVIO'
                ? 'No se pudo notificar por FCM. Central: contactar a la unidad manualmente.'
                : emergencia.notificacionDespacho === 'PENDIENTE_ENVIO'
                  ? 'Notificación pendiente; recepción no confirmada.'
                  : 'Notificación enviada a FCM; recepción no confirmada por el móvil.'}
            </span>
          </div>
        )}

        {/* Ciudadano y Ubicación */}
        <section className="rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5 space-y-2">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <UserRound size={13} aria-hidden="true" /> Vecino y Ubicación
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="block text-c3-text-muted">Ciudadano</span>
              <strong className="text-c3-text">{emergencia.vecinoNombre || '—'}</strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">DNI / ID</span>
              <strong className="c3-tabular font-mono text-c3-text">
                {emergencia.vecinoDni || emergencia.vecinoId || '—'}
              </strong>
            </div>
            {emergencia.vecinoTrustScore != null && (
              <div>
                <span className="block text-c3-text-muted">Confiabilidad</span>
                <strong className="c3-tabular text-c3-text">
                  {emergencia.vecinoTrustScore}/100
                </strong>
              </div>
            )}
            <div className="col-span-2">
              <span className="block text-c3-text-muted">Coordenadas</span>
              <span className="c3-tabular inline-flex items-center gap-1 font-mono text-c3-text">
                <MapPin size={12} className="text-c3-accent" aria-hidden="true" />
                {Number.isFinite(emergencia.latitud) && Number.isFinite(emergencia.longitud)
                  ? `${emergencia.latitud.toFixed(6)}, ${emergencia.longitud.toFixed(6)}`
                  : 'Ubicación GPS no disponible'}
              </span>
            </div>
          </div>
        </section>

        {/* Unidad Asignada */}
        <section className="rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5 space-y-2">
          <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <CarFront size={13} aria-hidden="true" /> Despacho y Unidad
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="block text-c3-text-muted">Unidad asignada</span>
              <strong className="text-c3-text">
                {unidadNombre || emergencia.patrullaAsignadaId || 'Sin asignar'}
              </strong>
            </div>
            <div>
              <span className="block text-c3-text-muted">ETA / Distancia</span>
              <strong className="c3-tabular text-c3-text">
                {emergencia.etaMinutos ? `${emergencia.etaMinutos} min` : '—'}
                {emergencia.distanciaMetros
                  ? ` · ${(emergencia.distanciaMetros / 1000).toFixed(2)} km`
                  : ''}
              </strong>
            </div>
            {emergencia.patrullaApoyoId && (
              <div className="col-span-2">
                <span className="block text-c3-text-muted">Unidad de apoyo</span>
                <strong className="text-c3-text">
                  {unidadApoyoNombre || emergencia.patrullaApoyoId}
                </strong>
              </div>
            )}
          </div>
        </section>

        {/* Evidencia Audio */}
        {audioUrls.length > 0 && (
          <section className="rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
            <h3 className="m-0 mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
              <Volume2 size={13} aria-hidden="true" /> Evidencia Multimedia
            </h3>
            <div className="flex flex-col gap-1.5">
              {audioUrls.map((url, idx) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="c3-audio-link inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <Volume2 size={14} aria-hidden="true" />{' '}
                  {audioUrls.length === 1
                    ? 'Abrir audio de emergencia'
                    : `Abrir audio ${idx + 1} de emergencia`}
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Notas operativas */}
        {(emergencia.motivoPendiente ||
          emergencia.detalleMotivoPendiente ||
          emergencia.motivoEscalamiento ||
          emergencia.motivoCierre) && (
          <section className="rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5 space-y-2 text-xs">
            <h3 className="m-0 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
              <FileText size={13} aria-hidden="true" /> Observaciones de Auditoría
            </h3>
            {emergencia.motivoPendiente && (
              <p className="m-0 text-c3-text">
                <strong>Motivo pendiente:</strong> {emergencia.motivoPendiente}{' '}
                {emergencia.detalleMotivoPendiente ? `— ${emergencia.detalleMotivoPendiente}` : ''}
              </p>
            )}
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
          </section>
        )}

        {/* Timeline SLA */}
        <section className="rounded-xl border border-c3-border bg-c3-surface-subtle p-3.5">
          <h3 className="m-0 mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-c3-text-muted">
            <Clock3 size={13} aria-hidden="true" /> Trazabilidad SLA
          </h3>
          <ol className="m-0 list-none space-y-2.5 p-0 text-xs">
            {timelineSteps.map(step => (
              <li key={step.label} className="flex items-center justify-between gap-2">
                <span className="font-semibold text-c3-text-secondary">{step.label}</span>
                <span className="c3-tabular font-mono text-c3-text">
                  {formatLimaDateTime(step.ms)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </C3DetailDrawer>
  );
};
