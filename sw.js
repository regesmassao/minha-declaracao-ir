// Minha Declaração de IR — service worker (página: rede primeiro; demais arquivos: cache primeiro)
var CACHE = "mdi-pwa-v32-13-aviso-atualizacao";
var FILES = ["./", "./index.html", "./gate.js", "./aviso-atualizacao.js", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-512-maskable.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  // So mexe no que e do proprio app. Dados de fora (brapi, nuvem do
  // Drive) vao sempre direto pra rede: cachear GET de API congela a
  // primeira resposta (o autocomplete da B3 repetia a primeira busca
  // e a leitura da nuvem podia voltar velha). Bug corrigido na v23.
  if (new URL(e.request.url).origin !== self.location.origin) return;
  if (/\/versao\.json$/.test(new URL(e.request.url).pathname)) return; // aviso de atualização: sempre rede, nunca cache
  var ehPagina = e.request.mode === "navigate" || e.request.url.indexOf("index.html") >= 0 || e.request.url.replace(/\?.*$/, "").slice(-1) === "/";
  if (ehPagina) {
    // Rede primeiro: versão nova entra na hora quando há internet; sem rede, usa o cache.
    e.respondWith(
      fetch(e.request).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("./index.html", copy); });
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
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        return res;
      });
    })
  );
});
