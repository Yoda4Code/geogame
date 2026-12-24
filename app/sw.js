// VERSION est remplacée automatiquement à chaque publication.
const VERSION = "cap-1";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "carte.js", "geometrie.js", "drapeaux.js", "drapeaux-infos.js", "voisins.js", "trajets.js", "defis.js", "sauvegarde.js", "ecran-trajets.js", "globe.js", ...["globe", "monde", "europe", "afrique", "asie", "amerique", "oceanie"].map((c) => `cartes/${c}.js`), "moteur.js", "pays.js",
  "police.woff2", "police-ext.woff2", "manifest.webmanifest", "icones/icone.svg", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-masque-512.png"];
// Télécharge un fichier, en réessayant si le réseau flanche
async function garder(cache, f, essais = 5) {
  try {
    const r = await fetch(new Request(f, { cache: "reload" }));
    if (!r.ok) throw new Error(`${f} : ${r.status}`);
    await cache.put(f, r);
  } catch (e) {
    if (essais <= 1) throw e;
    await new Promise((r) => setTimeout(r, 400 * (6 - essais)));
    return garder(cache, f, essais - 1);
  }
}
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION)
  .then((c) => Promise.all(FICHIERS.map((f) => garder(c, f)))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((k) => Promise.all(k.filter((n) => n.startsWith("cap-") && n !== VERSION).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // En développement, toujours les fichiers du disque ; le cache ne sert que si le serveur est arrêté.
  if (self.location.hostname === "localhost") return e.respondWith(fetch(e.request, { cache: "no-store" }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request)));
});
