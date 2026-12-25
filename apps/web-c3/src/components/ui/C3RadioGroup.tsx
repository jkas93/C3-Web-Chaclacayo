import type { CSSProperties, ReactNode } from 'react';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface C3RadioOption {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  color?: string;
  bgColor?: string;
}

interface C3RadioGroupProps {
  value: string;
  onChange: (value: string) => void;
  options: C3RadioOption[];
  label?: string;
}

/**
 * C3RadioGroup — Selector de opciones con tarjetas visuales basado en Radix UI RadioGroup.
 */
export const C3RadioGroup = ({ value, onChange, options, label }: C3RadioGroupProps) => {
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <span className="text-xs font-semibold tracking-wide text-c3-text-secondary">
          {label}
        </span>
      )}
      <RadioGroup.Root
        value={value}
        onValueChange={onChange}
        aria-label={label}
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {options.map(opt => {
          const isChecked = value === opt.value;
          return (
            <RadioGroup.Item
              key={opt.value}
              value={opt.value}
              style={
                {
                  '--radio-color': opt.color ?? 'var(--c3-accent)',
                  '--radio-bg': opt.bgColor ?? 'var(--c3-accent-soft)',
                } as CSSProperties
              }
              className={cn(
                'group relative flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-left transition outline-none',
                isChecked
                  ? 'border-[color:var(--radio-color)] bg-c3-surface-subtle shadow-xs ring-1 ring-[color:var(--radio-color)]'
                  : 'border-c3-border bg-c3-surface hover:border-c3-border-strong'
              )}
            >
              {opt.icon && (
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    color: opt.color ?? 'var(--c3-primary)',
                    backgroundColor: opt.bgColor ?? 'var(--c3-surface-subtle)',
                  }}
                  aria-hidden="true"
                >
                  {opt.icon}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-c3-text">{opt.label}</div>
                {opt.description && (
                  <div className="truncate text-[11px] text-c3-text-muted">{opt.description}</div>
                )}
              </div>
              <span
                className={cn(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition',
                  isChecked
                    ? 'border-[color:var(--radio-color)] bg-[color:var(--radio-color)] text-white'
                    : 'border-c3-border-strong bg-transparent'
                )}
                aria-hidden="true"
              >
                <RadioGroup.Indicator>
                  <Check size={11} strokeWidth={3} />
                </RadioGroup.Indicator>
              </span>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
    </div>
  );
};
