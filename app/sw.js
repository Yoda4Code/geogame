// VERSION est remplacée automatiquement à chaque publication.
const VERSION = "cap-1";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "carte.js", "geometrie.js", ...["monde", "europe", "afrique", "asie", "amerique", "oceanie"].map((c) => `cartes/${c}.js`), "moteur.js", "pays.js",
  "police.woff2", "police-ext.woff2", "manifest.webmanifest", "icones/icone.svg", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-masque-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION)
  .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((k) => Promise.all(k.filter((n) => n.startsWith("cap-") && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request)));
});
