import { PAYS, PAR_ID, REGIONS } from "./pays.js";
import { FORMES } from "./carte-donnees.js";
import { creerCarte, unionCadres, distanceKm } from "./carte.js";
import * as M from "./moteur.js";

const CLE = "cap-partie";
const $ = (s, r = document) => r.querySelector(s);
const panneau = $("#panneau"), haut = $("#haut");
const carte = creerCarte($("#carte"));
const maintenant = () => Date.now();
const etat = charger();
let region = "ouest", partie = null, minuterie = 0, installation = null;

function charger() {
  try { const e = JSON.parse(localStorage.getItem(CLE)); if (e?.version === 1) return e; } catch {}
  return M.nouvelEtat();
}
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch {} }
const vibrer = (m) => navigator.vibrate?.(m);
const deRegion = (id) => REGIONS.find((r) => r.id === id).pays;
const EUROPE = unionCadres(PAYS.map((p) => p.id));
const colorer = () => carte.colorer(Object.fromEntries(PAYS.map((p) => [p.id, [M.fiche(etat, p.id).niveau, M.terni(etat, p.id, maintenant())]])));
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const CROIX = `<button class="fermer" data-a="quitter" aria-label="Quitter"><svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 4l14 14M18 4L4 18"/></svg></button>`;

function afficher(h, p, actions = {}) {
  haut.innerHTML = h; panneau.innerHTML = `<div class="pile">${p}</div>`; panneau.scrollTop = 0;
  for (const b of document.querySelectorAll("[data-a]")) b.onclick = () => (actions[b.dataset.a] ?? ACTIONS[b.dataset.a])?.(b);
}
const ACTIONS = { quitter: () => history.back(), regions: () => aller(ecranRegions), accueil: () => history.back() };

// Le bouton retour d'Android ramène toujours à l'accueil.
function aller(ecran) {
  if (!history.state?.jeu) history.pushState({ jeu: true }, "");
  ecran();
}
addEventListener("popstate", ecranAccueil);

function arreter() { cancelAnimationFrame(minuterie); clearTimeout(partie?.attente); partie = null; }

function ecranAccueil() {
  arreter(); colorer(); carte.montrer();
  carte.cadrer(EUROPE, [120, 10, 36, 10]);
  const n = [0, 0, 0, 0]; PAYS.forEach((p) => n[M.fiche(etat, p.id).niveau]++);
  const aRaviver = M.ternis(etat, maintenant()).length, connus = M.decouverts(etat).length;
  afficher(`<h1>Cap</h1><p class="bilan-carte">${connus ? `Europe conquise à ${M.conquete(etat)} %` : "L'Europe est à conquérir"}</p>`, `
    <ul class="medailles">
      ${["à trouver", "bronze", "argent", "or"].map((nom, i) => `<li class="${M.NIVEAUX[i]}"><b>${n[i]}</b>${nom}</li>`).join("")}
    </ul>
    <button class="bouton fort" data-a="regions">Conquérir</button>
    <div class="deux">
      <button class="bouton" data-a="chrono" ${connus < M.MIN_CHRONO ? "disabled" : ""}>Chrono<small>${connus < M.MIN_CHRONO ? `Dès ${M.MIN_CHRONO} pays trouvés` : etat.record ? `Record : ${etat.record}` : "60 secondes"}</small></button>
      <button class="bouton" data-a="reviser" ${aRaviver ? "" : "disabled"}>Réviser<small>${aRaviver ? `${aRaviver} pays terni${aRaviver > 1 ? "s" : ""}` : "Aucun pays terni"}</small></button>
    </div>
    ${installation ? `<button class="bouton" data-a="installer">Installer sur le téléphone</button>` : ""}`, {
    chrono: () => aller(lancerChrono),
    reviser: () => aller(() => lancer("revision", M.ternis(etat, maintenant()).slice(0, M.QUESTIONS_PAR_PARTIE))),
    installer: async () => { const i = installation; installation = null; await i.prompt(); ecranAccueil(); },
  });
}

function ecranRegions() {
  arreter(); colorer();
  const ids = deRegion(region).map((p) => p.id);
  carte.montrer({ actifs: ids });
  carte.cadrer(unionCadres(ids), [64, 24, 46, 24]);
  afficher(`<div class="barre">${CROIX}<span>Choisis une région</span></div>`, `
    <div class="regions">${REGIONS.map((r) => {
      const l = deRegion(r.id), tri = [...l].sort((a, b) => M.fiche(etat, b.id).niveau - M.fiche(etat, a.id).niveau);
      return `<button class="region" data-a="choisir" data-id="${r.id}" aria-pressed="${r.id === region}"><span>${r.nom} <small>${l.length} pays</small></span><span>${M.conquete(etat, l)} %</span>
        <span class="cases">${tri.map((p) => `<i class="${M.NIVEAUX[M.fiche(etat, p.id).niveau]}"></i>`).join("")}</span></button>`; }).join("")}</div>
    <button class="bouton fort" data-a="jouer">Jouer 10 questions</button>`, {
    choisir: (b) => { region = b.dataset.id; ecranRegions(); },
    jouer: () => lancer("conquete", deRegion(region)),
  });
}

// Conquête et révision
function lancer(mode, liste) {
  arreter();
  partie = { mode, liste, historique: [], total: mode === "revision" ? liste.length : M.QUESTIONS_PAR_PARTIE,
    depart: Object.fromEntries(liste.map((p) => [p.id, M.fiche(etat, p.id).niveau])) };
  question();
}
const cadreJeu = () => unionCadres(partie.liste.length > 1 ? partie.liste.map((p) => p.id) : PAYS.filter((p) => p.zone === partie.liste[0].zone).map((p) => p.id));
const barre = () => `<div class="barre">${CROIX}<span class="etapes" role="img" aria-label="Question ${Math.min(partie.total, partie.historique.length + 1)} sur ${partie.total}">${
  Array.from({ length: partie.total }, (_, i) => { const h = partie.historique[i];
    return `<i class="${h ? (h.juste ? "juste" : "faux") : i === partie.historique.length ? "ici" : ""}"></i>`; }).join("")}</span></div>`;

function question() {
  const { mode, liste, historique } = partie;
  const p = mode === "revision" ? liste[historique.length] : M.choisirPays(etat, liste, historique, maintenant());
  const type = M.typeQuestion(etat, p.id, mode);
  const actifs = liste.map((x) => x.id);
  colorer();
  carte.cadrer(cadreJeu(), [64, 24, 46, 24]);
  if (type === "choix") {
    const inverse = p.nom !== p.capitale && Math.random() < 0.35;
    carte.montrer({ actifs, cible: inverse ? null : p.id });
    afficher(barre(), blocChoix(p, inverse), { repondre: (b) => {
      const id = b.dataset.id, juste = id === p.id; marquer(b, p.id);
      partie.attente = setTimeout(() => corriger(p, juste, juste ? "" : `Tu as choisi ${inverse ? PAR_ID[id].nom : PAR_ID[id].capitale}.`), 550);
    } });
  } else if (type === "ecrire") {
    carte.montrer({ actifs, cible: p.id });
    afficher(barre(), `<div><p class="consigne">Écris la capitale</p><h2>${p.nom}</h2></div>
      <form class="pile"><input aria-label="Capitale" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
      <div class="deux"><button type="button" class="bouton" data-a="passer">Je ne sais pas</button><button class="bouton fort">Valider</button></div></form>`, {
      passer: () => corriger(p, false, "") });
    const champ = $("input"); champ.focus();
    $("form").onsubmit = (e) => { e.preventDefault();
      const s = champ.value.trim(); if (!s) return champ.focus();
      const v = M.verifierTexte(p.id, s); champ.blur();
      const span = document.createElement("span"); span.textContent = s;
      corriger(p, v !== "faux", v === "exact" ? "" : v === "proche" ? `L'orthographe exacte est ${p.capitale}.` : `Tu as écrit « ${span.innerHTML} ».`); };
  } else {
    let xy = null;
    carte.montrer({ actifs, auToucher: (c) => { xy = c; carte.epingler([{ xy }]); vibrer(8); const b = $("[data-a=valider]"); b.disabled = false; b.textContent = "Valider"; } });
    afficher(barre(), `<div><p class="consigne">Touche la carte, pince pour zoomer</p><h2>Où est ${p.capitale} ?</h2></div>
      <div class="deux"><button class="bouton" data-a="passer">Je ne sais pas</button><button class="bouton fort" data-a="valider" disabled>Place l'épingle</button></div>`, {
      passer: () => corriger(p, false, ""),
      valider: () => { const km = distanceKm(p.id, xy), arrondi = km < 10 ? "moins de 10" : `environ ${Math.round(km / 10) * 10}`;
        corriger(p, km <= M.TOLERANCE_KM, `Ton épingle est à ${arrondi}\u00a0km.`, xy); },
    });
  }
}

const blocChoix = (p, inverse) => `<div><p class="consigne">${inverse ? "C'est la capitale de quel pays ?" : "Quelle est sa capitale ?"}</p><h2>${inverse ? p.capitale : p.nom}</h2></div>
  <div class="choix">${M.propositions(p.id).map((q) => `<button data-a="repondre" data-id="${q.id}">${inverse ? q.nom : q.capitale}</button>`).join("")}</div>`;
function marquer(b, bon) {
  for (const x of document.querySelectorAll(".choix button")) { x.disabled = true; if (x.dataset.id === bon) x.classList.add("juste"); }
  if (b.dataset.id !== bon) b.classList.add("faux");
}

function corriger(p, juste, detail, xy) {
  const { avant, apres } = M.repondre(etat, p.id, juste, partie.mode, maintenant());
  partie.historique.push({ id: p.id, juste }); sauver();
  vibrer(juste ? 25 : [40, 60, 40]);
  const c = FORMES[p.id].cadre, v = FORMES[p.id].xy;
  let cadre = [Math.min(c[0], v[0] - 70), Math.min(c[1], v[1] - 70), Math.max(c[2], v[0] + 70), Math.max(c[3], v[1] + 70)];
  if (xy) cadre = [Math.min(cadre[0], xy[0]), Math.min(cadre[1], xy[1]), Math.max(cadre[2], xy[0]), Math.max(cadre[3], xy[1])];
  carte.montrer({ cible: p.id, pointeurs: [...(xy ? [{ xy }] : []), { xy: v, genre: "capitale", texte: p.capitale }] });
  carte.cadrer(cadre, [80, 40, 56, 40]); colorer();
  const nom = M.NIVEAUX[apres];
  const change = apres > avant ? `${p.nom} passe en ${nom}` : apres < avant ? (apres ? `${p.nom} redescend en ${nom}` : `${p.nom} est à reconquérir`)
    : apres ? `${p.nom} reste en ${nom}` : `${p.nom} reste à trouver`;
  const fini = partie.historique.length >= partie.total;
  afficher(barre(), `<p class="verdict ${juste ? "juste" : "faux"}" role="status">${juste ? "Bien joué." : "Raté."} ${detail}</p>
    <h2 class="serre">${p.capitale}${p.nom === p.capitale ? "" : `, ${p.nom}`}</h2>
    <p>${p.anecdote}</p><p class="niveau ${nom}">${change}</p>
    <button class="bouton fort" data-a="suite">${fini ? "Voir le bilan" : "Question suivante"}</button>`, { suite: fini ? bilan : question });
}

function bilan() {
  const { historique, liste, depart, mode } = partie, justes = historique.filter((h) => h.juste).length;
  carte.montrer({ actifs: liste.map((p) => p.id) }); carte.cadrer(cadreJeu(), [64, 24, 46, 24]); colorer();
  const vus = [...new Set(historique.map((h) => h.id))];
  const rates = new Set(historique.filter((h) => !h.juste).map((h) => h.id));
  const gain = vus.filter((id) => M.fiche(etat, id).niveau > depart[id]).length;
  vus.sort((a, b) => rates.has(b) - rates.has(a));
  afficher(`<div class="barre">${CROIX}<span>Bilan</span></div>`, `
    <div><h2>${pluriel(justes, "bonne réponse").replace("bonne réponses", "bonnes réponses")} sur ${historique.length}</h2>
    <p>${gain ? `${gain} pays ${gain > 1 ? "ont" : "a"} gagné du terrain.` : mode === "revision" ? "Les pays réussis ont retrouvé leur éclat." : "Aucun pays gagné cette fois."}${rates.size ? " Les capitales ratées sont en tête de liste." : ""}</p></div>
    <ul class="liste" style="max-height:30dvh;overflow-y:auto">${vus.map((id) => `<li><span><b>${PAR_ID[id].capitale}</b> ${PAR_ID[id].nom === PAR_ID[id].capitale ? "" : PAR_ID[id].nom}</span><span class="niveau ${M.NIVEAUX[M.fiche(etat, id).niveau]}">${rates.has(id) ? "à revoir" : ["à trouver", "bronze", "argent", "or"][M.fiche(etat, id).niveau]}</span></li>`).join("")}</ul>
    <div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="${mode === "revision" ? "regions" : "rejouer"}">${mode === "revision" ? "Conquérir" : "Rejouer"}</button></div>`, {
    rejouer: () => lancer("conquete", liste) });
}

// Chrono
function lancerChrono() {
  arreter();
  partie = { mode: "chrono", score: 0, combo: 0, meilleur: 0, justes: 0, rates: [], fin: performance.now() + M.DUREE_CHRONO * 1000, dernier: null };
  colorer(); carte.cadrer(EUROPE, [96, 10, 36, 10]);
  haut.innerHTML = `<div class="barre">${CROIX}<span class="temps"><i></i></span><span class="score">0</span></div><p class="combo"></p>`;
  $(".fermer").onclick = ACTIONS.quitter;
  questionChrono();
  const tic = (t) => {
    if (partie?.mode !== "chrono") return;
    const r = Math.max(0, partie.fin - t) / 1000;
    $(".temps i").style.transform = `scaleX(${r / M.DUREE_CHRONO})`;
    $(".temps").classList.toggle("fin", r < 10);
    if (r <= 0) finChrono(); else minuterie = requestAnimationFrame(tic);
  };
  minuterie = requestAnimationFrame(tic);
}
function questionChrono() {
  const l = M.decouverts(etat).filter((p) => p.id !== partie.dernier && p.nom !== p.capitale);
  const p = l[Math.floor(Math.random() * l.length)] ?? M.decouverts(etat)[0]; partie.dernier = p.id;
  const inverse = Math.random() < 0.4;
  carte.montrer({ cible: inverse ? null : p.id });
  panneau.innerHTML = `<div class="pile">${blocChoix(p, inverse)}</div>`;
  for (const b of document.querySelectorAll(".choix button")) b.onclick = () => {
    const juste = b.dataset.id === p.id; marquer(b, p.id);
    if (juste) { partie.combo++; partie.justes++; partie.score += M.pointsCombo(partie.combo); partie.meilleur = Math.max(partie.meilleur, partie.combo); vibrer(15); }
    else { partie.combo = 0; partie.rates.push(p.id); vibrer([40, 60, 40]); }
    $(".score").textContent = partie.score;
    $(".combo").textContent = partie.combo > 1 ? `${partie.combo} d'affilée, +${M.pointsCombo(partie.combo + 1)} à la suivante` : "";
    partie.attente = setTimeout(questionChrono, juste ? 220 : 1100);
  };
}
function finChrono() {
  clearTimeout(partie.attente);
  const { score, justes, meilleur } = partie, rates = [...new Set(partie.rates)], record = score > etat.record;
  if (record) { etat.record = score; sauver(); vibrer([30, 50, 30, 50, 80]); }
  carte.montrer();
  afficher(`<div class="barre">${CROIX}<span>Temps écoulé</span></div>`, `
    <div><h2>${score} points${record ? ", nouveau record" : ""}</h2>
    <p>${pluriel(justes, "capitale")} trouvée${justes > 1 ? "s" : ""}, dont ${meilleur} d'affilée.${record ? "" : ` Record : ${etat.record}.`}</p></div>
    ${rates.length ? `<ul class="liste" style="max-height:30dvh;overflow-y:auto">${rates.map((id) => `<li><b>${PAR_ID[id].capitale}</b><span>${PAR_ID[id].nom}</span></li>`).join("")}</ul>` : ""}
    <div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="chrono">Rejouer</button></div>`, { chrono: lancerChrono });
}

addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installation = e; if (!partie && !history.state?.jeu) ecranAccueil(); });
addEventListener("appinstalled", () => { installation = null; if (!partie && !history.state?.jeu) ecranAccueil(); });
if (history.state?.jeu) history.replaceState(null, "");
ecranAccueil();
document.fonts?.ready.then(() => carte.redessiner());
navigator.storage?.persist?.();
if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js");
