// MAKCISS CAPITAL : notifications sur le téléphone, installation et page hors connexion.
const CACHE = 'makciss-v1';
const DE_BASE = ['/offline.html', '/assets/icone-192.png', '/assets/logo.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(DE_BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

// Réseau d'abord (toujours la dernière version) ; la copie gardée ne sert que sans connexion.
// Seuls les fichiers du site sont gardés : jamais les données de la base, jamais les comptes.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(rep => {
    if (rep.ok && rep.type === 'basic') { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(r, copie)); }
    return rep;
  }).catch(() => caches.match(r, {ignoreSearch: r.mode === 'navigate'}).then(m => m || (r.mode === 'navigate' ? caches.match('/offline.html') : Response.error()))));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {titre: 'MAKCISS CAPITAL', corps: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.titre || 'MAKCISS CAPITAL', {
    body: d.corps || '', icon: '/assets/icone-192.png', badge: '/assets/icone-192.png',
    tag: d.id || undefined, data: {lien: d.lien || ''}, vibrate: [120, 60, 120]
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = '/app.html' + (e.notification.data && e.notification.data.lien ? e.notification.data.lien : '');
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(liste => {
    for (const c of liste) if (c.url.includes('/app.html')) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
