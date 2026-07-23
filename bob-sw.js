/* BOB — Builder On Board · service worker
   Purpose: cache the single-file app shell so BOB installs as a PWA and loads
   fully offline once it's been opened once. BOB's engine + knowledge base are
   all inline in index.html, so caching the shell IS caching the whole app.

   Registered by index.html as './bob-sw.js' (see wireSW()). Only activates on
   https / localhost, which is exactly the Netlify case.

   Bump CACHE below whenever you deploy a new index.html so returning visitors
   pull the fresh copy instead of the stale cached one. */

var CACHE = 'bob-shell-v3';
var SHELL = ['./', './index.html'];

/* Install: pre-cache the shell, then take over immediately. */
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

/* Activate: drop any old cache versions so a redeploy doesn't get stuck. */
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) { return caches.delete(k); }
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* Fetch strategy:
   - Navigations (opening the app): network-first so a fresh deploy shows up,
     falling back to the cached shell when offline.
   - Everything else: cache-first, then network, caching successful GETs. */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) { return hit; }
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
