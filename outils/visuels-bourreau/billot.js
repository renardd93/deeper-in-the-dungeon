// 4. Les Fendus : le billot des exécutions a pris vie. Un tronc bardé de fer, au visage cloué sous une cagoule noire, que sa hache a fendu comme une bûche.
// Sur le survivant, la hache reste plantée dans le crâne et les cercles de fer se referment.
import { T3, Tranche, monter, fer, N, cote } from './base.js';
const C = { ecorce: 0x5e4430, ecorce2: 0x46311f, ecorce3: 0x74563c, bois: 0xc99a5c, bois2: 0xa87a42, bois3: 0xe0b678, cerne: 0x7c5228, sang: 0x6a1414, sang2: 0x4a0e10, fer: 0x6c707a, fer2: 0x4c505a, fil: 0xe4e9ee, clou: 0xa8acb4, drap: 0x1e1a22, drap2: 0x141118, mousse: 0x5c7040, manche: 0x7a5230, noir: 0x080506 };
const SEVE = [0xc03408, 0xf06a10, 0xffa428, 0xffe070], TOUR = Math.PI * 2;
export function billot(s, pose) {
  const f = new Tranche(644, 0.11, s, { coupe: C.bois }), t = { os: N.torse };
  const demi = z => !s || z * s > 0.02;
  // Racines : des jambes torses
  for (const c of f.cotes) {
    const q = { os: cote('cuisse', c), entier: true }, i = { os: cote('tibia', c), entier: true };
    f.chaine([[0, 0.2, 0, 0.36], [0.03, -0.2, 0, 0.29], [0, -0.52, 0, 0.23]], [C.ecorce, C.ecorce2], { ...q, cotes: 7 }); f.chaine([[0, 0, 0, 0.24], [-0.02, -0.26, 0, 0.21], [0, -0.44, 0, 0.27]], [C.ecorce2, C.ecorce], { ...i, cotes: 7 });
    for (let k = 0; k < 5; k++) { const a = -1.3 + k * 0.9 + (c > 0 ? 0.25 : -0.25), l = 0.4 + (k % 2) * 0.14; f.chaine([[0, -0.4, 0, 0.17], [Math.cos(a) * l * 0.6, -0.5, Math.sin(a) * l * 0.6, 0.12], [Math.cos(a) * l * 1.25, -0.57, Math.sin(a) * l * 1.25, 0.02]], k % 2 ? C.ecorce : C.ecorce2, { ...i, cotes: 5 }); }
  }
  // Tronc : cœur plein, plaques d'écorce autour, plateau du billot avec ses cernes, ses entailles et son sang
  const R = y => 0.74 + 0.08 * Math.cos(y * 2.2) + (y < 0 ? -y * 0.12 : 0), Y = [-0.45, 0.1, 0.65, 1.2, 1.72];
  for (let i = 0; i < 4; i++) f.geo(new T3.CylinderGeometry(R(Y[i + 1]) - 0.06, R(Y[i]) - 0.06, Y[i + 1] - Y[i], 14, 1).translate(0, (Y[i] + Y[i + 1]) / 2, 0), null, C.ecorce2, t);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TOUR, z = Math.sin(a); if (!demi(z)) continue; for (let k = 0; k < 4; k++) { const y0 = Y[k] - 0.06 + (i * 5 % 4) * 0.07, y1 = Y[k + 1] - (i * 3 % 4) * 0.06, r0 = R(y0), r1 = R(y1); if (k > 1 && Math.abs(Math.atan2(z, Math.cos(a))) < 0.6) continue; f.tige([Math.cos(a) * r0, y0, z * r0], [Math.cos(a) * r1, Math.min(y1, 1.7), z * r1], 0.115, 0.09, [C.ecorce, C.ecorce3, C.ecorce2][(i + k) % 3], { ...t, entier: true, cotes: 4 }); } }
  for (const [r, c, y] of [[0.72, C.bois2, 1.722], [0.62, C.bois, 1.735], [0.46, C.bois3, 1.74], [0.32, C.bois, 1.745], [0.17, C.bois2, 1.75]]) { f.geo(new T3.CylinderGeometry(r, r, 0.02, 16, 1).translate(0, y, 0), null, c, { ...t, plein: false }); f.geo(new T3.TorusGeometry(r, 0.014, 3, 18).rotateX(Math.PI / 2).translate(0, y + 0.012, 0), null, C.cerne, { ...t, plein: false }); }
  for (const [x, z, a, l] of [[0.25, 0.3, 0.5, 0.42], [-0.2, 0.38, -0.4, 0.5], [0.05, -0.34, 0.9, 0.46], [-0.3, -0.26, 0.1, 0.4], [0.34, -0.2, -0.7, 0.36]]) if (demi(z)) f.boite([x, 1.77, z], [l, 0.02, 0.05], C.noir, { ...t, entier: true, ry: a });
  for (const [x, z, r] of [[0.42, 0.22, 0.22], [0.3, -0.36, 0.17]]) if (demi(z)) { f.boule([x, 1.76, z], r, [1.3, 0.07, 0.9], C.sang, { ...t, entier: true, detail: 1 }); f.tige([x + 0.34, 1.74, z * 1.3], [x + 0.4, 1.25, z * 1.35], 0.07, 0.02, C.sang, { ...t, entier: true, cotes: 4 }); }
  for (const [a, y] of [[2.4, 0.5], [-2.2, 1.1], [2.9, 1.3], [-2.8, 0.2], [1.6, 0.0]]) if (demi(Math.sin(a))) f.boule([Math.cos(a) * 0.8, y, Math.sin(a) * 0.8], 0.17, [0.7, 0.9, 1], C.mousse, { ...t, entier: true, bosse: 0.2 });
  // Cagoule noire clouée sur le visage, yeux et bouche fendue qui laissent voir la braise
  f.nappe([[1.6, 0.74, 0.72], [1.36, 0.88, 0.78], [1.04, 0.92, 0.8], [0.72, 0.9, 0.76], [0.42, 0.96, 0.62]].map(([y, r, k], j) => Array.from({ length: 9 }, (_, i) => { const a = (i / 4 - 1) * k * 1.15; return [Math.cos(a) * r + (i % 2) * 0.03, y - (j === 4 ? (i * 5 % 3) * 0.13 : 0), Math.sin(a) * r]; })), (x, y) => (y < 0.8 ? C.drap2 : C.drap), t);
  for (const c of f.cotes) { f.boule([0.88, 1.24, 0.25 * c], 0.17, [0.42, 0.75, 1.05], C.noir, { ...t, entier: true, rx: -0.35 * c }); f.boule([0.945, 1.23, 0.25 * c], 0.09, [0.4, 0.75, 1.2], 0xffb030, { ...t, entier: true, detail: 0, mat: 1, rx: -0.35 * c }); for (const [y, a] of [[1.52, 0.35], [1.5, 0.75], [1.0, 0.86], [0.68, 0.82]]) f.boule([Math.cos(a) * 0.9, y, Math.sin(a) * 0.9 * c], 0.055, [1, 1, 1], C.clou, { ...t, entier: true, detail: 0, mat: 2 }); for (let i = 0; i < 3; i++) f.tige([0.92, 0.9, (0.07 + i * 0.12) * c], [0.95, 0.76 + (i % 2) * 0.03, (0.07 + i * 0.12) * c], 0.055, 0.008, C.bois3, { ...t, entier: true, cotes: 4 }); f.boite([0.9, 0.9, 0.2 * c], [0.06, 0.05, 0.4], C.noir, { ...t, entier: true }); }
  // Cercles de fer : rompus et tordus sur les moitiés, rivés sur le survivant
  for (const y of [0.2, 1.62]) {
    const r = R(y) + 0.1; f.geo(new T3.CylinderGeometry(r, r, 0.17, 16, 1, true).translate(0, y, 0), null, C.fer, { ...t, mat: 2, plein: false });
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TOUR; if (demi(Math.sin(a) - 0.1 * (s || 1))) f.boule([Math.cos(a) * r, y, Math.sin(a) * r], 0.045, [1, 1, 1], C.clou, { ...t, entier: true, detail: 0, mat: 2 }); }
    if (s) for (const c of [-1, 1]) f.nappe([-0.085, 0.085].map(h => [[c * r, y + h, 0], [c * (r + 0.1), y + h, -s * 0.16], [c * (r + 0.26), y + h, -s * 0.24], [c * (r + 0.42), y + h, -s * 0.2]]), C.fer2, { ...t, entier: true, mat: 2 });
    else for (const c of [-1, 1]) f.boite([c * r, y, 0], [0.12, 0.26, 0.3], C.fer2, { ...t, mat: 2 });
  }
  // Bras : branches noueuses ; à droite un fer de hache pris dans le bois, à gauche une masse hérissée de coins de fer
  for (const c of f.cotes) {
    const q = { os: cote('bras', c), entier: true }, a = { os: cote('avant', c), entier: true }, w = { os: cote('arme', c), entier: true };
    f.boule([0, 0, 0], 0.36, [1, 1, 1], C.ecorce2, { ...q, bosse: 0.16 }); f.chaine([[0, 0, 0, 0.27], [0.05, -0.32, 0, 0.21], [0, -0.64, 0, 0.23]], [C.ecorce, C.ecorce3], { ...q, cotes: 6 }); f.tige([-0.05, -0.2, 0.1 * c], [-0.4, 0.06, 0.34 * c], 0.09, 0.015, C.ecorce2, { ...q, cotes: 5 }); f.tige([-0.24, -0.08, 0.22 * c], [-0.28, 0.18, 0.2 * c], 0.045, 0.008, C.ecorce, { ...q, cotes: 4 });
    f.chaine([[0, 0, 0, 0.23], [-0.04, -0.3, 0, 0.27], [0, -0.66, 0, 0.3]], [C.ecorce3, C.ecorce], { ...a, cotes: 7 }); f.tige([-0.04, -0.3, 0], [-0.4, -0.12, 0.1 * c], 0.08, 0.01, C.ecorce2, { ...a, cotes: 5 });
    if (c > 0) { f.chaine([[0, 0.1, 0, 0.3], [0, -0.26, 0, 0.26], [0, -0.42, 0, 0.12]], C.ecorce2, { ...w, cotes: 7 }); f.tige([-0.42, -0.12, 0], [0.42, -0.12, 0], 0.13, 0.13, C.fer2, { ...w, cotes: 7, mat: 2 }); fer(f, 0, -1, 1.45, { fer: C.fer, fil: C.fil }, w); for (const x of [-0.24, 0.24]) f.tige([x, 0.06, -0.24], [x, 0.0, 0.24], 0.05, 0.05, C.fer, { ...w, cotes: 5, mat: 2 }); }
    else { f.geo(new T3.CylinderGeometry(0.5, 0.42, 0.78, 10, 1).translate(0, -0.3, 0), null, (x, y) => (y < -0.68 ? C.bois : C.ecorce), w); for (const y of [-0.08, -0.52]) f.geo(new T3.CylinderGeometry(0.5, 0.49, 0.12, 10, 1, true).translate(0, y, 0), null, C.fer, { ...w, mat: 2 }); f.geo(new T3.TorusGeometry(0.28, 0.018, 3, 12).rotateX(Math.PI / 2).translate(0, -0.7, 0), null, C.cerne, w); for (let i = 0; i < 9; i++) { const g = i / 9 * TOUR; f.tige([Math.cos(g) * 0.42, -0.3, Math.sin(g) * 0.42], [Math.cos(g) * 0.8, -0.34, Math.sin(g) * 0.8], 0.1, 0.01, C.clou, { ...w, cotes: 4, mat: 2 }); } for (const [x, z] of [[0.2, 0.15], [-0.2, 0.12], [0, -0.22]]) f.tige([x, -0.66, z], [x * 1.3, -1.0, z * 1.3], 0.1, 0.01, C.clou, { ...w, cotes: 4, mat: 2 }); }
  }
  if (s) {
    // Section : fil du bois clair, puis la fente où bout la sève
    const z = -s;
    for (const [r, k] of [[0.6, 0], [0.48, 1], [0.36, 0]]) for (const c of [-1, 1]) f.chaine([-0.42, 0.1, 0.62, 1.15, 1.68].map((y, i) => [c * (r + 0.03 * Math.sin(y * 4 + r * 9)), y, z * 0.012, 0.018]), k ? C.bois2 : C.cerne, { ...t, entier: true, cotes: 4 });
    const zig = [[-0.4, 0.05], [-0.12, 0.17], [0.1, 0.13], [0.36, 0.24], [0.6, 0.2], [0.86, 0.29], [1.1, 0.2], [1.36, 0.22], [1.72, 0.1]], x0 = y => 0.05 * Math.sin(y * 7);
    [[1.5, 0], [1.1, 1], [0.72, 2], [0.34, 3]].forEach(([k, i]) => f.nappe(zig.map(([y, l]) => [[x0(y) - l * k, y, z * (0.03 + i * 0.03)], [x0(y) + l * k, y, z * (0.03 + i * 0.03)]]), SEVE[i], { ...t, entier: true, mat: 1 }));
    for (let i = 0; i < 9; i++) { const y = -0.3 + i * 0.22, c = i % 2 ? 1 : -1; f.tige([c * (0.34 + (i % 3) * 0.08), y, 0], [c * (0.4 + (i % 3) * 0.12), y + 0.16, z * (0.3 + (i % 3) * 0.08)], 0.07, 0.006, i % 3 ? C.bois3 : C.bois, { ...t, entier: true, cotes: 4 }); }
  } else {
    // Le survivant : fente refermée où luit la sève, et la hache restée dans le crâne
    f.chaine([[0.96, 0.36, 0.03, 0.05], [0.98, 0.62, -0.04, 0.06], [0.99, 1.02, 0.04, 0.06], [0.95, 1.38, -0.04, 0.06], [0.84, 1.72, 0.03, 0.06], [0.4, 1.78, -0.03, 0.06], [-0.3, 1.78, 0.03, 0.06], [-0.8, 1.7, -0.02, 0.06], [-0.9, 1.0, 0.04, 0.06], [-0.86, 0.4, -0.03, 0.05]], 0xff9020, { ...t, mat: 1, cotes: 5 });
    f.tige([-0.45, 2.5, 0], [-1.75, 3.35, 0], 0.075, 0.09, C.manche, { ...t, cotes: 6 }); for (let i = 0; i < 3; i++) f.tige([-1.3 - i * 0.15, 3.055 + i * 0.098, 0], [-1.38 - i * 0.15, 3.107 + i * 0.098, 0], 0.105, 0.105, C.drap, { ...t, cotes: 6 });
    const K = { ...t, mat: 2 }, B = [[[-0.5, 2.62], [-0.2, 2.36]], [[-0.55, 2.2], [0.3, 2.1]], [[-0.62, 1.72], [0.62, 1.72]]]; for (const e of [-1, 1]) f.nappe(B.map((l, r) => [0, 0.5, 1].map(k => [l[0][0] + (l[1][0] - l[0][0]) * k, l[0][1] + (l[1][1] - l[0][1]) * k, e * [0.1, 0.07, 0.03][r]])), (x, y) => (y < 1.95 ? C.fil : C.fer), K); f.tige([-0.62, 2.62, 0], [-0.12, 2.3, 0], 0.13, 0.13, C.fer2, { ...K, cotes: 6 });
  }
  const A = { bassin: [0, 1.14, 0], torse: [0, 0.38, 0], tete: [0, 1.7, 0], brasG: [0, 1.0, -0.98], brasD: [0, 1.0, 0.98], avantG: [0, -0.64, 0], avantD: [0, -0.64, 0], armeG: [0, -0.6, 0], armeD: [0, -0.66, 0], cuisseG: [0, 0.02, -0.38], cuisseD: [0, 0.02, 0.38], tibiaG: [0, -0.52, 0], tibiaD: [0, -0.52, 0] };
  const e = -s, feu = s ? [['torse', 0, 0.3, e * 0.1, 0.8, 0.2, 0.8], ['torse', 0, 0.8, e * 0.1, 0.95, 0.22, 0.7], ['torse', 0, 1.35, e * 0.08, 0.8, 0.17, 0.45]] : [['torse', 0.5, 1.76, 0, 0.6, 0.13, 0, 0.3], ['torse', -0.7, 1.7, 0, 0.7, 0.14, 0, -0.5]];
  return monter(f, A, pose, { cote: s, echelle: s ? 1.12 : 1.42, flammes: feu, feu: [0xd85008, 0x80500c], opacite: 0.55, lumiere: { teinte: 0xff8a28, force: s ? 1.8 : 1.1, portee: 7 }, sol: { teinte: 0xffa028, rayon: 2.9, force: 0.42 } });
}
export const POSES = {
  cx: 0,
  droite: { bassin: [0.06, 0, 0], torse: [0.1, 0.05, -0.1], brasD: [-0.55, 0, 1.7], avantD: [0, 0, 0.7], armeD: [0, 0, 0.15], cuisseD: [-0.1, 0, 0.25], tibiaD: [0, 0, -0.35] },
  gauche: { bassin: [-0.06, 0, 0], torse: [-0.12, -0.05, -0.12], brasG: [0.75, 0, 0.7], avantG: [0, 0, 0.9], cuisseG: [0.1, 0, 0.2], tibiaG: [0, 0, -0.35] },
  entier: { torse: [0, 0.1, -0.08], brasD: [-1.6, 0, 0.5], avantD: [-0.75, 0, 0], armeD: [0, 1.57, 0], brasG: [0.8, 0, 0.5], avantG: [0.1, 0, 0.9], cuisseD: [-0.18, 0, -0.2], tibiaD: [0, 0, -0.05], cuisseG: [0.18, 0, 0.4], tibiaG: [0, 0, -0.4] },
};
