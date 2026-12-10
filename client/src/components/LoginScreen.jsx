import React, { useState } from 'react';
import { Lock, ArrowRight, ShieldCheck, Sun, Moon, Languages, Smartphone } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandMark } from './ui/BrandMark';

export function LoginScreen() {
  const { login, qrVerifying, t, theme, toggleTheme, lang, toggleLang } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pin.trim() || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(pin.trim());
    } catch (err) {
      setError(err.message || t.login.invalidPin);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--bg-canvas)] relative">
      <div className="fixed top-4 right-4 flex items-center gap-1.5">
        <button type="button" onClick={toggleLang} className="fw-btn fw-btn-secondary px-2.5 py-1.5 text-xs">
          <Languages className="w-3.5 h-3.5" />
          {lang.toUpperCase()}
        </button>
        <button type="button" onClick={toggleTheme} className="fw-btn fw-btn-secondary p-2" aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="w-full max-w-[400px] animate-fade-in">
        <div className="flex items-center gap-3 mb-6">
          <BrandMark size={40} />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)] leading-none">
              {t.app.name}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">{t.app.subtitle} · v2.0</p>
          </div>
        </div>

        <div className="fw-card p-6">
          {qrVerifying ? (
            <div className="py-8 flex flex-col items-center text-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
              <p className="text-sm font-medium text-[var(--text-primary)]">{t.login.verifyingQr}</p>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">{t.login.title}</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{t.login.subtitle}</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="fenowat-pin-input" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    {t.login.pinLabel}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="fenowat-pin-input"
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder={t.login.pinPlaceholder}
                      className="fw-input w-full pl-9 pr-3 py-2.5 font-mono tracking-wider"
                      autoComplete="current-password"
                      autoFocus
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="text-xs px-3 py-2 rounded-lg border text-[var(--danger)]"
                    style={{ backgroundColor: 'var(--danger-soft)', borderColor: 'rgba(239,68,68,0.25)' }}
                  >
                    {error}
                  </div>
                )}

                <button
                  id="fenowat-login-submit"
                  type="submit"
                  disabled={submitting || !pin.trim()}
                  className="fw-btn fw-btn-primary w-full py-2.5 text-sm font-semibold"
                >
                  <span>{submitting ? t.app.loading : t.login.submit}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-muted)]">
                <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-text)]" />
                <p className="leading-relaxed">{t.login.qrHint}</p>
              </div>
            </>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--ok)]" />
          <span>HMAC-SHA256 · Rate-Limited · Local LAN Session</span>
        </div>
      </div>
    </div>
  );
}
