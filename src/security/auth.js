const crypto = require('crypto');

function hashString(str) {
  return crypto.createHash('sha256').update(String(str)).digest();
}

function createAuthService(config, store) {
  const sessions = new Map(); // sessionId -> { id, ip, userAgent, createdAt, lastSeen, expiresAt, method }
  const qrTokens = new Map(); // token -> { expiresAt, createdBy }
  const loginAttempts = new Map(); // ip -> { count, resetAt }

  const MAX_LOGIN_ATTEMPTS = 12;
  const RATE_WINDOW_MS = 15 * 60 * 1000;

  function signToken(payloadObj) {
    const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
    const sig = crypto
      .createHmac('sha256', config.sessionSecret)
      .update(payloadB64)
      .digest('base64url');
    return `${payloadB64}.${sig}`;
  }

  function verifySignedToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) return null;
    const [payloadB64, sig] = token.split('.');
    if (!payloadB64 || !sig) return null;

    const expectedSig = crypto
      .createHmac('sha256', config.sessionSecret)
      .update(payloadB64)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    try {
      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
      if (!payload.sid || !payload.exp || Date.now() > payload.exp) {
        return null;
      }
      const session = sessions.get(payload.sid);
      if (!session || Date.now() > session.expiresAt) {
        sessions.delete(payload.sid);
        return null;
      }
      session.lastSeen = new Date().toISOString();
      return session;
    } catch {
      return null;
    }
  }

  function checkRateLimit(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (!record || now > record.resetAt) {
      return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS };
    }
    if (record.count >= MAX_LOGIN_ATTEMPTS) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((record.resetAt - now) / 1000),
      };
    }
    return { allowed: true, remaining: MAX_LOGIN_ATTEMPTS - record.count };
  }

  function recordFailedAttempt(ip) {
    const now = Date.now();
    const record = loginAttempts.get(ip);
    if (!record || now > record.resetAt) {
      loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    } else {
      record.count += 1;
    }
  }

  function clearAttempts(ip) {
    loginAttempts.delete(ip);
  }

  function issueSession({ ip = 'local', userAgent = 'Unknown', method = 'pin' }) {
    const id = crypto.randomUUID();
    const now = Date.now();
    const expiresAt = now + config.sessionTtlMs;
    const session = {
      id,
      ip,
      userAgent: String(userAgent).slice(0, 160),
      method,
      createdAt: new Date(now).toISOString(),
      lastSeen: new Date(now).toISOString(),
      expiresAt,
    };
    sessions.set(id, session);
    const token = signToken({ sid: id, exp: expiresAt });
    return { token, session };
  }

  function verifyPassword(candidate) {
    if (typeof candidate !== 'string' || !candidate) return false;
    const normalizedInput = candidate.trim();
    const a = hashString(normalizedInput);
    const b = hashString(config.password);
    return crypto.timingSafeEqual(a, b);
  }

  function loginWithPassword(candidate, { ip = 'local', userAgent = 'Unknown' } = {}) {
    const limit = checkRateLimit(ip);
    if (!limit.allowed) {
      store.addAuditEntry({
        action: 'auth.rate_limited',
        category: 'security',
        detail: `Too many failed login attempts from ${ip}`,
        status: 'blocked',
        ip,
      });
      return { ok: false, status: 429, error: `Too many failed attempts. Retry in ${limit.retryAfterSec}s.` };
    }

    if (!verifyPassword(candidate)) {
      recordFailedAttempt(ip);
      store.addAuditEntry({
        action: 'auth.login_failed',
        category: 'security',
        detail: `Invalid PIN/password from ${ip}`,
        status: 'error',
        ip,
      });
      return { ok: false, status: 401, error: 'Invalid PIN or password.' };
    }

    clearAttempts(ip);
    const { token, session } = issueSession({ ip, userAgent, method: 'pin' });
    store.addAuditEntry({
      action: 'auth.login_success',
      category: 'security',
      detail: `Authenticated via PIN (${session.id.slice(0, 8)})`,
      status: 'success',
      ip,
      sessionId: session.id,
    });
    return { ok: true, token, session };
  }

  function createQrToken(createdBy = 'system', ttlMs = config.qrTokenTtlMs) {
    // Cleanup expired QR tokens
    const now = Date.now();
    for (const [k, v] of qrTokens.entries()) {
      if (now > v.expiresAt) qrTokens.delete(k);
    }

    const token = crypto.randomBytes(24).toString('base64url');
    const expiresAt = now + ttlMs;
    qrTokens.set(token, { expiresAt, createdBy });
    return { token, expiresAt: new Date(expiresAt).toISOString(), ttlSec: Math.round(ttlMs / 1000) };
  }

  function exchangeQrToken(qrToken, { ip = 'local', userAgent = 'Unknown' } = {}) {
    const entry = qrTokens.get(qrToken);
    if (!entry) {
      store.addAuditEntry({
        action: 'auth.qr_invalid',
        category: 'security',
        detail: `Invalid or already used QR token from ${ip}`,
        status: 'error',
        ip,
      });
      return { ok: false, status: 401, error: 'QR login token is invalid or has already been used.' };
    }

    // Consume immediately (single-use!)
    qrTokens.delete(qrToken);

    if (Date.now() > entry.expiresAt) {
      store.addAuditEntry({
        action: 'auth.qr_expired',
        category: 'security',
        detail: `Expired QR token from ${ip}`,
        status: 'error',
        ip,
      });
      return { ok: false, status: 401, error: 'QR login token has expired.' };
    }

    const { token, session } = issueSession({ ip, userAgent, method: 'qr' });
    store.addAuditEntry({
      action: 'auth.qr_login_success',
      category: 'security',
      detail: `Authenticated via one-time QR token (${session.id.slice(0, 8)})`,
      status: 'success',
      ip,
      sessionId: session.id,
    });
    return { ok: true, token, session };
  }

  function revokeSession(sessionId, actorIp = 'local') {
    const existed = sessions.delete(sessionId);
    if (existed) {
      store.addAuditEntry({
        action: 'auth.session_revoked',
        category: 'security',
        detail: `Session ${sessionId.slice(0, 8)} revoked`,
        status: 'success',
        ip: actorIp,
      });
    }
    return existed;
  }

  function listSessions() {
    const now = Date.now();
    const list = [];
    for (const [id, s] of sessions.entries()) {
      if (now > s.expiresAt) {
        sessions.delete(id);
      } else {
        list.push({
          id: s.id,
          ip: s.ip,
          userAgent: s.userAgent,
          method: s.method,
          createdAt: s.createdAt,
          lastSeen: s.lastSeen,
          expiresAt: new Date(s.expiresAt).toISOString(),
        });
      }
    }
    return list;
  }

  return {
    loginWithPassword,
    verifySignedToken,
    createQrToken,
    exchangeQrToken,
    revokeSession,
    listSessions,
  };
}

module.exports = { createAuthService };
