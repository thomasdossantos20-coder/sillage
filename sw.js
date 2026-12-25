// Réseau d'abord, cache en secours hors ligne. Ne supprime que ses propres caches (le Vestiaire partage la même adresse).
const C = 'sillage-v6';
const SOCLE = ['./', 'index.html', 'style.css', 'notes.js', 'dupes.js', 'nez.js', 'flacons.js', 'images.js', 'app.js', 'manifest.json', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SOCLE.map(u => new Request(u, {cache: 'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('sillage-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  /* GitHub Pages laisse garder les fichiers 10 minutes : on redemande toujours s'ils ont changé */
  e.respondWith((u.origin === location.origin ? fetch(e.request, {cache: 'no-cache'}) : fetch(e.request)).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request)));
});
