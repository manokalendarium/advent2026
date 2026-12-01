// Service worker for the GitHub Pages copy: turns the (empty) pushes from the advent-push Worker into
// notifications. It looks up who is calling right now in napok.json, so no payload is needed.
const VERSION = 'v3';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

function minutesOf(s) { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); }

// Returns { title, body } for this push: today's ringing call (with its own text, or the default call text),
// or the general text. Texts come from the editor: napok.json → beallitasok.notif and incoming[].notifTitle/Body.
async function message() {
  const now = new Date();
  const t = now.getHours() * 60 + now.getMinutes();
  const [days, assets] = await Promise.all([
    fetch('napok.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()),
    fetch('eszkozok.json').then(r => r.json()).catch(() => ({ chars: [] })),
  ]);
  const n = (days.beallitasok && days.beallitasok.notif) || {};
  const fill = (s, who) => String(s).split('{hivo}').join(who || '').split('{name}').join('Dóri');
  const generic = { title: fill(n.genTitle || '🔔 Adventi naptár'), body: fill(n.genBody || 'Valami történt, nézz be!') };
  if (now.getFullYear() !== 2026 || now.getMonth() !== 11) return generic;
  const doc = days['nap' + String(now.getDate()).padStart(2, '0')] || {};
  const it = (doc.incoming || []).find(x => x && x.at && t >= minutesOf(x.at) - 1 && t < minutesOf(x.at) + Math.max(2, +x.window || 5));
  if (!it) return generic;
  const c = (assets.chars || []).find(x => x.id === it.c);
  const who = ((c && c.name) || it.c).split('{name}').join('Dóri');
  return { title: fill(it.notifTitle || n.callTitle || '📞 {hivo} hív…', who), body: fill(it.notifBody || n.callBody || 'Koppints, és vedd fel!', who) };
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    // iOS already shows "from Advent" under the title, so the title carries the message itself.
    let m = { title: '🔔 Adventi naptár', body: 'Valami történt, nézz be!' };
    try { m = await message(); } catch (err) {}
    await self.registration.showNotification(m.title, { body: m.body, icon: 'icon-180.png', badge: 'icon-180.png', tag: 'advent-call', renotify: true });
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
