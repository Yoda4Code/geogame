import { PAYS, PAR_ID, CONTINENTS, TERRAINS, terrain } from "./pays.js";
import { creerCarte } from "./carte.js";
import * as M from "./moteur.js";
import * as D from "./defis.js";
import * as S from "./sauvegarde.js";
import { creerTrajets } from "./ecran-trajets.js";
import DRAPEAUX from "./drapeaux.js";
import { ANECDOTES, drapeauxProches, JUMEAUX } from "./drapeaux-infos.js";

const CLE = "cap-partie";
const $ = (s, r = document) => r.querySelector(s);
const panneau = $("#panneau"), haut = $("#haut");
const carte = creerCarte($("#carte"));
const maintenant = () => Date.now();
const etat = charger();
/** Progression du jeu choisi : capitales ou drapeaux. */
const J = () => (enDrapeaux() ? etat.drapeaux : etat);
const enDrapeaux = () => etat.jeu === "drapeaux";
const drapeau = (id, classe = "") => `<img class="drapeau ${classe}" src="${DRAPEAUX[id]}" alt="">`;
let partie = null, minuterie = 0, installation = null;

function charger() {
  try { const e = JSON.parse(localStorage.getItem(CLE)); if (e?.version === 1) return M.migrer(e); } catch {}
  return M.nouvelEtat();
}
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch {} }
const vibrer = (m) => navigator.vibrate?.(m);
const ids = (liste) => liste.map((p) => p.id);
const duContinent = (c) => ids(PAYS.filter((p) => p.continent === c));
const MARGES = [64, 24, 46, 24];
const colorer = (options) => carte.colorer(Object.fromEntries(PAYS.map((p) => [p.id, [M.fiche(J(), p.id).niveau, M.terni(J(), p.id, maintenant())]])), options);
let pourDefi = false; // partie lancée depuis « Défier un pote »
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

const medaille = (n) => ["à trouver", "bronze", "argent", "or"][n];
const compter = (liste) => { const n = [0, 0, 0, 0]; liste.forEach((p) => n[M.fiche(J(), p.id).niveau]++); return n; };

const selecteur = () => `<div class="jeux">${[["capitales", "Capitales"], ["drapeaux", "Drapeaux"], ["trajets", "Trajets"]].map(([id, nom]) =>
  `<button data-a="jeu" data-id="${id}" aria-pressed="${id === etat.jeu}">${nom}</button>`).join("")}</div>`;
const UA = navigator.userAgent;
const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(UA);
const DANS_UNE_APPLI = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Snapchat|TikTok|musical_ly|Line\//i.test(UA);
const DEJA_INSTALLE = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const boutonInstaller = () => (!DEJA_INSTALLE && (installation || IOS || ANDROID) ? `<button class="lien" data-a="installer">Installer Cap</button>` : "");
const liens = () => `<div class="liens">${boutonInstaller()}<button class="lien" data-a="sauvegarde">Sauvegarde</button></div>`;
Object.assign(ACTIONS, {
  jeu: (b) => { etat.jeu = b.dataset.id; sauver(); ecranAccueil(); },
  sauvegarde: () => aller(ecranSauvegarde),
  installer: async () => {
    if (!installation) return aller(ecranInstaller);
    const i = installation; installation = null; await i.prompt(); ecranAccueil(); },
});
const boutonsFin = (defi, action, texte) => defi
  ? `<div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="defier">Renvoyer le défi</button></div>`
  : pourDefi ? `<div class="deux"><button class="bouton" data-a="${action}">${texte}</button><button class="bouton fort" data-a="defier">Envoyer le défi</button></div>`
  : `<button class="bouton" data-a="defier">Défier un pote</button><div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="${action}">${texte}</button></div>`;
const trajets = creerTrajets({ carte, etat, sauver, afficher, aller, vibrer, selecteur, croix: CROIX, bas: liens, duel, boutonsFin, ecranEnvoi, globe,
  defier: () => { pourDefi = true; },
  partager: (texte, b) => partager(`${texte}\n${adresse()}#jour`, b),
  debuter: () => { arreter(); partie = { mode: "trajet" }; } });

/** Marche à suivre quand le navigateur ne propose pas l'installation lui-même. */
function ecranInstaller() {
  const etapes = DANS_UNE_APPLI
    ? [`Touche le menu de cette page (⋮ ou …), puis « Ouvrir dans ${IOS ? "Safari" : "Chrome"} » ou « Ouvrir dans le navigateur ».`, "Touche à nouveau « Installer Cap »."]
    : IOS ? ["Touche le bouton Partager : un carré avec une flèche vers le haut. Il est parfois rangé dans le menu … du navigateur.", "Fais défiler et touche « Sur l'écran d'accueil ».", "Touche « Ajouter »."]
      : ["Ouvre cette page dans Chrome, si ce n'est pas déjà fait.", "Touche le menu ⋮ en haut à droite.", "Touche « Ajouter à l'écran d'accueil » ou « Installer l'application »."];
  afficher(`<div class="barre">${CROIX}<span>Installer Cap</span></div>`, `<h2>${DANS_UNE_APPLI ? "Ouvre d'abord le vrai navigateur" : "Ajoute Cap à ton écran d'accueil"}</h2>
    <ol class="etapes-installation">${etapes.map((e) => `<li>${e}</li>`).join("")}</ol>
    <p class="consigne">Si Cap est déjà installé, ouvre-le depuis son icône.</p>
    <div class="deux"><button class="bouton" data-a="copier">Copier le lien</button><button class="bouton fort" data-a="accueil">Compris</button></div>`, {
    copier: async (b) => { try { await navigator.clipboard.writeText(location.origin + location.pathname); b.textContent = "Lien copié"; } catch { b.textContent = location.host + location.pathname; } },
  });
}
// iPhone : le clavier recouvre la page au lieu de la réduire, on ajuste donc la hauteur nous-mêmes.
if (IOS && window.visualViewport) visualViewport.addEventListener("resize", () => { document.body.style.height = `${visualViewport.height}px`; scrollTo(0, 0); });

const REGARD = { europe: [15, 48], afrique: [18, 3], asie: [88, 30], amerique: [-80, 12], oceanie: [150, -22], monde: [15, 25] };
/** Le globe de l'accueil : on le fait tourner, on touche un pays pour ouvrir sa fiche. */
function globe(pays = null) {
  carte.montrer({ carte: "globe", vers: REGARD[terrain(etat.terrain).carte], pays, cible: pays, marges: [pays ? 64 : 104, 0, 34, 0], auToucher: (id) => aller(() => fichePays(id)) });
}

const NOMS_MODES = { conquete: "Conquête", epingle: "Épingle", chrono: "Chrono" };
function ecranAccueil() {
  arreter(); pourDefi = false;
  if (etat.jeu === "trajets") return trajets.accueil();
  colorer(); globe();
  const n = compter(PAYS), aRaviver = M.ternis(J(), maintenant()).length, dernier = etat.derniers[etat.jeu];
  afficher(`<h1>Cap</h1><p class="bilan-carte">${n[0] < PAYS.length ? `Monde conquis à ${M.conquete(J())} %` : enDrapeaux() ? "Tous les drapeaux sont à conquérir" : "Le monde est à conquérir"}</p>`, `
    ${selecteur()}
    <ul class="medailles">
      ${n.map((x, i) => `<li class="${M.NIVEAUX[i]}"><b>${x}</b>${medaille(i)}</li>`).join("")}
    </ul>
    ${dernier ? `<button class="bouton fort" data-a="continuer">Continuer<small>${NOMS_MODES[dernier.mode]} : ${terrain(dernier.terrain).nom}</small></button>` : `<button class="bouton fort" data-a="regions">Jouer</button>`}
    <div class="${dernier ? "modes" : "deux"}">
      ${dernier ? `<button class="bouton" data-a="regions">Terrains<small>Choisir</small></button>` : ""}
      <button class="bouton" data-a="reviser" ${aRaviver ? "" : "disabled"}>Réviser<small>${aRaviver ? `${aRaviver} terni${aRaviver > 1 ? "s" : ""}` : "Rien à revoir"}</small></button>
      <button class="bouton" data-a="defi">Défier<small>Un pote</small></button>
    </div>
    ${liens()}`, {
    continuer: () => aller(() => {
      const t = terrain(dernier.terrain);
      if (dernier.mode === "epingle") return lancer("epingle", M.choixEpingle(J(), t.pays), t);
      if (dernier.mode === "chrono" && M.decouverts(J(), t.pays).length >= M.MIN_CHRONO) return lancerChrono(t);
      lancer("conquete", t.pays, t);
    }),
    defi: () => { pourDefi = true; aller(ecranRegions); },
    reviser: () => aller(() => lancer("revision", M.ternis(J(), maintenant()).slice(0, M.QUESTIONS_PAR_PARTIE))),
  });
}

/** Fiche d'un pays touché sur le globe. Ce qui n'est pas encore trouvé reste caché. */
function fichePays(id) {
  const p = PAR_ID[id], cap = M.fiche(etat, id).niveau, dra = M.fiche(etat.drapeaux, id).niveau, t = terrain(p.continent);
  globe(id);
  const ligne = (nom, valeur, n) => `<li><span>${nom}<br><b>${n ? valeur : "Pas encore trouvé" + (nom === "Capitale" ? "e" : "")}</b></span><span class="niveau ${M.NIVEAUX[n]}">${medaille(n)}</span></li>`;
  afficher(`<div class="barre">${CROIX}<span>${t.nom}</span></div>`, `
    <div class="fiche">${dra ? drapeau(id) : `<span class="drapeau cache" role="img" aria-label="Drapeau à trouver">?</span>`}<h2>${p.nom}</h2></div>
    <ul class="liste">${ligne("Capitale", p.capitale, cap)}${ligne("Drapeau", "Trouvé", dra)}</ul>
    ${cap ? `<p>${p.anecdote}</p>` : ""}
    <button class="bouton fort" data-a="ici">Jouer ici<small>${t.nom}</small></button>`, {
    ici: () => { if (etat.jeu === "trajets") etat.jeu = "capitales"; etat.terrain = t.id; sauver(); ecranRegions(); } });
}

/** Fête quand ce pays était le dernier de son continent à atteindre ce niveau, une seule fois. */
function feteAFaire(p, atteint) {
  const n = Math.min(...PAYS.filter((q) => q.continent === p.continent).map((q) => M.fiche(J(), q.id).niveau)), faites = (J().fetes ??= []);
  if (n !== atteint || faites.includes(`${p.continent}-${n}`)) return null;
  for (let i = 1; i <= n; i++) if (!faites.includes(`${p.continent}-${i}`)) faites.push(`${p.continent}-${i}`);
  sauver();
  return n;
}
function ecranFete(p, n, suite) {
  const t = terrain(p.continent), sujet = enDrapeaux() ? "drapeaux" : "capitales";
  colorer(); carte.montrer({ carte: p.continent, cadre: ids(t.pays), marges: MARGES }); carte.vague(ids(t.pays), p.id, p.continent);
  vibrer([40, 60, 40, 60, 40, 60, 160]);
  afficher("", `<h2 class="fete">${t.nom} en ${M.NIVEAUX[n]} !</h2>
    <p>${[`Tu as trouvé les ${t.pays.length} ${sujet}. Prochaine étape : l'argent.`, `Les ${t.pays.length} ${sujet} sont au moins en argent. Il reste l'or.`, `Les ${t.pays.length} ${sujet} sont en or. Tu peux difficilement faire mieux.`][n - 1]}</p>
    <div class="deux"><button class="bouton" data-a="partager">Partager</button><button class="bouton fort" data-a="suite">Continuer</button></div>`, {
    suite, partager: (b) => partager(`${t.nom} en ${M.NIVEAUX[n]} sur Cap : ${t.pays.length} ${sujet} ! Et toi ?\n${adresse()}`, b) });
}

// Jusqu'à 60 pays, une case par pays ; au-delà, une part par niveau.
function cases(liste) {
  const n = compter(liste), ordre = [3, 2, 1, 0];
  if (liste.length > 60) return ordre.filter((i) => n[i]).map((i) => `<i class="${M.NIVEAUX[i]}" style="flex-grow:${n[i]}"></i>`).join("");
  return ordre.map((i) => `<i class="${M.NIVEAUX[i]}"></i>`.repeat(n[i])).join("");
}

function ecranRegions() {
  arreter(); colorer();
  const t = terrain(etat.terrain), connus = M.decouverts(J(), t.pays).length, record = J().records[t.id];
  carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES });
  const choisir = (id) => { etat.terrain = id; sauver(); ecranRegions(); };
  afficher(`<div class="barre">${CROIX}<span>${pourDefi ? "Défi : choisis le terrain" : `${enDrapeaux() ? "Drapeaux" : "Capitales"} : où veux-tu jouer ?`}</span></div>`, `
    <div class="continents">${[["monde", "Monde"], ...Object.entries(CONTINENTS).map(([id, c]) => [id, c.nom])].map(([id, nom]) =>
      `<button data-a="continent" data-id="${id}" aria-pressed="${id === t.carte}">${nom}</button>`).join("")}</div>
    <div class="regions">${TERRAINS.filter((r) => r.carte === t.carte).map((r) =>
      `<button class="region" data-a="choisir" data-id="${r.id}" aria-pressed="${r === t}"><span>${r.nom} <small>${r.pays.length} pays</small></span><span>${M.conquete(J(), r.pays)} %</span>
        <span class="cases">${cases(r.pays)}</span></button>`).join("")}</div>
    <div class="${enDrapeaux() ? "deux" : "modes"}">
      <button class="bouton" data-a="chrono" ${connus < M.MIN_CHRONO ? "disabled" : ""}>Chrono<small>${connus < M.MIN_CHRONO ? `Dès ${M.MIN_CHRONO} pays` : record ? `Record : ${record}` : "60 secondes"}</small></button>
      ${enDrapeaux() ? "" : `<button class="bouton" data-a="epingle">Épingle<small>${J().records[`epingle-${t.id}`] ? `Record : ${J().records[`epingle-${t.id}`]}` : "Sans risque"}</small></button>`}
      <button class="bouton fort" data-a="jouer">Conquérir<small>10 questions</small></button>
    </div>`, {
    continent: (b) => choisir(b.dataset.id), // chaque continent a un terrain du même nom
    choisir: (b) => choisir(b.dataset.id),
    chrono: () => lancerChrono(t),
    epingle: () => lancer("epingle", M.choixEpingle(J(), t.pays), t),
    jouer: () => lancer("conquete", t.pays, t),
  });
}

// Conquête et révision
function lancer(mode, liste, t = terrain("monde"), defi = null) {
  arreter();
  partie = { mode, liste, terrain: t, defi, score: 0, temps: 0, posees: [], historique: [], total: mode !== "conquete" ? liste.length : M.QUESTIONS_PAR_PARTIE,
    depart: Object.fromEntries(liste.map((p) => [p.id, M.fiche(J(), p.id).niveau])) };
  if (!defi && mode !== "revision") { etat.derniers[etat.jeu] = { mode, terrain: t.id }; sauver(); }
  question();
}
/** Sur un terrain mondial, on montre le continent du pays, sauf quand cela donnerait la réponse. */
function scene(p, secret) {
  const t = partie.terrain;
  if (t.carte !== "monde") return { carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES };
  if (secret) return { carte: "monde", cadre: ids(PAYS), marges: MARGES };
  return { carte: p.continent, actifs: duContinent(p.continent), cadre: duContinent(p.continent), marges: MARGES };
}
const barre = () => `<div class="barre">${CROIX}<span class="etapes" role="img" aria-label="Question ${Math.min(partie.total, partie.historique.length + 1)} sur ${partie.total}">${
  Array.from({ length: partie.total }, (_, i) => { const h = partie.historique[i];
    return `<i class="${h ? (h.juste ? "juste" : "faux") : i === partie.historique.length ? "ici" : ""}"></i>`; }).join("")}</span></div>`;

/** Question complète, pour pouvoir la reposer à l'identique dans un défi.
 *  Capitales : 0 choix, 1 choix inversé, 2 écrire, 3 placer. Drapeaux : 0 nommer, 1 trouver, 2 écrire. */
function poser(p, type) {
  if (enDrapeaux()) return type === "placer" ? { code: 2, id: p.id } : { code: type === "ecrire" ? 1 : 0, id: p.id, choix: ids(M.propositionsDrapeau(p.id)) };
  if (type !== "choix") return { code: type === "ecrire" ? 2 : 3, id: p.id };
  return { code: p.nom !== p.capitale && Math.random() < 0.35 ? 1 : 0, id: p.id, choix: ids(M.propositions(p.id)) };
}
function arreterTemps() { if (partie?.t0 != null) { partie.temps += performance.now() - partie.t0; partie.t0 = null; } }

function question() {
  const { mode, liste, historique } = partie;
  const imposee = partie.defi?.questions[historique.length];
  const p = imposee ? PAR_ID[imposee.id] : mode !== "conquete" ? liste[historique.length] : M.choisirPays(J(), liste, historique, maintenant());
  const q = imposee ?? poser(p, mode === "epingle" ? "placer" : M.typeQuestion(J(), p.id, mode));
  partie.posees.push(q); partie.t0 = performance.now();
  colorer();
  if (enDrapeaux()) return questionDrapeau(p, q);
  const type = ["choix", "choix", "ecrire", "placer"][q.code];
  if (type === "choix") {
    const inverse = q.code === 1;
    carte.montrer({ ...scene(p, inverse), cible: inverse ? null : p.id });
    afficher(barre(), blocChoix(p, inverse, q.choix), { repondre: (b) => {
      const id = b.dataset.id, juste = id === p.id; marquer(b, p.id);
      partie.attente = setTimeout(() => corriger(p, juste, juste ? "" : `Tu as choisi ${inverse ? PAR_ID[id].nom : PAR_ID[id].capitale}.`), 550);
    } });
  } else if (type === "ecrire") {
    carte.montrer({ ...scene(p), cible: p.id });
    ecrire(p, `<div><p class="consigne">Écris la capitale</p><h2>${p.nom}</h2></div>`, "Capitale", (s) => {
      const v = M.verifierTexte(p.id, s);
      return [v !== "faux", v === "proche" ? `L'orthographe exacte est ${p.capitale}.` : ""];
    });
  } else {
    let xy = null;
    carte.montrer({ ...scene(p), auToucher: (c) => { xy = c; carte.epingler([{ xy }]); vibrer(8); const b = $("[data-a=valider]"); b.disabled = false; b.textContent = "Valider"; } });
    afficher(barre(), `<div><p class="consigne">Touche la carte, pince pour zoomer</p><h2>Où est ${p.capitale} ?</h2></div>
      <div class="deux"><button class="bouton" data-a="passer">Je ne sais pas</button><button class="bouton fort" data-a="valider" disabled>Place l'épingle</button></div>`, {
      passer: () => corriger(p, false, ""),
      valider: () => { const km = carte.distance(p.id, xy), arrondi = km < 10 ? "moins de 10" : `environ ${(Math.round(km / 10) * 10).toLocaleString("fr-FR")}`;
        corriger(p, km <= CONTINENTS[p.continent].tolerance, `Ton épingle est à ${arrondi}\u00a0km.`, xy); },
    });
  }
}

// Bronze : nommer le drapeau parmi 4. Argent : retrouver le drapeau parmi 4. Or : écrire le pays.
function questionDrapeau(p, q) {
  const trouver = q.code === 1;
  carte.montrer({ ...scene(p, !trouver), cible: trouver ? p.id : null });
  if (q.code === 2) {
    ecrire(p, `<div><p class="consigne">À quel pays est ce drapeau ?</p></div>${drapeau(p.id, "grand")}`, "Pays", (s) => {
      const v = M.verifierNom(p.id, s);
      return [v !== "faux", v === "jumeau" ? `${PAR_ID[JUMEAUX[p.id]].nom} a presque le même drapeau : on l'accepte.` : v === "proche" ? `L'orthographe exacte est ${p.nom}.` : ""];
    });
    return;
  }
  afficher(barre(), blocDrapeau(p, trouver, q.choix), { repondre: (b) => {
    const id = b.dataset.id, juste = id === p.id; marquer(b, p.id);
    partie.attente = setTimeout(() => corriger(p, juste, juste ? "" : trouver ? `Tu as choisi le drapeau d'un autre pays : ${PAR_ID[id].nom}.` : `Tu as choisi ${PAR_ID[id].nom}.`), 550);
  } });
}
const blocDrapeau = (p, trouver, choix) => {
  const l = choix.map((id) => PAR_ID[id]);
  return trouver
    ? `<div><p class="consigne">Quel est son drapeau ?</p><h2>${p.nom}</h2></div>
      <div class="choix images">${l.map((q, i) => `<button data-a="repondre" data-id="${q.id}" aria-label="Drapeau ${i + 1}">${drapeau(q.id)}</button>`).join("")}</div>`
    : `<p class="consigne">À quel pays est ce drapeau ?</p>${drapeau(p.id, "grand")}
      <div class="choix">${l.map((q) => `<button data-a="repondre" data-id="${q.id}">${q.nom}</button>`).join("")}</div>`;
};

function ecrire(p, titre, label, verifier) {
  afficher(barre(), `${titre}
      <form class="pile"><input aria-label="${label}" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">
      <div class="deux"><button type="button" class="bouton" data-a="passer">Je ne sais pas</button><button class="bouton fort">Valider</button></div></form>`, {
    passer: () => corriger(p, false, "") });
  const champ = $("input"); champ.focus();
  $("form").onsubmit = (e) => { e.preventDefault();
    const s = champ.value.trim(); if (!s) return champ.focus();
    const [juste, detail] = verifier(s); champ.blur();
    const span = document.createElement("span"); span.textContent = s;
    corriger(p, juste, juste ? detail : `Tu as écrit « ${span.innerHTML} ».`); };
}

const blocChoix = (p, inverse, choix) => `<div><p class="consigne">${inverse ? "C'est la capitale de quel pays ?" : "Quelle est sa capitale ?"}</p><h2>${inverse ? p.capitale : p.nom}</h2></div>
  <div class="choix">${choix.map((id) => PAR_ID[id]).map((q) => `<button data-a="repondre" data-id="${q.id}">${inverse ? q.nom : q.capitale}</button>`).join("")}</div>`;
function marquer(b, bon) {
  arreterTemps();
  for (const x of document.querySelectorAll(".choix button")) { x.disabled = true; if (x.dataset.id === bon) x.classList.add("juste"); }
  if (b.dataset.id !== bon) b.classList.add("faux");
}

function corriger(p, juste, detail, xy) {
  arreterTemps();
  const epingle = partie.mode === "epingle", libre = epingle || partie.defi, { tolerance, contexte } = CONTINENTS[p.continent];
  const points = epingle && xy ? M.pointsEpingle(carte.distance(p.id, xy), tolerance) : 0;
  partie.score += points;
  const n = M.fiche(J(), p.id).niveau; // ni l'épingle libre ni les défis ne changent les niveaux
  const { avant, apres } = libre ? { avant: n, apres: n } : M.repondre(J(), p.id, juste, partie.mode, maintenant());
  partie.historique.push({ id: p.id, juste, points }); sauver();
  vibrer(juste ? 25 : [40, 60, 40]);
  carte.montrer({ carte: p.continent, cible: p.id, marges: [80, 40, 56, 40], cadre: { pays: p.id, xy, contexte },
    pointeurs: [...(xy ? [{ xy }] : []), { pays: p.id, genre: enDrapeaux() ? "nom" : "capitale", texte: enDrapeaux() ? p.nom : p.capitale }] });
  colorer({ onde: apres > avant ? p.id : null });
  if (apres === 3 && avant === 2) vibrer([25, 60, 25, 60, 120]);
  const fete = apres > avant ? feteAFaire(p, apres) : null;
  const nom = M.NIVEAUX[apres];
  const change = apres > avant ? `${p.nom} passe en ${nom}` : apres < avant ? (apres ? `${p.nom} redescend en ${nom}` : `${p.nom} est à reconquérir`)
    : apres ? `${p.nom} reste en ${nom}` : `${p.nom} reste à trouver`;
  const fini = partie.historique.length >= partie.total;
  afficher(barre(), `<p class="verdict ${juste ? "juste" : "faux"}" role="status">${epingle ? `${points} point${points > 1 ? "s" : ""}.` : juste ? "Bien joué." : "Raté."} ${detail}</p>
    ${enDrapeaux() ? ficheDrapeau(p) : `<h2 class="serre">${p.capitale}${p.nom === p.capitale ? "" : `, ${p.nom}`}</h2>
    <p>${p.anecdote}</p>`}${epingle ? `<p><b>Score : ${partie.score}</b> sur ${partie.historique.length * 100}</p>` : libre ? "" : `<p class="niveau ${nom}">${change}</p>`}
    <button class="bouton fort" data-a="suite">${fini ? "Voir le bilan" : "Question suivante"}</button>`, {
    suite: () => { const suite = !fini ? question : epingle ? bilanEpingle : bilan; if (fete) ecranFete(p, fete, suite); else suite(); } });
}

function ficheDrapeau(p) {
  const l = [JUMEAUX[p.id], ...drapeauxProches(p.id)].filter(Boolean).slice(0, 3);
  return `<div class="fiche">${drapeau(p.id)}<h2>${p.nom}</h2></div>
    ${ANECDOTES[p.id] ? `<p>${ANECDOTES[p.id]}</p>` : ""}
    ${l.length ? `<div><p class="consigne">À ne pas confondre avec</p><div class="proches">${l.map((id) => `<span>${drapeau(id)}${PAR_ID[id].nom}</span>`).join("")}</div></div>` : ""}`;
}

function bilanEpingle() {
  const { historique, score, terrain: t, defi } = partie, cle = `epingle-${t.id}`, ancien = J().records[cle] ?? 0, record = score > ancien;
  if (record) { J().records[cle] = score; sauver(); vibrer([30, 50, 30, 50, 80]); }
  carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES });
  afficher(`<div class="barre">${CROIX}<span>Bilan</span></div>`, `
    <div><h2>${score} points${record ? ", nouveau record" : ""}</h2><p>Sur ${historique.length * 100} possibles.${record ? "" : ` Record : ${ancien}.`}</p></div>
    ${duel(defi, [score])}
    <ul class="liste" style="max-height:26dvh;overflow-y:auto">${[...historique].sort((a, b) => a.points - b.points).map((h) =>
      `<li><span><b>${PAR_ID[h.id].capitale}</b> ${PAR_ID[h.id].nom === PAR_ID[h.id].capitale ? "" : PAR_ID[h.id].nom}</span><span>${h.points}</span></li>`).join("")}</ul>
    ${boutonsFin(defi, "rejouer", "Rejouer")}`, {
    defier: () => ecranEnvoi({ genre: "e", jeu: etat.jeu, terrain: t.id, questions: partie.posees, resultat: [score] }),
    rejouer: () => lancer("epingle", M.choixEpingle(J(), t.pays), t) });
}

/** Résultat face à l'adversaire, à la fin d'un défi. */
function duel(defi, moi) {
  if (!defi) return "";
  const c = D.comparer(defi.genre, moi, defi.resultat), lui = D.echapper(defi.pseudo || "Ton pote");
  return `<div class="duel ${c > 0 ? "gagne" : ""}"><b>${c > 0 ? "Défi gagné !" : c < 0 ? `${lui} garde l'avantage.` : "Égalité parfaite !"}</b>
    <span>Toi</span><span>${D.dire(defi, moi)}</span><span>${lui}</span><span>${D.dire(defi, defi.resultat)}</span></div>`;
}

// Sauvegarde : un fichier à garder ailleurs que sur ce téléphone.
const leJour = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
function fichierSauvegarde() {
  const t = maintenant(), d = new Date(t), n = (x) => String(x).padStart(2, "0");
  // .txt : le partage d'Android refuse les fichiers .json
  return { t, fichier: new File([S.ecrire(etat, t)], `cap-sauvegarde-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}.txt`, { type: "text/plain" }) };
}
function ecranSauvegarde(message = "") {
  arreter();
  const r = S.resume(etat), vide = !r.capitales && !r.drapeaux && !r.trajets;
  const partage = !!navigator.canShare?.({ files: [new File(["x"], "x.txt", { type: "text/plain" })] });
  const fait = (t) => { etat.sauvegardeLe = t; sauver(); };
  afficher(`<div class="barre">${CROIX}<span>Sauvegarde</span></div>`, `<h2>Garde ta progression</h2>
    <p>${vide ? "Tu n'as encore rien à sauvegarder. Si tu as déjà un fichier, tu peux le restaurer ici." : "Elle n'existe que sur ce téléphone. Mets une copie dans tes mails, ton Drive ou une conversation."}</p>
    ${vide ? "" : `<p class="consigne" id="etat-sauvegarde">${etat.sauvegardeLe ? `Dernière sauvegarde : ${leJour(etat.sauvegardeLe)}` : "Aucune sauvegarde pour l'instant"}</p>
    ${partage ? `<button class="bouton fort" data-a="envoyer">Envoyer le fichier</button>` : ""}
    ${partage && IOS ? "" : `<button class="bouton ${partage ? "" : "fort"}" data-a="telecharger">Enregistrer sur l'appareil</button>`}`}
    <button class="bouton ${vide ? "fort" : ""}" data-a="restaurer">Restaurer un fichier</button>
    <p class="erreur" role="alert">${message}</p>
    <input type="file" accept=".txt,.json,text/plain,application/json" hidden>`, {
    envoyer: async () => {
      const { t, fichier } = fichierSauvegarde();
      try { await navigator.share({ files: [fichier] }); fait(t); if ($("#etat-sauvegarde")) $("#etat-sauvegarde").textContent = "Fichier envoyé"; }
      catch (e) { if (e.name !== "AbortError" && $(".erreur")) $(".erreur").textContent = "L'envoi n'a pas marché. Essaie d'enregistrer le fichier sur l'appareil."; }
    },
    telecharger: () => {
      const { t, fichier } = fichierSauvegarde(), a = document.createElement("a");
      a.href = URL.createObjectURL(fichier); a.download = fichier.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      fait(t); $("#etat-sauvegarde").textContent = "Fichier créé, cherche-le dans tes téléchargements";
    },
    restaurer: () => $("input[type=file]").click(),
  });
  $("input[type=file]").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    let lu = null;
    try { if (f.size < 1e6) lu = S.lire(await f.text()); } catch {}
    if (!history.state?.jeu) return; // l'écran a été quitté entre-temps
    if (lu) ecranRestaurer(lu); else ecranSauvegarde("Ce fichier n'est pas une sauvegarde de Cap. Choisis celui qui commence par cap-sauvegarde.");
  };
}
/** Remplace la progression en mémoire et sur le téléphone. Rend false si l'écriture échoue. */
function remplacer(nouveau) {
  try { localStorage.setItem(CLE, JSON.stringify(nouveau)); } catch { return false; }
  for (const k of Object.keys(etat)) delete etat[k];
  Object.assign(etat, structuredClone(nouveau));
  return true;
}
function ecranRestaurer({ etat: nouveau, date }) {
  const a = S.resume(etat), b = S.resume(nouveau), ancien = structuredClone(etat);
  const ligne = (nom, k) => `<tr><td>${nom}</td><td>${a[k]}</td><td>${b[k]}</td></tr>`;
  afficher(`<div class="barre">${CROIX}<span>Restaurer</span></div>`, `<h2>Remplacer ta progression ?</h2>
    <table class="comparaison"><tr><td></td><th>Ici</th><th>${date ? `Fichier, ${new Date(date).toLocaleDateString("fr-FR")}` : "Fichier"}</th></tr>
    ${ligne("Capitales", "capitales")}${ligne("Drapeaux", "drapeaux")}${ligne("Pays traversés", "trajets")}</table>
    <p>La progression du fichier prendra la place de celle de ce téléphone.</p>
    <p class="erreur" role="alert"></p>
    <div class="deux"><button class="bouton" data-a="non">Annuler</button><button class="bouton fort" data-a="oui">Remplacer</button></div>`, {
    non: () => ecranSauvegarde(),
    oui: () => {
      if (!remplacer(nouveau)) { $(".erreur").textContent = "Impossible d'enregistrer sur ce téléphone. Rien n'a été changé."; return; }
      colorer();
      afficher(`<div class="barre">${CROIX}<span>Sauvegarde</span></div>`, `<h2>Progression restaurée</h2><p>Tu reprends là où ce fichier s'était arrêté.</p>
        <div class="deux"><button class="bouton" data-a="annuler">Annuler</button><button class="bouton fort" data-a="accueil">Accueil</button></div>`, {
        annuler: () => { remplacer(ancien); colorer(); ecranSauvegarde(); } });
    },
  });
}

const adresse = () => location.origin + location.pathname.replace(/index\.html$/, "");
async function copier(texte, b) {
  try { await navigator.clipboard.writeText(texte); b.textContent = "Copié"; } catch { b.textContent = "Copie impossible"; }
}
/** Ouvre le partage du téléphone, ou copie si ce n'est pas possible. */
async function partager(texte, b) {
  if (!navigator.share) return copier(texte, b);
  try { await navigator.share({ text: texte }); } catch (e) { if (e.name !== "AbortError") copier(texte, b); }
}

function ecranEnvoi(d) {
  arreter();
  afficher(`<div class="barre">${CROIX}<span>Défier un pote</span></div>`, `
    <div><p class="consigne">${D.titre(d)}</p><h2>À battre : ${D.dire(d, d.resultat)}</h2></div>
    <p>Ton pote jouera exactement la même partie. Le lien contient ton score et ton prénom, rien d'autre sur toi.</p>
    <label class="champ">Ton prénom ou pseudo<input maxlength="20" autocomplete="given-name" enterkeyhint="done"></label>
    <div class="deux"><button class="bouton" data-a="copier">Copier le lien</button><button class="bouton fort" data-a="envoyer">Envoyer</button></div>`, {
    copier: (b) => copier(message(), b), envoyer: (b) => partager(message(), b) });
  const champ = $("input"); champ.value = etat.pseudo ?? "";
  const message = () => {
    d.pseudo = etat.pseudo = D.nettoyerPseudo(champ.value); sauver();
    return `Je te défie à Cap sur ${D.nomJeu(d)} ! ${D.titre(d)}. À battre : ${D.dire(d, d.resultat)}.\n${adresse()}#defi=${D.encoder(d)}`;
  };
}

function ecranDefi(d) {
  arreter(); pourDefi = false; etat.jeu = d.jeu; sauver();
  const lui = D.echapper(d.pseudo || "Un pote"), t = terrain(d.terrain);
  if (d.genre === "t") carte.montrer({ carte: "monde", cadre: ids(PAYS), marges: MARGES });
  else { colorer(); carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES }); }
  const regle = { q: "Les mêmes questions, dans le même ordre. En cas d'égalité, le plus rapide gagne.", e: "Les mêmes capitales à placer sur la carte.",
    c: "Le même chrono de 60 secondes, avec les mêmes questions.", t: "Le même départ et la même arrivée. Le trajet le plus court gagne." }[d.genre];
  afficher(`<div class="barre">${CROIX}<span>Défi sur ${D.nomJeu(d)}</span></div>`, `
    <div><h2>${lui} te défie !</h2><p>${D.titre(d)}</p></div>
    <p class="bilan-defi">À battre : ${D.dire(d, d.resultat)}</p><p class="consigne">${regle}</p>
    <button class="bouton fort" data-a="relever">Relever le défi</button>`, { relever: () => {
    if (d.genre === "t") trajets.defi(d);
    else if (d.genre === "c") lancerChrono(t, d);
    else lancer(d.genre === "e" ? "epingle" : "defi", d.questions.map((q) => PAR_ID[q.id]), t, d);
  } });
}

/** Ouvre un lien #defi=… ou #jour, puis nettoie l'adresse. */
function lireLien() {
  const h = location.hash;
  if (!h) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  if (h === "#jour") { etat.jeu = "trajets"; sauver(); return ecranAccueil(); }
  if (!h.startsWith("#defi=")) return;
  const d = D.decoder(h.slice(6));
  if (d) return aller(() => ecranDefi(d));
  aller(() => afficher(`<div class="barre">${CROIX}<span>Défi</span></div>`, `<h2>Ce lien de défi ne marche pas</h2>
    <p>Il a peut-être été coupé en route. Demande à ton pote de le renvoyer, ou relance Cap pour avoir la dernière version.</p>
    <button class="bouton fort" data-a="accueil">Accueil</button>`));
}
addEventListener("hashchange", lireLien);

const intitule = (id) => enDrapeaux() ? `<span class="ligne">${drapeau(id)}<b>${PAR_ID[id].nom}</b></span>`
  : `<span><b>${PAR_ID[id].capitale}</b> ${PAR_ID[id].nom === PAR_ID[id].capitale ? "" : PAR_ID[id].nom}</span>`;

function bilan() {
  const { historique, liste, depart, mode, defi } = partie, justes = historique.filter((h) => h.juste).length;
  const t = partie.terrain, resultat = [justes, Math.round(partie.temps / 100)];
  carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES }); colorer();
  const vus = [...new Set(historique.map((h) => h.id))];
  const rates = new Set(historique.filter((h) => !h.juste).map((h) => h.id));
  const gain = vus.filter((id) => M.fiche(J(), id).niveau > depart[id]).length;
  vus.sort((a, b) => rates.has(b) - rates.has(a));
  afficher(`<div class="barre">${CROIX}<span>Bilan</span></div>`, `
    <div><h2>${pluriel(justes, "bonne réponse").replace("bonne réponses", "bonnes réponses")} sur ${historique.length}</h2>
    ${defi ? "" : `<p>${gain ? `${gain} pays ${gain > 1 ? "ont" : "a"} gagné du terrain.` : mode === "revision" ? "Les pays réussis ont retrouvé leur éclat." : "Aucun pays gagné cette fois."}${rates.size ? ` ${enDrapeaux() ? "Les drapeaux ratés" : "Les capitales ratées"} sont en tête de liste.` : ""}</p>`}</div>
    ${duel(defi, resultat)}
    <ul class="liste" style="max-height:26dvh;overflow-y:auto">${vus.map((id) => `<li>${intitule(id)}<span class="${defi ? "" : `niveau ${M.NIVEAUX[M.fiche(J(), id).niveau]}`}">${rates.has(id) ? "à revoir" : defi ? "" : medaille(M.fiche(J(), id).niveau)}</span></li>`).join("")}</ul>
    ${mode === "revision" ? `<div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="regions">Conquérir</button></div>` : boutonsFin(defi, "rejouer", "Rejouer")}`, {
    defier: () => ecranEnvoi({ genre: "q", jeu: etat.jeu, terrain: t.id, questions: partie.posees, resultat }),
    rejouer: () => lancer("conquete", liste, t) });
}

// Chrono
function lancerChrono(t, defi = null) {
  arreter();
  const graine = defi?.graine ?? Math.floor(Math.random() * 2 ** 32);
  partie = { mode: "chrono", terrain: t, defi, graine, alea: D.hasard(graine), pool: defi?.pays ?? M.decouverts(J(), t.pays), score: 0, combo: 0, meilleur: 0, justes: 0, rates: [], fin: performance.now() + M.DUREE_CHRONO * 1000, dernier: null };
  if (!defi) { etat.derniers[etat.jeu] = { mode: "chrono", terrain: t.id }; sauver(); }
  colorer();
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
  const t = partie.terrain, { alea, pool: connus } = partie, l = connus.filter((p) => p.id !== partie.dernier && (enDrapeaux() || p.nom !== p.capitale));
  const p = l[Math.floor(alea() * l.length)] ?? connus[0]; partie.dernier = p.id;
  const inverse = alea() < 0.4, cacher = enDrapeaux() ? !inverse : inverse;
  carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: [96, 10, 36, 10], cible: cacher ? null : p.id });
  panneau.innerHTML = `<div class="pile">${enDrapeaux() ? blocDrapeau(p, inverse, ids(M.propositionsDrapeau(p.id, alea))) : blocChoix(p, inverse, ids(M.propositions(p.id, alea)))}</div>`;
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
  const { score, justes, meilleur, terrain: t, defi, graine, pool } = partie, ancien = J().records[t.id] ?? 0, rates = [...new Set(partie.rates)], record = score > ancien;
  if (record) { J().records[t.id] = score; sauver(); vibrer([30, 50, 30, 50, 80]); }
  carte.montrer({ carte: t.carte, actifs: ids(t.pays), cadre: ids(t.pays), marges: MARGES });
  afficher(`<div class="barre">${CROIX}<span>Temps écoulé</span></div>`, `
    <div><h2>${score} points${record ? ", nouveau record" : ""}</h2>
    <p>${enDrapeaux() ? `${justes} ${justes > 1 ? "drapeaux trouvés" : "drapeau trouvé"}` : `${pluriel(justes, "capitale")} trouvée${justes > 1 ? "s" : ""}`}, dont ${meilleur} d'affilée.${record ? "" : ` Record : ${ancien}.`}</p></div>
    ${duel(defi, [score])}
    ${rates.length ? `<ul class="liste" style="max-height:26dvh;overflow-y:auto">${rates.map((id) => `<li>${intitule(id)}</li>`).join("")}</ul>` : ""}
    ${boutonsFin(defi, "chrono", "Rejouer")}`, {
    defier: () => ecranEnvoi({ genre: "c", jeu: etat.jeu, terrain: t.id, graine, pays: pool, resultat: [score] }), chrono: () => lancerChrono(t) });
}

addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installation = e; if (!partie && !history.state?.jeu) ecranAccueil(); });
addEventListener("appinstalled", () => { installation = null; if (!partie && !history.state?.jeu) ecranAccueil(); });
if (history.state?.jeu) history.replaceState(null, "");
ecranAccueil();
lireLien();
document.fonts?.ready.then(() => carte.redessiner());
navigator.storage?.persist?.();

// Mises à jour : vérifiées à chaque retour dans le jeu, appliquées sur l'accueil pour ne pas couper une partie.
let aJour = true;
const appliquer = () => { if (!aJour && !partie && !history.state?.jeu) location.reload(); };
if ("serviceWorker" in navigator && isSecureContext) {
  const sw = navigator.serviceWorker;
  let dejaInstalle = !!sw.controller; // la toute première installation ne recharge pas
  sw.addEventListener("controllerchange", () => { if (dejaInstalle) { aJour = false; appliquer(); } dejaInstalle = true; });
  const inscrire = () => sw.register("sw.js").then((r) => r.update()).catch(() => {}); // sans réseau : on retentera au retour
  inscrire();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) inscrire(); });
  addEventListener("popstate", appliquer);
}
for (const c of ["monde", ...Object.keys(CONTINENTS)]) carte.precharger(c);
