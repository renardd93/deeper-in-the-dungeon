// Nessos, le centaure (boss du niveau 4), construit et animé en code. Il ne s'arrête jamais : les jambes suivent sa vitesse
// réelle (trot, galop, ruée) et seul le buste change de posture. Pour une nouvelle attaque : une entrée dans POSTURES, du nom
// de son état côté serveur, et au besoin ses accessoires dans maj().
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const C = { robe: 0x6a3a20, robe2: 0x54301c, ventre: 0x8a5634, crin: 0x1c120e, sabot: 0x2a221e, peau: 0xb4794c, peau2: 0x9a6440, bronze: 0xb08238, bronze2: 0x8c6428, or: 0xe0ae48, cuir: 0x4a2c1a, drap: 0x7a1c26, drap2: 0x5c141c, acier: 0xb8bcc2, tranchant: 0xeef2f6, bois: 0x5a3820, bois2: 0x7a4e2c, noir: 0x120a08, corde: 0xe8dcc0, plume: 0xd8d0c0, peinture: 0xb02a1c };
const OS = { corps: 0, torse: 1, tete: 2, brasG: 3, avantG: 4, brasD: 5, avantD: 6, queue1: 7, queue2: 8, queue3: 9, arc: 10, corde: 11, fleche: 12, arcDos: 13, hacheDos: 14, j0: 15 };      // j0 : 4 jambes de 3 os
const JAMBES = [[0.86, -0.12, -0.3], [0.86, -0.12, 0.3], [-1.02, -0.06, -0.32], [-1.02, -0.06, 0.32]];
const ECHELLE = 1.24;
const BRINS = 16;      // morceaux de la corde du lasso
let geoCorps = null, geoLame = null, geoManche = null, geoFlamme = null;
// Flammes de la furie : os, position, inclinaison, longueur et largeur. Sur la crinière, le long du dos et au bout de la queue
const FLAMMES = [['tete', -0.16, 0.42, 0, 2.2, 0.85, 0.24], ['tete', -0.2, 0.3, -0.17, 2.5, 0.7, 0.2], ['tete', -0.2, 0.3, 0.17, 2.5, 0.7, 0.2], ['tete', -0.32, 0.08, 0, 2.75, 0.75, 0.22],
  ['torse', -0.2, 0.86, -0.42, 2.1, 0.6, 0.18], ['torse', -0.2, 0.86, 0.42, 2.1, 0.6, 0.18], ['queue2', -0.2, 0.05, 0, 2.5, 0.8, 0.24], ['queue3', -0.1, 0.02, 0, 2.7, 1, 0.26], ['queue3', -0.45, 0, 0, 3, 0.9, 0.2]];

// Arc : poignée à l'origine, branches le long de ±X, corde du côté +Y (vers l'archer)
function arc(f, os, corde) {
  const pts = [[0, 0], [0.32, 0.02], [0.62, 0.12], [0.86, 0.3], [0.94, 0.42]];
  for (const s of [-1, 1]) for (let i = 0; i < pts.length - 1; i++) f.tige([pts[i][0] * s, pts[i][1], 0], [pts[i + 1][0] * s, pts[i + 1][1], 0], 0.06 - i * 0.009, 0.052 - i * 0.009, i % 2 ? C.bronze : C.bois2, { os, cotes: 5 });
  f.tige([-0.1, 0, 0], [0.1, 0, 0], 0.075, 0.075, C.cuir, { os, cotes: 6 });
  if (corde === undefined) { f.tige([-0.94, 0.42, 0], [0.94, 0.42, 0], 0.012, 0.012, C.corde, { os, cotes: 3 }); return; }
  // Corde tendue : le bout côté main suit l'os « corde »
  for (const s of [-1, 1]) { const lot = f.lots[0], n0 = lot.os.length; f.tige([0.94 * s, 0, 0], [0, 0, 0], 0.013, 0.013, C.corde, { os, cotes: 3 }); for (let i = n0; i < lot.os.length; i++) if (Math.abs(lot.pos[i * 3]) < 0.4) lot.os[i] = corde; else lot.pos[i * 3 + 1] += 0.42; }
}
/** La double hache seule, à plat, pour quand il la lance */
export function creerHache() {
  const g = new T3.Group(), f = new Forme(graine(84), 0.08); f.tige([-1.25, 0, 0], [0.55, 0, 0], 0.075, 0.075, C.bois, { cotes: 6 }); f.tige([-1.35, 0, 0], [-1.1, 0, 0], 0.11, 0.1, C.bronze, { cotes: 6 }); lame(f, 0.6);
  const m = new T3.Mesh(f.finir(), new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.15, side: T3.DoubleSide })); m.material.color.setScalar(1.3); m.castShadow = true; m.scale.setScalar(1.25); m.position.x = 0; g.add(m); return g;
}
// Double hache : manche le long de +X, fers de part et d'autre (±Z). Le manche a sa propre géométrie, de longueur 1
function lame(f, x, o = {}) {
  f.tige([x - 0.42, 0, 0], [x + 0.42, 0, 0], 0.1, 0.09, C.bronze, { cotes: 7, ...o }); f.tige([x + 0.4, 0, 0], [x + 0.72, 0, 0], 0.08, 0.005, C.acier, { cotes: 5, ...o });
  for (const s of [-1, 1]) {
    const n = 8, bord = (k, r, y) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * 2 * k; return [x + Math.sin(a) * r, y, s * (0.05 + Math.cos(a) * r - (r > 0.5 ? 0 : 0.16))]; });
    for (const h of [-1, 1]) { f.nappe([bord(0.35, 0.18, 0.055 * h), bord(0.62, 0.62, 0.045 * h)], C.acier, o); f.nappe([bord(0.62, 0.62, 0.045 * h), bord(0.92, 0.9, 0)], C.tranchant, o); }
  }
}

function construire() {
  const f = new Forme(graine(81), 0.1), q = { os: OS.corps };
  // Corps de cheval
  f.boule([-0.85, 0.05, 0], 0.62, [1.05, 1, 0.95], C.robe, { ...q, detail: 2 }); f.boule([-0.1, -0.02, 0], 0.56, [1.6, 0.98, 0.95], (x, y) => (y < -0.55 ? C.ventre : C.robe), { ...q, detail: 2 }); f.boule([0.7, 0.08, 0], 0.58, [0.95, 1.1, 0.95], C.robe, { ...q, detail: 2 });
  f.boule([0.98, 0.32, 0], 0.42, [0.8, 1, 1], C.robe2, { ...q }); for (const s of [-1, 1]) { f.boule([-0.95, -0.05, 0.3 * s], 0.4, [1.1, 1.25, 0.8], C.robe2, q); f.boule([0.78, -0.1, 0.3 * s], 0.34, [0.95, 1.2, 0.8], C.robe2, q); }
  // Tapis de selle à franges, sangles, plastron de bronze
  f.nappe([-0.62, -0.3, 0.05, 0.36].map(x => Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 3.3; return [x, Math.cos(a) * 0.6 - 0.02, Math.sin(a) * 0.57]; })), (x, y) => (y < 0.12 ? C.or : Math.abs(x + 0.13) > 0.32 ? C.drap2 : C.drap), q);
  for (const x of [-0.13, 0.42]) f.chaine(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.283; return [x, Math.cos(a) * 0.59 - 0.02, Math.sin(a) * 0.56, 0.04]; }), C.cuir, { ...q, cotes: 4 });
  f.nappe([0.62, 0.3, -0.05, -0.32].map((y, r) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * (2.2 - r * 0.25); return [0.72 + Math.cos(a) * (0.62 - Math.abs(y - 0.1) * 0.18), y, Math.sin(a) * 0.56]; })), () => C.bronze, q); f.boule([1.33, 0.14, 0], 0.13, [0.6, 1, 1], C.or, q);
  // Buste : ventre, pectoraux, épaulière, baudrier, peintures de guerre
  const T = { os: OS.torse };
  f.tige([-0.02, -0.25, 0], [0, 0.16, 0], 0.42, 0.33, (x, y) => (y < -0.05 ? C.robe2 : C.peau2), { ...T, cotes: 9 }); f.boule([0.02, 0.28, 0], 0.34, [0.86, 0.9, 1.02], C.peau, T); f.boule([0, 0.62, 0], 0.42, [0.76, 0.78, 1.22], C.peau, T);
  for (const s of [-1, 1]) { f.boule([0.2, 0.67, 0.18 * s], 0.2, [0.66, 0.74, 1], C.peau, T); for (let i = 0; i < 3; i++) f.boule([0.265 - i * 0.01, 0.42 - i * 0.14, 0.085 * s], 0.09, [0.6, 0.75, 0.95], C.peau2, { ...T, detail: 0 }); f.tige([0.33, 0.62, 0.2 * s], [0.29, 0.34, 0.26 * s], 0.025, 0.012, C.peinture, { ...T, cotes: 4 }); }
  f.chaine([[-0.2, 0.92, -0.32, 0.055], [0.3, 0.66, 0, 0.05], [0.25, 0.2, 0.3, 0.05], [-0.1, 0.05, 0.36, 0.05]], C.cuir, { ...T, cotes: 4 }); f.tige([0.02, 0.84, 0], [0.04, 1.06, 0], 0.17, 0.14, C.peau, T);
  // Carquois dans le dos
  f.tige([-0.36, 0.12, 0.22], [-0.42, 0.82, 0.06], 0.12, 0.15, C.cuir, { ...T, cotes: 7 }); for (let i = 0; i < 5; i++) { const z = 0.0 + i * 0.03; f.tige([-0.42 + (i % 2) * 0.07, 0.8, z], [-0.44 + (i % 2) * 0.08, 1.06, z - 0.03], 0.04, 0.05, i % 2 ? C.plume : C.peinture, { ...T, cotes: 3 }); }
  // Tête : crinière noire, barbe, couronne de laurier dorée, oreilles pointues, yeux de braise (seconde matière)
  const H = { os: OS.tete };
  f.boule([0.03, 0.2, 0], 0.22, [1.02, 1.15, 0.92], C.peau, H); f.boule([0.245, 0.19, 0], 0.055, [1, 1.2, 0.8], C.peau2, { ...H, detail: 0 }); f.boule([-0.06, 0.28, 0], 0.25, [0.95, 1, 1], C.crin, { ...H, bosse: 0.12 });
  f.boule([0.14, 0.04, 0], 0.15, [1, 0.9, 1.05], C.crin, { ...H, bosse: 0.12 }); f.tige([0.17, 0.02, 0], [0.2, -0.26, 0], 0.13, 0.02, C.crin, { ...H, cotes: 5 });
  for (let i = 0; i < 6; i++) f.chaine([[-0.2, 0.36 - i * 0.05, (i - 2.5) * 0.055, 0.09], [-0.36, 0.12 - i * 0.05, (i - 2.5) * 0.09, 0.08], [-0.42 - (i % 2) * 0.1, -0.22 - i * 0.05, (i - 2.5) * 0.1, 0.012]], C.crin, { ...H, cotes: 4 });
  for (const s of [-1, 1]) { f.boule([0.215, 0.25, 0.085 * s], 0.036, [0.8, 0.8, 1.2], 0xffffff, { ...H, detail: 0, mat: 1 }); f.tige([0.22, 0.32, 0.03 * s], [0.18, 0.35, 0.16 * s], 0.035, 0.02, C.crin, { ...H, cotes: 4 }); f.tige([-0.02, 0.22, 0.2 * s], [-0.1, 0.4, 0.34 * s], 0.06, 0.005, C.peau2, { ...H, cotes: 4 }); }
  for (let i = 0; i < 11; i++) { const a = 0.55 + i / 10 * 5.18; f.boule([0.0 + Math.cos(a) * 0.25, 0.4 + Math.cos(a) * -0.02, Math.sin(a) * 0.24], 0.065, [1.3, 0.55, 0.7], C.or, { ...H, detail: 0, ry: -a + 1.9 }); }
  // Bras puissants, bracelets de bronze
  for (const [b, a, s] of [[OS.brasG, OS.avantG, -1], [OS.brasD, OS.avantD, 1]]) {
    f.boule([0, 0, 0], 0.19, [1, 1, 1], s < 0 ? C.bronze : C.peau, { os: b }); f.chaine([[0, 0, 0, 0.13], [0, -0.22, 0, 0.15], [0, -0.48, 0, 0.1]], C.peau, { os: b }); f.chaine([[0, 0, 0, 0.11], [0, -0.16, 0, 0.125], [0, -0.44, 0, 0.075]], C.peau, { os: a });
    f.tige([0, -0.2, 0], [0, -0.4, 0], 0.128, 0.098, C.bronze, { os: a, cotes: 8 }); f.boule([0.01, -0.51, 0], 0.105, [1, 1.05, 0.95], C.peau2, { os: a, detail: 0 }); f.tige([0, -0.16, 0], [0, -0.22, 0], 0.158, 0.158, s < 0 ? C.bronze2 : C.peinture, { os: b, cotes: 8 });
  }
  // Queue
  f.chaine([[0, 0, 0, 0.1], [-0.14, 0.02, 0, 0.14], [-0.34, -0.04, 0, 0.15]], C.crin, { os: OS.queue1, cotes: 6 }); f.chaine([[0, 0, 0, 0.15], [-0.4, 0, 0, 0.15]], C.crin, { os: OS.queue2, cotes: 6 }); f.chaine([[0, 0, 0, 0.15], [-0.35, 0, 0, 0.1], [-0.62, 0, 0, 0.01]], C.crin, { os: OS.queue3, cotes: 6 });
  // Jambes : cuisse, canon, sabot ; protège-canons de bronze devant
  JAMBES.forEach((_, i) => {
    const [a, b, c] = [0, 1, 2].map(k => OS.j0 + i * 3 + k), avant = i < 2;
    f.chaine([[0, 0.06, 0, avant ? 0.21 : 0.27], [0, -0.3, 0, avant ? 0.15 : 0.18], [0, -0.62, 0, 0.1]], C.robe2, { os: a }); f.boule([0, -0.62, 0], 0.115, [1, 1, 1], C.robe2, { os: a, detail: 0 });
    f.chaine([[0, 0, 0, 0.095], [0, -0.48, 0, 0.07]], C.robe2, { os: b }); if (avant) f.chaine([[0.035, -0.04, 0, 0.095], [0.025, -0.42, 0, 0.08]], C.bronze, { os: b, cotes: 7 });
    f.boule([0, 0, 0], 0.1, [1, 0.9, 1], C.crin, { os: c, detail: 0 }); f.tige([0, -0.02, 0], [0.07, -0.24, 0], 0.075, 0.125, C.sabot, { os: c, cotes: 7 });
  });
  arc(f, OS.arc, OS.corde); arc(f, OS.arcDos);
  // Flèche encochée (vers -Y, sa pointe dépasse la poignée)
  f.tige([0, 0.02, 0], [0, -1.25, 0], 0.022, 0.022, C.bois2, { os: OS.fleche, cotes: 4 }); f.tige([0, -1.22, 0], [0, -1.45, 0], 0.06, 0.004, C.acier, { os: OS.fleche, cotes: 4 }); for (const s of [-1, 1]) f.nappe([[[0, 0, 0], [0.075 * s, -0.04, 0]], [[0, -0.24, 0], [0.075 * s, -0.2, 0]]], C.peinture, { os: OS.fleche });
  f.tige([-1.5, 0, 0], [0.5, 0, 0], 0.045, 0.045, C.bois, { os: OS.hacheDos, cotes: 6 }); lame(f, 0.6, { os: OS.hacheDos });
  return f.finir(true);
}

// Posture du buste : penche (en avant), tourne (vers sa droite), tete ; b, c, e + d ou g : épaule, coude et écart du bras droit
// ou gauche ; cabre : avant-train levé ; oeil : éclat des yeux
const REPOS = { penche: 0.1, tourne: 0, tete: 0, bd: 0.25, cd: 1.0, ed: 0.3, bg: 0.25, cg: 1.0, eg: 0.3, cabre: 0, oeil: 0.8 };
const TIR = { penche: 0.05, bd: 1.45, cd: 2.35, ed: 0.55, bg: 1.57, cg: 0.0, eg: 0.05, oeil: 1.1 };
const POSTURES = {
  galop: { penche: 0.28 }, entree: { penche: -0.05, bd: 2.5, cd: 0.4, ed: 0.7, bg: 2.5, cg: 0.4, eg: 0.7, tete: 0.25, oeil: 1.3 },
  trot: { penche: 0.42, bd: 0.1, cd: 0.45, ed: 0.25, bg: 0.1, cg: 0.45, eg: 0.25, tete: -0.2, oeil: 0.35 },      // il souffle, tête basse
  hache: { penche: -0.12, tourne: -0.7, bd: 2.75, cd: 0.55, ed: 0.35, bg: 0.9, cg: 0.9, eg: 0.5, cabre: 0.1, oeil: 1.5 },
  tournoie: { penche: 0.12, bd: 1.5, cd: 0.05, ed: 0.05, bg: -0.5, cg: 0.7, eg: 0.9, oeil: 1.6 },
  arc: TIR, tir: TIR,
  elan: { penche: 0.55, bd: -0.5, cd: 1.5, ed: 0.5, bg: -0.5, cg: 1.5, eg: 0.5, tete: 0.25, cabre: 0.05, oeil: 1.6 },
  ruee: { penche: 0.8, bd: -0.9, cd: 0.35, ed: 0.45, bg: -0.9, cg: 0.35, eg: 0.45, tete: 0.55, oeil: 1.8 },
  poussiere: { penche: 0.62, bd: 0.5, cd: 1.5, ed: 0.35, bg: 0.5, cg: 1.5, eg: 0.35, tete: 0.4, oeil: 1.5 },
  arme: { penche: -0.2, bd: 2.6, cd: 1.0, ed: 0.5, bg: 1.5, cg: 0.1, eg: 0.2, cabre: 0.06, oeil: 1.6 },      // hache ramenée derrière l'épaule, l'autre bras vise
  rattrape: { penche: 0.24, bd: 1.35, cd: 0.25, ed: 0.35, bg: 0.4, cg: 1.0, eg: 0.3, oeil: 1.2 },      // main tendue
  moulinet: { penche: 0.02, bd: 2.95, cd: 0.2, ed: 0.2, bg: 0.6, cg: 1.1, eg: 0.4, oeil: 1.3 },
  jette: { penche: 0.4, bd: 1.6, cd: 0.05, ed: 0.05, bg: 0.3, cg: 1.0, eg: 0.4, oeil: 1.3 }, traine: { penche: 0.05, bd: 1.35, cd: 0.45, ed: 0, bg: 1.2, cg: 0.75, eg: -0.15, oeil: 1.4 },
  cri: { penche: -0.25, bd: 2.6, cd: 0.35, ed: 0.75, bg: 2.6, cg: 0.35, eg: 0.75, tete: 0.4, cabre: 0.16, oeil: 2 },
};
const VIFS = { tournoie: 26, ruee: 18, tir: 16, elan: 9, hache: 8, rattrape: 20, jette: 20, traine: 12, moulinet: 10 };
const VISEE = new Set(['arc', 'tir', 'poussiere', 'arme', 'moulinet', 'jette']);      // le buste suit la direction visée
// Normales adoucies : le contour de furie gonfle le modèle sans ouvrir ses facettes
function lisser(g) {
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), out = new Float32Array(p.count * 3), cle = i => [0, 1, 2].map(k => Math.round(p.array[i * 3 + k] * 500)).join() + '|' + g.attributes.skinIndex.array[i * 4];
  for (let i = 0; i < p.count; i++) { const c = cle(i), v = m.get(c) || [0, 0, 0]; for (let k = 0; k < 3; k++) v[k] += n.array[i * 3 + k]; m.set(c, v); }
  for (let i = 0; i < p.count; i++) { const v = m.get(cle(i)), l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) out[i * 3 + k] = v[k] / l; }
  g.setAttribute('lisse', new T3.BufferAttribute(out, 3));
}
const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
const cl = (v, a, b) => Math.min(b, Math.max(a, v));

/** gp.position reste à l'origine : le corps et la hache sont placés dans le repère du monde */
export function creerCentaure() {
  if (!geoCorps) {
    geoCorps = construire(); lisser(geoCorps);
    geoFlamme = new T3.ConeGeometry(1, 1, 6, 1, true); geoFlamme.translate(0, 0.42, 0);
    const l = new Forme(graine(82), 0.06); lame(l, 0); geoLame = l.finir();
    const m = new Forme(graine(83), 0.08); for (let i = 0; i < 8; i++) m.tige([i / 8, 0, 0], [(i + 1) / 8, 0, 0], 0.055, 0.055, i % 2 ? C.bois : C.cuir, { cotes: 6 }); geoManche = m.finir();
  }
  const gp = new T3.Group(), corps = new T3.Group(); corps.scale.setScalar(ECHELLE); gp.add(corps);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.05, side: T3.DoubleSide, skinning: true }); peau.color.setScalar(1.35);
  const yeux = new T3.MeshBasicMaterial({ color: 0xffa030, skinning: true, toneMapped: false });
  const fer = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.15, side: T3.DoubleSide }); fer.color.setScalar(1.3);
  const os = Array.from({ length: OS.j0 + 12 }, () => new T3.Bone()), o = Object.fromEntries(Object.entries(OS).map(([k, i]) => [k, os[i]]));
  o.corps.add(o.torse, o.queue1); o.corps.add(o.arcDos, o.hacheDos); o.torse.add(o.tete, o.brasG, o.brasD); o.brasG.add(o.avantG); o.brasD.add(o.avantD); o.queue1.add(o.queue2); o.queue2.add(o.queue3); o.avantG.add(o.arc); o.arc.add(o.corde); o.corde.add(o.fleche);
  const jambes = JAMBES.map((p, i) => { const [a, b, c] = [0, 1, 2].map(k => os[OS.j0 + i * 3 + k]); o.corps.add(a); a.add(b); b.add(c); a.position.set(...p); b.position.set(0, -0.62, 0); c.position.set(0, -0.48, 0); return [a, b, c]; });
  o.torse.position.set(0.92, 0.55, 0); o.torse.rotation.order = 'YXZ'; o.tete.position.set(0.05, 1.04, 0); o.brasG.position.set(0, 0.76, -0.5); o.brasD.position.set(0, 0.76, 0.5); o.avantG.position.set(0, -0.48, 0); o.avantD.position.set(0, -0.48, 0);
  o.arc.position.set(0, -0.52, 0); o.queue1.position.set(-1.38, 0.28, 0); o.queue2.position.set(-0.34, -0.04, 0); o.queue3.position.set(-0.4, 0, 0);
  o.arcDos.position.set(-0.15, 0.1, -0.66); o.arcDos.rotation.set(-0.25, 0, 0.25); o.hacheDos.position.set(-0.25, 0.2, 0.62); o.hacheDos.rotation.set(1.25, 0, 3.3);      // accrochés à ses flancs, sous le tapis de selle
  const m = new T3.SkinnedMesh(geoCorps, [peau, yeux]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.corps); m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);
  // Furie : contour de braise tout autour de lui, et flammes. Épaisseur nulle hors de la phase 2 (mais déjà compilés : rien ne se fige quand elle commence)
  const epais = { value: 0 }, contourM = new T3.MeshBasicMaterial({ color: 0xff3a10, side: T3.BackSide, skinning: true, toneMapped: false, fog: false });
  contourM.onBeforeCompile = s => { s.uniforms.epais = epais; s.vertexShader = 'attribute vec3 lisse; uniform float epais;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + lisse * epais;'); };
  const contour = new T3.SkinnedMesh(geoCorps, [contourM, contourM]); contour.frustumCulled = false; contour.bind(m.skeleton, new T3.Matrix4()); corps.add(contour);
  const feu = [0xff4a10, 0xffb040].map(c => new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.8, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false }));
  const flammes = FLAMMES.map(([q, x, y, z, a, l, e], i) => { const f = new T3.Group(); f.position.set(x, y, z); f.rotation.z = a - 1.2; for (const k of [0, 1]) { const c = new T3.Mesh(geoFlamme, feu[k]); c.scale.setScalar(k ? 0.55 : 1); c.renderOrder = 5; c.frustumCulled = false; f.add(c); } o[q].add(f); return { f, l, e, i }; });
  const hache = new T3.Group(), hl = new T3.Mesh(geoLame, fer), hm = new T3.Mesh(geoManche, fer); hache.add(hl, hm); hl.castShadow = hm.castShadow = true; hl.frustumCulled = hm.frustumCulled = false; hl.scale.setScalar(1.15); gp.add(hache); hache.visible = false;

  // Lasso : la corde, en brins mis bout à bout, et son nœud coulant
  const cordeM = new T3.MeshStandardMaterial({ color: 0xe8d4a0, emissive: 0x4a3818, roughness: 0.9, flatShading: true }), brins = new T3.InstancedMesh(new T3.CylinderGeometry(0.055, 0.055, 1, 5), cordeM, BRINS), noeud = new T3.Mesh(new T3.TorusGeometry(0.62, 0.06, 5, 18), cordeM);
  brins.frustumCulled = false; brins.castShadow = noeud.castShadow = true; noeud.rotation.x = Math.PI / 2; brins.visible = noeud.visible = false; gp.add(brins, noeud);
  const p0 = new T3.Vector3(), p1 = new T3.Vector3(), mat4 = new T3.Matrix4(), quat = new T3.Quaternion(), ech = new T3.Vector3(), HAUT = new T3.Vector3(0, 1, 0);
  // Corde de a à b, qui pend de « mou » en son milieu ; tresse : frémissement quand elle est tendue
  function tendre(a, b, mou, tresse) {
    p0.copy(a);
    for (let i = 1; i <= BRINS; i++) {
      const k = i / BRINS; p1.copy(a).lerp(b, k); p1.y += -mou * 4 * k * (1 - k) + Math.sin(k * 9 - t * 40) * tresse * k * (1 - k);
      dir.copy(p1).sub(p0); const l = dir.length() || 0.001; quat.setFromUnitVectors(HAUT, dir.multiplyScalar(1 / l)); brins.setMatrixAt(i - 1, mat4.compose(p0.clone().add(p1).multiplyScalar(0.5), quat, ech.set(1, l * 1.06, 1))); p0.copy(p1);
    }
    brins.instanceMatrix.needsUpdate = true;
  }

  const P = { ...REPOS }, main = new T3.Vector3(), dir = new T3.Vector3(), AX = new T3.Vector3(1, 0, 0), bout = new T3.Vector3();
  let images = 0, t = 0, w = 0, fAvant = null, virage = 0, dos = 1, arcMain = 0, coup = 0, recul = 0, rage = 0;
  /**
   * @param b boss envoyé par le serveur (st état, v vitesse en pixels/s, vi direction visée à l'arc, ha angle de la hache, ru : il s'apprête à ruer)
   * @param lasso bout de la corde (Vector3 : nœud en vol ou joueur traîné), avec tendu : solidité restante de 0 à 1 ; absent s'il ne tient rien
   * @param av avancement de l'état (0 → 1) ; rayon : longueur atteinte par la hache qui tourne, en unités 3D ; chute : 0 → 1 à sa mort
   */
  function maj(dt, b, x, z, av, rayon, chute = 0, lasso = null, lancee = false) {
    t += dt;
    const st = POSTURES[b.st] ? b.st : 'galop', cible = chute > 0 ? { penche: 0.9, bd: 1.6, cd: 0.3, ed: 0.9, bg: 1.2, cg: 0.3, eg: 0.9, tete: -0.5, oeil: 0 } : POSTURES[st], e = 1 - Math.exp(-dt * (VIFS[st] || 7));
    for (const c in REPOS) if (c !== 'tourne') P[c] += ((cible[c] ?? REPOS[c]) - P[c]) * e;
    // Buste : il vise, ou suit sa hache, tout en courant dans une autre direction
    const vise = VISEE.has(st) ? angle((b.vi ?? b.f) - b.f) : st === 'traine' && lasso ? cl(angle(Math.atan2(lasso.z - z, lasso.x - x) - b.f), -2.3, 2.3) : st === 'tournoie' ? angle((b.ha ?? b.f) - b.f) : cible.tourne || 0;
    P.tourne = angle(P.tourne + angle(vise - P.tourne) * (st === 'tournoie' ? 1 : e));
    if (fAvant !== null && dt > 0) virage += (cl(angle(b.f - fAvant) / dt, -4, 4) - virage) * Math.min(1, dt * 8);
    fAvant = b.f;

    // Allure
    const v = chute > 0 ? 0 : (b.v ?? 200) / 20, ruee = cl((v - 13) / 10, 0, 1), g = cl((v - 5.5) / 3, 0, 1), marche = Math.min(1, v / 3);
    w = (w + dt * (6 + v * 1.1) * marche) % (Math.PI * 200);
    const amp = (0.42 + g * 0.3 + ruee * 0.2) * marche, phases = [0, 0.5 - g * 0.38, 0.5, g * 0.62].map(p => p * Math.PI * 2);
    // Ruade : il se ramasse sur ses antérieurs, puis ses deux postérieurs partent d'un coup en arrière
    coup = Math.max(0, coup - dt / 0.42); recul += ((b.ru && !chute ? 1 : 0) - recul) * Math.min(1, dt * 12);
    const rue = Math.sin(Math.min(1, (1 - coup) * 2.2) * Math.PI / 2) * Math.min(1, coup * 2.2) * (coup > 0 ? 1 : 0);
    corps.position.set(x, 0, z); corps.rotation.set(0, -b.f, 0);
    o.corps.position.set(0, 1.6 + Math.sin(w * (2 - g)) * (0.05 + g * 0.05) * marche - ruee * 0.12 - chute * 0.98, 0);
    o.corps.rotation.set(cl(-virage * 0.06, -0.2, 0.2) + chute * 1.35, 0, P.cabre + Math.sin(w + 1.2) * (0.03 + g * 0.09) * marche - recul * 0.16 - rue * 0.42);
    o.corps.position.y += rue * 0.3 - recul * 0.1;
    jambes.forEach(([a, c, s], i) => {
      const q = w + phases[i], leve = Math.max(0, Math.cos(q)) * marche, avant = i < 2;
      a.rotation.z = (avant ? 0.04 : 0.22) + Math.sin(q) * amp + (avant ? leve * 0.35 : 0) + (chute ? (avant ? 0.5 : -0.4) * chute : 0);
      c.rotation.z = (avant ? -0.06 : -0.5) - leve * (0.75 + g * 0.55) - chute * 0.6;
      s.rotation.z = (avant ? 0 : 0.28) - leve * 0.5 + Math.max(0, -Math.sin(q)) * -0.2;
      if (!avant && rue + recul > 0.01) { const q2 = Math.min(1, rue + recul * 0.6); a.rotation.z += ((rue > 0.05 ? -1.35 : 0.75) - a.rotation.z) * q2; c.rotation.z += ((rue > 0.05 ? -0.1 : -1.5) - c.rotation.z) * q2; s.rotation.z += ((rue > 0.05 ? -0.5 : 0.3) - s.rotation.z) * q2; }
      a.rotation.x = chute ? (i % 2 ? 0.25 : -0.1) * chute : 0;
    });
    const fouet = 0.18 + g * 0.35 + ruee * 0.2;
    o.queue1.rotation.set(0, Math.sin(t * 3.1) * 0.2, 1.0 - fouet * 1.5); o.queue2.rotation.set(0, Math.sin(t * 3.1 - 0.8) * 0.3, 0.35 + Math.sin(w) * 0.12 - fouet * 0.3); o.queue3.rotation.set(0, Math.sin(t * 3.1 - 1.6) * 0.35, 0.25 + Math.sin(w - 0.8) * 0.16);

    // Buste et bras ; il pompe des bras au galop et halète au trot
    const pompe = (st === 'galop' || st === 'elan' ? 0.4 : 0) * marche, halete = st === 'trot' ? Math.sin(t * 9) * 0.05 : 0;
    o.torse.rotation.set(0, -P.tourne, -P.penche - P.cabre + Math.sin(w + 0.4) * 0.05 * marche + halete);
    o.tete.rotation.set(0, st === 'tournoie' ? 0 : P.tourne * 0.15, P.penche * 0.8 + P.tete + halete);
    o.brasD.rotation.set(-P.ed, 0, P.bd + Math.sin(w) * pompe); o.avantD.rotation.z = P.cd; o.brasG.rotation.set(P.eg, 0, P.bg - Math.sin(w) * pompe); o.avantG.rotation.z = P.cg;

    // Arc : dans le dos, ou en main avec sa corde qui se tend à chaque flèche
    const tireur = (st === 'arc' && av > 0.25 || st === 'tir') && !chute;
    arcMain += ((tireur ? 1 : 0) - arcMain) * Math.min(1, dt * 14); o.arc.scale.setScalar(Math.max(0.001, arcMain)); o.arcDos.scale.setScalar(Math.max(0.001, 1 - arcMain));
    const tension = st === 'tir' ? Math.min(1, av * 1.5) : st === 'arc' ? cl((av - 0.4) * 1.6, 0, 1) * 0.5 : 0;
    o.corde.position.set(0, 0.42 + tension * 0.52, 0); o.fleche.scale.setScalar(tireur && tension > 0.12 ? 1 : 0.001);
    if (st === 'tir' || st === 'arc') { o.avantD.rotation.z = P.cd - (1 - tension) * 0.75; o.brasD.rotation.x = -P.ed * tension; }

    // Double hache : dans le dos, brandie, ou lancée autour de lui à bout de bras
    const sortie = ((st === 'hache' || st === 'arme') && av > 0.2 || st === 'tournoie') && !chute;
    dos += ((sortie || lancee || st === 'rattrape' ? 0 : 1) - dos) * Math.min(1, dt * 16); o.hacheDos.scale.setScalar(Math.max(0.001, dos * 0.72));
    hache.visible = sortie;
    if (sortie) {
      corps.updateMatrixWorld(true); main.set(0, -0.52, 0).applyMatrix4(o.avantD.matrixWorld);
      if (st === 'tournoie') { bout.set(x + Math.cos(b.ha ?? b.f) * (rayon - 0.95), 1.3, z + Math.sin(b.ha ?? b.f) * (rayon - 0.95)); }
      else if (st === 'arme') { const a = b.f + P.tourne + 2.7; dir.set(Math.cos(a), 0.55 - av * 0.35, Math.sin(a)).normalize(); bout.copy(main).addScaledVector(dir, 2.0); }
      else { const a = b.f + P.tourne - 0.6 + av * 1.2; dir.set(Math.cos(a) * 0.75, 0.75 + 0.3 * Math.sin(av * 3), Math.sin(a) * 0.75).normalize(); bout.copy(main).addScaledVector(dir, 2.0); }
      dir.copy(bout).sub(main); const l = Math.max(1.2, dir.length()); dir.normalize();
      hache.position.copy(main); hache.quaternion.setFromUnitVectors(AX, dir); hl.position.x = l; hm.position.x = -0.5; hm.scale.x = l + 0.5;
      hl.rotation.x = 0;
    }
    // Lasso : il tournoie au-dessus de sa tête, vole, puis tient sa prise
    const lace = !chute && (lasso || st === 'moulinet'); brins.visible = noeud.visible = !!lace;
    if (lace) {
      corps.updateMatrixWorld(true); main.set(0, -0.54, 0).applyMatrix4(o.avantD.matrixWorld);
      if (lasso) { bout.copy(lasso); noeud.scale.setScalar(st === 'traine' ? 0.72 : 1.25); }
      else { const a = t * (7 + av * 9), r = 1.1 + av * 0.7; bout.set(main.x + Math.cos(a) * r, main.y + 0.55 + Math.sin(a * 2) * 0.12, main.z + Math.sin(a) * r); noeud.scale.setScalar(1.1 + av * 0.5); }
      const tenu = st === 'traine' && lasso; noeud.position.copy(bout); noeud.rotation.set(Math.PI / 2 + (tenu ? 0 : 0.18), 0, t * 12);
      tendre(main, bout, tenu ? 0.12 : lasso ? 0.7 : 0.1, tenu ? 0.35 : 0.1);
      const alerte = tenu && lasso.couper ? 0.5 + 0.5 * Math.sin(t * 14) : 0; cordeM.emissive.setRGB(0.07 + alerte * 0.85, 0.04 + alerte * 0.24, 0.01);      // un allié peut la couper : elle rougeoie
    }
    // Furie : contour et flammes qui battent, plus grands pendant son cri
    rage += ((b.fu && !chute ? (st === 'cri' ? 1.7 : 1) : 0) - rage) * Math.min(1, dt * 5); if (rage < 0.01) rage = 0;
    epais.value = rage * (0.055 + 0.018 * Math.sin(t * 7)); contourM.color.setRGB(1, 0.2 + 0.12 * Math.sin(t * 7), 0.05); contour.visible = rage > 0 || images < 5; images++;
    for (const { f, l, e, i } of flammes) { f.visible = contour.visible; const k = Math.max(0.001, rage), b1 = 0.8 + 0.3 * Math.sin(t * 17 + i * 2.3) + 0.15 * Math.sin(t * 29 + i); f.scale.set(e * k * (0.9 + 0.15 * Math.sin(t * 21 + i)), l * k * b1, e * k); f.rotation.x = Math.sin(t * 9 + i * 1.7) * 0.22; }
    yeux.color.setRGB(1, b.fu ? 0.22 : 0.62, b.fu ? 0.08 : 0.18).multiplyScalar(0.25 + P.oeil * (0.9 + 0.1 * Math.sin(t * 11)));
  }
  return { gp, maj, peau, fer, ruer() { coup = 1; } };
}
