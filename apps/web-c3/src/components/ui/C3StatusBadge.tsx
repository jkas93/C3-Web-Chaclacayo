import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface C3StatusBadgeProps {
  label: string;
  color?: string;
  icon?: ReactNode;
  className?: string;
}

export const C3StatusBadge = ({
  label,
  color = 'var(--c3-info)',
  icon,
  className = '',
}: C3StatusBadgeProps) => (
  <span
    className={cn(
      'c3-status-badge inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold tracking-tight',
      className
    )}
    style={
      {
        '--status-color': color,
        color,
        backgroundColor: `color-mix(in srgb, ${color} 13%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 28%, transparent)`,
      } as CSSProperties
    }
  >
    {icon ? (
      <span className="inline-flex shrink-0 items-center" aria-hidden="true">
        {icon}
      </span>
    ) : (
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
    )}
    <span>{label}</span>
  </span>
);
