import React, { useState, useEffect } from 'react';
import {
  Cpu,
  MemoryStick,
  ArrowDownUp,
  HardDrive,
  Clock,
  Thermometer,
  Terminal,
  FolderOpen,
  Monitor,
  ListChecks,
  Network,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { apiRequest } from '../../lib/api';
import { formatBytes, formatSpeed, formatUptime, formatDateTime } from '../../lib/format';
import { TelemetryChart } from '../ui/TelemetryChart';

export function OverviewModule({ compact = false, splitPane = false }) {
  const { setActiveModule, t, lang } = useApp();
  const { telemetry, history, latestAudit } = useSocket();
  const [sysInfo, setSysInfo] = useState(null);
  const [auditEntries, setAuditEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [info, audit] = await Promise.all([
        apiRequest('/system/info'),
        apiRequest('/audit?limit=8'),
      ]);
      setSysInfo(info);
      setAuditEntries(audit.entries || []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (latestAudit) {
      setAuditEntries(prev => [latestAudit, ...prev.filter(e => e.id !== latestAudit.id)].slice(0, 8));
    }
  }, [latestAudit]);

  const cpuSeries = history.map(h => h.cpu?.total ?? 0);
  const memSeries = history.map(h => h.memory?.percent ?? 0);
  const netRxSeries = history.map(h => h.network?.rxSec ?? 0);
  const netTxSeries = history.map(h => h.network?.txSec ?? 0);

  const quickNavs = [
    { id: 'terminal', icon: Terminal },
    { id: 'files', icon: FolderOpen },
    { id: 'processes', icon: ListChecks },
    { id: 'screenshot', icon: Monitor },
    { id: 'network', icon: Network },
    { id: 'security', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* KPI Telemetry Strip */}
      <div className={`grid gap-3.5 ${splitPane ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'}`}>
        <div className="fw-card p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">{t.overview.cpuLoad}</span>
            <Cpu className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums">
              {telemetry ? `${telemetry.cpu.total.toFixed(1)}%` : '—'}
            </span>
            {telemetry?.cpu?.temperature && (
              <span className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-0.5">
                <Thermometer className="w-3 h-3 text-[var(--warn)]" />
                {telemetry.cpu.temperature}°C
              </span>
            )}
          </div>
          <TelemetryChart
            compact
            height={36}
            maxVal={100}
            series={[{ name: 'CPU', data: cpuSeries, color: '#e11d48' }]}
          />
        </div>

        <div className="fw-card p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">{t.overview.memoryUse}</span>
            <MemoryStick className="w-4 h-4 text-[var(--info)]" />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span className="text-2xl font-bold font-mono tabular-nums">
              {telemetry ? `${telemetry.memory.percent.toFixed(1)}%` : '—'}
            </span>
            <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {telemetry ? `${formatBytes(telemetry.memory.used)} / ${formatBytes(telemetry.memory.total)}` : ''}
            </span>
          </div>
          <TelemetryChart
            compact
            height={36}
            maxVal={100}
            series={[{ name: 'RAM', data: memSeries, color: '#0ea5e9' }]}
          />
        </div>

        <div className="fw-card p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">{t.overview.networkIo}</span>
            <ArrowDownUp className="w-4 h-4 text-[var(--ok)]" />
          </div>
          <div className="space-y-0.5 font-mono tabular-nums">
            <div className="text-sm font-semibold text-[var(--ok)]">
              ↓ {formatSpeed(telemetry?.network?.rxSec || 0)}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              ↑ {formatSpeed(telemetry?.network?.txSec || 0)}
            </div>
          </div>
          <TelemetryChart
            compact
            height={32}
            maxVal="auto"
            series={[
              { name: 'Rx', data: netRxSeries, color: '#10b981' },
              { name: 'Tx', data: netTxSeries, color: '#f59e0b' },
            ]}
          />
        </div>

        <div className="fw-card p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">{t.overview.uptime}</span>
            <Clock className="w-4 h-4 text-[var(--warn)]" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums">
            {telemetry ? formatUptime(telemetry.uptime) : '—'}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            <span>R: {formatSpeed(telemetry?.disk?.readSec || 0)}</span>
            <span>W: {formatSpeed(telemetry?.disk?.writeSec || 0)}</span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className={`grid gap-2.5 ${splitPane ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6'}`}>
        {quickNavs.map((q) => {
          const Icon = q.icon;
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setActiveModule(q.id)}
              className="fw-card fw-card-interactive p-3 flex items-center gap-2.5 text-left cursor-pointer min-w-0"
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--bg-surface-2)] text-[var(--accent)] shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-[var(--text-primary)] leading-tight">{t.nav[q.id]}</span>
            </button>
          );
        })}
      </div>

      {!compact && (
        <div className={`grid gap-4 ${splitPane ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Host Summary + Storage */}
          <div className={`${splitPane ? '' : 'lg:col-span-5'} space-y-4`}>
            <div className="fw-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold">{t.overview.systemSummary}</h2>
                <button type="button" onClick={loadOverview} className="fw-btn fw-btn-ghost p-1" title={t.app.refresh}>
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {sysInfo ? (
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[var(--text-muted)]">{t.overview.host}</dt>
                    <dd className="font-mono font-medium mt-0.5 truncate">{sysInfo.os.hostname}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-muted)]">{t.overview.user}</dt>
                    <dd className="font-mono font-medium mt-0.5 truncate">{sysInfo.currentUser}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[var(--text-muted)]">{t.overview.os}</dt>
                    <dd className="font-medium mt-0.5 truncate">
                      {sysInfo.os.distro} {sysInfo.os.release} ({sysInfo.os.arch})
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[var(--text-muted)]">CPU</dt>
                    <dd className="font-medium mt-0.5 truncate">
                      {sysInfo.cpu.manufacturer} {sysInfo.cpu.brand} ({sysInfo.cpu.cores} cores)
                    </dd>
                  </div>
                </dl>
              ) : (
                <div className="text-xs text-[var(--text-muted)] py-4">
                  {loadError ? t.app.noData : t.app.loading}
                </div>
              )}
            </div>

            <div className="fw-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[var(--accent)]" />
                  {t.overview.storageUsage}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveModule('sysinfo')}
                  className="text-xs text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  {t.overview.viewAll}
                </button>
              </div>
              <div className="space-y-3">
                {(sysInfo?.filesystem || []).slice(0, 4).map((fsItem) => {
                  const pct = Math.min(100, Math.round(fsItem.usePercent || 0));
                  return (
                    <div key={`${fsItem.fs}-${fsItem.mountpoint}`}>
                      <div className="flex items-center justify-between gap-2 text-xs mb-1">
                        <span className="font-mono font-medium truncate min-w-0">
                          {fsItem.mountpoint || fsItem.fs}
                        </span>
                        <span className="font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                          {formatBytes(fsItem.used)} / {formatBytes(fsItem.size)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: pct >= 90 ? 'var(--danger)' : pct >= 75 ? 'var(--warn)' : 'var(--accent)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                {!sysInfo?.filesystem?.length && (
                  <p className="text-xs text-[var(--text-muted)]">{t.app.noData}</p>
                )}
              </div>
            </div>
          </div>

          {/* Recent Audit Activity */}
          <div className={`${splitPane ? '' : 'lg:col-span-7'} fw-card p-4 flex flex-col`}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold">{t.overview.recentAudit}</h2>
              <button
                type="button"
                onClick={() => setActiveModule('security')}
                className="text-xs text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                {t.overview.viewAll}
              </button>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] flex-1">
              {auditEntries.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">{t.app.noData}</div>
              ) : (
                auditEntries.map((entry) => (
                  <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              entry.status === 'error' || entry.status === 'blocked'
                                ? 'var(--danger)'
                                : entry.status === 'warning'
                                  ? 'var(--warn)'
                                  : 'var(--ok)',
                          }}
                        />
                        <span className="font-mono font-semibold text-[var(--text-primary)]">{entry.action}</span>
                      </div>
                      <p className="text-[var(--text-secondary)] mt-0.5 truncate">{entry.detail}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                      {formatDateTime(entry.timestamp, lang)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
