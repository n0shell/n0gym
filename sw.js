/* n0gym - sw.js
 * Service worker: guarda los archivos de la aplicación para abrirla sin conexión.
 * No toca IndexedDB ni localStorage: los datos del usuario no dependen de esta caché.
 * Todas las rutas son relativas a la ubicación de este archivo (sirve en /n0gym/ o en la raíz).
 *
 * Estrategia: RED PRIMERO. Con conexión siempre se sirve lo último publicado (y se guarda en
 * la caché); sin conexión, o si la red tarda más de NETWORK_TIMEOUT_MS, se sirve la copia guardada.
 * Así nadie se queda atascado en una versión vieja aunque se olvide cambiar nada al publicar.
 *
 * El nombre de la caché sale de Forge.config.version (config.js). Como config.js se importa
 * aquí, el navegador detecta el cambio de versión, instala este service worker de nuevo y
 * la app avisa con «Nueva versión, recargar».
 */
'use strict';

/* "?sw" evita recibir de la caché HTTP el config.js de una versión antigua (que no sabía
 * cargarse aquí). Si aun así falla, se usa un nombre provisional: como la estrategia es
 * red primero, la app sigue recibiendo los archivos nuevos igualmente. */
var APP_VERSION = 'pending';
try {
  importScripts('config.js?sw');
  APP_VERSION = self.Forge.config.version;
} catch (err) { /* se reintenta en la próxima actualización */ }

var CACHE_PREFIX = 'n0gym-';
var CACHE = CACHE_PREFIX + 'v' + APP_VERSION;
var OFFLINE_PAGE = 'offline.html';
var NETWORK_TIMEOUT_MS = 4000;

var ASSETS = [
  './',
  'index.html',
  'offline.html',
  'manifest.webmanifest',
  'styles.css',
  'boot.js',
  'config.js',
  'native.js',
  'i18n.js',
  'db.js',
  'logic.js',
  'images.js',
  'backup.js',
  'share.js',
  'timer.js',
  'plates.js',
  'ui.js',
  'views.js',
  'app.js',
  'lang/es.js',
  'lang/zh.js',
  'lang/hi.js',
  'lang/fr.js',
  'lang/de.js',
  'lang/pt.js',
  'lang/ru.js',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* cache: 'reload' evita guardar copias viejas de la caché HTTP del navegador */
      return cache.addAll(ASSETS.map(function (url) { return new Request(url, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE) return caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;
  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // solo recursos propios

  if (request.mode === 'navigate') {
    event.respondWith(navigate(request, url));
    return;
  }
  event.respondWith(networkFirst(request, request, { cache: 'no-cache' }));
});

/* Pide a la red; si falla o tarda, usa la caché. `key` es la entrada de caché que se actualiza. */
function networkFirst(request, key, init) {
  return new Promise(function (resolve, reject) {
    var settled = false;
    function fromCache() {
      return caches.match(key, { ignoreSearch: true });
    }
    var timer = setTimeout(function () {
      fromCache().then(function (cached) {
        if (cached && !settled) { settled = true; resolve(cached); }
      });
    }, NETWORK_TIMEOUT_MS);

    fetch(request, init).then(function (response) {
      clearTimeout(timer);
      if (response && response.ok && response.type === 'basic') {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { return cache.put(key, copy); }).catch(function () { /* sin espacio */ });
      }
      if (!settled) { settled = true; resolve(response); }
    }).catch(function (err) {
      clearTimeout(timer);
      fromCache().then(function (cached) {
        if (settled) return;
        settled = true;
        if (cached) resolve(cached);
        else reject(err);
      });
    });
  });
}

function scopePath() {
  return new URL('./', self.location).pathname; // p. ej. /n0gym/
}

function navigate(request, url) {
  var root = scopePath();
  var isApp = url.pathname === root || url.pathname === root + 'index.html';
  if (isApp) {
    return networkFirst(request, 'index.html').catch(offline);
  }
  return fetch(request).catch(offline);
}

function offline() {
  return caches.match(OFFLINE_PAGE);
}
