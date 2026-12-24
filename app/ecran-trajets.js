// Écrans du mode Trajets.
import { PAR_ID, PAYS } from "./pays.js";
import * as T from "./trajets.js";

export function creerTrajets({ carte, etat, sauver, afficher, aller, vibrer, debuter, croix, selecteur, bas, duel, boutonsFin, ecranEnvoi, partager, globe, defier }) {
  const $ = (s) => document.querySelector(s);
  const nom = (id) => PAR_ID[id].nom;
  const frontieres = (n) => `${n} frontière${n > 1 ? "s" : ""}`;
  const dessinEtoiles = (n) => `<span class="etoiles" role="img" aria-label="${n} étoile${n > 1 ? "s" : ""} sur 3">${[1, 2, 3].map((i) =>
    `<svg viewBox="0 0 24 24" class="${i <= n ? "pleine" : ""}"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z"/></svg>`).join("")}</span>`;
  const aujourdhui = () => T.jourLocal(Date.now());
  const teinter = (or, argent = []) => carte.colorer(Object.fromEntries(PAYS.map(({ id }) => [id, [or.includes(id) ? 3 : argent.includes(id) ? 2 : 0, false]])));
  let partie = null;

  function accueil() {
    const c = etat.chemins, jour = aujourdhui(), fait = c.jour?.date === jour, serie = fait || c.jour?.date === T.veille(jour) ? c.serie : 0;
    const vus = c.vus.filter((id) => T.RELIES.includes(id));
    teinter(vus);
    globe();
    afficher(`<h1>Cap</h1><p class="bilan-carte">${vus.length ? `${vus.length} pays traversé${vus.length > 1 ? "s" : ""} sur ${T.RELIES.length}` : "Relie deux pays par la terre"}</p>`, `
      ${selecteur()}
      <button class="bouton fort" data-a="jour" ${fait ? "disabled" : ""}>Trajet du jour<small>${fait ? `Fait, avec ${c.jour.etoiles} étoile${c.jour.etoiles > 1 ? "s" : ""}. Reviens demain.` : serie ? `${serie} jour${serie > 1 ? "s" : ""} de suite` : "Un nouveau chaque jour"}</small></button>
      <div class="modes">${Object.entries(T.NIVEAUX_TRAJET).map(([id, n]) => `<button class="bouton" data-a="niveau" data-id="${id}">${n.nom}<small>${
        id === "expedition" ? `${n.min} pas et +` : `${n.min} à ${n.max} pas`}</small><small>${c.niveaux[id]?.etoiles ?? 0} étoiles</small></button>`).join("")}</div>
      <button class="bouton" data-a="defi">Défier<small>Un voyage à envoyer à un pote</small></button>
      ${bas()}`, {
      jour: () => aller(() => lancer(T.trajetDuJour(aujourdhui()))),
      defi: () => { defier(); aller(() => lancer(T.tirer("voyage"))); },
      niveau: (b) => aller(() => lancer(T.tirer(b.dataset.id))),
    });
  }

  function montrer() {
    const { depart, arrivee, chemin, fermes } = partie, ici = chemin.at(-1);
    const serre = innerHeight < 520; // clavier ouvert : on se concentre sur le pays actuel
    teinter(chemin);
    carte.montrer({ carte: "monde", cible: [depart, arrivee, ici], cadre: serre ? { points: [ici], contexte: 1500 } : { points: [depart, arrivee, ...chemin], contexte: 700 }, marges: serre ? [40, 10, 26, 10] : [76, 40, 46, 40],
      actifs: PAYS.map((p) => p.id).filter((id) => !fermes.includes(id)),
      pointeurs: (serre ? [ici] : [...new Set([depart, arrivee, ici])]).map((id) => ({ pays: id, genre: "nom", texte: nom(id) })) });
  }

  function lancer(t) {
    debuter();
    partie = { ...t, chemin: [t.depart], indices: 0 };
    afficher(`<div class="barre">${croix}<span class="compte"></span></div>`, `
      <h2 class="titre-trajet">${nom(t.depart)} → ${nom(t.arrivee)}</h2>
      ${t.fermes.length ? `<p class="ferme">La Russie est fermée : contourne-la.</p>` : ""}
      <p class="fil"></p>
      <p class="verdict info" role="status">Départ : ${nom(t.depart)}. Quel premier voisin ?</p>
      <form><div class="saisie"><input aria-label="Pays voisin" placeholder="Pays voisin" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="next"><button class="bouton fort">OK</button></div></form>
      <div class="suggestions"></div>
      <div class="modes petits"><button class="bouton" data-a="revenir">Revenir</button><button class="bouton" data-a="indice">Indice</button><button class="bouton" data-a="solution">Solution</button></div>`, {
      revenir: () => { partie.chemin.pop(); suivre(`Retour : ${nom(partie.chemin.at(-1))}.`); },
      indice: () => {
        const id = T.indice(partie);
        if (!id) return dire("C'est une impasse. Reviens en arrière.", "faux");
        partie.indices++; jouer(id, `Indice : ${nom(id)}.`);
      },
      solution: () => finir(0),
    });
    const champ = $("input");
    champ.oninput = () => {
      const l = T.suggerer(champ.value);
      $(".suggestions").innerHTML = l.map((id) => `<button type="button" data-id="${id}">${nom(id)}</button>`).join("");
      for (const b of document.querySelectorAll(".suggestions button")) {
        b.onpointerdown = (e) => e.preventDefault(); // garde le clavier ouvert
        b.onclick = () => jouer(b.dataset.id);
      }
    };
    $("form").onsubmit = (e) => { e.preventDefault();
      if (!champ.value.trim()) return champ.focus();
      const id = T.reconnaitre(champ.value);
      if (id) jouer(id); else dire("Je ne reconnais pas ce pays.", "faux"); };
    suivre();
  }
  function dire(texte, genre = "info") { const v = $(".verdict"); v.textContent = texte; v.className = `verdict ${genre}`; if (genre === "faux") vibrer([40, 60, 40]); }
  function suivre(message, genre) {
    const n = partie.chemin.length - 1;
    $(".compte").textContent = `${n ? frontieres(n) : "Départ"}, ${partie.min} au minimum`;
    $(".fil").innerHTML = partie.chemin.map((id) => `<b>${nom(id)}</b>`).join(" → ");
    $(".fil").scrollLeft = 1e5;
    $("[data-a=revenir]").disabled = !n;
    $("input").value = ""; $(".suggestions").innerHTML = "";
    if (message) dire(message, genre);
    montrer();
  }
  function jouer(id, message) {
    const ici = partie.chemin.at(-1), r = T.avancer(partie, id);
    if (r.refus) {
      dire({ ferme: `${nom(id)} : pays fermé sur ce trajet.`, deja: `${nom(id)} est déjà sur ton chemin.`, loin: `${nom(id)} ne touche pas ${nom(ici)}.` }[r.refus], "faux");
      $("input").select(); return;
    }
    partie.chemin = r.chemin; vibrer(20);
    if (r.arrive) return finir(T.etoiles(r.chemin.length - 1, partie.min, partie.indices));
    suivre(message ?? `${nom(id)}, c'est bon. Et ensuite ?`, "juste");
  }

  function finir(n) {
    const { chemin, depart, arrivee, fermes, min, nb, indices, niveau, jour, defi } = partie, pas = chemin.length - 1;
    T.terminer(etat.chemins, partie, n); sauver();
    if (n) vibrer([30, 50, 30, 50, 80]);
    const ideal = T.plusCourt(depart, arrivee, fermes), parfait = n && pas === min;
    teinter(n ? chemin : [], parfait ? [] : ideal);
    carte.montrer({ carte: "monde", cible: [depart, arrivee], cadre: { points: [...ideal, ...(n ? chemin : [])], contexte: 700 }, marges: [76, 40, 46, 40],
      pointeurs: [depart, arrivee].map((id) => ({ pays: id, genre: "nom", texte: nom(id) })) });
    const liste = (l) => l.map(nom).join(" → ");
    afficher(`<div class="barre">${croix}<span>${jour ? "Trajet du jour" : T.NIVEAUX_TRAJET[niveau].nom}</span></div>`, `
      ${n ? dessinEtoiles(n) : ""}
      <h2>${n ? (parfait ? `Trajet parfait en ${frontieres(pas)}` : `Arrivé en ${frontieres(pas)}`) : "Voici un chemin possible"}</h2>
      ${n ? `<p>${liste(chemin)}</p>` : ""}
      ${n ? duel(defi, [pas, indices]) : ""}
      ${indices && n ? `<p class="consigne">${indices} indice${indices > 1 ? "s" : ""} utilisé${indices > 1 ? "s" : ""}.</p>` : ""}
      ${parfait ? (nb > 1 ? `<p class="consigne">Il existe ${nb} trajets aussi courts.</p>` : `<p class="consigne">C'est le seul trajet aussi court.</p>`)
        : `<div><p class="consigne">Le plus court : ${frontieres(min)}${n && ideal.some((id) => !chemin.includes(id)) ? " (en argent sur la carte)" : ""}</p><p>${liste(ideal)}</p></div>`}
      ${!n ? `<div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton fort" data-a="autre">Autre trajet</button></div>`
        : jour ? `<button class="bouton fort" data-a="partager">Partager mon résultat</button><div class="deux"><button class="bouton" data-a="accueil">Accueil</button><button class="bouton" data-a="autre">Autre trajet</button></div>`
          : boutonsFin(defi, "autre", "Autre trajet")}`, {
      partager: (b) => partager(`Cap, trajet du jour du ${jour.split("-").reverse().slice(0, 2).join("/")} : ${"⭐".repeat(n)} en ${frontieres(pas)} (minimum ${min}). Et toi ?`, b),
      defier: () => ecranEnvoi({ genre: "t", jeu: "trajets", terrain: "monde", depart, arrivee, fermes, resultat: [pas, indices] }),
      autre: () => lancer(T.tirer(niveau)) });
  }
  addEventListener("resize", () => { if (partie && $(".compte")) montrer(); });
  return { accueil, defi: (d) => lancer({ niveau: d.niveau, depart: d.depart, arrivee: d.arrivee, fermes: d.fermes, min: d.min, nb: d.nb, defi: d }) };
}
