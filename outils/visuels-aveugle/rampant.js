// 3. Le Rampant : un géant humain et décharné, devenu bête au fond du puits. La peau a repoussé sur ses yeux. En phase 2, il se retourne, ventre vers le ciel.
import { Bete, monter, mix, TOUR, V, T3, graine } from './base.js';
const C = { peau: 0xa0a6a4, peau2: 0x7e8686, peau3: 0xb2b6b0, creux: 0x767e80, veine: 0x7d8896, bouche: 0x3a0c14, gencive: 0x3a2526, dent: 0xd8ccae, cheveu: 0x1d1b24, cheveu2: 0x2b2833, ongle: 0x2c2620, cote: 0x9aa09c };
function tete(f, ouvre) {      // regarde +X ; menton vers -Y
  f.crane([0.02, 0.18, 0], 1, [1.06, 0.95, 0.82], [[[0.85, 0.2, 0.42], 0.42, 0.3], [[0.85, 0.2, -0.42], 0.42, 0.3], [[1, -0.18, 0.05], 0.1, 0.12], [[1, -0.18, -0.05], 0.1, 0.12]], (q, x, y) => (q > 0.04 ? mix(C.peau2, 0x4c5052, q * 1.25) : y > 0.5 ? C.peau2 : C.peau));
  for (const s of [-1, 1]) {      // orbites creuses, recouvertes de peau lisse
    f.boule([0.55, -0.12, 0.52 * s], 0.24, [1, 0.6, 0.7], C.peau, { detail: 1 });
  }
  // Mâchoire décrochée : bouche en hauteur, dents longues
  const h = 0.55 + ouvre; f.boule([0.62, -0.2 - h * 0.5, 0], 1, [0.42, h * 0.66, 0.42], C.bouche, { detail: 2 });
  for (const s of [-1, 1]) f.tube([[0.45, -0.1, 0.52 * s, 0.13], [0.42, -0.2 - h * 0.55, 0.52 * s, 0.1], [0.72, -0.25 - h, 0.3 * s, 0.13], [0.86, -0.28 - h, 0, 0.14]], C.peau, { n: 8, cotes: 6 });
  f.boule([0.68, -0.32 - h, 0], 0.32, [1, 0.55, 1.05], C.peau, { detail: 2 }); f.tube([[0.6, -0.14, -0.42, 0.08], [0.98, -0.12, -0.2, 0.09], [0.98, -0.12, 0.2, 0.09], [0.6, -0.14, 0.42, 0.08]], C.gencive, { n: 6, cotes: 5 });
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5, c = Math.cos(a), s = Math.sin(a), l = 0.24 + (i * 5 % 3) * 0.08; f.tige([0.58 + c * 0.42, -0.16, s * 0.42], [0.6 + c * 0.38, -0.18 - l, s * 0.38], 0.055, 0.02, C.dent, { mat: 2, cotes: 4 }); f.tige([0.52 + c * 0.38, -0.18 - h, s * 0.38], [0.56 + c * 0.36, -0.2 - h + l, s * 0.35], 0.05, 0.02, C.dent, { mat: 2, cotes: 4 }); }
}
/** Longues mèches mouillées, du crâne vers le bas du monde. c : centre du crâne ; r : rayon ; sol : hauteur où elles s'arrêtent */
function cheveux(f, c, r, n, l, haut = 1) { const al = graine(17); for (let i = 0; i < n; i++) { const a = al.entre(1.0, TOUR - 1.0), e = al.entre(0.1, 1.0), x = c[0] - 0.15 + Math.cos(a) * r * Math.sin(e) * 1.1, z = c[2] + Math.sin(a) * r * 0.95 * Math.sin(e), y = c[1] + haut * r * Math.cos(e) * 0.95, x1 = c[0] - 0.2 + Math.cos(a) * r * 1.2, z1 = c[2] + Math.sin(a) * r * 1.12, L = l * al.entre(0.6, 1), yb = Math.max(0.05, c[1] - L); f.tube([[x, y, z, 0.1], [(x + x1) / 2 + Math.cos(a) * 0.1, haut > 0 ? c[1] + r * 0.45 : c[1] - r * 0.6, (z + z1) / 2 + Math.sin(a) * 0.12, 0.1], [x1, (c[1] + yb) / 2, z1, 0.07], [x1 + al.entre(-0.2, 0.1), yb, z1 + al.entre(-0.15, 0.15), 0.01]], i % 3 ? C.cheveu : C.cheveu2, { n: 6, cotes: 4, os: 1 }); } }
const DOIGTS = [[-0.95, 0.75], [-0.4, 1.25], [-0.05, 1.4], [0.3, 1.25], [0.7, 1.0]];
export function rampant(phase) {
  const f = new Bete(703, 0.07), P2 = phase === 2, mains = s => DOIGTS.map(([a, l]) => [a * s, l]);
  const bras = (ep, co, po, a, s) => {
    f.boule(ep, 0.52, [1, 0.95, 1], C.peau, { detail: 2 }); f.tube([[...ep, 0.42], [ep[0] * 0.6 + co[0] * 0.4, ep[1] * 0.6 + co[1] * 0.4, ep[2] * 0.6 + co[2] * 0.4, 0.38], [...co, 0.24]], C.peau, { n: 7, cotes: 8, haut: [1, 0, 0] }); f.boule(co, 0.29, [1, 1.1, 1], C.peau3, { detail: 1 });
    f.tube([[...co, 0.24], [co[0] * 0.65 + po[0] * 0.35, co[1] * 0.65 + po[1] * 0.35, co[2] * 0.65 + po[2] * 0.35, 0.33], [po[0] * 0.8 + co[0] * 0.2, po[1] * 0.8 + co[1] * 0.2, po[2] * 0.8 + co[2] * 0.2, 0.2], [...po, 0.19]], (x, y, z, u, q) => (Math.abs(q) < 0.4 ? C.veine : C.peau), { n: 10, cotes: 8, haut: [1, 0, 0] }); f.main(po, a, 0.42, C.peau, C.ongle, mains(s));
  };
  const jambe = (ha, ge, ch, a, s) => { f.tube([[...ha, 0.5], [ha[0] * 0.5 + ge[0] * 0.5, ha[1] * 0.5 + ge[1] * 0.5, ha[2] * 0.5 + ge[2] * 0.5, 0.42], [...ge, 0.27]], C.peau, { n: 7, cotes: 8, haut: [1, 0, 0] }); f.boule(ge, 0.32, [1, 1.1, 1], C.peau3, { detail: 1 }); f.tube([[...ge, 0.27], [ge[0] * 0.65 + ch[0] * 0.35, ge[1] * 0.65 + ch[1] * 0.35, ge[2] * 0.65 + ch[2] * 0.35, 0.34], [...ch, 0.17]], C.peau, { n: 8, cotes: 8, haut: [1, 0, 0] }); f.main(ch, a, 0.4, C.peau2, C.ongle, [[-0.45, 0.62], [-0.15, 0.7], [0.15, 0.66], [0.42, 0.55]]); };
  const bosses = (x, y, z, u, a) => (Math.abs(a) > 2.2 ? C.peau3 : Math.abs(a) < 0.35 ? C.peau2 : C.peau);
  if (!P2) {
    f.tube([[-3.0, 1.9, 0, 0.4], [-2.5, 2.3, 0, 0.72, 0.55], [-1.6, 2.95, 0, 0.55, 0.46], [-0.6, 3.25, 0, 0.92, 0.72], [0.4, 3.05, 0, 1.18, 0.88], [1.1, 2.7, 0, 0.95, 0.68], [1.6, 2.45, 0, 0.42]], bosses, { n: 20, cotes: 12 });
    for (let i = 0; i < 11; i++) { const u = i / 10, x = -2.7 + u * 4.0, y = 2.35 + Math.sin(u * 2.35 + 0.35) * 1.62 - 0.02; f.boule([x, y - (u < 0.15 ? 0.1 : 0), 0], 0.21, [0.8, 0.9, 0.8], C.peau3, { detail: 1 }); f.griffe([x, y + 0.1, 0], [x - 0.16, y + 0.38, 0], 0.1, C.peau2, { mat: 0, courbe: [0, 0, 0] }); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 0.85 - i * 0.34, k = [0.92, 1.05, 1.08, 1.02, 0.92, 0.78][i], y = [2.85, 3.02, 3.12, 3.18, 3.18, 3.1][i]; f.tube(Array.from({ length: 6 }, (_, j) => { const a = 0.45 + j / 5 * 1.9; return [x - j * 0.05, y + Math.cos(a) * 0.86 * k, Math.sin(a) * 1.17 * k * s, 0.085]; }), C.cote, { n: 8, cotes: 5 }); }
    for (const s of [-1, 1]) f.boule([0.35, 3.62, 0.62 * s], 0.5, [1.0, 0.42, 0.62], C.peau3, { detail: 2, rx: 0.5 * s, rz: -0.35 });
    f.tube([[1.4, 2.5, 0, 0.42], [2.0, 2.35, 0, 0.32], [2.6, 2.45, 0, 0.36]], C.peau, { n: 5, cotes: 8 }); f.sous([3.1, 2.55, 0], [0.22, 0, 0.12], () => tete(f, 0.42)); cheveux(f, [3.0, 2.7, 0], 0.95, 52, 2.3);
    bras([0.9, 2.75, 1.15], [1.6, 4.1, 2.7], [4.1, 0.3, 2.5], -0.05, 1); bras([0.8, 2.75, -1.15], [0.2, 4.2, -2.6], [2.0, 0.3, -3.5], -0.35, -1);
    jambe([-2.6, 2.2, 0.5], [-1.5, 3.7, 1.95], [-2.9, 0.32, 2.7], 0.35, 1); jambe([-2.6, 2.2, -0.5], [-2.7, 3.7, -1.9], [-4.3, 0.32, -2.1], -0.3, -1);
    return monter(f, { peau: { roughness: 0.5 } });
  }
  // Phase 2 : retourné, en pont ; la tête pend à l'envers et le ventre gonflé est offert au ciel
  f.tube([[-2.9, 1.75, 0, 0.42], [-2.3, 1.95, 0, 0.85, 0.62], [-1.2, 2.0, 0, 1.25, 0.6], [0.2, 2.35, 0, 1.25, 0.7], [1.0, 2.75, 0, 1.2, 0.82], [1.6, 2.6, 0, 0.75, 0.6], [2.0, 2.35, 0, 0.4]], C.peau, { n: 18, cotes: 12 });
  f.boule([-0.75, 3.0, 0], 1, [1.72, 1.5, 1.62], (x, y, z) => mix(0xffb850, 0xd2441a, Math.hypot(x, y * 0.6 - 0.2, z) * 0.95), { detail: 3, mat: 3, bosse: 0.02, os: 1 }); f.boule([-0.85, 4.48, 0], 0.13, [1.2, 0.6, 1.2], 0x7a2c1c, { detail: 1, os: 1 });
  // La cage thoracique s'est ouverte sur les côtés du ventre
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 1.2 - i * 0.44, m = i / 5; f.tube([[x, 2.5, 1.2 * s, 0.14], [x - 0.1, 3.2 + m * 0.2, (1.42 + 0.35 * Math.sin(m * 3.1)) * s, 0.13], [x - 0.15, 3.85 + 0.35 * Math.sin(m * 2.6), (0.98 + 0.3 * m) * s, 0.1], [x - 0.12, 4.0 + 0.62 * Math.sin(m * 2.6), (0.42 + 0.34 * m) * s, 0.03]], 0x7c4038, { n: 10, cotes: 5, os: 1 }); }
  f.tube([[1.85, 2.45, 0, 0.42], [2.5, 2.25, 0, 0.32], [2.95, 1.9, 0, 0.36]], C.peau, { n: 5, cotes: 8, os: 2 }); f.ombre = 2; f.sous([3.25, 1.6, 0], [Math.PI, 0, 0.35], () => tete(f, 0.55)); f.ombre = 0; cheveux(f, [3.1, 1.55, 0], 0.9, 46, 1.7, -1);
  for (const s of [-1, 1]) { bras([1.1, 2.6, 1.15 * s], [1.2 + 0.3 * s, 4.0, 2.75 * s], [2.6 + 0.5 * s, 0.3, 3.3 * s], 0.6 * s, s); jambe([-2.4, 1.95, 0.6 * s], [-3.0 - 0.3 * s, 3.9, 1.7 * s], [-4.1 + 0.4 * s, 0.32, 2.5 * s], Math.PI - 0.5 * s, s); }
  return monter(f, { peau: { roughness: 0.5 }, ventre: { opacity: 0.62 }, lueurs: [{ c: [-0.75, 2.9, 0], r: 3.4, force: 0.75 }], braise: [-0.7, 3.05, 0.1, 1.45, 0.75], lumiere: 3 });
}
export const TRACE = 'mains';
export const CADRE = { pres: { x: 0.3, y: 1.9, d: 18.5, f: 40, h: 22 }, ventre: { y: 1.9, d: 18.5, f: 32, h: 28 }, jeu: { x: -2.8, z: -2.4, f: 32, b: [2.6, 5.4] }, jeu2: { x: -0.2, z: -1.4, f: 38, b: [-4.4, 2.4], p: [5.0, 1.4] } };
