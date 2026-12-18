// MAKCISS CAPITAL : affiche les notifications sur le téléphone, même quand l'application est fermée.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {titre: 'MAKCISS CAPITAL', corps: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.titre || 'MAKCISS CAPITAL', {
    body: d.corps || '', icon: '/assets/icone-180.png', badge: '/assets/icone-180.png',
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
