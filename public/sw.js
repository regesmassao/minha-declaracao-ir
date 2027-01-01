// Minha Declaração de IR — service worker para build Vite / GitHub Pages
var CACHE = "mdi-pwa-v32-13-aviso-atualizacao";
var CORE_FILES = ["./", "./index.html", "./gate.js", "./aviso-atualizacao.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-512-maskable.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(
        CORE_FILES.map(function (url) {
          return c.add(url).catch(function () {
            /* arquivo opcional indisponível na instalação: segue sem travar o SW */
          });
        })
      );
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  if (/\/versao\.json$/.test(new URL(e.request.url).pathname)) return; // aviso de atualização: sempre rede, nunca cache
  var url = e.request.url;
  var ehPagina = e.request.mode === "navigate" || url.indexOf("index.html") >= 0 || url.replace(/\?.*$/, "").slice(-1) === "/";
  if (ehPagina) {
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put("./index.html", copy); });
        }
        return res;
      }).catch(function () {
        return caches.match("./index.html", { ignoreSearch: true });
      })
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      });
    })
  );
});
