import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  QrCode,
  Sun,
  Moon,
  Languages,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  LayoutGrid,
  Wifi,
  WifiOff,
  Gauge,
  PanelLeft,
  Columns2,
  Rows3,
  LayoutDashboard,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';

const LAYOUT_OPTIONS = [
  { id: 'appShell', icon: PanelLeft },
  { id: 'bento', icon: LayoutDashboard },
  { id: 'topTabs', icon: Rows3 },
  { id: 'split', icon: Columns2 },
];

export function TopbarControls({ compact = false }) {
  const {
    theme,
    toggleTheme,
    lang,
    toggleLang,
    layout,
    setLayout,
    lowBandwidth,
    setLowBandwidth,
    isReadOnly,
    updateSettings,
    setQrModalOpen,
    setCmdPaletteOpen,
    logout,
    addToast,
    t,
  } = useApp();

  const { connected, telemetry } = useSocket();
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setLayoutMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggleSecurityMode = async () => {
    try {
      const next = isReadOnly ? 'full' : 'readonly';
      await updateSettings({ securityMode: next });
      addToast(next === 'readonly' ? t.app.readOnly : t.app.fullControl, 'info', 2600);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const cpuVal = telemetry?.cpu?.total ?? null;
  const memVal = telemetry?.memory?.percent ?? null;

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
      {/* Live CPU / RAM micro-readout */}
      {!compact && telemetry && (
        <div className="hidden xl:flex items-center gap-2.5 px-2.5 py-1 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs font-mono tabular-nums">
          <span className="text-[var(--text-muted)]">
            CPU{' '}
            <strong className={cpuVal >= 85 ? 'text-[var(--danger)]' : 'text-[var(--text-primary)]'}>
              {cpuVal.toFixed(0)}%
            </strong>
          </span>
          <span className="w-px h-3 bg-[var(--border-strong)]" />
          <span className="text-[var(--text-muted)]">
            RAM{' '}
            <strong className={memVal >= 85 ? 'text-[var(--warn)]' : 'text-[var(--text-primary)]'}>
              {memVal.toFixed(0)}%
            </strong>
          </span>
        </div>
      )}

      {/* Connection status indicator */}
      <div
        className="fw-badge border"
        style={{
          backgroundColor: connected ? 'var(--ok-soft)' : 'var(--danger-soft)',
          color: connected ? 'var(--ok)' : 'var(--danger)',
          borderColor: 'transparent',
        }}
        title={connected ? t.app.connected : t.app.disconnected}
      >
        {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
        <span className="hidden sm:inline">{connected ? t.app.connected : t.app.disconnected}</span>
      </div>

      {/* Security Mode quick switch */}
      <button
        id="btn-security-mode"
        type="button"
        onClick={toggleSecurityMode}
        className="fw-badge cursor-pointer transition-opacity hover:opacity-90 border"
        style={{
          backgroundColor: isReadOnly ? 'var(--warn-soft)' : 'var(--accent-soft)',
          color: isReadOnly ? 'var(--warn)' : 'var(--accent-text)',
          borderColor: 'transparent',
        }}
        title={isReadOnly ? t.app.readOnlyHint : t.app.fullControl}
      >
        {isReadOnly ? <ShieldAlert className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
        <span className="hidden md:inline">{isReadOnly ? t.app.readOnly : t.app.fullControl}</span>
      </button>

      {/* Command Palette Search */}
      <button
        id="btn-command-palette"
        type="button"
        onClick={() => setCmdPaletteOpen(true)}
        className="fw-btn fw-btn-secondary px-2 py-1.5 text-xs"
        title={t.app.searchPlaceholder}
      >
        <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
        <span className="hidden lg:inline text-[var(--text-muted)] font-normal">Ctrl+K</span>
      </button>

      {/* Layout Switcher Dropdown */}
      <div className="relative" ref={menuRef}>
        <button
          id="btn-layout-switcher"
          type="button"
          onClick={() => setLayoutMenuOpen(v => !v)}
          className="fw-btn fw-btn-secondary px-2 py-1.5 text-xs"
          title={t.layouts.label}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{t.layouts[layout]}</span>
        </button>

        {layoutMenuOpen && (
          <div
            className="absolute right-0 mt-1.5 w-48 fw-card p-1.5 z-50 animate-fade-in"
            style={{ boxShadow: 'var(--shadow-modal)' }}
          >
            <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t.layouts.label}
            </div>
            {LAYOUT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = layout === opt.id;
              return (
                <button
                  key={opt.id}
                  id={`layout-opt-${opt.id}`}
                  type="button"
                  onClick={() => {
                    setLayout(opt.id);
                    setLayoutMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="flex-1 text-left">{t.layouts[opt.id]}</span>
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Data Saver / Low Bandwidth */}
      <button
        id="btn-low-bandwidth"
        type="button"
        onClick={() => setLowBandwidth(v => !v)}
        className={`fw-btn px-2 py-1.5 text-xs hidden sm:inline-flex ${
          lowBandwidth ? 'fw-btn-primary' : 'fw-btn-secondary'
        }`}
        title={t.app.lowBandwidth}
      >
        <Gauge className="w-3.5 h-3.5" />
      </button>

      {/* QR Connect Modal */}
      <button
        id="btn-qr-share"
        type="button"
        onClick={() => setQrModalOpen(true)}
        className="fw-btn fw-btn-secondary px-2 py-1.5 text-xs"
        title={t.app.qrShare}
      >
        <QrCode className="w-3.5 h-3.5" />
      </button>

      {/* Language TR / EN */}
      <button
        id="btn-lang-toggle"
        type="button"
        onClick={toggleLang}
        className="fw-btn fw-btn-secondary px-2 py-1.5 text-xs font-mono"
        title="TR / EN"
      >
        <Languages className="w-3.5 h-3.5 hidden sm:inline" />
        <span>{lang.toUpperCase()}</span>
      </button>

      {/* Theme Dark / Light */}
      <button
        id="btn-theme-toggle"
        type="button"
        onClick={toggleTheme}
        className="fw-btn fw-btn-secondary px-2 py-1.5 text-xs"
        title="Theme"
      >
        {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
      </button>

      {/* Sign out */}
      <button
        id="btn-logout"
        type="button"
        onClick={logout}
        className="fw-btn fw-btn-ghost px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--danger)]"
        title={t.app.logout}
      >
        <LogOut className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
