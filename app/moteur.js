// Règles du jeu, sans affichage.
import { PAYS, PAR_ID } from "./pays.js";
import { JUMEAUX, AUTRES_NOMS, drapeauxProches } from "./drapeaux-infos.js";

export const JOUR = 86400000;
export const QUESTIONS_PAR_PARTIE = 10;
export const DUREE_CHRONO = 60;
export const MIN_CHRONO = 4;
export const NIVEAUX = ["gris", "bronze", "argent", "or"];
const DELAIS = [0, 1, 3, 7]; // jours avant qu'un pays se ternisse

export const nouvelEtat = () => migrer({ version: 1, pays: {}, records: {} });
/** Reprend une ancienne sauvegarde (Europe seule, un seul record). */
export function migrer(e) {
  if (!e.records) { e.records = e.record ? { europe: e.record } : {}; delete e.record; }
  e.terrain ??= "europe";
  e.jeu ??= "capitales";
  e.derniers ??= {}; // dernière partie de chaque jeu, pour « Continuer »
  e.chemins ??= { vus: [], niveaux: {}, jour: null, serie: 0 };
  e.drapeaux ??= { pays: {}, records: {} }; // progression séparée
  return e;
}
export const fiche = (etat, id) => etat.pays[id] ?? { niveau: 0, serie: 0, echeance: 0 };
export const terni = (etat, id, t) => { const f = fiche(etat, id); return f.niveau > 0 && t >= f.echeance; };
export const ternis = (etat, t) => PAYS.filter((p) => terni(etat, p.id, t))
  .sort((a, b) => fiche(etat, a.id).echeance - fiche(etat, b.id).echeance);
export const decouverts = (etat, liste = PAYS) => liste.filter((p) => fiche(etat, p.id).niveau > 0);
export const conquete = (etat, liste = PAYS) =>
  Math.floor((100 * liste.reduce((s, p) => s + fiche(etat, p.id).niveau, 0)) / (3 * liste.length));

const echeance = (niveau, serie, t) => t + Math.min(60, DELAIS[niveau] * 2 ** serie) * JOUR;

/** Enregistre une réponse. mode "conquete" fait monter d'un niveau, "revision" ravive. */
export function repondre(etat, id, juste, mode, t) {
  const avant = fiche(etat, id);
  let { niveau, serie } = avant;
  let ech = avant.echeance;
  if (!juste) {
    niveau = Math.max(0, niveau - 1); serie = 0;
    ech = niveau ? echeance(niveau, 0, t) : 0;
  } else if (mode === "conquete" && niveau < 3) {
    niveau++; serie = 0; ech = echeance(niveau, 0, t);
  } else if (t >= avant.echeance) {
    serie++; ech = echeance(niveau, serie, t);
  }
  etat.pays[id] = { niveau, serie, echeance: ech };
  return { avant: avant.niveau, apres: niveau };
}

/** Choisit le prochain pays. historique : [{ id, juste }] de la partie en cours. */
export function choisirPays(etat, liste, historique, t, alea = Math.random) {
  const derniere = (id) => historique.findLastIndex((h) => h.id === id);
  const n = historique.length;
  const rate = liste.find((p) => { const i = derniere(p.id); return i >= 0 && !historique[i].juste && n - i > 3; });
  if (rate) return rate;
  const vus = new Set(historique.map((h) => h.id));
  const note = (p) => (terni(etat, p.id, t) ? -1 : fiche(etat, p.id).niveau) + alea() * 0.9;
  const neufs = liste.filter((p) => !vus.has(p.id));
  // De temps en temps, un pays déjà en bronze ou en argent, pour varier les questions
  const avances = neufs.filter((p) => { const f = fiche(etat, p.id).niveau; return f === 1 || f === 2; });
  if (avances.length >= 3 && alea() < 0.4) {
    const argent = avances.filter((p) => fiche(etat, p.id).niveau === 2);
    const l = argent.length >= 3 && alea() < 0.6 ? argent : avances;
    return l[Math.floor(alea() * l.length)];
  }
  if (neufs.length) return neufs.map((p) => [note(p), p]).sort((a, b) => a[0] - b[0])[0][1];
  return [...liste].sort((a, b) => derniere(a.id) - derniere(b.id))[0];
}

/** Type de question : "choix", "ecrire" ou "placer". */
export function typeQuestion(etat, id, mode) {
  const n = fiche(etat, id).niveau;
  const cible = mode === "revision" ? Math.max(1, n) : Math.min(3, n + 1);
  return ["", "choix", "ecrire", "placer"][cible];
}

const melanger = (a, alea) => { a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Pays d'une partie d'épingle : ceux déjà trouvés d'abord, puis d'autres pour compléter. */
export function choixEpingle(etat, liste, alea = Math.random) {
  const connu = (p) => fiche(etat, p.id).niveau > 0;
  return [...melanger(liste.filter(connu), alea), ...melanger(liste.filter((p) => !connu(p)), alea)].slice(0, QUESTIONS_PAR_PARTIE);
}
/** 100 points tout près de la capitale, 0 au-delà d'un peu plus de trois fois la tolérance. */
export const pointsEpingle = (km, tolerance) =>
  Math.round(100 * Math.max(0, Math.min(1, 1 - (km - tolerance / 3) / (3 * tolerance))));

/** Quatre propositions, prises d'abord dans la même zone. */
export function propositions(id, alea = Math.random) {
  const p = PAR_ID[id];
  const region = melanger(PAYS.filter((q) => q.id !== id && q.zone === p.zone), alea).slice(0, 2);
  const autres = melanger(PAYS.filter((q) => q.id !== id && q.continent === p.continent && !region.includes(q)), alea).slice(0, 3 - region.length);
  return melanger([p, ...region, ...autres], alea);
}

export const normaliser = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/ø/g, "o").replace(/[^a-z]+/g, "");

export function distanceTexte(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const m = [i];
    for (let j = 1; j <= b.length; j++)
      m[j] = Math.min(l[j] + 1, m[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    l = m;
  }
  return l[b.length];
}

/** Quatre drapeaux ou noms à départager : d'abord les ressemblances, jamais deux drapeaux jumeaux. */
export function propositionsDrapeau(id, alea = Math.random) {
  const p = PAR_ID[id], choix = [p];
  const ajouter = (liste, max) => { for (const q of melanger(liste, alea)) {
    if (choix.length >= max) return;
    if (!choix.includes(q) && !choix.some((c) => JUMEAUX[c.id] === q.id)) choix.push(q);
  } };
  ajouter(drapeauxProches(id).map((x) => PAR_ID[x]), 3);
  ajouter(PAYS.filter((q) => q.zone === p.zone), 4);
  ajouter(PAYS.filter((q) => q.continent === p.continent), 4);
  return melanger(choix, alea);
}

/** "exact", "proche" (faute de frappe tolérée) ou "faux". */
export const verifierTexte = (id, saisie) => verifier(id, saisie, (q) => [q.capitale, ...q.alias]);
/** Nom du pays, avec ou sans article ; "jumeau" si le drapeau est presque le même. */
export function verifierNom(id, saisie) {
  const noms = (q) => [q.nom, ...(AUTRES_NOMS[q.id] ?? [])];
  const essai = (x) => [saisie, saisie.trim().replace(/^(les|le|la|l['’])\s*/i, "")].map((s) => verifier(x, s, noms));
  const r = essai(id);
  if (r.includes("exact")) return "exact";
  if (JUMEAUX[id] && essai(JUMEAUX[id]).some((v) => v !== "faux")) return "jumeau";
  return r.includes("proche") ? "proche" : "faux";
}
function verifier(id, saisie, textes) {
  const s = normaliser(saisie), p = PAR_ID[id];
  if (!s) return "faux";
  const formes = (q) => textes(q).map(normaliser);
  if (formes(p).includes(s)) return "exact";
  if (PAYS.some((q) => q.id !== id && formes(q).includes(s))) return "faux";
  const ok = formes(p).some((f) => distanceTexte(f, s) <= (f.length < 5 ? 0 : f.length < 8 ? 1 : 2));
  return ok ? "proche" : "faux";
}

export const pointsCombo = (combo) => 10 * Math.min(5, 1 + Math.floor((combo - 1) / 3));
