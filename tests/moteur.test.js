import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../app/moteur.js";
import { PAYS, PAR_ID, TERRAINS, CONTINENTS } from "../app/pays.js";
import { distanceKm } from "../app/geometrie.js";
const CARTES = {};
for (const c of ["monde", ...Object.keys(CONTINENTS)]) CARTES[c] = (await import(`../app/cartes/${c}.js`)).default;
const T = 1e12;

test("données : 196 pays complets, sans doublon, dans les bons terrains", () => {
  assert.equal(PAYS.length, 196);
  assert.equal(new Set(PAYS.map((p) => p.id)).size, 196);
  assert.equal(new Set(PAYS.map((p) => m.normaliser(p.capitale))).size, 196);
  for (const p of PAYS) {
    const n = TERRAINS.filter((t) => t.pays.includes(p)).length;
    assert.equal(n, p.continent === "oceanie" ? 2 : 3, p.id);
    for (const c of ["monde", p.continent]) {
      const f = CARTES[c].formes[p.id];
      assert.ok(f && (f.d || c === "monde" || p.id === "TUV") && [...f.xy, ...f.cadre].every(Number.isFinite), `${p.id} ${c}`);
    }
    assert.ok(p.anecdote, p.id);
  }
});
test("distances réelles entre capitales", () => {
  const d = (a, b) => { const c = CARTES[PAR_ID[a].continent]; return distanceKm(c, c.formes[a].xy, c.formes[b].xy); };
  for (const [a, b, km] of [["FRA", "DEU", 878], ["EGY", "ZAF", 6190], ["TUR", "JPN", 8770], ["CAN", "ARG", 9080], ["AUS", "NZL", 2325]])
    assert.ok(Math.abs(d(a, b) - km) / km < 0.02, `${a}-${b} ${d(a, b)}`);
});
test("ancienne sauvegarde reprise sans perte", () => {
  const e = m.migrer({ version: 1, record: 70, pays: { FRA: { niveau: 3, serie: 1, echeance: 5 } } });
  assert.deepEqual(e.records, { europe: 70 }); assert.equal(e.pays.FRA.niveau, 3); assert.equal(e.terrain, "europe");
});
test("un pays monte bronze, argent, or puis reste en or", () => {
  const e = m.nouvelEtat(), types = [];
  for (let i = 0; i < 4; i++) { types.push(m.typeQuestion(e, "FRA", "conquete")); m.repondre(e, "FRA", true, "conquete", T); }
  assert.deepEqual(types, ["choix", "ecrire", "placer", "placer"]);
  assert.equal(m.fiche(e, "FRA").niveau, 3);
  assert.equal(m.fiche(e, "FRA").serie, 0);
});
test("une erreur coûte un niveau, jamais sous zéro", () => {
  const e = m.nouvelEtat();
  m.repondre(e, "FRA", false, "conquete", T);
  assert.equal(m.fiche(e, "FRA").niveau, 0);
  m.repondre(e, "FRA", true, "conquete", T); m.repondre(e, "FRA", true, "conquete", T);
  assert.deepEqual(m.repondre(e, "FRA", false, "revision", T), { avant: 2, apres: 1 });
});
test("un pays se ternit puis la révision le ravive plus longtemps", () => {
  const e = m.nouvelEtat();
  m.repondre(e, "FRA", true, "conquete", T);
  assert.equal(m.terni(e, "FRA", T), false);
  const t2 = T + m.JOUR;
  assert.equal(m.terni(e, "FRA", t2), true);
  m.repondre(e, "FRA", true, "revision", t2);
  assert.equal(m.fiche(e, "FRA").niveau, 1);
  assert.equal(m.fiche(e, "FRA").echeance, t2 + 2 * m.JOUR);
});
test("un pays raté revient, mais pas tout de suite", () => {
  const e = m.nouvelEtat(), l = PAYS.filter((p) => p.zone === "nord"), h = [{ id: "ISL", juste: false }];
  for (let i = 0; i < 3; i++) { const p = m.choisirPays(e, l, h, T); assert.notEqual(p.id, "ISL"); h.push({ id: p.id, juste: true }); }
  assert.equal(m.choisirPays(e, l, h, T).id, "ISL");
});
test("propositions : quatre pays distincts dont le bon", () => {
  for (const p of PAYS) for (let i = 0; i < 20; i++) {
    const q = m.propositions(p.id).map((x) => x.id);
    assert.equal(new Set(q).size, 4); assert.ok(q.includes(p.id));
  }
});
test("saisie : accents, alias, fautes", () => {
  const v = m.verifierTexte;
  for (const p of PAYS) assert.equal(v(p.id, p.capitale), "exact", p.id);
  assert.equal(v("GRC", " athenes "), "exact");
  assert.equal(v("AND", "andorre la vieille"), "exact");
  assert.equal(v("UKR", "Kyiv"), "exact");
  assert.equal(v("DNK", "kobenhavn"), "exact");
  assert.equal(v("ISL", "Reykjavick"), "proche");
  assert.equal(v("ROU", "Budapest"), "faux");
  assert.equal(v("HUN", "Bucarest"), "faux");
  assert.equal(v("LVA", "Rica"), "faux");
  assert.equal(v("FRA", ""), "faux");
  for (const p of PAYS) for (const a of p.alias) assert.equal(v(p.id, a), "exact", a);
  assert.equal(v("TCD", "ndjamena"), "exact");
  assert.equal(v("VCT", "Kingston"), "faux");
  assert.equal(v("JAM", "Kingstown"), "faux");
  assert.equal(v("EGY", "caire"), "exact");
});
test("épingle libre : points et pays connus d'abord", () => {
  assert.equal(m.pointsEpingle(0, 300), 100); assert.equal(m.pointsEpingle(100, 300), 100);
  assert.equal(m.pointsEpingle(1000, 300), 0); assert.equal(m.pointsEpingle(9000, 300), 0);
  const e = m.nouvelEtat(), l = PAYS.filter((p) => p.continent === "afrique");
  m.repondre(e, "MLI", true, "conquete", T);
  const c = m.choixEpingle(e, l);
  assert.equal(c[0].id, "MLI"); assert.equal(new Set(c).size, 10);
});
test("la conquête mélange les questions dès trois pays en argent", () => {
  const e = m.nouvelEtat(), l = PAYS.filter((p) => p.continent === "afrique"), n = { choix: 0, ecrire: 0, placer: 0 };
  for (const p of l.slice(0, 4)) e.pays[p.id] = { niveau: 2, serie: 0, echeance: 9e15 };
  for (const p of l.slice(4, 8)) e.pays[p.id] = { niveau: 1, serie: 0, echeance: 9e15 };
  for (let i = 0; i < 2000; i++) n[m.typeQuestion(e, m.choisirPays(e, l, [], T).id, "conquete")]++;
  assert.ok(n.choix > 1000 && n.ecrire > 80 && n.placer > 300, JSON.stringify(n));
});

const I = await import("../app/drapeaux-infos.js");
const IMAGES = (await import("../app/drapeaux.js")).default;
test("drapeaux : images, anecdotes et ressemblances valides", () => {
  for (const p of PAYS) assert.match(IMAGES[p.id], /^data:image\/webp/, p.id);
  for (const id of [...Object.keys(I.ANECDOTES), ...Object.keys(I.AUTRES_NOMS)]) assert.ok(PAR_ID[id], id);
  assert.deepEqual(PAYS.filter((p) => !I.drapeauxProches(p.id).length).map((p) => p.id), []);
});
test("drapeaux : quatre choix, sans jumeaux", () => {
  for (const p of PAYS) for (let i = 0; i < 30; i++) {
    const q = m.propositionsDrapeau(p.id).map((x) => x.id);
    assert.equal(new Set(q).size, 4, p.id); assert.ok(q.includes(p.id));
    for (const x of q) assert.ok(!q.includes(I.JUMEAUX[x]), q.join());
  }
});
test("drapeaux : noms écrits", () => {
  const v = m.verifierNom;
  for (const p of PAYS) for (const n of [p.nom, ...(I.AUTRES_NOMS[p.id] ?? [])]) assert.equal(v(p.id, n), "exact", n);
  assert.equal(v("FRA", "la France"), "exact"); assert.equal(v("ITA", "l'italie"), "exact"); assert.equal(v("LAO", "Laos"), "exact"); assert.equal(v("LVA", "lettonie"), "exact");
  assert.equal(v("TCD", "Roumanie"), "jumeau"); assert.equal(v("NGA", "Niger"), "faux"); assert.equal(v("GMB", "Zambie"), "faux");
  assert.equal(v("PRY", "Uruguay"), "faux"); assert.equal(v("KAZ", "Kazakstan"), "proche");
});
test("drapeaux : progression séparée des capitales", () => {
  const e = m.nouvelEtat(); m.repondre(e.drapeaux, "FRA", true, "conquete", T);
  assert.equal(m.fiche(e, "FRA").niveau, 0); assert.equal(m.fiche(e.drapeaux, "FRA").niveau, 1);
});

const Tj = await import("../app/trajets.js");
test("trajets : frontières cohérentes", () => {
  const v = (a, b) => Tj.VOISINS[a].has(b);
  assert.ok(v("FRA", "ESP") && v("ZMB", "BWA") && v("EGY", "PSX") && v("AZE", "TUR") && v("CHN", "AFG"));
  assert.ok(!v("FRA", "BRA") && !v("NAM", "ZWE") && !v("ESP", "MAR") && !v("GBR", "FRA"));
  assert.equal(Tj.plusCourt("PRT", "VNM").length - 1, 7);
  assert.equal(Tj.plusCourt("FRA", "BRA"), null);
});
test("trajets : tirages dans le bon niveau et toujours faisables", () => {
  let fermes = 0;
  for (const [id, n] of Object.entries(Tj.NIVEAUX_TRAJET)) for (let i = 0; i < 400; i++) {
    const t = Tj.tirer(id), c = Tj.plusCourt(t.depart, t.arrivee, t.fermes);
    assert.equal(c.length - 1, t.min); assert.ok(t.min >= n.min && t.min <= n.max && t.nb >= 1);
    if (t.fermes.length) { fermes++; assert.ok(!c.includes("RUS")); assert.ok(Tj.plusCourt(t.depart, t.arrivee).length - 1 < t.min); }
  }
  assert.ok(fermes > 200 && fermes < 600, String(fermes));
});
test("trajets : jouer, indices, étoiles", () => {
  const p = { depart: "PRT", arrivee: "DEU", fermes: ["RUS"], chemin: ["PRT"] };
  assert.equal(Tj.avancer(p, "FRA").refus, "loin"); assert.equal(Tj.avancer(p, "RUS").refus, "ferme");
  p.chemin = Tj.avancer(p, "ESP").chemin; assert.equal(Tj.avancer(p, "PRT").refus, "deja"); assert.equal(Tj.indice(p), "FRA");
  assert.deepEqual(Tj.avancer(p, "FRA"), { chemin: ["PRT", "ESP", "FRA", "DEU"], arrive: true });
  assert.equal(Tj.indice({ depart: "PRT", arrivee: "DEU", fermes: [], chemin: ["ESP", "PRT"] }), null);
  assert.deepEqual([Tj.etoiles(3, 3, 0), Tj.etoiles(5, 3, 0), Tj.etoiles(6, 3, 0), Tj.etoiles(3, 3, 1), Tj.etoiles(3, 3, 9)], [3, 2, 1, 2, 1]);
});
test("trajets : trajet du jour stable et série de jours", () => {
  assert.deepEqual(Tj.trajetDuJour("2026-12-24"), Tj.trajetDuJour("2026-12-24"));
  assert.equal(new Set(Array.from({ length: 28 }, (_, i) => JSON.stringify(Tj.trajetDuJour(`2027-02-${String(i + 1).padStart(2, "0")}`)))).size, 28);
  assert.equal(Tj.veille("2027-01-01"), "2026-12-31");
  const c = m.nouvelEtat().chemins, p = (jour) => ({ niveau: "voyage", jour, chemin: ["FRA", "ESP"] });
  Tj.terminer(c, p("2026-12-30"), 3); Tj.terminer(c, p("2026-12-31"), 1); Tj.terminer(c, p("2026-12-31"), 3); assert.equal(c.serie, 2); assert.equal(c.jour.etoiles, 1);
  Tj.terminer(c, p("2027-01-02"), 2); assert.equal(c.serie, 1); assert.deepEqual(c.vus, ["FRA", "ESP"]);
});
test("trajets : reconnaître et suggérer", () => {
  for (const p of PAYS) for (const n of [p.nom, ...(I.AUTRES_NOMS[p.id] ?? [])]) assert.equal(Tj.reconnaitre(n), p.id, n);
  assert.equal(Tj.reconnaitre("l'allemagne"), "DEU"); assert.equal(Tj.reconnaitre("Alemagne"), "DEU"); assert.equal(Tj.reconnaitre("Atlantide"), null);
  assert.ok(Tj.suggerer("cor").includes("PRK")); assert.ok(Tj.suggerer("sud").includes("SDS") || Tj.suggerer("sud").includes("ZAF")); assert.deepEqual(Tj.suggerer("f"), []);
});

const Df = await import("../app/defis.js");
const DEFIS = {
  q: { genre: "q", jeu: "capitales", terrain: "europe", resultat: [1, 725], pseudo: "Zoé & <b>", questions: [{ code: 1, id: "FRA", choix: ["ITA", "FRA", "ESP", "DEU"] }, { code: 2, id: "ESP" }, { code: 3, id: "ITA" }] },
  e: { genre: "e", jeu: "capitales", terrain: "afrique", resultat: [120], pseudo: "", questions: [{ code: 3, id: "MLI" }, { code: 3, id: "TCD" }] },
  c: { genre: "c", jeu: "drapeaux", terrain: "monde", resultat: [270], pseudo: "Yo", graine: 4294967295, pays: PAYS.filter((_, i) => i % 5 === 0) },
  t: { genre: "t", jeu: "trajets", terrain: "monde", resultat: [8, 1], pseudo: "Yo", depart: "PRT", arrivee: "VNM", fermes: [] },
};
test("défis : aller-retour par le lien", () => {
  for (const [g, d] of Object.entries(DEFIS)) {
    const lien = Df.encoder(d), r = Df.decoder(lien);
    assert.match(lien, /^[\w.~-]+$/); assert.ok(lien.length < 400); assert.ok(r, g);
    for (const k of Object.keys(d)) assert.deepEqual(r[k], d[k], `${g}.${k}`);
  }
  assert.equal(Df.decoder(Df.encoder(DEFIS.t)).min, 7);
});
test("défis : liens trafiqués refusés, sans plantage", () => {
  const ok = Df.encoder(DEFIS.q);
  for (const x of ["", "x", ok.slice(0, -20), ok.replace("1.q", "2.q"), ok.replace("FRA", "XXX"), ok.replace("europe", "constructor"), ok + ".x", "1.q.c.europe.3FRA.5-1._",
    "1.e.c.europe.FRAFRA.1._", "1.e.d.europe.FRAESP.1._", "1.t.t.monde.FRAESP0.1-0._", "1.t.t.monde.FRAAUS0.5-0._", "1.t.t.monde.PRTVNM0.3-0._", "1.c.c.europe.zz~AA.1._", "1.q.c.europe.3FRA.1-1.%%%", "1.__proto__.c.europe.3FRA.1-1._"])
    assert.equal(Df.decoder(x), null, x);
  for (let i = 0; i < 3000; i++) { const s = [...ok]; s[Math.floor(Math.random() * s.length)] = String.fromCharCode(33 + Math.floor(Math.random() * 90)); Df.decoder(s.join("")); }
  assert.equal(Df.nettoyerPseudo("  a\u202e\n b" + "é".repeat(40)).length, 20);
  assert.equal(Df.echapper('<img onerror="x">').includes("<"), false);
});
test("défis : qui gagne", () => {
  assert.ok(Df.comparer("q", [9, 900], [8, 100]) > 0); assert.ok(Df.comparer("q", [9, 900], [9, 800]) < 0);
  assert.ok(Df.comparer("t", [7, 1], [8, 0]) > 0); assert.ok(Df.comparer("t", [7, 1], [7, 0]) < 0); assert.equal(Df.comparer("c", [70], [70]), 0);
  const a = Df.hasard(42), b = Df.hasard(42); for (let i = 0; i < 50; i++) assert.equal(a(), b());
});
test("sauvegarde : aller-retour fidèle, fichiers étrangers refusés, contenu piégé écarté", async () => {
  const S = await import("../app/sauvegarde.js"), e = m.nouvelEtat();
  for (let i = 0; i < 3; i++) m.repondre(e, "FRA", true, "conquete", T);
  m.repondre(e.drapeaux, "TCD", true, "conquete", T);
  Object.assign(e, { terrain: "afrique", jeu: "trajets", pseudo: "Zoé", fetes: ["oceanie-1"], sauvegardeLe: T, derniers: { capitales: { mode: "epingle", terrain: "asie" } },
    chemins: { vus: ["FRA", "ESP"], niveaux: { balade: { parties: 2, etoiles: 5 } }, jour: { date: "2026-12-24", etoiles: 2 }, serie: 4 } });
  e.records = { europe: 70, "epingle-asie": 800 }; e.drapeaux.fetes = [];
  assert.deepEqual(S.lire(S.ecrire(e, T)), { etat: e, date: T });
  assert.deepEqual(S.resume(e), { capitales: 1, drapeaux: 1, trajets: 2 });
  for (const t of ["", "null", "[]", "{}", "bonjour", '{"cap":"sauvegarde","version":1}', S.ecrire(e, T).slice(0, -20), S.ecrire({ version: 9 }, T)]) assert.equal(S.lire(t), null, t);
  const x = "<img src=x onerror=alert(1)>", p = S.lire(S.ecrire({ version: 1, terrain: x, jeu: x, records: { europe: x, [x]: 5 }, pays: { [x]: { niveau: 1 }, constructor: { niveau: 1 }, FRA: { niveau: x, serie: -1, echeance: x }, ESP: null },
    fetes: [x, 3], derniers: { capitales: { mode: x, terrain: "asie" } }, chemins: { vus: [x, 4], niveaux: { balade: { parties: 1, etoiles: x } }, jour: { date: x, etoiles: x }, serie: x }, drapeaux: 4 }, x));
  assert.ok(!JSON.stringify(p).includes("<")); assert.equal(p.etat.terrain, "europe"); assert.equal(p.etat.pays.FRA.niveau, 0);
});
