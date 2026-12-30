// 2. L'Écouteur : chauve-souris colossale sans yeux, qui rampe sur les poignets de ses ailes. Des oreilles plus grandes que sa tête.
import { Bete, monter, mix, TOUR, V, T3, graine } from './base.js';
const C = { poil: 0xb6aea6, poil2: 0x958d88, poil3: 0xcfc8be, peau: 0xb48e8a, peau2: 0x946c6c, oreille: 0xc08c86, nerf: 0x7a4c50, toile: 0x7e5a62, toile2: 0x6a4a54, os: 0x9c7c78, bouche: 0x581420, dent: 0xf0e6d2, griffe: 0x2a2226 };
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Ligne brisée échantillonnée : t de 0 à 1 */
const ligne = pts => { const c = new T3.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'); return t => { const p = c.getPoint(t); return [p.x, p.y, p.z]; }; };
/** Peau d'aile tendue entre deux lignes ; le bord libre (t = 1) est échancré vers la racine */
function voile(f, A, B, creux, bombe, n = 7, m = 4) { f.nappe(Array.from({ length: m + 1 }, (_, i) => { const s = i / m, e = Math.sin(s * Math.PI); return Array.from({ length: n + 1 }, (_, j) => { const t = j / n * (1 - creux * e), p = lerp(A(t), B(t), s); return [p[0] + bombe[0] * e * t, p[1] + bombe[1] * e * t, p[2] + bombe[2] * e * t]; }); }), (x, y, z) => (Math.sin(x * 5 + y * 3 + z * 7) > 0.5 ? C.toile2 : C.toile), { mat: 4 }); }
function tete(f, ouvre) {      // repère de la tête : regarde +X
  f.boule([0, 0, 0], 0.92, [1.15, 0.94, 0.98], (x, y) => (y > 0.3 ? C.poil2 : C.poil), { detail: 2, bosse: 0.05 }); f.boule([0.75, -0.12, 0], 0.62, [1.1, 0.8, 0.95], C.peau, { detail: 2, bosse: 0.03 });
  for (let i = 0; i < 4; i++) f.tube([[0.55 - i * 0.16, 0.42 + i * 0.12, -0.5, 0.05], [0.72 - i * 0.16, 0.56 + i * 0.12, 0, 0.075], [0.55 - i * 0.16, 0.42 + i * 0.12, 0.5, 0.05]], C.peau2, { n: 6, cotes: 4 });      // front plissé, aucun œil
  // Feuille nasale
  for (const s of [-1, 1]) f.nappe([[[1.38, 0.0, 0], [1.42, 0.35, 0], [1.28, 0.75, 0], [1.05, 1.12, 0]], [[1.28, -0.05, 0.3 * s], [1.22, 0.3, 0.42 * s], [1.14, 0.6, 0.28 * s], [1.05, 1.12, 0]]], C.oreille); for (const s of [-1, 1]) f.boule([1.42, 0.02, 0.11 * s], 0.05, [0.6, 1.5, 0.7], 0x4a2a2a, { detail: 1 });
  // Gueule
  f.boule([0.72, -0.42, 0], 0.5, [1.1, 0.45, 0.88], C.bouche, { detail: 2 }); f.sous([0.15, -0.42, 0], [0, 0, -ouvre], () => { f.boule([0.6, -0.12, 0], 0.55, [1.15, 0.32, 0.85], (x, y) => (y > 0.35 ? C.bouche : C.poil2), { detail: 2 }); for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4, c = Math.cos(a), s = Math.sin(a), l = Math.abs(i - 4) === 2 ? 0.46 : 0.18; f.tige([0.6 + c * 0.52, 0.0, s * 0.4], [0.6 + c * 0.5, l, s * 0.38], 0.06, 0.005, C.dent, { mat: 2, cotes: 4 }); } });
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.4, c = Math.cos(a), s = Math.sin(a), l = Math.abs(i - 4) === 2 ? 0.62 : 0.2; f.tige([0.76 + c * 0.55, -0.38, s * 0.48], [0.76 + c * 0.54, -0.38 - l, s * 0.45], 0.07, 0.005, C.dent, { mat: 2, cotes: 4 }); }
  // Oreilles démesurées : une feuille creuse, nervures en travers
  for (const s of [-1, 1]) {
    f.ombre = f.ombre && 2; const base = V(-0.15, 0.55, 0.5 * s), axe = V(-0.12, 1, 0.52 * s).normalize(), av = V(1, 0.1, 0.35 * s), lat = axe.clone().cross(av).normalize(), H = 3.4; av.crossVectors(lat, axe).normalize();
    const pt = (u, k, d) => { const w = 0.12 + 1.02 * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - u * 0.15), p = base.clone().addScaledVector(axe, H * u).addScaledVector(lat, w * k).addScaledVector(av, (Math.abs(k) ** 1.6) * w * 0.75 - 0.1 - u * u * 0.4 + d); return [p.x, p.y, p.z]; };
    const G = d => Array.from({ length: 13 }, (_, i) => Array.from({ length: 9 }, (_, j) => pt(i / 12, j / 4 - 1, d)));
    f.nappe(G(0), (x, y, z) => { const u = V(x, y, z).sub(base).dot(axe) / H; return Math.floor(u * 12) % 2 ? mix(C.nerf, C.oreille, 0.72) : C.oreille; }); f.nappe(G(-0.07), C.poil2);
    f.tige([base.x + 0.25, base.y, base.z], [base.x + 0.35, base.y + 0.95, base.z + 0.2 * s], 0.16, 0.02, C.peau, { cotes: 5 });
  }
}
/** Collerette et touffes de poils : pointes couchées vers l'arrière sur une boule */
function touffes(f, c, r, n, dir, l, o = {}) { const al = graine(31); for (let i = 0; i < n; i++) { const v = V(al.entre(-1, 1), al.entre(-0.5, 1), al.entre(-1, 1)).normalize(), p = V(...c).add(v.clone().multiply(V(...r)).multiplyScalar(0.94)), e = p.clone().addScaledVector(v, l * 0.45).addScaledVector(V(...dir), l); f.tige([p.x, p.y, p.z], [e.x, e.y, e.z], 0.2, 0.01, [C.poil, C.poil2, C.poil3][i % 3], { cotes: 4, ...o }); } }
export function ecouteur(phase) {
  const f = new Bete(702, 0.08), P2 = phase === 2;
  if (!P2) {
    f.tube([[-3.1, 1.35, 0, 0.35], [-2.5, 1.6, 0, 0.72], [-1.2, 2.15, 0, 0.98, 0.85], [0.3, 2.75, 0, 1.3, 1.1], [1.3, 2.95, 0, 1.0, 0.9], [1.9, 2.95, 0, 0.7]], (x, y, z, u, a) => (Math.abs(a) > 2.1 ? C.poil3 : Math.abs(a) < 0.5 ? C.poil2 : C.poil), { n: 16, cotes: 11 });
    touffes(f, [0.7, 2.9, 0], [1.25, 1.1, 1.3], 90, [-0.75, 0.1, 0], 0.62); touffes(f, [-1.2, 2.2, 0], [1.3, 0.9, 1.0], 50, [-0.9, 0, 0], 0.45);
    f.sous([2.65, 2.85, 0], [0, 0, -0.18], () => tete(f, 0.62));
    for (const s of [-1, 1]) {
      const av = s > 0 ? 0.5 : -0.35, ep = [0.7, 3.2, 1.0 * s], co = [-0.9 + av * 0.4, 4.3, 2.5 * s], po = [2.0 + av, 0.42, 3.1 * s];
      f.tube([[...ep, 0.5], [...lerp(ep, co, 0.5), 0.4], [...co, 0.28]], C.poil2, { n: 7, cotes: 7 }); f.tube([[...co, 0.28], [...lerp(co, po, 0.35), 0.27], [...po, 0.22]], C.os, { n: 7, cotes: 7 }); f.boule(co, 0.32, [1, 1, 1], C.os, { detail: 1 });
      f.main(po, 0.15 * s, 0.36, C.os, C.griffe, [[-0.6, 0.5], [0, 0.62], [0.6, 0.5]]);
      // Trois doigts repliés vers l'arrière, la peau de l'aile pend entre eux
      const D = [[po, [-0.6, 2.5, 3.9 * s], [-3.9, 2.9, 3.0 * s]], [po, [-0.6, 1.3, 4.1 * s], [-4.1, 1.35, 3.3 * s]], [po, [-0.4, 0.55, 3.7 * s], [-3.4, 0.25, 3.0 * s]]].map(q => { const g = ligne(q); f.tube([0, 0.25, 0.5, 0.75, 1].map((t, i) => [...g(t), 0.13 - i * 0.022]), C.os, { n: 9, cotes: 5 }); return g; });
      const bras = ligne([po, lerp(po, co, 0.5), co, lerp(co, [-2.4, 2.1, 0.6 * s], 0.5), [-2.7, 1.7, 0.6 * s]]);
      voile(f, bras, D[0], 0.12, [0, -0.35, 0.1 * s], 9); voile(f, D[0], D[1], 0.2, [0, 0, 0.35 * s]); voile(f, D[1], D[2], 0.2, [0, 0, 0.25 * s]);
      // Pattes arrière
      f.tube([[-2.3, 1.5, 0.5 * s, 0.42], [-2.2, 1.45, 1.35 * s, 0.3], [-3.2, 0.7, 1.5 * s, 0.2], [-3.3, 0.25, 1.5 * s, 0.17]], C.poil2, { n: 8, cotes: 7 }); f.main([-3.3, 0.2, 1.5 * s], 0.3 * s, 0.24, C.peau2, C.griffe, [[-0.5, 0.4], [0, 0.5], [0.5, 0.4]]);
    }
    return monter(f, { membrane: { roughness: 0.6 } });
  }
  // Phase 2 : il se cabre, ailes ouvertes ; le ventre brille et les ailes laissent passer la lumière
  f.sous([-0.1, 0.1, 0], [0, 0, 0.32], () => {
    f.tube([[-0.9, 1.5, 0, 0.5], [-0.8, 2.3, 0, 0.85, 0.6], [-0.75, 3.4, 0, 1.2, 0.7], [-0.45, 4.35, 0, 1.35, 1.05], [-0.1, 5.05, 0, 0.9, 0.8], [0.3, 5.5, 0, 0.65]], C.poil2, { n: 14, cotes: 11, haut: [-1, 0, 0], os: 2 });
    f.boule([0.2, 2.75, 0], 1, [1.45, 1.6, 1.62], (x, y, z) => mix(0xffb850, 0xd2441a, Math.hypot(x * 0.55 - 0.3, y, z) * 0.95), { detail: 3, mat: 3, bosse: 0.02, os: 1 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const y = 3.75 - i * 0.44, k = Math.sqrt(Math.max(0.1, 1 - ((y - 2.75) / 1.72) ** 2)); f.tube([[-0.7, y + 0.25, 1.15 * s, 0.13], [0.35, y + 0.12, 1.62 * k * s, 0.12], [1.15 * k + 0.2, y - 0.02, 1.05 * k * s, 0.1], [1.45 * k + 0.22, y - 0.14, 0.42 * k * s, 0.04]], 0x6a2c2a, { n: 9, cotes: 5, os: 1 }); }
    touffes(f, [-0.35, 4.5, 0], [1.15, 0.85, 1.35], 90, [0.1, -0.75, 0], 0.62, { os: 2 });
    f.ombre = 1; f.sous([0.75, 6.0, 0], [0, 0, -0.42], () => tete(f, 0.85)); f.ombre = 0;
    for (const s of [-1, 1]) {
      const ep = [-0.5, 4.6, 1.1 * s], co = [-1.1, 4.9, 2.9 * s], po = [-0.5, 6.2, 4.4 * s];
      f.tube([[...ep, 0.5], [...lerp(ep, co, 0.5), 0.4], [...co, 0.26]], C.poil2, { n: 7, cotes: 7, haut: [1, 0, 0] }); f.tube([[...co, 0.27], [...lerp(co, po, 0.4), 0.25], [...po, 0.18]], C.os, { n: 7, cotes: 7, haut: [1, 0, 0], os: 1 });
      f.griffe(po, [0.35, 6.75, 4.5 * s], 0.14, C.griffe, { courbe: [0, 0.3, 0] }); f.griffe(po, [0.1, 7.0, 4.1 * s], 0.12, C.griffe, { courbe: [0, 0.2, 0] });
      const D = [[po, [-0.6, 6.7, 6.0 * s], [-0.9, 5.6, 7.4 * s]], [po, [-0.6, 5.0, 5.9 * s], [-0.7, 3.0, 6.5 * s]], [po, [-0.9, 4.2, 4.8 * s], [-0.7, 1.9, 4.5 * s]]].map(q => { const g = ligne(q); f.tube([0, 0.25, 0.5, 0.75, 1].map((t, i) => [...g(t), 0.14 - i * 0.024]), 0x5e3c3a, { n: 9, cotes: 5, haut: [1, 0, 0], os: 1 }); return g; });
      const bras = ligne([po, lerp(po, co, 0.5), co, [-1.0, 3.6, 1.5 * s], [-0.8, 1.6, 0.9 * s]]);
      voile(f, bras, D[2], 0.2, [-0.45, 0, 0], 10, 5); voile(f, D[2], D[1], 0.22, [-0.35, 0, 0]); voile(f, D[1], D[0], 0.22, [-0.3, 0, 0]);
    }
  }, 0.88);
  for (const s of [-1, 1]) { f.tube([[-0.9, 1.6, 0.6 * s, 0.5], [0.2, 1.45, 1.35 * s, 0.38], [-0.5, 0.65, 1.55 * s, 0.24], [-0.3, 0.25, 1.55 * s, 0.2]], C.poil2, { n: 9, cotes: 7, os: 2 }); f.main([-0.35, 0.22, 1.55 * s], 0.25 * s, 0.32, C.peau2, C.griffe, [[-0.55, 0.5], [0, 0.62], [0.55, 0.5]]); }
  return monter(f, { membrane: { roughness: 0.6 }, ventre: { opacity: 0.62 }, lueurs: [{ c: [-0.6, 2.8, 0], r: 6.6, force: 0.56 }], braise: [-0.5, 2.75, 0, 1.3, 0.3], lumiere: 2.9 });
}
export const TRACE = 'griffes';
export const CADRE = { pres: { y: 2.5, d: 20.5, f: 42 }, ventre: { y: 3.35, d: 22, f: 80, h: 17 }, jeu: { x: -3.2, z: -2.4, f: 35 }, jeu2: { x: 0.2, z: -0.4, f: 80 } };
