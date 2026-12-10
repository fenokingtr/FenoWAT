import React, { useState, useEffect } from 'react';
import { Radar, Radio, Terminal, RefreshCw, Play } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';

export function NetworkModule() {
  const { t, addToast } = useApp();
  const [tab, setTab] = useState('arp');
  const [arpData, setArpData] = useState({ devices: [], raw: '' });
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(false);

  // Diagnostics state
  const [pingHost, setPingHost] = useState('127.0.0.1');
  const [pingResult, setPingResult] = useState(null);
  const [pingLoading, setPingLoading] = useState(false);

  const [scanHost, setScanHost] = useState('127.0.0.1');
  const [scanPorts, setScanPorts] = useState('22,80,443,3000,3306,5432,8080');
  const [scanResult, setScanResult] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);

  const fetchArp = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/network/arp');
      setArpData(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchConnections = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/network/connections');
      setConnections(data.connections || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'arp') fetchArp();
    else if (tab === 'connections') fetchConnections();
  }, [tab]);

  const runPing = async (e) => {
    e.preventDefault();
    if (!pingHost.trim()) return;
    setPingLoading(true);
    try {
      const data = await apiRequest('/network/ping', {
        method: 'POST',
        body: { host: pingHost.trim(), count: 4 },
      });
      setPingResult(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setPingLoading(false);
    }
  };

  const runPortScan = async (e) => {
    e.preventDefault();
    if (!scanHost.trim()) return;
    setScanLoading(true);
    try {
      const data = await apiRequest('/network/portscan', {
        method: 'POST',
        body: { host: scanHost.trim(), ports: scanPorts.trim() },
      });
      setScanResult(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setScanLoading(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
          {[
            { id: 'arp', label: t.network.tabArp, icon: Radar },
            { id: 'connections', label: t.network.tabConnections, icon: Radio },
            { id: 'diagnostics', label: t.network.tabDiagnostics, icon: Terminal },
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

        {tab !== 'diagnostics' && (
          <button
            type="button"
            onClick={() => (tab === 'arp' ? fetchArp() : fetchConnections())}
            className="fw-btn fw-btn-secondary text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {tab === 'arp' ? t.network.scanArp : t.app.refresh}
          </button>
        )}
      </div>

      {tab === 'arp' && (
        <div className="fw-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2.5 px-3">IP Address</th>
                  <th className="py-2.5 px-3">MAC Address</th>
                  <th className="py-2.5 px-3">Interface</th>
                  <th className="py-2.5 px-3">{t.network.state}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                {arpData.devices.map((d, idx) => (
                  <tr key={`${d.ip}-${idx}`} className="hover:bg-[var(--bg-surface-2)]/70">
                    <td className="py-2 px-3 font-semibold text-[var(--text-primary)]">{d.ip}</td>
                    <td className="py-2 px-3 text-[var(--text-secondary)]">{d.mac}</td>
                    <td className="py-2 px-3 text-[var(--text-muted)]">{d.iface || d.hostname || '—'}</td>
                    <td className="py-2 px-3">
                      <span className="fw-badge bg-[var(--ok-soft)] text-[var(--ok)]">{d.state}</span>
                    </td>
                  </tr>
                ))}
                {!arpData.devices.length && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center font-sans text-[var(--text-muted)]">
                      {loading ? t.app.loading : (arpData.raw || t.app.noData)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'connections' && (
        <div className="fw-card overflow-hidden">
          <div className="overflow-x-auto max-h-[62vh] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[var(--bg-surface-2)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2.5 px-3">{t.network.protocol}</th>
                  <th className="py-2.5 px-3">{t.network.localAddr}</th>
                  <th className="py-2.5 px-3">{t.network.peerAddr}</th>
                  <th className="py-2.5 px-3">{t.network.state}</th>
                  <th className="py-2.5 px-3">Process / PID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                {connections.map((c, idx) => (
                  <tr key={idx} className="hover:bg-[var(--bg-surface-2)]/70">
                    <td className="py-2 px-3 uppercase text-[var(--text-muted)]">{c.protocol}</td>
                    <td className="py-2 px-3">{c.localAddress}:{c.localPort}</td>
                    <td className="py-2 px-3 text-[var(--text-secondary)]">
                      {c.peerAddress ? `${c.peerAddress}:${c.peerPort}` : '—'}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className="fw-badge"
                        style={{
                          backgroundColor: c.state === 'LISTEN' ? 'var(--info-soft)' : c.state === 'ESTABLISHED' ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
                          color: c.state === 'LISTEN' ? 'var(--info)' : c.state === 'ESTABLISHED' ? 'var(--ok)' : 'var(--text-muted)',
                        }}
                      >
                        {c.state || '—'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-[var(--text-secondary)]">
                      {c.process || '—'} {c.pid ? `(${c.pid})` : ''}
                    </td>
                  </tr>
                ))}
                {!connections.length && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center font-sans text-[var(--text-muted)]">
                      {loading ? t.app.loading : t.app.noData}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'diagnostics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Ping */}
          <div className="fw-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">{t.network.pingTitle}</h3>
            <form onSubmit={runPing} className="flex gap-2">
              <input
                type="text"
                value={pingHost}
                onChange={(e) => setPingHost(e.target.value)}
                placeholder={t.network.hostPlaceholder}
                className="fw-input flex-1 px-3 py-2 text-xs font-mono"
              />
              <button type="submit" disabled={pingLoading} className="fw-btn fw-btn-primary text-xs">
                <Play className="w-3 h-3 fill-current" />
                {pingLoading ? t.app.loading : t.network.pingRun}
              </button>
            </form>
            <pre className="fw-terminal p-3 text-xs font-mono min-h-[200px] max-h-[300px] overflow-auto whitespace-pre-wrap">
              {pingResult ? (pingResult.output || pingResult.error) : 'Ready to send ICMP echo requests...'}
            </pre>
          </div>

          {/* Port Scanner */}
          <div className="fw-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">{t.network.portScanTitle}</h3>
            <form onSubmit={runPortScan} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanHost}
                  onChange={(e) => setScanHost(e.target.value)}
                  placeholder={t.network.hostPlaceholder}
                  className="fw-input flex-1 px-3 py-2 text-xs font-mono"
                />
                <button type="submit" disabled={scanLoading} className="fw-btn fw-btn-primary text-xs">
                  <Radar className="w-3.5 h-3.5" />
                  {scanLoading ? t.app.loading : t.network.scanPorts}
                </button>
              </div>
              <input
                type="text"
                value={scanPorts}
                onChange={(e) => setScanPorts(e.target.value)}
                placeholder={t.network.portsLabel}
                className="fw-input w-full px-3 py-1.5 text-xs font-mono"
              />
            </form>

            {scanResult && (
              <div className="space-y-2">
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {scanResult.host} · {scanResult.openCount}/{scanResult.scannedCount} open · {scanResult.durationMs}ms
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[240px] overflow-y-auto">
                  {scanResult.results.map((r) => (
                    <div
                      key={r.port}
                      className="p-2 rounded-lg border text-xs font-mono flex items-center justify-between"
                      style={{
                        backgroundColor: r.open ? 'var(--ok-soft)' : 'var(--bg-surface-2)',
                        borderColor: r.open ? 'rgba(16,185,129,0.28)' : 'var(--border-subtle)',
                      }}
                    >
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">:{r.port}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{r.service}</div>
                      </div>
                      <span
                        className="text-[10px] font-bold"
                        style={{ color: r.open ? 'var(--ok)' : 'var(--text-muted)' }}
                      >
                        {r.open ? `${t.network.open} ${r.latencyMs}ms` : t.network.closed}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
