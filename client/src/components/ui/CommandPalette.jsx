import React, { useState, useEffect, useMemo } from 'react';
import { Search, Sun, Moon, Languages, QrCode, LayoutGrid, Shield, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from '../../lib/navItems';

export function CommandPalette() {
  const {
    cmdPaletteOpen,
    setCmdPaletteOpen,
    setActiveModule,
    toggleTheme,
    theme,
    toggleLang,
    lang,
    setQrModalOpen,
    setLayout,
    updateSettings,
    isReadOnly,
    addToast,
    t,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (cmdPaletteOpen) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [cmdPaletteOpen]);

  const actions = useMemo(() => {
    const navActions = NAV_ITEMS.map((item) => ({
      id: `nav-${item.id}`,
      label: t.nav[item.id],
      group: 'Modules',
      icon: item.icon,
      run: () => setActiveModule(item.id),
    }));

    const systemActions = [
      {
        id: 'act-theme',
        label: theme === 'dark' ? 'Switch to Light Mode / Aydınlık Tema' : 'Switch to Dark Mode / Karanlık Tema',
        group: 'Quick Actions',
        icon: theme === 'dark' ? Sun : Moon,
        run: toggleTheme,
      },
      {
        id: 'act-lang',
        label: lang === 'tr' ? 'Switch Language to English (EN)' : 'Dili Türkçe Yap (TR)',
        group: 'Quick Actions',
        icon: Languages,
        run: toggleLang,
      },
      {
        id: 'act-qr',
        label: t.qrModal.title,
        group: 'Quick Actions',
        icon: QrCode,
        run: () => setQrModalOpen(true),
      },
      {
        id: 'act-mode',
        label: isReadOnly ? `${t.app.fullControl} →` : `${t.app.readOnly} →`,
        group: 'Quick Actions',
        icon: Shield,
        run: async () => {
          const next = isReadOnly ? 'full' : 'readonly';
          await updateSettings({ securityMode: next });
          addToast(next === 'readonly' ? t.app.readOnly : t.app.fullControl, 'info');
        },
      },
      ...['appShell', 'bento', 'topTabs', 'split'].map((lay) => ({
        id: `lay-${lay}`,
        label: `${t.layouts.label}: ${t.layouts[lay]}`,
        group: 'Layouts',
        icon: LayoutGrid,
        run: () => setLayout(lay),
      })),
    ];

    const all = [...navActions, ...systemActions];
    if (!query.trim()) return all;
    const q = query.trim().toLowerCase();
    return all.filter((a) => a.label.toLowerCase().includes(q) || a.id.toLowerCase().includes(q));
  }, [t, theme, lang, isReadOnly, query, setActiveModule, toggleTheme, toggleLang, setQrModalOpen, setLayout, updateSettings, addToast]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!cmdPaletteOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setCmdPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(actions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && actions[selectedIdx]) {
      e.preventDefault();
      actions[selectedIdx].run();
      setCmdPaletteOpen(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center pt-[12vh] p-4 bg-black/65 backdrop-blur-xs animate-fade-in"
      onClick={() => setCmdPaletteOpen(false)}
    >
      <div
        className="fw-card max-w-lg w-full overflow-hidden"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.app.searchPlaceholder}
            className="flex-1 bg-transparent border-0 text-sm text-[var(--text-primary)] focus:outline-none"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setCmdPaletteOpen(false)}
            className="fw-btn fw-btn-ghost p-1"
            aria-label={t.app.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {actions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">{t.app.noData}</div>
          ) : (
            actions.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    item.run();
                    setCmdPaletteOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }} />
                  <span className="flex-1 truncate font-medium">{item.label}</span>
                  <span className="text-[11px] text-[var(--text-muted)]">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
