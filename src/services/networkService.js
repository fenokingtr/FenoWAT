const os = require('os');
const net = require('net');
const { execFile } = require('child_process');
const si = require('systeminformation');
const { validateHost, validatePortList } = require('../security/validators');

function parseArpOutput(stdout) {
  const devices = [];
  const lines = String(stdout || '').split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Linux `ip neigh` format: 192.168.1.1 dev eth0 lladdr aa:bb:cc:dd:ee:ff REACHABLE
    const ipNeigh = line.match(/^(\d+\.\d+\.\d+\.\d+)\s+dev\s+(\S+)\s+lladdr\s+([0-9a-f:]+)\s+(\S+)/i);
    if (ipNeigh) {
      devices.push({
        ip: ipNeigh[1],
        iface: ipNeigh[2],
        mac: ipNeigh[3].toLowerCase(),
        state: ipNeigh[4],
        hostname: '',
      });
      continue;
    }

    // macOS / Linux `arp -a` or `arp -n`: host (192.168.1.1) at aa:bb:cc:dd:ee:ff [ether] on eth0
    const unixArp = line.match(/^(\S+)?\s*\(?(\d+\.\d+\.\d+\.\d+)\)?\s+(?:at\s+|ether\s+)?([0-9a-f:-]{11,17})/i);
    if (unixArp) {
      devices.push({
        hostname: unixArp[1] && unixArp[1] !== '?' && !unixArp[1].includes(unixArp[2]) ? unixArp[1] : '',
        ip: unixArp[2],
        mac: unixArp[3].replace(/-/g, ':').toLowerCase(),
        state: 'reachable',
        iface: '',
      });
      continue;
    }

    // Windows `arp -a`: 192.168.1.1           aa-bb-cc-dd-ee-ff     dynamic
    const winArp = line.match(/^(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f-]{17})\s+(\S+)/i);
    if (winArp) {
      devices.push({
        ip: winArp[1],
        mac: winArp[2].replace(/-/g, ':').toLowerCase(),
        state: winArp[3],
        hostname: '',
        iface: '',
      });
    }
  }

  return devices;
}

function scanArpDevices() {
  return new Promise((resolve) => {
    const platform = os.platform();
    if (platform === 'win32') {
      execFile('arp', ['-a'], { timeout: 8000 }, (err, stdout, stderr) => {
        resolve({
          devices: parseArpOutput(stdout),
          raw: stdout || stderr || '',
          error: err ? err.message : null,
        });
      });
    } else if (platform === 'linux') {
      execFile('ip', ['neigh'], { timeout: 8000 }, (err, stdout) => {
        if (!err && stdout) {
          return resolve({ devices: parseArpOutput(stdout), raw: stdout, error: null });
        }
        execFile('arp', ['-n'], { timeout: 8000 }, (err2, stdout2, stderr2) => {
          resolve({
            devices: parseArpOutput(stdout2),
            raw: stdout2 || stderr2 || '',
            error: err2 ? err2.message : null,
          });
        });
      });
    } else {
      execFile('arp', ['-a'], { timeout: 8000 }, (err, stdout, stderr) => {
        resolve({
          devices: parseArpOutput(stdout),
          raw: stdout || stderr || '',
          error: err ? err.message : null,
        });
      });
    }
  });
}

async function getActiveConnections() {
  try {
    const connections = await si.networkConnections();
    return (Array.isArray(connections) ? connections : [])
      .slice(0, 200)
      .map(c => ({
        protocol: c.protocol || '',
        localAddress: c.localAddress || '',
        localPort: c.localPort || '',
        peerAddress: c.peerAddress || '',
        peerPort: c.peerPort || '',
        state: c.state || '',
        pid: c.pid || null,
        process: c.process || '',
      }));
  } catch {
    return [];
  }
}

function pingHost(rawHost, count = 4) {
  return new Promise((resolve) => {
    const check = validateHost(rawHost);
    if (!check.valid) {
      return resolve({ ok: false, error: check.error });
    }
    const safeCount = Math.min(8, Math.max(1, Number(count) || 4));
    const isWin = os.platform() === 'win32';
    const args = isWin
      ? ['-n', String(safeCount), check.host]
      : ['-c', String(safeCount), check.host];

    const startTime = Date.now();
    execFile('ping', args, { timeout: 15000 }, (err, stdout, stderr) => {
      const elapsedMs = Date.now() - startTime;
      const output = (stdout || stderr || '').trim();
      resolve({
        ok: !err,
        host: check.host,
        output,
        elapsedMs,
        error: err && !output ? err.message : null,
      });
    });
  });
}

function probeSinglePort(host, port, timeoutMs = 1200) {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ port, open, latencyMs: open ? Date.now() - start : null });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));

    try {
      socket.connect(port, host);
    } catch {
      finish(false);
    }
  });
}

const COMMON_PORT_NAMES = {
  21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 80: 'HTTP',
  110: 'POP3', 143: 'IMAP', 443: 'HTTPS', 445: 'SMB', 3000: 'Web/Dev',
  3306: 'MySQL', 3389: 'RDP', 5173: 'Vite', 5432: 'PostgreSQL', 5900: 'VNC',
  6379: 'Redis', 8000: 'HTTP-Alt', 8080: 'HTTP-Proxy', 8443: 'HTTPS-Alt', 27017: 'MongoDB',
};

async function scanPorts(rawHost, rawPorts) {
  const hostCheck = validateHost(rawHost);
  if (!hostCheck.valid) {
    return { ok: false, error: hostCheck.error };
  }
  const portsCheck = validatePortList(rawPorts, 100);
  if (!portsCheck.valid) {
    return { ok: false, error: portsCheck.error };
  }

  const startedAt = Date.now();
  const CONCURRENCY = 20;
  const results = [];
  const queue = [...portsCheck.ports];

  async function worker() {
    while (queue.length > 0) {
      const port = queue.shift();
      const res = await probeSinglePort(hostCheck.host, port);
      results.push({
        ...res,
        service: COMMON_PORT_NAMES[port] || 'unknown',
      });
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker());
  await Promise.all(workers);

  results.sort((a, b) => a.port - b.port);
  return {
    ok: true,
    host: hostCheck.host,
    scannedCount: results.length,
    openCount: results.filter(r => r.open).length,
    durationMs: Date.now() - startedAt,
    results,
  };
}

module.exports = { scanArpDevices, getActiveConnections, pingHost, scanPorts };
