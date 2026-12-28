// Le paladin : armure de plates, tabard blanc et or, marteau et grand bouclier. Modèle et animations construits en
// code (voir ossature.js), avec les mêmes noms d'os que le barbare pour séparer le bas (marche) et le haut (gestes).

import * as T3 from 'three';
import { Forme, graine } from './formes.js';
import { ossature, rad, boucle, X, Y, Z } from './ossature.js';

// nom : [parent, position de l'articulation au repos]
const OS = {
  root: [null, [0, 0, 0]],
  hips: ['root', [0, 0.92, 0]],
  hipsTabard: ['hips', [0, 0.98, 0]],
  spine: ['hips', [0, 1.08, 0]],
  chest: ['spine', [0, 1.28, 0]],
  head: ['chest', [0, 1.54, 0.01]],
  cape: ['chest', [0, 1.47, -0.18]],
};
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(OS, {
  ['upperarm' + s]: ['chest', [0.31 * x, 1.43, 0]],
  ['forearm' + s]: ['upperarm' + s, [0.38 * x, 1.15, -0.01]],
  ['hand' + s]: ['forearm' + s, [0.41 * x, 0.9, 0.02]],
  ['thigh' + s]: ['hips', [0.13 * x, 0.92, 0]],
  ['shin' + s]: ['thigh' + s, [0.14 * x, 0.51, 0.01]],
  ['foot' + s]: ['shin' + s, [0.14 * x, 0.12, -0.02]],
});
// Le manche du marteau part de la main vers +Z ; le bouclier regarde +Z, devant l'avant-bras gauche
OS.marteau = ['handR', [-0.42, 0.82, 0.03]];
OS.bouclier = ['handL', [0.42, 0.92, 0.1]];
const { NUM, clip, assembler } = ossature(OS);

const C = { acier: 0xb4bcc8, acier2: 0x8a93a2, fer: 0x5c6472, or: 0xd8a63c, blanc: 0xe8e2d2, blanc2: 0xcfc8b6, cape: 0x9a2f34, cape2: 0x7c2429, cuir: 0x5a3a24, cuir2: 0x38261a, bois: 0x6e4a2a, noir: 0x14161c };

// ---------- maillage ----------
let geometrie = null;
function construire() {
  const f = new Forme(graine(47), 0.07), os = n => ({ os: NUM[n] });
  const boite = ([x, y, z], [a, b, c], teinte, n) => f.geo(new T3.BoxGeometry(a, b, c), new T3.Matrix4().setPosition(x, y, z), teinte, os(n));
  const tronc = (y0, y1, r0, r1, plat, teinte, n, cotes = 10) => f.geo(new T3.CylinderGeometry(r1, r0, y1 - y0, cotes).scale(1, 1, plat).translate(0, (y0 + y1) / 2, 0), null, teinte, os(n));

  // Jambes : grèves, genouillères dorées, cuissards
  for (const [s, x] of [['L', 0.14], ['R', -0.14]]) {
    boite([x, 0.06, 0.05], [0.16, 0.12, 0.33], C.acier2, 'foot' + s);
    f.tige([x, 0.1, 0], [x, 0.5, 0], 0.095, 0.115, C.acier, { ...os('shin' + s), cotes: 7 });
    f.boule([x, 0.52, 0.06], 0.085, [1, 1, 0.8], C.or, { ...os('shin' + s), detail: 1 });
    f.tige([x, 0.5, 0], [x * 0.95, 0.93, 0], 0.105, 0.135, C.acier2, { ...os('thigh' + s), cotes: 7 });
  }
  // Bassin, ceinture, tabard devant et derrière
  tronc(0.84, 1.04, 0.235, 0.225, 0.8, C.fer, 'hips');
  tronc(0.97, 1.06, 0.255, 0.255, 0.82, C.cuir, 'hips'); boite([0, 1.015, 0.215], [0.12, 0.1, 0.035], C.or, 'hips');
  for (const s of [1, -1]) {
    f.nappe([[1.0, 0.15, 0.225], [0.75, 0.17, 0.27], [0.45, 0.19, 0.31]].map(([y, l, z]) => [-1, 0, 1].map(k => [k * l, y, s * (z + 0.02 * (1 - k * k))])), C.blanc, os('hipsTabard'));
    f.nappe([[0.47, 0.19, 0.312], [0.41, 0.195, 0.318]].map(([y, l, z]) => [-1, 0, 1].map(k => [k * l, y, s * (z + 0.02 * (1 - k * k))])), C.or, os('hipsTabard'));
  }
  for (const s of [-1, 1]) boite([0.235 * s, 0.86, 0], [0.05, 0.24, 0.2], C.acier, 'hips');
  // Plastron couvert du tabard, croix d'or, gorgerin
  tronc(1.02, 1.3, 0.215, 0.265, 0.78, C.acier, 'spine');
  tronc(1.27, 1.52, 0.275, 0.215, 0.8, C.acier, 'chest');
  f.nappe([[1.5, 0.12, 0.185], [1.36, 0.16, 0.24], [1.2, 0.155, 0.225], [1.02, 0.15, 0.215]].map(([y, l, z]) => [-1, 0, 1].map(k => [k * l, y, z + 0.015 * (1 - k * k)])), (x, y) => (y > 1.3 ? C.blanc : C.blanc2), os('chest'));
  boite([0, 1.31, 0.255], [0.045, 0.24, 0.02], C.or, 'chest'); boite([0, 1.35, 0.256], [0.17, 0.045, 0.02], C.or, 'chest');
  tronc(1.48, 1.58, 0.17, 0.125, 0.95, C.acier2, 'chest');
  f.nappe([[1.48, 0.22, 0.17], [1.15, 0.3, 0.27], [0.8, 0.34, 0.33], [0.42, 0.37, 0.4]].map(([y, l, z]) => [-1, -0.5, 0, 0.5, 1].map(k => [k * l, y, -z - 0.05 * (1 - k * k)])), (x, y) => (y > 0.95 ? C.cape : C.cape2), os('cape'));
  // Heaume fermé : fente en croix, bandes d'or, petites ailes
  tronc(1.54, 1.86, 0.15, 0.168, 1.05, C.acier, 'head');
  f.geo(new T3.SphereGeometry(0.17, 10, 4, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.75, 1.05).translate(0, 1.86, 0), null, C.acier, os('head'));
  boite([0, 1.77, 0.168], [0.22, 0.032, 0.03], C.noir, 'head'); boite([0, 1.68, 0.166], [0.03, 0.17, 0.03], C.noir, 'head');
  boite([0, 1.835, 0.17], [0.045, 0.1, 0.03], C.or, 'head'); boite([0, 1.985, 0], [0.04, 0.05, 0.3], C.or, 'head');
  tronc(1.815, 1.85, 0.178, 0.178, 1.05, C.or, 'head');
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) f.tige([0.165 * s, 1.8 + i * 0.03, -0.01], [(0.24 + i * 0.015) * s, 1.9 + i * 0.085, -0.1 - i * 0.035], 0.036, 0.006, i % 2 ? C.blanc2 : C.blanc, { ...os('head'), cotes: 4 });

  // Bras : spalières larges bordées d'or, gantelets
  for (const [s, x] of [['L', 1], ['R', -1]]) {
    f.boule([0.33 * x, 1.48, 0], 0.17, [1.05, 0.75, 1.05], C.acier, os('upperarm' + s));
    f.tige([0.35 * x, 1.43, 0], [0.37 * x, 1.37, 0], 0.17, 0.165, C.or, { ...os('upperarm' + s), cotes: 8 });
    f.tige([0.33 * x, 1.42, 0], [0.38 * x, 1.14, -0.01], 0.092, 0.08, C.acier2, { ...os('upperarm' + s), cotes: 7 });
    f.boule([0.38 * x, 1.15, -0.015], 0.085, [1, 1, 1], C.or, { ...os('forearm' + s), detail: 0 });
    f.tige([0.38 * x, 1.14, -0.01], [0.41 * x, 0.9, 0.02], 0.082, 0.1, C.acier, { ...os('forearm' + s), cotes: 7 });
    boite([0.415 * x, 0.83, 0.03], [0.1, 0.13, 0.12], C.fer, 'hand' + s);
  }

  // Marteau : tête massive en travers du manche, faces dorées
  const [hx, hy, hz] = OS.marteau[1], M = os('marteau');
  f.tige([hx, hy, hz - 0.2], [hx, hy, hz + 0.72], 0.028, 0.03, C.bois, { ...M, cotes: 6 });
  f.tige([hx, hy, hz - 0.09], [hx, hy, hz + 0.12], 0.037, 0.037, C.cuir2, { ...M, cotes: 6 }); f.boule([hx, hy, hz - 0.22], 0.05, [1, 1, 1], C.or, { ...M, detail: 0 });
  boite([hx, hy, hz + 0.7], [0.36, 0.2, 0.2], C.acier2, 'marteau');
  for (const s of [-1, 1]) { boite([hx + 0.2 * s, hy, hz + 0.7], [0.07, 0.245, 0.245], C.acier, 'marteau'); boite([hx + 0.115 * s, hy, hz + 0.7], [0.035, 0.22, 0.22], C.or, 'marteau'); }
  f.tige([hx, hy, hz + 0.8], [hx, hy, hz + 0.9], 0.045, 0.004, C.or, { ...M, cotes: 5 });

  // Grand bouclier en pointe : liseré d'or, champ blanc, croix d'or, dos de bois
  const [bx, by, bz] = OS.bouclier[1], B = os('bouclier');
  const ecu = (k, z, teinte) => f.nappe([[0.4, 0.25], [0.37, 0.31], [0.12, 0.33], [-0.16, 0.28], [-0.38, 0.17], [-0.56, 0.01]].map(([y, l]) => [-1, -0.5, 0, 0.5, 1].map(q => [bx + q * l * k, by + y * k, bz + z + 0.09 * (1 - q * q)])), teinte, B);
  ecu(1, 0, C.or); ecu(0.97, -0.03, C.bois); ecu(0.88, 0.018, C.blanc);
  boite([bx, by - 0.02, bz + 0.115], [0.07, 0.74, 0.025], C.or, 'bouclier'); boite([bx, by + 0.12, bz + 0.108], [0.4, 0.07, 0.03], C.or, 'bouclier');
  f.boule([bx, by + 0.12, bz + 0.12], 0.07, [1, 1, 0.7], C.acier, { ...B, detail: 1 });
  return f.finir(true);
}

// ---------- animations ----------
let clips = null;
function animer() {
  // Bras gauche : le bouclier garde l'inclinaison incl, quels que soient les angles de l'épaule (u, z) et du coude (f)
  const ecu = (u, z, f, incl = []) => ({ upperarmL: [[X, u], [Z, z]], forearmL: [[X, f]], bouclier: [...incl, [Z, -z], [X, -(u + f)]] });
  const garde = (b = 0) => ecu(-18 - b, 12, -62, [[X, -10], [Y, 14]]);
  const arme = (b = 0) => ({ upperarmR: [[X, -8 - b], [Z, -13]], forearmR: [[X, -46]], handR: [[X, 14]], marteau: [[Z, 12]] });
  const jambes = { thighL: [[X, -12], [Z, 6]], thighR: [[X, 5], [Z, -6]], shinL: [[X, 14]], shinR: [[X, 9]], footL: [[X, -3], [Y, 8]], footR: [[X, -11], [Y, -16]] };
  const repos = (b = 0) => ({ '+hips': [0, -0.03 - 0.008 * b, 0], ...jambes, hipsTabard: [[X, b]], spine: [[X, 4]], chest: [[X, 3 + 1.5 * b], [Y, -8]], head: [[X, -5 - b], [Y, 8]], ...garde(b), ...arme(b), cape: [[X, 4 + 2 * b]] });
  const Idle = clip('Idle', 2.4, boucle(s => repos(s)));
  const Walk = clip('Walk', 0.9, boucle((s, c, ph) => {
    const kL = 9 + 40 * Math.max(0, c) ** 2, kR = 9 + 40 * Math.max(0, -c) ** 2;
    return {
      '+hips': [0, -0.045 + 0.032 * Math.cos(2 * ph), 0], hips: [[Y, 6 * s], [Z, 2 * c]],
      thighL: [[X, -29 * s], [Z, 3]], thighR: [[X, 29 * s], [Z, -3]], shinL: [[X, kL]], shinR: [[X, kR]], footL: [[X, -0.35 * kL + 9 * s]], footR: [[X, -0.35 * kR - 9 * s]],
      hipsTabard: [[X, 5 * Math.sin(2 * ph)]], spine: [[X, 8]], chest: [[Y, -8 - 6 * s], [X, 3]], head: [[Y, 8 + 3 * s], [X, -9]],
      ...ecu(-20 + 4 * s, 13, -60, [[X, -8], [Y, 12]]), ...arme(), upperarmR: [[X, -10 - 12 * s], [Z, -13]], cape: [[X, 18 + 5 * Math.sin(2 * ph + 0.8)]],
    };
  }));

  // Coup de marteau : tw torsion du buste, br angle du bras à l'horizontale. Plus ample et plus lourd que la hache (impact à 0,14 s)
  const coup = (tw, br, o = {}) => ({ ...repos(), spine: [[X, 8 + (o.x || 0)], [Y, tw * 0.45]], chest: [[X, 5 + (o.x || 0)], [Y, tw * 0.55]], head: [[X, -8], [Y, -tw * 0.75]],
    upperarmR: [[X, -80 + (o.haut || 0)], [Y, br]], forearmR: [[X, -8 - (o.plie || 0)]], handR: [[X, 84 + (o.plie || 0)]], marteau: [], ...ecu(-14, 30, -50, [[X, -8], [Y, 30 - tw * 0.2]]), cape: [[X, 14], [Y, -tw * 0.3]] });
  const retour = repos();
  const Attack1 = clip('Attack1', 0.62, [[0, coup(-44, -58, { haut: -26, plie: 40 })], [0.13, coup(-38, -50, { haut: -12, plie: 14 })], [0.24, coup(8, -4, { x: 7 })], [0.36, coup(42, 36, { x: 7 })], [0.52, coup(48, 46)], [1, retour]]);
  const Attack2 = clip('Attack2', 0.62, [[0, coup(44, 46, { haut: -24, plie: 34 })], [0.13, coup(38, 38, { haut: -10, plie: 12 })], [0.24, coup(-4, 0, { x: 7 })], [0.36, coup(-38, -44, { x: 7 })], [0.52, coup(-42, -56)], [1, retour]]);
  // Charge : ramassé derrière le bouclier (le clip s'appelle Roll comme l'esquive des autres personnages)
  const fonce = (s, c) => ({ '+hips': [0, -0.13, 0.04], thighL: [[X, -48 * s - 14]], thighR: [[X, 48 * s - 14]], shinL: [[X, 34 + 34 * Math.max(0, c)]], shinR: [[X, 34 + 34 * Math.max(0, -c)]], footL: [[X, -14]], footR: [[X, -14]], hipsTabard: [[X, 26]],
    spine: [[X, 20]], chest: [[X, 12], [Y, -20]], head: [[X, -20], [Y, 18]], ...ecu(-62, -4, -34, [[X, -26], [Y, 20]]), upperarmR: [[X, 34], [Z, -26]], forearmR: [[X, -24]], handR: [[X, 30]], cape: [[X, 40]] });
  const Roll = clip('Roll', 0.5, [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => [t, fonce(Math.sin(t * 9.42), Math.cos(t * 9.42))]));
  // Sol consacré : marteau levé puis abattu devant lui
  const leve = { ...repos(), spine: [[X, -10]], chest: [[X, -12]], head: [[X, 8]], upperarmR: [[X, -165], [Z, 6]], forearmR: [[X, -30]], handR: [[X, 58]], ...ecu(-24, 40, -50, [[X, -10], [Y, 40]]), cape: [[X, 16]] };
  const abat = { ...repos(), '+hips': [0, -0.2, 0], thighL: [[X, -58]], shinL: [[X, 62]], thighR: [[X, -2]], shinR: [[X, 52]], spine: [[X, 30]], chest: [[X, 24]], head: [[X, -26]], upperarmR: [[X, -60], [Y, 14]], forearmR: [[X, -6]], handR: [[X, 48]], ...ecu(-10, 46, -44, [[X, -10], [Y, 46]]), cape: [[X, 8]] };
  const Smash = clip('Smash', 0.75, [[0, leve], [0.1, leve], [0.24, abat], [0.6, abat], [1, retour]]);
  // Bouclier sacré : marteau brandi vers le ciel
  const brandit = s => ({ ...repos(), spine: [[X, -4]], chest: [[X, -8], [Y, 6]], head: [[X, -14 + 2 * s]], upperarmR: [[X, -168], [Z, -4]], forearmR: [[X, -4]], handR: [[X, 84]], ...garde(), cape: [[X, 12]] });
  const Bless = clip('Bless', 0.7, [[0, retour], [0.18, brandit(0)], [0.45, brandit(1)], [0.65, brandit(0)], [1, retour]]);
  // Marteau de lumière : lancer par-dessus l'épaule
  const Throw = clip('Throw', 0.5, [[0, leve], [0.08, leve], [0.28, { ...coup(18, 8, { x: 10 }), upperarmR: [[X, -72], [Y, 8]] }], [0.55, coup(26, 14, { x: 8 })], [1, retour]]);
  // Défi : il frappe son bouclier du marteau, deux fois
  const frappe = k => ({ ...repos(), spine: [[X, -2]], chest: [[X, -4], [Y, -4 + 16 * k]], head: [[X, -14]], ...ecu(-44, 2, -40, [[X, -8], [Y, -8]]), upperarmR: [[X, -50], [Z, -30 + 40 * k]], forearmR: [[X, -60]], handR: [[X, 40]], marteau: [[Y, 34 * k]], cape: [[X, 10]] });
  const Cry = clip('Cry', 0.95, [[0, retour], [0.14, frappe(0)], [0.26, frappe(1)], [0.42, frappe(0)], [0.54, frappe(1)], [0.72, frappe(0.7)], [1, retour]]);

  const touche = k => { const r = repos(); return { ...r, '+hips': [0, -0.03 - 0.04 * k, -0.03 * k], spine: [[X, 4 - 14 * k]], chest: [[X, 3 - 12 * k], [Y, -8 + 10 * k]], head: [[X, -5 - 12 * k], [Y, 8]] }; };
  const Hit = clip('Hit', 0.3, [[0, touche(0)], [0.22, touche(1)], [0.55, touche(0.6)], [1, touche(0)]]);

  // Mort : il tombe à genoux, puis en avant ; le bouclier glisse à côté de lui
  const mort = (recul, genou, chute) => {
    const g = genou * (1 - chute), d = 86 * chute, a = rad(d);
    return {
      root: [[X, d]], '+root': [0, 0.22 * Math.sin(a), -0.12 * genou], '+hips': [0, -0.38 * g - 0.03, -0.03 * genou],
      thighL: [[X, -66 * g], [Z, 5]], thighR: [[X, -40 * g], [Z, -7]], shinL: [[X, 116 * g + 8 * chute]], shinR: [[X, 84 * g + 4 * chute]], footL: [[X, -26 * g + 32 * chute]], footR: [[X, -18 * g + 28 * chute]],
      hipsTabard: [[X, -20 * g]], spine: [[X, -10 * recul + 18 * g]], chest: [[X, -12 * recul + 12 * g], [Y, 10 * chute]], head: [[X, -16 * recul + 20 * g - 16 * chute], [Y, 45 * chute]],
      ...ecu(-18 - 40 * chute, 12 + 20 * recul + 50 * chute, -62 + 40 * chute, [[X, -10], [Y, 14 + 20 * chute]]),
      upperarmR: [[X, -8 - 60 * chute], [Z, -13 - 24 * recul - 35 * chute]], forearmR: [[X, -46 + 26 * chute]], handR: [[X, 14 + 60 * chute]], marteau: [[Z, 12 + 70 * chute]], cape: [[X, 6 - 6 * chute]],
    };
  };
  const Death = clip('Death', 1.4, [[0, mort(0, 0, 0)], [0.12, mort(1, 0, 0)], [0.36, mort(0.4, 1, 0)], [0.52, mort(0.2, 1, 0.25)], [0.66, mort(0, 1, 1)], [0.74, mort(0, 1, 0.95)], [0.84, mort(0, 1, 1)], [1, mort(0, 1, 1)]]);
  return [Idle, Walk, Attack1, Attack2, Roll, Smash, Bless, Throw, Cry, Hit, Death];
}

/** Crée un paladin : { modele (à placer dans la scène), matiere, clips, echelle } */
export function creerPaladin() {
  geometrie = geometrie || construire();
  clips = clips || animer();
  return { ...assembler(geometrie), clips, echelle: 1.2 };
}
