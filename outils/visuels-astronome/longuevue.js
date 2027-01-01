// 2. La Longue-Vue : à force de regarder le ciel, sa tête est devenue sa lunette. Un corps pendu sous un télescope, porté par un trépied d'insecte.
import { Corps, monter, astre, etoile, halo, mix, graine, TOUR, rad, V } from './base.js';
const C = { patine: 0x4fa08c, patine2: 0x35756a, patine3: 0x7cc4ac, laiton: 0xd8a044, laiton2: 0x8a5e28, bois: 0x7a4a2a, bois2: 0x53301c, manteau: 0x8a2c34, manteau2: 0x5c1c28, peau: 0xc0a894, peau2: 0x8a7264, blanc: 0xf4ecd8, chemise: 0xc8bca0 };
export function longuevue(phase) {
  const f = new Corps(822, 0.07), P2 = phase === 2, H = P2 ? 4.9 : 4.55, inc = P2 ? 0.42 : 0.1;
  // Trépied : trois pattes doubles, genou haut, pointe de fer
  for (const a of [180, 74, -74]) { const r = rad(a), c = Math.cos(r), s = Math.sin(r), P = (d, y, e) => [-0.35 + c * d - s * e, y, s * d + c * e], g = a === 180 ? 2.1 : 2.25;
    for (const e of [-1, 1]) { f.tige(P(0.35, H - 0.55, 0.2 * e), P(g, H + 0.75, 0.13 * e), 0.1, 0.085, C.bois, { cotes: 6 }); f.tige(P(g, H + 0.75, 0.13 * e), P(3.75, 0.95, 0.07 * e), 0.1, 0.07, C.bois2, { cotes: 6 }); }
    f.tige(P(g, H + 0.75, -0.3), P(g, H + 0.75, 0.3), 0.21, 0.21, C.laiton, { mat: 2, cotes: 10 }); f.tige(P(3.0, 2.6, -0.2), P(3.0, 2.6, 0.2), 0.16, 0.16, C.laiton2, { mat: 2, cotes: 8 }); f.tige(P(3.72, 1.05, 0), P(3.8, 0.75, 0), 0.19, 0.16, C.laiton, { mat: 2, cotes: 8 }); f.tige(P(3.8, 0.78, 0), P(4.05, 0, 0), 0.13, 0.01, 0x8a8a90, { mat: 2, cotes: 5 }); }
  f.boule([-0.35, H - 0.45, 0], 0.52, [1, 0.7, 1], C.laiton2, { mat: 2, detail: 2 });
  // Corps du savant, pendu sous la lunette : manteau long, jambes maigres qui ne touchent plus le sol
  f.tube([[-0.25, H - 2.45, 0, 0.42, 0.3], [-0.2, H - 1.9, 0, 0.48, 0.36], [-0.12, H - 1.2, 0, 0.62, 0.42], [-0.1, H - 0.72, 0, 0.5, 0.34], [-0.05, H - 0.45, 0, 0.26]], (x, y, z, u, a) => (Math.abs(a) < 0.42 ? C.chemise : C.manteau), { n: 12, cotes: 12, haut: [1, 0, 0] });
  for (const s of [-1, 1]) { f.nappe([[[0.28, H - 0.75, 0.16 * s], [0.1, H - 0.72, 0.5 * s]], [[0.42, H - 1.3, 0.2 * s], [0.2, H - 1.3, 0.64 * s]], [[0.34, H - 2.0, 0.17 * s], [0.14, H - 2.0, 0.54 * s]]], C.manteau2); for (let i = 0; i < 3; i++) f.boule([0.4 - i * 0.02, H - 1.25 - i * 0.28, 0.15 * s], 0.05, [1, 1, 1], C.laiton, { mat: 2, detail: 0 }); }
  const al = graine(9); for (let i = 0; i < 12; i++) { const a = 0.55 + i / 11 * (TOUR - 1.1), l = 1.15 + 0.35 * Math.sin(i * 1.9), b = 0.3; f.nappe([0, 0.4, 0.75, 1].map((u, j) => [-1, 1].map(q => { const A = a + q * b * (j === 3 ? 0.35 : 1), R = 0.4 + u * 0.34 + (i % 2) * 0.05; return [-0.25 + Math.cos(A) * R - u * 0.2, H - 2.35 - u * l, Math.sin(A) * R * 1.1]; })), i % 2 ? C.manteau : C.manteau2); }
  for (const s of [-1, 1]) { const g = [0.12, H - 3.25, 0.2 * s], p = [-0.15 - 0.15 * s, H - 4.05, 0.24 * s]; f.tube([[-0.2, H - 2.4, 0.18 * s, 0.17], [...g, 0.11]], C.peau2, { n: 4, cotes: 7, haut: [1, 0, 0] }); f.tube([[...g, 0.11], [(g[0] + p[0]) / 2 - 0.05, (g[1] + p[1]) / 2, g[2], 0.12], [...p, 0.07]], C.peau, { n: 5, cotes: 7, haut: [1, 0, 0] }); f.tube([[...p, 0.08], [p[0] + 0.16, p[1] - 0.13, p[2], 0.09], [p[0] + 0.34, p[1] - 0.28, p[2], 0.04]], C.peau, { n: 4, cotes: 6 }); }
  // Bras trop longs : l'un règle la mise au point, l'autre tient un compas
  const bras = (ep, c, h) => { f.boule(ep, 0.24, [1, 1, 1], C.manteau, { detail: 2 }); f.tube([[...ep, 0.21], [...c, 0.17]], C.manteau, { n: 5, cotes: 8, haut: [1, 0, 0] }); f.tore([c[0], c[1], c[2]], [h[0] - c[0], h[1] - c[1], h[2] - c[2]], 0.17, 0.05, C.laiton, { mat: 2, n: 10 }); f.tube([[...c, 0.11], [(c[0] + h[0]) / 2, (c[1] + h[1]) / 2, (c[2] + h[2]) / 2, 0.12], [...h, 0.075]], C.peau, { n: 5, cotes: 7, haut: [1, 0, 0] }); };
  bras([-0.05, H - 0.8, 0.58], [0.45, H - 1.5, 1.5], [1.25, H - 0.35, 1.05]); f.paume([1.25, H - 0.35, 1.05], [0.35, 1, -0.4], [0, 0, -1], 0.15, 0.5, 0.5, C.peau, C.peau2);
  bras([-0.05, H - 0.8, -0.58], [0.5, H - 1.75, -1.35], [1.55, H - 2.0, -1.75]); f.paume([1.55, H - 2.0, -1.75], [1, -0.25, -0.2], [0, 0, 1], 0.15, 0.5, 0.6, C.peau, C.peau2);
  f.boule([1.95, H - 1.9, -1.8], 0.1, [1, 1, 1], C.laiton, { mat: 2 }); for (const s of [-1, 1]) f.tige([1.95, H - 1.9, -1.8], [2.3 + 0.1 * s, H - 3.05, -1.85 + 0.35 * s], 0.055, 0.012, C.laiton, { mat: 2, cotes: 5 });
  // La lunette, à la place de la tête
  f.sous([-0.05, H + 0.35, 0], [0, 0, inc], () => {
    const t = (a, b, ra, rb, c, m = 5) => f.tige([a, 0, 0], [b, 0, 0], ra, rb, c, { mat: m, cotes: 14 }), pat = (x, y, z) => (Math.sin(y * 9 + x * 4) > 0.6 ? C.patine3 : Math.sin(x * 7 + y * 3) < -0.72 ? C.patine2 : C.patine);
    t(-2.75, -2.45, 0.5, 0.36, C.laiton, 2); t(-2.45, -1.5, 0.3, 0.3, C.laiton2, 2); t(-1.5, -0.35, 0.5, 0.52, pat); t(-0.35, 1.15, 0.7, 0.74, pat);
    for (const [x, r] of [[-1.5, 0.56], [-0.35, 0.78], [0.35, 0.79], [1.15, 0.82]]) f.tige([x - 0.08, 0, 0], [x + 0.08, 0, 0], r, r, C.laiton, { mat: 2, cotes: 16 });
    f.tige([-0.1, 0.72, 0], [-0.1, 0.95, 0], 0.1, 0.1, C.laiton2, { mat: 2 }); f.tige([-1.1, 0.95, 0], [0.75, 0.95, 0], 0.13, 0.16, C.laiton, { mat: 2, cotes: 9 }); for (const s of [-1, 1]) { f.roue([0.75, -0.25, 0.86 * s], [0, 0, 1], 0.26, 0.06, 10, C.laiton, { coeur: C.laiton2 }); }
    if (!P2) {
      t(1.15, 2.5, 0.95, 1.02, pat); f.geo(new T3Cone(1.02, 1.5, 0.75), M(2.5), C.patine2, { mat: 5 }); f.tore([3.24, 0, 0], [1, 0, 0], 1.5, 0.1, C.laiton, { mat: 2, n: 22, cotes: 6 }); f.tige([2.42, 0, 0], [2.58, 0, 0], 1.1, 1.1, C.laiton, { mat: 2, cotes: 16 });
      // L'œil : globe injecté de sang, iris doré, pupille en étoile
      const E = [[0, 0xfff2a8], [0.3, 0xffd050], [0.44, 0xff9a20], [0.56, 0x8a3410], [0.62, C.blanc], [0.78, C.blanc], [0.9, 0xe0b49c], [0.98, 0xc08a78], [1, 0x201018]], ring = r => Array.from({ length: 29 }, (_, i) => [2.45 + 1.03 * Math.sqrt(Math.max(0, 1 - r * r)), Math.cos(i / 28 * TOUR) * r * 1.12, Math.sin(i / 28 * TOUR) * r * 1.12]); E.forEach(([r, t], i) => { if (E[i + 1]) f.nappe([ring(r), ring(E[i + 1][0])], t, { mat: i < 3 ? 1 : 5, os: 1 }); });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TOUR, l = i % 2 ? 0.24 : 0.42, x = 2.45 + 1.045; f.nappe([[[x, 0, 0], [x - 0.01, Math.cos(a - 0.35) * 0.12, Math.sin(a - 0.35) * 0.12]], [[x - 0.01, Math.cos(a + 0.35) * 0.12, Math.sin(a + 0.35) * 0.12], [x - 0.085 * l / 0.42, Math.cos(a) * l, Math.sin(a) * l]]], 0x14060a, { mat: 1, os: 1 }); }
      for (let i = 0; i < 13; i++) { const a = i / 13 * TOUR + Math.sin(i * 5) * 0.15, P = (r, b) => [2.45 + 0.92 * 1.12 * Math.sqrt(Math.max(0, 1 - r * r)) + 0.012, Math.cos(b) * r * 1.13, Math.sin(b) * r * 1.13]; f.tube([[...P(0.96, a), 0.03], [...P(0.84, a + 0.1), 0.024], [...P(0.74, a - 0.04), 0.016], [...P(0.64 + (i % 3) * 0.03, a + 0.08), 0.004]], 0xc02a20, { n: 6, cotes: 4, mat: 5 }); }
      for (const s of [-1, 1]) f.tube([[2.75, 0, -1.22, 0.1], [3.1, 0.62 * s, -0.9, 0.17], [3.3, 0.86 * s, 0, 0.2], [3.1, 0.62 * s, 0.9, 0.17], [2.75, 0, 1.22, 0.1]], C.patine2, { n: 12, cotes: 6, mat: 5 });      // paupières de métal
    } else {      // le tube a éclaté comme une fleur
      for (let i = 0; i < 9; i++) { const a = i / 9 * TOUR + 0.2, l = [1, 0.72, 0.92, 0.6, 1.05, 0.78, 0.95, 0.66, 0.88][i], q = [[1.1, 0.8, 1], [1.5, 1.08, 1], [1.85, 1.55, 0.86], [1.85, 1.55 + 0.75 * l, 0.62], [1.35, 1.6 + 1.35 * l, 0.42], [0.75, 1.55 + 1.6 * l, 0.06]], n = (e, dx) => q.map(([x, r, w], j) => [-1, -0.3, 0.4, 1].map((k, m) => { const b = a + k * w * 0.33 * 0.8 / Math.max(0.8, r * 0.62) + (j > 2 ? Math.sin(i * 3 + m * 2) * 0.05 : 0); return [x + dx, Math.cos(b) * (r + e), Math.sin(b) * (r + e)]; })); f.nappe(n(0, 0), (x, y, z) => mix(0xffb040, 0xa02808, (Math.hypot(y, z) - 0.9) * 0.85), { mat: 1, os: 1 }); f.nappe(n(0.02, -0.09), (x, y, z) => (Math.sin(y * 7 + z * 5) > 0.5 ? C.patine3 : C.patine), { mat: 5, os: 1 }); for (const m of [0, 3]) f.chaine(n(0.01, -0.04).map((L, j) => [...L[m], 0.05 - j * 0.006]), C.laiton, { mat: 2, cotes: 4, os: 1 }); }
    }
  });
  const pos = (x, y = 0) => [-0.05 + Math.cos(inc) * x - Math.sin(inc) * y, H + 0.35 + Math.sin(inc) * x + Math.cos(inc) * y, 0];
  if (P2) return monter(f, { lueurs: [{ c: pos(2.3), r: 4.4, force: 0.6 }], ajouts: [[etoile(1.15, { n: 50, l: 1.15, g: 14, coeur: 0xffffff, milieu: 0xffdc70, bord: 0xff7a1c }), ...pos(2.35)]] });
  return monter(f, { ajouts: [[halo(1.5, 0xffb030, 0.3), ...pos(3.5)]] });
}
import { T3 } from './base.js';
class T3Cone { constructor(r0, r1, l) { const g = new T3.CylinderGeometry(r1, r0, l, 22, 1, true); return g; } }
const M = x => new T3.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(x + 0.375, 0, 0);
export const CADRE = { pres: { x: 0.55, y: 2.95, d: 18, f: 48, h: 20 }, astre: { s: [1.8, 6.4, 0], x: 0.5, y: 4.0, d: 20, f: 54, h: 20 }, jeu: { f: 78 }, jeu2: { f: 84 } };
