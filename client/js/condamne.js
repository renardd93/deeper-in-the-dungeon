// Condamnés du niveau 6, construits et animés en code : des prisonniers en haillons, la tête dans un sac, les fers aux poignets.
// « condamne » frappe avec ses fers ; « boulet » fait tournoyer celui qu'il traîne à la cheville (il annonce son coup, comme les gladiateurs).
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

export const CONDAMNES = ['condamne', 'boulet'];
const C = { peau: 0xa89a84, peau2: 0x8c7e6a, sac: 0x8a7450, sac2: 0x6e5a3c, corde: 0xc8b484, toile: 0x6a5a48, toile2: 0x51443a, raye: 0x3a3634, fer: 0x6c6f78, fer2: 0x4c4e56, noir: 0x0a0807, sang: 0x5c1a16, os: 0xd8ccb0 };
const OS = { bassin: 0, torse: 1, tete: 2, brasG: 3, avantG: 4, brasD: 5, avantD: 6, cuisseG: 7, jambeG: 8, cuisseD: 9, jambeD: 10, arme: 11 };
const geometries = {}, TOUR = Math.PI * 2;

function construire(k) {
  const f = new Forme(graine(k === 'boulet' ? 92 : 91), 0.11), gros = k === 'boulet', e = gros ? 1.28 : 1, raye = (x, y) => (Math.sin(y * 26) > 0.25 ? C.raye : C.toile);
  // Haillons rayés, ceinture de corde
  f.boule([0, 0, 0], 0.24 * e, [0.9, 0.8, 1.05], C.toile2, { os: OS.bassin });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TOUR; f.tige([Math.cos(a) * 0.17 * e, 0, Math.sin(a) * 0.2 * e], [Math.cos(a) * 0.25 * e, -0.3 - (i % 3) * 0.09, Math.sin(a) * 0.27 * e], 0.1, 0.02, i % 2 ? C.toile : C.toile2, { os: OS.bassin, cotes: 4 }); }
  f.tige([0, 0.08, 0], [0, 0.14, 0], 0.235 * e, 0.235 * e, C.corde, { os: OS.bassin, cotes: 9 });
  // Buste maigre et voûté (massif pour celui qui traîne un boulet, torse nu)
  f.boule([0.02, 0.22, 0], 0.22 * e, [0.85, 0.95, 1.05], gros ? C.peau : raye, { os: OS.torse, detail: 2 }); f.boule([-0.02, 0.5, 0], 0.27 * e, [0.8, 0.8, 1.2], gros ? C.peau : raye, { os: OS.torse, detail: 2 });
  if (gros) { for (const s of [-1, 1]) f.boule([0.19, 0.55, 0.15 * s], 0.15, [0.6, 0.75, 1], C.peau2, { os: OS.torse, detail: 1 }); f.chaine([[-0.2, 0.72, 0.3, 0.05], [0.28, 0.5, 0, 0.05], [0.2, 0.12, -0.28, 0.05]], C.fer2, { os: OS.torse, cotes: 5 }); }
  else for (let i = 0; i < 3; i++) f.tige([0.18, 0.4 - i * 0.09, -0.12], [0.18, 0.4 - i * 0.09, 0.12], 0.02, 0.02, C.sang, { os: OS.torse, cotes: 3 });
  for (let i = 0; i < 4; i++) f.boule([-0.2 * e, 0.62 - i * 0.13, 0], 0.05, [1, 0.8, 0.9], C.os, { os: OS.torse, detail: 0 });
  // Tête dans un sac noué, deux trous noirs, corde coupée au cou
  f.boule([0.04, 0.17, 0], 0.2, [0.96, 1.15, 0.92], (x, y) => (Math.sin(y * 17) > 0.5 ? C.sac2 : C.sac), { os: OS.tete, bosse: 0.08 }); f.tige([-0.02, 0.34, 0], [-0.09, 0.46, 0.02], 0.09, 0.03, C.sac2, { os: OS.tete, cotes: 5 });
  for (const s of [-1, 1]) f.boule([0.215, 0.2, 0.075 * s], 0.05, [0.5, 1.1, 0.9], C.noir, { os: OS.tete, detail: 0 }); f.tige([0.22, 0.06, -0.07], [0.225, 0.07, 0.07], 0.018, 0.018, C.noir, { os: OS.tete, cotes: 3 });
  f.tige([0, -0.04, 0], [0, 0.03, 0], 0.16, 0.15, C.corde, { os: OS.tete, cotes: 8 }); f.chaine([[0.12, -0.02, 0.08, 0.03], [0.22, -0.2, 0.1, 0.03], [0.2, -0.42, 0.12, 0.02]], C.corde, { os: OS.tete, cotes: 4 });
  // Bras, fers aux poignets avec leur bout de chaîne
  for (const [b, a] of [[OS.brasG, OS.avantG], [OS.brasD, OS.avantD]]) {
    f.boule([0, 0, 0], 0.115 * e, [1, 1, 1], C.peau, { os: b }); f.chaine([[0, 0, 0, 0.075 * e], [0, -0.2, 0, 0.085 * e], [0, -0.42, 0, 0.06 * e]], C.peau, { os: b }); f.chaine([[0, 0, 0, 0.062 * e], [0, -0.18, 0, 0.07 * e], [0, -0.42, 0, 0.045 * e]], C.peau2, { os: a }); f.boule([0.01, -0.47, 0], 0.075 * e, [1, 1.1, 0.8], C.peau, { os: a, detail: 0 });
    f.tige([0, -0.33, 0], [0, -0.43, 0], 0.09 * e, 0.09 * e, C.fer2, { os: a, cotes: 7 });
    for (let i = 0; i < 4; i++) f.geo(new T3.TorusGeometry(0.055, 0.018, 3, 6), new T3.Matrix4().makeRotationY(i % 2 ? 1.57 : 0).setPosition(0.07 + i * 0.015, -0.47 - i * 0.085, 0), C.fer, { os: a });
  }
  for (const [c, j] of [[OS.cuisseG, OS.jambeG], [OS.cuisseD, OS.jambeD]]) { f.chaine([[0, 0, 0, 0.115 * e], [0, -0.22, 0, 0.11 * e], [0, -0.42, 0, 0.08 * e]], C.toile2, { os: c }); f.chaine([[0, 0, 0, 0.07 * e], [-0.02, -0.18, 0, 0.075 * e], [0, -0.38, 0, 0.05 * e]], C.peau, { os: j }); f.boule([0.07, -0.41, 0], 0.08, [1.6, 0.5, 0.9], C.peau2, { os: j, detail: 0 }); f.tige([0, -0.28, 0], [0, -0.36, 0], 0.085 * e, 0.085 * e, C.fer2, { os: j, cotes: 7 }); }
  if (gros) {      // le boulet, au bout d'une chaîne tenue à la main (vers -Y)
    for (let i = 0; i < 13; i++) f.geo(new T3.TorusGeometry(0.085, 0.027, 4, 7).scale(0.75, 1.15, 1), new T3.Matrix4().makeRotationY(i % 2 ? 1.57 : 0).setPosition(0, -0.02 - i * 0.13, 0), i % 3 ? C.fer : C.fer2, { os: OS.arme });
    f.boule([0, -2.02, 0], 0.42, [1, 1, 1], C.fer2, { os: OS.arme, detail: 2, bosse: 0.03 }); f.tige([0, -1.98, 0], [0, -2.06, 0], 0.435, 0.435, C.fer, { os: OS.arme, cotes: 12 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TOUR; f.tige([Math.cos(a) * 0.38, -2.02, Math.sin(a) * 0.38], [Math.cos(a) * 0.6, -2.02, Math.sin(a) * 0.6], 0.08, 0.005, C.fer, { os: OS.arme, cotes: 4 }); }
  }
  return f.finir(true);
}

// penche : buste en avant ; bd, cd, ed / bg, cg, eg : épaule, coude, écart ; ax, az : direction de la chaîne du boulet (az : 0 vers le bas, π/2 devant lui)
const REPOS = { penche: 0.32, torsion: 0, tete: -0.1, bd: 0.35, cd: 0.5, ed: 0.2, bg: 0.45, cg: 0.6, eg: 0.2, plie: 0.3, fente: 0, ax: 0, az: -1.02 };
const POSTURES = {
  marche: { bd: 0.85, cd: 0.7, bg: 1.1, cg: 0.5 },
  leve: { penche: 0.05, bd: 2.5, cd: 0.7, bg: 2.4, cg: 0.8, ed: 0.35, eg: 0.35, tete: 0.1 },
  frappe: { penche: 0.75, bd: 1.0, cd: 0.1, bg: 1.0, cg: 0.1, fente: 0.35, plie: 0.5 },
  traine: { penche: 0.4, bd: -0.35, cd: 0.1, ed: 0.35, bg: 0.4, cg: 0.6 },
  arme: { penche: -0.1, torsion: -0.6, bd: 0.2, cd: 0.05, ed: 1.75, bg: 0.5, cg: 0.5, eg: 0.9, plie: 0.55, ax: 0, az: 0 },
  mort: { penche: -0.2, bd: 1.5, cd: 0.4, ed: 0.9, bg: 1.3, cg: 0.4, eg: 0.9, plie: 0, tete: -0.3, az: -0.6 },
};

export function creerCondamne(k) {
  geometries[k] = geometries[k] || construire(k);
  const gros = k === 'boulet', gp = new T3.Group(), corps = new T3.Group(); corps.scale.setScalar(gros ? 1.25 : 1.08); gp.add(corps);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: T3.DoubleSide, skinning: true }); peau.color.setScalar(1.4);
  const os = Array.from({ length: 12 }, () => new T3.Bone()), o = Object.fromEntries(Object.entries(OS).map(([n, i]) => [n, os[i]]));
  o.bassin.add(o.torse, o.cuisseG, o.cuisseD); o.torse.add(o.tete, o.brasG, o.brasD); o.brasG.add(o.avantG); o.brasD.add(o.avantD); o.cuisseG.add(o.jambeG); o.cuisseD.add(o.jambeD); o.avantD.add(o.arme);
  o.torse.position.set(0, 0.1, 0); o.torse.rotation.order = 'YXZ'; o.tete.position.set(0.05, 0.74, 0); o.arme.position.set(0, -0.48, 0);
  for (const [s, b, a, c, j] of [[-1, o.brasG, o.avantG, o.cuisseG, o.jambeG], [1, o.brasD, o.avantD, o.cuisseD, o.jambeD]]) { b.position.set(0, 0.62, (gros ? 0.42 : 0.33) * s); a.position.set(0, -0.42, 0); c.position.set(0, -0.02, 0.14 * s); j.position.set(0, -0.42, 0); }
  const m = new T3.SkinnedMesh(geometries[k], peau); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.bassin); m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);

  const P = { ...REPOS }; let t = Math.random() * 10, w = Math.random() * 6, px = null, pz = 0, vx = 0, vz = 0, spin = 0;
  function maj(dt, x, z, f, cible, vif = 9, chute = 0, tour) {
    t += dt; const e = 1 - Math.exp(-dt * vif);
    for (const c in REPOS) P[c] += ((cible[c] ?? REPOS[c]) - P[c]) * e;
    if (px !== null && dt > 0) { const q = Math.min(1, dt * 10); vx += (Math.max(-9, Math.min(9, (x - px) / dt)) - vx) * q; vz += (Math.max(-9, Math.min(9, (z - pz) / dt)) - vz) * q; }
    px = x; pz = z;
    if (tour !== undefined) spin = tour; else spin += (Math.round(spin / TOUR) * TOUR - spin) * e;
    // Démarche traînante : une jambe tire l'autre, le buste oscille
    const v = Math.hypot(vx, vz), pas = Math.min(1, v / 2) * (1 - chute); w += dt * (2.5 + Math.min(6, v) * 1.6); const s = Math.sin(w), c = Math.cos(w), souffle = Math.sin(t * 2.2);
    gp.position.set(x, 0, z); gp.rotation.set(0, -f, 0); corps.rotation.y = spin;
    o.bassin.position.set(P.fente * 0.5 - chute * 0.3, 0.86 - P.plie * 0.12 - chute * 0.68 + Math.abs(c) * 0.04 * pas, 0); o.bassin.rotation.set(s * 0.08 * pas, 0, chute * 1.45);
    o.torse.rotation.set(s * 0.14 * pas, P.torsion, -P.penche + souffle * 0.03); o.tete.rotation.set(Math.sin(t * 1.3) * 0.12, 0, P.penche * 0.6 + P.tete);
    o.brasD.rotation.set(-P.ed, 0, P.bd + s * 0.15 * pas); o.avantD.rotation.z = P.cd; o.brasG.rotation.set(P.eg, 0, P.bg - s * 0.15 * pas); o.avantG.rotation.z = P.cg;
    if (gros) o.arme.rotation.set(P.ax, 0, P.az === 0 ? 0 : P.az + (P.penche - P.bd - P.cd) * Math.min(1, Math.abs(P.az) / 0.9));
    const p = P.plie * 0.5 * (1 - chute);
    o.cuisseG.rotation.z = 0.12 + p + s * 0.5 * pas - P.fente * 0.5; o.cuisseD.rotation.z = -0.1 + p * 0.6 - s * 0.32 * pas + P.fente * 0.9; o.jambeG.rotation.z = -p * 1.5 - Math.max(0, c) * 0.7 * pas; o.jambeD.rotation.z = -p * 1.3 - Math.max(0, -c) * 0.3 * pas - P.fente * 0.6;
  }
  return { gp, maj, peau, k, avant: 0, dep: 9, liberer() { peau.dispose(); m.skeleton.dispose(); } };
}

/** m : monstre envoyé par le serveur (at vient de frapper ; pour le boulet, gk geste préparé et gt son avancement) */
export function majCondamne(K, dt, m, x, z) {
  if (m.at > 0 && !(K.avant > 0) || m.at > K.avant + 0.05) K.dep = 0; else K.dep += dt;
  K.avant = m.at || 0;
  if (K.k === 'boulet') {
    // Il recule le boulet, puis tourne sur lui-même : l'arc balayé est devant lui
    if (m.gk) return K.maj(dt, x, z, m.f, POSTURES.arme, 9, 0, -0.9 * Math.min(1, (m.gt || 0) * 1.4));
    if (K.dep < 0.5) { const k = K.dep / 0.5; return K.maj(dt, x, z, m.f, POSTURES.arme, 30, 0, -0.9 + (TOUR + 0.9) * (1 - (1 - k) ** 2)); }
    return K.maj(dt, x, z, m.f, POSTURES.traine, 7);
  }
  if (K.dep < 0.09) return K.maj(dt, x, z, m.f, POSTURES.leve, 40);
  K.maj(dt, x, z, m.f, K.dep < 0.35 ? POSTURES.frappe : POSTURES.marche, K.dep < 0.35 ? 30 : 8);
}

/** Mort : il s'écroule en arrière */
export function majCondamneMort(K, dt, x, z, f, age) { const k = Math.min(1, age / 0.5); K.maj(dt, x, z, f, POSTURES.mort, 8, k * k); }
