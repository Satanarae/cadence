// Offline cache for the app shell. Only same-origin files are cached;
// requests to api.github.com (your private data) are never touched or stored here.
const C = 'cadence-v7';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  ...['core', 'sync', 'model', 'views', 'modals', 'geo', 'actions', 'subjects', 'notify', 'app'].map(n => 'js/' + n + '.js')];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // Network first so updates show immediately; cache when offline.
  e.respondWith(
    fetch(e.request)
      .then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});

// Notification clicks: focus the app; "Start timer" starts the task's timer.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const task = e.notification.data && e.notification.data.task;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { if (e.action === 'start' && task) c.postMessage({ type: 'start', task }); return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
