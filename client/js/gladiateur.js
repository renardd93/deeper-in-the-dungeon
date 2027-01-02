// Gladiateurs du niveau 3, construits et animés en code : le rétiaire (filet et trident), l'hoplomaque (lance et petit
// bouclier rond) et le mirmillon (épée et grand bouclier). Un seul squelette rigide, une tenue et des postures par type.
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

export const GLADIATEURS = ['retiaire', 'hoplomaque', 'mirmillon'];
const C = { peau: 0xb87a52, peau2: 0xa0663f, cheveux: 0x2a1a12, cuir: 0x5a3620, cuir2: 0x7a4c2a, bronze: 0xb08238, bronze2: 0x8c6428, fer: 0x8a8e94, acier: 0xc4c8cc, bois: 0x6e4a2a, corde: 0xcbbb92, lin: 0xcdbf9c, noir: 0x140c08, or: 0xe0ae48 };
const TENUES = {
  retiaire: { drap: 0x2f6a86, drap2: 0x24526a, peau: 0xb87a52 },
  hoplomaque: { drap: 0x5c7a2e, drap2: 0x465f22, peau: 0x9a6440 },
  mirmillon: { drap: 0xa82a1c, drap2: 0x7e1e16, peau: 0xc08a60 },
};
const OS = { bassin: 0, torse: 1, tete: 2, brasG: 3, avantG: 4, brasD: 5, avantD: 6, cuisseG: 7, jambeG: 8, cuisseD: 9, jambeD: 10, arme: 11, objet: 12 };
const geometries = {};

function construire(k) {
  const f = new Forme(graine(71 + GLADIATEURS.indexOf(k)), 0.1), T = TENUES[k], P = T.peau;
  // Pagne, ceinture large
  f.boule([0, 0, 0], 0.27, [0.9, 0.75, 1.08], T.drap, { os: OS.bassin });
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; f.tige([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.24], [Math.cos(a) * 0.28, -0.36 - (Math.cos(a) > 0.5 ? 0.12 : 0), Math.sin(a) * 0.31], 0.1, 0.06, i % 2 ? T.drap : T.drap2, { os: OS.bassin, cotes: 4 }); }
  f.tige([0, 0.06, 0], [0, 0.24, 0], 0.27, 0.27, C.bronze, { os: OS.bassin, cotes: 10 });
  // Torse nu et musclé
  f.boule([0.02, 0.24, 0], 0.27, [0.88, 0.9, 1.05], P, { os: OS.torse }); f.boule([0.02, 0.53, 0], 0.33, [0.78, 0.78, 1.2], P, { os: OS.torse });
  for (const s of [-1, 1]) { f.boule([0.17, 0.57, 0.14 * s], 0.15, [0.7, 0.75, 1], P, { os: OS.torse, detail: 1 }); for (let i = 0; i < 2; i++) f.boule([0.21, 0.32 - i * 0.12, 0.07 * s], 0.075, [0.6, 0.75, 0.95], C.peau2, { os: OS.torse, detail: 0 }); }
  f.chaine([[-0.16, 0.76, -0.26, 0.05], [0.24, 0.56, 0.02, 0.045], [0.18, 0.2, 0.25, 0.045]], C.cuir, { os: OS.torse, cotes: 4 });
  f.tige([0, 0.7, 0], [0.02, 0.86, 0], 0.12, 0.1, P, { os: OS.torse });
  // Tête
  f.boule([0.03, 0.17, 0], 0.185, [1.02, 1.12, 0.92], P, { os: OS.tete }); f.boule([0.2, 0.15, 0], 0.045, [1, 1, 0.8], C.peau2, { os: OS.tete, detail: 0 });
  if (k === 'retiaire') {
    // Tête nue, cheveux courts, bandeau
    f.boule([-0.02, 0.24, 0], 0.2, [1, 0.9, 1], C.cheveux, { os: OS.tete, bosse: 0.1 }); f.tige([0.02, 0.22, 0], [0.02, 0.28, 0], 0.205, 0.2, T.drap, { os: OS.tete, cotes: 10 });
    for (const s of [-1, 1]) { f.boule([0.185, 0.2, 0.07 * s], 0.03, [1, 1, 1], C.noir, { os: OS.tete, detail: 0 }); f.tige([-0.17, 0.25, 0.04 * s], [-0.3, 0.05, 0.08 * s], 0.035, 0.015, T.drap, { os: OS.tete, cotes: 4 }); }
    f.boule([0.12, 0.05, 0], 0.11, [1, 0.7, 1], C.cheveux, { os: OS.tete, detail: 0 });
  } else {
    // Casque à visière grillagée et large bord ; cimier de plumes ou en nageoire
    f.boule([0.01, 0.22, 0], 0.245, [1.02, 1.05, 0.98], C.bronze, { os: OS.tete }); f.tige([0.02, 0.2, 0], [0.02, 0.24, 0], 0.37, 0.33, C.bronze2, { os: OS.tete, cotes: 12 });
    f.tige([0.1, -0.06, 0], [0.09, 0.18, 0], 0.17, 0.22, C.bronze2, { os: OS.tete, cotes: 8 });
    for (const s of [-1, 1]) f.boule([0.275, 0.08, 0.085 * s], 0.06, [0.6, 1, 1], C.noir, { os: OS.tete, detail: 0 });
    if (k === 'hoplomaque') for (let i = 0; i < 7; i++) { const a = -0.5 + i * 0.36; f.chaine([[Math.sin(-a) * 0.24, 0.24 + Math.cos(a) * 0.24, 0, 0.05], [Math.sin(-a) * 0.42 - 0.04, 0.26 + Math.cos(a) * 0.46, 0, 0.075], [Math.sin(-a) * 0.5 - 0.12, 0.26 + Math.cos(a) * 0.54, 0, 0.015]], i % 2 ? C.lin : T.drap, { os: OS.tete, cotes: 4 }); }
    else f.geo(new T3.CylinderGeometry(0.36, 0.36, 0.07, 14, 1, false, 0, Math.PI), new T3.Matrix4().makeRotationX(Math.PI / 2).premultiply(new T3.Matrix4().makeRotationZ(Math.PI / 2 - 0.35)).setPosition(-0.03, 0.3, 0), (x) => (x > 0.16 ? C.or : T.drap), { os: OS.tete });
  }
  // Bras : manica (bras rembourré) du côté de l'arme, à gauche pour le rétiaire avec son épaulière
  const cote = k === 'retiaire' ? -1 : 1;
  for (const [b, a, s] of [[OS.brasG, OS.avantG, -1], [OS.brasD, OS.avantD, 1]]) {
    const m = s === cote;
    f.boule([0, 0, 0], 0.145, [1, 1, 1], m ? C.lin : P, { os: b });
    f.chaine([[0, 0, 0, 0.1], [0, -0.2, 0, 0.115], [0, -0.42, 0, 0.08]], m ? C.lin : P, { os: b }); f.chaine([[0, 0, 0, 0.085], [0, -0.16, 0, 0.095], [0, -0.4, 0, 0.06]], m ? C.lin : P, { os: a });
    if (m) for (let i = 0; i < 3; i++) { f.tige([0, -0.1 - i * 0.12, 0], [0, -0.14 - i * 0.12, 0], 0.122, 0.122, C.cuir2, { os: b, cotes: 7 }); f.tige([0, -0.08 - i * 0.12, 0], [0, -0.12 - i * 0.12, 0], 0.103, 0.1, C.cuir2, { os: a, cotes: 7 }); }
    else f.tige([0, -0.24, 0], [0, -0.38, 0], 0.092, 0.08, C.cuir, { os: a, cotes: 7 });
    f.boule([0.01, -0.46, 0], 0.085, [1, 1.05, 0.9], P, { os: a, detail: 0 });
  }
  if (k === 'retiaire') f.nappe([[[-0.2, 0.02, -0.16], [0, 0.06, -0.2], [0.2, 0.02, -0.16]], [[-0.22, 0.36, -0.02], [0, 0.44, -0.06], [0.22, 0.36, -0.02]]], C.bronze, { os: OS.brasG }).boule([0, 0.02, -0.06], 0.19, [1.1, 0.9, 0.8], C.bronze, { os: OS.brasG });
  // Jambes : bandes de lin, jambières de bronze (deux hautes pour l'hoplomaque, une courte à gauche pour le mirmillon), sandales
  for (const [c, j, s] of [[OS.cuisseG, OS.jambeG, -1], [OS.cuisseD, OS.jambeD, 1]]) {
    f.chaine([[0, 0, 0, 0.145], [0, -0.2, 0, 0.14], [0, -0.42, 0, 0.095]], k === 'hoplomaque' ? C.lin : P, { os: c }); f.chaine([[0, 0, 0, 0.095], [-0.02, -0.16, 0, 0.105], [0, -0.38, 0, 0.06]], k === 'retiaire' ? P : C.lin, { os: j });
    if (k === 'hoplomaque' || k === 'mirmillon' && s < 0) { f.chaine([[0.03, 0.12, 0, 0.1], [0.025, -0.1, 0, 0.12], [0.02, -0.36, 0, 0.08]], C.bronze, { os: j, cotes: 7 }); f.boule([0.1, 0.02, 0], 0.07, [0.7, 1, 1], C.or, { os: j, detail: 0 }); }
    f.boule([0.07, -0.41, 0], 0.09, [1.55, 0.55, 0.9], C.cuir, { os: j, detail: 0 }); f.boule([0.16, -0.4, 0], 0.06, [1.2, 0.6, 1.1], P, { os: j, detail: 0 });
  }
  // Arme : dans la main droite, vers -Y (son os la redresse)
  const A = { os: OS.arme, cotes: 6 };
  if (k === 'retiaire') {
    f.tige([0, 1.0, 0], [0, -0.95, 0], 0.035, 0.035, C.bois, A); f.tige([0, -0.93, -0.2], [0, -0.93, 0.2], 0.035, 0.035, C.acier, A);
    for (const z of [-0.2, 0, 0.2]) { f.tige([0, -0.93, z], [0, -1.28, z], 0.032, 0.026, C.acier, A); f.tige([0, -1.24, z], [0, -1.44, z], 0.062, 0.004, C.acier, { os: OS.arme, cotes: 4 }); }
  } else if (k === 'hoplomaque') {
    f.tige([0, 1.05, 0], [0, -1.95, 0], 0.036, 0.032, C.bois, A); f.tige([0, 1.05, 0], [0, 1.2, 0], 0.045, 0.008, C.bronze, A); f.tige([0, 0.12, 0], [0, -0.16, 0], 0.046, 0.046, T.drap, A);
    f.tige([0, -1.9, 0], [0, -2.02, 0], 0.05, 0.09, C.bronze, A); f.tige([0, -2.0, 0], [0, -2.42, 0], 0.095, 0.004, C.acier, { os: OS.arme, cotes: 4 });
  } else {
    f.tige([0, 0.12, 0], [0, -0.1, 0], 0.036, 0.036, C.bois, A); f.boule([0, 0.15, 0], 0.06, [1, 1, 1], C.or, { os: OS.arme, detail: 0 }); f.geo(new T3.BoxGeometry(0.09, 0.06, 0.24), new T3.Matrix4().setPosition(0, -0.11, 0), C.or, { os: OS.arme });
    f.geo(new T3.BoxGeometry(0.035, 0.62, 0.12), new T3.Matrix4().setPosition(0, -0.44, 0), C.acier, { os: OS.arme }); f.tige([0, -0.74, 0], [0, -0.93, 0], 0.075, 0.004, C.acier, { os: OS.arme, cotes: 4 });
  }
  // Main gauche : filet roulé, ou bouclier (dressé face à +X)
  const B = { os: OS.objet };
  if (k === 'retiaire') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 0.1 + (i % 3) * 0.05; f.chaine([[0, 0.02, 0, 0.03], [Math.cos(a) * r, -0.3, Math.sin(a) * r, 0.028], [Math.cos(a + 0.5) * r * 2.1, -0.66 - (i % 2) * 0.14, Math.sin(a + 0.5) * r * 2.1, 0.02]], C.corde, { os: OS.objet, cotes: 3 }); f.boule([Math.cos(a + 0.5) * r * 2.1, -0.7 - (i % 2) * 0.14, Math.sin(a + 0.5) * r * 2.1], 0.04, [1, 1, 1], C.fer, { os: OS.objet, detail: 0 }); }
    for (const [y, r] of [[-0.26, 0.17], [-0.48, 0.25]]) f.chaine(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 6.283; return [Math.cos(a) * r, y + 0.03 * Math.sin(a * 3), Math.sin(a) * r, 0.022]; }), C.corde, { os: OS.objet, cotes: 3 });
  } else if (k === 'hoplomaque') {
    const m = new T3.Matrix4().makeRotationZ(-Math.PI / 2);
    f.geo(new T3.CylinderGeometry(0.34, 0.42, 0.1, 14), m.clone().setPosition(0.12, 0, 0), C.bronze, B); f.geo(new T3.CylinderGeometry(0.2, 0.24, 0.05, 12), m.clone().setPosition(0.19, 0, 0), T.drap, B); f.boule([0.2, 0, 0], 0.12, [0.8, 1, 1], C.or, B);
  } else {
    // Grand bouclier cintré, bandes et umbo dorés
    const n = 8, l = [-0.62, -0.56, -0.2, 0.2, 0.56, 0.62].map(y => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * 1.5; return [0.1 + Math.cos(a) * 0.5 - 0.42, y, Math.sin(a) * 0.62]; })), dos = l.map(r => r.map(([x, y, z]) => [x - 0.05, y, z]));
    f.nappe(l, (x, y, z) => (Math.abs(y) > 0.55 || Math.abs(z) > 0.37 ? C.or : Math.abs(y) < 0.2 && Math.abs(z) < 0.16 ? T.drap2 : T.drap), B); f.nappe(dos.slice().reverse(), C.bois, B);
    f.boule([0.2, 0, 0], 0.13, [0.7, 1, 1], C.or, B); for (const s of [-1, 1]) for (const q of [-1, 1]) f.tige([0.19, 0.08 * s, 0.05 * q], [0.16, 0.42 * s, 0.24 * q], 0.03, 0.012, C.or, { os: OS.objet, cotes: 4 });
  }
  return f.finir(true);
}

// Posture : penche (buste en avant), torsion (épaule droite en avant), plie (genoux), fente (pas vers l'avant), tete ;
// b, c, e + d ou g : épaule, coude, écart du bras droit ou gauche ; arme : inclinaison de l'arme dans le monde
// (0 vers le bas, π/2 pointée devant lui, π dressée) ; ecu : pivot du bouclier vers l'extérieur
const REPOS = { penche: 0.12, torsion: 0, plie: 0.15, fente: 0, tete: 0, bd: 0.2, cd: 1.1, ed: 0.18, bg: 0.3, cg: 0.9, eg: 0.2, arme: 2.6, ecu: 0, tour: 0 };
const POSTURES = {
  retiaire: {
    garde: { torsion: -0.35, bd: 0.05, cd: 1.35, arme: 1.75, bg: 0.7, cg: 0.6, eg: 0.35, plie: 0.35, penche: 0.2 },
    coup: { torsion: -0.85, bd: -0.65, cd: 1.75, arme: 1.6, bg: 1.0, cg: 0.5, plie: 0.5, penche: 0.15, fente: -0.15 },
    porte: { torsion: 0.75, bd: 1.35, cd: 0.1, arme: 1.6, bg: -0.3, cg: 0.6, eg: 0.6, plie: 0.55, penche: 0.45, fente: 0.4 },
    filet: { torsion: 0.75, bd: 0.1, cd: 1.0, arme: 2.4, bg: 2.75, cg: 0.45, eg: 0.55, plie: 0.35, penche: -0.05, tour: 1 },
    lance: { torsion: -0.75, bd: -0.3, cd: 0.9, arme: 2.2, bg: 1.45, cg: 0.05, eg: 0.05, plie: 0.5, penche: 0.45, fente: 0.35 },
  },
  hoplomaque: {
    garde: { torsion: -0.25, bd: 0.0, cd: 1.45, arme: 1.68, bg: 0.75, cg: 0.85, eg: 0.05, plie: 0.3, penche: 0.18 },
    coup: { torsion: -0.95, bd: -0.85, cd: 2.0, arme: 1.6, bg: 1.15, cg: 0.5, plie: 0.55, penche: 0.1, fente: -0.2 },
    porte: { torsion: 0.85, bd: 1.4, cd: 0.08, arme: 1.6, bg: 0.1, cg: 1.1, eg: 0.5, plie: 0.6, penche: 0.5, fente: 0.5 },
  },
  mirmillon: {
    garde: { torsion: -0.3, bd: -0.05, cd: 1.35, arme: 1.95, bg: 0.62, cg: 1.0, eg: 0, plie: 0.4, penche: 0.22, ecu: 0.25 },
    baisse: { torsion: 0.05, bd: 0.3, cd: 1.0, arme: 1.6, bg: 0.1, cg: 0.8, eg: 0.55, plie: 0.3, penche: 0.3, ecu: 1.0 },
    coup: { torsion: -0.95, bd: 1.5, cd: 1.5, ed: 0.75, arme: 3.5, bg: 0.2, cg: 0.9, eg: 0.6, plie: 0.35, penche: 0, ecu: 0.9 },
    porte: { torsion: 0.95, bd: 1.15, cd: 0.1, ed: -0.1, arme: 1.45, bg: -0.2, cg: 0.8, eg: 0.6, plie: 0.55, penche: 0.45, fente: 0.4, ecu: 1.0 },
  },
};

export function creerGladiateur(k) {
  geometries[k] = geometries[k] || construire(k);
  const gp = new T3.Group(); gp.scale.setScalar(1.12);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.05, side: T3.DoubleSide, skinning: true }); peau.color.setScalar(1.3);
  const os = Array.from({ length: 13 }, () => new T3.Bone()), o = Object.fromEntries(Object.entries(OS).map(([n, i]) => [n, os[i]]));
  o.bassin.add(o.torse, o.cuisseG, o.cuisseD); o.torse.add(o.tete, o.brasG, o.brasD); o.brasG.add(o.avantG); o.brasD.add(o.avantD); o.cuisseG.add(o.jambeG); o.cuisseD.add(o.jambeD); o.avantD.add(o.arme); o.avantG.add(o.objet);
  o.torse.position.set(0, 0.12, 0); o.torse.rotation.order = 'YXZ'; o.tete.position.set(0.03, 0.84, 0); o.arme.position.set(0.02, -0.46, 0); o.objet.position.set(0.02, k === 'retiaire' ? -0.46 : -0.3, 0);
  for (const [s, b, a, c, j] of [[-1, o.brasG, o.avantG, o.cuisseG, o.jambeG], [1, o.brasD, o.avantD, o.cuisseD, o.jambeD]]) { b.position.set(0, 0.68, 0.4 * s); a.position.set(0, -0.42, 0); c.position.set(0, -0.04, 0.16 * s); j.position.set(0, -0.42, 0); }
  const m = new T3.SkinnedMesh(geometries[k], peau); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.bassin);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); gp.add(m);

  const P = { ...REPOS, ...POSTURES[k].garde };
  let t = Math.random() * 10, w = Math.random() * 6, px = null, pz = 0, vx = 0, vz = 0, enMain = 1;
  /** cible : posture visée (champs de REPOS) ; vif : vitesse de transition ; chute : 0 debout → 1 à terre ; filet : le tient-il ? */
  function maj(dt, x, y, z, f, cible = {}, vif = 10, chute = 0, filet = true) {
    t += dt;
    const e = 1 - Math.exp(-dt * vif);
    for (const c in REPOS) P[c] += ((cible[c] ?? REPOS[c]) - P[c]) * e;
    if (px !== null && dt > 0) { const q = Math.min(1, dt * 10); vx += (Math.max(-9, Math.min(9, (x - px) / dt)) - vx) * q; vz += (Math.max(-9, Math.min(9, (z - pz) / dt)) - vz) * q; }
    px = x; pz = z;
    // Pas : en avant, à reculons ou de côté, selon son déplacement par rapport à son regard
    const av = vx * Math.cos(f) + vz * Math.sin(f), cote = -vx * Math.sin(f) + vz * Math.cos(f), v = Math.hypot(av, cote), pas = Math.min(1, v / 2.5) * (1 - chute);
    w += dt * (3 + Math.min(6, v) * 1.7) * (av < -0.4 ? -1 : 1);
    const s = Math.sin(w), c = Math.cos(w), sA = Math.min(1, Math.abs(av) / 2) * pas, sC = Math.max(-1, Math.min(1, cote / 2)) * pas, souffle = Math.sin(t * 2.4);
    gp.position.set(x, y, z); gp.rotation.set(0, -f, 0);
    o.bassin.position.set(P.fente * 0.7 - chute * 0.3, 0.88 - P.plie * 0.13 - chute * 0.68 + Math.abs(c) * 0.045 * pas, 0); o.bassin.rotation.set(0, P.torsion * 0.3, chute * 1.45);
    o.torse.rotation.set(s * 0.05 * pas, P.torsion * 0.7 - s * 0.1 * sA, -P.penche + souffle * 0.018);
    o.tete.rotation.set(0, -P.torsion * 0.9, P.penche * 0.75 + P.tete);
    o.brasD.rotation.set(-P.ed, 0, P.bd - s * 0.12 * sA); o.avantD.rotation.z = P.cd; o.brasG.rotation.set(P.eg, 0, P.bg + s * 0.12 * sA); o.avantG.rotation.z = P.cg;
    o.arme.rotation.set(P.ed * 0.7, 0, P.arme + P.penche - P.bd - P.cd);
    if (k === 'retiaire') { enMain += ((filet ? 1 : 0) - enMain) * Math.min(1, dt * (filet ? 5 : 40)); o.objet.scale.setScalar(Math.max(0.001, enMain)); o.objet.rotation.set(P.tour * Math.sin(t * 13) * 0.8, 0, P.penche - P.bg - P.cg + P.tour * (Math.cos(t * 13) * 0.8 + 0.9)); }
    else o.objet.rotation.set(-P.eg * 0.8, P.ecu, P.penche - P.bg - P.cg);
    // Appuis : genoux fléchis, une jambe devant l'autre, plus la foulée
    const pl = P.plie * 0.55 * (1 - chute), fe = P.fente * 0.9;
    o.cuisseG.rotation.set(sC * 0.25 * s, 0, 0.12 + pl + s * 0.55 * sA - fe * 0.6); o.cuisseD.rotation.set(sC * 0.25 * s, 0, -0.12 + pl * 0.6 - s * 0.55 * sA + fe);
    o.jambeG.rotation.z = -pl * 1.5 - Math.max(0, c) * 0.8 * pas - Math.max(0, -fe) * 0.4; o.jambeD.rotation.z = -pl * 1.3 - Math.max(0, -c) * 0.8 * pas - Math.max(0, fe) * 0.7;
  }
  return { gp, maj, peau, k, liberer() { peau.dispose(); m.skeleton.dispose(); } };
}

/** m : gladiateur envoyé par le serveur (gk geste préparé, gt avancement, ga bouclier levé, fi filet en main, at vient de frapper) */
export function majGladiateur(G, dt, m, x, z) {
  const S = POSTURES[G.k];
  if (m.gk) G.dernier = m.gk;
  const filet = G.dernier === 'filet';
  if (m.gk) G.maj(dt, x, 0, z, m.f, S[m.gk], 9, 0, !!m.fi || m.gk === 'filet');
  else if (m.at > 0) G.maj(dt, x, 0, z, m.f, filet && S.lance || S.porte, 34, 0, !!m.fi);
  else G.maj(dt, x, 0, z, m.f, S.baisse && !m.ga ? S.baisse : S.garde, 9, 0, !!m.fi);
}

/** Mort : il tombe à la renverse */
export function majGladiateurMort(G, dt, x, z, f, age) {
  const k = Math.min(1, age / 0.5);
  G.maj(dt, x, 0, z, f, { penche: -0.25, bd: 1.6, cd: 0.4, ed: 0.9, bg: 1.3, cg: 0.5, eg: 0.9, arme: 1.2, plie: 0, tete: -0.2 }, 8, k * k, false);
}
