/* Gallery Ledger service worker: serves photos from on-device storage, and keeps the app available offline. */
/* Change CACHE_VERSION whenever the shell files change, so phones drop the old copies. */
var CACHE_VERSION = 13;
var APP_CACHE = 'gl-app-v' + CACHE_VERSION;
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'apple-touch-icon.png'];
var NETWORK_WAIT_MS = 2500; /* on a weak signal, wait this long for the network before using the saved copy */

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(APP_CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (n) { return n.indexOf('gl-app-') === 0 && n !== APP_CACHE; }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* One photo-storage connection, opened the first time it is needed and reused for every picture. */
var photoDb = null;
function resetPhotoDb() {
  var d = photoDb; photoDb = null;
  if (d) { try { d.close(); } catch (err) { /* already closed */ } }
}
function openPhotoDb() {
  if (photoDb) return photoDb;
  var p = new Promise(function (res, rej) {
    var r = indexedDB.open('gallery-ledger-photos', 1);
    r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('photos')) r.result.createObjectStore('photos'); };
    r.onerror = function () { rej(r.error); };
    r.onblocked = function () { /* another tab holds an old version; wait for it */ };
    r.onsuccess = function () {
      var db = r.result;
      db.onversionchange = function () { if (photoDb === p) photoDb = null; db.close(); };
      db.onclose = function () { if (photoDb === p) photoDb = null; };
      db.onerror = function () { if (photoDb === p) resetPhotoDb(); };
      res(db);
    };
  });
  photoDb = p;
  p.catch(function () { if (photoDb === p) photoDb = null; });
  return p;
}
function readPhoto(id, retried) {
  return openPhotoDb().then(function (db) {
    return new Promise(function (res) {
      var g;
      try { g = db.transaction('photos').objectStore('photos').get(id); }
      catch (err) { /* the connection went stale: drop it and try once more with a fresh one */
        resetPhotoDb();
        res(retried ? null : readPhoto(id, true));
        return;
      }
      g.onsuccess = function () { res(g.result || null); };
      g.onerror = function () { resetPhotoDb(); res(null); };
    });
  }).catch(function () { return null; });
}

function fromCache(req) {
  return caches.match(req).then(function (m) { return m || caches.match('./'); });
}

/* The app itself: newest copy when the signal is good, the saved copy when it is slow or missing. */
function appResponse(e, req) {
  var net = fetch(req, { cache: 'no-cache' }).then(function (r) {
    if (r && r.ok) {
      var copy = r.clone();
      caches.open(APP_CACHE).then(function (c) { c.put(req, copy); });
    }
    return r;
  });
  net.catch(function () { /* handled below */ });
  var timeout = new Promise(function (res) { setTimeout(function () { res(null); }, NETWORK_WAIT_MS); });
  var raced = Promise.race([net.then(function (r) { return r; }, function () { return null; }), timeout]);
  return raced.then(function (r) {
    if (r) return r;
    return fromCache(req).then(function (m) {
      if (m) { e.waitUntil(net.catch(function () { /* the saved copy is already showing */ })); return m; }
      return net; /* nothing saved yet: keep waiting for the network */
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  /* The ten example photos are fetched once, when the examples are first added, and then live in the phone's photo storage.
     Leave them to the browser: they are not part of the app shell, so they are never saved in (or downloaded for) the app cache. */
  if (url.pathname.indexOf('/data/examples/') >= 0) return;
  var i = url.pathname.indexOf('/_blob/');
  if (i >= 0) {
    var id = decodeURIComponent(url.pathname.slice(i + 7));
    var wantThumb = url.searchParams.has('t');
    e.respondWith((wantThumb ? readPhoto(id + '.t') : Promise.resolve(null)).then(function (th) { return th || readPhoto(id); }).then(function (b) {
      return b ? new Response(b, { headers: { 'Content-Type': b.type || 'image/jpeg', 'Cache-Control': 'no-store' } })
               : new Response('', { status: 404 });
    }));
    return;
  }
  e.respondWith(appResponse(e, req));
});
