const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const MAX_AUDIT_ENTRIES = 1000;

function getDefaultMacros() {
  const isWin = os.platform() === 'win32';
  return [
    {
      id: 'macro-ip',
      label: isWin ? 'IP Config' : 'Network Interfaces',
      command: isWin ? 'ipconfig /all' : 'ip -br a || ifconfig',
      category: 'network',
    },
    {
      id: 'macro-disk',
      label: isWin ? 'Disk Space' : 'Disk Usage',
      command: isWin ? 'wmic logicaldisk get caption,freespace,size' : 'df -h',
      category: 'system',
    },
    {
      id: 'macro-uptime',
      label: 'System Uptime',
      command: isWin ? 'net stats workstation' : 'uptime',
      category: 'system',
    },
    {
      id: 'macro-ports',
      label: 'Listening Ports',
      command: isWin ? 'netstat -ano | findstr LISTENING' : 'ss -tulnp 2>/dev/null || netstat -tuln',
      category: 'network',
    },
    {
      id: 'macro-whoami',
      label: 'Current User',
      command: 'whoami',
      category: 'system',
    },
  ];
}

function createJsonStore(dataDir, defaultReadOnly = false) {
  fs.mkdirSync(dataDir, { recursive: true });

  const files = {
    audit: path.join(dataDir, 'audit.json'),
    tasks: path.join(dataDir, 'tasks.json'),
    macros: path.join(dataDir, 'macros.json'),
    settings: path.join(dataDir, 'settings.json'),
  };

  function readJson(filePath, fallback) {
    try {
      if (!fs.existsSync(filePath)) return fallback;
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJsonAtomic(filePath, data) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  // Initialize default settings & macros if missing
  const defaultSettings = {
    securityMode: defaultReadOnly ? 'readonly' : 'full',
    alertThresholds: {
      cpu: 85,
      memory: 85,
      temperature: 80,
    },
  };

  let settingsCache = {
    ...defaultSettings,
    ...readJson(files.settings, {}),
    alertThresholds: {
      ...defaultSettings.alertThresholds,
      ...(readJson(files.settings, {}).alertThresholds || {}),
    },
  };
  if (!fs.existsSync(files.settings)) {
    writeJsonAtomic(files.settings, settingsCache);
  }

  let auditCache = readJson(files.audit, []);
  if (!Array.isArray(auditCache)) auditCache = [];

  let tasksCache = readJson(files.tasks, []);
  if (!Array.isArray(tasksCache)) tasksCache = [];

  let macrosCache = readJson(files.macros, null);
  if (!Array.isArray(macrosCache)) {
    macrosCache = getDefaultMacros();
    writeJsonAtomic(files.macros, macrosCache);
  }

  return {
    getSettings() {
      return {
        ...settingsCache,
        alertThresholds: { ...settingsCache.alertThresholds },
      };
    },

    updateSettings(patch) {
      if (patch.securityMode === 'readonly' || patch.securityMode === 'full') {
        settingsCache.securityMode = patch.securityMode;
      }
      if (patch.alertThresholds && typeof patch.alertThresholds === 'object') {
        for (const key of ['cpu', 'memory', 'temperature']) {
          const val = Number(patch.alertThresholds[key]);
          if (Number.isFinite(val) && val >= 10 && val <= 100) {
            settingsCache.alertThresholds[key] = Math.round(val);
          }
        }
      }
      writeJsonAtomic(files.settings, settingsCache);
      return this.getSettings();
    },

    isReadOnly() {
      return settingsCache.securityMode === 'readonly';
    },

    getAuditLog(limit = 200) {
      return auditCache.slice(0, Math.min(limit, MAX_AUDIT_ENTRIES));
    },

    addAuditEntry({ action, category = 'system', detail = '', status = 'success', ip = 'local', sessionId = null }) {
      const entry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        action,
        category,
        detail: String(detail).slice(0, 500),
        status,
        ip,
        sessionId,
      };
      auditCache.unshift(entry);
      if (auditCache.length > MAX_AUDIT_ENTRIES) {
        auditCache = auditCache.slice(0, MAX_AUDIT_ENTRIES);
      }
      writeJsonAtomic(files.audit, auditCache);
      return entry;
    },

    clearAuditLog() {
      auditCache = [];
      writeJsonAtomic(files.audit, auditCache);
    },

    getTasks() {
      return tasksCache.map(t => ({ ...t, history: Array.isArray(t.history) ? [...t.history] : [] }));
    },

    saveTasks(tasks) {
      tasksCache = tasks;
      writeJsonAtomic(files.tasks, tasksCache);
    },

    getMacros() {
      return macrosCache.map(m => ({ ...m }));
    },

    addMacro({ label, command, category = 'custom' }) {
      const macro = {
        id: `macro-${crypto.randomUUID().slice(0, 8)}`,
        label: String(label).trim().slice(0, 60),
        command: String(command).trim().slice(0, 500),
        category: String(category).trim().slice(0, 30) || 'custom',
      };
      macrosCache.push(macro);
      writeJsonAtomic(files.macros, macrosCache);
      return macro;
    },

    deleteMacro(id) {
      const before = macrosCache.length;
      macrosCache = macrosCache.filter(m => m.id !== id);
      if (macrosCache.length !== before) {
        writeJsonAtomic(files.macros, macrosCache);
        return true;
      }
      return false;
    },
  };
}

module.exports = { createJsonStore, getDefaultMacros };
