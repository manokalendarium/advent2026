// Service worker for the GitHub Pages copy: turns the (empty) pushes from the advent-push Worker into
// notifications. It looks up who is calling right now in napok.json, so no payload is needed.
const VERSION = 'v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

function minutesOf(s) { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); }

async function whoIsCalling() {
  const now = new Date();
  if (now.getFullYear() !== 2026 || now.getMonth() !== 11) return null;
  const t = now.getHours() * 60 + now.getMinutes();
  const [days, assets] = await Promise.all([
    fetch('napok.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()),
    fetch('eszkozok.json').then(r => r.json()).catch(() => ({ chars: [] })),
  ]);
  const doc = days['nap' + String(now.getDate()).padStart(2, '0')] || {};
  const it = (doc.incoming || []).find(x => x && x.at && t >= minutesOf(x.at) - 1 && t < minutesOf(x.at) + Math.max(2, +x.window || 5));
  if (!it) return null;
  const c = (assets.chars || []).find(x => x.id === it.c);
  return ((c && c.name) || it.c).split('{name}').join('Dóri');
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    // iOS already shows "from Advent" under the title, so the title carries the message itself.
    let title = '🔔 Adventi naptár', body = 'Valami történt, nézz be!';
    try { const who = await whoIsCalling(); if (who) { title = '📞 ' + who + ' hív…'; body = 'Koppints, és vedd fel!'; } } catch (err) {}
    await self.registration.showNotification(title, { body, icon: 'icon-180.png', badge: 'icon-180.png', tag: 'advent-call', renotify: true });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { if ('focus' in c) { c.postMessage({ type: 'advent-incoming' }); return c.focus(); } }
    return self.clients.openWindow('./');
  })());
});
