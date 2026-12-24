// Sauvegarde de la progression dans un fichier. À la lecture, seul ce qui est reconnu est repris.
import { PAR_ID, CONTINENTS, TERRAINS } from "./pays.js";
import { NIVEAUX_TRAJET } from "./trajets.js";
import { nettoyerPseudo } from "./defis.js";
import { nouvelEtat, migrer } from "./moteur.js";

const objet = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
const liste = (x) => (Array.isArray(x) ? x : []);
const entier = (x, max = 1e6) => (Number.isInteger(x) && x >= 0 && x <= max ? x : 0);
const estTerrain = (id) => TERRAINS.some((t) => t.id === id);
const estPays = (id) => typeof id === "string" && Object.hasOwn(PAR_ID, id);
const estDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

function progression(p) {
  const pays = {}, records = {};
  for (const [id, f] of Object.entries(objet(p.pays))) {
    const niveau = entier(objet(f).niveau, 3), serie = entier(objet(f).serie, 1000);
    if (estPays(id)) pays[id] = { niveau, serie, echeance: Number.isFinite(f?.echeance) && f.echeance > 0 ? f.echeance : 0 };
  }
  for (const [cle, n] of Object.entries(objet(p.records))) if (estTerrain(cle.replace(/^epingle-/, "")) && entier(n)) records[cle] = n;
  const fetes = liste(p.fetes).filter((f) => { const [c, n, ...reste] = String(f).split("-"); return Object.hasOwn(CONTINENTS, c) && /^[123]$/.test(n) && !reste.length; }).map(String);
  return { pays, records, fetes };
}

export const ecrire = (etat, date) => JSON.stringify({ cap: "sauvegarde", version: 1, date, etat });

/** Rend { etat, date }, ou null si ce n'est pas une sauvegarde de Cap. */
export function lire(texte) {
  let f;
  try { f = JSON.parse(texte); } catch { return null; }
  if (f?.cap !== "sauvegarde" || f.version !== 1 || f.etat?.version !== 1) return null;
  const brut = migrer(f.etat), e = Object.assign(nouvelEtat(), progression(brut));
  e.drapeaux = progression(objet(brut.drapeaux));
  if (estTerrain(brut.terrain)) e.terrain = brut.terrain;
  if (["capitales", "drapeaux", "trajets"].includes(brut.jeu)) e.jeu = brut.jeu;
  for (const jeu of ["capitales", "drapeaux"]) {
    const d = objet(objet(brut.derniers)[jeu]);
    if (["conquete", "chrono", ...(jeu === "capitales" ? ["epingle"] : [])].includes(d.mode) && estTerrain(d.terrain)) e.derniers[jeu] = { mode: d.mode, terrain: d.terrain };
  }
  const c = objet(brut.chemins);
  e.chemins.vus = [...new Set(liste(c.vus).filter(estPays))];
  for (const n of Object.keys(NIVEAUX_TRAJET)) { const s = objet(objet(c.niveaux)[n]); if (entier(s.parties)) e.chemins.niveaux[n] = { parties: s.parties, etoiles: entier(s.etoiles) }; }
  if (estDate(c.jour?.date)) { e.chemins.jour = { date: c.jour.date, etoiles: entier(c.jour.etoiles, 3) }; e.chemins.serie = entier(c.serie, 1e5); }
  if (typeof brut.pseudo === "string") e.pseudo = nettoyerPseudo(brut.pseudo);
  const date = Number.isFinite(f.date) && Math.abs(f.date) < 8e15 ? f.date : 0;
  if (date) e.sauvegardeLe = date;
  return { etat: e, date };
}

/** Ce que contient une progression, pour comparer avant de remplacer. */
export function resume(etat) {
  const n = (p) => Object.values(p.pays).filter((f) => f.niveau > 0).length;
  return { capitales: n(etat), drapeaux: n(etat.drapeaux), trajets: etat.chemins.vus.length };
}
