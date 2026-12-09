// Studio sur téléphone (3.97.0) : garde une copie du code de l'appli pour l'ouvrir sans réseau.
// Toujours le réseau d'abord (une nouvelle version arrive tout de suite), la copie seulement hors
// ligne. Les données (api.github.com) ne passent JAMAIS par ici : elles ne sont pas copiées.
const CACHE = 'wsl-telephone-1';

self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => { event.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const scope = new URL('./', self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  event.respondWith((async () => {
    try {
      const answer = await fetch(request, { cache: 'no-cache' });
      if (answer.ok) {
        const copy = answer.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
      }
      return answer;
    } catch {
      const kept = await caches.match(request, { ignoreSearch: true });
      return kept || new Response('Hors ligne', { status: 503 });
    }
  })());
});
