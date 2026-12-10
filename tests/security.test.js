const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');

const {
  validatePid,
  resolveSafePath,
  validateFilename,
  validateHost,
  validatePortList,
  validateRegistryPath,
  assessCommandDanger,
} = require('../src/security/validators');
const { createConfig } = require('../src/config');
const { createJsonStore } = require('../src/store/jsonStore');
const { createAuthService } = require('../src/security/auth');

describe('Security Validators', () => {
  it('validates PIDs strictly and blocks command injection', () => {
    assert.equal(validatePid('1234').valid, true);
    assert.equal(validatePid('1234').pid, 1234);
    assert.equal(validatePid('123; rm -rf /').valid, false);
    assert.equal(validatePid('0').valid, false);
    assert.equal(validatePid('-5').valid, false);
    assert.equal(validatePid('abc').valid, false);
  });

  it('prevents filesystem path traversal outside fileRoot', () => {
    const root = path.join(os.tmpdir(), 'fenowat-sandbox-test');
    const ok = resolveSafePath(path.join(root, 'sub', 'file.txt'), root);
    assert.equal(ok.valid, true);

    const escaped = resolveSafePath(path.join(root, '..', '..', 'etc', 'passwd'), root);
    assert.equal(escaped.valid, false);
  });

  it('validates filenames against separators and traversal', () => {
    assert.equal(validateFilename('report.txt').valid, true);
    assert.equal(validateFilename('../evil.sh').valid, false);
    assert.equal(validateFilename('sub/file').valid, false);
    assert.equal(validateFilename('..').valid, false);
  });

  it('validates hosts and port ranges safely', () => {
    assert.equal(validateHost('127.0.0.1').valid, true);
    assert.equal(validateHost('example.com').valid, true);
    assert.equal(validateHost('127.0.0.1 && id').valid, false);
    assert.equal(validateHost('-invalid').valid, false);

    const ports = validatePortList('22,80,3000-3002');
    assert.equal(ports.valid, true);
    assert.deepEqual(ports.ports, [22, 80, 3000, 3001, 3002]);
    assert.equal(validatePortList('1-500').valid, false);
    assert.equal(validatePortList('99999').valid, false);
  });

  it('validates Windows registry paths and detects dangerous commands', () => {
    assert.equal(validateRegistryPath('HKLM\\SOFTWARE\\Microsoft').valid, true);
    assert.equal(validateRegistryPath('HKLM\\SOFTWARE & calc.exe').valid, false);
    assert.equal(validateRegistryPath('INVALID\\KEY').valid, false);

    assert.equal(assessCommandDanger('rm -rf /tmp/test').dangerous, true);
    assert.equal(assessCommandDanger('format C:').dangerous, true);
    assert.equal(assessCommandDanger('ls -la').dangerous, false);
  });
});

describe('Authentication Service', () => {
  it('supports PIN login, HMAC verification, single-use QR tokens, revocation, and rate limiting', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fenowat-auth-'));
    try {
      const config = createConfig({ dataDir: tmpDir, password: 'TEST-PIN-99' });
      const store = createJsonStore(tmpDir);
      const auth = createAuthService(config, store);

      // Invalid password
      const bad = auth.loginWithPassword('WRONG', { ip: '10.0.0.5' });
      assert.equal(bad.ok, false);
      assert.equal(bad.status, 401);

      // Valid password
      const good = auth.loginWithPassword('TEST-PIN-99', { ip: '10.0.0.5' });
      assert.equal(good.ok, true);
      assert.ok(good.token);

      // Verify token & reject tampered token
      const verified = auth.verifySignedToken(good.token);
      assert.equal(verified.id, good.session.id);
      assert.equal(auth.verifySignedToken(`${good.token}tampered`), null);

      // Single-use QR token
      const qr = auth.createQrToken('test');
      const qrFirst = auth.exchangeQrToken(qr.token, { ip: '10.0.0.6' });
      assert.equal(qrFirst.ok, true);
      const qrReplay = auth.exchangeQrToken(qr.token, { ip: '10.0.0.6' });
      assert.equal(qrReplay.ok, false);

      // Session revocation
      assert.equal(auth.revokeSession(good.session.id), true);
      assert.equal(auth.verifySignedToken(good.token), null);

      // Brute-force rate limiting
      for (let i = 0; i < 12; i++) {
        auth.loginWithPassword('NOPE', { ip: '10.0.0.99' });
      }
      const blocked = auth.loginWithPassword('TEST-PIN-99', { ip: '10.0.0.99' });
      assert.equal(blocked.ok, false);
      assert.equal(blocked.status, 429);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
