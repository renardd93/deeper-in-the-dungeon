// 2. Les Armures vides : une armure de bourreau que personne ne porte, ouverte en deux. Le feu des âmes des condamnés s'échappe de la coupe.
import { T3, Tranche, monter, N, cote } from './base.js';
const C = { fer: 0x3c404c, fer2: 0x2a2d38, fer3: 0x555b6a, bord: 0x8a6a3a, clou: 0xb08a4a, cape: 0x6a1420, cape2: 0x4a0c18, noir: 0x07070a, fil: 0xbfe8e4, bois: 0x26222a, ame: 0x20d8b0, ame2: 0x9cffe4, os: 0xd8fff4 };
const M = { mat: 2, plein: false };
function croissant(f, x, sens, o) {      // fer en croissant ajouré, tranchant vers sens·Y, runes sur les joues
  const arc = (r, e, k) => Array.from({ length: 13 }, (_, i) => { const a = (i / 6 - 1) * k; return [x + Math.sin(a) * r, sens * (Math.cos(a) * r - 0.12), e]; });
  for (const e of [-1, 1]) { f.nappe([arc(0.62, 0.05 * e, 1.25), arc(0.9, 0.045 * e, 1.42)], C.fer3, { ...o, entier: true, mat: 2 }); f.nappe([arc(0.9, 0.045 * e, 1.42), arc(1.08, 0, 1.62)], C.fil, { ...o, entier: true, mat: 2 }); for (let i = 0; i < 5; i++) { const a = (i / 2 - 1) * 0.95; f.boite([x + Math.sin(a) * 0.77, sens * (Math.cos(a) * 0.77 - 0.12), 0.055 * e], [0.05, 0.15, 0.015], C.ame, { ...o, entier: true, mat: 1, rz: -a * sens }); } }
  for (const a of [-0.75, 0, 0.75]) f.tige([x + a * 0.25, 0, 0], [x + Math.sin(a) * 0.68, sens * (Math.cos(a) * 0.68 - 0.12), 0], 0.06, 0.05, C.fer, { ...o, entier: true, mat: 2, cotes: 4 });
}
export function fer(s, pose) {
  const f = new Tranche(622, 0.08, s, { lisere: { teinte: 0x3cf0c8, large: 0.055 } }), b = { os: N.bassin, ...M }, t = { os: N.torse, ...M }, h = { os: N.tete, ...M };
  for (const c of f.cotes) {
    const q = { os: cote('cuisse', c), entier: true, mat: 2 }, i = { os: cote('tibia', c), entier: true, mat: 2 };
    f.chaine([[0, 0.1, 0, 0.27], [0.02, -0.2, 0, 0.3], [0, -0.5, 0, 0.2]], C.fer2, { ...q, cotes: 7 }); f.boule([0.08, -0.52, 0], 0.22, [1, 0.9, 1], C.fer3, { ...q, detail: 1 }); f.tige([0.24, -0.52, 0], [0.46, -0.46, 0], 0.08, 0.005, C.fer3, { ...q, cotes: 5 });
    f.chaine([[0, 0, 0, 0.18], [0.02, -0.18, 0, 0.23], [0, -0.42, 0, 0.17], [0, -0.52, 0, 0.24]], [C.fer, C.fer2], { ...i, cotes: 7 }); f.boule([0.14, -0.54, 0], 0.22, [1.6, 0.55, 0.95], C.fer, i);
  }
  // Cuirasse : lames qui se recouvrent, arête médiane, jupe de tassettes, gorgerin
  const lame = (y0, y1, r0, r1, x, teinte, o) => f.geo(new T3.CylinderGeometry(r1, r0, y1 - y0, 12, 1, true).scale(0.92, 1, 1.12).translate(x, (y0 + y1) / 2, 0), null, teinte, o);
  lame(-0.12, 0.26, 0.62, 0.56, 0, C.fer2, b); lame(0.12, 0.3, 0.64, 0.64, 0, C.bord, b);
  for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * 6.283, z = Math.sin(a); if (s && z * s < 0.05) continue; f.nappe([[0, 0.24], [0.42, 0.3], [0.78, 0.24]].map(([d, w], k) => [-1, 0, 1].map(j => [Math.cos(a) * (0.62 + d * 0.32 + (j ? 0 : 0.05)) - z * w * j, 0.1 - d - (k === 2 && !j ? 0.12 : 0), z * (0.68 + d * 0.32 + (j ? 0 : 0.05)) + Math.cos(a) * w * j])), i % 2 ? C.fer : C.fer2, { ...b, entier: true }); }
  lame(-0.15, 0.2, 0.56, 0.64, 0.02, C.fer, t); lame(0.14, 0.5, 0.6, 0.72, 0.02, C.fer2, t); lame(0.42, 0.86, 0.68, 0.76, 0, C.fer, t); lame(0.82, 1.06, 0.78, 0.42, 0, C.fer3, t); lame(0.98, 1.2, 0.46, 0.4, 0.06, C.bord, t);
  f.chaine([[0.6, -0.1, 0, 0.06], [0.76, 0.42, 0, 0.09], [0.72, 0.84, 0, 0.05]], C.fer3, { ...t, cotes: 4 });
  // Heaume : cloche de fer plate, fente du regard, grille, cornes brisées
  f.geo(new T3.CylinderGeometry(0.36, 0.42, 0.66, 10, 1, true).scale(1.05, 1, 0.95).translate(0, 0.3, 0), null, C.fer, h); f.geo(new T3.CylinderGeometry(0.26, 0.37, 0.14, 10, 1).scale(1.05, 1, 0.95).translate(0, 0.69, 0), null, C.fer3, h);
  f.chaine([[0.47, -0.1, 0, 0.05], [0.44, 0.62, 0, 0.05], [0.1, 0.82, 0, 0.05], [-0.36, 0.66, 0, 0.05]], C.bord, { ...h, cotes: 4 });
  for (const c of f.cotes) {
    f.boite([0.385, 0.36, 0.17 * c], [0.05, 0.085, 0.25], 0x8affe0, { os: N.tete, entier: true, mat: 1, ry: -0.42 * c, lisere: false }); for (let i = 0; i < 6; i++) f.boite([0.4 - (i % 3) * 0.05, 0.14 - (i > 2 ? 0.1 : 0), (0.1 + (i % 3) * 0.09) * c], [0.04, 0.045, 0.035], C.ame, { os: N.tete, entier: true, mat: 1 });
    f.chaine([[0.02, 0.5, 0.34 * c, 0.11], [-0.02, 0.66, 0.62 * c, 0.085], [0.1, 0.96, 0.74 * c, 0.05], [0.24, 1.12, 0.68 * c, 0.008]], C.fer3, { ...h, entier: true, cotes: 6 });
    // Spallières à pointes
    for (const [r, y, z, k] of [[0.5, 0.94, 0.8, C.fer], [0.44, 0.76, 0.98, C.fer2]]) f.boule([0, y, z * c], r, [1.02, 0.6, 0.86], k, { ...t, entier: true, detail: 1, rx: 0.5 * c }); for (const [x, y, z] of [[0, 1.3, 0.92], [0.28, 1.16, 0.96], [-0.28, 1.16, 0.96]]) f.tige([x * 0.8, y - 0.14, z * c], [x * 1.4, y + 0.28, (z + 0.18) * c], 0.09, 0.005, C.fer3, { ...t, entier: true, cotes: 5 });
  }
  // Cape en lambeaux, fendue elle aussi
  f.nappe([[1.02, -0.5, 0.62], [0.5, -0.82, 0.8], [-0.2, -1.0, 0.92], [-0.8, -1.1, 0.98], [-1.15, -1.16, 0.96]].map(([y, x, w], r) => Array.from({ length: 11 }, (_, i) => { const k = i / 5 - 1; return [x + k * k * 0.26 + (i % 2) * 0.07 * r * 0.5, y + (r === 4 ? (i * 7 % 4) * 0.12 : 0), k * w]; })), (x, y) => (y < -0.4 ? C.cape2 : C.cape), { os: N.torse });
  for (const c of f.cotes) {
    const q = { os: cote('bras', c), entier: true, mat: 2 }, a = { os: cote('avant', c), entier: true, mat: 2 }, w = { os: cote('arme', c), entier: true };
    f.chaine([[0, 0, 0, 0.24], [0, -0.3, 0, 0.23], [0, -0.58, 0, 0.18]], [C.fer2, C.fer], { ...q, cotes: 7 }); f.boule([-0.03, -0.6, 0], 0.22, [1, 1, 1], C.fer3, { ...q, detail: 1 }); f.tige([-0.16, -0.6, 0], [-0.42, -0.56, 0], 0.09, 0.005, C.fer3, { ...q, cotes: 5 });
    f.chaine([[0, -0.06, 0, 0.18], [0, -0.3, 0, 0.22], [0, -0.46, 0, 0.27]], [C.fer2, C.fer], { ...a, cotes: 7 }); f.tige([0, -0.45, 0], [0, -0.5, 0], 0.29, 0.28, C.bord, { ...a, cotes: 7 }); f.boule([0, -0.64, 0], 0.18, [1, 1, 1], C.fer2, a);
    if (!s && c < 0) continue;
    f.tige([-0.9, 0, 0], [1.75, 0, 0], 0.06, 0.055, C.bois, { ...w, cotes: 6 }); f.tige([1.7, 0, 0], [2.15, 0, 0], 0.1, 0.005, C.fer3, { ...w, mat: 2 }); f.tige([-0.9, 0, 0], [-1.2, 0, 0], 0.09, 0.005, C.fer3, { ...w, mat: 2 }); f.tige([0.9, 0, 0], [1.6, 0, 0], 0.1, 0.09, C.bord, { ...w, mat: 2 });
    croissant(f, 1.25, -1, w); if (!s) croissant(f, 1.25, 1, w);
  }
  if (s) {
    // Dedans : le feu des âmes et les crânes des condamnés
    const z = -s, F = [0x084a40, 0x0e7a66, 0x18a888, 0x40d8b4];
    f.tache(0.0, 0.42, 0.42, 0.56, 1, F, { os: N.torse, creux: -0.16, bosse: 0.25 }); f.tache(0, 0.34, 0.2, 0.26, 1, F, { os: N.tete, creux: -0.1 }); f.tache(0, -0.05, 0.34, 0.22, 1, F.slice(0, 3), { os: N.bassin, creux: -0.1 });
    for (const [x, y, r] of [[0.2, 0.18, 0.15], [-0.2, 0.5, 0.17], [0.16, 0.8, 0.13]]) { f.boule([x, y, z * 0.16], r, [1, 1.05, 0.9], C.os, { os: N.torse, entier: true, detail: 1 }); f.boite([x + 0.03, y - r * 0.95, z * 0.18], [r * 0.9, r * 0.6, r], C.os, { os: N.torse, entier: true }); for (const e of [-1, 1]) f.boule([x + 0.03 + e * r * 0.42, y + 0.01, z * (0.16 + r * 0.8)], r * 0.28, [1, 1.2, 0.6], C.noir, { os: N.torse, entier: true, detail: 0 }); }
  } else {
    for (const [n, l] of [['torse', [[0.68, -0.14], [0.8, 0.2], [0.86, 0.45], [0.8, 0.84], [0.5, 1.1]]], ['tete', [[0.53, -0.1], [0.5, 0.3], [0.49, 0.62], [0.12, 0.88], [-0.4, 0.7]]], ['bassin', [[0.66, 0.22], [0.8, -0.2], [0.9, -0.7]]]]) f.chaine(l.map(([x, y], i) => [x, y, i % 2 ? 0.035 : -0.035, 0.06]), 0x7affdc, { os: N[n], mat: 1, cotes: 5 });
  }
  const A = { bassin: [0, 1.14, 0], torse: [0, 0.36, 0], tete: [0.12, 1.12, 0], brasG: [0, 0.88, -0.98], brasD: [0, 0.88, 0.98], avantG: [0, -0.6, 0], avantD: [0, -0.6, 0], armeG: [0, -0.64, 0], armeD: [0, -0.64, 0], cuisseG: [0, 0, -0.33], cuisseD: [0, 0, 0.33], tibiaG: [0, -0.54, 0], tibiaD: [0, -0.54, 0] };
  const e = -s, feu = !s ? [['tete', 0.1, 0.72, 0, 1.5, 0.3, 0, -0.3], ['tete', -0.12, 0.7, 0.1, 1.1, 0.24, 0.2, -0.6], ['torse', -0.5, 1.0, 0.3, 0.8, 0.2, 0.2, -0.7], ['torse', -0.5, 1.0, -0.3, 0.8, 0.2, -0.2, -0.7]]
    : [['torse', 0.42, 0.1, e * 0.05, 1.0, 0.2, 0.9], ['torse', -0.42, 0.5, e * 0.05, 1.2, 0.24, 0.8], ['torse', 0.05, 1.0, e * 0.05, 1.0, 0.2, 0.5], ['torse', -0.4, 0.0, e * 0.05, 0.9, 0.2, 1.1], ['tete', 0, 0.3, e * 0.04, 1.1, 0.24, 0.6], ['tete', 0, 0.6, e * 0.04, 0.8, 0.18, 0.3], ['bassin', 0.1, 0.1, e * 0.1, 1.25, 0.2, 2.75], ['bassin', -0.12, 0.1, e * 0.16, 1.0, 0.17, 2.6]];
  return monter(f, A, pose, { cote: s, echelle: s ? 1.12 : 1.5, flammes: feu, feu: [0x0a8068, 0x14503f], opacite: 0.5, metal: { roughness: 0.42, metalness: 0.35 }, lumiere: { teinte: 0x40ffd0, force: s ? 1.7 : 1.3, portee: 7 }, sol: { teinte: 0x30f0c0, rayon: 2.9, force: 0.36 } });
}
export const POSES = {
  droite: { bassin: [0.06, 0, 0], torse: [0.08, 0.1, -0.12], tete: [0.05, 0.1, -0.12], brasD: [-0.5, 0, 0.5], avantD: [0, 0, 0.9], armeD: [0, 0.1, 0.3], cuisseD: [-0.08, 0, 0.3], tibiaD: [0, 0, -0.4] },
  gauche: { bassin: [-0.06, 0, 0], torse: [-0.1, -0.1, -0.2], tete: [-0.05, -0.1, -0.05], brasG: [0.6, 0, 0.6], avantG: [0, 0, 0.85], armeG: [0, 0.75, 0.25], cuisseG: [0.08, 0, 0.15], tibiaG: [0, 0, -0.3] },
  entier: { torse: [0, 0.15, -0.12], tete: [0, -0.15, -0.08], brasD: [-1.75, 0, 0.3], avantD: [-0.7, 0, 0], armeD: [0, 1.57, -1.45], brasG: [0.75, 0, 0.3], avantG: [0.2, 0, 0.9], cuisseD: [-0.18, 0, -0.25], tibiaD: [0, 0, -0.1], cuisseG: [0.18, 0, 0.45], tibiaG: [0, 0, -0.45] },
};
