// Cadence offline cache. Only this app's own files are cached; requests to api.github.com
// (your private data and files) are never touched by this worker.
const V = '2027.01.02-1';
const C = 'cadence-' + V;
const Q = '?v=' + V;
const SHELL = ['./', 'index.html', 'css/app.css' + Q, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  ...['core', 'sync', 'model', 'views', 'modals', 'geo', 'actions', 'subjects', 'insights', 'pace', 'presence', 'pomodoro', 'rewards','notify', 'app'].map(n => 'js/' + n + '.js' + Q)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cadence-') && k !== C && k !== 'cadence-files').map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  // Always ask the server first (cheap 304 when unchanged), so an update is never hidden behind a stale copy.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; })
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
