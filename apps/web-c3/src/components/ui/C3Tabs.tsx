import * as Tabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface C3TabItem {
  key: string;
  label: string;
  count?: number;
  panel?: ReactNode;
}

interface C3TabsProps {
  tabs: C3TabItem[];
  selectedIndex?: number;
  onChange?: (index: number) => void;
  /** Si se usa como filtro sin paneles de contenido */
  filterMode?: boolean;
  ariaLabel?: string;
}

/**
 * C3Tabs — Sistema de tabs construido sobre Radix UI Tabs.
 */
export const C3Tabs = ({
  tabs,
  selectedIndex = 0,
  onChange,
  filterMode = false,
  ariaLabel = 'Filtros de estado',
}: C3TabsProps) => {
  const activeKey = tabs[selectedIndex]?.key ?? tabs[0]?.key ?? '';

  return (
    <Tabs.Root
      value={activeKey}
      onValueChange={key => {
        const nextIdx = tabs.findIndex(t => t.key === key);
        if (nextIdx >= 0) onChange?.(nextIdx);
      }}
      className="flex flex-col gap-2"
    >
      <Tabs.List
        aria-label={ariaLabel}
        className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-c3-border bg-c3-bg-secondary p-1"
      >
        {tabs.map(tab => (
          <Tabs.Trigger
            key={tab.key}
            value={tab.key}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-c3-text-secondary transition cursor-pointer',
              'hover:text-c3-text data-[state=active]:bg-c3-surface data-[state=active]:text-c3-text data-[state=active]:shadow-xs'
            )}
          >
            <span>{tab.label}</span>
            {tab.count != null && (
              <span
                className="c3-tabular rounded-full bg-c3-surface-subtle px-1.5 py-0.5 text-[11px] font-bold text-c3-text-secondary ring-1 ring-c3-border"
                aria-label={`${tab.count} elementos`}
              >
                {tab.count}
              </span>
            )}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {!filterMode &&
        tabs.map(tab => (
          <Tabs.Content key={tab.key} value={tab.key} className="outline-none">
            {tab.panel}
          </Tabs.Content>
        ))}
    </Tabs.Root>
  );
};
