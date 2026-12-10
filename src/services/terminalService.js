const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { resolveSafePath, assessCommandDanger } = require('../security/validators');

function createTerminalManager(config) {
  // key: `${socketId}:${tabId}` -> { cwd, child }
  const sessions = new Map();

  function getInitialCwd() {
    return config.fileRoot || process.cwd() || os.homedir();
  }

  function getOrCreateSession(socketId, tabId = 'default') {
    const key = `${socketId}:${tabId}`;
    if (!sessions.has(key)) {
      sessions.set(key, { cwd: getInitialCwd(), child: null });
    }
    return { key, session: sessions.get(key) };
  }

  function handleCdCommand(rawCmd, session) {
    // Match standalone `cd`, `cd ..`, `cd /some/path`, `cd "my dir"`
    const match = rawCmd.match(/^cd(?:\s+(.*))?$/i);
    if (!match) return null;

    const argRaw = (match[1] || '').trim();
    // If chained with && or ; let the shell handle it (not pure cd)
    if (argRaw && /[&;|]/.test(argRaw)) return null;

    const stripped = argRaw.replace(/^["'](.*)["']$/, '$1');
    const targetInput = stripped
      ? (path.isAbsolute(stripped) || stripped.startsWith('~') ? stripped : path.resolve(session.cwd, stripped))
      : (config.fileRoot || os.homedir());

    const check = resolveSafePath(targetInput, config.fileRoot);
    if (!check.valid) {
      return { ok: false, error: check.error, cwd: session.cwd };
    }

    try {
      const stat = fs.statSync(check.resolved);
      if (!stat.isDirectory()) {
        return { ok: false, error: `Not a directory: ${check.resolved}`, cwd: session.cwd };
      }
      session.cwd = check.resolved;
      return { ok: true, cwd: session.cwd };
    } catch (err) {
      return { ok: false, error: err.message, cwd: session.cwd };
    }
  }

  function executeCommand({ socketId, tabId = 'default', command, force = false, onChunk, onDone }) {
    const trimmed = String(command ?? '').trim();
    const { session } = getOrCreateSession(socketId, tabId);

    if (!trimmed) {
      return onDone({ exitCode: 0, cwd: session.cwd });
    }

    if (session.child) {
      return onDone({ exitCode: 1, error: 'A command is already running in this tab. Stop it first (Ctrl+C).', cwd: session.cwd });
    }

    // Check dangerous command unless user confirmed with force=true
    const danger = assessCommandDanger(trimmed);
    if (danger.dangerous && !force) {
      return onDone({
        requiresConfirmation: true,
        dangerReason: danger.reason,
        command: trimmed,
        cwd: session.cwd,
      });
    }

    // Handle persistent `cd`
    const cdResult = handleCdCommand(trimmed, session);
    if (cdResult) {
      if (!cdResult.ok) {
        onChunk({ stream: 'stderr', text: `${cdResult.error}\n` });
        return onDone({ exitCode: 1, cwd: session.cwd });
      }
      return onDone({ exitCode: 0, cwd: session.cwd });
    }

    const isWin = os.platform() === 'win32';
    const shell = isWin ? (process.env.COMSPEC || 'cmd.exe') : (process.env.SHELL || '/bin/bash');
    const args = isWin ? ['/d', '/s', '/c', trimmed] : ['-c', trimmed];

    const child = spawn(shell, args, {
      cwd: session.cwd,
      env: { ...process.env, FORCE_COLOR: '1', TERM: 'xterm-256color' },
      windowsHide: true,
    });

    session.child = child;
    let totalBytes = 0;
    const MAX_STREAM_BYTES = 512 * 1024;
    let truncated = false;

    const emitOutput = (stream, chunk) => {
      if (truncated) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_STREAM_BYTES) {
        truncated = true;
        onChunk({ stream: 'stderr', text: '\n[Output truncated at 512 KB]\n' });
        return;
      }
      onChunk({ stream, text: chunk.toString('utf8') });
    };

    child.stdout.on('data', (chunk) => emitOutput('stdout', chunk));
    child.stderr.on('data', (chunk) => emitOutput('stderr', chunk));

    child.on('error', (err) => {
      session.child = null;
      onChunk({ stream: 'stderr', text: `${err.message}\n` });
      onDone({ exitCode: 1, error: err.message, cwd: session.cwd });
    });

    child.on('close', (code, signal) => {
      session.child = null;
      onDone({ exitCode: code ?? (signal ? 130 : 0), signal: signal || null, cwd: session.cwd });
    });
  }

  function killRunning(socketId, tabId = 'default') {
    const key = `${socketId}:${tabId}`;
    const session = sessions.get(key);
    if (!session || !session.child) return false;

    try {
      session.child.kill('SIGINT');
      const ref = session.child;
      setTimeout(() => {
        if (ref && !ref.killed) {
          try {
            ref.kill('SIGKILL');
          } catch {
            // already gone
          }
        }
      }, 600);
      return true;
    } catch {
      return false;
    }
  }

  function closeTab(socketId, tabId) {
    killRunning(socketId, tabId);
    sessions.delete(`${socketId}:${tabId}`);
  }

  function cleanupSocket(socketId) {
    for (const [key, session] of sessions.entries()) {
      if (key.startsWith(`${socketId}:`)) {
        if (session.child) {
          try {
            session.child.kill('SIGKILL');
          } catch {
            // ignore
          }
        }
        sessions.delete(key);
      }
    }
  }

  function getCwd(socketId, tabId = 'default') {
    return getOrCreateSession(socketId, tabId).session.cwd;
  }

  return { executeCommand, killRunning, closeTab, cleanupSocket, getCwd };
}

module.exports = { createTerminalManager };
