// Le barbare : modèle low-poly et animations construits en code (comme les araignées), sans fichier .glb.
// Os rigides aux mêmes noms que ceux de l'archer pour les jambes (root, hips, thigh…, shin…, foot…) : le rendu
// sépare ainsi chaque animation en deux couches, le bas (marche) et le haut (coups de hache).
//
// Repère du modèle : il regarde +Z, sa gauche est +X, Y vers le haut, le sol est à y = 0. Tous les os ont une
// orientation nulle au repos : une rotation d'os se lit donc directement dans ce repère.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const rad = d => d * Math.PI / 180;

// nom : [parent, position de l'articulation au repos]
const OS = {
  root: [null, [0, 0, 0]],
  hips: ['root', [0, 0.92, 0]],
  spine: ['hips', [0, 1.08, 0]],
  chest: ['spine', [0, 1.28, 0]],
  head: ['chest', [0, 1.55, 0.02]],
  cape: ['chest', [0, 1.46, -0.2]],
};
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(OS, {
  ['upperarm' + s]: ['chest', [0.34 * x, 1.44, 0]],
  ['forearm' + s]: ['upperarm' + s, [0.42 * x, 1.15, -0.01]],
  ['hand' + s]: ['forearm' + s, [0.45 * x, 0.89, 0.02]],
  ['thigh' + s]: ['hips', [0.15 * x, 0.92, 0]],
  ['shin' + s]: ['thigh' + s, [0.16 * x, 0.52, 0.01]],
  ['foot' + s]: ['shin' + s, [0.16 * x, 0.12, -0.02]],
});
// La hache : le manche part de la main vers +Z, les deux tranchants s'étalent sur ±X
OS.hache = ['handR', [-0.46, 0.8, 0.03]];
const NOMS = Object.keys(OS), NUM = Object.fromEntries(NOMS.map((n, i) => [n, i]));

const C = { peau: 0xc98a5c, peinture: 0x8f2a22, barbe: 0xb4541e, barbe2: 0x8a3c14, fourrure: 0x7a6048, fourrure2: 0xa08a6c, cuir: 0x5a3a22, cuir2: 0x38251a,
  kilt: 0x6e2c22, kilt2: 0x4e2018, fer: 0x8d929c, fer2: 0x5c606a, acier: 0xc6ccd6, corne: 0xd8cba8, corne2: 0x8a7a58, bois: 0x6e4424, laiton: 0xb8903c, oeil: 0x15100c };

// ---------- maillage ----------
let geometrie = null;
function construire() {
  const f = new Forme(graine(21), 0.09), os = n => ({ os: NUM[n] });
  const boite = ([x, y, z], [a, b, c], teinte, n) => f.geo(new T3.BoxGeometry(a, b, c), new T3.Matrix4().setPosition(x, y, z), teinte, os(n));
  // Volume aplati d'avant en arrière (buste, bassin)
  const tronc = (y0, y1, r0, r1, plat, teinte, n, cotes = 9) => {
    const g = new T3.CylinderGeometry(r1, r0, y1 - y0, cotes); g.scale(1, 1, plat); g.translate(0, (y0 + y1) / 2, 0); f.geo(g, null, teinte, os(n));
  };
  // Mèches de fourrure en couronne : pointes tombantes
  const meches = (n, nb, y, r, plat, h, teintes, z0 = 0) => {
    for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.283, c = Math.cos(a), s = Math.sin(a), k = 1 + (i % 2) * 0.12;
      f.tige([c * r, y, s * r * plat + z0], [c * r * 1.22 * k, y - h * k, s * r * plat * 1.22 * k + z0], 0.085, 0.012, teintes[i % teintes.length], { ...os(n), cotes: 4 });
    }
  };

  // Jambes : bottes de fourrure, genoux nus
  for (const [s, x] of [['L', 0.155], ['R', -0.155]]) {
    boite([x, 0.06, 0.05], [0.18, 0.12, 0.33], C.cuir2, 'foot' + s);
    f.tige([x, 0.1, -0.01], [x, 0.4, 0], 0.115, 0.125, C.cuir, { ...os('shin' + s), cotes: 7 });
    for (const y of [0.16, 0.28]) f.tige([x, y, 0], [x, y + 0.035, 0], 0.13, 0.13, C.cuir2, { ...os('shin' + s), cotes: 7 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; f.tige([x + Math.cos(a) * 0.12, 0.45, Math.sin(a) * 0.12], [x + Math.cos(a) * 0.17, 0.32, Math.sin(a) * 0.17], 0.06, 0.012, i % 2 ? C.fourrure : C.fourrure2, { ...os('shin' + s), cotes: 4 }); }
    f.tige([x, 0.42, 0], [x, 0.56, 0], 0.09, 0.1, C.peau, { ...os('shin' + s), cotes: 7 });
    f.tige([x, 0.5, 0], [x * 0.97, 0.94, 0], 0.105, 0.145, C.peau, { ...os('thigh' + s), cotes: 7 });
  }
  // Kilt de lanières, ceinture et boucle
  tronc(0.84, 1.04, 0.24, 0.235, 0.78, C.cuir2, 'hips');
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) / 12 * 6.283, c = Math.cos(a), s = Math.sin(a);
    f.tige([c * 0.24, 0.99, s * 0.19], [c * 0.35, 0.58 + (i % 2) * 0.04, s * 0.29], 0.075, 0.085, i % 2 ? C.kilt : C.kilt2, { ...os('hips'), cotes: 4 });
  }
  tronc(0.96, 1.06, 0.262, 0.262, 0.8, C.cuir, 'hips');
  f.tige([0, 1.01, 0.2], [0, 1.01, 0.245], 0.085, 0.07, C.laiton, { ...os('hips'), cotes: 6 });
  // Buste nu, large, avec baudrier et peinture de guerre
  tronc(1.02, 1.3, 0.225, 0.285, 0.72, C.peau, 'spine');
  tronc(1.27, 1.52, 0.295, 0.24, 0.74, C.peau, 'chest');
  for (const x of [-0.115, 0.115]) f.boule([x, 1.38, 0.155], 0.12, [1.05, 0.75, 0.55], C.peau, { ...os('chest'), detail: 1 });
  f.tige([0.2, 1.5, 0.15], [-0.22, 1.08, 0.19], 0.045, 0.045, C.cuir2, { ...os('chest'), cotes: 4 });
  f.tige([0.2, 1.5, -0.15], [-0.22, 1.08, -0.2], 0.045, 0.045, C.cuir2, { ...os('chest'), cotes: 4 });
  f.boule([0.0, 1.3, 0.225], 0.055, [1, 1, 0.5], C.laiton, { ...os('chest'), detail: 0 });
  // Col de fourrure et peau de bête dans le dos
  f.geo(new T3.CylinderGeometry(0.17, 0.36, 0.14, 10).scale(1, 1, 0.82).translate(0, 1.52, -0.02), null, C.fourrure, os('chest'));
  meches('chest', 16, 1.53, 0.27, 0.82, 0.19, [C.fourrure2, C.fourrure, C.fourrure], -0.02);
  f.nappe([[1.46, 0.24, 0.2], [1.2, 0.31, 0.28], [0.94, 0.33, 0.32], [0.64, 0.25, 0.35]].map(([y, l, z], i) =>
    [-1, -0.5, 0, 0.5, 1].map(k => [k * l, y - (i === 3 ? Math.abs(k * 2 % 2) * 0.09 : 0), -z - 0.05 * (1 - k * k)])), (x, y) => (y > 1.25 ? C.fourrure2 : C.fourrure), os('cape'));

  // Tête : barbe tressée, casque de fer à cornes
  f.tige([0, 1.48, 0], [0, 1.62, 0.01], 0.1, 0.09, C.peau, { ...os('head'), cotes: 7 });
  f.boule([0, 1.74, 0.02], 0.155, [0.98, 1.08, 1], C.peau, os('head'));
  for (const x of [-0.056, 0.056]) boite([x, 1.765, 0.165], [0.04, 0.024, 0.02], C.oeil, 'head');
  boite([0.056, 1.71, 0.155], [0.035, 0.1, 0.02], C.peinture, 'head'); boite([-0.056, 1.71, 0.155], [0.035, 0.1, 0.02], C.peinture, 'head');
  f.boule([0, 1.655, 0.085], 0.135, [1.05, 0.8, 0.85], C.barbe, os('head'));
  f.chaine([[0, 1.62, 0.15, 0.11], [0, 1.5, 0.2, 0.085], [0, 1.4, 0.215, 0.05], [0, 1.31, 0.21, 0.015]], [C.barbe, C.barbe2, C.barbe], { ...os('head'), cotes: 6 });
  for (const s of [-1, 1]) f.chaine([[0.12 * s, 1.7, -0.06, 0.07], [0.17 * s, 1.55, -0.07, 0.06], [0.19 * s, 1.42, -0.04, 0.015]], [C.barbe, C.barbe2], { ...os('head'), cotes: 5 });
  f.geo(new T3.SphereGeometry(0.19, 9, 4, 0, 6.2832, 0, Math.PI / 2).scale(1, 1.05, 1.06).translate(0, 1.79, 0.005), null, C.fer, os('head'));
  f.tige([0, 1.775, 0.005], [0, 1.825, 0.005], 0.205, 0.2, C.fer2, { ...os('head'), cotes: 9 });
  boite([0, 1.755, 0.195], [0.035, 0.1, 0.025], C.fer2, 'head');
  f.tige([0, 1.97, 0], [0, 2.07, 0], 0.035, 0.004, C.fer2, { ...os('head'), cotes: 5 });
  for (const s of [-1, 1]) f.chaine([[0.17 * s, 1.85, 0, 0.065], [0.31 * s, 1.88, 0.02, 0.058], [0.41 * s, 1.99, 0.05, 0.042], [0.43 * s, 2.13, 0.09, 0.022], [0.4 * s, 2.23, 0.13, 0.003]], [C.corne2, C.corne, C.corne, C.corne], { ...os('head'), cotes: 6 });

  // Bras puissants, bracelets de cuir ; épaulière de fer à gauche
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    f.boule([0.33 * x, 1.44, 0], 0.13, [1, 0.95, 1], C.peau, os('upperarm' + s));
    f.tige([0.345 * x, 1.44, 0], [0.42 * x, 1.14, -0.01], 0.108, 0.088, C.peau, { ...os('upperarm' + s), cotes: 7 });
    f.tige([0.42 * x, 1.17, -0.01], [0.45 * x, 0.9, 0.02], 0.09, 0.072, C.peau, { ...os('forearm' + s), cotes: 7 });
    f.tige([0.428 * x, 1.09, 0], [0.448 * x, 0.92, 0.015], 0.103, 0.09, C.cuir, { ...os('forearm' + s), cotes: 7 });
    boite([0.455 * x, 0.82, 0.03], [0.1, 0.13, 0.12], C.peau, 'hand' + s);
  }
  f.boule([0.35, 1.5, 0], 0.17, [1.05, 0.7, 1.05], C.fer, os('upperarmL'));
  f.tige([0.4, 1.58, 0], [0.47, 1.72, 0], 0.045, 0.004, C.fer2, { ...os('upperarmL'), cotes: 5 });
  f.tige([-0.372, 1.33, 0], [-0.383, 1.29, 0], 0.112, 0.11, C.peinture, { ...os('upperarmR'), cotes: 7 });

  // Hache à double tranchant
  const [hx, hy, hz] = OS.hache[1], H = os('hache');
  f.tige([hx, hy, hz - 0.3], [hx, hy, hz + 1.02], 0.03, 0.028, C.bois, { ...H, cotes: 6 });
  for (const [a, b] of [[-0.12, 0.14], [0.4, 0.46], [0.52, 0.58]]) f.tige([hx, hy, hz + a], [hx, hy, hz + b], 0.038, 0.038, C.cuir2, { ...H, cotes: 6 });
  f.boule([hx, hy, hz - 0.32], 0.05, [1, 1, 1], C.fer2, { ...H, detail: 0 });
  f.tige([hx, hy, hz + 0.66], [hx, hy, hz + 0.98], 0.06, 0.055, C.fer2, { ...H, cotes: 6 });
  f.tige([hx, hy, hz + 0.98], [hx, hy, hz + 1.2], 0.045, 0.003, C.acier, { ...H, cotes: 4 });
  for (const s of [-1, 1]) {
    // Lame : une âme épaisse près du manche, un fil mince et courbe
    const ep = 0.035, dos = [[0.04, 0.74], [0.04, 0.92]], mil = [[0.24, 0.66], [0.24, 1.0]], fil = [[0.3, 0.5], [0.38, 0.66], [0.41, 0.83], [0.38, 1.0], [0.3, 1.16]];
    const p = ([x, z], y) => [hx + x * s, hy + y, hz + z];
    for (const h of [1, -1]) {
      const y = ep * h;
      f.nappe([[p(dos[0], y), p(dos[1], y)], [p(mil[0], y * 0.8), p(mil[1], y * 0.8)]], C.fer, H);
      f.nappe([[p(mil[0], y * 0.8), p(mil[0], y * 0.8), p([0.26, 0.83], y * 0.8), p(mil[1], y * 0.8), p(mil[1], y * 0.8)], fil.map(q => p(q, 0))], C.acier, H);
    }
  }
  return f.finir(true);
}

// ---------- animations ----------
const X = 'x', Y = 'y', Z = 'z', AXES = { x: new T3.Vector3(1, 0, 0), y: new T3.Vector3(0, 1, 0), z: new T3.Vector3(0, 0, 1) };
const _q = new T3.Quaternion();
const lisse = t => t * t * (3 - 2 * t);

/** pose : { os: [[axe, degrés], …] (appliqués dans l'ordre), '+os': [x, y, z] (déplacement) } */
function clip(nom, duree, images) {
  const temps = images.map(i => i[0] * duree), rot = {}, pos = {}, pistes = [];
  for (const n of NOMS) rot[n] = [];
  for (const n of ['root', 'hips']) pos[n] = [];
  for (const [, pose] of images) {
    for (const n of NOMS) {
      const q = new T3.Quaternion();
      for (const [axe, deg] of pose[n] || []) q.premultiply(_q.setFromAxisAngle(AXES[axe], rad(deg)));
      const v = rot[n], k = v.length - 4;
      if (k >= 0 && v[k] * q.x + v[k + 1] * q.y + v[k + 2] * q.z + v[k + 3] * q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      v.push(q.x, q.y, q.z, q.w);
    }
    for (const n of ['root', 'hips']) { const p = decalage(n), d = pose['+' + n] || [0, 0, 0]; pos[n].push(p[0] + d[0], p[1] + d[1], p[2] + d[2]); }
  }
  for (const n of NOMS) pistes.push(new T3.QuaternionKeyframeTrack(n + '.quaternion', temps, rot[n]));
  for (const n of ['root', 'hips']) pistes.push(new T3.VectorKeyframeTrack(n + '.position', temps, pos[n]));
  return new T3.AnimationClip(nom, duree, pistes);
}
const decalage = n => { const [parent, p] = OS[n], q = parent ? OS[parent][1] : [0, 0, 0]; return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; };
const suite = (n, f) => Array.from({ length: n + 1 }, (_, i) => [i / n, f(i / n)]);

let clips = null;
function animer() {
  // Hache portée au repos : manche vers l'avant et vers le haut, lame bien visible du dessus
  const garde = (b = 0) => ({ upperarmR: [[X, -14], [Z, -12 - 1.5 * b]], forearmR: [[X, -52 - 2 * b], [Y, 16]], handR: [[X, 22]], hache: [[Z, 18]] });
  const jambes = { thighL: [[X, -10], [Z, 7]], thighR: [[X, 2], [Z, -7]], shinL: [[X, 14]], shinR: [[X, 9]], footL: [[X, -5], [Y, 10]], footR: [[X, -8], [Y, -16]] };
  const repos = b => ({
    '+hips': [0, -0.03 - 0.01 * b, 0], ...jambes, spine: [[X, 6]], chest: [[X, 4 + 2 * b], [Y, 5]], head: [[X, -7 - 1.5 * b]],
    upperarmL: [[X, -6], [Z, 14 + 2 * b]], forearmL: [[X, -34]], ...garde(b), cape: [[X, 4 + 2 * b]],
  });
  const boucle = f => suite(12, t => f(Math.sin(t * 2 * Math.PI), Math.cos(t * 2 * Math.PI), t * 2 * Math.PI));

  const Idle = clip('Idle', 2, boucle(s => repos(s)));
  const Walk = clip('Walk', 0.86, boucle((s, c, ph) => {
    const kL = 10 + 44 * Math.max(0, c) ** 2, kR = 10 + 44 * Math.max(0, -c) ** 2;
    return {
      '+hips': [0, -0.045 + 0.035 * Math.cos(2 * ph), 0], hips: [[Y, 8 * s], [Z, 2.5 * c]],
      thighL: [[X, -32 * s], [Z, 4]], thighR: [[X, 32 * s], [Z, -4]], shinL: [[X, kL]], shinR: [[X, kR]],
      footL: [[X, -0.35 * kL + 10 * s]], footR: [[X, -0.35 * kR - 10 * s]],
      spine: [[X, 10]], chest: [[Y, -13 * s], [X, 3]], head: [[Y, 5 * s], [X, -11]],
      upperarmL: [[X, 30 * s - 4], [Z, 15]], forearmL: [[X, -38 - 14 * Math.max(0, -s)]],
      ...garde(), upperarmR: [[X, -16 - 9 * s], [Z, -13]], cape: [[X, 20 + 6 * Math.sin(2 * ph + 0.8)]],
    };
  }));

  // Coup de hache : tw torsion du buste (+ = vers sa gauche), br angle du bras tendu à l'horizontale
  const coup = (tw, br, o = {}) => ({
    ...jambes, spine: [[X, 8 + (o.x || 0)], [Y, tw * 0.45]], chest: [[X, 5 + (o.x || 0)], [Y, tw * 0.55]], head: [[X, -8], [Y, -tw * 0.75]],
    upperarmR: [[X, -80 + (o.haut || 0)], [Y, br]], forearmR: [[X, -10 - (o.plie || 0)]], handR: [[X, 88 + (o.plie || 0)]],
    upperarmL: [[X, -20], [Z, 48 - tw * 0.3]], forearmL: [[X, -45]], cape: [[X, 14], [Y, -tw * 0.3]],
  });
  const retour = repos(0);
  // Aller (droite → gauche) puis retour (gauche → droite) : les deux gestes alternent. L'impact est à 0,1 s.
  const Attack1 = clip('Attack1', 0.5, [[0, coup(-42, -62, { haut: -14, plie: 25 })], [0.1, coup(-34, -52, { plie: 8 })], [0.2, coup(8, -5, { x: 5 })], [0.32, coup(46, 40, { x: 6 })], [0.48, coup(54, 52)], [1, retour]]);
  const Attack2 = clip('Attack2', 0.5, [[0, coup(48, 48, { haut: -12, plie: 20 })], [0.1, coup(40, 40, { plie: 8 })], [0.2, coup(-2, 0, { x: 5 })], [0.32, coup(-40, -48, { x: 6 })], [0.48, coup(-46, -62)], [1, retour]]);
  // Tourbillon : pose tenue, c'est le corps entier qui tourne (rendu.js)
  const tourne = s => ({ ...jambes, spine: [[X, 5], [Z, -6]], chest: [[X, 5], [Y, -18]], head: [[Y, 20], [X, -4]], upperarmR: [[X, -84 + 4 * s], [Y, -72]], forearmR: [[X, -4]], handR: [[X, 88]], upperarmL: [[X, -20], [Z, 78 + 4 * s]], forearmL: [[X, -20]], cape: [[X, 32 + 6 * s]] });
  const Spin = clip('Spin', 0.4, boucle(s => tourne(s)));
  // Charge : épaule gauche en avant, hache traînée derrière
  const fonce = s => ({ ...jambes, spine: [[X, 24]], chest: [[X, 14], [Y, -34]], head: [[X, -26], [Y, 30]], upperarmL: [[X, -48], [Z, 24]], forearmL: [[X, -88]], upperarmR: [[X, 34 + 3 * s], [Z, -28]], forearmR: [[X, -10]], handR: [[X, 40]], cape: [[X, 26 + 8 * s]] });
  const Charge = clip('Charge', 0.3, boucle(s => fonce(s)));
  // Fracas : hache levée à deux mains puis abattue (impact à 0,3 s)
  const lame = [[Z, 90]];
  const leve = { ...jambes, spine: [[X, -12]], chest: [[X, -16]], head: [[X, 10]], upperarmR: [[X, -168], [Z, 8]], forearmR: [[X, -38]], handR: [[X, 60]], upperarmL: [[X, -160], [Z, -14]], forearmL: [[X, -45]], hache: lame, cape: [[X, 18]] };
  const abat = { ...jambes, spine: [[X, 34]], chest: [[X, 30]], head: [[X, -28]], upperarmR: [[X, -66], [Y, 14]], forearmR: [[X, -6]], handR: [[X, 44]], upperarmL: [[X, -66], [Y, -22]], forearmL: [[X, -14]], hache: lame, cape: [[X, 6]] };
  const Smash = clip('Smash', 0.8, [[0, retour], [0.2, leve], [0.28, leve], [0.375, abat], [0.6, abat], [1, retour]]);
  const crie = s => ({ ...jambes, spine: [[X, -8]], chest: [[X, -14 + 2 * s]], head: [[X, -26 + 3 * s]], upperarmR: [[Z, -138 + 4 * s], [X, -14]], forearmR: [[X, -8]], handR: [[X, 88]], upperarmL: [[X, -30], [Z, 96 - 4 * s]], forearmL: [[X, -30], [Z, 40]], cape: [[X, 10]] });
  const Cry = clip('Cry', 0.95, [[0, retour], [0.18, crie(0)], [0.32, crie(1)], [0.46, crie(-1)], [0.6, crie(1)], [0.74, crie(0)], [1, retour]]);

  const Roll = clip('Roll', 0.5, suite(15, t => {
    const th = 360 * lisse(Math.min(1, Math.max(0, (t - 0.08) / 0.84))), k = Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.15))) ** 0.7, a = rad(th), h = 0.56;
    return {
      root: [[X, th]], '+root': [0, h - Math.cos(a) * h, -Math.sin(a) * h], '+hips': [0, -0.32 * k, 0],
      thighL: [[X, -105 * k]], thighR: [[X, -95 * k]], shinL: [[X, 125 * k]], shinR: [[X, 120 * k]],
      spine: [[X, 30 * k]], chest: [[X, 28 * k]], head: [[X, 26 * k]],
      upperarmL: [[X, -45 * k], [Z, 10]], forearmL: [[X, -70 * k - 20]], upperarmR: [[X, -40 * k]], forearmR: [[X, -52 - 30 * k]], handR: [[X, 22]], cape: [[X, 20 * k]],
    };
  }));
  const touche = k => { const r = repos(0); return { ...r, '+hips': [0, -0.03 - 0.04 * k, -0.03 * k], spine: [[X, 6 - 16 * k]], chest: [[X, 4 - 14 * k], [Y, 5 + 8 * k]], head: [[X, -7 - 14 * k]], upperarmL: [[X, -6], [Z, 14 + 26 * k]] }; };
  const Hit = clip('Hit', 0.3, [[0, touche(0)], [0.22, touche(1)], [0.55, touche(0.6)], [1, touche(0)]]);

  // Mort : recul, à genoux, puis face contre terre
  const mort = (recul, genou, chute, leve2 = 0) => {
    const d = 88 * chute, a = rad(d), py = 0.1 * genou, pz = 0.05, g = genou * (1 - chute);
    return {
      root: [[X, d]], '+root': [0, py - (Math.cos(a) * py - Math.sin(a) * pz) + leve2, pz - (Math.sin(a) * py + Math.cos(a) * pz)],
      '+hips': [0, -0.4 * g - 0.03, -0.04 * genou - 0.05 * chute],
      thighL: [[X, -70 * g + 8 * chute], [Z, 8 * chute + 4]], thighR: [[X, -40 * g - 4 * chute], [Z, -10 * chute - 4]], shinL: [[X, 120 * g + 12 * chute]], shinR: [[X, 85 * g + 4 * chute]],
      footL: [[X, -30 * g + 35 * chute]], footR: [[X, -20 * g + 30 * chute]],
      spine: [[X, -12 * recul + 22 * g]], chest: [[X, -14 * recul + 12 * g], [Y, 12 * chute]], head: [[X, -20 * recul + 20 * g - 18 * chute], [Y, 55 * chute]],
      upperarmL: [[X, -20 * g - 20 * chute], [Z, 20 + 25 * recul + 45 * chute]], forearmL: [[X, -20 - 20 * chute]],
      upperarmR: [[X, -14 * g - 60 * chute], [Z, -14 - 30 * recul - 35 * chute]], forearmR: [[X, -52 + 30 * chute]], handR: [[X, 22 + 55 * chute]], hache: [[Z, 18 + 72 * chute]], cape: [[X, 8 - 8 * chute]],
    };
  };
  const Death = clip('Death', 1.4, [[0, mort(0, 0, 0)], [0.12, mort(1, 0, 0)], [0.36, mort(0.4, 1, 0)], [0.5, mort(0.2, 1, 0.25)], [0.64, mort(0, 1, 1, 0.06)], [0.74, mort(0, 1, 0.94, 0.08)], [0.86, mort(0, 1, 1, 0.06)], [1, mort(0, 1, 1, 0.06)]]);
  return [Idle, Walk, Attack1, Attack2, Spin, Charge, Smash, Cry, Roll, Hit, Death];
}

/** Crée un barbare : { modele (à placer dans la scène), matiere, clips } */
export function creerBarbare() {
  geometrie = geometrie || construire();
  clips = clips || animer();
  const os = NOMS.map(n => { const b = new T3.Bone(); b.name = n; b.position.set(...decalage(n)); return b; });
  NOMS.forEach((n, i) => { const p = OS[n][0]; if (p) os[NUM[p]].add(os[i]); });
  const matiere = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, metalness: 0, side: T3.DoubleSide, skinning: true });
  matiere.color.setScalar(1.55);
  const modele = new T3.SkinnedMesh(geometrie, matiere);
  modele.castShadow = modele.receiveShadow = true; modele.frustumCulled = false;
  modele.add(os[0]);
  modele.bind(new T3.Skeleton(os, NOMS.map(n => new T3.Matrix4().setPosition(...OS[n][1].map(v => -v)))), new T3.Matrix4());
  return { modele, matiere, clips };
}
