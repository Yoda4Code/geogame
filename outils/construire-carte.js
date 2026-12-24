// Projette les contours Natural Earth et écrit app/cartes/*.js
import fs from "node:fs";
import { geoAzimuthalEqualArea, geoNaturalEarth1, geoPath, geoArea, geoCentroid, geoDistance } from "d3-geo";
import { PAYS } from "../app/pays.js";
const lire = (f) => JSON.parse(fs.readFileSync(new URL(`sources/${f}`, import.meta.url)));
const pays = lire("pays.geojson").features, villes = lire("capitales.geojson").features;
const code = Object.fromEntries(pays.map((f) => [f.properties.ADM0_A3, f]));
const polys = (f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates);
const multi = (f, c) => { f.geometry = { type: "MultiPolygon", coordinates: c }; };
const absorber = (a, b) => { if (!code[b]) return; multi(code[a], [...polys(code[a]), ...polys(code[b])]); absorbes.add(b); };
const absorbes = new Set(["ATA"]);

// Frontières reconnues par l'ONU : Crimée, nord de Chypre, Somaliland
const crimee = (p) => { const xs = p[0].map((c) => c[0]), ys = p[0].map((c) => c[1]);
  return Math.min(...xs) > 32 && Math.max(...xs) < 37 && Math.min(...ys) > 44 && Math.max(...ys) < 46.6; };
multi(code.UKR, [...polys(code.UKR), ...polys(code.RUS).filter(crimee)]);
multi(code.RUS, polys(code.RUS).filter((p) => !crimee(p)));
absorber("CYP", "CYN"); absorber("CYP", "CNM"); absorber("SOM", "SOL"); absorber("KAZ", "KAB");

// Capitales absentes, déplacées ou multiples dans Natural Earth
const POSITIONS = { SDS: [31.58, 4.85], PSX: [35.2, 31.9], NRU: [166.92, -0.547], BDI: [29.92, -3.43], TZA: [35.74, -6.17],
  BEN: [2.605, 6.497], LKA: [79.92, 6.9], GNQ: [10.82, 1.59], PLW: [134.624, 7.5], KIR: [172.98, 1.33] };
const NOMS = { ZAF: "Pretoria", CIV: "Yamoussoukro", MMR: "Naypyidaw", BOL: "Sucre" };
const lonlat = {};
for (const { id, capitale } of PAYS) {
  const v = villes.filter((c) => c.properties.a3 === id);
  const c = NOMS[id] ? v.find((x) => x.properties.name === NOMS[id]) : v[0];
  lonlat[id] = POSITIONS[id] ?? c?.geometry.coordinates;
  if (!lonlat[id]) throw new Error("Capitale manquante : " + id);
  if (!POSITIONS[id] && v.length > 1 && !NOMS[id]) throw new Error("Choix à faire : " + id);
  if (process.argv.includes("--liste")) process.stdout.write(`${capitale}=${POSITIONS[id] ? "manuel" : c.properties.name} | `);
}
// Partie principale du pays, sans l'outre-mer lointain
const principale = Object.fromEntries(PAYS.filter((p) => code[p.id]).map(({ id }) => {
  const l = polys(code[id]).map((p) => ({ type: "Polygon", coordinates: p })).map((g) => [geoArea(g), g]).sort((a, b) => b[0] - a[0]);
  const c = geoCentroid(l[0][1]);
  return [id, { aire: l[0][0], geo: { type: "GeometryCollection", geometries: l.filter(([a, g]) => a >= l[0][0] * 0.2 && geoDistance(c, geoCentroid(g)) < 0.7).map((x) => x[1]) } }];
}));

const azimutal = (centre, echelle) => ({ centre, echelle, proj: geoAzimuthalEqualArea().rotate([-centre[0], -centre[1]])
  .scale(echelle).translate([500, 500]).clipAngle(115).clipExtent([[-600, -900], [1600, 1900]]).precision(0.3) });
const CARTES = {
  europe: azimutal([15, 53], 1400), afrique: azimutal([18, 2], 750), asie: azimutal([88, 28], 560),
  amerique: azimutal([-85, 12], 455), oceanie: azimutal([165, -18], 700),
  monde: { proj: geoNaturalEarth1().rotate([-11, 0]).scale(180).translate([500, 500]).precision(0.3) },
};
const alleger = (d) => d && d.replace(/M[^MZ]*Z?/g, (a) => {
  const pts = a.replace(/[MZ]/g, "").split("L").filter((p, i, t) => p !== t[i - 1]);
  return pts.length > 2 ? `M${pts.join("L")}Z` : "";
});
fs.mkdirSync(new URL("../app/cartes/", import.meta.url), { recursive: true });
for (const [nom, { proj, centre, echelle }] of Object.entries(CARTES)) {
  const brut = geoPath(proj).digits(1), formes = {};
  // Carte d'Amérique : sans l'Europe ni l'Afrique, trop déformées au bord (la Guyane reste)
  const local = (f) => nom !== "amerique" ? f : { type: "MultiPolygon", coordinates: polys(f)
    .filter((c) => geoCentroid({ type: "Polygon", coordinates: c })[0] < -30) };
  const chemin = (f) => brut(local(f)) ?? "";
  for (const { id, continent } of PAYS) {
    const xy = proj(lonlat[id]).map((n) => +n.toFixed(1)), d = code[id] ? alleger(chemin(code[id])) : "";
    const chezLui = nom === "monde" || nom === continent;
    if (!d && !chezLui) continue;
    let cadre = [xy[0], xy[1], xy[0], xy[1]];
    const pr = principale[id];
    if (pr && pr.aire > 7e-5) {
      const b = brut.bounds(pr.geo).flat();
      if (b.every(Number.isFinite)) cadre = [Math.min(b[0], xy[0]), Math.min(b[1], xy[1]), Math.max(b[2], xy[0]), Math.max(b[3], xy[1])];
    }
    if (id === "RUS" && nom === "europe") cadre = [xy[0] - 190, xy[1] - 170, xy[0] + 60, xy[1] + 130];
    if (id === "USA" && nom === "monde") cadre[0] = proj([-168, 65])[0]; // Alaska
    formes[id] = { d, xy, cadre: cadre.map((n) => +n.toFixed(1)) };
  }
  const decor = pays.filter((f) => !formes[f.properties.ADM0_A3] && !absorbes.has(f.properties.ADM0_A3) && !code[f.properties.ADM0_A3 + "_"])
    .map((f) => alleger(chemin(f))).filter(Boolean).join("");
  const f = new URL(`../app/cartes/${nom}.js`, import.meta.url);
  fs.writeFileSync(f, `// Généré par outils/construire-carte.js (Natural Earth, domaine public)\nexport default ${JSON.stringify({
    nom, centre, echelle, km: +(6371 / (echelle ?? 180)).toFixed(3), formes, decor })};\n`);
  console.log(`\n${nom} : ${Object.keys(formes).length} pays, ${Math.round(fs.statSync(f).size / 1024)} Ko`);
}
