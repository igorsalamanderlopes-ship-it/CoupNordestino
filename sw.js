/* Só para as notificações de "sua vez": sem cache e sem interferir na página */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  ev.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.split('#')[0] === String(ev.notification.data || '').split('#')[0]) || cs[0];
    return c ? c.focus() : self.clients.openWindow(ev.notification.data || './');
  }));
});
