import React, { useState, useEffect, useCallback } from 'react';
import { QrCode, RefreshCw, Copy, Check, X, Shield } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';

export function QrShareModal() {
  const { qrModalOpen, setQrModalOpen, t, addToast } = useApp();
  const [includeToken, setIncludeToken] = useState(true);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(async (withToken = includeToken, base = selectedUrl) => {
    setLoading(true);
    try {
      const res = await apiRequest('/auth/qr-generate', {
        method: 'POST',
        body: { includeToken: withToken, baseUrl: base || null },
      });
      setData(res);
      if (!base && res.availableUrls?.length) {
        const lan = res.availableUrls.find(u => !u.isLocal) || res.availableUrls[0];
        setSelectedUrl(lan.url);
      }
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [includeToken, selectedUrl, addToast]);

  useEffect(() => {
    if (qrModalOpen) {
      generate(includeToken, selectedUrl);
    }
  }, [qrModalOpen]);

  if (!qrModalOpen) return null;

  const copyLink = async () => {
    if (!data?.url) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      addToast(t.app.copied, 'success', 2000);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      addToast(data.url, 'info', 4000);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
      <div className="fw-card max-w-md w-full p-5" style={{ boxShadow: 'var(--shadow-modal)' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)]">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">{t.qrModal.title}</h3>
              <p className="text-xs text-[var(--text-muted)]">{t.qrModal.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQrModalOpen(false)}
            className="fw-btn fw-btn-ghost p-1.5"
            aria-label={t.app.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center">
          <div className="bg-white p-3 rounded-xl border border-[var(--border-subtle)] min-h-[244px] min-w-[244px] flex items-center justify-center">
            {loading || !data?.dataUrl ? (
              <div className="text-xs text-zinc-500">{t.app.loading}</div>
            ) : (
              <img src={data.dataUrl} alt="FenoWAT QR Code" className="w-56 h-56 block" />
            )}
          </div>

          {data?.availableUrls?.length > 1 && (
            <div className="w-full mt-4">
              <label className="block text-xs text-[var(--text-muted)] mb-1">{t.qrModal.selectUrl}</label>
              <select
                value={selectedUrl}
                onChange={(e) => {
                  setSelectedUrl(e.target.value);
                  generate(includeToken, e.target.value);
                }}
                className="fw-input w-full px-3 py-2 text-xs font-mono"
              >
                {data.availableUrls.map((u) => (
                  <option key={u.url} value={u.url}>
                    {u.label} — {u.url}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="w-full mt-3.5 flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={includeToken}
              onChange={(e) => {
                setIncludeToken(e.target.checked);
                generate(e.target.checked, selectedUrl);
              }}
              className="accent-[var(--accent)] w-4 h-4"
            />
            <span className="flex-1 text-[var(--text-secondary)]">{t.qrModal.oneTimeToggle}</span>
            <Shield className="w-3.5 h-3.5 text-[var(--ok)] shrink-0" />
          </label>

          {data?.url && (
            <div className="w-full mt-3 flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={data.url}
                className="fw-input flex-1 px-2.5 py-1.5 font-mono text-xs"
              />
              <button type="button" onClick={copyLink} className="fw-btn fw-btn-secondary px-2.5 py-1.5">
                {copied ? <Check className="w-4 h-4 text-[var(--ok)]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          )}

          {includeToken && (
            <p className="mt-2.5 text-[11px] text-[var(--text-muted)] text-center">{t.qrModal.expires}</p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button type="button" onClick={() => generate(includeToken, selectedUrl)} className="fw-btn fw-btn-secondary">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.qrModal.regenerate}
          </button>
          <button type="button" onClick={() => setQrModalOpen(false)} className="fw-btn fw-btn-primary">
            {t.app.close}
          </button>
        </div>
      </div>
    </div>
  );
}
