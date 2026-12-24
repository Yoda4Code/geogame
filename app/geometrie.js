// Calculs sur les cartes, sans affichage.
export const unionCadres = (cadres) => cadres
  .reduce((r, c) => [Math.min(r[0], c[0]), Math.min(r[1], c[1]), Math.max(r[2], c[2]), Math.max(r[3], c[3])]);

const RAD = Math.PI / 180;
/** Position [lon, lat] en radians d'un point d'une carte azimutale équivalente. */
export function versLonLat({ centre, echelle }, [X, Y]) {
  const x = (X - 500) / echelle, y = (500 - Y) / echelle, rho = Math.hypot(x, y), [l0, p0] = centre.map((a) => a * RAD);
  if (rho < 1e-9) return [l0, p0];
  const c = 2 * Math.asin(Math.min(1, rho / 2)), s = Math.sin(c), k = Math.cos(c);
  return [l0 + Math.atan2(x * s, rho * Math.cos(p0) * k - y * Math.sin(p0) * s), Math.asin(k * Math.sin(p0) + (y * s * Math.cos(p0)) / rho)];
}
/** Vraie distance à la surface de la Terre, en km. */
export function distanceKm(carte, a, b) {
  const [l1, p1] = versLonLat(carte, a), [l2, p2] = versLonLat(carte, b);
  const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
