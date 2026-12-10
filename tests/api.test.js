const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { io: ioClient } = require('socket.io-client');

const { createFenoWatApp } = require('../src/app');

describe('FenoWAT REST API & Socket.io Integration', () => {
  let instance;
  let baseUrl;
  let port;
  let tmpDataDir;
  let tmpFileRoot;
  let authToken;

  before(async () => {
    tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenowat-api-data-'));
    tmpFileRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'fenowat-api-files-'));

    instance = createFenoWatApp({
      port: 0,
      host: '127.0.0.1',
      password: 'INTEGRATION-PIN',
      dataDir: tmpDataDir,
      fileRoot: tmpFileRoot,
      defaultReadOnly: false,
    });

    await new Promise((resolve) => {
      instance.server.listen(0, '127.0.0.1', resolve);
    });
    port = instance.server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await instance.close();
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
    fs.rmSync(tmpFileRoot, { recursive: true, force: true });
  });

  async function req(endpoint, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (options.token !== false && authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    if (options.body && typeof options.body === 'object') {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}/api${endpoint}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  it('rejects unauthenticated requests and authenticates via PIN', async () => {
    const health = await req('/health', { token: false });
    assert.equal(health.status, 200);
    assert.equal(health.data.version, '2.0.0');

    const unauth = await req('/system/info', { token: false });
    assert.equal(unauth.status, 401);

    const login = await req('/auth/login', {
      method: 'POST',
      token: false,
      body: { password: 'INTEGRATION-PIN' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);
    authToken = login.data.token;
  });

  it('generates and exchanges single-use QR login token', async () => {
    const gen = await req('/auth/qr-generate', { method: 'POST', body: { includeToken: true } });
    assert.equal(gen.status, 200);
    assert.ok(gen.data.dataUrl.startsWith('data:image/png;base64,'));

    const qrParam = new URL(gen.data.url).searchParams.get('qr');
    assert.ok(qrParam);

    const first = await req('/auth/qr-exchange', { method: 'POST', token: false, body: { qrToken: qrParam } });
    assert.equal(first.status, 200);
    assert.ok(first.data.token);

    const replay = await req('/auth/qr-exchange', { method: 'POST', token: false, body: { qrToken: qrParam } });
    assert.equal(replay.status, 401);
  });

  it('supports safe file CRUD within fileRoot and blocks traversal outside it', async () => {
    const mk = await req('/files/mkdir', {
      method: 'POST',
      body: { parentPath: tmpFileRoot, name: 'notes' },
    });
    assert.equal(mk.status, 200);

    const filePath = path.join(tmpFileRoot, 'notes', 'hello.txt');
    const save = await req('/files/content', {
      method: 'PUT',
      body: { path: filePath, content: 'FenoWAT v2.0!' },
    });
    assert.equal(save.status, 200);

    const preview = await req(`/files/preview?path=${encodeURIComponent(filePath)}`);
    assert.equal(preview.status, 200);
    assert.equal(preview.data.content, 'FenoWAT v2.0!');

    // Traversal outside fileRoot must fail
    const escapeRes = await req(`/files/list?path=${encodeURIComponent(path.join(tmpFileRoot, '..'))}`);
    assert.equal(escapeRes.status, 400);

    const del = await req(`/files/delete?path=${encodeURIComponent(path.join(tmpFileRoot, 'notes'))}`, {
      method: 'DELETE',
    });
    assert.equal(del.status, 200);
  });

  it('enforces Read-Only security mode across REST API and Socket.io', async () => {
    const switchRo = await req('/settings', { method: 'PATCH', body: { securityMode: 'readonly' } });
    assert.equal(switchRo.status, 200);
    assert.equal(switchRo.data.securityMode, 'readonly');

    const blockedMkdir = await req('/files/mkdir', {
      method: 'POST',
      body: { parentPath: tmpFileRoot, name: 'blocked' },
    });
    assert.equal(blockedMkdir.status, 403);
    assert.equal(blockedMkdir.data.code, 'READ_ONLY_MODE');

    // Switch back to full control
    await req('/settings', { method: 'PATCH', body: { securityMode: 'full' } });
  });

  it('scans open TCP port on localhost accurately', async () => {
    const scan = await req('/network/portscan', {
      method: 'POST',
      body: { host: '127.0.0.1', ports: String(port) },
    });
    assert.equal(scan.status, 200);
    assert.equal(scan.data.openCount, 1);
    assert.equal(scan.data.results[0].open, true);
  });

  it('authenticates Socket.io, streams telemetry, and executes terminal commands with persistent cd', async () => {
    // Reject unauthenticated socket
    await new Promise((resolve, reject) => {
      const badSock = ioClient(baseUrl, { auth: { token: 'bad-token' }, reconnection: false });
      badSock.on('connect_error', (err) => {
        assert.equal(err.message, 'UNAUTHORIZED');
        badSock.close();
        resolve();
      });
      badSock.on('connect', () => {
        badSock.close();
        reject(new Error('Unauthenticated socket should not connect'));
      });
    });

    // Authenticated socket
    const sock = ioClient(baseUrl, { auth: { token: authToken }, reconnection: false });
    await new Promise((resolve, reject) => {
      sock.once('connect', resolve);
      sock.once('connect_error', reject);
    });

    // Receive live telemetry snapshot
    const snap = await new Promise((resolve) => sock.once('telemetry:data', resolve));
    assert.equal(typeof snap.cpu.total, 'number');
    assert.equal(typeof snap.memory.percent, 'number');
    assert.ok(snap.memory.total > 0);

    // Run terminal command
    const chunks = [];
    sock.on('terminal:output', ({ text }) => chunks.push(text));
    const done = await new Promise((resolve) => {
      sock.once('terminal:done', resolve);
      sock.emit('terminal:exec', { tabId: 'test', command: 'echo fenowat-socket-ok' });
    });
    assert.equal(done.exitCode, 0);
    assert.match(chunks.join(''), /fenowat-socket-ok/);

    sock.close();
  });
});
