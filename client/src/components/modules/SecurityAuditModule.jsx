import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Download,
  Trash2,
  Search,
  RefreshCw,
  Laptop,
  Bell,
  Save,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { apiRequest } from '../../lib/api';
import { formatDateTime } from '../../lib/format';

export function SecurityAuditModule() {
  const { settings, updateSettings, isReadOnly, t, lang, addToast } = useApp();
  const { latestAudit } = useSocket();

  const [sessionsData, setSessionsData] = useState({ currentSessionId: '', sessions: [], connectedSockets: 0 });
  const [auditEntries, setAuditEntries] = useState([]);
  const [filter, setFilter] = useState('');
  const [thresholds, setThresholds] = useState(settings.alertThresholds || { cpu: 85, memory: 85, temperature: 80 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (settings.alertThresholds) setThresholds(settings.alertThresholds);
  }, [settings.alertThresholds]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sess, audit] = await Promise.all([
        apiRequest('/auth/sessions'),
        apiRequest('/audit?limit=250'),
      ]);
      setSessionsData(sess);
      setAuditEntries(audit.entries || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (latestAudit) {
      setAuditEntries(prev => [latestAudit, ...prev.filter(e => e.id !== latestAudit.id)].slice(0, 250));
    }
  }, [latestAudit]);

  const setMode = async (mode) => {
    try {
      await updateSettings({ securityMode: mode });
      addToast(mode === 'readonly' ? t.app.readOnly : t.app.fullControl, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const saveThresholds = async (e) => {
    e.preventDefault();
    try {
      await updateSettings({ alertThresholds: thresholds });
      addToast(t.app.save, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const revokeSession = async (id) => {
    try {
      await apiRequest(`/auth/sessions/${id}`, { method: 'DELETE' });
      loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const clearAudit = async () => {
    try {
      await apiRequest('/audit', { method: 'DELETE' });
      loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const exportAudit = () => {
    const blob = new Blob([JSON.stringify(auditEntries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fenowat-audit-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredAudit = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return auditEntries.filter(e => {
      if (!q) return true;
      return (
        e.action.toLowerCase().includes(q) ||
        e.detail.toLowerCase().includes(q) ||
        (e.ip || '').toLowerCase().includes(q)
      );
    });
  }, [auditEntries, filter]);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Security Mode Switch */}
        <div className="fw-card p-4 space-y-3">
          <h2 className="text-sm font-semibold">{t.security.modeTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('readonly')}
              className="p-3.5 rounded-xl border text-left cursor-pointer transition-colors"
              style={{
                backgroundColor: isReadOnly ? 'var(--warn-soft)' : 'var(--bg-surface-2)',
                borderColor: isReadOnly ? 'var(--warn)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: isReadOnly ? 'var(--warn)' : 'var(--text-primary)' }}>
                <ShieldAlert className="w-4 h-4" />
                {t.app.readOnly}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                {t.security.modeReadOnlyDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('full')}
              className="p-3.5 rounded-xl border text-left cursor-pointer transition-colors"
              style={{
                backgroundColor: !isReadOnly ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                borderColor: !isReadOnly ? 'var(--accent)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: !isReadOnly ? 'var(--accent-text)' : 'var(--text-primary)' }}>
                <ShieldCheck className="w-4 h-4" />
                {t.app.fullControl}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                {t.security.modeFullDesc}
              </p>
            </button>
          </div>
        </div>

        {/* Alert Thresholds */}
        <form onSubmit={saveThresholds} className="fw-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--accent)]" />
              {t.security.thresholdsTitle}
            </h2>
            <button type="submit" className="fw-btn fw-btn-primary py-1 px-2.5 text-xs">
              <Save className="w-3.5 h-3.5" />
              {t.app.save}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { key: 'cpu', label: 'CPU (%)', unit: '%' },
              { key: 'memory', label: 'RAM (%)', unit: '%' },
              { key: 'temperature', label: 'Temp (°C)', unit: '°C' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block text-xs text-[var(--text-muted)] mb-1">{item.label}</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={thresholds[item.key]}
                  onChange={(e) => setThresholds(p => ({ ...p, [item.key]: Number(e.target.value) }))}
                  className="fw-input w-full px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </form>
      </div>

      {/* Active Sessions */}
      <div className="fw-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[var(--accent)]" />
            {t.security.sessionsTitle} ({sessionsData.sessions.length})
          </h2>
          <button type="button" onClick={loadAll} className="fw-btn fw-btn-secondary py-1 px-2.5 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t.app.refresh}
          </button>
        </div>
        <div className="divide-y divide-[var(--border-subtle)] text-xs">
          {sessionsData.sessions.map((s) => {
            const isCurrent = s.id === sessionsData.currentSessionId;
            return (
              <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{s.ip}</span>
                    <span className="fw-badge bg-[var(--bg-surface-2)] text-[var(--text-secondary)] uppercase">
                      {s.method}
                    </span>
                    {isCurrent && (
                      <span className="fw-badge bg-[var(--ok-soft)] text-[var(--ok)]">
                        {t.security.currentSession}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate max-w-xl mt-0.5">{s.userAgent}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">{formatDateTime(s.lastSeen, lang)}</span>
                  {!isCurrent && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => revokeSession(s.id)}
                      className="fw-btn fw-btn-danger py-1 px-2 text-[11px]"
                    >
                      {t.security.revoke}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Audit Trail */}
      <div className="fw-card overflow-hidden">
        <div className="p-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t.security.filterAudit}
              className="fw-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={exportAudit} className="fw-btn fw-btn-secondary py-1.5 px-2.5 text-xs">
              <Download className="w-3.5 h-3.5" />
              {t.security.exportJson}
            </button>
            {!isReadOnly && (
              <button type="button" onClick={clearAudit} className="fw-btn fw-btn-danger py-1.5 px-2.5 text-xs">
                <Trash2 className="w-3.5 h-3.5" />
                {t.security.clearLog}
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[45vh] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
              <tr>
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Detail</th>
                <th className="py-2 px-3">IP</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredAudit.map((entry) => (
                <tr key={entry.id} className="hover:bg-[var(--bg-surface-2)]/70">
                  <td className="py-2 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                    {formatDateTime(entry.timestamp, lang)}
                  </td>
                  <td className="py-2 px-3 font-mono font-semibold whitespace-nowrap">{entry.action}</td>
                  <td className="py-2 px-3 text-[var(--text-secondary)] max-w-md truncate">{entry.detail}</td>
                  <td className="py-2 px-3 font-mono text-[var(--text-muted)] whitespace-nowrap">{entry.ip}</td>
                  <td className="py-2 px-3">
                    <span
                      className="fw-badge"
                      style={{
                        backgroundColor:
                          entry.status === 'error' || entry.status === 'blocked'
                            ? 'var(--danger-soft)'
                            : entry.status === 'warning'
                              ? 'var(--warn-soft)'
                              : 'var(--ok-soft)',
                        color:
                          entry.status === 'error' || entry.status === 'blocked'
                            ? 'var(--danger)'
                            : entry.status === 'warning'
                              ? 'var(--warn)'
                              : 'var(--ok)',
                      }}
                    >
                      {entry.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
