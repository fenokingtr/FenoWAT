import React from 'react';
import { Play, Pause, Activity, Cpu, MemoryStick, ArrowDownUp, HardDrive } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSocket } from '../../context/SocketContext';
import { formatBytes, formatSpeed, formatUptime } from '../../lib/format';
import { TelemetryChart } from '../ui/TelemetryChart';

export function MonitoringModule({ compact = false }) {
  const { t, lowBandwidth } = useApp();
  const { telemetry, history, monitoringEnabled, toggleMonitoring, pollingMs, setPollingMs } = useSocket();

  const cpuSeries = history.map(h => h.cpu?.total ?? 0);
  const memSeries = history.map(h => h.memory?.percent ?? 0);
  const rxSeries = history.map(h => h.network?.rxSec ?? 0);
  const txSeries = history.map(h => h.network?.txSec ?? 0);
  const diskReadSeries = history.map(h => h.disk?.readSec ?? 0);
  const diskWriteSeries = history.map(h => h.disk?.writeSec ?? 0);

  if (compact) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Activity className="w-4 h-4 text-[var(--accent)]" />
            <span>{t.monitoring.title}</span>
          </div>
          <button type="button" onClick={toggleMonitoring} className="fw-btn fw-btn-secondary px-2 py-1 text-xs">
            {monitoringEnabled ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {monitoringEnabled ? t.monitoring.pause : t.monitoring.resume}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--text-muted)]">CPU</span>
              <span className="font-mono font-semibold">{telemetry ? `${telemetry.cpu.total.toFixed(1)}%` : '—'}</span>
            </div>
            <TelemetryChart compact height={52} maxVal={100} series={[{ name: 'CPU', data: cpuSeries, color: '#e11d48' }]} />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-[var(--text-muted)]">RAM</span>
              <span className="font-mono font-semibold">{telemetry ? `${telemetry.memory.percent.toFixed(1)}%` : '—'}</span>
            </div>
            <TelemetryChart compact height={52} maxVal={100} series={[{ name: 'RAM', data: memSeries, color: '#0ea5e9' }]} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Control Toolbar */}
      <div className="fw-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="fw-badge"
            style={{
              backgroundColor: monitoringEnabled ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
              color: monitoringEnabled ? 'var(--ok)' : 'var(--text-muted)',
            }}
          >
            <Activity className="w-3.5 h-3.5" />
            {monitoringEnabled ? t.monitoring.liveStream : t.monitoring.paused}
          </span>
          {telemetry && (
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {t.overview.uptime}: <strong className="text-[var(--text-primary)]">{formatUptime(telemetry.uptime)}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
            <span>{t.monitoring.interval}:</span>
            <select
              value={pollingMs}
              onChange={(e) => setPollingMs(Number(e.target.value))}
              className="fw-input px-2 py-1 text-xs font-mono"
            >
              <option value={1000}>1s</option>
              <option value={2000}>2s</option>
              <option value={3000}>3s</option>
              <option value={5000}>5s</option>
            </select>
          </label>
          {lowBandwidth && (
            <span className="fw-badge bg-[var(--info-soft)] text-[var(--info)]">
              {t.app.lowBandwidth} (≥5s)
            </span>
          )}
          <button type="button" onClick={toggleMonitoring} className="fw-btn fw-btn-secondary text-xs">
            {monitoringEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {monitoringEnabled ? t.monitoring.pause : t.monitoring.resume}
          </button>
        </div>
      </div>

      {/* Main 2x2 Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="fw-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--accent)]" />
              {t.monitoring.cpuHistory}
            </h3>
            <span className="font-mono text-sm font-bold tabular-nums">
              {telemetry ? `${telemetry.cpu.total.toFixed(1)}%` : '—'}
            </span>
          </div>
          <TelemetryChart
            height={160}
            maxVal={100}
            unit="%"
            series={[{ name: 'CPU', data: cpuSeries, color: '#e11d48' }]}
          />
        </div>

        <div className="fw-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <MemoryStick className="w-4 h-4 text-[var(--info)]" />
              {t.monitoring.ramHistory}
            </h3>
            <span className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
              {telemetry
                ? `${formatBytes(telemetry.memory.used)} / ${formatBytes(telemetry.memory.total)} (${telemetry.memory.percent.toFixed(1)}%)`
                : '—'}
            </span>
          </div>
          <TelemetryChart
            height={160}
            maxVal={100}
            unit="%"
            series={[{ name: 'RAM', data: memSeries, color: '#0ea5e9' }]}
          />
        </div>

        <div className="fw-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <ArrowDownUp className="w-4 h-4 text-[var(--ok)]" />
              {t.monitoring.netHistory}
            </h3>
          </div>
          <TelemetryChart
            height={150}
            maxVal="auto"
            formatValue={(v) => formatSpeed(v)}
            series={[
              { name: 'Rx', data: rxSeries, color: '#10b981' },
              { name: 'Tx', data: txSeries, color: '#f59e0b' },
            ]}
          />
        </div>

        <div className="fw-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[var(--warn)]" />
              {t.monitoring.diskHistory}
            </h3>
          </div>
          <TelemetryChart
            height={150}
            maxVal="auto"
            formatValue={(v) => formatSpeed(v)}
            series={[
              { name: 'Read', data: diskReadSeries, color: '#38bdf8' },
              { name: 'Write', data: diskWriteSeries, color: '#f43f5e' },
            ]}
          />
        </div>
      </div>

      {/* Per-Core CPU Breakdown + Swap & Load */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 fw-card p-4">
          <h3 className="text-sm font-semibold mb-3">{t.monitoring.perCore}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(telemetry?.cpu?.cores || []).map((c) => (
              <div key={c.core} className="p-2.5 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                  <span className="text-[var(--text-muted)]">Core {c.core}</span>
                  <span className="font-semibold tabular-nums">{c.load.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--bg-surface-3)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, c.load)}%`,
                      backgroundColor: c.load >= 85 ? 'var(--danger)' : c.load >= 60 ? 'var(--warn)' : 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            ))}
            {!telemetry?.cpu?.cores?.length && (
              <p className="text-xs text-[var(--text-muted)] col-span-full">{t.app.loading}</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 fw-card p-4 space-y-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">{t.monitoring.swapUsage}</span>
              <span className="font-mono text-[var(--text-muted)]">
                {telemetry ? `${formatBytes(telemetry.memory.swapUsed)} / ${formatBytes(telemetry.memory.swapTotal)}` : '—'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-surface-2)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--info)] transition-all"
                style={{ width: `${Math.min(100, telemetry?.memory?.swapPercent || 0)}%` }}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)]">
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">{t.monitoring.loadAvg}</div>
            <div className="grid grid-cols-3 gap-2 font-mono text-center">
              {['1m', '5m', '15m'].map((label, idx) => (
                <div key={label} className="p-2 rounded-lg bg-[var(--bg-surface-2)]">
                  <div className="text-[10px] text-[var(--text-muted)]">{label}</div>
                  <div className="text-sm font-bold mt-0.5 tabular-nums">
                    {telemetry?.loadAvg?.[idx] ?? '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
