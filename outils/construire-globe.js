// Écrit app/cartes/globe.js : contours allégés en longitude/latitude, dixièmes de degré
import fs from "node:fs";
import { geoArea, geoCentroid } from "d3-geo";
import { PAYS } from "../app/pays.js";
const lire = (f) => JSON.parse(fs.readFileSync(new URL(`sources/${f}`, import.meta.url))).features;
const pays = lire("pays.geojson"), jouables = new Set(PAYS.map((p) => p.id));
const RATTACHES = { SOL: "SOM", CYN: "CYP", CNM: "CYP", KAB: "KAZ" };
const europe = (await import("../app/cartes/monde.js")).default; // positions déjà vérifiées des capitales
const { geoNaturalEarth1 } = await import("d3-geo");
const proj = geoNaturalEarth1().rotate([-11, 0]).scale(180).translate([500, 500]);
const PAS = 2; // grille de 0,2°
const formes = Object.fromEntries(PAYS.map((p) => [p.id, []])), decor = [];
for (const f of pays) {
  let id = RATTACHES[f.properties.ADM0_A3] ?? f.properties.ADM0_A3;
  const g = f.geometry;
  for (const poly of g.type === "Polygon" ? [g.coordinates] : g.coordinates) {
    const xs = poly[0].map((c) => c[0]), ys = poly[0].map((c) => c[1]);
    const crimee = id === "RUS" && Math.min(...xs) > 32 && Math.max(...xs) < 37 && Math.min(...ys) > 44 && Math.max(...ys) < 46.6;
    const pts = poly[0].map((c) => c.map((n) => Math.round((n * 10) / PAS) * PAS)).filter((c, i, t) => !i || c[0] !== t[i - 1][0] || c[1] !== t[i - 1][1]);
    if (pts.length < 5) continue;
    (jouables.has(id) ? formes[crimee ? "UKR" : id] : decor).push(pts.flat());
  }
}
const centres = {}, tailles = {};
for (const { id } of PAYS) {
  centres[id] = proj.invert(europe.formes[id].xy).map((n) => +n.toFixed(2));
  const f = pays.find((x) => x.properties.ADM0_A3 === id);
  tailles[id] = f ? +(Math.sqrt(geoArea(f)) * 57.3).toFixed(2) : 0; // taille approximative en degrés
}
const s = `// Généré par outils/construire-globe.js (Natural Earth, domaine public)\nexport default ${JSON.stringify({ nom: "globe", formes, decor, centres, tailles })};\n`;
fs.writeFileSync(new URL("../app/cartes/globe.js", import.meta.url), s);
console.log("points", [...Object.values(formes).flat(), ...decor].reduce((n, a) => n + a.length / 2, 0), Math.round(s.length / 1024) + " Ko", centres.FRA, tailles.FRA, tailles.LUX);
