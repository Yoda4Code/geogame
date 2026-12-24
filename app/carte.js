// Carte dessinée sur canvas : couleurs animées, cadrage, glisser et pincer.
import { PAYS } from "./pays.js";
import { creerGlobe } from "./globe.js";
import { distanceKm, unionCadres } from "./geometrie.js";

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const MER = "#0d4757", TERRE = rgb("#2f6e7d");
const COULEURS = [TERRE, rgb("#c97a42"), rgb("#cfdde3"), rgb("#ffc93c")];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const css = (c) => `rgb(${c.map(Math.round).join(",")})`;
const cartes = {};
/** Charge une carte (une seule fois) et prépare ses tracés. */
const charger = (nom) => cartes[nom] ??= import(`./cartes/${nom}.js`).then(({ default: d }) => (d.nom === "globe" ? { nom: "globe", globe: creerGlobe(d) } : { ...d, ids: Object.keys(d.formes),
  total: unionCadres(Object.values(d.formes).map((f) => f.cadre)),
  traces: Object.fromEntries(Object.entries(d.formes).map(([id, f]) => [id, new Path2D(f.d)])), fond: new Path2D(d.decor) }))
  .catch((e) => { delete cartes[nom]; throw e; });
const calme = matchMedia("(prefers-reduced-motion: reduce)");

export function creerCarte(canvas) {
  const ctx = canvas.getContext("2d");
  const teintes = Object.fromEntries(PAYS.map((p) => [p.id, { de: TERRE, vers: TERRE, t0: 0 }]));
  let ternes = new Set(), hachures = null;
  let L = 0, H = 0, vue = { x: 500, y: 500, k: 0.4 }, trajet = null, cadreVoulu = null, marges = [20, 20, 20, 20];
  let cibles = [], actifs = null, pointeurs = [], auToucher = null, enAttente = false, D = null, scene = null;
  // Zoom maximal équivalent sur toutes les cartes, en pixels par km
  const kMax = () => (D.nom === "monde" ? 8 : 1.1 * D.km);
  const minuscule = (id) => { if (D.nom === "monde") return cibles.includes(id) && taille(id) < 14; return taille(id) < 7; };
  const taille = (id) => { const [a, b, c, d] = D.formes[id].cadre; return Math.max(c - a, d - b) * vue.k; };

  const demander = () => { if (!enAttente) { enAttente = true; requestAnimationFrame(dessiner); } };
  const versEcran = ([x, y]) => [(x - vue.x) * vue.k + L / 2, (y - vue.y) * vue.k + H / 2];
  const versCarte = (px, py) => [(px - L / 2) / vue.k + vue.x, (py - H / 2) / vue.k + vue.y];

  function vuePour(c) {
    const [h, d, b, g] = marges, l = Math.max(60, L - g - d), t = Math.max(60, H - h - b);
    const k = Math.min(l / Math.max(1, c[2] - c[0]), t / Math.max(1, c[3] - c[1]), kMax());
    return { k, x: (c[0] + c[2]) / 2 + (d - g) / 2 / k, y: (c[1] + c[3]) / 2 + (b - h) / 2 / k };
  }
  function couleur(id, t) {
    const c = teintes[id], a = Math.max(0, Math.min(1, (t - c.t0) / (c.duree ?? 700)));
    return [mix(c.de, c.vers, a), a < 1];
  }
  /** Contour du pays demandé : blanc bordé de sombre, visible aussi sur l'argent. */
  function contour(trace, k) {
    ctx.strokeStyle = "#0a3340"; ctx.lineWidth = 6 / k; ctx.stroke(trace);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5 / k; ctx.stroke(trace);
  }
  /** La nouvelle couleur s'étend depuis la capitale jusqu'aux frontières. */
  function couler(id, t, c) {
    const a = Math.max(0, (t - c.t0) / c.duree), e = 1 - (1 - Math.min(1, a)) ** 2, f = D.formes[id], [x, y] = f.xy;
    ctx.fillStyle = css(c.de); ctx.fill(D.traces[id]);
    if (a > 0) {
      const [x0, y0, x1, y1] = f.cadre, r = e * 1.05 * Math.max(...[[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map((p) => Math.hypot(p[0] - x, p[1] - y)));
      ctx.save(); ctx.clip(D.traces[id]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = css(c.vers); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.globalAlpha *= 1 - e * 0.6; ctx.lineWidth = 5 / vue.k; ctx.stroke(); ctx.restore();
    }
  }
  function preparerHachures(dpr) {
    const c = document.createElement("canvas"), n = Math.round(8 * dpr); c.width = c.height = n;
    const x = c.getContext("2d"); x.strokeStyle = "rgb(13 71 87 / .72)"; x.lineWidth = 3.2 * dpr;
    for (const d of [-n, 0, n]) { x.beginPath(); x.moveTo(d - 2, n + 2); x.lineTo(d + n + 2, -2); x.stroke(); }
    hachures = ctx.createPattern(c, "repeat");
  }

  function dessiner(t) {
    enAttente = false;
    if (!D || !L) return;
    let bouge = false;
    if (D.globe) {
      const dpr = canvas.width / L;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = MER; ctx.fillRect(0, 0, L, H);
      hachures.setTransform(new DOMMatrix().scale(1 / dpr));
      if (D.globe.dessiner(ctx, { L, H, marges, t, ternes, hachures, cibles, contour, enMain: doigts.size > 0,
        couleur: (id) => { const [c, anim] = couleur(id, t); return [css(c), anim, teintes[id].vers === TERRE]; } })) demander();
      return;
    }
    if (trajet) {
      const a = Math.min(1, (t - trajet.t0) / trajet.duree), e = 1 - (1 - a) ** 3, { de, vers } = trajet;
      const k = de.k * (vers.k / de.k) ** e;
      vue = { k, x: de.x + (vers.x - de.x) * e, y: de.y + (vers.y - de.y) * e };
      if (a < 1) bouge = true; else trajet = null;
    }
    const dpr = canvas.width / L;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = MER; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const k = vue.k * dpr;
    ctx.setTransform(k, 0, 0, k, (L / 2) * dpr - vue.x * k, (H / 2) * dpr - vue.y * k);
    ctx.lineJoin = "round";
    ctx.fillStyle = "#17586a"; ctx.fill(D.fond);
    ctx.strokeStyle = MER; ctx.lineWidth = 1 / vue.k;
    hachures.setTransform(new DOMMatrix().scale(1 / k));
    for (const id of D.ids) {
      const [c, anim] = couleur(id, t); bouge ||= anim;
      ctx.globalAlpha = actifs && !actifs.has(id) ? 0.4 : 1;
      if (anim && teintes[id].onde) couler(id, t, teintes[id]); else { ctx.fillStyle = css(c); ctx.fill(D.traces[id]); }
      if (ternes.has(id)) { ctx.fillStyle = hachures; ctx.fill(D.traces[id]); }
      ctx.stroke(D.traces[id]);
    }
    ctx.globalAlpha = 1;
    for (const id of cibles) if (D.formes[id]) contour(D.traces[id], vue.k);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const id of D.ids) if (minuscule(id)) {
      const [x, y] = versEcran(D.formes[id].xy);
      ctx.globalAlpha = actifs && !actifs.has(id) ? 0.4 : 1;
      ctx.beginPath(); ctx.arc(x, y, cibles.includes(id) ? 7 : 3.5, 0, 7);
      ctx.fillStyle = css(couleur(id, t)[0]); ctx.fill();
      ctx.lineWidth = cibles.includes(id) ? 2.5 : 1; ctx.strokeStyle = cibles.includes(id) ? "#fff" : MER; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    pointeurs.forEach(epingle);
    if (bouge) demander();
  }
  function epingle({ xy, genre, texte }) {
    const [x, y] = versEcran(xy);
    if (genre) {
      if (genre === "capitale") {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = "#0a3340"; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff"; ctx.stroke();
      }
      if (texte) {
        ctx.font = "750 18px Bricolage, sans-serif"; ctx.textAlign = "center";
        const l = ctx.measureText(texte).width / 2 + 8, tx = Math.max(l, Math.min(L - l, x));
        // Sous le point si l'épingle du joueur occupe déjà la place au-dessus
        const gene = pointeurs.some((p) => { if (p.genre) return false; const [a, b] = versEcran(p.xy); return Math.abs(a - x) < l + 14 && b - y > -20 && b - y < 45; });
        const ty = gene ? y + 26 : y - 14;
        ctx.lineWidth = 5; ctx.strokeStyle = "#0a3340"; ctx.strokeText(texte, tx, ty);
        ctx.fillStyle = "#fff"; ctx.fillText(texte, tx, ty);
      }
      return;
    }
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 4, y - 12, x - 13, y - 16, x - 13, y - 26);
    ctx.arc(x, y - 26, 13, Math.PI, 0); ctx.bezierCurveTo(x + 13, y - 16, x + 4, y - 12, x, y);
    ctx.fillStyle = "#e8553a"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - 26, 4.5, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
  }
  function cadrer(c, m = marges, anime = true) {
    cadreVoulu = c; marges = m;
    if (!L || !D || D.globe) return;
    const vers = vuePour(c);
    if (!anime || calme.matches) { vue = vers; trajet = null; }
    else trajet = { de: { ...vue }, vers, t0: performance.now(), duree: 650 };
    demander();
  }
  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), premier = !L;
    if (!r.width || !r.height) return;
    L = r.width; H = r.height; canvas.width = Math.round(L * dpr); canvas.height = Math.round(H * dpr); preparerHachures(dpr);
    if (cadreVoulu) cadrer(cadreVoulu, marges, !premier);
    dessiner(performance.now());
  }).observe(canvas);

  // Gestes
  const doigts = new Map();
  let depart = null, multi = false;
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const etat = () => { const p = [...doigts.values()];
    return p.length > 1 ? { x: (p[0][0] + p[1][0]) / 2, y: (p[0][1] + p[1][1]) / 2, d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1 }
      : { x: p[0][0], y: p[0][1], d: 0 }; };
  function zoomer(px, py, f) {
    const [cx, cy] = versCarte(px, py), k = Math.max(vuePour(D.total).k * 0.8, Math.min(kMax() * 1.8, vue.k * f));
    vue = { k, x: cx - (px - L / 2) / k, y: cy - (py - H / 2) / k };
  }
  const borner = () => { const [a, b, c, d] = D.total; vue.x = Math.max(a, Math.min(c, vue.x)); vue.y = Math.max(b, Math.min(d, vue.y)); };
  canvas.addEventListener("pointerdown", (e) => {
    if (!D) return;
    canvas.setPointerCapture(e.pointerId); trajet = null; D.globe?.saisir();
    doigts.set(e.pointerId, pos(e));
    if (doigts.size === 1) { depart = pos(e); multi = false; } else multi = true;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!doigts.has(e.pointerId)) return;
    const a = etat(); doigts.set(e.pointerId, pos(e)); const b = etat();
    if (!multi && depart && Math.hypot(b.x - depart[0], b.y - depart[1]) < 9) return;
    depart = null;
    if (D.globe) { if (a.d && b.d) D.globe.zoomer(b.d / a.d); D.globe.glisser(b.x - a.x, b.y - a.y); return demander(); }
    if (a.d && b.d) zoomer(a.x, a.y, b.d / a.d);
    vue.x -= (b.x - a.x) / vue.k; vue.y -= (b.y - a.y) / vue.k;
    borner(); demander();
  });
  const lever = (e) => {
    if (e.type === "pointerup" && depart && !multi && auToucher) {
      if (!D.globe) auToucher(versCarte(...depart));
      else { const id = D.globe.toucher(ctx, ...depart); if (id) auToucher(id); }
    }
    doigts.delete(e.pointerId); if (!doigts.size) { depart = null; demander(); }
  };
  canvas.addEventListener("pointerup", lever); canvas.addEventListener("pointercancel", lever);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (!D) return; if (D.globe) { D.globe.zoomer(Math.exp(-e.deltaY / 400)); return demander(); } trajet = null; zoomer(...pos(e), Math.exp(-e.deltaY / 400)); borner(); demander(); }, { passive: false });

  return {
    /** Met en place une carte et ce qu'on y montre.
     *  cadre : liste de pays, { points, contexte } autour de plusieurs capitales, ou { pays, xy, contexte } pour se rapprocher d'une capitale. */
    async montrer(s) {
      scene = s;
      let d;
      while (!d) {
        try { d = await charger(s.carte); } catch { await new Promise((r) => setTimeout(r, 1500)); } // réseau coupé : on retente
        if (scene !== s) return;
      }
      const change = D !== d;
      D = d; cibles = [s.cible ?? []].flat(); actifs = s.actifs ? new Set(s.actifs) : null; auToucher = s.auToucher ?? null;
      if (d.globe) { // s.pays : tourner vers un pays ; s.vers : orientation de la première apparition
        marges = s.marges; pointeurs = []; cadreVoulu = null; trajet = null;
        if (s.pays) d.globe.viser(d.globe.centre(s.pays), d.globe.taille(s.pays) < 3 ? 3 : 1.5, calme.matches);
        else if (!d.globe.dejaVu()) d.globe.viser(s.vers, 1, calme.matches);
        else d.globe.zoomNormal(calme.matches);
        return demander();
      }
      let c;
      if (Array.isArray(s.cadre)) c = unionCadres(s.cadre.map((id) => d.formes[id].cadre));
      else if (s.cadre.points) {
        const r = s.cadre.contexte / d.km;
        c = unionCadres(s.cadre.points.map((id) => { const [x, y] = d.formes[id].xy; return [x - r, y - r, x + r, y + r]; }));
      } else {
        const f = d.formes[s.cadre.pays], r = s.cadre.contexte / d.km;
        c = unionCadres([f.cadre, [f.xy[0] - r, f.xy[1] - r, f.xy[0] + r, f.xy[1] + r], ...(s.cadre.xy ? [[...s.cadre.xy, ...s.cadre.xy]] : [])]);
      }
      pointeurs = (s.pointeurs ?? []).map((p) => (p.pays ? { ...p, xy: d.formes[p.pays].xy } : p));
      cadrer(c, s.marges, !change); demander();
    },
    distance: (id, xy) => distanceKm(D, D.formes[id].xy, xy),
    precharger: (nom) => charger(nom).catch(() => {}),
    /** niveaux : { id: [niveau, terni] }
     *  onde : pays dont la couleur s'étend depuis la capitale. */
    colorer(niveaux, { onde = null } = {}) {
      const t = performance.now();
      ternes = new Set(PAYS.map((p) => p.id).filter((id) => niveaux[id][1]));
      for (const { id } of PAYS) {
        const vers = COULEURS[niveaux[id][0]];
        if (id === onde && !calme.matches) { teintes[id] = { de: couleur(id, t)[0], vers, t0: t + 350, duree: vers === COULEURS[3] ? 1500 : 900, onde: true }; continue; }
        if (css(teintes[id].vers) !== css(vers)) teintes[id] = { de: couleur(id, t)[0], vers, t0: calme.matches ? -1e4 : t };
      }
      demander();
    },
    /** Repeint une liste de pays de proche en proche, à partir de l'un d'eux. */
    async vague(liste, depuis, continent) {
      const d = await charger(continent), t = performance.now() + 500;
      if (calme.matches) return;
      const [x, y] = d.formes[depuis].xy, ecarts = liste.map((id) => Math.hypot(d.formes[id].xy[0] - x, d.formes[id].xy[1] - y)), max = Math.max(1, ...ecarts);
      liste.forEach((id, i) => { teintes[id] = { de: TERRE, vers: teintes[id].vers, t0: t + (ecarts[i] / max) * 1800, duree: 700, onde: true }; });
      demander();
    },
    epingler(p) { pointeurs = p; demander(); },
    redessiner: demander,
  };
}
