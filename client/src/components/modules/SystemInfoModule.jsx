import React, { useState, useEffect } from 'react';
import { RefreshCw, Cpu, HardDrive, Network, Info, Server } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { formatBytes } from '../../lib/format';

function InfoRow({ label, value }) {
  const display = value === null || value === undefined || value === '' ? '—' : String(value);
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-[var(--border-subtle)] last:border-b-0 text-xs">
      <span className="text-[var(--text-muted)] shrink-0">{label}</span>
      <span className="font-mono text-[var(--text-primary)] text-right break-all">{display}</span>
    </div>
  );
}

export function SystemInfoModule() {
  const { t, addToast } = useApp();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('general');

  const fetchInfo = async (force = false) => {
    setLoading(true);
    try {
      const data = await apiRequest(`/system/info${force ? '?refresh=1' : ''}`);
      setInfo(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInfo(false);
  }, []);

  const tabs = [
    { id: 'general', icon: Server },
    { id: 'hardware', icon: Cpu },
    { id: 'storage', icon: HardDrive },
    { id: 'network', icon: Network },
    { id: 'details', icon: Info },
  ];

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
          {tabs.map((item) => {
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
                {t.sysinfo.tabs[item.id]}
              </button>
            );
          })}
        </div>

        <button type="button" onClick={() => fetchInfo(true)} className="fw-btn fw-btn-secondary text-xs">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t.app.refresh}
        </button>
      </div>

      {!info ? (
        <div className="fw-card p-10 text-center text-xs text-[var(--text-muted)]">{t.app.loading}</div>
      ) : (
        <>
          {tab === 'general' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.osInfo}</h3>
                <InfoRow label="Platform" value={info.os.platform} />
                <InfoRow label="Distro" value={`${info.os.distro} ${info.os.release}`} />
                <InfoRow label="Kernel" value={info.os.kernel} />
                <InfoRow label="Arch" value={info.os.arch} />
                <InfoRow label="Hostname" value={info.os.hostname} />
                <InfoRow label={t.overview.user} value={info.currentUser} />
                <InfoRow label={t.overview.processes} value={info.processCount} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.cpuSpecs}</h3>
                <InfoRow label="Brand" value={`${info.cpu.manufacturer} ${info.cpu.brand}`} />
                <InfoRow label="Cores" value={`${info.cpu.physicalCores || '—'} Physical / ${info.cpu.cores} Logical`} />
                <InfoRow label="Clock Speed" value={`${info.cpu.speed || '—'} GHz (Max ${info.cpu.speedMax || '—'} GHz)`} />
                <InfoRow label="Governor" value={info.cpu.governor} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.memorySpecs}</h3>
                <InfoRow label="Total RAM" value={formatBytes(info.memory.total)} />
                <InfoRow label="Used RAM" value={formatBytes(info.memory.used)} />
                <InfoRow label="Available" value={formatBytes(info.memory.available)} />
                <InfoRow label="Swap" value={`${formatBytes(info.memory.swapUsed)} / ${formatBytes(info.memory.swapTotal)}`} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.systemIdentity}</h3>
                <InfoRow label="Manufacturer" value={info.system.manufacturer} />
                <InfoRow label="Model" value={info.system.model} />
                <InfoRow label="Version" value={info.system.version} />
                <InfoRow label="UUID" value={info.system.uuid} />
              </div>
            </div>
          )}

          {tab === 'hardware' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.motherboard}</h3>
                <InfoRow label="Manufacturer" value={info.baseboard.manufacturer} />
                <InfoRow label="Model" value={info.baseboard.model} />
                <InfoRow label="Version" value={info.baseboard.version} />
                <InfoRow label="Serial" value={info.baseboard.serial} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.bios}</h3>
                <InfoRow label="Vendor" value={info.bios.vendor} />
                <InfoRow label="Version" value={info.bios.version} />
                <InfoRow label="Release Date" value={info.bios.releaseDate} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.gpus}</h3>
                {info.graphics.controllers.length ? (
                  info.graphics.controllers.map((g, i) => (
                    <div key={i} className="mb-3 last:mb-0 p-2.5 rounded-lg bg-[var(--bg-surface-2)]">
                      <InfoRow label={`GPU ${i + 1}`} value={`${g.vendor || ''} ${g.model || ''}`} />
                      <InfoRow label="VRAM" value={g.vram ? `${g.vram} MB` : '—'} />
                      <InfoRow label="Driver" value={g.driverVersion || g.driver} />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--text-muted)] py-2">{t.app.noData}</p>
                )}
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.battery} & {t.sysinfo.displays}</h3>
                {info.battery.hasBattery ? (
                  <div className="mb-3">
                    <InfoRow label="Charge" value={`${info.battery.percent}%`} />
                    <InfoRow label="State" value={info.battery.isCharging ? t.sysinfo.charging : t.sysinfo.onBattery} />
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] mb-3">{t.sysinfo.noBattery}</p>
                )}

                {info.graphics.displays.map((d, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-[var(--bg-surface-2)] mb-2 last:mb-0">
                    <InfoRow label={`Display ${i + 1}`} value={d.model || d.connection || 'Generic'} />
                    <InfoRow label="Resolution" value={d.resolutionX ? `${d.resolutionX} × ${d.resolutionY}` : '—'} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'storage' && (
            <div className="space-y-4">
              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-3">{t.sysinfo.filesystems}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {info.filesystem.map((fsItem, i) => {
                    const pct = Math.min(100, Math.round(fsItem.usePercent || 0));
                    return (
                      <div key={i} className="p-3 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono font-semibold">{fsItem.mountpoint || fsItem.fs}</span>
                          <span className="fw-badge bg-[var(--bg-surface-3)] text-[var(--text-secondary)]">{fsItem.type}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] mb-2 truncate">{fsItem.fs}</div>
                        <div className="h-2 rounded-full bg-[var(--bg-surface-3)] overflow-hidden mb-1.5">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct >= 90 ? 'var(--danger)' : pct >= 75 ? 'var(--warn)' : 'var(--accent)',
                            }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                          <span>{formatBytes(fsItem.used)} / {formatBytes(fsItem.size)}</span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-3">{t.sysinfo.physicalDisks}</h3>
                {info.storage.length ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {info.storage.map((d, i) => (
                      <div key={i} className="p-3 rounded-lg bg-[var(--bg-surface-2)] border border-[var(--border-subtle)]">
                        <InfoRow label="Model" value={`${d.vendor || ''} ${d.model || d.name || ''}`} />
                        <InfoRow label="Type / Interface" value={`${d.type || '—'} / ${d.interface || '—'}`} />
                        <InfoRow label="Capacity" value={formatBytes(d.size)} />
                        <InfoRow label="Serial" value={d.serial} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">{t.app.noData}</p>
                )}
              </div>
            </div>
          )}

          {tab === 'network' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {info.network.map((iface, i) => (
                <div key={i} className="fw-card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-mono font-semibold">{iface.iface}</h3>
                    <span
                      className="fw-badge"
                      style={{
                        backgroundColor: iface.operstate === 'up' ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
                        color: iface.operstate === 'up' ? 'var(--ok)' : 'var(--text-muted)',
                      }}
                    >
                      {iface.operstate || 'unknown'}
                    </span>
                  </div>
                  <InfoRow label="Type" value={iface.type} />
                  <InfoRow label="IPv4" value={iface.ip4 ? `${iface.ip4} (${iface.ip4subnet || ''})` : '—'} />
                  <InfoRow label="IPv6" value={iface.ip6} />
                  <InfoRow label="MAC" value={iface.mac} />
                  <InfoRow label="Speed" value={iface.speed ? `${iface.speed} Mbps` : '—'} />
                </div>
              ))}
            </div>
          )}

          {tab === 'details' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">CPU Cache</h3>
                <InfoRow label="L1 Data" value={formatBytes(info.cpu.cache?.l1d)} />
                <InfoRow label="L1 Instruction" value={formatBytes(info.cpu.cache?.l1i)} />
                <InfoRow label="L2 Cache" value={formatBytes(info.cpu.cache?.l2)} />
                <InfoRow label="L3 Cache" value={formatBytes(info.cpu.cache?.l3)} />
              </div>

              <div className="fw-card p-4">
                <h3 className="text-sm font-semibold mb-2">{t.sysinfo.chassis}</h3>
                <InfoRow label="Manufacturer" value={info.chassis.manufacturer} />
                <InfoRow label="Type" value={info.chassis.type} />
                <InfoRow label="Model" value={info.chassis.model} />
                <InfoRow label="OS Build / Serial" value={`${info.os.build || '—'} / ${info.os.serial || '—'}`} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
