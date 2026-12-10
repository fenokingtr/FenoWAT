const os = require('os');
const { execFile, spawn } = require('child_process');

// Fallback in-memory sync buffer when host has no desktop clipboard daemon (e.g., headless server)
let virtualClipboard = '';

function readClipboard() {
  return new Promise((resolve) => {
    const platform = os.platform();

    if (platform === 'win32') {
      execFile('powershell', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { timeout: 5000 }, (err, stdout) => {
        if (err) return resolve({ text: virtualClipboard, source: 'virtual', note: err.message });
        virtualClipboard = stdout || '';
        resolve({ text: virtualClipboard, source: 'system' });
      });
    } else if (platform === 'darwin') {
      execFile('pbpaste', [], { timeout: 5000 }, (err, stdout) => {
        if (err) return resolve({ text: virtualClipboard, source: 'virtual', note: err.message });
        virtualClipboard = stdout || '';
        resolve({ text: virtualClipboard, source: 'system' });
      });
    } else if (platform === 'linux') {
      const tryLinuxCmd = (cmd, args, next) => {
        execFile(cmd, args, { timeout: 4000 }, (err, stdout) => {
          if (!err) {
            virtualClipboard = stdout || '';
            return resolve({ text: virtualClipboard, source: 'system' });
          }
          next();
        });
      };

      tryLinuxCmd('wl-paste', ['--no-newline'], () => {
        tryLinuxCmd('xclip', ['-selection', 'clipboard', '-o'], () => {
          tryLinuxCmd('xsel', ['--clipboard', '--output'], () => {
            resolve({
              text: virtualClipboard,
              source: 'virtual',
              note: 'No desktop clipboard tool (xclip/xsel/wl-clipboard) active; using FenoWAT shared clipboard buffer.',
            });
          });
        });
      });
    } else {
      resolve({ text: virtualClipboard, source: 'virtual' });
    }
  });
}

function writeClipboard(text) {
  return new Promise((resolve) => {
    const str = String(text ?? '');
    virtualClipboard = str;
    const platform = os.platform();

    const pipeToCmd = (cmd, args, onFail) => {
      try {
        const child = spawn(cmd, args, { windowsHide: true });
        let errored = false;
        child.on('error', () => {
          if (!errored) {
            errored = true;
            onFail();
          }
        });
        child.on('close', (code) => {
          if (errored) return;
          if (code === 0) {
            resolve({ ok: true, source: 'system', length: str.length });
          } else {
            onFail();
          }
        });
        child.stdin.write(str);
        child.stdin.end();
      } catch {
        onFail();
      }
    };

    const fallback = () => {
      resolve({
        ok: true,
        source: 'virtual',
        length: str.length,
        note: 'Saved to FenoWAT shared clipboard buffer (no active desktop display clipboard detected).',
      });
    };

    if (platform === 'win32') {
      pipeToCmd('clip', [], fallback);
    } else if (platform === 'darwin') {
      pipeToCmd('pbcopy', [], fallback);
    } else if (platform === 'linux') {
      pipeToCmd('wl-copy', [], () => {
        pipeToCmd('xclip', ['-selection', 'clipboard'], () => {
          pipeToCmd('xsel', ['--clipboard', '--input'], fallback);
        });
      });
    } else {
      fallback();
    }
  });
}

module.exports = { readClipboard, writeClipboard };
