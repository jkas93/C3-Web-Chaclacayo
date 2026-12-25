import * as Select from '@radix-ui/react-select';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface C3ListboxOption {
  value: string;
  label: string;
  icon?: string;
  description?: string;
  disabled?: boolean;
}

interface C3ListboxProps {
  value: string;
  onChange: (value: string) => void;
  options: C3ListboxOption[];
  placeholder?: string;
  disabled?: boolean;
  label?: string;
}

const EMPTY_SENTINEL = '__c3_empty_option__';

/**
 * C3Listbox — Select estilizado construido sobre Radix UI Select.
 */
export const C3Listbox = ({
  value,
  onChange,
  options,
  placeholder = 'Seleccionar...',
  disabled = false,
  label,
}: C3ListboxProps) => {
  const selected = options.find(o => o.value === value);

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span className="text-xs font-semibold tracking-wide text-c3-text-secondary">
          {label}
        </span>
      )}
      <Select.Root
        value={value === '' ? undefined : value}
        onValueChange={next => onChange(next === EMPTY_SENTINEL ? '' : next)}
        disabled={disabled}
      >
        <Select.Trigger
          className={cn(
            'c3-listbox-button inline-flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-c3-border bg-c3-input-bg px-3 py-2 text-left text-sm font-medium text-c3-text shadow-xs transition',
            'hover:border-c3-accent/60 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55'
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {selected ? (
              <>
                {selected.icon && <span aria-hidden="true">{selected.icon}</span>}
                <span className="truncate">{selected.label}</span>
              </>
            ) : (
              <span className="truncate text-c3-text-muted">{placeholder}</span>
            )}
          </span>
          <Select.Icon asChild>
            <ChevronDown size={16} className="shrink-0 text-c3-text-muted" aria-hidden="true" />
          </Select.Icon>
        </Select.Trigger>

        <Select.Portal>
          <Select.Content
            position="popper"
            sideOffset={6}
            className="z-[9600] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-c3-border bg-c3-surface p-1 text-c3-text shadow-xl"
          >
            <Select.Viewport className="p-0.5">
              {options.length === 0 ? (
                <div className="px-3 py-2.5 text-center text-xs text-c3-text-muted">
                  Sin opciones disponibles
                </div>
              ) : (
                options.map(opt => {
                  const itemValue = opt.value === '' ? EMPTY_SENTINEL : opt.value;
                  return (
                    <Select.Item
                      key={itemValue}
                      value={itemValue}
                      disabled={opt.disabled}
                      className={cn(
                        'relative flex cursor-pointer select-none items-start gap-2 rounded-lg px-2.5 py-2 text-sm outline-none transition',
                        'data-[highlighted]:bg-c3-accent-soft/60 data-[highlighted]:text-c3-text data-[disabled]:pointer-events-none data-[disabled]:opacity-45'
                      )}
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-c3-accent">
                        <Select.ItemIndicator>
                          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                        </Select.ItemIndicator>
                      </span>
                      {opt.icon && <span className="shrink-0" aria-hidden="true">{opt.icon}</span>}
                      <span className="flex min-w-0 flex-col">
                        <Select.ItemText>{opt.label}</Select.ItemText>
                        {opt.description && (
                          <span className="text-xs text-c3-text-muted">{opt.description}</span>
                        )}
                      </span>
                    </Select.Item>
                  );
                })
              )}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
};
