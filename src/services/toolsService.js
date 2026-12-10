const os = require('os');
const fs = require('fs');
const { execFile } = require('child_process');
const { validateRegistryPath } = require('../security/validators');

const SENSITIVE_ENV_PATTERN = /(SECRET|TOKEN|PASS|KEY|AUTH|CREDENTIAL|COOKIE|PRIVATE|DATABASE_URL|API)/i;

function readRegistry(rawPath) {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      return resolve({
        supported: false,
        platform: os.platform(),
        error: 'Windows Registry is only available on Windows hosts.',
      });
    }

    const check = validateRegistryPath(rawPath);
    if (!check.valid) {
      return resolve({ supported: true, error: check.error });
    }

    execFile('reg', ['query', check.path], { timeout: 8000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        return resolve({
          supported: true,
          path: check.path,
          content: stdout || stderr || '',
          error: err.message,
          entries: [],
          subkeys: [],
        });
      }

      const lines = String(stdout || '').split(/\r?\n/);
      const subkeys = [];
      const entries = [];

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.toLowerCase() === check.path.toLowerCase()) continue;
        if (/^(HKEY_|HKLM|HKCU|HKCR|HKU|HKCC)/i.test(line)) {
          subkeys.push(line);
        } else {
          const match = line.match(/^(\S+|\(Default\))\s+(REG_[A-Z_]+)\s*(.*)$/);
          if (match) {
            entries.push({ name: match[1], type: match[2], value: match[3] || '' });
          }
        }
      }

      resolve({
        supported: true,
        path: check.path,
        content: stdout,
        subkeys,
        entries,
        error: null,
      });
    });
  });
}

function writeRegistryValue({ path: rawPath, name, type = 'REG_SZ', value = '' }) {
  return new Promise((resolve) => {
    if (os.platform() !== 'win32') {
      return resolve({ ok: false, error: 'Windows Registry is only available on Windows hosts.' });
    }
    const check = validateRegistryPath(rawPath);
    if (!check.valid) return resolve({ ok: false, error: check.error });

    const allowedTypes = new Set(['REG_SZ', 'REG_EXPAND_SZ', 'REG_DWORD', 'REG_QWORD', 'REG_MULTI_SZ']);
    if (!allowedTypes.has(type)) {
      return resolve({ ok: false, error: 'Unsupported registry value type.' });
    }
    const cleanName = String(name ?? '').trim();
    if (!cleanName || /[&|;><`"\n\r]/.test(cleanName)) {
      return resolve({ ok: false, error: 'Invalid value name.' });
    }

    execFile(
      'reg',
      ['add', check.path, '/v', cleanName, '/t', type, '/d', String(value ?? ''), '/f'],
      { timeout: 8000 },
      (err, stdout, stderr) => {
        resolve({
          ok: !err,
          output: stdout || stderr || '',
          error: err ? err.message : null,
        });
      }
    );
  });
}

function getSystemLogs(linesCount = 100) {
  return new Promise((resolve) => {
    const limit = Math.min(300, Math.max(10, Number(linesCount) || 100));
    const platform = os.platform();

    if (platform === 'linux') {
      execFile(
        'journalctl',
        ['-n', String(limit), '--no-pager', '--output=short-iso'],
        { timeout: 8000, maxBuffer: 2 * 1024 * 1024 },
        (err, stdout) => {
          if (!err && stdout) {
            return resolve({
              source: 'journalctl',
              platform,
              lines: stdout.trim().split('\n'),
              error: null,
            });
          }

          // Fallback to /var/log/syslog or dmesg
          for (const candidate of ['/var/log/syslog', '/var/log/messages', '/var/log/auth.log', '/var/log/dpkg.log']) {
            try {
              if (fs.existsSync(candidate)) {
                const content = fs.readFileSync(candidate, 'utf8');
                const arr = content.trim().split('\n').slice(-limit);
                return resolve({ source: candidate, platform, lines: arr, error: null });
              }
            } catch {
              // try next
            }
          }

          execFile('dmesg', ['--ctime'], { timeout: 6000, maxBuffer: 2 * 1024 * 1024 }, (err2, out2) => {
            if (!err2 && out2) {
              return resolve({ source: 'dmesg', platform, lines: out2.trim().split('\n').slice(-limit), error: null });
            }
            return resolve({
              source: 'system',
              platform,
              lines: [
                `[${new Date().toISOString()}] Host: ${os.hostname()} (${os.type()} ${os.release()})`,
                `[${new Date().toISOString()}] Notice: journalctl / /var/log/syslog requires elevated privileges or systemd on this host.`,
              ],
              error: null,
            });
          });
        }
      );
    } else if (platform === 'win32') {
      const cmd = `Get-EventLog -LogName System -Newest ${limit} | Format-Table -AutoSize TimeGenerated,EntryType,Source,Message | Out-String -Width 240`;
      execFile('powershell', ['-NoProfile', '-Command', cmd], { timeout: 10000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout, stderr) => {
        resolve({
          source: 'Windows Event Log (System)',
          platform,
          lines: (stdout || stderr || '').trim().split(/\r?\n/).filter(Boolean),
          error: err && !stdout ? err.message : null,
        });
      });
    } else if (platform === 'darwin') {
      execFile('log', ['show', '--last', '15m', '--style', 'compact'], { timeout: 10000, maxBuffer: 2 * 1024 * 1024 }, (err, stdout) => {
        resolve({
          source: 'macOS Unified Log',
          platform,
          lines: (stdout || '').trim().split('\n').slice(-limit),
          error: err ? err.message : null,
        });
      });
    } else {
      resolve({ source: platform, platform, lines: [], error: 'Unsupported platform for system logs.' });
    }
  });
}

function getEnvironmentVariables() {
  return Object.entries(process.env)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => {
      const sensitive = SENSITIVE_ENV_PATTERN.test(key);
      return {
        key,
        value: sensitive ? '••••••••' : String(value ?? ''),
        rawValue: String(value ?? ''),
        sensitive,
      };
    });
}

function executePowerAction(action) {
  return new Promise((resolve) => {
    const allowed = new Set(['lock', 'sleep', 'restart', 'shutdown']);
    if (!allowed.has(action)) {
      return resolve({ ok: false, error: 'Invalid power action.' });
    }

    const platform = os.platform();
    let cmd = null;
    let args = [];

    if (platform === 'win32') {
      if (action === 'lock') {
        cmd = 'rundll32.exe';
        args = ['user32.dll,LockWorkStation'];
      } else if (action === 'sleep') {
        cmd = 'rundll32.exe';
        args = ['powrprof.dll,SetSuspendState', '0,1,0'];
      } else if (action === 'restart') {
        cmd = 'shutdown';
        args = ['/r', '/t', '5'];
      } else if (action === 'shutdown') {
        cmd = 'shutdown';
        args = ['/s', '/t', '5'];
      }
    } else if (platform === 'linux') {
      if (action === 'lock') {
        cmd = 'loginctl';
        args = ['lock-session'];
      } else if (action === 'sleep') {
        cmd = 'systemctl';
        args = ['suspend'];
      } else if (action === 'restart') {
        cmd = 'systemctl';
        args = ['reboot'];
      } else if (action === 'shutdown') {
        cmd = 'systemctl';
        args = ['poweroff'];
      }
    } else if (platform === 'darwin') {
      if (action === 'lock') {
        cmd = 'pmset';
        args = ['displaysleepnow'];
      } else if (action === 'sleep') {
        cmd = 'pmset';
        args = ['sleepnow'];
      } else if (action === 'restart') {
        cmd = 'osascript';
        args = ['-e', 'tell app "System Events" to restart'];
      } else if (action === 'shutdown') {
        cmd = 'osascript';
        args = ['-e', 'tell app "System Events" to shut down'];
      }
    }

    if (!cmd) {
      return resolve({ ok: false, error: `Action "${action}" is not supported on ${platform}.` });
    }

    execFile(cmd, args, { timeout: 8000 }, (err, stdout, stderr) => {
      if (err) {
        return resolve({
          ok: false,
          error: (stderr || err.message || 'Power command failed (may require elevated permissions).').trim(),
        });
      }
      resolve({ ok: true, output: (stdout || `Power action "${action}" initiated.`).trim() });
    });
  });
}

module.exports = {
  readRegistry,
  writeRegistryValue,
  getSystemLogs,
  getEnvironmentVariables,
  executePowerAction,
};
