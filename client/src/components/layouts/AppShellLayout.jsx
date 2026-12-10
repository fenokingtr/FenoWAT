import React, { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, Menu, X, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { NAV_ITEMS } from '../../lib/navItems';
import { BrandMark } from '../ui/BrandMark';
import { TopbarControls } from './TopbarControls';

export function AppShellLayout({ renderModule }) {
  const { activeModule, setActiveModule, isReadOnly, t } = useApp();
  const { clientsCount } = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const mobilePrimaryItems = NAV_ITEMS.filter((item) => item.mobilePrimary);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setActiveModule('overview')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <BrandMark size={30} />
            {!collapsed && (
              <div className="text-left min-w-0">
                <div className="text-sm font-bold tracking-tight leading-none truncate">{t.app.name}</div>
                <div className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">v2.0 · {clientsCount} {t.app.onlineClients}</div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(v => !v)}
            className="fw-btn fw-btn-ghost p-1.5"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                type="button"
                onClick={() => setActiveModule(item.id)}
                title={collapsed ? t.nav[item.id] : undefined}
                className={`w-full flex items-center gap-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                  collapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2'
                }`}
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon
                  className="w-4 h-4 shrink-0"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                />
                {!collapsed && <span className="truncate">{t.nav[item.id]}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
            <div className="flex items-center justify-between">
              <span>FenoWAT Engine</span>
              <span className="font-mono text-[var(--text-secondary)]">v2.0</span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="md:hidden flex items-center gap-2">
              <BrandMark size={26} />
            </div>
            <h1 className="text-sm sm:text-base font-semibold tracking-tight truncate">
              {t.nav[activeModule] || t.app.name}
            </h1>
          </div>

          <TopbarControls />
        </header>

        {isReadOnly && (
          <div
            className="px-4 py-1.5 text-xs flex items-center gap-2 border-b border-[var(--border-subtle)]"
            style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{t.app.readOnlyHint}</span>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-5 pb-24 md:pb-6 max-w-[1600px] w-full mx-auto">
          {renderModule(activeModule)}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] px-2 pt-1.5 pb-safe">
        <div className="grid grid-cols-5 gap-1">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveModule(item.id);
                  setMobileMenuOpen(false);
                }}
                className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium cursor-pointer"
                style={{ color: active ? 'var(--accent-text)' : 'var(--text-muted)' }}
              >
                <Icon className="w-4.5 h-4.5 mb-0.5" />
                <span className="truncate max-w-full px-1">{t.nav[item.id]}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(v => !v)}
            className="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-medium cursor-pointer"
            style={{ color: mobileMenuOpen ? 'var(--accent-text)' : 'var(--text-muted)' }}
          >
            {mobileMenuOpen ? <X className="w-4.5 h-4.5 mb-0.5" /> : <Menu className="w-4.5 h-4.5 mb-0.5" />}
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Modules Drawer */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full bg-[var(--bg-surface)] rounded-t-2xl border-t border-[var(--border-subtle)] p-4 pb-8 max-h-[75vh] overflow-y-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <BrandMark size={24} />
                <span className="font-semibold text-sm">{t.app.name}</span>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="fw-btn fw-btn-ghost p-1.5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium border cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <Icon className="w-4 h-4 shrink-0" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }} />
                    <span className="truncate">{t.nav[item.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
