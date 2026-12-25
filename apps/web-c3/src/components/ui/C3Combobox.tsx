import {
  Combobox,
  ComboboxInput,
  ComboboxButton,
  ComboboxOptions,
  ComboboxOption,
  Transition,
} from '@headlessui/react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/utils';

export interface C3ComboboxOption {
  value: string;
  label: string;
  subLabel?: string;
}

interface C3ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onQueryChange?: (query: string) => void;
  options: C3ComboboxOption[];
  placeholder?: string;
  filterFn?: (query: string, option: C3ComboboxOption) => boolean;
  displayValue?: (value: string) => string;
  disabled?: boolean;
}

/**
 * C3Combobox — Input con búsqueda en vivo y autocompletado.
 * Mantiene aria-label="Abrir lista" y role="option" compatibles con pruebas operativas.
 */
export const C3Combobox = ({
  value,
  onChange,
  onQueryChange,
  options,
  placeholder = 'Buscar...',
  filterFn,
  displayValue,
  disabled = false,
}: C3ComboboxProps) => {
  const [query, setQuery] = useState('');

  const defaultFilter = (q: string, opt: C3ComboboxOption) =>
    opt.label.toLowerCase().includes(q.toLowerCase()) ||
    (opt.subLabel?.toLowerCase().includes(q.toLowerCase()) ?? false);

  const filtered =
    query === ''
      ? options
      : options.filter(opt => (filterFn ?? defaultFilter)(query, opt));

  const getDisplayValue = (val: string) => {
    if (!val && query) return query;
    if (displayValue) return displayValue(val);
    return options.find(o => o.value === val)?.label ?? val;
  };

  const handleClear = () => {
    setQuery('');
    onChange('');
    onQueryChange?.('');
  };

  return (
    <div className="relative w-full min-w-[230px]">
      <Combobox
        value={value}
        onChange={(val: string | null) => {
          const next = val ?? '';
          setQuery('');
          onChange(next);
          onQueryChange?.(next);
        }}
        disabled={disabled}
      >
        <div className="relative flex items-center">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 text-c3-text-muted"
            aria-hidden="true"
          />
          <ComboboxInput
            className="h-10 w-full rounded-xl border border-c3-border bg-c3-input-bg pl-9 pr-14 text-sm text-c3-text shadow-xs transition placeholder:text-c3-text-muted hover:border-c3-accent/60 focus-visible:outline-none"
            displayValue={getDisplayValue}
            onChange={e => {
              const nextQuery = e.target.value;
              setQuery(nextQuery);
              onQueryChange?.(nextQuery);
              if (nextQuery === '') onChange('');
            }}
            placeholder={placeholder}
            autoComplete="off"
          />
          {(value || query) && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-8 inline-flex h-6 w-6 items-center justify-center rounded-md text-c3-text-muted transition hover:bg-c3-surface-subtle hover:text-c3-text"
              aria-label="Limpiar búsqueda"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
          <ComboboxButton
            className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-c3-text-muted transition hover:bg-c3-surface-subtle hover:text-c3-text"
            aria-label="Abrir lista"
          >
            <ChevronDown size={16} aria-hidden="true" />
          </ComboboxButton>
        </div>

        <Transition
          enter="transition duration-150 ease-out"
          enterFrom="opacity-0 -translate-y-1"
          enterTo="opacity-100 translate-y-0"
          leave="transition duration-100 ease-in"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 -translate-y-1"
        >
          <ComboboxOptions
            className="z-[9600] mt-1.5 max-h-72 w-[var(--input-width)] min-w-[260px] overflow-auto rounded-xl border border-c3-border bg-c3-surface p-1 text-c3-text shadow-xl empty:hidden"
            anchor="bottom start"
          >
            {filtered.map(opt => (
              <ComboboxOption
                key={opt.value}
                value={opt.value}
                className={cn(
                  'flex cursor-pointer select-none items-start gap-2 rounded-lg px-2.5 py-2 text-sm transition',
                  'data-[focus]:bg-c3-accent-soft/60 data-[selected]:font-semibold'
                )}
              >
                {({ selected: isSel }) => (
                  <>
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-c3-accent">
                      {isSel && <Check size={14} />}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-c3-text">{opt.label}</span>
                      {opt.subLabel && (
                        <span className="truncate text-xs text-c3-text-muted">
                          {opt.subLabel}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </ComboboxOption>
            ))}

            {filtered.length === 0 && query !== '' && (
              <div className="px-3 py-2.5 text-center text-xs text-c3-text-muted">
                Sin resultados para &ldquo;<strong>{query}</strong>&rdquo;
              </div>
            )}
          </ComboboxOptions>
        </Transition>
      </Combobox>
    </div>
  );
};
