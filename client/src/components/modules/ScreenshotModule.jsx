import React, { useState, useEffect, useCallback } from 'react';
import { Camera, Download, Maximize2, X, Monitor, RefreshCw, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { formatBytes, formatDateTime } from '../../lib/format';

export function ScreenshotModule() {
  const { t, lang, lowBandwidth, addToast } = useApp();
  const [displays, setDisplays] = useState([]);
  const [displayId, setDisplayId] = useState('');
  const [format, setFormat] = useState(() => (lowBandwidth ? 'jpg' : 'png'));
  const [autoInterval, setAutoInterval] = useState(0); // 0 = off, else ms
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    apiRequest('/screenshot/displays')
      .then((d) => setDisplays(d.displays || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (lowBandwidth) setFormat('jpg');
  }, [lowBandwidth]);

  const capture = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/screenshot/capture', {
        method: 'POST',
        body: { displayId: displayId === '' ? null : displayId, format },
      });
      setResult(data);
      if (data.displays?.length) setDisplays(data.displays);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [displayId, format, addToast]);

  useEffect(() => {
    if (!autoInterval) return;
    capture();
    const timer = setInterval(capture, autoInterval);
    return () => clearInterval(timer);
  }, [autoInterval, capture]);

  const downloadImage = () => {
    if (!result?.dataUrl) return;
    const a = document.createElement('a');
    a.href = result.dataUrl;
    a.download = `fenowat-screen-${Date.now()}.${result.format || 'png'}`;
    a.click();
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="fw-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={loading} onClick={capture} className="fw-btn fw-btn-primary text-xs">
            <Camera className={`w-3.5 h-3.5 ${loading ? 'animate-pulse' : ''}`} />
            {loading ? t.app.loading : t.screenshot.capture}
          </button>

          {displays.length > 1 && (
            <select
              value={displayId}
              onChange={(e) => setDisplayId(e.target.value)}
              className="fw-input px-2.5 py-1.5 text-xs"
            >
              <option value="">{t.screenshot.display}: Primary</option>
              {displays.map((d, idx) => (
                <option key={String(d.id)} value={String(d.id)}>
                  {d.name || `Display ${idx + 1}`} {d.width ? `(${d.width}x${d.height})` : ''}
                </option>
              ))}
            </select>
          )}

          <select
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="fw-input px-2.5 py-1.5 text-xs font-mono"
          >
            <option value="png">PNG</option>
            <option value="jpg">JPEG</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <RefreshCw className={`w-3.5 h-3.5 ${autoInterval ? 'text-[var(--ok)] animate-spin' : ''}`} />
            <span>{t.screenshot.autoRefresh}:</span>
            <select
              value={autoInterval}
              onChange={(e) => setAutoInterval(Number(e.target.value))}
              className="fw-input px-2 py-1.5 text-xs font-mono"
            >
              <option value={0}>{t.screenshot.off}</option>
              <option value={2000}>{t.screenshot.every} 2s</option>
              <option value={5000}>{t.screenshot.every} 5s</option>
              <option value={10000}>{t.screenshot.every} 10s</option>
            </select>
          </label>
        </div>

        {result?.available && (
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setLightbox(true)} className="fw-btn fw-btn-secondary text-xs">
              <Maximize2 className="w-3.5 h-3.5" />
              {t.screenshot.fullscreen}
            </button>
            <button type="button" onClick={downloadImage} className="fw-btn fw-btn-secondary text-xs">
              <Download className="w-3.5 h-3.5" />
              {t.screenshot.download}
            </button>
          </div>
        )}
      </div>

      <div className="fw-card p-4 min-h-[340px] flex flex-col items-center justify-center">
        {!result ? (
          <div className="text-center max-w-sm space-y-2.5 py-12">
            <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface-2)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
              <Monitor className="w-6 h-6" />
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{t.screenshot.placeholder}</p>
          </div>
        ) : result.available ? (
          <div className="w-full space-y-2">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)] font-mono">
              <span>{formatDateTime(result.timestamp, lang)}</span>
              <span>{result.format?.toUpperCase()} · {formatBytes(result.size)}</span>
            </div>
            <img
              src={result.dataUrl}
              alt="Host screenshot"
              onClick={() => setLightbox(true)}
              className="w-full max-h-[65vh] object-contain rounded-lg border border-[var(--border-subtle)] cursor-zoom-in bg-black"
            />
          </div>
        ) : (
          <div className="text-center max-w-md space-y-2.5 py-10">
            <div className="w-11 h-11 rounded-xl bg-[var(--warn-soft)] text-[var(--warn)] flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold">{t.screenshot.headlessTitle}</h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{result.error}</p>
          </div>
        )}
      </div>

      {lightbox && result?.available && (
        <div
          className="fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            onClick={() => setLightbox(false)}
            className="fixed top-4 right-4 fw-btn fw-btn-secondary p-2"
            aria-label={t.app.close}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={result.dataUrl}
            alt="Fullscreen screenshot"
            className="max-w-full max-h-full object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
