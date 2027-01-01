// 1. Le Planétaire : un vieil homme décharné, prisonnier de la sphère de laiton qu'il a bâtie. Plus de jambes : des rouages et un balancier.
import { Corps, monter, astre, etoile, halo, mix, graine, TOUR } from './base.js';
const C = { peau: 0xa98f74, peau2: 0x654e3e, cote: 0xbda585, laiton: 0xd8a044, laiton2: 0x94662a, bronze: 0x5c3e1e, barbe: 0xe2e2dc, barbe2: 0xb0b6bc, drap: 0x27508a, drap2: 0x1b3763, oeil: 0xaee8ff, chaud: 0xff8a30 };
const HY = 3.9;
export function planetaire(phase, pris = []) {
  const f = new Corps(811, 0.07), P2 = phase === 2, peau = P2 ? 0x3a1810 : C.peau, peau2 = P2 ? 0x1c0a08 : C.peau2, cote = P2 ? 0x5a2414 : C.cote;
  // Sphère armillaire : un grand cercle de face, l'écliptique qui porte les astres, deux cercles inclinés
  const brule = (x, y, z) => mix(0xff5a14, 0xffd890, 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 5 + y)), k = P2 ? 1.16 : 1;
  const lai = P2 ? brule : (x, y, z) => (Math.abs(y) > 0.1 ? C.laiton2 : C.laiton), L = P2 ? { mat: 1 } : { mat: 2 }, crans = { crans: 48, cranT: P2 ? 0xfff0c0 : C.bronze, cranMat: P2 ? 1 : 2 };
  f.armille([0, HY, 0], 2.72 * k, 0.17, 0.07, [0, 0, Math.PI / 2], lai, { ...L, ...crans });
  f.armille([0, HY, 0], 3.12 * k, 0.15, 0.07, P2 ? [0.42, 0, -0.2] : [0.16, 0, -0.14], lai, { ...L, ...crans });
  f.armille([0, HY, 0], 2.48 * k, 0.09, 0.05, P2 ? [0.5, 0, -0.95] : [0.35, 0, -0.9], P2 ? brule : C.laiton2, L); f.armille([0, HY, 0], 2.9 * k, 0.07, 0.05, P2 ? [-0.7, 0, -0.7] : [-0.6, 0, -0.62], P2 ? brule : C.laiton2, L);
  // Axe du monde, qui traverse la sphère derrière lui
  f.tige([-1.0, HY + 3.35 * k, 0], [-0.55, HY + 2.3, 0], 0.03, 0.1, C.laiton, { mat: 2 }); f.boule([-1.0, HY + 3.35 * k, 0], 0.2, [1, 1, 1], P2 ? 0xffe0a0 : C.laiton, { mat: P2 ? 1 : 2, detail: 1 });
  // Torse décharné
  f.tube([[-0.12, HY - 1.35, 0, 0.26, 0.2], [-0.08, HY - 0.9, 0, 0.42, 0.27], [0, HY - 0.3, 0, 0.62, 0.42], [0.02, HY + 0.2, 0, 0.72, 0.46], [-0.02, HY + 0.55, 0, 0.5, 0.3], [0.1, HY + 0.85, 0, 0.17]], (x, y, z, u, a) => (Math.abs(a) < 0.2 || y < HY - 0.75 ? peau2 : peau), { n: 14, cotes: 12, haut: [1, 0, 0] });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = HY + 0.3 - i * 0.18, r = [0.62, 0.7, 0.72, 0.68, 0.6, 0.5][i]; f.tube([[0.44 * r / 0.7, y - 0.1, 0.06 * s, 0.045], [0.4 * r / 0.7, y - 0.02, 0.36 * s, 0.05], [0.1, y + 0.08, (r + 0.05) * s, 0.045], [-0.3, y + 0.16, 0.5 * r * s, 0.03]], cote, { n: 8, cotes: 5 }); }
  for (const s of [-1, 1]) f.tube([[0.34, HY + 0.52, 0.05 * s, 0.05], [0.34, HY + 0.6, 0.35 * s, 0.06], [0.05, HY + 0.62, 0.74 * s, 0.05]], cote, { n: 5, cotes: 5 });
  // Bras en croix, poignets rivés au cercle
  for (const s of [-1, 1]) {
    const h = P2 ? [0.1, HY + 1.95, 2.35 * s] : [0.1, HY + 1.35, 2.3 * s], c = P2 ? [0.15, HY + 1.05, 1.5 * s] : [0.28, HY + 0.42, 1.52 * s]; f.boule([0, HY + 0.5, 0.72 * s], 0.23, [1, 1, 1], peau, { detail: 2 });
    f.tube([[0, HY + 0.5, 0.72 * s, 0.17], [(c[0]) * 0.5, (HY + 0.5 + c[1]) / 2 - 0.05, (0.72 * s + c[2]) / 2, 0.17], [...c, 0.11]], peau, { n: 6, cotes: 7, haut: [1, 0, 0] }); f.boule(c, 0.14, [1, 1, 1], peau2, { detail: 1 }); f.tube([[...c, 0.11], [(c[0] * 2 + h[0]) / 3, (c[1] * 2 + h[1]) / 3, (c[2] * 2 + h[2]) / 3, 0.14], [...h, 0.085]], peau, { n: 6, cotes: 7, haut: [1, 0, 0] });
    const d = [0, h[1] - c[1], h[2] - c[2]]; f.paume(h, d, [1, 0, 0], 0.17, 0.5, P2 ? 0.1 : 0.55, peau, peau2); f.sous(h, [0, 0, 0], () => f.tore([0, -0.08, -0.04 * s], d, 0.15, 0.06, C.laiton2, { mat: 2, n: 12 })); f.tige(h, [0, h[1] + d[1] * 0.25, h[2] + d[2] * 0.25], 0.05, 0.07, C.laiton2, { mat: 2 });
  }
  // Tête, longue barbe et cheveux qui flottent
  f.tube([[0.04, HY + 0.7, 0, 0.17], [0.16, HY + 1.15, 0, 0.15]], peau, { n: 3, cotes: 7, haut: [1, 0, 0] });
  f.sous([0.3, HY + 1.42, 0], [0, 0, P2 ? 0.55 : 0.12], () => vieux(f, peau, peau2, P2), 0.6);
  // Étole bleue nouée à la taille, puis les rouages à la place des jambes
  const al = graine(3); for (let i = 0; i < 13; i++) { const a = i / 13 * TOUR, l = al.entre(0.7, 1.5), r = 0.34; f.nappe([0, 0.35, 0.7, 1].map((u, j) => [-1, 1].map(q => { const b = a + q * 0.27 * (1 - u * 0.5), R = r + u * (0.3 + 0.16 * Math.sin(i * 2.1)) + (j === 3 ? 0.08 : 0); return [-0.1 + Math.cos(b) * R - u * 0.15, HY - 1.15 - u * l, Math.sin(b) * R * 1.15]; })), P2 ? (i % 2 ? 0x3a140c : 0x5a1e0c) : i % 3 ? C.drap : C.drap2); }
  f.tore([-0.1, HY - 1.15, 0], [0, 1, 0], 0.36, 0.1, C.laiton, { mat: 2, n: 14 });
  const axe = [[-0.1, HY - 1.3, 0], [-0.14, HY - 2.1, 0], [-0.12, HY - 3.0, 0]]; f.chaine([[...axe[0], 0.14], [...axe[1], 0.1], [...axe[2], 0.06]], C.bronze, { mat: 2, cotes: 8 });
  f.roue([-0.05, HY - 1.62, 0.05], [1, 0.15, 0.2], 0.5, 0.07, 14, C.laiton, { coeur: C.bronze }); f.roue([0.1, HY - 2.1, -0.3], [1, 0, -0.25], 0.36, 0.06, 11, C.laiton2, { coeur: C.laiton }); f.roue([0.12, HY - 2.3, 0.26], [1, 0, 0.3], 0.28, 0.06, 9, C.laiton, { coeur: C.bronze }); f.roue([-0.14, HY - 1.95, 0], [0, 1, 0.1], 0.58, 0.05, 18, C.laiton2, { coeur: C.bronze });
  f.boule([-0.1, HY - 3.1, 0], 0.34, [0.5, 1, 1], P2 ? 0xffc060 : C.laiton, { mat: P2 ? 1 : 2, detail: 2 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TOUR; f.tige([-0.1, HY - 3.1 + Math.sin(a) * 0.3, Math.cos(a) * 0.3], [-0.1, HY - 3.1 + Math.sin(a) * 0.56, Math.cos(a) * 0.56], 0.08, 0.005, P2 ? 0xff8a30 : C.laiton, { mat: P2 ? 1 : 2, cotes: 4 }); }
  if (P2) return monter(f, { lueurs: [{ c: [-1.0, HY + 0.3, 0], r: 4.2, force: 0.5 }], ajouts: [[etoile(1.55, { n: 54, l: 1.05, halo: 0.85 }), -1.35, HY + 0.35, 0]] });
  const q = new Array(4).fill(0).map((_, i) => { const a = [0.62, 2.35, 3.75, 5.45][i], R = 3.12, x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, HY + x * Math.sin(-0.14) - z * Math.sin(0.16), z]; });
  return monter(f, { ajouts: [...['annelee', 'lune', 'givre', 'braise'].map((n, i) => [astre(n, n === 'annelee' ? 0.36 : 0.38), ...q[i]]).filter((_, i) => !pris.includes(['annelee', 'lune', 'givre', 'braise'][i])), [halo(0.5, 0x80d0ff, 0.5), 0.75, HY + 1.5, 0]] });
}
import { vieillard } from './base.js';
const vieux = (f, peau, peau2, P2) => vieillard(f, { peau, peau2, barbe: P2 ? 0xffb050 : C.barbe, barbe2: P2 ? 0xff7a20 : C.barbe2, oeil: P2 ? 0xffffff : C.oeil, longueur: 3.1, meches: 30, vent: P2 ? 1 : 0.35, cheveux: 26, hl: 1.2 });
export const CADRE = { pres: { x: 0, y: 3.85, d: 16.4, f: 62, h: 20 }, astre: { s: [-1.2, 4.4, 0], y: 3.95, d: 17.6, f: 66, h: 20 }, jeu: { f: 82 }, jeu2: { f: 86 } };
