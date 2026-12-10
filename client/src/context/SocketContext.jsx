import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useApp } from './AppContext';

const SocketContext = createContext(null);
const MAX_HISTORY = 45;

export function SocketProvider({ children }) {
  const { token, isAuthenticated, setSettings, lowBandwidth, settings, addToast, t } = useApp();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [clientsCount, setClientsCount] = useState(1);
  const [telemetry, setTelemetry] = useState(null);
  const [history, setHistory] = useState([]);
  const [monitoringEnabled, setMonitoringEnabled] = useState(true);
  const [pollingMs, setPollingMs] = useState(2000);
  const [latestAudit, setLatestAudit] = useState(null);
  const [latestTasks, setLatestTasks] = useState(null);

  const lastAlertRef = useRef({ cpu: 0, memory: 0, temp: 0 });
  const settingsRef = useRef(settings);
  const tRef = useRef(t);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { tRef.current = t; }, [t]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket(prev => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const s = io({
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));

    s.on('clients:count', ({ count }) => {
      if (typeof count === 'number') setClientsCount(count);
    });

    s.on('settings:updated', (updated) => {
      if (updated) setSettings(updated);
    });

    s.on('audit:entry', (entry) => {
      setLatestAudit(entry);
    });

    s.on('scheduler:updated', ({ tasks }) => {
      if (Array.isArray(tasks)) setLatestTasks(tasks);
    });

    s.on('telemetry:data', (snap) => {
      setTelemetry(snap);
      setHistory(prev => {
        const next = [...prev, snap];
        return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
      });

      // Threshold alerts (throttled to once every 30s per metric)
      const now = Date.now();
      const th = settingsRef.current?.alertThresholds || { cpu: 85, memory: 85, temperature: 80 };
      if (snap.cpu?.total >= th.cpu && now - lastAlertRef.current.cpu > 30_000) {
        lastAlertRef.current.cpu = now;
        addToast(`${tRef.current.monitoring.alertCpu} (${snap.cpu.total}%)`, 'warning', 5000);
      }
      if (snap.memory?.percent >= th.memory && now - lastAlertRef.current.memory > 30_000) {
        lastAlertRef.current.memory = now;
        addToast(`${tRef.current.monitoring.alertMem} (${snap.memory.percent}%)`, 'warning', 5000);
      }
      if (snap.cpu?.temperature && snap.cpu.temperature >= th.temperature && now - lastAlertRef.current.temp > 30_000) {
        lastAlertRef.current.temp = now;
        addToast(`${tRef.current.monitoring.alertTemp} (${snap.cpu.temperature}°C)`, 'error', 5000);
      }
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [isAuthenticated, token, setSettings, addToast]);

  // Sync monitoring config & low-bandwidth interval with server
  useEffect(() => {
    if (!socket || !connected) return;
    const effectiveMs = lowBandwidth ? Math.max(5000, pollingMs) : pollingMs;
    socket.emit('telemetry:configure', {
      enabled: monitoringEnabled,
      intervalMs: effectiveMs,
    });
  }, [socket, connected, monitoringEnabled, pollingMs, lowBandwidth]);

  const toggleMonitoring = useCallback(() => {
    setMonitoringEnabled(prev => !prev);
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        clientsCount,
        telemetry,
        history,
        monitoringEnabled,
        toggleMonitoring,
        pollingMs,
        setPollingMs,
        latestAudit,
        latestTasks,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
