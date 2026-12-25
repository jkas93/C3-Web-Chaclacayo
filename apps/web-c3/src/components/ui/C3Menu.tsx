import { Fragment, type ReactNode } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { cn } from '../../lib/utils';

export interface C3MenuItemConfig {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
}

interface C3MenuProps {
  trigger: ReactNode;
  triggerAriaLabel?: string;
  items: C3MenuItemConfig[];
  /** Posición del dropdown. Default: 'bottom end' */
  anchor?: 'bottom end' | 'bottom start' | 'top end' | 'top start';
}

const ANCHOR_MAP: Record<
  NonNullable<C3MenuProps['anchor']>,
  { side: 'top' | 'bottom'; align: 'start' | 'end' }
> = {
  'bottom end': { side: 'bottom', align: 'end' },
  'bottom start': { side: 'bottom', align: 'start' },
  'top end': { side: 'top', align: 'end' },
  'top start': { side: 'top', align: 'start' },
};

/**
 * C3Menu — Dropdown de acciones construido sobre Radix UI DropdownMenu.
 */
export const C3Menu = ({
  trigger,
  triggerAriaLabel,
  items,
  anchor = 'bottom end',
}: C3MenuProps) => {
  const { side, align } = ANCHOR_MAP[anchor];

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="c3-menu-trigger inline-flex items-center justify-center rounded-xl transition cursor-pointer"
          aria-label={triggerAriaLabel}
        >
          {trigger}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={align}
          sideOffset={8}
          className="z-[9600] min-w-[200px] rounded-xl border border-c3-border bg-c3-surface p-1.5 text-c3-text shadow-xl outline-none"
        >
          {items.map((item, idx) => (
            <Fragment key={`${item.label}-${idx}`}>
              {item.dividerBefore && (
                <DropdownMenu.Separator className="my-1 h-px bg-c3-border" />
              )}
              <DropdownMenu.Item
                disabled={item.disabled}
                onSelect={() => item.onClick()}
                className={cn(
                  'flex w-full cursor-pointer select-none items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium outline-none transition',
                  item.danger
                    ? 'text-c3-danger-text data-[highlighted]:bg-c3-danger-bg'
                    : 'text-c3-text data-[highlighted]:bg-c3-accent-soft/60',
                  'data-[disabled]:pointer-events-none data-[disabled]:opacity-45'
                )}
              >
                {item.icon && (
                  <span className="shrink-0 opacity-85" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span>{item.label}</span>
              </DropdownMenu.Item>
            </Fragment>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};
