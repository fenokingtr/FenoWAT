const os = require('os');
const si = require('systeminformation');

let staticInfoCache = null;
let staticInfoFetchedAt = 0;
const STATIC_CACHE_TTL_MS = 30_000;

async function safeCall(fn, fallback) {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

async function getSystemInfo(forceRefresh = false) {
  const now = Date.now();
  if (!staticInfoCache || forceRefresh || now - staticInfoFetchedAt > STATIC_CACHE_TTL_MS) {
    const [cpu, osInfo, system, graphics, disk, bios, baseboard, chassis] = await Promise.all([
      safeCall(() => si.cpu(), {}),
      safeCall(() => si.osInfo(), {}),
      safeCall(() => si.system(), {}),
      safeCall(() => si.graphics(), { controllers: [], displays: [] }),
      safeCall(() => si.diskLayout(), []),
      safeCall(() => si.bios(), {}),
      safeCall(() => si.baseboard(), {}),
      safeCall(() => si.chassis(), {}),
    ]);
    staticInfoCache = { cpu, osInfo, system, graphics, disk, bios, baseboard, chassis };
    staticInfoFetchedAt = now;
  }

  const [mem, network, fsSize, battery, users, procs] = await Promise.all([
    safeCall(() => si.mem(), {}),
    safeCall(() => si.networkInterfaces(), []),
    safeCall(() => si.fsSize(), []),
    safeCall(() => si.battery(), {}),
    safeCall(() => si.users(), []),
    safeCall(() => si.processes(), { all: 0 }),
  ]);

  const { cpu, osInfo, system, graphics, disk, bios, baseboard, chassis } = staticInfoCache;

  return {
    cpu: {
      manufacturer: cpu.manufacturer || '',
      brand: cpu.brand || os.cpus()?.[0]?.model || 'Unknown',
      cores: cpu.cores || os.cpus()?.length || 0,
      physicalCores: cpu.physicalCores || 0,
      speed: cpu.speed || 0,
      speedMax: cpu.speedMax || cpu.speed || 0,
      cache: cpu.cache || {},
      governor: cpu.governor || '',
    },
    memory: {
      total: mem.total || os.totalmem(),
      free: mem.free ?? os.freemem(),
      used: mem.active ?? mem.used ?? (os.totalmem() - os.freemem()),
      available: mem.available ?? os.freemem(),
      swapTotal: mem.swaptotal || 0,
      swapUsed: mem.swapused || 0,
    },
    os: {
      platform: osInfo.platform || os.platform(),
      distro: osInfo.distro || os.type(),
      release: osInfo.release || os.release(),
      codename: osInfo.codename || '',
      kernel: osInfo.kernel || '',
      arch: osInfo.arch || os.arch(),
      hostname: osInfo.hostname || os.hostname(),
      logofile: osInfo.logofile || '',
      serial: osInfo.serial || '',
      build: osInfo.build || '',
      uptime: os.uptime(),
    },
    network: Array.isArray(network) ? network : [],
    system: {
      manufacturer: system.manufacturer || '',
      model: system.model || '',
      version: system.version || '',
      serial: system.serial || '',
      uuid: system.uuid || '',
    },
    graphics: {
      controllers: graphics?.controllers || [],
      displays: graphics?.displays || [],
    },
    storage: (Array.isArray(disk) ? disk : []).map(drive => ({
      name: drive.name,
      type: drive.type,
      size: drive.size,
      vendor: drive.vendor,
      model: drive.model,
      serial: drive.serial,
      interface: drive.interfaceType,
    })),
    filesystem: (Array.isArray(fsSize) ? fsSize : []).map(fsItem => ({
      fs: fsItem.fs,
      type: fsItem.type,
      size: fsItem.size,
      used: fsItem.used,
      available: fsItem.available,
      usePercent: fsItem.use ?? (fsItem.size ? Math.round((fsItem.used / fsItem.size) * 100) : 0),
      mountpoint: fsItem.mount,
    })),
    battery: {
      hasBattery: Boolean(battery.hasBattery ?? battery.hasbattery),
      isCharging: Boolean(battery.isCharging ?? battery.ischarging),
      percent: battery.percent ?? null,
      timeRemaining: battery.timeRemaining ?? battery.timeremaining ?? null,
    },
    bios: {
      vendor: bios.vendor || '',
      version: bios.version || '',
      releaseDate: bios.releaseDate || '',
      revision: bios.revision || '',
    },
    baseboard: {
      manufacturer: baseboard.manufacturer || '',
      model: baseboard.model || '',
      version: baseboard.version || '',
      serial: baseboard.serial || '',
    },
    chassis: {
      manufacturer: chassis.manufacturer || '',
      model: chassis.model || '',
      type: chassis.type || '',
      version: chassis.version || '',
      serial: chassis.serial || '',
    },
    currentUser: (Array.isArray(users) && users.length > 0 ? users[0].user : null) || os.userInfo().username || 'Unknown',
    processCount: procs?.all || 0,
    isWindows: os.platform() === 'win32',
    platform: os.platform(),
  };
}

async function getLiveTelemetry() {
  const [load, mem, netStats, fsStats, temp, battery] = await Promise.all([
    safeCall(() => si.currentLoad(), { currentLoad: 0, cpus: [] }),
    safeCall(() => si.mem(), { total: os.totalmem(), active: os.totalmem() - os.freemem(), free: os.freemem(), swaptotal: 0, swapused: 0 }),
    safeCall(() => si.networkStats(), []),
    safeCall(() => si.fsStats(), null),
    safeCall(() => si.cpuTemperature(), { main: null }),
    safeCall(() => si.battery(), { hasBattery: false }),
  ]);

  const totalMem = mem.total || os.totalmem();
  const usedMem = mem.active ?? mem.used ?? Math.max(0, totalMem - (mem.available ?? os.freemem()));
  const memPercent = totalMem > 0 ? Math.round((usedMem / totalMem) * 1000) / 10 : 0;

  const swapTotal = mem.swaptotal || 0;
  const swapUsed = mem.swapused || 0;
  const swapPercent = swapTotal > 0 ? Math.round((swapUsed / swapTotal) * 1000) / 10 : 0;

  let rxSec = 0;
  let txSec = 0;
  if (Array.isArray(netStats)) {
    for (const n of netStats) {
      if (Number.isFinite(n.rx_sec) && n.rx_sec >= 0) rxSec += n.rx_sec;
      if (Number.isFinite(n.tx_sec) && n.tx_sec >= 0) txSec += n.tx_sec;
    }
  }

  const diskReadSec = fsStats && Number.isFinite(fsStats.rx_sec) && fsStats.rx_sec >= 0 ? fsStats.rx_sec : 0;
  const diskWriteSec = fsStats && Number.isFinite(fsStats.wx_sec) && fsStats.wx_sec >= 0 ? fsStats.wx_sec : 0;

  const cores = Array.isArray(load.cpus)
    ? load.cpus.map((c, idx) => ({
        core: idx,
        load: Math.round((c.load || 0) * 10) / 10,
      }))
    : [];

  return {
    timestamp: Date.now(),
    cpu: {
      total: Math.round((load.currentLoad || 0) * 10) / 10,
      user: Math.round((load.currentLoadUser || 0) * 10) / 10,
      system: Math.round((load.currentLoadSystem || 0) * 10) / 10,
      cores,
      temperature: Number.isFinite(temp?.main) && temp.main > 0 ? Math.round(temp.main * 10) / 10 : null,
    },
    memory: {
      total: totalMem,
      used: usedMem,
      free: Math.max(0, totalMem - usedMem),
      percent: memPercent,
      swapTotal,
      swapUsed,
      swapPercent,
    },
    network: {
      rxSec: Math.round(rxSec),
      txSec: Math.round(txSec),
    },
    disk: {
      readSec: Math.round(diskReadSec),
      writeSec: Math.round(diskWriteSec),
    },
    battery: {
      hasBattery: Boolean(battery?.hasBattery ?? battery?.hasbattery),
      percent: battery?.percent ?? null,
      isCharging: Boolean(battery?.isCharging ?? battery?.ischarging),
    },
    uptime: os.uptime(),
    loadAvg: os.loadavg().map(v => Math.round(v * 100) / 100),
  };
}

function getNetworkAccessUrls(port, protocol = 'http') {
  const interfaces = os.networkInterfaces();
  const urls = [
    {
      label: 'Localhost',
      iface: 'loopback',
      address: '127.0.0.1',
      url: `${protocol}://localhost:${port}`,
      isLocal: true,
    },
  ];

  for (const [ifaceName, list] of Object.entries(interfaces)) {
    if (!Array.isArray(list)) continue;
    for (const iface of list) {
      if (!iface.internal && iface.family === 'IPv4') {
        urls.push({
          label: ifaceName,
          iface: ifaceName,
          address: iface.address,
          url: `${protocol}://${iface.address}:${port}`,
          isLocal: false,
        });
      }
    }
  }

  return urls;
}

module.exports = { getSystemInfo, getLiveTelemetry, getNetworkAccessUrls };
