// Injection ESUR - service worker v1.5
// Cache d'abord : l'app s'ouvre toujours depuis le téléphone, même sans réseau
// ou sur un Wi-Fi d'hôpital qui bloque/redirige github.io. Mise à jour en arrière-plan.
const V = 'injection-1.5';
const FILES = ['./', 'index.html', 'injection-manifest.webmanifest',
  'injection-icon-192.png', 'injection-icon-512.png', 'injection-icon-180.png'];

// N'enregistre que des réponses valides (pas de page de portail Wi-Fi, pas de redirection, pas d'erreur)
const good = r => r && r.ok && r.type === 'basic' && !r.redirected;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(FILES.map(f =>
    fetch(f, { cache: 'reload' }).then(r => { if (!good(r)) throw new Error(f); return c.put(f, r); })
  ))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});

async function fromCache(req) {
  const c = await caches.open(V);
  if (req.mode === 'navigate') return (await c.match('index.html')) || (await c.match('./'));
  return c.match(req, { ignoreSearch: true });
}

function refresh(req) {
  const key = req.mode === 'navigate' ? 'index.html' : req;
  return fetch(req.mode === 'navigate' ? 'index.html' : req, { cache: 'no-cache' })
    .then(r => { if (good(r)) caches.open(V).then(c => c.put(key, r.clone())); return r; });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cached = await fromCache(req);
    const net = refresh(req).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    const r = await net;
    if (good(r)) return r;
    return new Response('<meta charset="utf-8"><p style="font:16px sans-serif;padding:2em">Application non encore enregistrée sur ce téléphone. Ouvrez-la une fois avec Internet (données mobiles).</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  })());
});
