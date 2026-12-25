import { createContext, useCallback, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Toaster, toast } from 'sonner';

type ToastVariant = 'info' | 'success' | 'error';

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    if (variant === 'success') {
      toast.success(message, { duration: 4000 });
      return;
    }
    if (variant === 'error') {
      toast.error(message, { duration: 5000 });
      return;
    }
    toast.info(message, { duration: 4000 });
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        expand
        toastOptions={{
          className:
            '!rounded-xl !border !border-c3-border !bg-c3-surface !text-c3-text !shadow-lg !font-sans',
        }}
      />
    </ToastContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
};
