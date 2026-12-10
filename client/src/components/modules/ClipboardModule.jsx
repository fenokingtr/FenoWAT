import React, { useState, useEffect } from 'react';
import { Clipboard, Download, Upload, Copy, Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';

export function ClipboardModule() {
  const { isReadOnly, t, addToast } = useApp();
  const [text, setText] = useState('');
  const [source, setSource] = useState('system');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const readFromHost = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/clipboard');
      setText(data.text || '');
      setSource(data.source || 'system');
      setNote(data.note || '');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    readFromHost();
  }, []);

  const pushToHost = async () => {
    if (isReadOnly) return;
    setLoading(true);
    try {
      const data = await apiRequest('/clipboard', {
        method: 'POST',
        body: { text },
      });
      setSource(data.source || 'system');
      setNote(data.note || '');
      addToast(`${t.clipboard.sendHost} (${data.length} chars)`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyToLocalDevice = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      addToast(t.app.copied, 'success', 1800);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast('Clipboard permission denied in browser.', 'warning');
    }
  };

  return (
    <div className="space-y-4 animate-fade-in max-w-3xl">
      <div className="fw-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <Clipboard className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">{t.clipboard.title}</h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">{t.clipboard.subtitle}</p>
            </div>
          </div>

          <span className="fw-badge bg-[var(--bg-surface-2)] text-[var(--text-secondary)]">
            {source === 'system' ? t.clipboard.sourceSystem : t.clipboard.sourceVirtual}
          </span>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.clipboard.placeholder}
          rows={9}
          className="fw-input w-full p-3 font-mono text-xs leading-relaxed resize-y"
        />

        {note && <p className="text-[11px] text-[var(--text-muted)]">{note}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={loading} onClick={readFromHost} className="fw-btn fw-btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" />
            {t.clipboard.fetchHost}
          </button>
          <button
            type="button"
            disabled={loading || isReadOnly}
            onClick={pushToHost}
            className="fw-btn fw-btn-primary text-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            {t.clipboard.sendHost}
          </button>
          <button type="button" onClick={copyToLocalDevice} className="fw-btn fw-btn-secondary text-xs ml-auto">
            {copied ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
            {t.clipboard.copyLocal}
          </button>
        </div>
      </div>
    </div>
  );
}
