import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

interface C3DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** Ancho máximo del panel. Default: '520px' */
  maxWidth?: string;
}

/**
 * C3Dialog — Modal accesible construido sobre Radix UI Dialog.
 * Focus trap automático, Escape/backdrop close, scroll lock y estética C3.
 */
export const C3Dialog = ({ open, onClose, title, children, maxWidth = '520px' }: C3DialogProps) => {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={isOpen => {
        if (!isOpen) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9000] bg-slate-950/60 backdrop-blur-[3px] transition-opacity duration-200" />
        <div className="fixed inset-0 z-[9001] flex items-center justify-center overflow-y-auto p-4">
          <Dialog.Content
            aria-describedby={undefined}
            className="c3-dialog-panel relative w-full max-h-[90vh] overflow-y-auto rounded-2xl border border-c3-border bg-c3-surface p-6 text-c3-text shadow-2xl outline-none"
            style={{ maxWidth }}
          >
            <div className={title ? 'mb-4 flex items-center justify-between gap-3 border-b border-c3-border pb-3' : 'mb-2 flex justify-end'}>
              {title ? (
                <Dialog.Title className="m-0 text-lg font-bold tracking-tight text-c3-text">
                  {title}
                </Dialog.Title>
              ) : (
                <Dialog.Title className="sr-only">Ventana de diálogo</Dialog.Title>
              )}
              <Dialog.Close
                type="button"
                aria-label="Cerrar ventana"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-c3-text-muted transition hover:border-c3-border hover:bg-c3-surface-subtle hover:text-c3-text"
              >
                <X size={16} aria-hidden="true" />
              </Dialog.Close>
            </div>
            {children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
