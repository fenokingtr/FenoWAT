const os = require('os');
const { execFile } = require('child_process');
const si = require('systeminformation');
const { validatePid } = require('../security/validators');

async function listProcesses() {
  const data = await si.processes();
  const list = (data.list || []).map(p => ({
    pid: p.pid,
    parentPid: p.parentPid,
    name: p.name || 'unknown',
    user: p.user || '',
    cpu: Math.round((p.cpu || 0) * 10) / 10,
    mem: Math.round((p.mem || 0) * 10) / 10,
    memRss: (p.memRss || 0) * 1024,
    state: p.state || 'unknown',
    started: p.started || '',
    command: p.command || p.name || '',
  }));

  list.sort((a, b) => b.cpu - a.cpu || b.mem - a.mem);

  return {
    summary: {
      all: data.all || list.length,
      running: data.running || 0,
      sleeping: data.sleeping || 0,
      blocked: data.blocked || 0,
    },
    list: list.slice(0, 300),
  };
}

function killProcess(rawPid) {
  return new Promise((resolve) => {
    const check = validatePid(rawPid);
    if (!check.valid) {
      return resolve({ success: false, error: check.error });
    }
    const pid = check.pid;
    if (pid === process.pid) {
      return resolve({ success: false, error: 'Cannot terminate FenoWAT server process itself.' });
    }

    if (os.platform() === 'win32') {
      execFile('taskkill', ['/F', '/PID', String(pid)], { timeout: 8000 }, (error, stdout, stderr) => {
        if (error) {
          return resolve({ success: false, output: stdout || stderr, error: error.message });
        }
        return resolve({ success: true, output: stdout || `Process ${pid} terminated.` });
      });
    } else {
      try {
        process.kill(pid, 'SIGTERM');
        setTimeout(() => {
          try {
            process.kill(pid, 0); // Check if still alive
            process.kill(pid, 'SIGKILL');
          } catch {
            // Already exited cleanly
          }
          resolve({ success: true, output: `Process ${pid} terminated.` });
        }, 200);
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    }
  });
}

function listServices() {
  return new Promise((resolve) => {
    const platform = os.platform();
    if (platform === 'linux') {
      execFile(
        'systemctl',
        ['list-units', '--type=service', '--all', '--no-pager', '--no-legend', '--plain'],
        { timeout: 8000, maxBuffer: 2 * 1024 * 1024 },
        (error, stdout) => {
          if (error || !stdout) {
            return resolve({
              supported: true,
              platform,
              services: [],
              note: 'systemctl is not available in this container/system.',
            });
          }
          const services = stdout
            .split('\n')
            .map(line => line.trim())
            .filter(Boolean)
            .slice(0, 150)
            .map(line => {
              const parts = line.split(/\s+/);
              return {
                name: parts[0] || '',
                load: parts[1] || '',
                active: parts[2] || '',
                sub: parts[3] || '',
                description: parts.slice(4).join(' '),
              };
            });
          return resolve({ supported: true, platform, services });
        }
      );
    } else if (platform === 'win32') {
      execFile(
        'powershell',
        ['-NoProfile', '-Command', 'Get-Service | Select-Object -First 150 Name,DisplayName,Status,StartType | ConvertTo-Json -Compress'],
        { timeout: 10000, maxBuffer: 2 * 1024 * 1024 },
        (error, stdout) => {
          if (error || !stdout) {
            return resolve({ supported: true, platform, services: [], note: error?.message || 'Unable to query Windows services.' });
          }
          try {
            const parsed = JSON.parse(stdout);
            const arr = Array.isArray(parsed) ? parsed : [parsed];
            const statusMap = { 1: 'stopped', 4: 'running', 2: 'starting', 3: 'stopping', 7: 'paused' };
            const services = arr.map(s => ({
              name: s.Name || '',
              load: 'loaded',
              active: statusMap[s.Status] || String(s.Status || 'unknown').toLowerCase(),
              sub: String(s.StartType || ''),
              description: s.DisplayName || '',
            }));
            resolve({ supported: true, platform, services });
          } catch (e) {
            resolve({ supported: true, platform, services: [], note: e.message });
          }
        }
      );
    } else if (platform === 'darwin') {
      execFile('launchctl', ['list'], { timeout: 8000, maxBuffer: 2 * 1024 * 1024 }, (error, stdout) => {
        if (error || !stdout) {
          return resolve({ supported: true, platform, services: [], note: error?.message });
        }
        const services = stdout
          .split('\n')
          .slice(1, 151)
          .map(line => line.trim())
          .filter(Boolean)
          .map(line => {
            const parts = line.split(/\s+/);
            const pid = parts[0];
            return {
              name: parts[2] || '',
              load: 'loaded',
              active: pid && pid !== '-' ? 'running' : 'stopped',
              sub: pid && pid !== '-' ? `PID ${pid}` : 'idle',
              description: `Exit status: ${parts[1] || '0'}`,
            };
          });
        resolve({ supported: true, platform, services });
      });
    } else {
      resolve({ supported: false, platform, services: [] });
    }
  });
}

module.exports = { listProcesses, killProcess, listServices };
