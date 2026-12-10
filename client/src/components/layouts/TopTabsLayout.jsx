import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from '../../lib/navItems';
import { BrandMark } from '../ui/BrandMark';
import { TopbarControls } from './TopbarControls';

export function TopTabsLayout({ renderModule }) {
  const { activeModule, setActiveModule, isReadOnly, t } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={28} />
            <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">{t.app.name}</h1>
          </div>
          <TopbarControls />
        </div>

        {/* Horizontal Tab Strip */}
        <div className="border-t border-[var(--border-subtle)] overflow-x-auto">
          <nav className="max-w-[1600px] mx-auto px-3 sm:px-5 flex items-center gap-1 py-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.nav[item.id]}</span>
                </button>
              );
            })}
          </nav>
        </div>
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

      <main className="flex-1 p-3 sm:p-5 max-w-[1600px] w-full mx-auto">
        {renderModule(activeModule)}
      </main>
    </div>
  );
}
