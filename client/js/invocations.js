// Ce que les consommables font apparaître : le diablotin du mage et la bannière sacrée du paladin. Construits et animés en code.
// Repère des modèles : ils regardent vers +X.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

// ---------- diablotin ----------
const OS = { corps: 0, gauche: 1, droite: 2, main: 3, bras: 4, queue: 5, queue2: 6, jambes: 7 };
const C = { peau: 0xc23a36, ombre: 0x8a2430, ventre: 0xe8875a, corne: 0xf0e0b8, aile: 0x6a1c3c, nervure: 0x46122c, gueule: 0x2a0812, croc: 0xfff4dc };
let geometrie = null;

function construire() {
  const f = new Forme(graine(91), 0.08);
  f.boule([0, 0, 0], 0.18, [0.85, 1.05, 0.95], C.peau); f.boule([0.07, -0.02, 0], 0.13, [0.8, 1, 0.9], C.ventre);
  f.boule([0.04, 0.33, 0], 0.24, [0.95, 0.88, 1.05], C.peau); f.boule([0.2, 0.27, 0], 0.11, [0.8, 0.6, 1.1], C.ventre);
  f.geo(new T3.BoxGeometry(0.03, 0.035, 0.17), new T3.Matrix4().setPosition(0.285, 0.245, 0), C.gueule);
  for (const s of [-1, 1]) {
    f.chaine([[0.04, 0.48, s * 0.12, 0.055], [0.02, 0.62, s * 0.2, 0.04], [0.08, 0.75, s * 0.21, 0.006]], C.corne, { cotes: 5 });
    f.tige([0, 0.35, s * 0.21], [-0.1, 0.46, s * 0.48], 0.075, 0.005, C.ombre, { cotes: 4 });
    f.boule([0.235, 0.37, s * 0.1], 0.062, [0.5, 0.95, 1], 0xffffff, { mat: 1, detail: 0 });
    f.tige([0.29, 0.25, s * 0.055], [0.3, 0.19, s * 0.055], 0.018, 0.002, C.croc, { cotes: 4 });
    const bras = s > 0 ? OS.main : OS.bras;
    f.chaine([[0.02, 0.08, s * 0.16, 0.05], [0.12, -0.04, s * 0.26, 0.04], [0.27, 0.02, s * 0.25, 0.035]], C.peau, { os: bras, cotes: 5 }); f.boule([0.3, 0.03, s * 0.25], 0.055, [1, 0.9, 1], C.ombre, { os: bras, detail: 0 });
    f.chaine([[0, -0.14, s * 0.08, 0.065], [0.05, -0.27, s * 0.1, 0.05], [-0.03, -0.38, s * 0.1, 0.04]], C.peau, { os: OS.jambes, cotes: 5 }); f.boule([0.02, -0.4, s * 0.1], 0.06, [1.3, 0.6, 1], C.ombre, { os: OS.jambes, detail: 0 });
    // Aile de chauve-souris : une membrane festonnée tendue entre trois doigts
    const os = s > 0 ? OS.droite : OS.gauche, haut = [[-0.1, 0.12, 0.05], [-0.17, 0.5, 0.36], [-0.2, 0.46, 0.66], [-0.22, 0.24, 0.95]], bas = [[-0.1, -0.06, 0.05], [-0.16, 0.02, 0.26], [-0.2, 0.0, 0.56], [-0.22, 0.22, 0.95]];
    const cote = ([x, y, z]) => [x, y, s * z];
    f.nappe([haut.map(cote), bas.map(cote)], C.aile, { os });
    f.chaine(haut.map(q => [...cote(q), 0.022]), C.nervure, { os, cotes: 4 }); for (const i of [1, 2]) f.tige(cote(haut[i]), cote(bas[i]), 0.016, 0.006, C.nervure, { os, cotes: 4 });
  }
  f.chaine([[-0.12, -0.08, 0, 0.045], [-0.3, -0.16, 0, 0.032]], C.peau, { os: OS.queue, cotes: 5 });
  f.chaine([[-0.3, -0.16, 0, 0.03], [-0.48, -0.08, 0, 0.02]], C.peau, { os: OS.queue2, cotes: 5 }); f.tige([-0.46, -0.09, 0], [-0.64, 0.02, 0], 0.085, 0.004, C.ombre, { os: OS.queue2, cotes: 3 });
  return f.finir(true);
}

export function creerDiablotin() {
  geometrie ||= construire();
  const gp = new T3.Group(), corps = new T3.Group(); gp.add(corps); corps.scale.setScalar(1.25);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0, skinning: true, side: T3.DoubleSide }); peau.color.setScalar(1.35);
  const yeux = new T3.MeshBasicMaterial({ color: 0xffe470, skinning: true, toneMapped: false });
  const os = Array.from({ length: 8 }, () => new T3.Bone()); os[0].add(...os.slice(1));
  const m = new T3.SkinnedMesh(geometrie, [peau, yeux]); m.castShadow = true; m.frustumCulled = false; m.add(os[0]);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);
  return { gp, corps, os, peau, t: Math.random() * 10, x: null, z: 0, penche: 0, main: new T3.Vector3(), liberer() { peau.dispose(); yeux.dispose(); m.skeleton.dispose?.(); } };
}

/** d : diablotin envoyé par le serveur (a : direction, ti : il vient de tirer, hu : touché) */
export function majDiablotin(D, dt, d, x, z) {
  const { os } = D, v = D.x === null || dt <= 0 ? 0 : Math.min(8, Math.hypot(x - D.x, z - D.z) / dt); D.x = x; D.z = z;
  D.t += dt; D.penche += (v * 0.05 - D.penche) * Math.min(1, dt * 6);
  const jet = d.ti > 0 ? d.ti / 0.2 : 0, bat = Math.sin(D.t * (17 + v)) * 0.55;
  D.gp.position.set(x, 1.75 + Math.sin(D.t * 3.1) * 0.16, z); D.gp.rotation.y = -d.a;
  D.corps.rotation.z = -D.penche - jet * 0.25;
  os[OS.gauche].rotation.set(bat - 0.15, 0, 0); os[OS.droite].rotation.set(0.15 - bat, 0, 0);
  os[OS.main].rotation.z = 0.5 + jet * 0.9; os[OS.main].position.x = jet * 0.12; os[OS.bras].rotation.z = Math.sin(D.t * 4) * 0.2;
  os[OS.jambes].rotation.z = -0.25 - D.penche + Math.sin(D.t * 3.1 + 1) * 0.12;
  os[OS.queue].rotation.y = Math.sin(D.t * 4.3) * 0.35; os[OS.queue2].rotation.y = Math.sin(D.t * 4.3 - 0.8) * 0.5;
  D.peau.emissive.setHex(d.hu ? 0x901010 : 0x1a0404);
  // Sa main droite, où danse une petite flamme (dessinée par rendu.js)
  const a = -d.a, c = Math.cos(a), s = Math.sin(a), mx = 0.42, mz = 0.31;
  D.main.set(x + mx * c + mz * s, D.gp.position.y + 0.28, z - mx * s + mz * c);
}

// ---------- bannière sacrée ----------
let hampe = null, toile = null;
function tisser() {
  const f = new Forme(graine(92), 0.07), BOIS = 0x6a4426, OR = 0xe0b04a;
  f.tige([0, 0, 0], [0, 3.35, 0], 0.07, 0.05, BOIS, { cotes: 6 }); f.tige([0, 2.95, -0.62], [0, 2.95, 0.62], 0.045, 0.045, BOIS, { cotes: 5 });
  for (const s of [-1, 1]) f.boule([0, 2.95, s * 0.65], 0.075, [1, 1, 1], OR, { detail: 0 });
  f.boule([0, 3.42, 0], 0.13, [1, 1, 1], OR); f.tige([0, 3.5, 0], [0, 3.85, 0], 0.07, 0.004, OR, { cotes: 4 });
  f.boule([0, 0.02, 0], 0.26, [1, 0.5, 1], 0x5a5048, { bosse: 0.2 });
  hampe = f.finir();
  // La toile : blanche, bordée d'or, un soleil au milieu, deux pointes en bas. L'origine est sur la traverse, d'où elle pend
  const t = new Forme(graine(93), 0.05), L = 0.55, h = 1.75, N = 6;
  const bord = (y, z) => Math.abs(z) > 0.42 || y > -0.12 ? OR : 0xf2ead6, pointe = z => h - 0.3 * (1 - Math.abs(Math.abs(z) / L * 2 - 1));
  for (const [x, sens] of [[0.02, 1], [-0.02, -1]]) {
    const l = []; for (let i = 0; i <= 5; i++) l.push(Array.from({ length: N + 1 }, (_, k) => { const z = (k / N * 2 - 1) * L * sens; return [x, -pointe(z) * i / 5, z]; }));
    t.nappe(l, (_, y, z) => bord(y, z));
    t.geo(new T3.CircleGeometry(0.19, 12), new T3.Matrix4().makeRotationY(sens * Math.PI / 2).setPosition(x * 1.8, -0.75, 0), OR);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a); t.tige([x * 1.5, -0.75 + S * 0.24, C * 0.24], [x * 1.5, -0.75 + S * 0.36, C * 0.36], 0.035, 0.004, OR, { cotes: 3 }); }
  }
  toile = t.finir();
}
/** @returns { gp, pan (la toile, qui se balance), liberer } */
export function creerBanniere() {
  if (!hampe) tisser();
  const mat = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, metalness: 0, side: T3.DoubleSide, emissive: 0x2a2010 }); mat.color.setScalar(1.3);
  const gp = new T3.Group(), b = new T3.Mesh(hampe, mat), pan = new T3.Mesh(toile, mat); b.castShadow = pan.castShadow = true; pan.position.set(0.06, 2.95, 0);
  const tour = new T3.Group(); tour.rotation.y = -Math.PI / 2 + 0.35; tour.add(b, pan); gp.add(tour);      // la toile fait face à la caméra, légèrement de biais
  return { gp, tour, pan, liberer() { mat.dispose(); } };
}
