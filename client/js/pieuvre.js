// L'Engloutisseuse, boss du niveau 3 : une pieuvre géante et ses tentacules, construites et animées en code.
//
// Une tentacule est un tube dont la forme est recalculée à chaque image : on décrit son angle le long de sa longueur
// (dressée, à plat, enroulée), chaque angle rejoint sa cible en douceur, puis on déroule la courbe depuis la base.
// Repère du corps : il regarde +X, sa droite est +Z, Y vers le haut, la surface de l'eau est à y = 0.

import * as T3 from 'three';
import { Forme, graine, couleur } from './formes.js';

const U = 20;
const C = { peau: 0x93303c, peau2: 0x6c1f38, peau3: 0xb04840, tache: 0xe09058, clair: 0xe8b898, ventouse: 0xf4dcc0, noir: 0x08060a, bernacle: 0xb8b09a, os: 0xcfc6ac, rouille: 0x6a4630 };
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lisse = (v, a = 0, b = 1) => { const k = cl((v - a) / (b - a)); return k * k * (3 - 2 * k); };

// ---------- tentacule ----------
const N = 24, COTES = 8, VENT = 14;      // anneaux, côtés du tube, paires de ventouses
let teintes = null, indices = null;

function preparer() {
  const al = graine(91), col = [], idx = [], mets = (c, k = 1) => col.push(c.r * k, c.g * k, c.b * k);
  const p = [C.peau, C.peau2, C.peau3, C.tache, C.clair, C.ventouse].map(couleur);
  for (let i = 0; i <= N; i++) for (let c = 0; c < COTES; c++) {
    const dessous = c === 0 || c === 1 || c === COTES - 1, q = al();
    mets(dessous ? p[4] : q < 0.13 && i > 2 ? p[3] : q < 0.45 ? p[1] : q < 0.8 ? p[0] : p[2], dessous ? 0.8 : 0.88 + al() * 0.24);
  }
  for (let i = 0; i < N; i++) for (let c = 0; c < COTES; c++) { const a = i * COTES + c, b = i * COTES + (c + 1) % COTES; idx.push(a, b, a + COTES, b, b + COTES, a + COTES); }
  // Ventouses : petits cônes ouverts, deux rangées sous la tentacule
  let v = (N + 1) * COTES;
  for (let i = 0; i < VENT * 2; i++) { mets(p[1], 0.6); for (let k = 0; k < 6; k++) { mets(p[5]); idx.push(v, v + 1 + k, v + 1 + (k + 1) % 6); } v += 7; }
  teintes = new T3.Float32BufferAttribute(col, 3); indices = idx;
}

const _t = new T3.Vector3(), _d = new T3.Vector3(), _s = new T3.Vector3();

/** Tube à ventouses. poser(pts, rayon, dx, dz) : pts = N + 1 points à la suite, rayon(u), (dx, dz) côté des ventouses à la base */
function creerTube(matiere) {
  if (!teintes) preparer();
  const g = new T3.BufferGeometry(), pos = new T3.BufferAttribute(new Float32Array(teintes.count * 3), 3); pos.setUsage(T3.DynamicDrawUsage);
  g.setAttribute('position', pos); g.setAttribute('color', teintes); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(teintes.count * 3).fill(0.577), 3)); g.setIndex(indices);
  const m = new T3.Mesh(g, matiere); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  const tan = new Float32Array((N + 1) * 3), sous = new Float32Array((N + 1) * 3), cote = new Float32Array((N + 1) * 3);
  function poser(pts, rayon, dx, dz) {
    const o = pos.array; let v = 0;
    _d.set(dx, 0, dz);
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(N, i + 1) * 3, r = rayon(i / N);
      _t.set(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]);
      if (_t.lengthSq() < 1e-9) _t.set(0, 1, 0); _t.normalize();
      // Le dessous suit la courbe d'un anneau au suivant : les ventouses restent toujours du même côté
      _d.addScaledVector(_t, -_d.dot(_t)); if (_d.lengthSq() < 1e-6) _d.set(-_t.y, _t.x, 0.01); _d.normalize();
      _s.crossVectors(_t, _d);
      _t.toArray(tan, i * 3); _d.toArray(sous, i * 3); _s.toArray(cote, i * 3);
      for (let c = 0; c < COTES; c++) {
        const an = c / COTES * Math.PI * 2, x = Math.cos(an) * r * (c === 0 ? 0.8 : 1), y = Math.sin(an) * r;
        o[v++] = pts[i * 3] + _d.x * x + _s.x * y; o[v++] = pts[i * 3 + 1] + _d.y * x + _s.y * y; o[v++] = pts[i * 3 + 2] + _d.z * x + _s.z * y;
      }
    }
    for (let q = 0; q < VENT * 2; q++) {
      const u = 0.12 + 0.82 * ((q >> 1) + 0.5) / VENT, i = Math.min(N - 1, u * N | 0), k = u * N - i, r = rayon(u), e = r * 0.36, an = q & 1 ? 0.5 : -0.5, A = i * 3, B = A + 3, ca = Math.cos(an), sa = Math.sin(an);
      const px = pts[A] + (pts[B] - pts[A]) * k, py = pts[A + 1] + (pts[B + 1] - pts[A + 1]) * k, pz = pts[A + 2] + (pts[B + 2] - pts[A + 2]) * k;
      const nx = sous[A] * ca + cote[A] * sa, ny = sous[A + 1] * ca + cote[A + 1] * sa, nz = sous[A + 2] * ca + cote[A + 2] * sa;
      const wx = -sous[A] * sa + cote[A] * ca, wy = -sous[A + 1] * sa + cote[A + 1] * ca, wz = -sous[A + 2] * sa + cote[A + 2] * ca;
      o[v++] = px + nx * r * 0.8; o[v++] = py + ny * r * 0.8; o[v++] = pz + nz * r * 0.8;
      for (let c = 0; c < 6; c++) { const w = c / 6 * Math.PI * 2, x = Math.cos(w) * e, y = Math.sin(w) * e, h = r * 1.06; o[v++] = px + nx * h + tan[A] * x + wx * y; o[v++] = py + ny * h + tan[A + 1] * x + wy * y; o[v++] = pz + nz * h + tan[A + 2] * x + wz * y; }
    }
    pos.needsUpdate = true;
  }
  return { m, poser, liberer() { g.dispose(); } };
}

const matierePeau = () => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.38, metalness: 0, side: T3.DoubleSide }); m.color.setScalar(1.5); return m; };

/** Bras animé par ses angles : elev (π/2 vers le haut, 0 à plat) et lacet (écart de direction), le long de la tentacule */
function creerBras(matiere) {
  const tube = creerTube(matiere), pts = new Float32Array((N + 1) * 3), el = new Float32Array(N + 1).fill(Math.PI / 2), la = new Float32Array(N + 1), boucle = new Float32Array((N + 1) * 3);
  let L = 0;
  return {
    ...tube, pts,
    /**
     * @param cible (u) → [élévation, lacet] ; longueur visée (unités 3D) ; vif : vitesse de transition ; sol : hauteur minimale
     * @param enroule null, ou { x, y, z, k } : s'enroule autour de ce point (k : 0 → 1)
     */
    maj(dt, x, y, z, a, cible, longueur, vif, r0, sol = -9, enroule = null) {
      const k = 1 - Math.exp(-dt * vif); L += (longueur - L) * k;
      const ds = L / N, r = u => r0 * (0.06 + 0.94 * Math.pow(1 - u, 0.72)) * (1 + 0.12 * Math.exp(-u * 14));
      let px = x, py = y, pz = z;
      for (let i = 0; i <= N; i++) {
        const u = i / N, [e, l] = cible(u);
        el[i] += (e - el[i]) * k; la[i] += (l - la[i]) * k;
        if (i) { const c = Math.cos(el[i]); px += Math.cos(a + la[i]) * c * ds; py += Math.sin(el[i]) * ds; pz += Math.sin(a + la[i]) * c * ds; if (u > 0.1) py = Math.max(py, sol + r(u) * 0.8); }
        pts[i * 3] = px; pts[i * 3 + 1] = py; pts[i * 3 + 2] = pz;
      }
      if (enroule && enroule.k > 0) {
        // Deux tours autour de sa proie, des pieds à la poitrine : sa tête reste visible
        const E = enroule, a0 = Math.atan2(z - E.z, x - E.x);
        for (let i = 0; i <= N; i++) {
          const u = i / N, v = cl((u - 0.14) / 0.86), w = a0 + v * Math.PI * 4.2, R = (0.92 - v * 0.22) * (1 + 0.05 * Math.sin(E.t * 5 + u * 9)), h = v > 0 ? 0.2 + v * 1.25 : -1.2 + u / 0.14 * 1.4, m = E.k;
          boucle[0] = u < 0.14 ? x + (E.x + Math.cos(a0) * R - x) * (u / 0.14) : E.x + Math.cos(w) * R; boucle[1] = E.y + h; boucle[2] = u < 0.14 ? z + (E.z + Math.sin(a0) * R - z) * (u / 0.14) : E.z + Math.sin(w) * R;
          for (let c = 0; c < 3; c++) pts[i * 3 + c] += (boucle[c] - pts[i * 3 + c]) * m;
        }
      }
      tube.poser(pts, r, Math.cos(a), Math.sin(a));
    },
  };
}

/** Tentacule d'attaque. maj(dt, t, T, base, proie) : T envoyée par le serveur, base = hauteur de l'eau, proie = joueur tenu {x, y, z} */
export function creerTentacule() {
  const peau = matierePeau(), B = creerBras(peau), ph = Math.random() * 6;
  let enroule = 0;
  function maj(dt, t, T, x, z, base, proie, furie = 0) {
    const av = T.td > 0 ? cl(1 - T.t / T.td) : 1, L = T.l / U, s = Math.sin(t * 2.6 + ph), r0 = T.k === 'etreinte' ? 0.4 : T.la / U * 0.92;
    let cible, long, vif = 9, sol = -9, y = base - 1.3;
    if (T.k === 'balaye') {
      y = base - 0.4;
      if (T.st === 'leve') { long = L * lisse(av, 0, 0.5) * 0.9; cible = u => [u < 0.12 ? 1.2 : 0.55 - u * 0.3 + Math.sin(u * 5 + t * 5) * 0.12, T.s * (0.25 + u * 0.5)]; }      // elle s'arme du côté opposé à sa course
      else { long = L; vif = 22; sol = 0; cible = u => [u < 0.1 ? 0.9 : u < 0.22 ? -0.35 : -0.05, -T.s * u * 0.16]; }
    } else if (T.k === 'etreinte') {
      if (T.st === 'remous') { long = 0; cible = () => [Math.PI / 2, 0]; }
      else { long = 5.5; vif = 13; cible = u => [Math.PI / 2 - lisse(u, 0.45, 1) * 3.4 + s * 0.25 * u, Math.sin(t * 3 + u * 3) * 0.5 * u]; }
    } else if (T.st === 'leve') {
      // Dressée : elle ondule en visant, puis se cabre en arrière quand sa direction est verrouillée
      const arme = T.v ? 1 : 0; long = Math.min(9.5, L * 0.8) * lisse(av, 0, 0.45); vif = T.v ? 12 : 8;
      cible = u => [Math.PI / 2 + (0.2 + arme * 0.42) * Math.sin(u * 2.6) + s * 0.1 * u - lisse(u, 0.6, 1) * (2.5 - arme * 1.3), Math.sin(t * 3.2 + ph + u * 4) * 0.22 * u * (1 - arme)];
    } else { long = L + 1.6; vif = T.st === 'abat' ? 30 : 34; sol = 0; cible = u => [u < 0.24 ? 1.45 - lisse(u, 0.02, 0.17) * 2.35 : -0.9 * (1 - lisse(u, 0.24, 0.3)), Math.sin(u * 7 + ph) * 0.05 + (T.st === 'pose' ? Math.sin(t * 9 + u * 8) * 0.05 * u : 0)]; }
    if (T.st === 'rentre') { long = 0.2; vif = 8; sol = -9; y = base - 1.3 - av * 3; }
    enroule += ((proie && T.st === 'serre' ? 1 : 0) - enroule) * Math.min(1, dt * 14);
    B.maj(dt, x, y, z, T.a, cible, long, vif, r0, sol, enroule > 0.01 && proie ? { ...proie, k: enroule, t } : null);
    B.m.visible = !(T.k === 'etreinte' && T.st === 'remous');
    // Blessée, elle pâlit ; touchée, elle s'éclaire
    peau.color.setRGB(1.5 + (1 - T.hp) * 0.5 + furie * 0.25, 1.5 + (1 - T.hp) * 0.7, 1.5 + (1 - T.hp) * 0.7);
    peau.emissive.setHex(T.hu ? 0x704038 : 0);
  }
  return { m: B.m, maj, pts: B.pts, liberer() { B.liberer(); peau.dispose(); } };
}

// ---------- corps ----------
const OS = { corps: 0, manteau: 1, paupiereG: 2, paupiereD: 3 };
function construire() {
  const f = new Forme(graine(55), 0.12), al = graine(56);
  const peau = () => { const q = al(); return q < 0.1 ? C.tache : q < 0.42 ? C.peau2 : q < 0.82 ? C.peau : C.peau3; };
  const tour = (pts, n, teinte, o, vague = 0) => f.nappe(pts.map(([x, y, r, ex = 1], k) => Array.from({ length: n + 1 }, (_, a) => { const an = -(a % n) / n * Math.PI * 2, q = r * (1 + vague * (1 - k / pts.length) * Math.cos((a % n) / n * Math.PI * 16)); return [x + Math.cos(an) * q * ex, y, Math.sin(an) * q]; })), teinte, o);
  // Jupe entre les bras, puis tête
  tour([[0, -1.6, 2.75], [0, -0.7, 2.5], [0, 0.1, 2.0], [0.05, 0.8, 1.62], [0.1, 1.5, 1.45], [0.1, 2.1, 1.4], [0.05, 2.6, 1.15], [0, 2.9, 0.6], [0, 3.0, 0.01]], 24, (x, y) => (y < 0.2 && al() < 0.25 ? C.tache : peau()), {}, 0.13);
  // Yeux dorés à pupille horizontale, sous d'épaisses arcades
  for (const s of [-1, 1]) {
    f.boule([0.92, 2.05, 0.92 * s], 0.62, [1, 1, 1], C.peau2, { bosse: 0.05 });
    f.boule([1.16, 2.16, 1.14 * s], 0.46, [1, 1, 1], 0xffffff, { mat: 1, detail: 2 });
    f.boule([1.47, 2.24, 1.42 * s], 0.2, [0.6, 0.55, 1.35], C.noir, { ry: -0.75 * s, detail: 1 });
    f.boule([-0.12, 0.2, 0], 0.55, [1.05, 0.5, 1.1], C.peau, { os: s < 0 ? OS.paupiereG : OS.paupiereD, bosse: 0.06 });
    f.chaine([[0.6, 2.75, 0.75 * s, 0.24], [0.75, 3.2, 1.0 * s, 0.15], [0.6, 3.65, 1.25 * s, 0.01]], [C.peau2, C.tache], { cotes: 6 });      // cornes de chair
  }
  // Siphon par où sort l'encre
  f.chaine([[0.9, 0.95, 0, 0.5], [1.6, 0.95, 0, 0.42], [2.05, 1.05, 0, 0.46]], [C.peau2, C.clair], { cotes: 9, ouvert: true }); f.boule([1.9, 1.03, 0], 0.36, [0.4, 1, 1], C.noir, { detail: 1 });
  // Manteau : grand sac penché en arrière
  const o = { os: OS.manteau }, axe = [[0, 0, 1.15], [-0.35, 0.45, 1.65], [-0.8, 1.0, 1.98], [-1.35, 1.6, 2.08], [-1.95, 2.2, 1.92], [-2.5, 2.7, 1.5], [-2.95, 3.1, 0.9], [-3.2, 3.32, 0.02]], n = 20;
  const incl = -0.72, ci = Math.cos(incl), si = Math.sin(incl);      // les anneaux sont perpendiculaires à l'axe du manteau
  const anneau = ([x, y, r], k) => Array.from({ length: n + 1 }, (_, a) => { const an = -(a % n) / n * Math.PI * 2, b = 1 + 0.05 * Math.sin((a % n) * 2.6 + k * 1.7), u = Math.cos(an) * r * b; return [x + u * ci * 0.95, y - u * si * 0.95, Math.sin(an) * r * b]; });
  f.nappe(axe.map(anneau), (x, y, z) => { const q = al(); return Math.abs(z) < 0.45 && x > y * -0.6 ? (q < 0.4 ? C.tache : C.peau3) : q < 0.12 ? C.tache : peau(); }, o);
  // Crête, verrues, bernacles, et ce qu'elle a englouti : crânes et chaînes
  for (let k = 1; k < 7; k++) { const [x, y, r] = axe[k]; for (const w of [-0.5, 0, 0.5]) { const p = [x + Math.cos(w) * r * ci, y - Math.cos(w) * r * si, Math.sin(w) * r]; f.chaine([[p[0] - 0.05, p[1] - 0.05, p[2], 0.17], [p[0] + 0.24, p[1] + 0.28, p[2] * 1.12, 0.1], [p[0] + 0.25, p[1] + 0.62, p[2] * 1.2, 0.01]], [C.peau2, C.tache], { ...o, cotes: 5 }); } }
  for (let i = 0; i < 26; i++) {
    const k = 1 + (al() * 5 | 0), [x, y, r] = axe[k], w = al.entre(0.8, 5.5), p = [x + Math.cos(w) * r * ci * 0.95, y - Math.cos(w) * r * si * 0.95, Math.sin(w) * r];
    f.boule(p, al.entre(0.12, 0.24), [1, 1, 1], i % 3 ? C.bernacle : C.tache, { ...o, detail: 0 });
  }
  for (let i = 0; i < 22; i++) { const w = i / 22 * 6.283, r = 2.02; f.boule([-1.0 + Math.cos(w) * r * ci, 1.22 - Math.cos(w) * r * si, Math.sin(w) * r * 1.02], 0.14, [1.25, 0.7, 0.9], C.rouille, { ...o, detail: 0, ry: w }); }
  for (const [a, y] of [[0.75, 0.25], [-0.6, 0.35], [2.4, 0.3], [3.9, 0.2], [1.6, 0.55]]) { const r = 1.95 - y * 0.35, x = Math.cos(a) * r, z = Math.sin(a) * r; f.boule([x, y, z], 0.27, [1, 1.05, 0.95], C.os, { ry: -a }); for (const q of [-0.09, 0.09]) f.boule([x + Math.cos(a) * 0.22 - Math.sin(a) * q, y + 0.03, z + Math.sin(a) * 0.22 + Math.cos(a) * q], 0.075, [1, 1, 1], C.noir, { detail: 0 }); }
  return f.finir(true);
}

// Posture : h hauteur, tang tangage (+ = en arrière), gonfle manteau gonflé, ecrase corps tassé, ferme paupières baissées,
// bras : angle des bras (0 posés sur la margelle, 1 dressés, -1 plongés dans l'eau), long : longueur des bras
const REPOS = { h: 0, tang: 0, gonfle: 0, ecrase: 0, ferme: 0.25, bras: 0, long: 5.6 };
const POSTURES = {
  entree: { bras: 1, long: 6.4, tang: 0.15 }, guette: {}, frappe: { tang: 0.22, bras: -0.6, long: 3.6, ferme: 0.45 }, balaye: { h: -0.5, ecrase: 0.16, bras: 0.2, long: 4.4, ferme: 0.5 },
  etreinte: { h: -0.7, bras: -1, long: 2.6, ferme: 0.6 }, encre: { gonfle: 0.34, tang: 0.4, ferme: 0.7, bras: 0.25 }, crache: { gonfle: -0.14, tang: -0.28, ferme: 0.1 },
  plonge: { bras: 1, long: 6.2, tang: 0.3, gonfle: -0.12 }, sous: { bras: 1, long: 6.2 }, rec: { tang: -0.08, h: -0.25, ferme: 0.55 }, cri: { h: 0.5, tang: 0.35, gonfle: 0.22, bras: 1, long: 7, ferme: 0 },
  mort: { h: -0.5, tang: -0.35, ecrase: 0.3, gonfle: -0.2, ferme: 1, bras: -0.15, long: 5 },
};

export function creerPieuvre() {
  const gp = new T3.Group(), peau = matierePeau(); peau.skinning = true;
  const peauBras = matierePeau(), yeux = new T3.MeshBasicMaterial({ color: 0xffc040, skinning: true, toneMapped: false });
  const os = Array.from({ length: 4 }, () => new T3.Bone()), [corps, manteau, pG, pD] = os;
  corps.add(manteau, pG, pD); manteau.position.set(-0.05, 2.15, 0); pG.position.set(1.1, 2.4, -1.06); pD.position.set(1.1, 2.4, 1.06);
  const m = new T3.SkinnedMesh(construire(), [peau, yeux]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(corps);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4());
  const pivot = new T3.Group(); pivot.add(m); gp.add(pivot);
  const bras = Array.from({ length: 8 }, (_, i) => { const b = creerBras(peauBras); gp.add(b.m); return { b, a: (i + 0.5) / 8 * Math.PI * 2, p: i * 1.7 }; });
  const P = { ...REPOS };
  let pale = 0;

  /** b : boss envoyé par le serveur ; (x, z) sa place, eau : hauteur de la surface, av : avancement de l'état, furie 0 → 1 */
  function maj(dt, t, b, x, z, eau, av, furie) {
    const mort = b.d > 0, st = mort ? 'mort' : b.st, cible = { ...REPOS, ...(POSTURES[st] || {}) };
    const k = 1 - Math.exp(-dt * (st === 'crache' ? 26 : st === 'mort' ? 3 : 9)); for (const c in REPOS) P[c] += (cible[c] - P[c]) * k;
    const prof = b.z / 100 * 7.5 + (mort && b.d < 1.3 ? (1 - b.d / 1.3) * 7.5 : 0), y = eau - prof;
    const tr = st === 'cri' ? 0.12 : st === 'encre' ? 0.05 * av : 0, r = () => (Math.random() - 0.5) * tr;
    gp.visible = prof < 7.4;
    pivot.position.set(x + r(), y + P.h + Math.sin(t * 1.5) * 0.12, z + r()); pivot.rotation.set(0, -b.f, 0);
    corps.rotation.set(Math.sin(t * 1.1) * 0.04, 0, P.tang + Math.sin(t * 1.5 + 1) * 0.03); corps.scale.set(1 + P.ecrase * 0.4, 1 - P.ecrase, 1 + P.ecrase * 0.4);
    const souffle = Math.sin(t * (2 + furie * 2.4)) * 0.045, g = 1 + P.gonfle + souffle; manteau.scale.set(g, 1 + P.gonfle * 0.8 + souffle * 0.6, g); manteau.rotation.z = P.tang * 0.4 + Math.sin(t * 1.3) * 0.05;
    pG.rotation.z = pD.rotation.z = 0.35 - P.ferme * 0.95; pG.position.y = pD.position.y = 2.6 - P.ferme * 0.34;
    // Couleur : elle rougit en furie, se fonce quand elle prépare une attaque, pâlit en mourant
    pale += ((mort ? 1 : 0) - pale) * Math.min(1, dt * 1.6);
    const bat = furie * (0.25 + 0.2 * Math.sin(t * 7));
    for (const q of [peau, peauBras]) { q.color.setRGB(1.5 + bat + pale * 0.3, 1.5 - furie * 0.3 + pale * 0.9, 1.5 - furie * 0.25 + pale * 1.1); q.emissive.setHex(b.hu ? 0x5a2c28 : b.ra && !mort ? 0x4a2a80 : b.le ? 0x203860 : 0); }
    yeux.color.setHex(mort ? 0x3a3428 : 0xffc040); if (!mort && furie > 0) yeux.color.lerp(ROUGE, furie * 0.85);
    for (const { b: q, a, p } of bras) {
      const an = a - b.f * 0, w = t * 1.3 + p, c = Math.cos(an), s = Math.sin(an);
      const pose = P.bras >= 0
        ? u => [(1 - P.bras) * (u < 0.24 ? 1.25 : u < 0.55 ? -0.35 : 0.15 + lisse(u, 0.7, 1) * (1.6 + Math.sin(w) * 0.6)) + P.bras * (1.35 - u * 0.5 + Math.sin(t * 5 + p + u * 3) * 0.2), Math.sin(w + u * 4.5) * (0.35 + u * 0.7)]
        : u => [u < 0.24 ? 1.25 : -0.35 + P.bras * 1.1, Math.sin(w + u * 4) * 0.5 * u];
      q.maj(dt, x + c * 1.7, y - 1.1, z + s * 1.7, an, pose, P.long * (1 - 0.12 * Math.sin(p * 3)), 7, 0.62, eau - prof + 0.02 > eau - 1 ? eau - 0.25 : -9);
    }
  }
  return { gp, maj, peau, liberer() { peau.dispose(); peauBras.dispose(); yeux.dispose(); m.skeleton.dispose(); for (const { b } of bras) b.liberer(); } };
}
const ROUGE = new T3.Color(0xff2a10);
