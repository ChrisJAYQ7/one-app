/*
 * ONE — fonctionnement hors ligne de la version navigateur.
 * Les fichiers de l'application sont gardés en cache ; les données restent dans IndexedDB.
 * Page d'accueil : réseau d'abord (pour recevoir les mises à jour), cache si pas de réseau.
 */
const CACHE = 'one-app-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./', './index.html', './manifest.webmanifest']))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Fichiers versionnés (assets/…-hash.js) : cache d'abord (leur nom change à chaque version).
  // Tout le reste (modes d'emploi PDF, images, manifeste) : réseau d'abord, cache si hors ligne,
  // pour que les mises à jour arrivent toujours.
  const hashed = new URL(request.url).pathname.includes('/assets/');
  const save = (response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  };
  event.respondWith(
    hashed
      ? caches.match(request).then((cached) => cached || fetch(request).then(save))
      : fetch(request).then(save).catch(() => caches.match(request))
  );
});