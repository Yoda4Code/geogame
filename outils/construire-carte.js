// Projette les contours Natural Earth et écrit app/carte-donnees.js
import fs from "node:fs";
import { geoAzimuthalEqualArea, geoPath, geoArea } from "d3-geo";
import { PAYS } from "../app/pays.js";
const lire = (f) => JSON.parse(fs.readFileSync(new URL(`sources/${f}`, import.meta.url)));
const pays = lire("pays.geojson").features, villes = lire("capitales.geojson").features;
const ECHELLE = 1400;
const proj = geoAzimuthalEqualArea().rotate([-15, -53]).scale(ECHELLE).translate([500, 500])
  .clipExtent([[-700, -900], [1700, 1900]]).precision(0.3);
const chemin = geoPath(proj).digits(1);
const parCode = Object.fromEntries(pays.map((f) => [f.properties.ADM0_A3, f]));
const polys = (f) => f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
const multi = (f, c) => { f.geometry = { type: "MultiPolygon", coordinates: c }; };

// Crimée rattachée à l'Ukraine, nord de Chypre à Chypre (frontières reconnues par l'ONU)
const crimee = (p) => { const xs = p[0].map((c) => c[0]), ys = p[0].map((c) => c[1]);
  return Math.min(...xs) > 32 && Math.max(...xs) < 37 && Math.min(...ys) > 44 && Math.max(...ys) < 46.6; };
const trouves = polys(parCode.RUS).filter(crimee);
console.log("polygones de Crimée déplacés :", trouves.length);
multi(parCode.UKR, [...polys(parCode.UKR), ...trouves]);
multi(parCode.RUS, polys(parCode.RUS).filter((p) => !crimee(p)));
if (parCode.CYN) { multi(parCode.CYP, [...polys(parCode.CYP), ...polys(parCode.CYN)]); }

const jouables = new Set(PAYS.map((p) => p.id));
const sortie = {};
for (const { id } of PAYS) {
  const f = parCode[id];
  const v = villes.filter((c) => c.properties.a3 === id);
  if (!f || !v.length) throw new Error(`Données manquantes : ${id}`);
  if (v.length > 1) console.log(id, "plusieurs capitales :", v.map((c) => c.properties.name).join(", "));
  const c = v.find((x) => x.properties.name !== "The Hague") ?? v[0];
  const xy = proj(c.geometry.coordinates).map((n) => +n.toFixed(1));
  // Cadre : la plus grande île ou partie continentale, sans l'outre-mer
  const principale = polys(f).map((p) => ({ type: "Polygon", coordinates: p })).sort((a, b) => geoArea(b) - geoArea(a))[0];
  let cadre = chemin.bounds(principale).flat().map(Math.round);
  if (id === "RUS") cadre = [xy[0] - 190, xy[1] - 170, xy[0] + 60, xy[1] + 130].map(Math.round);
  sortie[id] = { d: chemin(f), xy, cadre };
  console.log(id, c.properties.name, xy.join(","), "cadre", cadre.join(","));
}
const decor = pays.filter((f) => !jouables.has(f.properties.ADM0_A3) && f.properties.ADM0_A3 !== "CYN")
  .map((f) => chemin(f)).filter(Boolean);
fs.writeFileSync(new URL("../app/carte-donnees.js", import.meta.url),
  `// Généré par outils/construire-carte.js (Natural Earth, domaine public)\nexport const KM_PAR_UNITE = ${(6371 / ECHELLE).toFixed(4)};\nexport const FORMES = ${JSON.stringify(sortie)};\nexport const DECOR = ${JSON.stringify(decor)};\n`);
