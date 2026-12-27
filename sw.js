// Réseau d'abord, cache en secours hors ligne. Ne supprime que ses propres caches (le Vestiaire partage la même adresse).
const C = 'sillage-v11';
const SOCLE = ['./', 'index.html', 'style.css', 'notes.js', 'dupes.js', 'savoir.js', 'nez.js', 'catalogue.js', 'base.js', 'flacons.js', 'images.js', 'app.js', 'porter.js', 'achat.js', 'apprendre.js', 'telephone.js', 'outils/qr.js', 'manifest.json', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SOCLE.map(u => new Request(u, {cache: 'reload'}))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('sillage-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  /* GitHub Pages laisse garder les fichiers 10 minutes : on redemande toujours s'ils ont changé */
  const reseau = (u.origin === location.origin ? fetch(e.request, {cache: 'no-cache'}) : fetch(e.request)).then(r => { if (r.ok) { const c = r.clone(); caches.open(C).then(x => x.put(e.request, c)); } return r; });
  /* mauvais signal : au bout d'une seconde et demie on sert la copie de l'appareil, si elle existe */
  const patience = new Promise(r => setTimeout(r, 1500)).then(() => caches.match(e.request)).then(c => c || reseau);
  e.respondWith(Promise.race([reseau.catch(() => caches.match(e.request).then(c => c || Response.error())), patience]));
});
