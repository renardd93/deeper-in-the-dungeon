// Araignées du niveau 2, construites et animées en code : la Matriarche (boss) et les petites araignées.
// Un seul maillage à os rigides par araignée ; chaque patte est posée par cinématique inverse (le pied reste
// planté au sol et fait un pas quand le corps s'éloigne), le reste du corps suit l'état envoyé par le serveur.
//
// Repère du modèle : il regarde +X, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const FEMUR = 2.35, TIBIA = 3.35;
// Pattes : direction (degrés depuis l'avant), distance du pied au repos ; paires gauche / droite
const PATTES = [[32, 4.1], [70, 3.7], [112, 3.7], [150, 4.3]].flatMap(([a, d]) => [-1, 1].map(cote => {
  const r = a * Math.PI / 180 * cote;
  return { cote, ang: r, hanche: [0.45 + Math.cos(r) * 0.75, -0.05, Math.sin(r) * 0.8], repos: [0.25 + Math.cos(r) * d, Math.sin(r) * d] };
}));
// Deux groupes de pattes qui avancent en alternance
const GROUPE = [0, 1, 1, 0, 0, 1, 1, 0];
const OS = { corps: 0, abdomen: 1, crocG: 2, crocD: 3, palpes: 4, patte: i => 5 + i * 2 };

const PALETTES = {
  matriarche: { corps: 0x4a3650, clair: 0x6e5474, patte: 0x3a2b42, bande: 0xc49a5c, abdomen: 0x523a5a, motif: 0xe0b468, rouge: 0xb8322a, croc: 0x1a1216, soie: 0xd8d2c4 },
  araignee: { corps: 0x6a5444, clair: 0x86705a, patte: 0x54423a, bande: 0xb89a70, abdomen: 0x7a5e4a, motif: 0xd0b080, rouge: 0xb04a2a, croc: 0x1a1216, soie: 0xd8d2c4 },
  // Venimeuse : corps sombre, abdomen gonflé d'un vert vif qui la trahit de loin
  venimeuse: { corps: 0x26322a, clair: 0x3c5a34, patte: 0x1e2a24, bande: 0x6aa82c, abdomen: 0x4f9a1c, motif: 0xb8f03c, rouge: 0xd8ff60, croc: 0x10160e, soie: 0xd8d2c4 },
};
const YEUX = { matriarche: 0xff3a20, araignee: 0xffa030, venimeuse: 0xa8ff30 };

function construire(type) {
  const gros = type === 'matriarche', C = PALETTES[type], f = new Forme(graine(gros ? 11 : 5), 0.12);
  const n = gros ? 7 : 5;
  // Céphalothorax, crête et tête
  f.boule([0.45, 0, 0], 1, [1.3, 0.72, 1.08], (x, y) => (y > 0.45 ? C.clair : C.corps), { detail: gros ? 2 : 1, os: OS.corps });
  f.boule([1.45, 0.12, 0], 0.62, [1, 0.85, 1.1], C.corps, { os: OS.corps });
  for (const s of [-1, 1]) {
    // Yeux : deux gros, six petits (matière lumineuse)
    f.boule([1.95, 0.3, 0.2 * s], 0.15, [1, 1, 1], 0xffffff, { mat: 1, detail: gros ? 1 : 0, os: OS.corps });
    f.boule([1.78, 0.5, 0.3 * s], 0.1, [1, 1, 1], 0xffffff, { mat: 1, detail: 0, os: OS.corps });
    if (gros) for (const [x, y, z, r] of [[1.55, 0.62, 0.22, 0.09], [1.72, 0.36, 0.48, 0.08]]) f.boule([x, y, z * s], r, [1, 1, 1], 0xffffff, { mat: 1, detail: 0, os: OS.corps });
    // Chélicères et crocs (os orientés vers le bas, à l'avant de la tête)
    const o = { os: s < 0 ? OS.crocG : OS.crocD, cotes: n };
    f.chaine([[0, 0.1, 0, 0.2], [0.18, -0.35, 0, 0.27], [0.16, -0.72, 0, 0.18]], C.clair, o);
    f.chaine([[0.16, -0.7, 0, 0.12], [0.08, -1.0, -0.06 * s, 0.07], [-0.12, -1.25, -0.1 * s, 0.005]], C.croc, { ...o, cotes: 5 });
    // Palpes
    f.chaine([[0, 0, 0.45 * s, 0.13], [0.55, 0.22, 0.62 * s, 0.12], [0.95, -0.35, 0.55 * s, 0.09], [1.05, -0.8, 0.45 * s, 0.03]], [C.patte, C.bande, C.patte], { os: OS.palpes, cotes: 5 });
  }
  // Abdomen : motif clair sur le dos, bien visible depuis la caméra
  const dos = (x, y, z) => {
    if (y < 0.25) return C.abdomen;
    const az = Math.abs(z);
    if (az < 0.16 && Math.abs(x) < 0.35) return C.rouge;
    if (Math.abs(az - 0.42 + Math.abs(x) * 0.35) < 0.14) return C.motif;
    return C.abdomen;
  };
  f.boule([-0.2, 0.05, 0], 0.35, [1.2, 1, 1], C.croc, { os: OS.abdomen, detail: 0 });
  f.boule([-1.75, 0.35, 0], 1, [1.85, 1.42, 1.55], dos, { detail: gros ? 3 : 1, os: OS.abdomen, bosse: gros ? 0.035 : 0 });
  for (const s of [-0.16, 0.16]) f.chaine([[-3.35, 0.1, s, 0.16], [-3.75, 0.0, s * 1.5, 0.05]], C.clair, { os: OS.abdomen, cotes: 5 });
  // Venimeuse : pustules de venin sur le dos
  if (type === 'venimeuse') for (const [x, z, r] of [[-1.1, 0.75, 0.42], [-1.3, -0.8, 0.46], [-2.3, 0.7, 0.5], [-2.5, -0.55, 0.42], [-1.8, 0.05, 0.5]]) f.boule([x, 1.45 - Math.abs(z) * 0.35, z], r, [1, 0.9, 1], C.rouge, { os: OS.abdomen, detail: 0 });
  if (gros) {
    // Épines sur le dos et grappe d'œufs portée sous l'abdomen
    for (const [x, z, h] of [[-0.75, 0, 0.55], [-1.3, 0.5, 0.6], [-1.3, -0.5, 0.6], [-1.95, 0.62, 0.65], [-1.95, -0.62, 0.65], [-2.6, 0.42, 0.5], [-2.6, -0.42, 0.5]]) {
      const ex = (x + 1.75) / 1.85, ez = z / 1.55, y = 0.35 + 1.42 * Math.sqrt(Math.max(0, 1 - ex * ex - ez * ez));
      f.chaine([[x, y - 0.12, z, 0.16], [x - 0.22, y + h * 0.6, z * 1.12, 0.08], [x - 0.5, y + h, z * 1.2, 0.005]], C.croc, { os: OS.abdomen, cotes: 5 });
    }
    for (const [x, y, z, r] of [[-2.7, -0.75, 0, 0.42], [-2.2, -0.9, 0.42, 0.36], [-2.2, -0.9, -0.42, 0.36], [-3.1, -0.4, 0.42, 0.32], [-3.1, -0.4, -0.42, 0.32], [-1.7, -1.0, 0, 0.34]])
      f.boule([x, y, z], r, [1, 1.15, 1], C.soie, { os: OS.abdomen, bosse: 0.05 });
    for (const [x, z] of [[0.1, 0.35], [0.1, -0.35], [0.7, 0.3], [0.7, -0.3]]) f.tige([x, 0.55, z], [x - 0.25, 1.0, z * 1.35], 0.1, 0.005, C.croc, { os: OS.corps, cotes: 4 });
  }
  // Pattes : fémur (vers +X de l'os), puis tibia et tarse terminés par une griffe
  PATTES.forEach((p, i) => {
    const a = OS.patte(i), k = gros ? 1 : 1.25;
    f.chaine([[0, 0, 0, 0.24 * k], [0.55, 0.1, 0, 0.27 * k], [1.6, 0.12, 0, 0.21 * k], [FEMUR, 0, 0, 0.17 * k]], [C.patte, C.patte, C.bande], { os: a, cotes: n });
    f.boule([0, 0, 0], 0.24 * k, [1, 1, 1], C.bande, { os: a + 1, detail: gros ? 1 : 0 });
    f.chaine([[0, 0, 0, 0.18 * k], [0.8, 0.12, 0, 0.19 * k], [1.75, 0.1, 0, 0.13 * k], [2.1, 0.08, 0, 0.12 * k], [2.9, 0, 0, 0.08 * k], [TIBIA, 0, 0, 0.012]], [C.patte, C.patte, C.bande, C.patte, C.croc], { os: a + 1, cotes: n });
    if (gros) for (const [x, y, h, os] of [[0.9, 0.24, 0.34, a], [1.7, 0.2, 0.3, a], [0.6, 0.18, 0.32, a + 1], [1.3, 0.16, 0.26, a + 1]]) f.tige([x, y, 0], [x + 0.2, y + h, 0], 0.05, 0.004, C.croc, { os, cotes: 4 });
  });
  return f.finir(true);
}

const MODELES = {};
const modele = type => MODELES[type] || (MODELES[type] = construire(type));
const lisse = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// Posture : h hauteur du corps, tang tangage (+ = tête levée), roulis, abd abdomen relevé, croc crocs ouverts,
// lev pattes avant levées, air pattes repliées (en l'air), rep pattes recroquevillées (mort), gonfle abdomen gonflé
const REPOS = { h: 1.75, tang: 0, roulis: 0, abd: 0, croc: 0, lev: 0, air: 0, rep: 0, gonfle: 0 };

/** Crée une araignée. type : 'matriarche' | 'araignee' | 'venimeuse' ; ech : échelle (unités 3D) */
export function creerAraignee(type, ech) {
  const gp = new T3.Group(); gp.scale.setScalar(ech);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0, skinning: true });
  peau.color.setScalar(1.7);
  const yeux = new T3.MeshBasicMaterial({ color: YEUX[type], skinning: true, toneMapped: false });
  const os = Array.from({ length: 5 + PATTES.length * 2 }, () => new T3.Bone());
  const [corps, abdomen, crocG, crocD, palpes] = os;
  corps.add(abdomen, crocG, crocD, palpes);
  abdomen.position.set(-0.75, 0.05, 0);
  crocG.position.set(1.85, -0.1, -0.24); crocD.position.set(1.85, -0.1, 0.24); palpes.position.set(1.35, -0.1, 0);
  const pattes = PATTES.map((p, i) => {
    const femur = os[OS.patte(i)], tibia = os[OS.patte(i) + 1];
    femur.position.set(...p.hanche); femur.rotation.order = 'YZX'; tibia.position.x = FEMUR;
    corps.add(femur); femur.add(tibia);
    return { ...p, i, femur, tibia, w: new T3.Vector3(), de: new T3.Vector3(), vers: new T3.Vector3(), t: 1, pose: false };
  });
  const m = new T3.SkinnedMesh(modele(type), [peau, yeux]);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.add(corps);
  // Les formes sont décrites dans le repère de leur os : pas de matrice de repos à compenser
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4());
  gp.add(m);

  const P = { ...REPOS }, inv = new T3.Matrix4(), v = new T3.Vector3();
  let t = Math.random() * 10, px = null, pz = 0, vx = 0, vz = 0;
  const seuil = 1.15, petit = type !== 'matriarche';

  /**
   * @param x, y, z position du sol sous l'araignée (y > 0 : en l'air), f direction (radians, repère du jeu)
   * @param cible posture visée (champs de REPOS) ; vif : vitesse de transition ; tremble : amplitude
   */
  function maj(dt, x, y, z, f, cible = {}, vif = 10, tremble = 0) {
    t += dt;
    const k = 1 - Math.exp(-dt * vif);
    for (const c in REPOS) P[c] += ((cible[c] ?? REPOS[c]) - P[c]) * k;
    if (px === null || Math.hypot(x - px, z - pz) > 4 * ech) { vx = vz = 0; for (const p of pattes) p.pose = false; }
    else if (dt > 0) { const q = Math.min(1, dt * 12); vx += ((x - px) / dt - vx) * q; vz += ((z - pz) / dt - vz) * q; }
    px = x; pz = z;
    const vit = Math.hypot(vx, vz), marche = Math.min(1, vit / (2 * ech));
    gp.position.set(x, y, z); gp.rotation.y = -f;

    // Corps
    const souffle = Math.sin(t * 2.2) * 0.05;
    corps.position.set((Math.random() - 0.5) * tremble, P.h + souffle + Math.sin(t * 17) * 0.06 * marche + (Math.random() - 0.5) * tremble, (Math.random() - 0.5) * tremble);
    corps.rotation.set(P.roulis + Math.sin(t * 9) * 0.03 * marche, 0, P.tang + Math.sin(t * 13) * 0.025 * marche);
    abdomen.rotation.set(Math.sin(t * 8) * 0.05 * marche, Math.sin(t * 6.5) * 0.07 * marche, -P.abd - souffle * 0.8);
    abdomen.scale.setScalar(1 + P.gonfle);
    crocG.rotation.set(P.croc * 0.5, 0, P.croc * 0.55 + Math.sin(t * 5) * 0.05); crocD.rotation.set(-P.croc * 0.5, 0, P.croc * 0.55 + Math.sin(t * 5 + 1) * 0.05);
    palpes.rotation.z = P.croc * 0.4 + Math.sin(t * 7) * 0.12;
    corps.updateMatrix(); inv.copy(corps.matrix).invert();

    // Pattes
    const c = Math.cos(f), s = Math.sin(f);
    const duree = petit ? 0.075 : Math.max(0.12, 0.24 - vit * 0.012);
    const enPas = [0, 0]; for (const p of pattes) if (p.t < 1) enPas[GROUPE[p.i]]++;
    for (const p of pattes) {
      const rx = p.repos[0], rz = p.repos[1];
      const bx = x + (rx * c - rz * s) * ech, bz = z + (rx * s + rz * c) * ech;     // pied au repos, dans le monde
      if (!p.pose || P.air > 0.5) { p.w.set(bx, 0, bz); p.t = 1; p.pose = true; }
      const ecart = Math.hypot(p.w.x - bx, p.w.z - bz), g = GROUPE[p.i];
      if (p.t >= 1 && ecart > seuil * ech * (vit > 0.2 ? 1 : 0.5) && (enPas[1 - g] === 0 || ecart > seuil * 2 * ech)) { p.t = 0; p.de.copy(p.w); enPas[g]++; }
      let leve = 0;
      if (p.t < 1) {
        p.t = Math.min(1, p.t + dt / duree);
        const a = duree * 1.1;                    // vise un peu devant pour ne pas traîner
        p.vers.set(bx + vx * a, 0, bz + vz * a);
        p.w.lerpVectors(p.de, p.vers, lisse(p.t)); leve = Math.sin(p.t * Math.PI) * (petit ? 0.9 : 0.75);
      }
      // Repère du modèle
      const dx = (p.w.x - x) / ech, dz = (p.w.z - z) / ech;
      v.set(dx * c + dz * s, leve, -dx * s + dz * c);
      const cs = Math.cos(p.ang), sn = Math.sin(p.ang);
      if (P.air > 0.01) { const e = lisse(P.air); v.x += (0.4 + cs * 2.9 - v.x) * e; v.y += (-0.3 + Math.sin(t * 9 + p.i) * 0.12 - v.y) * e; v.z += (sn * 2.9 - v.z) * e; }
      if (P.lev > 0.01 && p.i < 2) { const e = P.lev; v.x += (3.9 - v.x) * e; v.y += (3.6 + Math.sin(t * 16 + p.i * 2) * 0.25 - v.y) * e; v.z += (sn * 3.2 - v.z) * e; }
      if (P.rep > 0.01) { const e = lisse(P.rep), y0 = P.h - 0.9 * Math.cos(P.roulis); v.x += (0.4 + cs * 1.3 - v.x) * e; v.y += (y0 - v.y) * e; v.z += (sn * 1.3 - v.z) * e; }
      v.applyMatrix4(inv);
      // Cinématique inverse à deux segments, genou vers le haut
      const hx = v.x - p.femur.position.x, hy = v.y - p.femur.position.y, hz = v.z - p.femur.position.z;
      const h = Math.hypot(hx, hz), L = Math.max(TIBIA - FEMUR + 0.15, Math.min(FEMUR + TIBIA - 0.02, Math.hypot(h, hy)));
      const haut = Math.acos(Math.max(-1, Math.min(1, (FEMUR * FEMUR + L * L - TIBIA * TIBIA) / (2 * FEMUR * L))));
      const genou = Math.acos(Math.max(-1, Math.min(1, (FEMUR * FEMUR + TIBIA * TIBIA - L * L) / (2 * FEMUR * TIBIA))));
      p.femur.rotation.set(0, Math.atan2(-hz, hx), Math.atan2(hy, h) + haut);
      p.tibia.rotation.z = genou - Math.PI;
    }
  }

  // Position (monde) de la bouche, d'où partent les crachats
  const bouche = new T3.Vector3();
  return {
    gp, maj, peau, yeux, posture: P,
    bouche() { corps.updateMatrixWorld(true); return bouche.set(2.3, -0.2, 0).applyMatrix4(corps.matrixWorld); },
    liberer() { peau.dispose(); yeux.dispose(); m.skeleton.dispose(); },
  };
}

// ---------- Matriarche : posture selon l'état du serveur ----------
const POSTURES = {
  walk: {},
  entree: { air: 1, tang: -0.9, h: 1.9 },
  oeufs: { h: 1.35, tang: -0.3, abd: 0.95, croc: 0.3 },
  jets: { h: 1.9, tang: 0.42, abd: -0.15, croc: 1, lev: 1 },
  tir: { h: 1.9, tang: 0.36, abd: -0.15, croc: 1, lev: 0.9 },
  toile: { h: 2.0, tang: 0.5, abd: -0.2, croc: 1, lev: 0.75 },
  poison: { h: 1.5, tang: 0.3, abd: 0.5, croc: 1, lev: 0.4 },
  accroupi: { h: 0.85, tang: 0.12, abd: 0.1 },
  monte: { air: 1, tang: 0.5, h: 1.9 },
  plafond: { air: 1, h: 1.9 },
  chute: { air: 1, tang: -0.45, croc: 1, h: 1.9 },
  rec: { h: 1.45 },
  cri: { h: 2.25, tang: 0.6, abd: -0.25, croc: 1, lev: 1 },
  mort: { h: 0.8, tang: -0.12, abd: -0.15, rep: 0.75 },
};

/** b : boss envoyé par le serveur ; x, y, z : position 3D ; av : avancement de l'état (0 → 1) */
export function majMatriarche(A, dt, b, x, y, z, av, t) {
  const st = b.d > 0 ? 'mort' : b.st, cible = { ...(POSTURES[st] || POSTURES.walk) };
  let vif = 11, tremble = 0;
  if (st === 'oeufs') { cible.gonfle = 0.05 + 0.13 * av * (0.6 + 0.4 * Math.sin(t * 22)); tremble = 0.05 * av; }
  if (st === 'cri') { cible.croc = 0.7 + 0.3 * Math.sin(t * 34); tremble = 0.1 * Math.sin(Math.min(1, av * 1.1) * Math.PI); }
  if (st === 'poison') cible.gonfle = 0.08 * av;
  if (st === 'accroupi') { vif = 16; tremble = 0.07 * av; }
  if (st === 'monte' || st === 'chute') vif = 26;
  if (st === 'tir') cible.tang += 0.16 * Math.sin(av * Math.PI);
  if (st === 'rec' && av < 0.35 && A.posture.air > 0.2) { cible.h = 0.75; vif = 30; }
  if (st === 'mort') vif = 3.5;
  A.maj(dt, x, y, z, b.f, cible, vif, tremble);
}

/** Petite araignée : m envoyé par le serveur */
export function majPetite(A, dt, m, x, z) {
  A.maj(dt, x, 0, z, m.f, m.at > 0 ? { tang: 0.35, lev: 0.7, croc: 1, h: 1.6 } : { h: 1.6 }, 18);
}

/** Mort d'une petite araignée : elle bascule sur le dos et ses pattes se recroquevillent */
export function majMorte(A, dt, x, z, f, age) {
  A.maj(dt, x, Math.sin(Math.min(1, age / 0.35) * Math.PI) * 0.7, z, f, { roulis: Math.PI, h: 1.5, rep: 1 }, 9);
}
