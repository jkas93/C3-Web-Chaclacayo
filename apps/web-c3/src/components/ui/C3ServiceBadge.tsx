import type { CSSProperties } from 'react';
import { SERVICIO_CONFIG } from '../../types/enums';
import type { TipoServicio } from '../../types/enums';
import { renderServiceIcon } from './C3ServiceBadge.utils';
import { cn } from '../../lib/utils';

interface C3ServiceBadgeProps {
  tipo: TipoServicio | string;
  size?: number;
  compact?: boolean;
  className?: string;
}

export const C3ServiceBadge = ({
  tipo,
  size = 14,
  compact = false,
  className = '',
}: C3ServiceBadgeProps) => {
  const cfg = SERVICIO_CONFIG[tipo as TipoServicio] ?? SERVICIO_CONFIG.POLICIA;
  return (
    <span
      className={cn(
        'c3-service-badge inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold',
        className
      )}
      style={
        {
          '--service-color': cfg.color,
          '--service-bg': `color-mix(in srgb, ${cfg.color} 14%, transparent)`,
          color: cfg.color,
          backgroundColor: `color-mix(in srgb, ${cfg.color} 14%, transparent)`,
          border: `1px solid color-mix(in srgb, ${cfg.color} 28%, transparent)`,
        } as CSSProperties
      }
    >
      {renderServiceIcon(tipo, size)}
      {!compact && <span>{cfg.label}</span>}
    </span>
  );
};
