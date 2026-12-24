// Défis entre amis : tout tient dans le lien. Rien de ce qu'il contient n'est cru sur parole.
import { PAR_ID, TERRAINS } from "./pays.js";
import { explorer, plusCourt } from "./trajets.js";

const VERSION = "1";
const b64 = (octets) => btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const nettoyerPseudo = (s) => [...String(s).normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim()].slice(0, 20).join("").trim();

/** Générateur reproductible : même graine, même suite. */
export function hasard(graine) {
  let g = graine >>> 0;
  return () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Genres : q (questions de conquête), e (épingle), c (chrono), t (trajet)
   d = { genre, jeu: "capitales" | "drapeaux" | "trajets", terrain, resultat, pseudo, ...contenu } */
const CORPS = {
  q: (d) => d.questions.map((q) => q.code + q.id + (q.choix ?? []).join("")).join("-"),
  e: (d) => d.questions.map((q) => q.id).join(""),
  c: (d) => { const l = TERRAINS.find((t) => t.id === d.terrain).pays, o = new Uint8Array(Math.ceil(l.length / 8)), s = new Set(d.pays.map((p) => p.id));
    l.forEach((p, i) => { if (s.has(p.id)) o[i >> 3] |= 1 << (i & 7); }); return `${d.graine.toString(36)}~${b64(o)}`; },
  t: (d) => d.depart + d.arrivee + (d.fermes.length ? "1" : "0"),
};
export const encoder = (d) => [VERSION, d.genre, d.jeu[0], d.terrain ?? "monde", CORPS[d.genre](d), d.resultat.join("-"),
  b64(new TextEncoder().encode(d.pseudo ?? "")) || "_"].join(".");

const ID = /^[A-Z]{3}$/;
const trio = (s) => s.match(/.{3}/g) ?? [];
const connus = (l) => l.every((id) => ID.test(id) && Object.hasOwn(PAR_ID, id)) && new Set(l).size === l.length;
const exiger = (x) => { if (!x) throw new Error("lien invalide"); return x; };

/** Relit un lien ; null au moindre doute. */
export function decoder(texte) {
  try {
    exiger(texte.length < 1500);
    const [v, genre, j, terrain, corps, res, nom, ...reste] = texte.split(".");
    exiger(v === VERSION && !reste.length && Object.hasOwn(CORPS, genre));
    const jeu = exiger({ c: "capitales", d: "drapeaux", t: "trajets" }[j]), t = exiger(TERRAINS.find((x) => x.id === terrain));
    exiger((genre === "t") === (jeu === "trajets") && !(genre === "e" && jeu !== "capitales"));
    exiger(/^\d{1,6}(-\d{1,6})?$/.test(res));
    const resultat = res.split("-").map(Number);
    exiger(resultat.length === (genre === "q" || genre === "t" ? 2 : 1));
    const d = { genre, jeu, terrain, resultat, pseudo: nom === "_" ? "" : nettoyerPseudo(new TextDecoder().decode(deb64(nom))) };
    if (genre === "q") {
      d.questions = corps.split("-").map((s) => {
        const code = +s[0], [id, ...choix] = trio(s.slice(1));
        exiger(/^[0-3]([A-Z]{3}){1,5}$/.test(s) && connus([id]));
        if (code < 2) exiger(choix.length === 4 && connus(choix) && choix.includes(id));
        else exiger(!choix.length && (code === 2 || jeu === "capitales"));
        return code < 2 ? { code, id, choix } : { code, id };
      });
      exiger(d.questions.length <= 10 && resultat[0] <= d.questions.length);
    } else if (genre === "e") {
      const l = trio(corps);
      exiger(corps.length % 3 === 0 && l.length >= 1 && l.length <= 10 && connus(l) && resultat[0] <= l.length * 100);
      d.questions = l.map((id) => ({ code: 3, id }));
    } else if (genre === "c") {
      const [g, m, x] = corps.split("~");
      exiger(/^[0-9a-z]{1,7}$/.test(g) && m && x === undefined);
      const o = deb64(m);
      d.graine = parseInt(g, 36) >>> 0;
      d.pays = t.pays.filter((_, i) => (o[i >> 3] >> (i & 7)) & 1);
      exiger(d.pays.length >= 4);
    } else {
      const m = exiger(corps.match(/^([A-Z]{3})([A-Z]{3})([01])$/));
      exiger(connus([m[1], m[2]]));
      Object.assign(d, { depart: m[1], arrivee: m[2], fermes: m[3] === "1" ? ["RUS"] : [] });
      exiger(!d.fermes.includes(d.depart) && !d.fermes.includes(d.arrivee));
      const c = exiger(plusCourt(d.depart, d.arrivee, d.fermes));
      d.min = c.length - 1; d.nb = explorer(d.depart, d.fermes).nb[d.arrivee];
      d.niveau = d.min <= 4 ? "balade" : d.min <= 8 ? "voyage" : "expedition";
      exiger(d.min >= 2 && resultat[0] >= d.min);
    }
    return d;
  } catch { return null; }
}

/** Positif si a bat b. */
export function comparer(genre, a, b) {
  if (genre === "q") return a[0] - b[0] || b[1] - a[1]; // bonnes réponses, puis temps
  if (genre === "t") return b[0] - a[0] || b[1] - a[1]; // frontières, puis indices
  return a[0] - b[0];
}
const duree = (ds) => { const s = ds / 10, m = Math.floor(s / 60); return m ? `${m} min ${String(Math.floor(s % 60)).padStart(2, "0")} s` : `${s.toFixed(1).replace(".", ",")} s`; };
const n = (x, mot) => `${x} ${mot}${x > 1 ? "s" : ""}`;
export function dire(d, r) {
  if (d.genre === "q") return `${r[0]}/${d.questions.length} en ${duree(r[1])}`;
  if (d.genre === "t") return n(r[0], "frontière") + (r[1] ? ` et ${n(r[1], "indice")}` : "");
  return n(r[0], "point");
}
export const titre = (d) => (d.genre === "t" ? `${PAR_ID[d.depart].nom} → ${PAR_ID[d.arrivee].nom}`
  : `${{ q: `${d.questions?.length} questions`, e: "Épingle", c: "Chrono" }[d.genre]} : ${TERRAINS.find((t) => t.id === d.terrain).nom}`);
export const nomJeu = (d) => ({ capitales: "les capitales", drapeaux: "les drapeaux", trajets: "les trajets" }[d.jeu]);
