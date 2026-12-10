import React, { useState, useEffect, useMemo } from 'react';
import { RefreshCw, Search, Skull, Layers, Cog, ArrowUpDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { formatBytes } from '../../lib/format';
import { ConfirmModal } from '../ui/ConfirmModal';

export function ProcessManagerModule() {
  const { isReadOnly, t, addToast } = useApp();
  const [tab, setTab] = useState('processes');
  const [procData, setProcData] = useState({ summary: { all: 0, running: 0, sleeping: 0 }, list: [] });
  const [servicesData, setServicesData] = useState({ services: [], note: '' });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('cpu');
  const [sortDir, setSortDir] = useState('desc');
  const [killTarget, setKillTarget] = useState(null);

  const loadProcesses = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/processes');
      setProcData(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadServices = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/services');
      setServicesData(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'processes') loadProcesses();
    else loadServices();
  }, [tab]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir(d => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'name' || col === 'pid' ? 'asc' : 'desc');
    }
  };

  const filteredProcesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (procData.list || []).filter(p => {
      if (!q) return true;
      return (
        String(p.pid).includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.user.toLowerCase().includes(q) ||
        p.command.toLowerCase().includes(q)
      );
    });
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'pid') cmp = a.pid - b.pid;
      else if (sortBy === 'mem') cmp = a.mem - b.mem;
      else cmp = a.cpu - b.cpu;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [procData.list, search, sortBy, sortDir]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (servicesData.services || []).filter(s => {
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    });
  }, [servicesData.services, search]);

  const confirmKill = async () => {
    if (!killTarget) return;
    try {
      await apiRequest(`/processes/${killTarget.pid}/kill`, { method: 'POST' });
      addToast(`PID ${killTarget.pid} terminated`, 'success');
      setTimeout(loadProcesses, 500);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Top Tabs & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab('processes')}
            className="fw-btn px-3 py-1.5 text-xs"
            style={{
              backgroundColor: tab === 'processes' ? 'var(--accent)' : 'transparent',
              color: tab === 'processes' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            <Layers className="w-3.5 h-3.5" />
            {t.processes.tabProcesses}
          </button>
          <button
            type="button"
            onClick={() => setTab('services')}
            className="fw-btn px-3 py-1.5 text-xs"
            style={{
              backgroundColor: tab === 'services' ? 'var(--accent)' : 'transparent',
              color: tab === 'services' ? '#fff' : 'var(--text-secondary)',
            }}
          >
            <Cog className="w-3.5 h-3.5" />
            {t.processes.tabServices}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === 'processes' && (
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono">
              <span className="fw-badge bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {t.processes.total}: {procData.summary.all}
              </span>
              <span className="fw-badge bg-[var(--ok-soft)] text-[var(--ok)]">
                {t.processes.running}: {procData.summary.running}
              </span>
              <span className="fw-badge bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                {t.processes.sleeping}: {procData.summary.sleeping}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => (tab === 'processes' ? loadProcesses() : loadServices())}
            className="fw-btn fw-btn-secondary text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.app.refresh}
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="fw-card overflow-hidden">
        <div className="p-3 border-b border-[var(--border-subtle)]">
          <div className="relative max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.processes.search}
              className="fw-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {tab === 'processes' ? (
          <div className="overflow-x-auto max-h-[62vh] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('pid')}>
                    <span className="inline-flex items-center gap-1">PID <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('name')}>
                    <span className="inline-flex items-center gap-1">{t.files.name} <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-3 hidden md:table-cell">User</th>
                  <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('cpu')}>
                    <span className="inline-flex items-center gap-1">CPU % <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-3 text-right cursor-pointer" onClick={() => toggleSort('mem')}>
                    <span className="inline-flex items-center gap-1">MEM % <ArrowUpDown className="w-3 h-3" /></span>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">RSS</th>
                  <th className="py-2.5 px-3 text-right">{t.app.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredProcesses.map((p) => (
                  <tr key={p.pid} className="hover:bg-[var(--bg-surface-2)]/70">
                    <td className="py-2 px-3 font-mono text-[var(--text-muted)] tabular-nums">{p.pid}</td>
                    <td className="py-2 px-3">
                      <div className="font-medium text-[var(--text-primary)] truncate max-w-[200px] sm:max-w-[280px]">{p.name}</div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] truncate max-w-[220px] sm:max-w-[340px]">
                        {p.command}
                      </div>
                    </td>
                    <td className="py-2 px-3 font-mono text-[var(--text-secondary)] hidden md:table-cell">{p.user || '—'}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      <span className={p.cpu >= 50 ? 'text-[var(--danger)] font-semibold' : ''}>{p.cpu.toFixed(1)}%</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{p.mem.toFixed(1)}%</td>
                    <td className="py-2 px-3 text-right font-mono text-[var(--text-muted)] hidden sm:table-cell tabular-nums">
                      {formatBytes(p.memRss)}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => setKillTarget(p)}
                        className="fw-btn fw-btn-danger py-1 px-2 text-[11px]"
                        title={t.processes.kill}
                      >
                        <Skull className="w-3 h-3" />
                        <span className="hidden sm:inline">{t.processes.kill}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[62vh] overflow-y-auto">
            {servicesData.note && !filteredServices.length ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">{servicesData.note}</div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-2.5 px-3">{t.processes.serviceName}</th>
                    <th className="py-2.5 px-3">{t.processes.status}</th>
                    <th className="py-2.5 px-3">{t.processes.description}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredServices.map((s, idx) => (
                    <tr key={`${s.name}-${idx}`} className="hover:bg-[var(--bg-surface-2)]/70">
                      <td className="py-2 px-3 font-mono font-medium">{s.name}</td>
                      <td className="py-2 px-3">
                        <span
                          className="fw-badge"
                          style={{
                            backgroundColor:
                              s.active === 'active' || s.active === 'running' ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
                            color:
                              s.active === 'active' || s.active === 'running' ? 'var(--ok)' : 'var(--text-muted)',
                          }}
                        >
                          {s.active} {s.sub ? `(${s.sub})` : ''}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-[var(--text-secondary)]">{s.description || '—'}</td>
                    </tr>
                  ))}
                  {!filteredServices.length && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[var(--text-muted)]">{t.app.noData}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(killTarget)}
        title={t.processes.killConfirmTitle}
        description={`${killTarget?.name || ''} (PID ${killTarget?.pid || ''}) — ${t.processes.killConfirmDesc}`}
        confirmLabel={t.processes.kill}
        danger
        onConfirm={confirmKill}
        onClose={() => setKillTarget(null)}
      />
    </div>
  );
}
