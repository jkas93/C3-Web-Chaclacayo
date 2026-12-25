import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

interface C3DetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerBadge?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * C3DetailDrawer — Panel lateral deslizable accesible (Radix Dialog) para inspeccionar detalles sin sobrecargar tablas.
 */
export const C3DetailDrawer = ({
  open,
  onClose,
  title,
  subtitle,
  headerBadge,
  children,
  footer,
}: C3DetailDrawerProps) => {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9000] bg-slate-950/50 backdrop-blur-[2px] transition-opacity duration-200" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-[9001] flex w-full max-w-md flex-col border-l border-c3-border bg-c3-surface text-c3-text shadow-2xl outline-none"
        >
          <header className="flex items-start justify-between gap-3 border-b border-c3-border px-5 py-4">
            <div className="min-w-0 flex-1">
              {headerBadge && <div className="mb-1.5 flex flex-wrap items-center gap-2">{headerBadge}</div>}
              <Dialog.Title className="m-0 truncate text-base font-extrabold tracking-tight text-c3-text">
                {title}
              </Dialog.Title>
              {subtitle && (
                <p className="m-0 mt-0.5 truncate font-mono text-xs text-c3-text-muted">
                  {subtitle}
                </p>
              )}
            </div>
            <Dialog.Close
              type="button"
              aria-label="Cerrar detalle"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-c3-border bg-c3-surface-subtle text-c3-text-secondary transition hover:border-c3-border-strong hover:text-c3-text cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </Dialog.Close>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-c3-border bg-c3-surface-subtle px-5 py-3.5">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
