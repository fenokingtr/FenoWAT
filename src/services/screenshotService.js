const os = require('os');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const si = require('systeminformation');

let screenshotDesktop = null;
try {
  screenshotDesktop = require('screenshot-desktop');
} catch {
  screenshotDesktop = null;
}

function isHeadlessLinux() {
  return os.platform() === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
}

async function listDisplays() {
  try {
    if (screenshotDesktop && !isHeadlessLinux()) {
      const displays = await screenshotDesktop.listDisplays();
      if (Array.isArray(displays) && displays.length > 0) {
        return displays.map((d, idx) => ({
          id: d.id,
          name: d.name || `Display ${idx + 1}`,
          width: d.width || null,
          height: d.height || null,
          primary: idx === 0,
        }));
      }
    }
  } catch {
    // Fallback to systeminformation
  }

  try {
    const gfx = await si.graphics();
    return (gfx.displays || []).map((d, idx) => ({
      id: idx,
      name: d.model || `Display ${idx + 1}`,
      width: d.resolutionX || null,
      height: d.resolutionY || null,
      primary: Boolean(d.main || idx === 0),
    }));
  } catch {
    return [];
  }
}

function tryPlatformCliCapture(format = 'png') {
  return new Promise((resolve, reject) => {
    const tmpFile = path.join(os.tmpdir(), `fenowat-shot-${Date.now()}.${format === 'jpg' ? 'jpg' : 'png'}`);
    const platform = os.platform();

    const finish = (err) => {
      if (err) {
        fs.unlink(tmpFile, () => {});
        return reject(err);
      }
      fs.readFile(tmpFile, (readErr, buf) => {
        fs.unlink(tmpFile, () => {});
        if (readErr) return reject(readErr);
        resolve(buf);
      });
    };

    if (platform === 'darwin') {
      execFile('screencapture', ['-x', '-t', format === 'jpg' ? 'jpg' : 'png', tmpFile], { timeout: 8000 }, finish);
    } else if (platform === 'linux') {
      execFile('scrot', ['-z', tmpFile], { timeout: 8000 }, (err) => {
        if (!err) return finish(null);
        execFile('import', ['-window', 'root', tmpFile], { timeout: 8000 }, finish);
      });
    } else {
      reject(new Error('No CLI fallback available on this platform.'));
    }
  });
}

async function captureScreenshot({ displayId = null, format = 'png' } = {}) {
  const safeFormat = format === 'jpg' || format === 'jpeg' ? 'jpg' : 'png';
  const displays = await listDisplays();

  if (isHeadlessLinux()) {
    return {
      available: false,
      headless: true,
      displays,
      timestamp: new Date().toISOString(),
      error: 'No active graphical display (DISPLAY/WAYLAND_DISPLAY) detected on this Linux host. Screenshots work automatically on desktop sessions (Windows, macOS, Linux X11/Wayland).',
    };
  }

  let buffer = null;
  let lastError = null;

  if (screenshotDesktop) {
    try {
      const opts = { format: safeFormat };
      if (displayId !== null && displayId !== undefined && displayId !== '') {
        opts.screen = displayId;
      }
      buffer = await screenshotDesktop(opts);
    } catch (err) {
      lastError = err;
    }
  }

  if (!buffer) {
    try {
      buffer = await tryPlatformCliCapture(safeFormat);
    } catch (err) {
      lastError = lastError || err;
    }
  }

  if (!buffer) {
    return {
      available: false,
      headless: false,
      displays,
      timestamp: new Date().toISOString(),
      error: lastError ? lastError.message : 'Unable to capture screenshot on this host.',
    };
  }

  const mime = safeFormat === 'jpg' ? 'image/jpeg' : 'image/png';
  return {
    available: true,
    headless: false,
    format: safeFormat,
    size: buffer.length,
    displays,
    timestamp: new Date().toISOString(),
    dataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
  };
}

module.exports = { captureScreenshot, listDisplays };
