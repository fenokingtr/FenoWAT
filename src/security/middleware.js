function extractClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

function requireAuth(authService) {
  return (req, res, next) => {
    const token = extractToken(req);
    const session = authService.verifySignedToken(token);
    if (!session) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    req.session = session;
    req.clientIp = extractClientIp(req);
    return next();
  };
}

function requireFullControl(store) {
  return (req, res, next) => {
    if (store.isReadOnly()) {
      store.addAuditEntry({
        action: 'security.readonly_blocked',
        category: 'security',
        detail: `Blocked write request ${req.method} ${req.originalUrl}`,
        status: 'blocked',
        ip: req.clientIp || extractClientIp(req),
        sessionId: req.session?.id || null,
      });
      return res.status(403).json({
        error: 'Action blocked: Server is currently in Read-Only (Monitor) mode.',
        code: 'READ_ONLY_MODE',
      });
    }
    return next();
  };
}

module.exports = { extractClientIp, extractToken, requireAuth, requireFullControl };
