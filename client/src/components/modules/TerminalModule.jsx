import React, { useState, useEffect, useRef } from 'react';
import { Terminal as TermIcon, Plus, X, Play, Square, Trash2, Zap } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { apiRequest } from '../../lib/api';
import { parseAnsiSegments } from '../../lib/format';
import { ConfirmModal } from '../ui/ConfirmModal';

function createInitialTab(id, title, welcomeText) {
  return {
    id,
    title,
    cwd: '~',
    running: false,
    lines: [{ type: 'info', text: welcomeText }],
    history: [],
    historyIdx: -1,
  };
}

export function TerminalModule({ compact = false }) {
  const { isReadOnly, t, addToast } = useApp();
  const { socket, connected } = useSocket();

  const [tabs, setTabs] = useState(() => [createInitialTab('tab-1', 'Shell 1', t.terminal.welcome)]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [input, setInput] = useState('');
  const [macros, setMacros] = useState([]);
  const [showAddMacro, setShowAddMacro] = useState(false);
  const [macroLabel, setMacroLabel] = useState('');
  const [macroCmd, setMacroCmd] = useState('');
  const [dangerPrompt, setDangerPrompt] = useState(null);

  const outputRef = useRef(null);
  const tabCounter = useRef(2);

  const activeTab = tabs.find(tb => tb.id === activeTabId) || tabs[0];

  // Load persisted macros
  useEffect(() => {
    apiRequest('/macros')
      .then((d) => setMacros(d.macros || []))
      .catch(() => {});
  }, []);

  // Init active tab cwd on socket connect
  useEffect(() => {
    if (socket && connected && activeTab) {
      socket.emit('terminal:init', { tabId: activeTab.id });
    }
  }, [socket, connected, activeTab?.id]);

  // Listen to streaming terminal events
  useEffect(() => {
    if (!socket) return;

    const onReady = ({ tabId, cwd }) => {
      setTabs(prev => prev.map(tb => (tb.id === tabId ? { ...tb, cwd } : tb)));
    };

    const onOutput = ({ tabId, stream, text }) => {
      setTabs(prev =>
        prev.map(tb =>
          tb.id === tabId
            ? { ...tb, lines: [...tb.lines.slice(-400), { type: stream, text }] }
            : tb
        )
      );
    };

    const onDone = ({ tabId, exitCode, cwd, error, requiresConfirmation, dangerReason, command }) => {
      if (requiresConfirmation) {
        setTabs(prev => prev.map(tb => (tb.id === tabId ? { ...tb, running: false } : tb)));
        setDangerPrompt({ tabId, command, reason: dangerReason });
        return;
      }

      setTabs(prev =>
        prev.map(tb => {
          if (tb.id !== tabId) return tb;
          const extra = [];
          if (error) extra.push({ type: 'stderr', text: `${error}\n` });
          if (exitCode !== 0 && !error) {
            extra.push({ type: 'meta', text: `[exit code ${exitCode}]\n` });
          }
          return {
            ...tb,
            cwd: cwd || tb.cwd,
            running: false,
            lines: [...tb.lines, ...extra],
          };
        })
      );
    };

    socket.on('terminal:ready', onReady);
    socket.on('terminal:output', onOutput);
    socket.on('terminal:done', onDone);

    return () => {
      socket.off('terminal:ready', onReady);
      socket.off('terminal:output', onOutput);
      socket.off('terminal:done', onDone);
    };
  }, [socket]);

  // Auto-scroll terminal output
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [activeTab?.lines]);

  const runCommand = (cmdRaw, force = false, targetTabId = activeTab.id) => {
    const cmd = String(cmdRaw ?? '').trim();
    if (!cmd || !socket || !connected) return;

    if (isReadOnly) {
      addToast(t.app.readOnlyHint, 'warning');
      return;
    }

    setTabs(prev =>
      prev.map(tb =>
        tb.id === targetTabId
          ? {
              ...tb,
              running: true,
              lines: [...tb.lines, { type: 'prompt', cwd: tb.cwd, text: cmd }],
              history: tb.history[0] === cmd ? tb.history : [cmd, ...tb.history].slice(0, 60),
              historyIdx: -1,
            }
          : tb
      )
    );

    socket.emit('terminal:exec', { tabId: targetTabId, command: cmd, force });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || activeTab.running) return;
    runCommand(input);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!activeTab.history.length) return;
      const nextIdx = Math.min(activeTab.history.length - 1, activeTab.historyIdx + 1);
      setTabs(prev => prev.map(tb => (tb.id === activeTab.id ? { ...tb, historyIdx: nextIdx } : tb)));
      setInput(activeTab.history[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = activeTab.historyIdx - 1;
      if (nextIdx < 0) {
        setTabs(prev => prev.map(tb => (tb.id === activeTab.id ? { ...tb, historyIdx: -1 } : tb)));
        setInput('');
      } else {
        setTabs(prev => prev.map(tb => (tb.id === activeTab.id ? { ...tb, historyIdx: nextIdx } : tb)));
        setInput(activeTab.history[nextIdx] || '');
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && activeTab.running) {
      e.preventDefault();
      socket?.emit('terminal:kill', { tabId: activeTab.id });
    }
  };

  const addTab = () => {
    const id = `tab-${tabCounter.current}`;
    const title = `Shell ${tabCounter.current}`;
    tabCounter.current += 1;
    setTabs(prev => [...prev, createInitialTab(id, title, t.terminal.welcome)]);
    setActiveTabId(id);
  };

  const closeTab = (id) => {
    if (tabs.length <= 1) return;
    socket?.emit('terminal:close', { tabId: id });
    const remaining = tabs.filter(tb => tb.id !== id);
    setTabs(remaining);
    if (activeTabId === id) setActiveTabId(remaining[0].id);
  };

  const clearTab = () => {
    setTabs(prev => prev.map(tb => (tb.id === activeTab.id ? { ...tb, lines: [] } : tb)));
  };

  const saveNewMacro = async (e) => {
    e.preventDefault();
    if (!macroLabel.trim() || !macroCmd.trim()) return;
    try {
      const { macro } = await apiRequest('/macros', {
        method: 'POST',
        body: { label: macroLabel, command: macroCmd },
      });
      setMacros(prev => [...prev, macro]);
      setMacroLabel('');
      setMacroCmd('');
      setShowAddMacro(false);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const removeMacro = async (id) => {
    try {
      await apiRequest(`/macros/${id}`, { method: 'DELETE' });
      setMacros(prev => prev.filter(m => m.id !== id));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className={`flex flex-col gap-3 animate-fade-in ${compact ? 'h-full' : ''}`}>
      {/* Terminal Tabs & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tb) => {
            const active = tb.id === activeTab.id;
            return (
              <div
                key={tb.id}
                onClick={() => setActiveTabId(tb.id)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border shrink-0 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                <TermIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{tb.title}</span>
                {tb.running && <span className="w-1.5 h-1.5 rounded-full bg-[var(--warn)] animate-pulse" />}
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tb.id);
                    }}
                    className="hover:text-[var(--danger)] p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button type="button" onClick={addTab} className="fw-btn fw-btn-ghost p-1.5" title={t.terminal.newTab}>
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {activeTab.running && (
            <button
              type="button"
              onClick={() => socket?.emit('terminal:kill', { tabId: activeTab.id })}
              className="fw-btn fw-btn-danger py-1 px-2.5 text-xs"
            >
              <Square className="w-3 h-3 fill-current" />
              {t.terminal.stop}
            </button>
          )}
          <button type="button" onClick={clearTab} className="fw-btn fw-btn-secondary py-1 px-2.5 text-xs">
            <Trash2 className="w-3.5 h-3.5" />
            {t.terminal.clear}
          </button>
        </div>
      </div>

      {/* Quick Macros Bar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-medium text-[var(--text-muted)] flex items-center gap-1 mr-1">
          <Zap className="w-3 h-3 text-[var(--accent)]" />
          {t.terminal.macros}:
        </span>
        {macros.map((m) => (
          <div key={m.id} className="inline-flex items-center rounded-md bg-[var(--bg-surface-2)] border border-[var(--border-subtle)] text-xs">
            <button
              type="button"
              disabled={isReadOnly || activeTab.running}
              onClick={() => runCommand(m.command)}
              className="px-2 py-1 hover:text-[var(--accent-text)] cursor-pointer disabled:opacity-50"
              title={m.command}
            >
              {m.label}
            </button>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => removeMacro(m.id)}
                className="pr-1.5 pl-0.5 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                aria-label="Remove macro"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
        {!isReadOnly && (
          <button
            type="button"
            onClick={() => setShowAddMacro(v => !v)}
            className="fw-btn fw-btn-ghost py-1 px-2 text-xs"
          >
            <Plus className="w-3 h-3" />
            {t.terminal.addMacro}
          </button>
        )}
      </div>

      {showAddMacro && (
        <form onSubmit={saveNewMacro} className="fw-card p-3 flex flex-wrap gap-2 items-center">
          <input
            type="text"
            value={macroLabel}
            onChange={(e) => setMacroLabel(e.target.value)}
            placeholder={t.terminal.macroLabel}
            className="fw-input px-2.5 py-1.5 text-xs flex-1 min-w-[120px]"
          />
          <input
            type="text"
            value={macroCmd}
            onChange={(e) => setMacroCmd(e.target.value)}
            placeholder={t.terminal.macroCmd}
            className="fw-input px-2.5 py-1.5 text-xs font-mono flex-[2] min-w-[180px]"
          />
          <button type="submit" className="fw-btn fw-btn-primary py-1.5 px-3 text-xs">
            {t.app.save}
          </button>
        </form>
      )}

      {/* Terminal Screen */}
      <div className="fw-terminal flex flex-col flex-1 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/8 flex items-center justify-between text-[11px] font-mono text-zinc-400">
          <span className="truncate">{activeTab.cwd}</span>
          <span className="shrink-0 ml-2">{activeTab.running ? 'RUNNING' : 'READY'}</span>
        </div>

        <div
          ref={outputRef}
          className={`p-3.5 font-mono text-xs leading-relaxed overflow-y-auto flex-1 space-y-1 ${
            compact ? 'min-h-[260px] max-h-[420px]' : 'min-h-[360px] max-h-[58vh]'
          }`}
        >
          {activeTab.lines.map((line, i) => {
            if (line.type === 'prompt') {
              return (
                <div key={i} className="pt-1.5 text-zinc-200 flex items-baseline gap-1.5 break-all">
                  <span className="text-rose-400 font-semibold shrink-0">{line.cwd} $</span>
                  <span className="font-medium">{line.text}</span>
                </div>
              );
            }
            if (line.type === 'info' || line.type === 'meta') {
              return (
                <div key={i} className="text-zinc-500 whitespace-pre-wrap break-words">
                  {line.text}
                </div>
              );
            }
            const segments = parseAnsiSegments(line.text);
            return (
              <div
                key={i}
                className={`whitespace-pre-wrap break-words ${line.type === 'stderr' ? 'text-rose-400' : 'text-zinc-200'}`}
              >
                {segments.map((seg, j) => (
                  <span
                    key={j}
                    style={{
                      color: seg.color || undefined,
                      fontWeight: seg.bold ? 600 : undefined,
                    }}
                  >
                    {seg.text}
                  </span>
                ))}
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-2.5 border-t border-white/10 flex items-center gap-2 bg-black/30">
          <span className="font-mono text-xs text-rose-400 font-semibold pl-1 shrink-0">$</span>
          <input
            id="terminal-command-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isReadOnly || activeTab.running}
            placeholder={isReadOnly ? t.app.readOnlyHint : t.terminal.placeholder}
            className="flex-1 bg-transparent border-0 text-zinc-100 font-mono text-xs sm:text-sm focus:outline-none placeholder:text-zinc-500"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            id="terminal-run-btn"
            type="submit"
            disabled={isReadOnly || activeTab.running || !input.trim()}
            className="fw-btn fw-btn-primary py-1.5 px-3 text-xs"
          >
            <Play className="w-3 h-3 fill-current" />
            {t.terminal.run}
          </button>
        </form>
      </div>

      <ConfirmModal
        open={Boolean(dangerPrompt)}
        title={t.terminal.dangerTitle}
        description={`${t.terminal.dangerDesc} (${dangerPrompt?.reason || ''}) — "${dangerPrompt?.command || ''}"`}
        confirmLabel={t.terminal.dangerForce}
        danger
        onConfirm={() => {
          if (dangerPrompt) {
            runCommand(dangerPrompt.command, true, dangerPrompt.tabId);
          }
        }}
        onClose={() => setDangerPrompt(null)}
      />
    </div>
  );
}
