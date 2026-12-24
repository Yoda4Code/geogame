// Déduit les frontières terrestres des contours Natural Earth et écrit app/voisins.js
import fs from "node:fs";
import { PAR_ID } from "../app/pays.js";
const pays = JSON.parse(fs.readFileSync(new URL("sources/pays.geojson", import.meta.url))).features;
const RATTACHES = { SOL: "SOM", CYN: "CYP", KAB: "KAZ" };
// Point de contact sans frontière, et territoires lointains (Guyane)
const EXCLUES = new Set(["NAM-ZWE", "FRA-SUR", "BRA-FRA"]);
const points = {};
for (const f of pays) {
  const id = RATTACHES[f.properties.ADM0_A3] ?? f.properties.ADM0_A3;
  if (!PAR_ID[id]) continue;
  const g = f.geometry;
  for (const c of (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flat(2)) (points[c.map((n) => n.toFixed(4))] ??= new Set()).add(id);
}
const paires = new Set();
for (const s of Object.values(points)) for (const a of s) for (const b of s) if (a < b && !EXCLUES.has(`${a}-${b}`)) paires.add(`${a}-${b}`);
fs.writeFileSync(new URL("../app/voisins.js", import.meta.url),
  `// Généré par outils/construire-voisins.js : frontières terrestres entre pays\nexport const FRONTIERES = "${[...paires].sort().join(" ")}".split(" ").map((p) => p.split("-"));\n`);
console.log(paires.size, "frontières");
