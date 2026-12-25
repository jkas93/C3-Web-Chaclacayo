import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface C3MetricCardProps {
  label: string;
  value: number | string;
  color: string;
  icon: ReactNode;
  active?: boolean;
  badge?: string;
  subtitle?: string;
  sparkline?: number[];
  onClick?: () => void;
}

export const C3MetricCard = ({
  label,
  value,
  color,
  icon,
  active = false,
  badge,
  subtitle,
  onClick,
}: C3MetricCardProps) => {
  const interactiveClass = onClick
    ? 'cursor-pointer hover:border-c3-border-strong hover:bg-c3-surface-subtle/50'
    : 'cursor-default';

  const cardClass = cn(
    'c3-metric-card group relative flex w-full items-center justify-between gap-3 rounded-xl border bg-c3-surface px-4 py-3 text-left transition duration-150',
    active
      ? 'is-active border-c3-accent bg-c3-accent-soft/50 ring-1 ring-c3-accent shadow-xs'
      : 'border-c3-border shadow-xs',
    interactiveClass
  );

  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="c3-metric-card__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
          style={{
            backgroundColor: `color-mix(in srgb, ${color} 10%, transparent)`,
            color,
          }}
          aria-hidden="true"
        >
          {icon}
        </span>

        <div className="min-w-0">
          <div className="c3-metric-card__label truncate text-xs font-semibold text-c3-text-secondary">
            {label}
          </div>
          <div className="c3-metric-card__value c3-tabular mt-0.5 text-xl font-extrabold leading-tight tracking-tight text-c3-text">
            {value}
          </div>
          {subtitle && (
            <div className="mt-0.5 truncate text-[11px] text-c3-text-muted">{subtitle}</div>
          )}
        </div>
      </div>

      {badge && (
        <span
          className="c3-metric-card__badge shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
          style={{
            backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
            color,
          }}
        >
          {badge}
        </span>
      )}
    </>
  );

  const style = { '--metric-color': color } as CSSProperties;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cardClass}
        style={style}
        aria-pressed={active}
        aria-label={`${label}: ${value}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={cardClass} style={style}>
      {content}
    </div>
  );
};
