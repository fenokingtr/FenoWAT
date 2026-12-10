import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  const iconFor = (type) => {
    if (type === 'success') return <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--ok)]" />;
    if (type === 'warning') return <AlertTriangle className="w-4 h-4 shrink-0 text-[var(--warn)]" />;
    if (type === 'error') return <XCircle className="w-4 h-4 shrink-0 text-[var(--danger)]" />;
    return <Info className="w-4 h-4 shrink-0 text-[var(--info)]" />;
  };

  return (
    <div className="fixed bottom-20 sm:bottom-5 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto fw-card px-3.5 py-2.5 flex items-center gap-2.5 text-sm animate-fade-in"
          style={{ boxShadow: 'var(--shadow-modal)' }}
        >
          {iconFor(toast.type)}
          <span className="flex-1 text-[var(--text-primary)] leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
