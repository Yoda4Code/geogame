// Règles du mode Trajets, sans affichage.
import { PAYS } from "./pays.js";
import { FRONTIERES } from "./voisins.js";
import { AUTRES_NOMS } from "./drapeaux-infos.js";
import { normaliser, distanceTexte } from "./moteur.js";

export const NIVEAUX_TRAJET = {
  balade: { nom: "Balade", min: 2, max: 4 },
  voyage: { nom: "Voyage", min: 5, max: 8 },
  expedition: { nom: "Expédition", min: 9, max: 16 },
};
export const VOISINS = Object.fromEntries(PAYS.map((p) => [p.id, new Set()]));
for (const [a, b] of FRONTIERES) { VOISINS[a].add(b); VOISINS[b].add(a); }

/** Nombre de frontières jusqu'à chaque pays, et nombre de plus courts trajets. */
export function explorer(depart, fermes = []) {
  const d = { [depart]: 0 }, avant = {}, nb = { [depart]: 1 }, file = [depart];
  for (const x of file) for (const y of VOISINS[x]) {
    if (fermes.includes(y)) continue;
    if (!(y in d)) { d[y] = d[x] + 1; avant[y] = x; nb[y] = 0; file.push(y); }
    if (d[y] === d[x] + 1) nb[y] += nb[x];
  }
  return { d, avant, nb };
}
export function plusCourt(depart, arrivee, fermes = []) {
  const { d, avant } = explorer(depart, fermes);
  if (!(arrivee in d)) return null;
  const c = [arrivee];
  while (c[0] !== depart) c.unshift(avant[c[0]]);
  return c;
}
/** Pays qu'un trajet peut relier : sans les îles ni les petits blocs isolés. */
export const RELIES = PAYS.map((p) => p.id).filter((id) => Object.keys(explorer(id).d).length > 5);

const auHasard = (l, alea) => l[Math.floor(alea() * l.length)];
/** Tire un trajet. Une fois sur trois environ, la Russie est fermée quand cela oblige à un détour. */
export function tirer(niveau, alea = Math.random) {
  const { min, max } = NIVEAUX_TRAJET[niveau], veutFermer = alea() < 0.35;
  for (let essai = 0; ; essai++) {
    const depart = auHasard(RELIES, alea), libre = explorer(depart).d;
    const fermes = veutFermer && essai < 60 ? ["RUS"] : [];
    if (fermes.includes(depart)) continue;
    const { d, nb } = explorer(depart, fermes);
    const l = Object.keys(d).filter((x) => d[x] >= min && d[x] <= max && (!fermes.length || d[x] > libre[x]));
    if (!l.length) continue;
    // On choisit d'abord la longueur, pour varier
    const longueur = auHasard([...new Set(l.map((x) => d[x]))], alea);
    const arrivee = auHasard(l.filter((x) => d[x] === longueur), alea);
    return { niveau, depart, arrivee, fermes, min: d[arrivee], nb: nb[arrivee] };
  }
}
/** Le même tirage pour tout le monde un jour donné. */
export function trajetDuJour(date) {
  let g = 2166136261;
  for (const c of date) g = Math.imul(g ^ c.charCodeAt(0), 16777619);
  const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { ...tirer("voyage", alea), jour: date };
}
export const jourLocal = (t) => { const d = new Date(t); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-"); };
export const veille = (jour) => { const [a, m, j] = jour.split("-").map(Number); return jourLocal(new Date(a, m - 1, j - 1, 12)); };

export const etoiles = (frontieres, min, indices) => Math.max(1, (frontieres === min ? 3 : frontieres <= min + 2 ? 2 : 1) - indices);

const NOMS = PAYS.map((p) => ({ id: p.id, nom: p.nom, formes: [p.nom, ...(AUTRES_NOMS[p.id] ?? [])].map(normaliser),
  mots: [p.nom, ...(AUTRES_NOMS[p.id] ?? [])].map((n) => n.split(/[\s'’-]+/).map((_, i, t) => normaliser(t.slice(i).join(" ")))).flat() }));
/** Pays écrit par le joueur, avec tolérance aux fautes ; null si on ne reconnaît rien d'unique. */
export function reconnaitre(saisie) {
  const l = [saisie, saisie.trim().replace(/^(les|le|la|l['’])\s*/i, "")].map(normaliser).filter(Boolean);
  const exact = NOMS.find((p) => l.some((s) => p.formes.includes(s)));
  if (exact) return exact.id;
  let mieux = [], ecart = 9;
  for (const p of NOMS) for (const f of p.formes) for (const s of l) {
    const e = distanceTexte(f, s);
    if (e > (f.length < 5 ? 0 : f.length < 8 ? 1 : 2) || e > ecart) continue;
    if (e < ecart) { ecart = e; mieux = []; }
    if (!mieux.includes(p.id)) mieux.push(p.id);
  }
  return mieux.length === 1 ? mieux[0] : null;
}
/** Suggestions dès deux lettres, prises parmi tous les pays pour ne rien dévoiler. */
export function suggerer(saisie, max = 4) {
  const s = normaliser(saisie);
  if (s.length < 2) return [];
  const debut = NOMS.filter((p) => p.formes.some((f) => f.startsWith(s)));
  const milieu = NOMS.filter((p) => !debut.includes(p) && p.mots.some((m) => m.startsWith(s)));
  return [...debut, ...milieu].slice(0, max).map((p) => p.id);
}

/** Essaie d'avancer. Renvoie { chemin, arrive } ou { refus }. */
export function avancer(partie, id) {
  const { chemin, arrivee, fermes } = partie, ici = chemin.at(-1);
  if (fermes.includes(id)) return { refus: "ferme" };
  if (chemin.includes(id)) return { refus: "deja" };
  if (!VOISINS[ici].has(id)) return { refus: "loin" };
  const suite = [...chemin, id];
  if (id !== arrivee && VOISINS[id].has(arrivee)) suite.push(arrivee); // on touche l'arrivée : c'est gagné
  return { chemin: suite, arrive: suite.at(-1) === arrivee };
}
/** Prochain bon pays depuis la position actuelle, ou null si le chemin est une impasse. */
export const indice = ({ chemin, arrivee, fermes }) => plusCourt(chemin.at(-1), arrivee, [...fermes, ...chemin.slice(0, -1)])?.[1] ?? null;

/** Enregistre un trajet terminé (n étoiles ; 0 si abandonné). */
export function terminer(c, partie, n) {
  const s = (c.niveaux[partie.niveau] ??= { parties: 0, etoiles: 0 });
  if (partie.jour) {
    if (c.jour?.date === partie.jour) return;
    c.serie = n ? (c.jour?.date === veille(partie.jour) ? c.serie : 0) + 1 : 0;
    c.jour = { date: partie.jour, etoiles: n };
  } else { s.parties++; s.etoiles += n; }
  if (n) c.vus = [...new Set([...c.vus, ...partie.chemin])];
}
