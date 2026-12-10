const systemService = require('../services/systemService');
const { createTerminalManager } = require('../services/terminalService');

function attachSocketHandlers({ io, config, store, authService }) {
  const terminalManager = createTerminalManager(config);

  // Authenticate every Socket.io connection during handshake
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    const session = authService.verifySignedToken(token);
    if (!session) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.session = session;
    socket.clientIp = socket.handshake.headers['x-forwarded-for']?.split(',')[0]?.trim()
      || socket.handshake.address
      || 'unknown';
    return next();
  });

  const broadcastClientCount = () => {
    io.emit('clients:count', { count: io.engine.clientsCount });
  };

  io.on('connection', (socket) => {
    let telemetryTimer = null;
    let telemetryMs = 2000;
    let telemetryInFlight = false;

    broadcastClientCount();

    const stopTelemetry = () => {
      if (telemetryTimer) {
        clearInterval(telemetryTimer);
        telemetryTimer = null;
      }
    };

    const pushTelemetry = async () => {
      if (telemetryInFlight) return;
      telemetryInFlight = true;
      try {
        const snapshot = await systemService.getLiveTelemetry();
        socket.emit('telemetry:data', snapshot);
      } catch {
        // Ignore transient metric read glitches
      } finally {
        telemetryInFlight = false;
      }
    };

    const startTelemetry = (intervalMs = 2000) => {
      stopTelemetry();
      telemetryMs = Math.min(10_000, Math.max(1000, Number(intervalMs) || 2000));
      pushTelemetry();
      telemetryTimer = setInterval(pushTelemetry, telemetryMs);
    };

    // Start streaming live telemetry immediately on connection
    startTelemetry(2000);

    socket.on('telemetry:configure', ({ enabled = true, intervalMs = 2000 } = {}) => {
      if (!enabled) {
        stopTelemetry();
      } else {
        startTelemetry(intervalMs);
      }
    });

    // ==================== STREAMING TERMINAL ====================

    socket.on('terminal:init', ({ tabId = 'default' } = {}) => {
      const cwd = terminalManager.getCwd(socket.id, tabId);
      socket.emit('terminal:ready', { tabId, cwd, platform: process.platform });
    });

    socket.on('terminal:exec', ({ tabId = 'default', command = '', force = false } = {}) => {
      if (store.isReadOnly()) {
        const entry = store.addAuditEntry({
          action: 'terminal.readonly_blocked',
          category: 'security',
          detail: `Blocked command in Read-Only mode: ${String(command).slice(0, 120)}`,
          status: 'blocked',
          ip: socket.clientIp,
          sessionId: socket.session?.id || null,
        });
        io.emit('audit:entry', entry);
        socket.emit('terminal:done', {
          tabId,
          exitCode: 1,
          error: 'Command execution is disabled in Read-Only (Monitor) mode.',
          code: 'READ_ONLY_MODE',
          cwd: terminalManager.getCwd(socket.id, tabId),
        });
        return;
      }

      terminalManager.executeCommand({
        socketId: socket.id,
        tabId,
        command,
        force,
        onChunk: ({ stream, text }) => {
          socket.emit('terminal:output', { tabId, stream, text });
        },
        onDone: (result) => {
          if (!result.requiresConfirmation && String(command).trim()) {
            const entry = store.addAuditEntry({
              action: 'terminal.exec',
              category: 'terminal',
              detail: `$ ${String(command).trim()} (exit ${result.exitCode ?? 0})`,
              status: result.exitCode === 0 ? 'success' : 'error',
              ip: socket.clientIp,
              sessionId: socket.session?.id || null,
            });
            io.emit('audit:entry', entry);
          }
          socket.emit('terminal:done', { tabId, ...result });
        },
      });
    });

    socket.on('terminal:kill', ({ tabId = 'default' } = {}) => {
      const killed = terminalManager.killRunning(socket.id, tabId);
      socket.emit('terminal:killed', { tabId, killed });
    });

    socket.on('terminal:close', ({ tabId = 'default' } = {}) => {
      terminalManager.closeTab(socket.id, tabId);
    });

    socket.on('disconnect', () => {
      stopTelemetry();
      terminalManager.cleanupSocket(socket.id);
      broadcastClientCount();
    });
  });

  return { terminalManager };
}

module.exports = { attachSocketHandlers };
