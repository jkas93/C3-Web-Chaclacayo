import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { Emergencia } from '../types/Emergencia';
import { SERVICIO_CONFIG } from '../types/enums';
import type { TipoEmergencia } from '../types/enums';

interface HistorialChartsProps {
  emergencias: Emergencia[];
}

export default function HistorialCharts({ emergencias }: HistorialChartsProps) {
  const timelineData = useMemo(() => {
    const countsByDay = new Map<string, number>();
    emergencias.forEach(e => {
      if (!e.timestampMs) return;
      const dayLabel = new Date(e.timestampMs).toLocaleDateString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit',
        month: '2-digit',
      });
      countsByDay.set(dayLabel, (countsByDay.get(dayLabel) ?? 0) + 1);
    });
    return Array.from(countsByDay.entries())
      .map(([fecha, total]) => ({ fecha, total }))
      .reverse();
  }, [emergencias]);

  const serviceData = useMemo(() => {
    const counts: Record<string, number> = {
      POLICIA: 0,
      SALUD: 0,
      BOMBEROS: 0,
    };
    emergencias.forEach(e => {
      const key = e.tipo in counts ? e.tipo : 'POLICIA';
      counts[key] += 1;
    });
    return (Object.keys(counts) as TipoEmergencia[]).map(tipo => ({
      tipo: SERVICIO_CONFIG[tipo]?.label ?? tipo,
      cantidad: counts[tipo],
      color: SERVICIO_CONFIG[tipo]?.color ?? '#1b5daa',
    }));
  }, [emergencias]);

  if (emergencias.length === 0) return null;

  return (
    <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section
        aria-label="Tendencia de emergencias"
        className="rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="m-0 text-sm font-bold text-c3-text">Volumen de Incidentes por Día</h2>
          <span className="text-[11px] font-semibold text-c3-text-muted">Lima (UTC-5)</span>
        </div>
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height={200} minWidth={180} minHeight={180}>
            <AreaChart data={timelineData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="c3AreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1860a8" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#1860a8" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--c3-border)" vertical={false} />
              <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: 'var(--c3-text-muted)' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--c3-text-muted)' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--c3-surface)',
                  borderColor: 'var(--c3-border)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: 'var(--c3-text)',
                }}
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Incidentes"
                stroke="#1860a8"
                strokeWidth={2.5}
                fill="url(#c3AreaFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section
        aria-label="Distribución por servicio"
        className="rounded-2xl border border-c3-border bg-c3-surface p-4 shadow-xs"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="m-0 text-sm font-bold text-c3-text">Distribución por Servicio</h2>
          <span className="c3-tabular text-[11px] font-semibold text-c3-text-muted">
            {emergencias.length} registros
          </span>
        </div>
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height={200} minWidth={180} minHeight={180}>
            <BarChart data={serviceData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--c3-border)" vertical={false} />
              <XAxis dataKey="tipo" tick={{ fontSize: 11, fill: 'var(--c3-text-muted)' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--c3-text-muted)' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--c3-surface)',
                  borderColor: 'var(--c3-border)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: 'var(--c3-text)',
                }}
              />
              <Bar dataKey="cantidad" name="Incidentes" radius={[8, 8, 0, 0]}>
                {serviceData.map(entry => (
                  <Cell key={entry.tipo} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
