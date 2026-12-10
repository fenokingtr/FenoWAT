import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from '../../lib/navItems';
import { BrandMark } from '../ui/BrandMark';
import { TopbarControls } from './TopbarControls';

export function SplitWorkspaceLayout({ renderModule }) {
  const { activeModule, setActiveModule, isReadOnly, t } = useApp();

  const rightTools = NAV_ITEMS.filter((item) => item.id !== 'terminal');
  const effectiveRight = activeModule === 'terminal' ? 'files' : activeModule;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={28} />
          <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
            {t.app.name} <span className="font-normal text-[var(--text-muted)]">· {t.layouts.split}</span>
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

      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-3 sm:p-4 max-w-[1800px] w-full mx-auto">
        {/* Left Pinned Pane: Compact Telemetry + Smart Terminal */}
        <div className="xl:col-span-5 flex flex-col gap-4 min-w-0">
          <div className="fw-card p-3.5">
            {renderModule('monitoring', { compact: true })}
          </div>
          <div className="fw-card p-3.5 flex-1 flex flex-col min-h-[420px]">
            {renderModule('terminal', { compact: true })}
          </div>
        </div>

        {/* Right Switchable Tool Pane */}
        <main className="xl:col-span-7 flex flex-col gap-3 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {rightTools.map((item) => {
              const Icon = item.icon;
              const active = effectiveRight === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className="fw-btn px-2.5 py-1.5 text-xs shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.nav[item.id]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-w-0">
            {renderModule(effectiveRight, { splitPane: true })}
          </div>
        </main>
      </div>
    </div>
  );
}
