import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../app/moteur.js";
import { PAYS, REGIONS } from "../app/pays.js";
import { FORMES } from "../app/carte-donnees.js";
const T = 1e12;

test("données : 46 pays complets, régions valides", () => {
  assert.equal(PAYS.length, 46);
  assert.deepEqual(REGIONS.map((r) => r.pays.length), [46, 23, 23]);
  for (const p of PAYS) {
    assert.equal(REGIONS.filter((r) => r.pays.includes(p)).length, 2, p.id);
    assert.ok(FORMES[p.id].d && p.anecdote, p.id);
  }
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
});
