const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const QRCode = require('qrcode');

const { extractClientIp, requireAuth, requireFullControl } = require('../security/middleware');
const { resolveSafePath, validateFilename } = require('../security/validators');
const systemService = require('../services/systemService');
const processService = require('../services/processService');
const fileService = require('../services/fileService');
const screenshotService = require('../services/screenshotService');
const networkService = require('../services/networkService');
const toolsService = require('../services/toolsService');
const clipboardService = require('../services/clipboardService');

function createApiRouter({ config, store, authService, schedulerService, io }) {
  const router = express.Router();
  const auth = requireAuth(authService);
  const fullControl = requireFullControl(store);

  // Configure multer upload with temp memory/disk handling & size cap
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadMb * 1024 * 1024 },
  });

  // Helper to broadcast settings & audit updates
  const emitAudit = (entry) => {
    if (io) io.emit('audit:entry', entry);
  };

  const logAudit = (req, payload) => {
    const entry = store.addAuditEntry({
      ...payload,
      ip: req.clientIp || extractClientIp(req),
      sessionId: req.session?.id || null,
    });
    emitAudit(entry);
    return entry;
  };

  // ==================== PUBLIC AUTH ROUTES ====================

  router.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      name: 'FenoWAT',
      version: '2.0.0',
      platform: process.platform,
    });
  });

  router.post('/auth/login', (req, res) => {
    const { password } = req.body || {};
    const result = authService.loginWithPassword(password, {
      ip: extractClientIp(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({
      token: result.token,
      session: result.session,
      settings: store.getSettings(),
    });
  });

  router.post('/auth/qr-exchange', (req, res) => {
    const { qrToken } = req.body || {};
    const result = authService.exchangeQrToken(qrToken, {
      ip: extractClientIp(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json({
      token: result.token,
      session: result.session,
      settings: store.getSettings(),
    });
  });

  // ==================== PROTECTED ROUTES ====================
  router.use(auth);

  router.get('/auth/me', (req, res) => {
    res.json({
      session: req.session,
      settings: store.getSettings(),
      server: {
        platform: process.platform,
        isWindows: process.platform === 'win32',
        fileRoot: config.fileRoot,
        maxUploadMb: config.maxUploadMb,
        version: '2.0.0',
      },
    });
  });

  router.post('/auth/logout', (req, res) => {
    authService.revokeSession(req.session.id, req.clientIp);
    res.json({ ok: true });
  });

  router.get('/auth/sessions', (req, res) => {
    res.json({
      currentSessionId: req.session.id,
      sessions: authService.listSessions(),
      connectedSockets: io ? io.engine.clientsCount : 0,
    });
  });

  router.delete('/auth/sessions/:id', fullControl, (req, res) => {
    const removed = authService.revokeSession(req.params.id, req.clientIp);
    res.json({ ok: removed });
  });

  // Generate in-app QR code with optional one-time auto-login token
  router.post('/auth/qr-generate', async (req, res) => {
    try {
      const { includeToken = true, baseUrl = null } = req.body || {};
      const protocol = config.httpsCert && config.httpsKey ? 'https' : 'http';
      const urls = systemService.getNetworkAccessUrls(config.port, protocol);
      const preferred = urls.find(u => !u.isLocal) || urls[0];
      const targetBase = (typeof baseUrl === 'string' && /^https?:\/\//i.test(baseUrl))
        ? baseUrl.replace(/\/+$/, '')
        : preferred.url;

      let qrInfo = null;
      let connectUrl = targetBase;
      if (includeToken) {
        qrInfo = authService.createQrToken(req.session.id);
        connectUrl = `${targetBase}/?qr=${encodeURIComponent(qrInfo.token)}`;
      }

      const dataUrl = await QRCode.toDataURL(connectUrl, {
        width: 280,
        margin: 2,
        color: { dark: '#09090b', light: '#ffffff' },
      });

      logAudit(req, {
        action: 'auth.qr_generated',
        category: 'security',
        detail: includeToken ? 'Generated one-time QR login link' : 'Generated URL-only QR code',
      });

      res.json({
        url: connectUrl,
        dataUrl,
        expiresAt: qrInfo?.expiresAt || null,
        ttlSec: qrInfo?.ttlSec || null,
        availableUrls: urls,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==================== SETTINGS & AUDIT ====================

  router.get('/settings', (req, res) => {
    res.json(store.getSettings());
  });

  router.patch('/settings', (req, res) => {
    const prev = store.getSettings();
    const updated = store.updateSettings(req.body || {});
    if (prev.securityMode !== updated.securityMode) {
      logAudit(req, {
        action: 'security.mode_changed',
        category: 'security',
        detail: `Security mode switched from ${prev.securityMode} to ${updated.securityMode}`,
      });
    }
    if (io) io.emit('settings:updated', updated);
    res.json(updated);
  });

  router.get('/audit', (req, res) => {
    const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 200));
    res.json({ entries: store.getAuditLog(limit) });
  });

  router.delete('/audit', fullControl, (req, res) => {
    store.clearAuditLog();
    logAudit(req, {
      action: 'audit.cleared',
      category: 'security',
      detail: 'Audit log cleared by administrator',
    });
    res.json({ ok: true });
  });

  // ==================== SYSTEM INFO & TELEMETRY ====================

  router.get('/system/info', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const info = await systemService.getSystemInfo(force);
      res.json(info);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/system/telemetry', async (req, res) => {
    try {
      const telemetry = await systemService.getLiveTelemetry();
      res.json(telemetry);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==================== PROCESSES & SERVICES ====================

  router.get('/processes', async (req, res) => {
    try {
      const data = await processService.listProcesses();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/processes/:pid/kill', fullControl, async (req, res) => {
    const result = await processService.killProcess(req.params.pid);
    logAudit(req, {
      action: 'process.kill',
      category: 'process',
      detail: `Terminate PID ${req.params.pid}: ${result.success ? 'OK' : result.error}`,
      status: result.success ? 'success' : 'error',
    });
    if (!result.success) return res.status(400).json(result);
    return res.json(result);
  });

  router.get('/services', async (req, res) => {
    try {
      const data = await processService.listServices();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ==================== FILE EXPLORER ====================

  router.get('/files/list', async (req, res) => {
    try {
      const data = await fileService.listDirectory(req.query.path, config.fileRoot);
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/files/preview', async (req, res) => {
    try {
      const data = await fileService.previewFile(req.query.path, config.fileRoot);
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.put('/files/content', fullControl, async (req, res) => {
    try {
      const { path: filePath, content } = req.body || {};
      const data = await fileService.saveTextFile(filePath, content, config.fileRoot);
      logAudit(req, {
        action: 'file.write',
        category: 'files',
        detail: `Saved file ${data.path} (${data.size} bytes)`,
      });
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/files/mkdir', fullControl, async (req, res) => {
    try {
      const { parentPath, name } = req.body || {};
      const data = await fileService.createFolder(parentPath, name, config.fileRoot);
      logAudit(req, {
        action: 'file.mkdir',
        category: 'files',
        detail: `Created directory ${data.path}`,
      });
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/files/rename', fullControl, async (req, res) => {
    try {
      const { targetPath, newName } = req.body || {};
      const data = await fileService.renameItem(targetPath, newName, config.fileRoot);
      logAudit(req, {
        action: 'file.rename',
        category: 'files',
        detail: `Renamed ${data.oldPath} -> ${data.newPath}`,
      });
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.delete('/files/delete', fullControl, async (req, res) => {
    try {
      const targetPath = req.query.path || req.body?.path;
      const data = await fileService.deleteItem(targetPath, config.fileRoot);
      logAudit(req, {
        action: 'file.delete',
        category: 'files',
        detail: `Deleted ${data.deleted}`,
      });
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/files/download', (req, res) => {
    try {
      const info = fileService.getDownloadStreamInfo(req.query.path, config.fileRoot);
      logAudit(req, {
        action: 'file.download',
        category: 'files',
        detail: `Downloaded ${info.path}`,
      });
      res.download(info.path, info.name);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.post('/files/upload', fullControl, upload.array('files', 20), (req, res) => {
    try {
      const dirCheck = resolveSafePath(req.body?.directory || req.query.directory, config.fileRoot);
      if (!dirCheck.valid) return res.status(400).json({ error: dirCheck.error });

      const uploaded = [];
      for (const file of req.files || []) {
        const cleanName = path.basename(file.originalname);
        const nameCheck = validateFilename(cleanName);
        if (!nameCheck.valid) continue;
        const dest = path.join(dirCheck.resolved, nameCheck.name);
        const destCheck = resolveSafePath(dest, config.fileRoot);
        if (!destCheck.valid) continue;
        fs.writeFileSync(destCheck.resolved, file.buffer);
        uploaded.push({ name: nameCheck.name, path: destCheck.resolved, size: file.size });
      }

      logAudit(req, {
        action: 'file.upload',
        category: 'files',
        detail: `Uploaded ${uploaded.length} file(s) to ${dirCheck.resolved}`,
      });
      res.json({ ok: true, uploaded });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // ==================== SCREENSHOT ====================

  router.get('/screenshot/displays', async (req, res) => {
    const displays = await screenshotService.listDisplays();
    res.json({ displays });
  });

  router.post('/screenshot/capture', async (req, res) => {
    const { displayId = null, format = 'png' } = req.body || {};
    const result = await screenshotService.captureScreenshot({ displayId, format });
    logAudit(req, {
      action: 'screenshot.capture',
      category: 'monitoring',
      detail: result.available ? `Captured ${result.format} (${result.size} bytes)` : `Unavailable: ${result.error}`,
      status: result.available ? 'success' : 'warning',
    });
    res.json(result);
  });

  // ==================== NETWORK SUITE ====================

  router.get('/network/arp', async (req, res) => {
    const data = await networkService.scanArpDevices();
    res.json(data);
  });

  router.get('/network/connections', async (req, res) => {
    const connections = await networkService.getActiveConnections();
    res.json({ connections });
  });

  router.post('/network/ping', async (req, res) => {
    const { host, count = 4 } = req.body || {};
    const result = await networkService.pingHost(host, count);
    if (!result.ok && result.error && !result.output) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  router.post('/network/portscan', async (req, res) => {
    const { host, ports } = req.body || {};
    const result = await networkService.scanPorts(host, ports);
    if (!result.ok) return res.status(400).json(result);
    logAudit(req, {
      action: 'network.portscan',
      category: 'network',
      detail: `Scanned ${result.scannedCount} ports on ${result.host} (${result.openCount} open)`,
    });
    res.json(result);
  });

  // ==================== SYSTEM TOOLS ====================

  router.post('/tools/registry/read', async (req, res) => {
    const { path: regPath } = req.body || {};
    const result = await toolsService.readRegistry(regPath);
    res.json(result);
  });

  router.post('/tools/registry/write', fullControl, async (req, res) => {
    const result = await toolsService.writeRegistryValue(req.body || {});
    logAudit(req, {
      action: 'registry.write',
      category: 'tools',
      detail: `Write registry ${req.body?.path}\\${req.body?.name}`,
      status: result.ok ? 'success' : 'error',
    });
    if (!result.ok) return res.status(400).json(result);
    res.json(result);
  });

  router.get('/tools/logs', async (req, res) => {
    const lines = Number(req.query.lines) || 120;
    const data = await toolsService.getSystemLogs(lines);
    res.json(data);
  });

  router.get('/tools/env', (req, res) => {
    res.json({ variables: toolsService.getEnvironmentVariables() });
  });

  router.post('/tools/power', fullControl, async (req, res) => {
    const { action, confirm } = req.body || {};
    if (confirm !== true) {
      return res.status(400).json({ error: 'Explicit confirmation is required for power actions.' });
    }
    logAudit(req, {
      action: `power.${action}`,
      category: 'system',
      detail: `Initiated system power action: ${action}`,
    });
    const result = await toolsService.executePowerAction(action);
    if (!result.ok) return res.status(400).json(result);
    res.json(result);
  });

  // ==================== CLIPBOARD ====================

  router.get('/clipboard', async (req, res) => {
    const result = await clipboardService.readClipboard();
    res.json(result);
  });

  router.post('/clipboard', fullControl, async (req, res) => {
    const { text } = req.body || {};
    const result = await clipboardService.writeClipboard(text);
    logAudit(req, {
      action: 'clipboard.write',
      category: 'tools',
      detail: `Synced ${result.length} characters to host clipboard`,
    });
    res.json(result);
  });

  // ==================== SCHEDULER ====================

  router.get('/scheduler/tasks', (req, res) => {
    res.json({ tasks: schedulerService.listTasks() });
  });

  router.post('/scheduler/tasks', fullControl, (req, res) => {
    try {
      const task = schedulerService.createTask(req.body || {});
      logAudit(req, {
        action: 'scheduler.create',
        category: 'scheduler',
        detail: `Created task "${task.name}" (${task.schedule})`,
      });
      res.status(201).json({ task });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.patch('/scheduler/tasks/:id', fullControl, (req, res) => {
    try {
      const task = schedulerService.toggleTask(req.params.id, req.body?.enabled);
      logAudit(req, {
        action: 'scheduler.toggle',
        category: 'scheduler',
        detail: `${task.enabled ? 'Enabled' : 'Disabled'} task "${task.name}"`,
      });
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  router.post('/scheduler/tasks/:id/run', fullControl, async (req, res) => {
    try {
      const result = await schedulerService.runNow(req.params.id);
      res.json({ result });
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  router.delete('/scheduler/tasks/:id', fullControl, (req, res) => {
    try {
      schedulerService.deleteTask(req.params.id);
      logAudit(req, {
        action: 'scheduler.delete',
        category: 'scheduler',
        detail: `Deleted task ${req.params.id}`,
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  // ==================== TERMINAL MACROS ====================

  router.get('/macros', (req, res) => {
    res.json({ macros: store.getMacros() });
  });

  router.post('/macros', fullControl, (req, res) => {
    const { label, command, category } = req.body || {};
    if (!label || !command) {
      return res.status(400).json({ error: 'Label and command are required.' });
    }
    const macro = store.addMacro({ label, command, category });
    res.status(201).json({ macro });
  });

  router.delete('/macros/:id', fullControl, (req, res) => {
    const removed = store.deleteMacro(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Macro not found.' });
    res.json({ ok: true });
  });

  // Handle multer errors cleanly
  router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    }
    return next(err);
  });

  return router;
}

module.exports = { createApiRouter };
