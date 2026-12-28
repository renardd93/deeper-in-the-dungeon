// Noyé du niveau 3 : cadavre gonflé d'eau, couvert d'algues, qui avance les bras tendus. Construit et animé en code :
// os rigides, posture calculée à chaque image d'après l'état envoyé par le serveur.
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const C = { peau: 0x7d9a8c, peau2: 0x5f7d72, ventre: 0x9bb3a2, plaie: 0x4a2a34, haillon: 0x3c4438, haillon2: 0x4c3d30, algue: 0x3d6b2c, algue2: 0x2c5230, os: 0xcfc6ac, fer: 0x5c6468, noir: 0x0a0e0e };
const OS = { bassin: 0, torse: 1, tete: 2, brasG: 3, avantG: 4, brasD: 5, avantD: 6, cuisseG: 7, jambeG: 8, cuisseD: 9, jambeD: 10 };
let geometrie = null;

function construire() {
  const f = new Forme(graine(61), 0.13);
  // Bassin et haillons
  f.boule([0, 0, 0], 0.26, [0.9, 0.75, 1.1], C.haillon, { os: OS.bassin });
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; f.tige([Math.cos(a) * 0.2, 0, Math.sin(a) * 0.25], [Math.cos(a) * 0.3, -0.38 - (i % 3) * 0.09, Math.sin(a) * 0.34], 0.1, 0.03, i % 2 ? C.haillon : C.haillon2, { os: OS.bassin, cotes: 4 }); }
  // Torse : ventre gonflé, côtes à nu d'un côté, algues sur les épaules
  f.boule([0.08, 0.2, 0], 0.32, [1.05, 0.95, 1.05], C.ventre, { os: OS.torse, bosse: 0.06 });
  f.boule([0, 0.52, 0], 0.33, [0.8, 0.78, 1.15], C.peau, { os: OS.torse, bosse: 0.05 });
  f.boule([0.17, 0.5, 0.17], 0.15, [0.8, 1, 1], C.plaie, { os: OS.torse, detail: 0 });
  for (let i = 0; i < 3; i++) f.tige([0.24, 0.4 + i * 0.09, 0.06], [0.16, 0.42 + i * 0.09, 0.32], 0.025, 0.02, C.os, { os: OS.torse, cotes: 4 });
  f.chaine([[-0.12, 0.78, -0.36, 0.07], [0.16, 0.62, -0.12, 0.06], [0.3, 0.3, 0.12, 0.05], [0.2, 0.05, 0.3, 0.04]], C.haillon2, { os: OS.torse, cotes: 4 });
  for (const [x, z, l] of [[-0.1, 0.32, 0.6], [0.06, 0.36, 0.45], [-0.2, 0.1, 0.7], [-0.18, -0.2, 0.5], [0.1, -0.34, 0.4]]) f.chaine([[x, 0.78, z, 0.06], [x * 1.4 - 0.05, 0.78 - l * 0.5, z * 1.15, 0.05], [x * 1.6 - 0.05, 0.78 - l, z * 1.2, 0.01]], l > 0.5 ? C.algue2 : C.algue, { os: OS.torse, cotes: 4 });
  // Tête : mâchoire pendante, algues en guise de cheveux, yeux qui luisent (seconde matière)
  f.tige([-0.04, -0.12, 0], [0.02, 0.05, 0], 0.11, 0.1, C.peau2, { os: OS.tete });
  f.boule([0.05, 0.19, 0], 0.2, [1.02, 1.1, 0.92], C.peau, { os: OS.tete, bosse: 0.05 });
  f.boule([0.16, 0.03, 0], 0.12, [1, 0.6, 1], C.peau2, { os: OS.tete, detail: 0 }); f.boule([0.2, 0.1, 0], 0.07, [0.8, 0.6, 1], C.noir, { os: OS.tete, detail: 0 });
  for (const s of [-1, 1]) { f.boule([0.2, 0.23, 0.085 * s], 0.05, [0.8, 1, 1], 0xffffff, { os: OS.tete, detail: 0, mat: 1 }); f.boule([0.17, 0.29, 0.085 * s], 0.06, [1, 0.45, 1.2], C.peau2, { os: OS.tete, detail: 0 }); }
  for (let i = 0; i < 9; i++) { const a = 1.2 + i / 8 * 3.9, l = 0.3 + (i % 3) * 0.12; f.chaine([[Math.cos(a) * 0.08, 0.4, Math.sin(a) * 0.08, 0.06], [Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.19, 0.05], [Math.cos(a) * 0.25, 0.3 - l, Math.sin(a) * 0.23, 0.012]], i % 2 ? C.algue : C.algue2, { os: OS.tete, cotes: 4 }); }
  // Bras (vers le bas au repos) et mains griffues
  for (const [b, a, s] of [[OS.brasG, OS.avantG, -1], [OS.brasD, OS.avantD, 1]]) {
    f.boule([0, 0, 0], 0.13, [1, 1, 1], s < 0 ? C.haillon2 : C.peau, { os: b });
    f.chaine([[0, 0, 0, 0.1], [0, -0.22, 0, 0.1], [0, -0.44, 0, 0.075]], s < 0 ? C.haillon : C.peau, { os: b });
    f.chaine([[0, 0, 0, 0.08], [0, -0.2, 0, 0.09], [0, -0.42, 0, 0.055]], C.peau2, { os: a });
    f.boule([0, -0.47, 0], 0.09, [1, 1, 0.8], C.peau, { os: a, detail: 0 });
    for (const [x, z] of [[0.05, -0.06], [0.07, 0], [0.05, 0.06], [-0.04, 0.05 * s]]) f.chaine([[x * 0.6, -0.5, z, 0.032], [x * 1.4, -0.62, z * 1.3, 0.026], [x * 2.2, -0.7, z * 1.2, 0.006]], C.peau2, { os: a, cotes: 4 });
    f.chaine([[0.03, -0.1, 0.07 * s, 0.045], [0.05, -0.35, 0.1 * s, 0.035], [0.02, -0.6, 0.1 * s, 0.008]], C.algue, { os: a, cotes: 4 });
  }
  // Fer au poignet et bout de chaîne : il a été enterré enchaîné
  f.tige([0, -0.34, 0], [0, -0.42, 0], 0.1, 0.1, C.fer, { os: OS.avantG, cotes: 7 });
  for (let i = 0; i < 4; i++) f.boule([0.02, -0.5 - i * 0.09, -0.1], 0.04, [0.7, 1.2, 0.7], C.fer, { os: OS.avantG, detail: 0 });
  for (const [c, j, s] of [[OS.cuisseG, OS.jambeG, -1], [OS.cuisseD, OS.jambeD, 1]]) {
    f.chaine([[0, 0, 0, 0.14], [0, -0.2, 0, 0.125], [0, -0.42, 0, 0.09]], C.haillon, { os: c });
    f.chaine([[0, 0, 0, 0.09], [0, -0.18, 0, 0.09], [0, -0.38, 0, 0.055]], s < 0 ? C.os : C.peau2, { os: j });
    f.boule([0.07, -0.4, 0], 0.09, [1.5, 0.6, 0.9], s < 0 ? C.os : C.peau, { os: j, detail: 0 });
  }
  return f.finir(true);
}

const REPOS = { penche: 0.32, bras: 0.55, ecart: 0.1, coude: 0.25, tete: 0.1, bas: 0 };

export function creerNoye() {
  geometrie = geometrie || construire();
  const gp = new T3.Group(); gp.scale.setScalar(1.12);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0, skinning: true }); peau.color.setScalar(1.45);
  const yeux = new T3.MeshBasicMaterial({ color: 0x8ff6ff, skinning: true, toneMapped: false });
  const os = Array.from({ length: 11 }, () => new T3.Bone()), o = Object.fromEntries(Object.entries(OS).map(([k, i]) => [k, os[i]]));
  o.bassin.add(o.torse, o.cuisseG, o.cuisseD); o.torse.add(o.tete, o.brasG, o.brasD); o.brasG.add(o.avantG); o.brasD.add(o.avantD); o.cuisseG.add(o.jambeG); o.cuisseD.add(o.jambeD);
  o.torse.position.set(0, 0.12, 0); o.tete.position.set(0.1, 0.8, 0);
  for (const [s, b, a, c, j] of [[-1, o.brasG, o.avantG, o.cuisseG, o.jambeG], [1, o.brasD, o.avantD, o.cuisseD, o.jambeD]]) { b.position.set(0, 0.68, 0.36 * s); a.position.set(0, -0.44, 0); c.position.set(0, -0.04, 0.16 * s); j.position.set(0, -0.42, 0); }
  const m = new T3.SkinnedMesh(geometrie, [peau, yeux]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.bassin);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); gp.add(m);

  const P = { ...REPOS };
  let t = Math.random() * 10, px = null, pz = 0, vit = 0, age = 0;
  /** cible : posture visée (champs de REPOS) ; vif : vitesse de transition ; chute : 0 debout → 1 à terre */
  function maj(dt, x, y, z, f, cible = {}, vif = 9, chute = 0) {
    t += dt; age += dt;
    const k = 1 - Math.exp(-dt * vif);
    for (const c in REPOS) P[c] += ((cible[c] ?? REPOS[c]) - P[c]) * k;
    if (px !== null && dt > 0) vit += (Math.min(6, Math.hypot(x - px, z - pz) / dt) - vit) * Math.min(1, dt * 10);
    px = x; pz = z;
    const pas = Math.min(1, vit / 2), w = t * 4.4, sort = Math.max(0, 1 - age / 0.7);      // il sort de l'eau en arrivant
    gp.position.set(x, y - P.bas - sort * 1.9, z); gp.rotation.set(0, -f, 0);
    o.bassin.position.set(-chute * 0.35, 0.9 - chute * 0.72 + Math.abs(Math.sin(w)) * 0.05 * pas, 0); o.bassin.rotation.set(Math.sin(w) * 0.09 * pas, 0, -chute * 1.35);
    o.torse.rotation.set(Math.sin(w + 0.6) * 0.1 * pas + Math.sin(t * 0.9) * 0.03, Math.sin(w) * 0.16 * pas, -P.penche + Math.sin(t * 1.3) * 0.03);
    o.tete.rotation.set(0.28 + Math.sin(t * 1.1) * 0.08, 0, P.penche * 0.7 + P.tete + Math.sin(t * 1.7) * 0.05);
    o.brasG.rotation.set(P.ecart, 0, P.bras + Math.sin(w) * 0.16 * pas + Math.sin(t * 1.9) * 0.06); o.brasD.rotation.set(-P.ecart, 0, P.bras * 0.85 - Math.sin(w) * 0.16 * pas + Math.sin(t * 2.2 + 1) * 0.06);
    o.avantG.rotation.set(-P.ecart * 0.8, 0, P.coude); o.avantD.rotation.set(P.ecart * 0.8, 0, P.coude * 1.2);
    // La jambe gauche traîne
    o.cuisseG.rotation.z = Math.sin(w) * 0.32 * pas; o.cuisseD.rotation.z = -Math.sin(w) * 0.5 * pas; o.jambeG.rotation.z = -Math.max(0, Math.cos(w)) * 0.3 * pas; o.jambeD.rotation.z = -Math.max(0, -Math.cos(w)) * 0.7 * pas;
  }
  return { gp, maj, peau, liberer() { peau.dispose(); yeux.dispose(); m.skeleton.dispose(); } };
}

/** m : noyé envoyé par le serveur ; prof : hauteur d'eau autour de lui (0 à sec) */
export function majNoye(N, dt, m, x, y, z, prof) {
  const nage = Math.min(1, Math.max(0, prof * 3));
  const cible = m.ti ? { penche: 0.5, bras: 1.5, ecart: -0.32, coude: 0.7, tete: 0.25 }
    : m.ge ? { penche: 0.05, bras: 2.15, ecart: 0.5, coude: 0.35, tete: 0.45 }
      : m.at ? { penche: 0.7, bras: 1.25, ecart: -0.25, coude: 0.9 }
        : { penche: 0.32 + nage * 0.35, bras: 0.55 + nage * 0.8, bas: nage * 0.22, coude: 0.25 + nage * 0.2 };
  N.maj(dt, x, y, z, m.f, cible, m.ge ? 14 : m.at ? 24 : 9);
}

/** Mort : il s'effondre en avant ; l'appelant le fait ensuite couler */
export function majNoyeMort(N, dt, x, y, z, f, age) {
  const k = Math.min(1, age / 0.55);
  N.maj(dt, x, y, z, f, { penche: 0.2, bras: 2.4, ecart: 0.35, coude: 0.1, tete: 0.3 }, 7, k * k);
}
