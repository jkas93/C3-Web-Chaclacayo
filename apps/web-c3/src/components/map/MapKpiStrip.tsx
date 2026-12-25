import { CarFront, MapPinned, Navigation, RadioTower, ShieldAlert } from 'lucide-react';
import { C3MetricCard } from '../ui';

interface MapKpiStats {
  pendientes: number;
  sinUnidad: number;
  despachadas: number;
  enSitio: number;
  patrullerosActivos: number;
  patrullerosTotal: number;
}

interface MapKpiStripProps {
  stats: MapKpiStats;
  activeKpiFilter: string | null;
  onSelectFilter: (key: string | null) => void;
}

export const MapKpiStrip = ({ stats, activeKpiFilter, onSelectFilter }: MapKpiStripProps) => {
  const items = [
    {
      key: 'PENDIENTE',
      label: 'Pendientes',
      count: stats.pendientes,
      color: 'var(--c3-state-pending)',
      icon: <ShieldAlert size={19} />,
    },
    {
      key: 'PENDIENTE_SIN_UNIDAD',
      label: 'Sin unidad',
      count: stats.sinUnidad,
      color: 'var(--c3-state-en-route)',
      icon: <RadioTower size={19} />,
    },
    {
      key: 'DESPACHADA',
      label: 'Despachadas',
      count: stats.despachadas,
      color: 'var(--c3-info)',
      icon: <Navigation size={19} />,
    },
    {
      key: 'EN_SITIO',
      label: 'En sitio',
      count: stats.enSitio,
      color: 'var(--c3-state-en-sitio)',
      icon: <MapPinned size={19} />,
    },
    {
      key: null,
      label: 'Unidades activas',
      count: `${stats.patrullerosActivos}/${stats.patrullerosTotal}`,
      color: 'var(--c3-state-success)',
      icon: <CarFront size={19} />,
    },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className="mobile-padding-top grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
    >
      {items.map(stat => (
        <C3MetricCard
          key={stat.label}
          label={stat.label}
          value={stat.count}
          icon={stat.icon}
          color={stat.color}
          active={stat.key ? activeKpiFilter === stat.key : false}
          onClick={() => onSelectFilter(stat.key)}
        />
      ))}
    </div>
  );
};
