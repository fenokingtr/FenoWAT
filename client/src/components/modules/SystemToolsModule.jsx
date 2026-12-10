import React, { useState, useEffect, useMemo } from 'react';
import {
  ScrollText,
  KeyRound,
  Power,
  Database,
  RefreshCw,
  Eye,
  EyeOff,
  Lock,
  Moon,
  RotateCcw,
  PowerOff,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { ConfirmModal } from '../ui/ConfirmModal';

const REG_PRESETS = [
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion',
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run',
  'HKLM\\SYSTEM\\CurrentControlSet\\Control\\ComputerName\\ComputerName',
];

export function SystemToolsModule() {
  const { isReadOnly, serverMeta, t, addToast } = useApp();
  const [tab, setTab] = useState('logs');

  // Logs
  const [logs, setLogs] = useState({ source: '', lines: [] });
  const [logFilter, setLogFilter] = useState('');
  const [logsLoading, setLogsLoading] = useState(false);

  // Env vars
  const [envVars, setEnvVars] = useState([]);
  const [envFilter, setEnvFilter] = useState('');
  const [revealedKeys, setRevealedKeys] = useState({});

  // Power
  const [powerConfirm, setPowerConfirm] = useState(null);

  // Registry
  const [regPath, setRegPath] = useState(REG_PRESETS[0]);
  const [regResult, setRegResult] = useState(null);
  const [regLoading, setRegLoading] = useState(false);

  const loadLogs = async () => {
    setLogsLoading(true);
    try {
      const data = await apiRequest('/tools/logs?lines=150');
      setLogs(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLogsLoading(false);
    }
  };

  const loadEnv = async () => {
    try {
      const data = await apiRequest('/tools/env');
      setEnvVars(data.variables || []);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  useEffect(() => {
    if (tab === 'logs') loadLogs();
    if (tab === 'env') loadEnv();
  }, [tab]);

  const filteredLogs = useMemo(() => {
    const q = logFilter.trim().toLowerCase();
    return (logs.lines || []).filter(line => !q || line.toLowerCase().includes(q));
  }, [logs.lines, logFilter]);

  const filteredEnv = useMemo(() => {
    const q = envFilter.trim().toLowerCase();
    return envVars.filter(v => !q || v.key.toLowerCase().includes(q));
  }, [envVars, envFilter]);

  const runPowerAction = async (action) => {
    try {
      const res = await apiRequest('/tools/power', {
        method: 'POST',
        body: { action, confirm: true },
      });
      addToast(res.output || `Action "${action}" executed`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const queryRegistry = async (targetPath = regPath) => {
    if (!targetPath.trim()) return;
    setRegLoading(true);
    try {
      const data = await apiRequest('/tools/registry/read', {
        method: 'POST',
        body: { path: targetPath.trim() },
      });
      setRegResult(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setRegLoading(false);
    }
  };

  const powerCards = [
    { id: 'lock', label: t.tools.lock, icon: Lock, danger: false },
    { id: 'sleep', label: t.tools.sleep, icon: Moon, danger: false },
    { id: 'restart', label: t.tools.restart, icon: RotateCcw, danger: true },
    { id: 'shutdown', label: t.tools.shutdown, icon: PowerOff, danger: true },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto w-fit max-w-full">
        {[
          { id: 'logs', label: t.tools.tabLogs, icon: ScrollText },
          { id: 'env', label: t.tools.tabEnv, icon: KeyRound },
          { id: 'power', label: t.tools.tabPower, icon: Power },
          { id: 'registry', label: t.tools.tabRegistry, icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className="fw-btn px-3 py-1.5 text-xs shrink-0"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'transparent',
                color: active ? '#fff' : 'var(--text-secondary)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* System Logs */}
      {tab === 'logs' && (
        <div className="fw-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logFilter}
                onChange={(e) => setLogFilter(e.target.value)}
                placeholder={t.tools.logFilter}
                className="fw-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              {logs.source && (
                <span className="fw-badge bg-[var(--bg-surface-2)] text-[var(--text-muted)] font-mono">
                  {logs.source}
                </span>
              )}
              <button type="button" onClick={loadLogs} className="fw-btn fw-btn-secondary text-xs">
                <RefreshCw className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`} />
                {t.app.refresh}
              </button>
            </div>
          </div>

          <div className="fw-terminal p-3 font-mono text-xs max-h-[58vh] overflow-auto space-y-0.5">
            {filteredLogs.length ? (
              filteredLogs.map((line, i) => (
                <div
                  key={i}
                  className={`whitespace-pre-wrap break-all ${
                    /error|fail|crit|fatal/i.test(line)
                      ? 'text-rose-400'
                      : /warn/i.test(line)
                        ? 'text-amber-400'
                        : 'text-zinc-300'
                  }`}
                >
                  {line}
                </div>
              ))
            ) : (
              <div className="text-zinc-500 py-6 text-center">{logsLoading ? t.app.loading : t.app.noData}</div>
            )}
          </div>
        </div>
      )}

      {/* Environment Variables */}
      {tab === 'env' && (
        <div className="fw-card overflow-hidden">
          <div className="p-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={envFilter}
                onChange={(e) => setEnvFilter(e.target.value)}
                placeholder={t.tools.envFilter}
                className="fw-input w-full pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <span className="text-xs font-mono text-[var(--text-muted)]">{filteredEnv.length} vars</span>
          </div>
          <div className="overflow-x-auto max-h-[58vh] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredEnv.map((v) => {
                  const shown = !v.sensitive || revealedKeys[v.key];
                  return (
                    <tr key={v.key} className="hover:bg-[var(--bg-surface-2)]/70">
                      <td className="py-2 px-3 font-semibold text-[var(--accent-text)] whitespace-nowrap">{v.key}</td>
                      <td className="py-2 px-3 text-[var(--text-secondary)] break-all">
                        {shown ? v.rawValue : v.value}
                      </td>
                      <td className="py-2 px-3 text-right w-14">
                        {v.sensitive && (
                          <button
                            type="button"
                            onClick={() => setRevealedKeys(p => ({ ...p, [v.key]: !p[v.key] }))}
                            className="fw-btn fw-btn-ghost p-1"
                            title={t.tools.revealSecret}
                          >
                            {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Power & Session Controls */}
      {tab === 'power' && (
        <div className="space-y-4">
          <div
            className="fw-card p-3.5 flex items-start gap-3 text-xs"
            style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)', borderColor: 'rgba(245,158,11,0.25)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{t.tools.powerWarning}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {powerCards.map((p) => {
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setPowerConfirm(p)}
                  className="fw-card fw-card-interactive p-5 flex flex-col items-start gap-3 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: p.danger ? 'var(--danger-soft)' : 'var(--bg-surface-2)',
                      color: p.danger ? 'var(--danger)' : 'var(--text-primary)',
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{p.label}</div>
                    <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5">{p.id}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Windows Registry Browser */}
      {tab === 'registry' && (
        <div className="fw-card p-4 space-y-3">
          {!serverMeta?.isWindows ? (
            <div className="py-10 text-center space-y-2 max-w-md mx-auto">
              <Database className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <p className="text-sm font-medium">{t.tools.tabRegistry}</p>
              <p className="text-xs text-[var(--text-secondary)]">
                {t.tools.regNonWindows} <code className="font-mono text-[var(--accent-text)]">{serverMeta?.platform || 'linux'}</code>
              </p>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  queryRegistry(regPath);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={regPath}
                  onChange={(e) => setRegPath(e.target.value)}
                  placeholder={t.tools.regPathPlaceholder}
                  className="fw-input flex-1 px-3 py-2 text-xs font-mono"
                />
                <button type="submit" disabled={regLoading} className="fw-btn fw-btn-primary text-xs">
                  {regLoading ? t.app.loading : t.tools.regRead}
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {REG_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setRegPath(preset);
                      queryRegistry(preset);
                    }}
                    className="fw-btn fw-btn-secondary py-1 px-2 text-[11px] font-mono"
                  >
                    {preset.split('\\').slice(-2).join('\\')}
                  </button>
                ))}
              </div>

              {regResult && (
                <div className="space-y-3">
                  {regResult.error && (
                    <div className="text-xs text-[var(--danger)]">{regResult.error}</div>
                  )}
                  {regResult.subkeys?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {regResult.subkeys.map((sk) => (
                        <button
                          key={sk}
                          type="button"
                          onClick={() => {
                            setRegPath(sk);
                            queryRegistry(sk);
                          }}
                          className="fw-btn fw-btn-ghost py-1 px-2 text-[11px] font-mono border border-[var(--border-subtle)]"
                        >
                          {sk.split('\\').pop()}
                        </button>
                      ))}
                    </div>
                  )}
                  <pre className="fw-terminal p-3 text-xs font-mono max-h-[45vh] overflow-auto whitespace-pre-wrap">
                    {regResult.content || t.app.noData}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <ConfirmModal
        open={Boolean(powerConfirm)}
        title={powerConfirm?.label || ''}
        description={t.tools.powerWarning}
        confirmLabel={powerConfirm?.label}
        danger
        requireTypedText={powerConfirm?.id || ''}
        onConfirm={() => powerConfirm && runPowerAction(powerConfirm.id)}
        onClose={() => setPowerConfirm(null)}
      />
    </div>
  );
}
