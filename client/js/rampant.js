// Boss du niveau 7 : le Rampant, et ses rejetons (le même, en petit). Un géant décharné qui court à quatre pattes ; la peau a repoussé sur ses yeux.
// Quand il a avalé la torche, il se retourne et court le ventre vers le ciel : la flamme luit à travers.
//
// Tout est rigide : un corps et une tête par posture, et quatre membres en deux morceaux. Les mains sont plantées au sol ; chaque membre se plie
// pour suivre (voir membre()), et fait un pas quand le corps s'est trop éloigné. Les coups se font en déplaçant la main visée.

import * as T3 from 'three';
import { Bete, mix } from './bete.js';
import { couleur, graine } from './formes.js';
import { luisant } from './noir.js';

const TOUR = Math.PI * 2, V = (x, y, z) => new T3.Vector3(x, y, z);
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lisse = k => { k = cl(k, 0, 1); return k * k * (3 - 2 * k); };
const C = { peau: 0xa0a6a4, peau2: 0x7e8686, peau3: 0xb2b6b0, veine: 0x7d8896, bouche: 0x3a0c14, gencive: 0x3a2526, dent: 0xd8ccae, cheveu: 0x1d1b24, cheveu2: 0x2b2833, ongle: 0x2c2620, cote: 0x9aa09c };
const DOIGTS = [[-0.95, 0.75], [-0.4, 1.25], [-0.05, 1.4], [0.3, 1.25], [0.7, 1.0]], ORTEILS = [[-0.45, 0.62], [-0.15, 0.7], [0.15, 0.66], [0.42, 0.55]];
const L = { bras: [2.15, 4.3], jambe: [2.25, 3.75] };      // longueurs : épaule-coude, coude-main
// Attaches des membres et place de leurs mains au repos (avant droit, avant gauche, arrière droit, arrière gauche), sur le ventre puis sur le dos
const POSTURES = [
  { att: [[0.9, 2.75, 1.15], [0.8, 2.75, -1.15], [-2.6, 2.2, 0.5], [-2.6, 2.2, -0.5]], pose: [[3.9, 0, 2.6], [3.0, 0, -3.1], [-3.0, 0, 2.7], [-4.1, 0, -2.2]] },
  { att: [[1.1, 2.6, 1.15], [1.1, 2.6, -1.15], [-2.4, 1.95, 0.6], [-2.4, 1.95, -0.6]], pose: [[3.1, 0, 3.3], [2.2, 0, -3.3], [-3.7, 0, 2.5], [-4.4, 0, -2.5]] },
];
const COU = [[2.55, 2.42, 0], [2.95, 1.9, 0]];

// ---------- formes (faites une fois, partagées) ----------
let F = null;
function formes() {
  if (F) return F;
  const faire = (n, dessin) => { const f = new Bete(n, 0.07); dessin(f); return f.finir(); };
  const bosses = (x, y, z, u, a) => (Math.abs(a) > 2.2 ? C.peau3 : Math.abs(a) < 0.35 ? C.peau2 : C.peau);
  const crane = f => {
    f.tube([[-0.25, -0.1, 0, 0.34], [0.1, 0.0, 0, 0.36], [0.5, 0.1, 0, 0.4]], C.peau, { n: 4, cotes: 8 });
    f.sous([0.55, 0.12, 0], [0.12, 0, 0.12], () => {
      f.crane([0.02, 0.18, 0], 1, [1.06, 0.95, 0.82], [[[0.85, 0.2, 0.42], 0.42, 0.3], [[0.85, 0.2, -0.42], 0.42, 0.3], [[1, -0.18, 0.05], 0.1, 0.12], [[1, -0.18, -0.05], 0.1, 0.12]], (q, x, y) => (q > 0.04 ? mix(C.peau2, 0x4c5052, q * 1.25) : y > 0.5 ? C.peau2 : C.peau));
      for (const s of [-1, 1]) f.boule([0.55, -0.12, 0.52 * s], 0.24, [1, 0.6, 0.7], C.peau, { detail: 1 });
      f.tube([[0.6, -0.14, -0.42, 0.08], [0.98, -0.12, -0.2, 0.09], [0.98, -0.12, 0.2, 0.09], [0.6, -0.14, 0.42, 0.08]], C.gencive, { n: 6, cotes: 5 });
      for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5, c = Math.cos(a), s = Math.sin(a), l = 0.24 + (i * 5 % 3) * 0.08; f.tige([0.58 + c * 0.42, -0.16, s * 0.42], [0.6 + c * 0.38, -0.18 - l, s * 0.38], 0.055, 0.02, C.dent, { mat: 2, cotes: 4 }); }
    });
  };
  // Mâchoire décrochée : elle s'étire vers le bas quand il ouvre la gueule (origine : l'articulation)
  const machoire = f => {
    const h = 0.8; f.boule([0.62, -0.06 - h * 0.5, 0], 1, [0.42, h * 0.62, 0.42], C.bouche, { detail: 2 });
    for (const s of [-1, 1]) f.tube([[0.45, 0.04, 0.52 * s, 0.13], [0.42, -0.06 - h * 0.55, 0.52 * s, 0.1], [0.72, -0.11 - h, 0.3 * s, 0.13], [0.86, -0.14 - h, 0, 0.14]], C.peau, { n: 8, cotes: 6 });
    f.boule([0.68, -0.18 - h, 0], 0.32, [1, 0.5, 1.05], C.peau, { detail: 2 });
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5, c = Math.cos(a), s = Math.sin(a), l = 0.24 + (i * 5 % 3) * 0.08; f.tige([0.52 + c * 0.38, -0.04 - h, s * 0.38], [0.56 + c * 0.36, -0.06 - h + l, s * 0.35], 0.05, 0.02, C.dent, { mat: 2, cotes: 4 }); }
  };
  const cheveux = f => {
    const al = graine(17), c = [0.55, 0.3, 0], r = 0.95;
    for (let i = 0; i < 46; i++) { const a = al.entre(1.0, TOUR - 1.0), e = al.entre(0.1, 1.0), x = c[0] - 0.15 + Math.cos(a) * r * Math.sin(e) * 1.1, z = c[2] + Math.sin(a) * r * 0.95 * Math.sin(e), y = c[1] + r * Math.cos(e) * 0.95, x1 = c[0] - 0.2 + Math.cos(a) * r * 1.2, z1 = c[2] + Math.sin(a) * r * 1.12, yb = c[1] - 2.2 * al.entre(0.55, 1); f.tube([[x, y, z, 0.1], [(x + x1) / 2 + Math.cos(a) * 0.1, c[1] + r * 0.45, (z + z1) / 2 + Math.sin(a) * 0.12, 0.1], [x1, (c[1] + yb) / 2, z1, 0.07], [x1 + al.entre(-0.2, 0.1), yb, z1 + al.entre(-0.15, 0.15), 0.01]], i % 3 ? C.cheveu : C.cheveu2, { n: 6, cotes: 4 }); }
  };
  const corps1 = f => {
    f.tube([[-3.0, 1.9, 0, 0.4], [-2.5, 2.3, 0, 0.72, 0.55], [-1.6, 2.95, 0, 0.55, 0.46], [-0.6, 3.25, 0, 0.92, 0.72], [0.4, 3.05, 0, 1.18, 0.88], [1.1, 2.7, 0, 0.95, 0.68], [1.6, 2.45, 0, 0.42]], bosses, { n: 20, cotes: 12 });
    for (let i = 0; i < 11; i++) { const u = i / 10, x = -2.7 + u * 4.0, y = 2.33 + Math.sin(u * 2.35 + 0.35) * 1.62; f.boule([x, y - (u < 0.15 ? 0.1 : 0), 0], 0.21, [0.8, 0.9, 0.8], C.peau3, { detail: 1 }); f.griffe([x, y + 0.1, 0], [x - 0.16, y + 0.38, 0], 0.1, C.peau2, { mat: 0, courbe: [0, 0, 0] }); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 0.85 - i * 0.34, k = [0.92, 1.05, 1.08, 1.02, 0.92, 0.78][i], y = [2.85, 3.02, 3.12, 3.18, 3.18, 3.1][i]; f.tube(Array.from({ length: 6 }, (_, j) => { const a = 0.45 + j / 5 * 1.9; return [x - j * 0.05, y + Math.cos(a) * 0.86 * k, Math.sin(a) * 1.17 * k * s, 0.085]; }), C.cote, { n: 8, cotes: 5 }); }
    for (const s of [-1, 1]) f.boule([0.35, 3.62, 0.62 * s], 0.5, [1.0, 0.42, 0.62], C.peau3, { detail: 2, rx: 0.5 * s, rz: -0.35 });
    f.tube([[1.4, 2.5, 0, 0.42], [2.0, 2.35, 0, 0.34], [2.65, 2.42, 0, 0.34]], C.peau, { n: 5, cotes: 8 });
  };
  // Sur le dos : le ventre gonflé est offert au ciel, la cage thoracique s'est ouverte de chaque côté
  const corps2 = f => {
    f.tube([[-2.9, 1.75, 0, 0.42], [-2.3, 1.95, 0, 0.85, 0.62], [-1.2, 2.0, 0, 1.25, 0.6], [0.2, 2.35, 0, 1.25, 0.7], [1.0, 2.75, 0, 1.2, 0.82], [1.6, 2.6, 0, 0.75, 0.6], [2.0, 2.35, 0, 0.4]], C.peau, { n: 18, cotes: 12 });
    f.boule([-0.75, 3.0, 0], 1, [1.72, 1.5, 1.62], (x, y, z) => mix(0xffb850, 0xd2441a, Math.hypot(x, y * 0.6 - 0.2, z) * 0.95), { detail: 3, mat: 3, bosse: 0.02, os: 1 }); f.boule([-0.85, 4.48, 0], 0.13, [1.2, 0.6, 1.2], 0x7a2c1c, { detail: 1, os: 1 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = 1.2 - i * 0.44, m = i / 5; f.tube([[x, 2.5, 1.2 * s, 0.14], [x - 0.1, 3.2 + m * 0.2, (1.42 + 0.35 * Math.sin(m * 3.1)) * s, 0.13], [x - 0.15, 3.85 + 0.35 * Math.sin(m * 2.6), (0.98 + 0.3 * m) * s, 0.1], [x - 0.12, 4.0 + 0.62 * Math.sin(m * 2.6), (0.42 + 0.34 * m) * s, 0.03]], 0x7c4038, { n: 10, cotes: 5, os: 1 }); }
    f.tube([[1.85, 2.45, 0, 0.42], [2.5, 2.25, 0, 0.34], [3.0, 1.9, 0, 0.34]], C.peau, { n: 5, cotes: 8 });
  };
  // Membres couchés sur +X, de l'attache (0) au bout
  const haut = (l, r) => f => { f.boule([0, 0, 0], r * 1.22, [1, 0.95, 1], C.peau, { detail: 2 }); f.tube([[0, 0, 0, r], [l * 0.42, 0, 0, r * 0.9], [l, 0, 0, r * 0.57]], C.peau, { n: 7, cotes: 8 }); f.boule([l, 0, 0], r * 0.68, [1.1, 1, 1], C.peau3, { detail: 1 }); };
  const bas = (l, r) => f => f.tube([[0, 0, 0, r], [l * 0.35, 0, 0, r * 1.36], [l * 0.8, 0, 0, r * 0.82], [l, 0, 0, r * 0.78]], (x, y, z, u, q) => (Math.abs(q) < 0.4 ? C.veine : C.peau), { n: 10, cotes: 8 });
  F = {
    corps: [corps1, corps2].map((d, i) => faire(703 + i, d)), crane: faire(705, crane), machoire: faire(706, machoire), cheveux: faire(707, cheveux),
    bras: [haut(L.bras[0], 0.42), bas(L.bras[1], 0.24)].map((d, i) => faire(710 + i, d)), jambe: [haut(L.jambe[0], 0.5), bas(L.jambe[1], 0.26)].map((d, i) => faire(712 + i, d)),
    main: [1, -1].map(s => faire(714 + s, f => f.main([0, 0.3, 0], 0, 0.42, C.peau, C.ongle, DOIGTS.map(([a, l]) => [a * s, l])))), pied: faire(716, f => f.main([0, 0.32, 0], 0, 0.4, C.peau2, C.ongle, ORTEILS)),
  };
  // La peau proche du ventre s'embrase de l'intérieur
  const p = F.corps[1].attributes.position, col = new Float32Array(p.count * 3), R = [0xb01c04, 0xff6a10, 0xffd070].map(couleur), al = graine(5);
  for (let i = 0; i < p.count; i += 3) {
    let w = 1 - Math.hypot((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 + 0.75, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 - 2.6, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3) / 3;
    w = cl(w * 0.6 * (0.9 + al() * 0.2), 0, 1); if (!w) continue;
    const t = R[0].clone().lerp(R[1], Math.min(1, w * 2)); if (w > 0.5) t.lerp(R[2], w * 2 - 1); t.multiplyScalar(w ** 0.9 * 1.1);
    for (let k = 0; k < 3; k++) col.set([t.r, t.g, t.b], (i + k) * 3);
  }
  F.lueur = new T3.BufferGeometry(); F.lueur.setAttribute('position', p); F.lueur.setAttribute('color', new T3.BufferAttribute(col, 3));
  return F;
}

let flammeG = null;
const flammeM = [[0xff5a10, 0.85], [0xffc050, 0.95], [0xfff0c0, 1]].map(([c, o]) => luisant(new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false, toneMapped: false })));
/** Flamme en trois cônes, d'une hauteur d'environ 1 ; on l'agrandit et on la couche par son groupe */
export function creerFlamme() {
  if (!flammeG) { flammeG = new T3.ConeGeometry(0.32, 1, 6, 1, true); flammeG.translate(0, 0.42, 0); }
  const g = new T3.Group();
  [1, 0.62, 0.32].forEach((k, i) => { const m = new T3.Mesh(flammeG, flammeM[i]); m.scale.set(k, k * 1.05, k); m.rotation.y = k * 3; m.renderOrder = 6; g.add(m); });
  g.vaciller = (t, n = 0) => g.children.forEach((m, i) => { const k = [1, 0.62, 0.32][i]; m.scale.y = k * (1.05 + 0.2 * Math.sin(t * (17 + i * 6) + n) + 0.1 * Math.sin(t * 31 + n * 2 + i)); m.rotation.y = t * (2 + i) + n; });
  return g;
}

// ---------- la bête ----------
const X = V(1, 0, 0), _a = V(), _b = V(), _c = V(), _d = V(), _n = V(), _q = new T3.Quaternion();
/** @param ech échelle ; @param boss vrai pour le Rampant lui-même (lui seul se retourne) */
export function creerRampant(ech = 0.86, boss = true) {
  const G = formes(), gp = new T3.Group(), S = o => new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T3.DoubleSide, ...o });
  const peau = S({ roughness: 0.5 }), os = S({ roughness: 0.4 }), ventreM = luisant(new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.62, depthWrite: false, side: T3.DoubleSide }));
  const lueurM = luisant(new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  for (const m of [peau, os]) m.color.setScalar(1.35);
  const mats = [peau, peau, os, ventreM], maille = (g, ou) => { const m = new T3.Mesh(g, mats); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; ou.add(m); return m; };
  gp.scale.setScalar(ech);
  const corps = new T3.Group(); gp.add(corps);
  const troncs = (boss ? [0, 1] : [0]).map(i => { const g = new T3.Group(); maille(G.corps[i], g); corps.add(g); return g; });
  const tete = new T3.Group(), machoire = new T3.Group(), cheveux = new T3.Group(); corps.add(tete); maille(G.crane, tete);
  machoire.position.set(0.58, 0.0, 0); machoire.rotation.z = 0.12; tete.add(machoire); maille(G.machoire, machoire); tete.add(cheveux); maille(G.cheveux, cheveux);
  let braise = null;
  if (boss) {
    const l = new T3.Mesh(G.lueur, lueurM); l.renderOrder = 4; l.frustumCulled = false; troncs[1].add(l);
    braise = creerFlamme(); braise.position.set(-0.75, 2.5, 0); braise.scale.setScalar(1.5); troncs[1].add(braise);
  }
  const membres = [0, 1, 2, 3].map(i => {
    const avant = i < 2, l = avant ? L.bras : L.jambe, q = (avant ? G.bras : G.jambe).map(g => maille(g, gp)), bout = maille(avant ? G.main[i] : G.pied, gp);
    return { i, s: i % 2 ? -1 : 1, avant, l, haut: q[0], bas: q[1], bout, sol: null, de: V(), pas: 1, main: V(), libre: 0, but: V() };
  });

  const P = { y: 0, tangage: 0, tete: 0, tourne: 0, gueule: 0.75, lacet: 0, roulis: 0, gonfle: 0 };      // posture, lissée
  let dos = 0, t = 0, avX = null, avZ = 0, vx = 0, vz = 0, avF = 0, prev = '', depuis = 9, st0 = '', mort = 0;

  /** Pose un membre : de son attache (repère du corps) à la main, coude plié vers le haut et l'extérieur */
  function membre(o, att) {
    const [l1, l2] = o.l, A = _a.set(...att).applyMatrix4(corps.matrix), T = _b.copy(o.main); T.y += 0.3;
    const dir = _c.copy(T).sub(A), d = cl(dir.length(), Math.abs(l1 - l2) + 0.05, l1 + l2 - 0.03); dir.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const pole = _d.set(o.avant ? -0.1 : 0.25, 1, 0.75 * o.s); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const coude = pole.multiplyScalar(h).addScaledVector(dir, x);      // depuis l'attache
    o.haut.position.copy(A); o.haut.quaternion.setFromUnitVectors(X, _n.copy(coude).normalize());
    o.bas.position.copy(A).add(coude); const bout = A.clone().addScaledVector(dir, d), v = bout.clone().sub(o.bas.position).normalize();
    o.bas.quaternion.setFromUnitVectors(X, v);
    o.bout.position.copy(bout); o.bout.position.y -= 0.3;
    // Au sol, la main est à plat ; en l'air, elle suit l'avant-bras
    const plat = 1 - cl(o.main.y / 0.8, 0, 1), a = o.avant ? -0.15 * o.s : dos > 0.5 ? Math.PI - 0.3 * o.s : 0.1 * o.s;
    o.bout.quaternion.setFromAxisAngle(_n.set(0, 1, 0), -a);
    if (plat < 1) { o.bout.quaternion.slerp(o.bas.quaternion, 1 - plat); o.bout.position.y += 0.3 * (1 - plat); }
  }

  /**
   * @param b { st, tm, td, f, co, ve, d, z } : état du boss tel que le serveur l'envoie
   * @param x, z position dans la scène
   */
  function maj(dt, b, x, z) {
    t += dt; dt = Math.min(dt, 0.1);
    const av = b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1, st = b.d > 0 ? 'mort' : b.st, saut = avX === null || Math.hypot(x - avX, z - avZ) > 6;
    if (st !== prev) { st0 = prev; prev = st; depuis = 0; } else depuis += dt;
    const k = 1 - Math.exp(-dt * 10); if (saut) { vx = vz = 0; } else if (dt > 0) { vx += ((x - avX) / dt - vx) * k; vz += ((z - avZ) / dt - vz) * k; }
    avX = x; avZ = z;
    // Sur le dos tant qu'il a la torche dans le ventre : il bascule en l'avalant, et en la rendant
    const plein = b.ve !== undefined, renverse = st === 'retourne' && av > 0.15 || st === 'envers' || st === 'etourdi' || st === 'rec' && st0 === 'envers' && av < 0.6;      // sa course à l'envers
    const couche = boss && (plein && (st !== 'avale' || av > 0.45) || renverse); dos = saut ? +couche : cl(dos + (couche ? 1 : -1) * dt / 0.45, 0, 1);
    const roule = dos > 0 && dos < 1, R = POSTURES[dos > 0.5 ? 1 : 0], i2 = dos > 0.5 && boss;
    troncs[0].visible = !i2; if (boss) troncs[1].visible = i2;

    // ---- posture voulue ----
    const v = { y: 0, tangage: 0, tete: 0, tourne: 0, gueule: 0.75, lacet: 0, roulis: 0, gonfle: 0 }, W = Math.sin(t * 2.1);
    v.y = 0.06 * W; v.tete = 0.08 * W; v.tourne = 0.18 * Math.sin(t * 1.3);
    let vif = 9; const co = b.co || 1, frappe = st === 'rec' && st0 === 'arme' && depuis < 0.45, griffe = (st === 'rec' || st === 'traine') && st0 === 'tapit' && depuis < 0.32, claque = st === 'rec' && st0 === 'dresse' && depuis < 0.7, crache = st === 'rec' && st0 === 'contracte' && depuis < 0.5;
    if (st === 'arme') { v.lacet = -0.45 * co * lisse(av * 1.4); v.tangage = 0.12; v.y = 0.25; v.gueule = 1.15; v.tourne = 0.35 * co; }
    else if (frappe) { v.lacet = 0.6 * co; v.tangage = -0.1; v.gueule = 1.3; vif = 26; }
    else if (st === 'inspire') { const q = lisse(av * 1.3); v.tangage = 0.42 * q; v.tete = 0.55 * q; v.y = 0.4 * q + 0.04 * Math.sin(t * 40) * q; v.gonfle = q; v.gueule = 0.75 + 0.35 * q; v.tourne = 0; }
    else if (st === 'souffle') { v.tangage = -0.16; v.tete = 0.3; v.y = -0.35 + 0.05 * Math.sin(t * 47); v.gonfle = 1 - av; v.gueule = 1.75 + 0.1 * Math.sin(t * 60); v.tourne = 0.05 * Math.sin(t * 33); vif = 22; }
    else if (st === 'guette') { v.y = -0.85 * lisse(av * 2) + 0.05 * Math.sin(t * 30) * av; v.tete = 0.35; v.gueule = 0.8 + av; v.tangage = -0.05; v.tourne = 0; }
    else if (st === 'bond') { v.tangage = 0.3 - 0.6 * av; v.gueule = 2; v.tete = 0.4; vif = 20; }
    else if (st === 'avale') { v.tete = av < 0.45 ? 1.1 : 0; v.gueule = av < 0.2 ? 1.9 : 0.6; v.y = 0.3 * Math.sin(av * Math.PI); }
    else if (st === 'sonne' && b.cl) { v.y = -1.25; v.tangage = 0.12; v.tete = -0.1 + 0.3 * Math.sin(t * 7); v.tourne = 0.55 * Math.sin(t * 5.3); v.roulis = 0.06 * Math.sin(t * 11); v.gueule = 2; vif = 14; }      // cloué sous la cage à feu
    else if (st === 'sonne' || st === 'vide') { v.y = -0.75; v.tete = -0.5 + 0.12 * Math.sin(t * 4); v.tourne = 0.45 * Math.sin(t * 3.1); v.roulis = 0.07 * Math.sin(t * 2.4); v.gueule = 1.2; }
    else if (st === 'cri') { v.tangage = 0.55 * lisse(av * 3); v.tete = 0.4; v.gueule = 1.9 + 0.1 * Math.sin(t * 50); v.tourne = 0.3 * Math.sin(t * 24); v.y = 0.5; }
    else if (st === 'entree') { v.y = -0.9 * (1 - lisse(av)); v.gueule = 1; }
    else if (st === 'tend') { const q = lisse(av * 1.6); v.tangage = 0.3 * q; v.y = 0.3 * q; v.lacet = -0.2 * co * q; v.gueule = 1 + 0.5 * av; v.tete = -0.1; v.tourne = 0; }
    else if (st === 'couvre') { v.tangage = -0.14; v.y = -0.25 + 0.05 * Math.sin(t * 26); v.lacet = 0.12 * co; v.tete = -0.1 + 0.2 * Math.sin(t * 1.9); v.tourne = 0.5 * Math.sin(t * 1.2); v.gueule = 1.3; vif = 16; }
    else if (st === 'tapit') { v.y = -1.05 * lisse(av * 2) + 0.04 * Math.sin(t * 34) * av; v.tangage = -0.12; v.lacet = -0.3 * co * lisse(av * 1.5); v.tete = 0.3; v.gueule = 1 + 0.6 * av; v.tourne = 0; }
    else if (griffe) { v.y = -0.7; v.lacet = 0.35 * co; v.tangage = -0.18; v.gueule = 1.8; vif = 28; }
    else if (st === 'traine' || st === 'serre') { v.y = -0.3; v.tangage = 0.08; v.tete = 0.1; v.tourne = 0.5 * Math.sin(t * 2.6); v.gueule = 1.5; v.lacet = st === 'traine' ? 0.25 * co : 0; }
    else if (st === 'grimpe') { v.y = -0.25; v.tangage = 0.1; v.gueule = 1.2; }
    else if (st === 'monte') { v.tangage = 1.35 * lisse(av * 3); v.tete = 0.5; v.gueule = 1.3; v.roulis = 0.12 * Math.sin(t * 16); vif = 18; }
    else if (st === 'chute') { v.tangage = -0.25; v.gueule = 2.1; v.tete = 0.3; vif = 30; }
    else if (st === 'dresse') { const q = lisse(av * 1.5); v.tangage = 0.72 * q; v.y = 1.0 * q + 0.05 * Math.sin(t * 36) * av; v.tete = -0.35 * q; v.gueule = 1 + 0.9 * av; v.tourne = 0; }
    else if (claque) { v.tangage = -0.22; v.y = -0.75; v.gueule = 1.9; vif = 30; }
    else if (st === 'contracte') { const q = 0.5 + 0.5 * Math.sin(t * (10 + 18 * av)); v.gonfle = 0.3 + 0.9 * q * av; v.tangage = 0.3 * lisse(av * 2); v.tete = 0.35; v.y = 0.15 - 0.3 * q * av; v.gueule = 0.8 + 0.5 * av; v.tourne = 0; }
    else if (crache) { v.tangage = -0.22; v.tete = 0.3; v.gueule = 2.2; vif = 28; }
    else if (st === 'retourne') { v.y = -0.35 * lisse(av * 2) + 0.05 * Math.sin(t * 30) * av; v.gueule = 1.2; v.tourne = 0.3 * Math.sin(t * 9) * (1 - av); }
    else if (st === 'envers') { v.y = 0.1; v.gueule = 1.8; v.tete = 0.2; v.roulis = 0.08 * Math.sin(t * 22); vif = 18; }
    else if (st === 'etourdi') { v.y = -1.15; v.tete = -0.4 + 0.15 * Math.sin(t * 4); v.tourne = 0.5 * Math.sin(t * 3.1); v.roulis = 0.1 * Math.sin(t * 2.4); v.gueule = 1.4; }
    else if (st === 'pend' || st === 'tombe') { v.tangage = 1.22 + 0.05 * Math.sin(t * 3); v.y = -2.5; v.tete = st === 'tombe' ? 0.9 : 0.35 + 0.15 * Math.sin(t * 2.3); v.tourne = 0.4 * Math.sin(t * 2.9); v.roulis = 0.09 * Math.sin(t * 2.1); v.gueule = st === 'tombe' ? 2.2 : 1.5; vif = 16; }
    else if (st === 'hisse' || st === 'remonte') { const q = lisse(st === 'hisse' ? av : (av - 0.5) * 2); v.tangage = 1.2 * (1 - q); v.y = -2.3 * (1 - q); v.tete = 0.4; v.gueule = 1.5; vif = 18; }
    else if (st === 'rec') { v.y = -0.35; v.tete = -0.25; v.gueule = 1.1; }
    else if (st === 'mort') { v.y = -1.75; v.tete = -0.4; v.roulis = 0.35; v.gueule = 1.5; vif = 5; }
    if (st !== 'mort' && Math.hypot(vx, vz) > 3) v.y += 0.13 * Math.sin(t * 15);      // il court
    const e = saut ? 1 : 1 - Math.exp(-dt * vif); for (const n in P) P[n] += (v[n] - P[n]) * e;
    mort = st === 'mort' ? Math.min(1, mort + dt / 0.8) : 0;

    // ---- corps et tête ----
    gp.position.set(x, 0, z); gp.rotation.y = -b.f; gp.updateMatrix();
    const flip = roule ? (dos < 0.5 ? dos * Math.PI : (dos - 1) * Math.PI) : 0;
    corps.position.set(0, P.y + (b.z || 0) / 20 / ech + (roule ? Math.sin(dos * Math.PI) * 1.3 : 0), 0); corps.rotation.set(flip + P.roulis, -P.lacet, P.tangage, 'YZX');
    if (roule) corps.position.y += (1 - Math.cos(flip)) * 2.6;      // il tourne autour de son dos, pas autour du sol
    troncs[0].scale.set(1, 1 + P.gonfle * 0.12, 1 + P.gonfle * 0.3); corps.updateMatrix();
    tete.position.set(...COU[i2 ? 1 : 0]); if (!i2) tete.position.y *= 1 + P.gonfle * 0.04;
    tete.rotation.set(i2 ? Math.PI : 0, -P.tourne, (i2 ? 0.35 - P.tete : P.tete - P.tangage * 0.4), 'YZX');
    machoire.scale.set(1, P.gueule, 1);
    cheveux.rotation.set(0.1 * Math.sin(t * 1.7), 0, i2 ? Math.PI * 0.94 : cl(-P.tete * 0.7 - Math.hypot(vx, vz) * 0.02, -0.9, 0.6)); cheveux.position.set(i2 ? 0.95 : 0, i2 ? 0.55 : 0, 0);
    if (braise) braise.visible = plein; if (braise && !plein) { const f = 0.22 + 0.1 * Math.sin(t * 7), nu = st === 'etourdi'; ventreM.opacity = nu ? 0.3 : 0.12; lueurM.color.setScalar(nu ? f + 0.3 : f); }      // plus de torche : quelques braises
    if (braise && plein) { const q = b.ve ?? 1; braise.vaciller(t, 1); braise.scale.setScalar(1.55 + 0.12 * Math.sin(t * 9)); ventreM.opacity = 0.55 + 0.1 * Math.sin(t * (4 + (1 - q) * 14)); lueurM.color.setScalar(0.8 + 0.35 * Math.sin(t * (4 + (1 - q) * 14)) + (1 - q) * 0.5); }

    // ---- membres ----
    const inv = _q.copy(gp.quaternion).invert(), vers = (p, o) => o.set(p.x - x, 0, p.z - z).applyQuaternion(inv).multiplyScalar(1 / ech), enPas = membres.filter(o => o.pas < 1);
    for (const o of membres) {
      const r = o.but.set(...R.pose[o.i]); if (st === 'guette' || st === 'sonne' || st === 'vide') r.x *= 1.05; if (st === 'mort') r.multiplyScalar(1.12);
      const monde = r.clone().multiplyScalar(ech).applyQuaternion(gp.quaternion); monde.x += x + vx * 0.13; monde.z += z + vz * 0.13;
      if (!o.sol || saut) { o.sol = monde.clone(); o.pas = 1; }
      const loin = o.sol.distanceTo(monde) / ech, vite = Math.hypot(vx, vz);
      // Un pas : les membres en diagonale partent ensemble
      if (o.pas >= 1 && loin > (vite > 1 ? 1.1 : 0.45) && (loin > 3 || !enPas.some(q => (q.i + (q.i > 1 ? 1 : 0)) % 2 !== (o.i + (o.i > 1 ? 1 : 0)) % 2))) { o.pas = 0; o.de.copy(o.sol); enPas.push(o); }
      if (o.pas < 1) { o.pas = Math.min(1, o.pas + dt / cl(0.95 / (vite + 2), 0.09, 0.24)); o.sol.lerpVectors(o.de, monde, lisse(o.pas)); }
      const p = vers(o.sol, V()); p.y = Math.sin(o.pas * Math.PI) * 0.75;
      // ---- mains occupées à frapper ----
      let libre = 0; const c = V();
      const bras = o.avant && o.s === co;
      if (bras && st === 'arme') { const q = lisse(av * 1.5); c.set(-0.6 + 0.12 * Math.sin(t * 38) * av, 4.6 + 0.6 * q, 4.4 * o.s); libre = q; }
      else if (bras && frappe) { const q = lisse(depuis / 0.2), a = (1.75 - 3.1 * q) * o.s, d = 6.4; c.set(Math.cos(a) * d + 0.6, 0.7 + 3.6 * (1 - q) ** 2, Math.sin(a) * d); libre = 1 - lisse((depuis - 0.27) / 0.18); }
      else if (o.avant && o.s === co && (st === 'tend' || st === 'couvre')) {      // sa main sur la torche
        const w = b.ma ? vers({ x: b.ma[0], z: b.ma[1] }, V()) : vers({ x: b.mx ?? x, z: b.mz ?? z }, V()), q = lisse(av * 1.7);
        if (st === 'tend') { c.set(w.x * (0.45 + 0.4 * q), 2 + 3.6 * q + 0.08 * Math.sin(t * 34) * av, w.z * (0.45 + 0.4 * q) + 0.8 * o.s * (1 - q)); libre = q; }
        else { c.set(w.x - 0.5, 0.75 + 0.06 * Math.sin(t * 21) + (b.ma ? 0.5 * (1 - b.ma[2]) : 0), w.z); libre = lisse(depuis / 0.09); }
      }
      else if (bras && st === 'tapit') { const q = lisse(av * 1.6); c.set(-1.6 * q + 1, 0.9 + 0.5 * q, 3.6 * o.s); libre = q; }
      else if (bras && griffe && !b.pj) { const q = lisse(depuis / 0.12); c.set(1 + 6.2 * q, 0.6, 2.2 * o.s * (1 - q)); libre = 1 - lisse((depuis - 0.18) / 0.14); }
      else if (bras && b.pj) { const w = vers(b.pj, V()); c.set(w.x, 0.75 + 0.12 * Math.sin(t * 17), w.z); libre = lisse(depuis / 0.1); if (st === 'serre') libre = 1; }
      else if (st === 'monte') { const q = t * 13 + (o.i % 3 ? Math.PI : 0); c.set((o.avant ? 2.6 : 1.9), (b.z || 0) / 20 / ech + (o.avant ? 5.4 : 0.9) + 0.7 * Math.sin(q), (o.avant ? 2 : 1.5) * o.s); libre = lisse(av * 5); }
      // Pendu au bord : les deux mains agrippées, les jambes dans le vide ; quand il tombe, tout bat l'air
      else if (st === 'pend') { if (o.avant) { const w = b.pr ? vers({ x: b.pr[0], z: b.pr[1] }, V()) : V(1.7, 0, 0), tape = b.hu ? 0.25 : 0; c.set(w.x + 0.35 + 0.05 * Math.sin(t * 23 + o.i), 0.05 + tape, w.z + 0.85 * o.s); } else c.set(-0.5 + 0.9 * Math.sin(t * 3.4 + o.i * 2.4), -6.2 + 0.4 * Math.sin(t * 4.3 + o.i), 0.8 * o.s); libre = lisse(depuis / 0.18); }
      else if (st === 'tombe') { const h = (b.z || 0) / 20 / ech; c.set(o.avant ? 2.4 + Math.sin(t * 13 + o.i * 2) : -0.8, h + (o.avant ? 3.4 + Math.cos(t * 12 + o.i * 3) : -5 + Math.sin(t * 14 + o.i)), (o.avant ? 2.6 : 1.4) * o.s); libre = 1; }
      else if (st === 'hisse' || st === 'remonte') { const q = lisse((av - 0.55) / 0.45), h = (b.z || 0) / 20 / ech; if (o.avant) c.set(2.5 + 0.2 * o.s, 0.1 + 0.5 * Math.max(0, Math.sin(t * 9 + o.i * 3)) * (1 - q), 1.3 * o.s); else c.set(-1 - 1.6 * q, h - 3.4 * (1 - q), 1.3 * o.s); libre = 1 - lisse((av - 0.85) / 0.15); }
      else if (st === 'chute') { c.set(o.avant ? 4.4 : -3.8, (b.z || 0) / 20 / ech + 0.4, (o.avant ? 3 : 2.5) * o.s); libre = lisse((b.z || 0) / 40); }
      else if (o.avant && st === 'dresse') { const q = lisse(av * 1.5); c.set(2.2 + 0.5 * q, 3 + 4.6 * q + 0.1 * Math.sin(t * 36 + o.i) * av, 2.1 * o.s); libre = q; }
      else if (o.avant && claque) { const q = lisse(depuis / 0.1); c.set(4.4, 7.6 * (1 - q) ** 2, 1.9 * o.s); libre = 1 - lisse((depuis - 0.45) / 0.25); }
      else if (st === 'etourdi') { c.set(p.x * 1.1, 0.5 + 0.5 * Math.max(0, Math.sin(t * 5 + o.i * 1.7)), p.z * 1.15); libre = 1; }
      else if (o.avant && st === 'cri') { c.set(3.2, 5 + 0.4 * Math.sin(t * 9 + o.i), 3 * o.s); libre = lisse(av * 4) * (1 - lisse((av - 0.85) / 0.15)); }
      else if (st === 'bond') { c.set(o.avant ? 5.2 : -5, (b.z || 0) / 20 / ech + (o.avant ? 1.6 : 1.2), (o.avant ? 2 : 1.6) * o.s); libre = Math.sin(av * Math.PI) ** 0.5; }
      else if (o.avant && st === 'avale' && av < 0.45) { c.set(3.6, 3.4, 0.7 * o.s); libre = Math.sin(av / 0.45 * Math.PI); }
      else if (roule) { c.set(p.x * 0.8, 1.6 + Math.sin(dos * Math.PI) * 2.4, p.z * 0.9); libre = Math.sin(dos * Math.PI); }
      if (libre > 0) p.lerp(c, libre);
      o.main.copy(p); membre(o, R.att[o.i]);
    }
    if (st === 'mort' && b.d < 1.4) gp.position.y = -(1.4 - b.d) * 1.6;
  }
  /** Dans la scène : sa gueule, où prend le souffle */
  const bouche = o => { gp.updateMatrixWorld(true); return o.set(1.5, -0.5, 0).applyMatrix4(tete.matrixWorld); };
  return { gp, maj, peau, bouche, avant: 0, dep: 9, vie: 0, liberer() { peau.dispose(); os.dispose(); ventreM.dispose(); lueurM.dispose(); }, oublier() { avX = null; prev = ''; dos = 0; } };
}

// ---------- rejetons ----------
export const REJETONS = ['rejeton'];
export const creerRejeton = () => creerRampant(0.37, false);
/** m : monstre envoyé par le serveur (at : il vient de frapper) */
export function majRejeton(K, dt, m, x, z) {
  if (m.at > 0 && !(K.avant > 0) || m.at > K.avant + 0.05) { K.dep = 0; K.cote = -(K.cote || 1); } else K.dep += dt;
  K.avant = m.at || 0; K.vie += dt;
  const d = K.dep, st = d < 0.03 ? ['arme', 0.5] : d < 0.5 ? ['rec', 0.5] : ['tourne', 0];
  K.maj(dt, { st: st[0], tm: 1 - st[1], td: 1, f: m.f, co: K.cote || 1, d: 0 }, x, z);
}
export const majRejetonMort = (K, dt, x, z, f, age) => K.maj(dt, { st: 'mort', tm: 1, td: 1, f, d: 4 - age * 0.5 }, x, z);
