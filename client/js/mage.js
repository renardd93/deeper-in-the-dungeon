// Le mage : robe, chapeau pointu et bâton surmonté d'une braise. Modèle et animations construits en code (voir ossature.js).
// Les deux pans de la robe s'appellent hips… : le rendu les range ainsi dans la couche du bas, avec la marche.

import * as T3 from 'three';
import { Forme, graine, couleur } from './formes.js';
import { ossature, rad, lisse, boucle, X, Y, Z } from './ossature.js';

// nom : [parent, position de l'articulation au repos]
const OS = {
  root: [null, [0, 0, 0]],
  hips: ['root', [0, 0.92, 0]],
  hipsRobe: ['hips', [0, 0.98, 0]],
  hipsOurlet: ['hipsRobe', [0, 0.52, 0]],
  spine: ['hips', [0, 1.06, 0]],
  chest: ['spine', [0, 1.24, 0]],
  head: ['chest', [0, 1.5, 0.01]],
  pointe: ['head', [0, 1.98, -0.02]],
  cape: ['chest', [0, 1.44, -0.15]],
};
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(OS, {
  ['upperarm' + s]: ['chest', [0.25 * x, 1.41, 0]],
  ['forearm' + s]: ['upperarm' + s, [0.31 * x, 1.14, -0.01]],
  ['hand' + s]: ['forearm' + s, [0.33 * x, 0.9, 0.01]],
  ['thigh' + s]: ['hips', [0.11 * x, 0.92, 0]],
  ['shin' + s]: ['thigh' + s, [0.115 * x, 0.5, 0.01]],
  ['foot' + s]: ['shin' + s, [0.115 * x, 0.11, -0.02]],
});
// Le bâton est vertical dans le repère de la main ; la braise flotte à son sommet
const HAUT = 0.98;
OS.baton = ['handR', [-0.33, 0.84, 0.03]];
const { NUM, clip, assembler } = ossature(OS);

const C = { robe: 0x5468a8, robe2: 0x465892, pan: 0x9aa8dc, mante: 0x3a3f78, mante2: 0x323668, or: 0xd6a63c, peau: 0xd9a27a, barbe: 0xe6e4ea, barbe2: 0xc6c4d0,
  chapeau: 0x4a4e92, chapeau2: 0x3e427e, cuir: 0x5a3a24, cuir2: 0x3a261a, bois: 0x7a5232, bois2: 0x5a3a22, livre: 0x8a2a2a, page: 0xe8dcb8, oeil: 0x1a2030 };

// ---------- maillage ----------
let geometrie = null;
function construire() {
  const f = new Forme(graine(33), 0.08), os = n => ({ os: NUM[n] });
  const boite = ([x, y, z], [a, b, c], teinte, n) => f.geo(new T3.BoxGeometry(a, b, c), new T3.Matrix4().setPosition(x, y, z), teinte, os(n));
  // Cône tronqué à axe vertical, aplati d'avant en arrière ; la teinte peut dépendre de la direction de la facette
  const cone = (y0, y1, r0, r1, plat, teinte, n, cotes = 12, z = 0) => f.geo(new T3.CylinderGeometry(r1, r0, y1 - y0, cotes, 1, true).scale(1, 1, plat).translate(0, (y0 + y1) / 2, z), null, teinte, os(n));
  const plis = (a, b) => (x, y, z) => (Math.round(Math.atan2(x, z) / 6.283 * 12 + 12.5) % 2 ? a : b);

  // Pieds et jambes (cachés sous la robe, visibles quand il marche ou tombe)
  for (const [s, x] of [['L', 0.115], ['R', -0.115]]) {
    boite([x, 0.055, 0.07], [0.13, 0.11, 0.32], C.cuir, 'foot' + s);
    f.tige([x, 0.08, 0], [x, 0.5, 0], 0.075, 0.085, C.cuir2, { ...os('shin' + s), cotes: 6 });
    f.tige([x, 0.48, 0], [x * 0.95, 0.92, 0], 0.085, 0.11, C.cuir2, { ...os('thigh' + s), cotes: 6 });
  }
  // Robe en deux pans articulés, bande claire devant, galon doré en bas
  cone(0.5, 1.02, 0.385, 0.225, 0.92, plis(C.robe, C.robe2), 'hipsRobe');
  cone(0.07, 0.56, 0.5, 0.375, 0.94, plis(C.robe, C.robe2), 'hipsOurlet');
  cone(0.06, 0.13, 0.515, 0.5, 0.94, C.or, 'hipsOurlet');
  const bande = (y0, y1, z0, z1, l0, l1, n) => {
    f.nappe([[[-l1, y1, z1], [0, y1, z1 + 0.015], [l1, y1, z1]], [[-l0, y0, z0], [0, y0, z0 + 0.02], [l0, y0, z0]]], C.pan, os(n));
    for (const s of [-1, 1]) f.tige([l0 * s, y0, z0 + 0.004], [l1 * s, y1, z1 + 0.004], 0.014, 0.014, C.or, { ...os(n), cotes: 4 });
  };
  bande(0.5, 1.0, 0.365, 0.225, 0.12, 0.085, 'hipsRobe'); bande(0.13, 0.54, 0.475, 0.362, 0.15, 0.12, 'hipsOurlet');
  // Ceinture, boucle, besace et livre de sorts
  cone(0.97, 1.05, 0.24, 0.235, 0.92, C.cuir, 'hips'); boite([0, 1.01, 0.225], [0.1, 0.085, 0.03], C.or, 'hips');
  boite([-0.25, 0.9, 0.06], [0.09, 0.15, 0.15], C.cuir, 'hips');
  boite([0.27, 0.86, 0.05], [0.055, 0.22, 0.17], C.livre, 'hips'); boite([0.27, 0.86, 0.057], [0.036, 0.2, 0.17], C.page, 'hips'); boite([0.303, 0.86, 0.05], [0.012, 0.07, 0.07], C.or, 'hips');
  // Buste
  cone(1.02, 1.28, 0.215, 0.235, 0.82, C.robe, 'spine', 10); cone(1.25, 1.48, 0.24, 0.2, 0.8, C.robe, 'chest', 10);
  // Mante courte sur les épaules, bordée d'or, et cape dans le dos
  cone(1.27, 1.52, 0.375, 0.13, 0.86, plis(C.mante, C.mante2), 'chest'); cone(1.245, 1.285, 0.385, 0.372, 0.86, C.or, 'chest');
  f.boule([0, 1.44, 0.2], 0.05, [1, 1, 0.6], C.or, { ...os('chest'), detail: 0 });
  f.nappe([[1.46, 0.2, 0.17], [1.15, 0.3, 0.3], [0.75, 0.37, 0.42], [0.32, 0.42, 0.55]].map(([y, l, z]) => [-1, -0.5, 0, 0.5, 1].map(k => [k * l, y, -z - 0.05 * (1 - k * k)])), (x, y) => (y > 0.9 ? C.mante : C.mante2), os('cape'));

  // Tête : longue barbe blanche, sourcils épais
  f.tige([0, 1.46, 0], [0, 1.58, 0.01], 0.07, 0.07, C.peau, { ...os('head'), cotes: 6 });
  f.boule([0, 1.67, 0.02], 0.14, [0.95, 1.08, 1], C.peau, os('head'));
  for (const x of [-0.05, 0.05]) { boite([x, 1.695, 0.15], [0.034, 0.024, 0.02], C.oeil, 'head'); boite([x * 1.15, 1.73, 0.155], [0.075, 0.026, 0.03], C.barbe, 'head'); }
  f.tige([0, 1.69, 0.15], [0, 1.645, 0.2], 0.018, 0.028, C.peau, { ...os('head'), cotes: 5 });
  f.boule([0, 1.6, 0.075], 0.125, [1.05, 0.8, 0.85], C.barbe, os('head'));
  f.chaine([[0, 1.59, 0.13, 0.115], [0, 1.45, 0.2, 0.105], [0, 1.31, 0.235, 0.075], [0, 1.17, 0.235, 0.038], [0, 1.08, 0.22, 0.004]], [C.barbe, C.barbe2, C.barbe, C.barbe2], { ...os('head'), cotes: 6 });
  for (const s of [-1, 1]) {
    f.chaine([[0.02 * s, 1.63, 0.185, 0.03], [0.1 * s, 1.59, 0.19, 0.026], [0.14 * s, 1.5, 0.19, 0.004]], C.barbe, { ...os('head'), cotes: 5 });
    f.chaine([[0.11 * s, 1.72, -0.05, 0.07], [0.15 * s, 1.55, -0.07, 0.06], [0.16 * s, 1.42, -0.06, 0.012]], [C.barbe2, C.barbe], { ...os('head'), cotes: 5 });
  }
  // Chapeau : large bord souple, cône cassé vers l'arrière
  f.geo(new T3.CylinderGeometry(0.17, 0.37, 0.06, 14), new T3.Matrix4().setPosition(0, 1.775, -0.01), plis(C.chapeau, C.chapeau2), os('head'));
  cone(1.742, 1.758, 0.378, 0.37, 1, C.or, 'head', 14, -0.01);
  f.tige([0, 1.79, -0.01], [0, 2.0, -0.02], 0.178, 0.122, C.chapeau, { ...os('head'), cotes: 10 });
  f.tige([0, 1.8, -0.01], [0, 1.855, -0.012], 0.186, 0.172, C.or, { ...os('head'), cotes: 10 });
  f.chaine([[0, 1.975, -0.02, 0.128], [0.01, 2.14, -0.06, 0.078], [0.03, 2.25, -0.15, 0.042], [0.05, 2.27, -0.27, 0.004]], [C.chapeau, C.chapeau2, C.chapeau], { ...os('pointe'), cotes: 9 });

  // Bras : manches évasées
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    f.tige([0.235 * x, 1.42, 0], [0.31 * x, 1.13, -0.01], 0.092, 0.082, C.robe, { ...os('upperarm' + s), cotes: 7 });
    f.tige([0.305 * x, 1.17, -0.01], [0.33 * x, 0.93, 0.01], 0.078, 0.128, C.robe2, { ...os('forearm' + s), cotes: 8 });
    f.tige([0.329 * x, 0.945, 0.01], [0.331 * x, 0.915, 0.01], 0.132, 0.136, C.or, { ...os('forearm' + s), cotes: 8 });
    boite([0.335 * x, 0.855, 0.02], [0.075, 0.12, 0.09], C.peau, 'hand' + s);
  }

  // Bâton noueux : quatre griffes de bois se referment sur la braise
  const [bx, by, bz] = OS.baton[1], B = os('baton');
  f.chaine([[bx, by - 0.92, bz, 0.026], [bx + 0.012, by - 0.45, bz + 0.01, 0.032], [bx - 0.008, by, bz, 0.034], [bx + 0.01, by + 0.42, bz - 0.01, 0.034], [bx, by + 0.76, bz, 0.05]], [C.bois2, C.bois, C.bois2, C.bois], { ...B, cotes: 6 });
  for (const [a, b] of [[-0.09, 0.09], [0.62, 0.66]]) f.tige([bx, by + a, bz], [bx, by + b, bz], 0.045, 0.045, a < 0 ? C.cuir2 : C.or, { ...B, cotes: 6 });
  for (let i = 0; i < 4; i++) {
    const c = Math.cos(i * 1.571 + 0.785), s = Math.sin(i * 1.571 + 0.785), p = (r, y, e) => [bx + c * r, by + y, bz + s * r, e];
    f.chaine([p(0.03, 0.74, 0.034), p(0.135, 0.86, 0.028), p(0.15, HAUT, 0.022), p(0.085, 1.12, 0.004)], [C.bois, C.bois2, C.bois], { ...B, cotes: 5 });
  }
  return f.finir(true);
}

// ---------- animations ----------
let clips = null;
function animer() {
  // Bras droit et bâton. u, z : épaule (vers l'avant, vers l'extérieur) ; f : coude ; incl : inclinaison voulue du bâton
  // dans le repère du buste ([] = vertical). Les angles du bras sont annulés pour que le bâton ne suive que incl.
  const bras = (u, z, f, incl = []) => ({ upperarmR: [[X, u], [Z, z]], forearmR: [[X, f]], baton: [...incl, [Z, -z], [X, -(u + f)]] });
  const jambes = { thighL: [[X, -7], [Z, 4]], thighR: [[X, 3], [Z, -4]], shinL: [[X, 9]], shinR: [[X, 6]], footL: [[Y, 12]], footR: [[X, -6], [Y, -14]] };
  const repos = (b = 0) => ({
    '+hips': [0, -0.02 - 0.01 * b, 0], ...jambes, hipsRobe: [[X, 0.6 * b]], hipsOurlet: [[X, 1.2 * b]],
    spine: [[X, 4]], chest: [[X, 3 + 1.5 * b]], head: [[X, -5 - b]], pointe: [[X, -2 * b]],
    upperarmL: [[X, -14], [Z, 12 + 2 * b]], forearmL: [[X, -48 - 2 * b]], ...bras(-22 - b, -13, -60, [[X, 2]]), cape: [[X, 3 + 2 * b]],
  });
  const Idle = clip('Idle', 2.4, boucle(s => repos(s)));
  // Marche : petits pas sous la robe, qui balance avec un temps de retard
  const Walk = clip('Walk', 0.8, boucle((s, c, ph) => {
    const kL = 6 + 30 * Math.max(0, c) ** 2, kR = 6 + 30 * Math.max(0, -c) ** 2;
    return {
      '+hips': [0, -0.035 + 0.025 * Math.cos(2 * ph), 0], hips: [[Y, 6 * s], [Z, 2 * c]],
      thighL: [[X, -25 * s]], thighR: [[X, 25 * s]], shinL: [[X, kL]], shinR: [[X, kR]], footL: [[X, -0.3 * kL + 8 * s]], footR: [[X, -0.3 * kR - 8 * s]],
      hipsRobe: [[X, 4 + 2 * Math.sin(2 * ph)], [Y, -5 * s], [Z, 3 * c]], hipsOurlet: [[X, 5 + 4 * Math.sin(2 * ph - 0.9)], [Z, 5 * Math.sin(ph + 0.9)]],
      spine: [[X, 8]], chest: [[Y, -9 * s], [X, 3]], head: [[Y, 4 * s], [X, -9]], pointe: [[X, -8 - 5 * Math.sin(2 * ph)]],
      upperarmL: [[X, 22 * s - 6], [Z, 12]], forearmL: [[X, -44]], ...bras(-26 - 5 * s, -13, -56, [[X, 8 - 4 * s]]), cape: [[X, 18 + 5 * Math.sin(2 * ph + 0.8)]],
    };
  }));

  const retour = repos();
  // Attaque de base : le bâton part vers l'avant, la braise pointe la cible (projectile au tout début du geste)
  const pointe = k => ({ ...repos(), spine: [[X, 4 + 6 * k], [Y, 8 * k]], chest: [[X, 3 + 5 * k], [Y, 16 * k]], head: [[X, -5 - 8 * k], [Y, -20 * k]], ...bras(-22 - 56 * k, -13 + 9 * k, -60 + 46 * k, [[X, 2 + 58 * k]]), upperarmL: [[X, -14 + 34 * k], [Z, 12 + 20 * k]] });
  const Cast = clip('Cast', 0.42, [[0, pointe(0.25)], [0.16, pointe(1)], [0.42, pointe(0.92)], [1, retour]]);
  // Boule de feu, éclairs et météore : bâton brandi au-dessus de la tête, puis abattu vers l'avant
  const brandi = { ...repos(), spine: [[X, -7]], chest: [[X, -9]], head: [[X, 2]], ...bras(-150, -12, -14, [[X, -14]]), upperarmL: [[X, -110], [Z, 30]], forearmL: [[X, -20]], cape: [[X, 14]] };
  const abattu = { ...pointe(1), spine: [[X, 16], [Y, 8]], chest: [[X, 12], [Y, 16]], ...bras(-86, -4, -8, [[X, 62]]), upperarmL: [[X, 26], [Z, 38]] };
  const CastBig = clip('CastBig', 0.62, [[0, brandi], [0.12, brandi], [0.3, abattu], [0.6, abattu], [1, retour]]);
  // Nova : le pied du bâton frappe le sol, l'autre bras s'ouvre
  const leve = { ...repos(), '+hips': [0, 0.02, 0], ...bras(-62, -16, -72), upperarmL: [[X, -40], [Z, 40]], forearmL: [[X, -50]] };
  const plante = { ...repos(), '+hips': [0, -0.12, 0], thighL: [[X, -26]], thighR: [[X, -22]], shinL: [[X, 40]], shinR: [[X, 38]], hipsOurlet: [[X, -4]], spine: [[X, 14]], chest: [[X, 8]], ...bras(-30, -22, -44, [[X, -18]]), upperarmL: [[X, -20], [Z, 88]], forearmL: [[X, -10]], cape: [[X, 26]] };
  const Plant = clip('Plant', 0.6, [[0, leve], [0.1, leve], [0.25, plante], [0.6, plante], [1, retour]]);

  const touche = k => { const r = repos(); return { ...r, '+hips': [0, -0.02 - 0.04 * k, -0.04 * k], spine: [[X, 4 - 16 * k]], chest: [[X, 3 - 14 * k], [Y, 8 * k]], head: [[X, -5 - 14 * k]], upperarmL: [[X, -14], [Z, 12 + 34 * k]] }; };
  const Hit = clip('Hit', 0.3, [[0, touche(0)], [0.22, touche(1)], [0.55, touche(0.6)], [1, touche(0)]]);

  // Mort : il chancelle, plie les genoux, puis bascule en avant ; le bâton tombe à côté de lui
  const mort = (recul, genou, chute) => {
    const d = 86 * lisse(chute), a = rad(d), g = genou * (1 - chute);
    return {
      root: [[X, d]], '+root': [0, 0.24 * Math.sin(a), -0.15 * genou], '+hips': [0, -0.34 * g - 0.02, 0],
      thighL: [[X, -60 * g]], thighR: [[X, -44 * g]], shinL: [[X, 104 * g + 6 * chute]], shinR: [[X, 84 * g]], footL: [[X, 30 * chute]], footR: [[X, 24 * chute]],
      hipsRobe: [[X, -16 * g]], hipsOurlet: [[X, 22 * g]],
      spine: [[X, -12 * recul + 18 * g]], chest: [[X, -12 * recul + 12 * g], [Y, 10 * chute]], head: [[X, -18 * recul + 18 * g - 14 * chute], [Y, 50 * chute]], pointe: [[X, -20 * chute]],
      upperarmL: [[X, -14 - 60 * chute], [Z, 12 + 24 * recul + 40 * chute]], forearmL: [[X, -48 + 20 * chute]],
      ...bras(-22 - 60 * chute, -13 - 24 * recul - 34 * chute, -60 + 40 * chute, [[X, 2 + 10 * recul], [Z, 16 * chute]]), cape: [[X, 6 - 6 * chute]],
    };
  };
  const Death = clip('Death', 1.3, [[0, mort(0, 0, 0)], [0.14, mort(1, 0, 0)], [0.38, mort(0.4, 1, 0)], [0.5, mort(0.2, 1, 0.3)], [0.6, mort(0.1, 1, 0.65)], [0.7, mort(0, 1, 1)], [0.78, mort(0, 1, 0.95)], [0.86, mort(0, 1, 1)], [1, mort(0, 1, 1)]]);
  return [Idle, Walk, Cast, CastBig, Plant, Hit, Death];
}

// ---------- braise du bâton : lumineuse, donc à part du corps ----------
const coeurG = new T3.IcosahedronGeometry(0.085, 0), haloG = new T3.IcosahedronGeometry(0.17, 1);
const coeurM = new T3.MeshBasicMaterial({ color: couleur(0xffc860) });

/** Crée un mage : { modele (à placer dans la scène), matiere, clips, echelle, braise (groupe : cœur puis halo) } */
export function creerMage() {
  geometrie = geometrie || construire();
  clips = clips || animer();
  const { modele, matiere, os } = assembler(geometrie);
  const braise = new T3.Group(); braise.position.y = HAUT;
  braise.add(new T3.Mesh(coeurG, coeurM), new T3.Mesh(haloG, new T3.MeshBasicMaterial({ color: couleur(0xff6a10), transparent: true, opacity: 0.4, blending: T3.AdditiveBlending, depthWrite: false, fog: false })));
  os.baton.add(braise);
  return { modele, matiere, clips, echelle: 1.18, braise };
}
