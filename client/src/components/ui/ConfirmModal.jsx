import React, { useState, useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = true,
  requireTypedText = '',
  onConfirm,
  onClose,
}) {
  const { t } = useApp();
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (open) setTyped('');
  }, [open]);

  if (!open) return null;

  const canConfirm = !requireTypedText || typed.trim().toLowerCase() === requireTypedText.toLowerCase();

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
      <div className="fw-card max-w-md w-full p-5" style={{ boxShadow: 'var(--shadow-modal)' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: danger ? 'var(--danger-soft)' : 'var(--accent-soft)' }}
            >
              <AlertTriangle className="w-4.5 h-4.5" style={{ color: danger ? 'var(--danger)' : 'var(--accent)' }} />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
          </div>
          <button type="button" onClick={onClose} className="fw-btn fw-btn-ghost p-1.5" aria-label={t.app.close}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">{description}</p>

        {requireTypedText && (
          <div className="mt-4">
            <label className="block text-xs text-[var(--text-muted)] mb-1.5">
              {t.tools.powerDoubleConfirm}{' '}
              <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--text-primary)] font-semibold">
                {requireTypedText}
              </code>
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="fw-input w-full px-3 py-2 font-mono"
              placeholder={requireTypedText}
              autoFocus
            />
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="fw-btn fw-btn-secondary">
            {t.app.cancel}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={danger ? 'fw-btn fw-btn-primary' : 'fw-btn fw-btn-primary'}
          >
            {confirmLabel || t.app.confirm}
          </button>
        </div>
      </div>
    </div>
  );
}
