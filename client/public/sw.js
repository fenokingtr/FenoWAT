const CACHE_NAME = 'fenowat-v2-shell';
const SHELL_ASSETS = ['/', '/manifest.json', '/icon.svg', '/icon-maskable.svg'];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FenoWAT — Offline</title>
  <style>
    body { margin:0; min-height:100vh; display:grid; place-items:center; background:#09090b; color:#f4f4f6; font-family:system-ui,-apple-system,sans-serif; padding:24px; }
    .card { max-width:380px; background:#111114; border:1px solid rgba(255,255,255,.1); border-radius:14px; padding:28px; text-align:center; }
    h1 { margin:0 0 8px; font-size:18px; }
    p { margin:0 0 18px; font-size:13px; color:#a1a1aa; line-height:1.5; }
    button { background:#e11d48; color:#fff; border:0; border-radius:8px; padding:10px 18px; font-weight:600; cursor:pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>FenoWAT Sunucusuna Erişilemiyor</h1>
    <p>Hedef bilgisayarla bağlantı kesildi veya aynı ağda değilsiniz. Bağlantınızı kontrol edip yeniden deneyin.</p>
    <button onclick="location.reload()">Yeniden Dene / Retry</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache API calls or Socket.io traffic
  if (request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return new Response(OFFLINE_HTML, {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
        return new Response('', { status: 503 });
      })
  );
});
