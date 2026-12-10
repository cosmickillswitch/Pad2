// Bump VERSION whenever you change any file so phones pick up the new copy.
const VERSION = 'biostudio-46';
// Fonts (KaTeX's Computer Modern, IBM Plex) live in a cache that survives version bumps.
const RUNTIME = 'biostudio-runtime';
const CORE = ['./', './mascots.js', './physics.js', './stickers-pack.js', './cellstudio.html', './cellstudio.js', './cs-mol.js', './dnastudio.html', './dnastudio.js', './dnas-engine.js', './psi-tl.js', './psi-export.js', './index.html', './studio.html', './fonts.css', './lm-regular.woff', './lm-italic.woff', './lm-bold.woff', './lm-bolditalic.woff', './lm-math.woff', './app.css', './core.js', './elements.js', './bio3d.js', './sci2d.js', './export.js', './editor.js', './maps.js', './videnc.js', './finalstage.html', './manifest.webmanifest', './clayform.html', './tabula.html', './8bit.html', './logos.html', './calsheet.html', './notes.html', './notes.js', './home.html', './home.js', './backup.js', './home-backup.js', './home-search.js', './split.html', './hub.js', './shelf.html', './shelf.js', './shelf-ann.js', './shelf-epub.js', './shelf-papers.js', './shelf-cards.js', './shelf-comfort.js', './shelf-storage.js', './dna.js', './cella.html', './cella.js', './cella-gl.js', './cella-parts.js', './cella-mol.js', './cella-diagram.js', './cella-anim.js', './icon.svg', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  // each file on its own, straight from the network: one missing file no longer stops the whole update
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(CORE.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok ? c.put(u, r) : null).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== RUNTIME && !k.startsWith('psiphi-maps')).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const runtime = url.host === 'cdn.jsdelivr.net' || url.host === 'cdnjs.cloudflare.com' || url.host === 'storage.googleapis.com' || url.host.endsWith('fonts.googleapis.com') || url.host.endsWith('fonts.gstatic.com');
  if (url.origin !== location.origin && !runtime) return;
  // Psi Phi's own files: the network first (so updates arrive at once), the saved copy when offline
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || (e.request.mode === 'navigate' ? caches.match('./home.html') : Response.error()))));
    return;
  }
  e.respondWith(
    caches.match(e.request, {ignoreSearch: url.origin === location.origin}).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        caches.open(url.origin === location.origin ? VERSION : RUNTIME).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => e.request.mode === 'navigate' ? caches.match('./home.html') : Response.error()))
  );
});
