// Globe terrestre dessiné sur canvas, à faire tourner au doigt.
const RAD = Math.PI / 180;
const borner = (x, a, b) => Math.max(a, Math.min(b, x));

export function creerGlobe(d) {
  // Chaque contour devient une suite de vecteurs unitaires : tourner le globe coûte alors très peu.
  const vecteurs = (plat) => {
    const v = new Float32Array((plat.length / 2) * 3);
    for (let i = 0, j = 0; i < plat.length; i += 2, j += 3) {
      const l = (plat[i] / 10) * RAD, p = (plat[i + 1] / 10) * RAD;
      v[j] = Math.cos(p) * Math.cos(l); v[j + 1] = Math.cos(p) * Math.sin(l); v[j + 2] = Math.sin(p);
    }
    return v;
  };
  const pays = Object.entries(d.formes).map(([id, l]) => ({ id, anneaux: l.map(vecteurs) }));
  const decor = d.decor.map(vecteurs);
  const o = { lon: 15, lat: 25, zoom: 1, vx: 0, vy: 0 };
  let trajet = null, R = 100, cx = 0, cy = 0, m = null, chemins = {}, vuUneFois = false, dernierT = 0;

  function matrice() { const l = o.lon * RAD, p = o.lat * RAD; m = [Math.cos(l), Math.sin(l), Math.cos(p), Math.sin(p)]; }
  function projeter(x, y, z) {
    const [cl, sl, cp, sp] = m, a = x * cl + y * sl;
    return [cx + (y * cl - x * sl) * R, cy - (z * cp - a * sp) * R, a * cp + z * sp];
  }
  function tracer(path, v) {
    const [cl, sl, cp, sp] = m, n = v.length;
    let visible = false;
    for (let j = 0; j < n; j += 3) if ((v[j] * cl + v[j + 1] * sl) * cp + v[j + 2] * sp > 0) { visible = true; break; }
    if (!visible) return false;
    for (let j = 0; j < n; j += 3) {
      const a = v[j] * cl + v[j + 1] * sl;
      let x = v[j + 1] * cl - v[j] * sl, y = v[j + 2] * cp - a * sp;
      if (a * cp + v[j + 2] * sp < 0) { const r = Math.hypot(x, y) || 1; x /= r; y /= r; } // derrière l'horizon : ramené au bord
      if (j) path.lineTo(cx + x * R, cy - y * R); else path.moveTo(cx + x * R, cy - y * R);
    }
    path.closePath();
    return true;
  }
  const position = (id) => { const [l, p] = d.centres[id]; return projeter(Math.cos(p * RAD) * Math.cos(l * RAD), Math.cos(p * RAD) * Math.sin(l * RAD), Math.sin(p * RAD)); };
  const minuscule = (id) => d.tailles[id] * RAD * R < 7;

  return {
    /** Tourne vers un point ; la première fois, le globe arrive en tournant. */
    viser([lon, lat], zoom, calme) {
      const vers = { lon, lat: borner(lat, -60, 60), zoom };
      if (!vuUneFois) { vuUneFois = true; Object.assign(o, vers, calme ? {} : { lon: lon - 110, lat: 0 }); }
      if (calme) { Object.assign(o, vers); trajet = null; return; }
      const ecart = ((((vers.lon - o.lon) % 360) + 540) % 360) - 180;
      trajet = { de: { ...o }, ecart, vers, t0: performance.now(), duree: 500 + Math.abs(ecart) * 7 };
      o.vx = o.vy = 0;
    },
    dejaVu: () => vuUneFois,
    zoomNormal(calme) { if (o.zoom > 1) this.viser([o.lon, o.lat], 1, calme); },
    centre: (id) => d.centres[id],
    taille: (id) => d.tailles[id],
    saisir() { trajet = null; o.vx = o.vy = 0; },
    glisser(dx, dy) {
      const f = 1 / (R * RAD);
      o.lon -= dx * f; o.lat = borner(o.lat + dy * f, -85, 85);
      o.vx = o.vx * 0.6 - dx * f * 0.4; o.vy = o.vy * 0.6 + dy * f * 0.4;
    },
    zoomer(f) { o.zoom = borner(o.zoom * f, 1, 6); },
    /** Pays touché : d'abord les tout petits, faciles à manquer, puis les contours. */
    toucher(ctx, x, y) {
      let mieux = null, proche = 16;
      for (const { id } of pays) if (minuscule(id)) {
        const [a, b, z] = position(id), e = Math.hypot(a - x, b - y);
        if (z > 0 && e < proche) { proche = e; mieux = id; }
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dessus = Math.hypot(x - cx, y - cy) <= R ? pays.find(({ id }) => chemins[id] && ctx.isPointInPath(chemins[id], x, y))?.id : null;
      ctx.restore();
      return mieux && (proche < 9 || !dessus) ? mieux : dessus ?? null;
    },
    dessiner(ctx, { L, H, marges, t, couleur, ternes, hachures, cibles, contour, enMain }) {
      let bouge = false;
      if (trajet) {
        const a = Math.min(1, (t - trajet.t0) / trajet.duree), e = 1 - (1 - Math.max(0, a)) ** 3;
        o.lon = trajet.de.lon + trajet.ecart * e; o.lat = trajet.de.lat + (trajet.vers.lat - trajet.de.lat) * e;
        o.zoom = trajet.de.zoom * (trajet.vers.zoom / trajet.de.zoom) ** e;
        if (a < 1) bouge = true; else trajet = null;
      } else if (!enMain && Math.hypot(o.vx, o.vy) > 0.02) { // élan
        const f = Math.min(3, (t - dernierT) / 16.7 || 1);
        o.lon += o.vx * f; o.lat = borner(o.lat + o.vy * f, -85, 85); o.vx *= 0.94 ** f; o.vy *= 0.94 ** f; bouge = true;
      }
      dernierT = t;
      const h = H - marges[0] - marges[2];
      R = Math.max(40, Math.min(L * 0.47, h / 2)) * o.zoom; cx = L / 2; cy = marges[0] + h / 2;
      matrice(); chemins = {};
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = "#08323f"; ctx.fill(); ctx.clip();
      // Méridiens et parallèles tous les 30°
      ctx.strokeStyle = "#12495a"; ctx.lineWidth = 1; ctx.beginPath();
      const ligne = (f) => { let leve = true; for (let i = 0; i <= 60; i++) { const [l, p] = f(i / 60), [x, y, z] = projeter(Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p));
        if (z < 0) leve = true; else if (leve) { ctx.moveTo(x, y); leve = false; } else ctx.lineTo(x, y); } };
      for (let l = 0; l < 360; l += 30) ligne((u) => [l * RAD, (u * 160 - 80) * RAD]);
      for (let p = -60; p <= 60; p += 30) ligne((u) => [u * 360 * RAD, p * RAD]);
      ctx.stroke();
      const fond = new Path2D(); for (const v of decor) tracer(fond, v);
      ctx.fillStyle = "#1a5767"; ctx.fill(fond);
      ctx.strokeStyle = "#08323f"; ctx.lineWidth = 0.8; ctx.lineJoin = "round";
      for (const { id, anneaux } of pays) {
        const p = new Path2D(); let vu = false;
        for (const v of anneaux) vu = tracer(p, v) || vu;
        const [c, anim] = couleur(id); bouge ||= anim;
        if (!vu) continue;
        chemins[id] = p; ctx.fillStyle = c; ctx.fill(p);
        if (ternes.has(id)) { ctx.fillStyle = hachures; ctx.fill(p); }
        ctx.stroke(p);
      }
      for (const id of cibles) if (chemins[id]) contour(chemins[id], 1);
      for (const { id } of pays) if (minuscule(id)) {
        const [x, y, z] = position(id), c = cibles.includes(id);
        if (z <= 0 || (!c && o.zoom < 1.6 && couleur(id)[2])) continue; // vue d'ensemble : seulement les petits pays conquis
        ctx.beginPath(); ctx.arc(x, y, c ? 7 : 2.5 + Math.min(1.5, o.zoom / 2), 0, 7); ctx.fillStyle = couleur(id)[0]; ctx.fill();
        ctx.lineWidth = c ? 2.5 : 1; ctx.strokeStyle = c ? "#fff" : "#08323f"; ctx.stroke();
      }
      ctx.restore();
      return bouge;
    },
  };
}
