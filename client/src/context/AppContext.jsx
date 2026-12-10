import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { translations } from '../i18n/translations';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('fenowat_theme') || 'dark');
  const [lang, setLang] = useState(() => localStorage.getItem('fenowat_lang') || 'tr');
  const [layout, setLayout] = useState(() => localStorage.getItem('fenowat_layout') || 'appShell');
  const [lowBandwidth, setLowBandwidth] = useState(() => localStorage.getItem('fenowat_lowbw') === '1');
  const [activeModule, setActiveModule] = useState('overview');

  const [token, setToken] = useState(() => getStoredToken());
  const [authLoading, setAuthLoading] = useState(true);
  const [qrVerifying, setQrVerifying] = useState(false);
  const [session, setSession] = useState(null);
  const [serverMeta, setServerMeta] = useState(null);
  const [settings, setSettings] = useState({
    securityMode: 'full',
    alertThresholds: { cpu: 85, memory: 85, temperature: 80 },
  });

  const [toasts, setToasts] = useState([]);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    localStorage.setItem('fenowat_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#09090b' : '#f4f4f7');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('fenowat_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('fenowat_layout', layout);
  }, [layout]);

  useEffect(() => {
    localStorage.setItem('fenowat_lowbw', lowBandwidth ? '1' : '0');
  }, [lowBandwidth]);

  const addToast = useCallback((message, type = 'info', duration = 3800) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-4), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, duration);
    }
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Global Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen(v => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initial session verify or automatic one-time QR token exchange from URL `/?qr=...`
  useEffect(() => {
    let cancelled = false;
    async function bootstrapAuth() {
      const params = new URLSearchParams(window.location.search);
      const qrToken = params.get('qr');

      if (qrToken) {
        setQrVerifying(true);
        // Immediately strip QR token from address bar
        window.history.replaceState({}, document.title, window.location.pathname);
        try {
          const data = await apiRequest('/auth/qr-exchange', {
            method: 'POST',
            body: { qrToken },
          });
          if (!cancelled) {
            setStoredToken(data.token);
            setToken(data.token);
            setSession(data.session);
            if (data.settings) setSettings(data.settings);
            const me = await apiRequest('/auth/me');
            if (!cancelled) setServerMeta(me.server);
          }
        } catch (err) {
          if (!cancelled) {
            addToast(err.message, 'error', 5000);
          }
        } finally {
          if (!cancelled) {
            setQrVerifying(false);
            setAuthLoading(false);
          }
        }
        return;
      }

      if (!getStoredToken()) {
        if (!cancelled) setAuthLoading(false);
        return;
      }

      try {
        const me = await apiRequest('/auth/me');
        if (!cancelled) {
          setSession(me.session);
          setSettings(me.settings);
          setServerMeta(me.server);
        }
      } catch {
        if (!cancelled) {
          setStoredToken('');
          setToken('');
          setSession(null);
        }
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    }

    bootstrapAuth();
    return () => { cancelled = true; };
  }, [addToast]);

  const login = useCallback(async (password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { password },
    });
    setStoredToken(data.token);
    setToken(data.token);
    setSession(data.session);
    if (data.settings) setSettings(data.settings);
    const me = await apiRequest('/auth/me');
    setServerMeta(me.server);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken('');
    setToken('');
    setSession(null);
  }, []);

  const updateSettings = useCallback(async (patch) => {
    const updated = await apiRequest('/settings', {
      method: 'PATCH',
      body: patch,
    });
    setSettings(updated);
    return updated;
  }, []);

  const t = useMemo(() => translations[lang] || translations.tr, [lang]);
  const isReadOnly = settings?.securityMode === 'readonly';

  const value = {
    theme,
    setTheme,
    toggleTheme: () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark')),
    lang,
    setLang,
    toggleLang: () => setLang(prev => (prev === 'tr' ? 'en' : 'tr')),
    t,
    layout,
    setLayout,
    lowBandwidth,
    setLowBandwidth,
    activeModule,
    setActiveModule,
    token,
    isAuthenticated: Boolean(token && session),
    authLoading,
    qrVerifying,
    session,
    serverMeta,
    settings,
    setSettings,
    updateSettings,
    isReadOnly,
    login,
    logout,
    toasts,
    addToast,
    dismissToast,
    qrModalOpen,
    setQrModalOpen,
    cmdPaletteOpen,
    setCmdPaletteOpen,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
