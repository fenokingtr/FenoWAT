const path = require('path');
const os = require('os');

const DANGEROUS_COMMAND_PATTERNS = [
  { pattern: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|-[a-zA-Z]*f[a-zA-Z]*r|--no-preserve-root)/i, reason: 'Recursive forced deletion (rm -rf)' },
  { pattern: /\bmkfs(\.[a-z0-9]+)?\b/i, reason: 'Filesystem formatting (mkfs)' },
  { pattern: /\bdd\s+if=/i, reason: 'Raw disk write (dd)' },
  { pattern: /\bformat\s+[a-z]:/i, reason: 'Drive formatting (format)' },
  { pattern: /\b(deltree|rd\s+\/s|rmdir\s+\/s|del\s+\/[a-z]*f)/i, reason: 'Forced recursive Windows deletion' },
  { pattern: /\b(shutdown|reboot|poweroff|halt|init\s+0|init\s+6)\b/i, reason: 'System power state change' },
  { pattern: /:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/, reason: 'Fork bomb detected' },
  { pattern: /\breg\s+delete\b/i, reason: 'Windows Registry deletion' },
  { pattern: /\b(chmod|chown)\s+-R\s+.*\s+\/(\s|$)/i, reason: 'Root permission modification' },
];

function validatePid(pid) {
  const str = String(pid ?? '').trim();
  if (!/^\d{1,10}$/.test(str)) {
    return { valid: false, error: 'PID must be a positive integer.' };
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) {
    return { valid: false, error: 'PID must be greater than 0.' };
  }
  return { valid: true, pid: num };
}

function resolveSafePath(inputPath, fileRoot = null) {
  const fallback = fileRoot || os.homedir() || process.cwd();
  const raw = (inputPath === undefined || inputPath === null || String(inputPath).trim() === '')
    ? fallback
    : String(inputPath).trim();

  // Expand leading ~
  let expanded = raw;
  if (expanded === '~' || expanded.startsWith('~/') || expanded.startsWith('~\\')) {
    expanded = path.join(os.homedir(), expanded.slice(1));
  }

  const resolved = path.resolve(fileRoot && !path.isAbsolute(expanded) ? path.join(fileRoot, expanded) : expanded);

  if (fileRoot) {
    const normalizedRoot = path.resolve(fileRoot);
    const relative = path.relative(normalizedRoot, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      return {
        valid: false,
        error: `Access denied: path is outside configured root (${normalizedRoot})`,
      };
    }
  }

  return { valid: true, resolved };
}

function validateFilename(name) {
  const clean = String(name ?? '').trim();
  if (!clean || clean === '.' || clean === '..') {
    return { valid: false, error: 'Invalid file or folder name.' };
  }
  if (/[\/\\:\0]/.test(clean)) {
    return { valid: false, error: 'Name cannot contain path separators or null characters.' };
  }
  if (clean.length > 255) {
    return { valid: false, error: 'Name is too long.' };
  }
  return { valid: true, name: clean };
}

function validateHost(host) {
  const clean = String(host ?? '').trim();
  if (!clean || clean.length > 253) {
    return { valid: false, error: 'Invalid hostname or IP address.' };
  }
  // Strict allowlist: alphanumeric, dots, hyphens, colons (IPv6)
  if (!/^[a-zA-Z0-9.:-]+$/.test(clean) || clean.startsWith('-')) {
    return { valid: false, error: 'Hostname contains invalid characters.' };
  }
  return { valid: true, host: clean };
}

function validatePortList(portsInput, maxPorts = 100) {
  const raw = String(portsInput ?? '22,80,443,3000,3306,5432,8080').trim();
  const portSet = new Set();

  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [startStr, endStr] = token.split('-').map(s => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > 65535 || start > end) {
        return { valid: false, error: `Invalid port range: ${token}` };
      }
      if (end - start + 1 > maxPorts) {
        return { valid: false, error: `Port range too large (max ${maxPorts} ports per scan).` };
      }
      for (let p = start; p <= end; p++) {
        portSet.add(p);
        if (portSet.size > maxPorts) {
          return { valid: false, error: `Maximum ${maxPorts} ports allowed per scan.` };
        }
      }
    } else {
      const p = Number(token);
      if (!Number.isInteger(p) || p < 1 || p > 65535) {
        return { valid: false, error: `Invalid port number: ${token}` };
      }
      portSet.add(p);
      if (portSet.size > maxPorts) {
        return { valid: false, error: `Maximum ${maxPorts} ports allowed per scan.` };
      }
    }
  }

  if (portSet.size === 0) {
    return { valid: false, error: 'At least one valid port is required.' };
  }

  return { valid: true, ports: Array.from(portSet).sort((a, b) => a - b) };
}

function validateRegistryPath(regPath) {
  const clean = String(regPath ?? '').trim();
  if (!clean) {
    return { valid: false, error: 'Registry path is required.' };
  }
  const validHive = /^(HKLM|HKCU|HKCR|HKU|HKCC|HKEY_LOCAL_MACHINE|HKEY_CURRENT_USER|HKEY_CLASSES_ROOT|HKEY_USERS|HKEY_CURRENT_CONFIG)(\\.*)?$/i;
  if (!validHive.test(clean)) {
    return { valid: false, error: 'Registry path must start with a valid hive (HKLM, HKCU, HKCR, HKU, HKCC).' };
  }
  if (/[&|;><`$"\n\r]/.test(clean)) {
    return { valid: false, error: 'Registry path contains forbidden characters.' };
  }
  return { valid: true, path: clean };
}

function assessCommandDanger(command) {
  const text = String(command ?? '').trim();
  for (const { pattern, reason } of DANGEROUS_COMMAND_PATTERNS) {
    if (pattern.test(text)) {
      return { dangerous: true, reason };
    }
  }
  return { dangerous: false, reason: null };
}

module.exports = {
  validatePid,
  resolveSafePath,
  validateFilename,
  validateHost,
  validatePortList,
  validateRegistryPath,
  assessCommandDanger,
};
