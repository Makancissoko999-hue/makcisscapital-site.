// MAKCISS CAPITAL : notifications sur le téléphone, installation et page hors connexion.
const CACHE = 'makciss-v2';
const DE_BASE = ['/offline.html', '/assets/icone-192.png', '/assets/logo.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(DE_BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));

// Vitesse : les fichiers à nom unique (assets/min, polices, bibliothèques) ne changent jamais → pris dans la mémoire du téléphone, sans réseau.
// Les pages : réseau d'abord (toujours la dernière version), la copie gardée ne sert que sans connexion.
// Les autres fichiers du site : copie immédiate puis mise à jour en arrière-plan.
// Jamais les données de la base, jamais les comptes : seuls les fichiers du site sont gardés.
const IMMUABLE = /^\/assets\/(min|polices|vendor)\//;
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  const garder = rep => { if (rep.ok && rep.type === 'basic') { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(r, copie)); } return rep; };
  if (IMMUABLE.test(u.pathname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(garder)));
    return;
  }
  if (r.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname === '/') {
    e.respondWith(fetch(r).then(garder).catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match('/offline.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => {
    const reseau = fetch(r).then(garder).catch(() => m || Response.error());
    return m || reseau;
  }));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {titre: 'MAKCISS CAPITAL', corps: e.data ? e.data.text() : ''}; }
  if (d.nombre && self.navigator && self.navigator.setAppBadge) self.navigator.setAppBadge(d.nombre).catch(() => {});
  e.waitUntil(self.registration.showNotification(d.titre || 'MAKCISS CAPITAL', {
    body: d.corps || '', icon: '/assets/icone-192.png', badge: '/assets/icone-192.png',
    tag: d.id || undefined, data: {lien: d.lien || ''}, vibrate: [120, 60, 120]
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const lien = (e.notification.data && e.notification.data.lien) || '';
  // L'application choisit l'endroit exact d'après le titre
  const url = '/app.html' + (lien.startsWith('#') ? '#notif/' + encodeURIComponent(e.notification.title) + '/' + encodeURIComponent(lien) : lien);
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(liste => {
    for (const c of liste) if (c.url.includes('/app.html')) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
