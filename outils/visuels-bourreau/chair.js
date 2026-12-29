// 1. Les Tranchés : le bourreau de chair, coupé net du crâne au bassin. Chacun garde une jambe, un bras et la moitié de la double hache.
import { T3, Tranche, monter, fer, N, cote } from './base.js';
const C = { peau: 0xb98d74, peau2: 0x9c7260, cagoule: 0x231c26, cagoule2: 0x17121a, cuir: 0x5c3a24, cuir2: 0x432917, tablier: 0x6e4428, sang: 0x5a1414, toile: 0x3a3440, fer: 0x8b919b, fil: 0xe8edf2, clou: 0xb08a4a, bois: 0x5e3d22, os: 0xe8dcc0, corde: 0xb09a6a };
const BRAISE = [0xb01c08, 0xe8420c, 0xff8018, 0xffc040];
export function chair(s, pose) {
  const f = new Tranche(611, 0.09, s, { coupe: 0x3c0a0a }), b = { os: N.bassin }, t = { os: N.torse }, h = { os: N.tete };
  for (const c of f.cotes) {
    const q = { os: cote('cuisse', c), entier: true }, i = { os: cote('tibia', c), entier: true };
    f.chaine([[0, 0.12, 0, 0.33], [0.02, -0.2, 0, 0.29], [0, -0.52, 0, 0.21]], C.toile, { ...q, cotes: 8 });
    f.chaine([[0, 0.02, 0, 0.21], [-0.03, -0.2, 0, 0.23], [0, -0.44, 0, 0.17]], C.cuir2, { ...i, cotes: 8 }); f.boule([0.12, -0.5, 0], 0.22, [1.5, 0.62, 0.95], C.cuir2, i); for (const y of [-0.08, -0.26]) f.tige([-0.02, y, 0], [-0.02, y - 0.06, 0], 0.245, 0.235, C.clou, { ...i, cotes: 8 });
  }
  // Bassin, ceinturon clouté, tablier de cuir taché
  f.boule([0, 0.05, 0], 0.55, [0.92, 0.72, 1.12], C.toile, b);
  f.tige([0, 0.12, 0], [0, 0.32, 0], 0.66, 0.68, C.cuir2, { ...b, cotes: 14 }); for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * 6.283; if (!s || Math.sin(a) * s > 0.08) f.boule([Math.cos(a) * 0.68, 0.22, Math.sin(a) * 0.68], 0.05, [1, 1, 1], C.clou, { ...b, detail: 0, entier: true, mat: 2 }); }
  f.nappe([[0.16, 0.7, 0.6], [-0.2, 0.76, 0.62], [-0.62, 0.72, 0.56], [-0.78, 0.7, 0.4]].map(([y, x, w], r) => Array.from({ length: 9 }, (_, i) => { const k = i / 4 - 1; return [x - k * k * 0.22 + (i % 2) * 0.025, y - (r === 3 ? (i * 5 % 3) * 0.05 : 0), k * w]; })), (x, y, z) => (y < -0.32 && Math.abs(z - 0.15) < 0.34 ? C.sang : y < -0.6 ? C.cuir2 : C.tablier), b);
  f.nappe([0.14, -0.3, -0.62].map((y, r) => Array.from({ length: 7 }, (_, i) => { const k = i / 3 - 1; return [-0.62 - r * 0.05 + k * k * 0.2, y - (i % 2) * 0.05 * r, k * 0.5]; })), C.cuir2, b);
  // Ventre, poitrine, dos voûté, sangles
  f.boule([0.12, 0.12, 0], 0.66, [0.98, 0.86, 1.08], C.peau, { ...t, detail: 2 }); f.boule([0, 0.66, 0], 0.66, [0.86, 0.76, 1.22], C.peau, { ...t, detail: 2 }); f.boule([-0.28, 0.82, 0], 0.5, [0.8, 0.72, 1.35], C.peau2, { ...t, detail: 2 });
  for (const c of f.cotes) { f.boule([0.42, 0.62, 0.34 * c], 0.3, [0.62, 0.7, 1.02], C.peau, { ...t, entier: true }); f.boule([-0.04, 0.88, 0.7 * c], 0.36, [1, 0.9, 1], C.peau2, { ...t, entier: true }); f.chaine([[0.62, -0.1, 0.36 * c, 0.05], [0.66, 0.3, 0.3 * c, 0.05], [0.5, 0.86, 0.34 * c, 0.05], [-0.1, 1.2, 0.42 * c, 0.05], [-0.6, 0.9, 0.36 * c, 0.05], [-0.62, 0.3, 0.3 * c, 0.05]], C.cuir2, { ...t, entier: true, cotes: 4 }); }
  // Cagoule : crâne, pan qui tombe sur les épaules, pointe rabattue, œil
  f.nappe([[0.86, 0.12], [0.6, 0.3], [0.38, 0.62], [0.3, 0.8]].map(([y, r], k) => Array.from({ length: 17 }, (_, i) => { const a = -(i % 16) / 16 * 6.283, w = [0.26, 0.36, 0.72, 0.84][k] * (1 + (i % 2 ? 0.05 : -0.04) * k); return [0.0 + Math.cos(a) * w * (Math.cos(a) > 0 ? 0.86 : 0.92), [0.36, 0.06, -0.16, -0.38][k] - (k === 3 ? (i % 2) * 0.1 : 0), Math.sin(a) * w * 1.12]; })), (x, y) => (y < -0.18 ? C.cagoule2 : C.cagoule), h);
  f.boule([0.02, 0.26, 0], 0.39, [0.96, 1.08, 0.92], C.cagoule, { ...h, detail: 2 }); f.chaine([[-0.1, 0.52, 0, 0.27], [-0.34, 0.74, 0, 0.17], [-0.62, 0.72, 0, 0.09], [-0.8, 0.56, 0, 0.02]], [C.cagoule, C.cagoule2], { ...h, cotes: 7 });
  for (const c of f.cotes) { f.boule([0.35, 0.3, 0.15 * c], 0.1, [0.5, 0.62, 1.05], 0x050304, { ...h, detail: 1, entier: true }); f.boule([0.385, 0.3, 0.15 * c], 0.055, [0.6, 0.8, 1.2], 0xffd040, { ...h, detail: 0, entier: true, mat: 1 }); }
  f.chaine(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.283; return [Math.cos(a) * 0.35, 0.0, Math.sin(a) * 0.38, 0.045]; }), C.corde, { ...h, cotes: 4, coupe: C.corde });
  // Bras armé, bracelet clouté
  for (const c of f.cotes) {
    const q = { os: cote('bras', c), entier: true }, a = { os: cote('avant', c), entier: true }, w = { os: cote('arme', c), entier: true };
    f.boule([0, 0, 0], 0.34, [1, 0.95, 1], C.peau, q); f.chaine([[0, 0, 0, 0.27], [0, -0.28, 0, 0.29], [0, -0.6, 0, 0.19]], C.peau, { ...q, cotes: 8 }); f.chaine([[0, 0, 0, 0.2], [0, -0.2, 0, 0.24], [0, -0.55, 0, 0.15]], C.peau, { ...a, cotes: 8 });
    f.tige([0, -0.2, 0], [0, -0.5, 0], 0.26, 0.19, C.cuir2, { ...a, cotes: 8 }); for (let i = 0; i < 6; i++) { const g = i / 6 * 6.283; f.tige([Math.cos(g) * 0.22, -0.34, Math.sin(g) * 0.22], [Math.cos(g) * 0.33, -0.34, Math.sin(g) * 0.33], 0.05, 0.005, C.clou, { ...a, cotes: 4, mat: 2 }); }
    f.boule([0, -0.64, 0], 0.17, [1, 1, 0.95], C.peau2, a);
    if (!s && c < 0) continue;      // le survivant n'a plus qu'une arme : la double hache, entière elle aussi
    f.tige([-0.75, 0, 0], [1.55, 0, 0], 0.07, 0.065, C.bois, { ...w, cotes: 6 }); f.tige([-0.85, 0, 0], [-0.7, 0, 0], 0.1, 0.09, C.fer, { ...w, mat: 2 }); f.tige([0.85, 0, 0], [1.62, 0, 0], 0.11, 0.1, C.fer, { ...w, mat: 2 });
    fer(f, 1.24, -1, 1.3, C, w); if (!s) fer(f, 1.24, 1, 1.3, C, w); else f.nappe([[[0.9, 0.105, -0.09], [0.9, 0.105, 0.09]], [[1.6, 0.105, -0.08], [1.6, 0.105, 0.08]]], 0xff8020, { ...w, mat: 1 });
  }
  if (s) {
    // Section : braise vive dans la cage thoracique, côtes, vertèbres, demi-crâne
    const z = -s;
    f.tache(0.1, 0.1, 0.5, 0.44, 1, BRAISE, { os: N.torse, creux: 0.1 }); f.tache(0.0, 0.7, 0.44, 0.38, 2, BRAISE, { os: N.torse, creux: 0.12 }); f.tache(0.04, 0.3, 0.3, 0.3, 1, [C.os, 0x5a0c08, 0xff7a14, 0xffc040], { os: N.tete, bosse: 0.05 }); f.tache(0, 0.06, 0.36, 0.26, 1, BRAISE.slice(0, 3), { os: N.bassin });
    for (let i = 0; i < 5; i++) { const y = 0.98 - i * 0.17, l = 0.58 - Math.abs(i - 2) * 0.07; f.chaine([[-0.36, y, z * 0.03, 0.05], [-0.1, y + 0.05, z * 0.17, 0.05], [0.2, y - 0.02, z * 0.17, 0.045], [l - 0.02, y - 0.12, z * 0.02, 0.03]], C.os, { ...t, entier: true, cotes: 5 }); }
    for (let i = 0; i < 9; i++) f.boite([-0.44 + Math.abs(i - 4) * 0.02, 1.06 - i * 0.16, z * 0.03], [0.17, 0.11, 0.16], C.os, { ...t, entier: true });
  } else {
    // Le survivant : la cicatrice en fusion, refermée par des agrafes de fer
    for (const [n, l] of [['torse', [[0.76, -0.2], [0.8, 0.1], [0.74, 0.4], [0.6, 0.72], [0.44, 0.98]]], ['tete', [[0.42, 0.1], [0.43, 0.3], [0.36, 0.5], [0.2, 0.66], [-0.05, 0.8], [-0.3, 0.92]]], ['bassin', [[0.72, 0.1], [0.79, -0.2], [0.76, -0.62]]]]) { f.chaine(l.map(([x, y], i) => [x, y, (i % 2 ? 0.03 : -0.03), 0.055]), 0xffa028, { os: N[n], mat: 1, cotes: 5 }); if (n !== 'bassin') l.forEach(([x, y], i) => { if (i % 2 === 0) f.boite([x + 0.03, y + 0.02, 0], [0.07, 0.07, 0.34], C.fer, { os: N[n], mat: 2 }); }); }
    f.chaine([[-0.68, 0.95, 0.02, 0.05], [-0.74, 0.6, -0.03, 0.05], [-0.62, 0.2, 0.02, 0.05]], 0xffa028, { os: N.torse, mat: 1, cotes: 5 }); for (const y of [0.9, 0.62, 0.34]) f.boite([-0.74, y, 0], [0.09, 0.08, 0.42], C.fer, { os: N.torse, mat: 2 });
  }
  const A = { bassin: [0, 1.14, 0], torse: [0, 0.42, 0], tete: [0.14, 1.02, 0], brasG: [0, 0.86, -0.9], brasD: [0, 0.86, 0.9], avantG: [0, -0.6, 0], avantD: [0, -0.6, 0], armeG: [0, -0.64, 0], armeD: [0, -0.64, 0], cuisseG: [0, 0, -0.33], cuisseD: [0, 0, 0.33], tibiaG: [0, -0.52, 0], tibiaD: [0, -0.52, 0] };
  const e = -s, feu = !s ? [['tete', -0.3, 0.72, 0, 0.7, 0.14, 0, -0.5], ['torse', -0.7, 0.8, 0, 0.6, 0.14, 0, -0.8]] : [['torse', 0.1, 0.1, e * 0.06, 0.9, 0.24], ['torse', -0.1, 0.55, e * 0.06, 1.0, 0.24], ['torse', 0.25, 0.65, e * 0.06, 0.85, 0.2], ['tete', 0, 0.3, e * 0.04, 0.8, 0.16], ['bassin', 0, 0, e * 0.06, 0.6, 0.2]];
  return monter(f, A, pose, { cote: s, echelle: s ? 1.12 : 1.5, flammes: feu, feu: [0xe04808, 0x80500c], opacite: 0.55, lumiere: { teinte: 0xff8a28, force: s ? 2.2 : 1.2, portee: 7 }, sol: { teinte: 0xffa028, rayon: 2.9, force: 0.42 } });
}
// Pose d'un os : [rotation x (écart), y (torsion), z (vers l'avant)] ; l'os « arme » porte le manche le long de +X
export const POSES = {
  droite: { bassin: [0.06, 0, 0], torse: [0.08, 0.1, -0.16], tete: [0.05, 0.15, -0.12], brasD: [-0.55, 0, 2.05], avantD: [0, 0, 1.0], armeD: [0, 0, -0.5], cuisseD: [-0.08, 0, 0.35], tibiaD: [0, 0, -0.45] },
  gauche: { bassin: [-0.06, 0, 0], torse: [-0.1, -0.1, -0.24], tete: [-0.05, -0.1, -0.05], brasG: [0.5, 0, 0.55], avantG: [0, 0, 0.75], armeG: [0, 0.2, 0.15], cuisseG: [0.08, 0, 0.15], tibiaG: [0, 0, -0.3] },
  entier: { torse: [0, 0.15, -0.14], tete: [0, -0.15, -0.1], brasD: [-1.75, 0, 0.3], avantD: [-0.7, 0, 0], armeD: [0, 1.57, -1.45], brasG: [0.75, 0, 0.3], avantG: [0.2, 0, 0.9], cuisseD: [-0.18, 0, -0.25], tibiaD: [0, 0, -0.1], cuisseG: [0.18, 0, 0.45], tibiaG: [0, 0, -0.45] },
};
