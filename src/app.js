const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const express = require('express');
const helmet = require('helmet');
const { Server } = require('socket.io');

const { createConfig } = require('./config');
const { createJsonStore } = require('./store/jsonStore');
const { createAuthService } = require('./security/auth');
const { createSchedulerService } = require('./services/schedulerService');
const { createApiRouter } = require('./routes/api');
const { attachSocketHandlers } = require('./sockets');

function createFenoWatApp(configOverrides = {}) {
  const config = createConfig(configOverrides);
  const store = createJsonStore(config.dataDir, config.defaultReadOnly);
  const authService = createAuthService(config, store);

  const app = express();

  // Security headers (relaxed CSP for inline data URLs / local WebSocket / Google Fonts)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Create HTTP or HTTPS server
  let server;
  let protocol = 'http';
  if (config.httpsCert && config.httpsKey && fs.existsSync(config.httpsCert) && fs.existsSync(config.httpsKey)) {
    server = https.createServer(
      {
        cert: fs.readFileSync(config.httpsCert),
        key: fs.readFileSync(config.httpsKey),
      },
      app
    );
    protocol = 'https';
  } else {
    server = http.createServer(app);
  }

  const io = new Server(server, {
    cors: { origin: true, credentials: true },
    maxHttpBufferSize: 10 * 1024 * 1024,
  });

  const schedulerService = createSchedulerService(store, (tasks) => {
    io.emit('scheduler:updated', { tasks });
  });
  schedulerService.init();

  attachSocketHandlers({ io, config, store, authService });

  // REST API routes
  const apiRouter = createApiRouter({ config, store, authService, schedulerService, io });
  app.use('/api', apiRouter);

  // Serve built React SPA from dist/ (with graceful fallback)
  const staticDir = fs.existsSync(path.join(config.distDir, 'index.html'))
    ? config.distDir
    : config.legacyPublicDir;

  app.use(express.static(staticDir));

  // SPA client-side routing fallback for non-API requests
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
      return res.status(404).json({ error: 'Endpoint not found.' });
    }
    const indexPath = path.join(staticDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    return next();
  });

  // Global error handler
  app.use((err, req, res, _next) => {
    console.error('[FenoWAT Error]', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error.' });
  });

  function close() {
    schedulerService.shutdown();
    return new Promise((resolve) => {
      io.close(() => {
        if (server.listening) {
          server.close(() => resolve());
        } else {
          resolve();
        }
      });
    });
  }

  return { app, server, io, config, store, authService, schedulerService, protocol, close };
}

module.exports = { createFenoWatApp };
