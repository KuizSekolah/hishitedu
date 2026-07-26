/**
 * BacaTulis Ceria — Service Worker
 * Strategi: cache-first untuk fail 'app shell', supaya permainan boleh
 * dibuka & dimainkan tanpa internet selepas kunjungan pertama.
 * Nota: sebutan suara (Web Speech API) bergantung pada enjin TTS peranti —
 * sesetengah peranti/pelayar perlukan internet untuk suara tertentu, ini di
 * luar kawalan cache aplikasi ini.
 */

const CACHE_VERSION = "bacatulis-ceria-v4";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/words.js",
  "./js/sync.js",
  "./js/audio.js",
  "./js/vendor/jspdf.umd.min.js",
  "./js/certificate.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(cache => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  // Fail dalaman app shell: cache-first, fallback ke rangkaian
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req)
          .then(res => {
            const resClone = res.clone();
            caches.open(CACHE_VERSION).then(cache => cache.put(req, resClone)).catch(() => {});
            return res;
          })
          .catch(() => caches.match("./index.html"));
      })
    );
    return;
  }

  // Sumber luar (cth. font Google, jika online): cuba rangkaian dahulu,
  // jatuh balik ke cache jika ada, senyap jika tiada (font fallback CSS ambil alih)
  event.respondWith(
    fetch(req)
      .then(res => {
        const resClone = res.clone();
        caches.open(CACHE_VERSION).then(cache => cache.put(req, resClone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req))
  );
});
