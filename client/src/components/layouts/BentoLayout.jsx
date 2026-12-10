import React, { useState } from 'react';
import { Maximize2, Minimize2, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from '../../lib/navItems';
import { BrandMark } from '../ui/BrandMark';
import { TopbarControls } from './TopbarControls';

const BENTO_SECTIONS = [
  { id: 'overview', span: 'lg:col-span-2' },
  { id: 'monitoring', span: 'lg:col-span-2' },
  { id: 'terminal', span: 'lg:col-span-1' },
  { id: 'files', span: 'lg:col-span-1' },
  { id: 'processes', span: 'lg:col-span-1' },
  { id: 'network', span: 'lg:col-span-1' },
  { id: 'screenshot', span: 'lg:col-span-1' },
  { id: 'sysinfo', span: 'lg:col-span-1' },
  { id: 'tools', span: 'lg:col-span-1' },
  { id: 'clipboard', span: 'lg:col-span-1' },
  { id: 'scheduler', span: 'lg:col-span-1' },
  { id: 'security', span: 'lg:col-span-1' },
];

export function BentoLayout({ renderModule }) {
  const { isReadOnly, t } = useApp();
  const [focusedId, setFocusedId] = useState(null);

  const scrollToSection = (id) => {
    setFocusedId(null);
    setTimeout(() => {
      document.getElementById(`bento-sec-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={28} />
          <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
            {t.app.name} <span className="font-normal text-[var(--text-muted)]">· {t.layouts.bento}</span>
          </h1>
        </div>
        <TopbarControls />
      </header>

      {/* Quick Jump Bar */}
      <div className="sticky top-14 z-20 px-3 sm:px-5 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md overflow-x-auto">
        <div className="flex items-center gap-1.5 max-w-[1600px] mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = focusedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="fw-btn px-2.5 py-1 text-xs shrink-0"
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
      </div>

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
        {focusedId ? (
          <div className="space-y-3 animate-fade-in">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t.nav[focusedId]}</h2>
              <button type="button" onClick={() => setFocusedId(null)} className="fw-btn fw-btn-secondary text-xs">
                <Minimize2 className="w-3.5 h-3.5" />
                {t.layouts.bento}
              </button>
            </div>
            {renderModule(focusedId)}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {BENTO_SECTIONS.map((sec) => (
              <section
                key={sec.id}
                id={`bento-sec-${sec.id}`}
                className={`${sec.span} scroll-mt-28 flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t.nav[sec.id]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFocusedId(sec.id)}
                    className="fw-btn fw-btn-ghost p-1 text-xs"
                    title="Expand"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="fw-card p-3 sm:p-4 overflow-hidden">
                  {renderModule(sec.id, { compact: true })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
