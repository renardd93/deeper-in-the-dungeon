// Arène du niveau 7 : le puits sans lumière. Construite en code (mêmes murs, trous et braseros que shared/arene.js) :
// un long couloir au sud, barré d'une grille puis d'une porte, et une grande salle ronde où débouchent des galeries.
// Rien n'est visible hors des sources de lumière (noir.js) ; les règles de la torche et des braseros sont dans server/puits.js.
//
// Les murs du nord et des côtés montent haut ; celui du sud de la salle, devant la caméra, n'est qu'un muret.

import * as T3 from 'three';
import { W, H, ARENES } from '/shared/arene.js';
import { Forme, graine } from './formes.js';
import { creerFlamme } from './rampant.js';
import { luisant } from './noir.js';

const UN = 20, tx = x => (x - W / 2) / UN, tz = y => (y - H / 2) / UN;
const AR = ARENES.puits, S = AR.salle, K = AR.couloir, CX = tx(S.x), CZ = tz(S.y), R = S.a / UN;
const X0 = tx(K.x0), X1 = tx(K.x1), ZS = tz(K.y1), ZG = tz(K.grille), ZP = tz(K.porte), LP = 2.5;      // LP : demi-largeur du passage vers la salle
const TOUR = Math.PI * 2;

// [x, z, hauteur, couleur, intensité] : les six braseros, puis deux lumières qui suivent les boules de feu (voir imagePuits dans rendu.js)
export const LUEURS_PUITS = [...AR.braseros.map(q => [tx(q.x), tz(q.y), 3, 0xff8a30, 0]), [0, 0, 3, 0xff8a30, 0], [0, 0, 3, 0xff8a30, 0]];

const C = { dalle: 0x4a4744, dalle2: 0x3e3c3b, dalle3: 0x57524c, joint: 0x141214, pierre: 0x4c4844, pierre2: 0x3c3937, pierre3: 0x5a544d, noir: 0x030203, main: 0x8c8478, os: 0xb8ad94, fer: 0x3c3a3e, rouille: 0x5a3a28, cendre: 0x26221f, sang: 0x35201d };

/** Torche plantée ou portée : la hampe descend de 0,9 sous la flamme. flamme : son groupe, à faire vaciller */
export function creerTorche() {
  const f = new Forme(graine(70), 0.1), g = new T3.Group();
  f.tige([0, -0.95, 0], [0, 0.1, 0], 0.05, 0.075, 0x6a4628, { cotes: 6 }); f.tige([0, 0.02, 0], [0, 0.28, 0], 0.12, 0.15, 0x8a7250, { cotes: 7 });
  for (const y of [0.06, 0.2]) f.tige([0, y, 0], [0, y + 0.05, 0], 0.16, 0.165, C.fer, { cotes: 7 });
  const m = new T3.Mesh(f.finir(), new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 })); m.material.color.setScalar(1.5); g.add(m);
  const braise = new T3.Mesh(new T3.IcosahedronGeometry(0.12, 0), luisant(new T3.MeshBasicMaterial({ color: 0xd03808, toneMapped: false }))); braise.position.y = 0.28; g.add(braise);
  const flamme = creerFlamme(); flamme.position.y = 0.26; g.add(flamme);
  g.traverse(o => { o.frustumCulled = false; });
  return { g, flamme, braise };
}

export function creerPuits() {
  const gp = new T3.Group(), al = graine(7071), sol = new Forme(graine(71), 0.12), pierre = new Forme(graine(72), 0.14), noir = new Forme(graine(73), 0), fer = new Forme(graine(74), 0.12);
  const boite = (f, x, y, z, lx, ly, lz, teinte, ry = 0, rz = 0, rx = 0) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().makeRotationFromEuler(new T3.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), teinte);
  const std = (o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, side: T3.DoubleSide, ...o }); m.color.setScalar(1.7); return m; };
  const solM = std(), pierreM = std(), ferM = std({ roughness: 0.55, metalness: 0.35 }), noirM = new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide });
  const poser = (f, m, ombre, ou = gp) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = m !== noirM; ou.add(o); return o; };
  const trous = AR.trous.map(q => ({ x: tx(q.x), z: tz(q.y), r: q.r / UN }));
  const dansSalle = (x, z, m = 0) => Math.hypot(x - CX, z - CZ) < R + m, dansCouloir = (x, z, m = 0) => x > X0 - m && x < X1 + m && z > ZP - m && z < ZS + m, dansPassage = (x, z, m = 0) => Math.abs(x) < LP + m && z > CZ && z < ZP + 1;

  // ---------- sol ----------
  sol.nappe([[[-19, -0.3, -18], [19, -0.3, -18]], [[-19, -0.3, ZS + 3], [19, -0.3, ZS + 3]]], C.noir);
  sol.nappe([[[X0 - 0.5, -0.07, ZP - 0.5], [X1 + 0.5, -0.07, ZP - 0.5]], [[X0 - 0.5, -0.07, ZS + 0.5], [X1 + 0.5, -0.07, ZS + 0.5]]], C.joint);
  sol.nappe([[[-LP - 0.5, -0.075, CZ + R - 2], [LP + 0.5, -0.075, CZ + R - 2]], [[-LP - 0.5, -0.075, ZP + 0.5], [LP + 0.5, -0.075, ZP + 0.5]]], C.joint);
  sol.nappe([R + 0.4, 0.001].map(r => Array.from({ length: 49 }, (_, i) => [CX + Math.cos(i / 48 * TOUR) * r, -0.07, CZ + Math.sin(i / 48 * TOUR) * r])), C.joint);
  // Dalles du couloir, usées au milieu ; celles qui bordent un trou sont cassées
  const T = 1.62, e = 0.045;
  for (let i = 0, z = ZP - 0.3; z < ZS + 0.4; z += T, i++) for (let x = X0 - 0.4 - (i % 2) * 0.8; x < X1 + 0.4;) {
    const l = T * al.entre(0.85, 1.4), a = Math.max(x, X0 - 0.4) + e, b = Math.min(x + l, X1 + 0.4) - e, c = z + e, d = z + T - e, y = al.entre(-0.045, -0.02), v = al(); x += l;
    if (b - a < 0.15) continue;
    const t = v < 0.33 ? C.dalle2 : v < 0.82 ? C.dalle : C.dalle3, k = al() < 0.25 ? al.entre(0.1, 0.35) : 0;
    sol.nappe([[[a + k, y, c], [b, y, c]], [[a, y, d], [b - k * 0.6, y, d]]], t);
  }
  for (let z = CZ + R - 1; z < ZP; z += 1.3) for (const s of [-1, 0, 1]) { const y = al.entre(-0.05, -0.03); sol.nappe([[[s * 1.67 - 0.8, y, z + e], [s * 1.67 + 0.8, y, z + e]], [[s * 1.67 - 0.8, y, z + 1.26], [s * 1.67 + 0.8, y, z + 1.26]]], al() < 0.5 ? C.dalle : C.dalle2); }
  // Salle ronde : dalles en couronnes, un puits bouché au centre
  for (let k = 0, r = 1.6; r < R + 0.3; k++) {
    const h = al.entre(1.3, 1.75), r1 = Math.min(R + 0.35, r + h), n = Math.max(6, Math.round(TOUR * (r + h / 2) / 1.9)), dec = al();
    for (let i = 0; i < n; i++) {
      const a0 = (i + dec) / n * TOUR + e / r, a1 = (i + 1 + dec) / n * TOUR - e / r, y = al.entre(-0.045, -0.02), v = al(), am = (a0 + a1) / 2;
      sol.nappe([[r + e, a0], [r1 - e, a0]].map(([q]) => [a0, am, a1].map(a => [CX + Math.cos(a) * q, y, CZ + Math.sin(a) * q])), v < 0.36 ? C.dalle2 : v < 0.86 ? C.dalle : C.dalle3);
    }
    r = r1;
  }
  sol.nappe([1.6, 0.001].map(r => Array.from({ length: 25 }, (_, i) => [CX + Math.cos(i / 24 * TOUR) * r, -0.03, CZ + Math.sin(i / 24 * TOUR) * r])), C.cendre);
  for (let i = 0; i < 5; i++) fer.tige([CX - 1.55 * Math.cos((i - 2) * 0.55), 0.0, CZ + (i - 2) * 0.55], [CX + 1.55 * Math.cos((i - 2) * 0.55), 0.0, CZ + (i - 2) * 0.55], 0.06, 0.06, i % 2 ? C.fer : C.rouille, { cotes: 5 });

  // ---------- trous : un gouffre peint sur les dalles, avec sa paroi du fond et un bord ébréché ----------
  for (const [n, q] of trous.entries()) {
    const g = graine(740 + n), N = 18, bord = Array.from({ length: N + 1 }, (_, i) => { const a = (i % N) / N * TOUR; return [a, q.r * [0.98, 1.08, 1.0, 1.13, 0.96, 1.05][(i % N * 5 + n) % 6]]; });
    noir.nappe([bord.map(([a, r]) => [q.x + Math.cos(a) * r, 0.012, q.z + Math.sin(a) * r]), bord.map(() => [q.x, 0.012, q.z])], 0x020102);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {      // la paroi descend dans le noir, côté nord : c'est celui qu'on voit
      const a0 = Math.PI * (1 + i / 9), a1 = Math.PI * (1 + (i + 0.94) / 9), f = 1 - k / 4, d0 = k * 0.24 * q.r, d1 = d0 + 0.21 * q.r, w = 0.96 * q.r, P = (a, d) => [q.x + Math.cos(a) * w * (1 - d * 0.12), 0.02, q.z + Math.sin(a) * w + d];
      noir.nappe([[P(a0, d0), P(a1, d0)], [P(a0, d1), P(a1, d1)]], [0x1d1a18, 0x14110f, 0x0c0a09, 0x060505][k]); if (f < 0) break;
    }
    for (let i = 0; i < N; i++) { const [a, r] = bord[i]; pierre.boule([q.x + Math.cos(a) * (r + 0.1), -0.02, q.z + Math.sin(a) * (r + 0.1)], g.entre(0.12, 0.26), [1.3, 0.45, 1], i % 3 ? C.pierre2 : C.pierre, { detail: 0, ry: g() * 3 }); }
  }

  // ---------- murs ----------
  // Pan de mur en blocs, de (x0, z0) à (x1, z1), la salle à droite quand on le suit : la face des blocs est sur ce trait, là où la collision arrête les joueurs
  const mur = (x0, z0, x1, z1, h, ep = 1) => {
    const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), nx = Math.sin(a), nz = -Math.cos(a), rangs = Math.max(1, Math.round(h / 0.95)), hr = h / rangs;
    for (let i = 0; i < rangs; i++) for (let u = -(i % 2) * 0.7; u < l;) {
      const w = al.entre(1.2, 2), a0 = Math.max(0, u), a1 = Math.min(l, u + w), m = (a0 + a1) / 2, r = al.entre(-0.06, 0.1); u += w; if (a1 - a0 < 0.1) continue;
      boite(pierre, x0 + Math.cos(a) * m - nx * (ep / 2 - r), (i + 0.5) * hr, z0 + Math.sin(a) * m - nz * (ep / 2 - r), a1 - a0 - 0.05, hr - 0.05, ep, al() < 0.3 ? C.pierre2 : al() < 0.85 ? C.pierre : C.pierre3, -a);
    }
  };
  mur(X0, ZP, X0, ZS, 3.6); mur(X1, ZS, X1, ZP, 3.6); mur(X0 - 0.4, ZS, X1 + 0.4, ZS, 0.7);      // le couloir
  mur(-LP, ZP, X0, ZP, 3.4); mur(X1, ZP, LP, ZP, 3.4); mur(-LP, CZ + Math.sqrt(R * R - LP * LP), -LP, ZP, 1.6); mur(LP, ZP, LP, CZ + Math.sqrt(R * R - LP * LP), 1.6);
  // La salle : haute au nord, un muret au sud. Les galeries sont des bouches noires au ras du sol
  const gal = AR.portes.map(p => p.t), n = 44;
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TOUR, a1 = (i + 1) / n * TOUR, am = (a0 + a1) / 2, sud = Math.sin(am), P = a => [CX + Math.cos(a) * R, CZ + Math.sin(a) * R], [x0, z0] = P(a0), [x1, z1] = P(a1);
    if (sud > 0 && Math.abs(CX + Math.cos(am) * R) < LP + 0.2) continue;      // la porte
    mur(x1, z1, x0, z0, sud > 0.35 ? 0.8 : sud > -0.1 ? 0.8 + (0.35 - sud) / 0.45 * 4 : 5.2);
  }
  for (const a of gal) {
    const c = Math.cos(a), s = Math.sin(a), h = s > 0.35 ? 0.75 : 2.9, r = R - 0.12, q = (u, y, d = 0) => [CX + c * (r - d) - s * u, y, CZ + s * (r - d) + c * u];
    noir.nappe([Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return q(-Math.cos(t) * 1.75, 0.02 + Math.sin(t) ** 0.7 * h); }), Array.from({ length: 9 }, (_, i) => q(-Math.cos(i / 8 * Math.PI) * 1.75, 0.02))], C.noir);
    for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI, p = q(-Math.cos(t) * 1.9, Math.sin(t) ** 0.7 * (h + 0.12), 0.1); pierre.boule(p, 0.34, [1, 0.9, 1], i % 2 ? C.pierre2 : C.pierre3, { detail: 0, ry: i }); }
    for (let i = 0; i < 4; i++) { const p = q(al.entre(-1.5, 1.5), 0, al.entre(0.4, 2.4)); pierre.boule([p[0], 0.05, p[2]], al.entre(0.12, 0.3), [1.2, 0.6, 1], C.pierre2, { detail: 0, ry: al() * 3 }); }
  }
  // Mains peintes, de plus en plus nombreuses vers la salle, et marques de griffes
  const main = (x, y, z, a, t, r = 0.19) => { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u, y + v, z + s * u], f = (u, v, l, w, b) => { const cu = Math.sin(b), cv = Math.cos(b); noir.nappe([[P(u - w * cv, v + w * cu), P(u + w * cv, v - w * cu)], [P(u + cu * l - w * 0.7 * cv, v + cv * l + w * 0.7 * cu), P(u + cu * l + w * 0.7 * cv, v + cv * l - w * 0.7 * cu)]], t); }; f(0, -r * 0.7, r * 1.4, r * 0.62, 0); for (const [u, b, l] of [[-0.5, -0.35, 1], [-0.17, -0.1, 1.25], [0.17, 0.1, 1.2], [0.5, 0.3, 1]]) f(u * r, r * 0.6, r * l, r * 0.14, b); f(r * 0.6, -r * 0.3, r * 0.9, r * 0.15, 0.95); };
  for (let i = 0; i < 46; i++) { const z = ZP + 1 + (ZS - ZP - 4) * al() ** 1.7, s = al() < 0.5 ? -1 : 1; main(s * (X1 - 0.16), al.entre(0.8, 2.6), z, Math.PI / 2, al() < 0.8 ? C.main : C.sang, al.entre(0.17, 0.26)); }
  for (let i = 0; i < 34; i++) { const a = -Math.PI * al.entre(0.06, 0.94); if (gal.some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.16)) continue; main(CX + Math.cos(a) * (R - 0.18), al.entre(0.9, 3.4), CZ + Math.sin(a) * (R - 0.18), a + Math.PI / 2, al() < 0.75 ? C.main : C.sang, al.entre(0.2, 0.32)); }

  // ---------- os, vieilles torches ----------
  const os = new Forme(graine(75), 0.12), crane = (x, z, a) => { os.boule([x, 0.2, z], 0.24, [1.1, 0.95, 0.9], C.os, { detail: 1, ry: a }); os.boule([x + Math.cos(a) * 0.17, 0.1, z - Math.sin(a) * 0.17], 0.14, [1, 0.7, 1], C.os, { detail: 0, ry: a }); for (const s of [-1, 1]) os.boule([x + Math.cos(a) * 0.21 + Math.sin(a) * 0.09 * s, 0.23, z - Math.sin(a) * 0.21 + Math.cos(a) * 0.09 * s], 0.065, [1, 1, 1], 0x0a0808, { detail: 0 }); };
  for (let i = 0; i < 30; i++) {
    let x, z; if (i < 11) { x = (al() < 0.5 ? -1 : 1) * al.entre(3.6, 4.7); z = al.entre(ZP + 1, ZS - 2); } else { const a = al() * TOUR, d = al.entre(R * 0.8, R - 0.7); x = CX + Math.cos(a) * d; z = CZ + Math.sin(a) * d; if (Math.abs(x) < 3 && z > CZ) continue; }
    if (trous.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 0.6)) continue;
    const a = al() * TOUR; if (i % 3 === 0) crane(x, z, a); for (let k = 0; k < 3; k++) { const b = al() * TOUR, l = al.entre(0.3, 0.6), px = x + al.entre(-0.5, 0.5), pz = z + al.entre(-0.5, 0.5); os.tige([px, 0.06, pz], [px + Math.cos(b) * l, 0.06, pz + Math.sin(b) * l], 0.05, 0.045, C.os, { cotes: 4 }); }
    if (i % 5 === 1) os.tige([x + 0.4, 0.07, z], [x + 0.4 + Math.cos(a) * 1.1, 0.07, z + Math.sin(a) * 1.1], 0.05, 0.08, 0x2e2018, { cotes: 5 });      // torche consumée
  }
  // Socle où attend la torche
  const SX = tx(AR.socle.x), SZ = tz(AR.socle.y); pierre.tige([SX, -0.05, SZ], [SX, 0.1, SZ], 0.62, 0.55, C.pierre3, { cotes: 8 }); pierre.tige([SX, 0.1, SZ], [SX, 0.2, SZ], 0.3, 0.26, C.pierre2, { cotes: 7 });

  // ---------- braseros ----------
  const braseros = AR.braseros.map((q, i) => {
    const x = tx(q.x), z = tz(q.y), r = q.r / UN; for (let k = 0; k < 3; k++) { const a = k / 3 * TOUR + 0.5; fer.tige([x + Math.cos(a) * r * 1.05, 0, z + Math.sin(a) * r * 1.05], [x + Math.cos(a) * r * 0.55, 1.05, z + Math.sin(a) * r * 0.55], 0.07, 0.06, C.fer, { cotes: 5 }); }
    fer.tige([x, 0.85, z], [x, 1.3, z], r * 0.5, r * 1.12, C.fer, { cotes: 9, ouvert: true }); fer.tige([x, 1.26, z], [x, 1.36, z], r * 1.18, r * 1.18, C.rouille, { cotes: 9 });
    noir.nappe([[r * 1.0, 1.37], [0.001, 1.39]].map(([d, y]) => Array.from({ length: 10 }, (_, k) => [x + Math.cos(k / 9 * TOUR) * d, y, z + Math.sin(k / 9 * TOUR) * d])), 0x0c0a0a);
    const feu = new T3.Group(); feu.position.set(x, 1.3, z); gp.add(feu); const l = [0, 1, 2].map(k => { const f = creerFlamme(); f.position.set(Math.cos(k * 2.1) * r * 0.36, 0, Math.sin(k * 2.1) * r * 0.36); f.scale.setScalar(k ? 1.15 : 1.5); feu.add(f); return f; });
    feu.visible = false; return { x, z, feu, l, k: 0, n: i };
  });

  // ---------- grille, porte de pierre et herse de la salle ----------
  const mobile = (dessin, m) => { const f = new Forme(graine(77), 0.12), g = new T3.Group(); dessin(f); poser(f, m, true, g); g.children[0].frustumCulled = false; gp.add(g); return g; };
  const barreaux = (l, z, h) => f => { for (let x = -l + 0.3; x < l; x += 0.62) { f.tige([x, -0.2, z], [x, h, z], 0.085, 0.085, C.fer, { cotes: 5 }); f.tige([x, h, z], [x, h + 0.35, z], 0.1, 0.01, C.rouille, { cotes: 5 }); } for (const y of [0.55, h * 0.75]) boite(f, 0, y, z, l * 2, 0.14, 0.12, C.rouille); };
  const grille = mobile(barreaux(X1, ZG, 2.7), ferM), herse = mobile(barreaux(LP + 0.9, CZ + R + 0.15, 2.2), ferM);
  const porte = mobile(f => { for (const s of [-1, 1]) { boite(f, s * LP / 2, 1.5, ZP - 0.3, LP - 0.04, 3, 0.45, C.pierre3); for (let k = 0; k < 3; k++) boite(f, s * LP / 2, 0.5 + k, ZP - 0.05, LP - 0.3, 0.12, 0.12, C.fer); } f.boule([0, 1.6, ZP - 0.04], 0.5, [1, 1, 0.25], C.pierre2, { detail: 1 }); }, pierreM);

  poser(sol, solM, false); poser(pierre, pierreM, true); poser(noir, noirM, false); poser(fer, ferM, true); poser(os, solM, true);
  gp.traverse(o => { o.frustumCulled = false; });

  const torche = creerTorche(); gp.add(torche.g);
  const glisse = (o, bas, prof, dt, v) => { const but = bas ? -prof : 0; const av = o.position.y; o.position.y += Math.max(-v * dt, Math.min(v * dt, but - o.position.y)); return Math.abs(o.position.y - av) > 1e-4; };
  let connu = null;
  return {
    gp, torche, braseros, maj() {},
    /** Portes et feux. etape : celle du serveur ; feux : force de chaque brasero ; poussiere(x, z) là où une porte bouge */
    vivre(dt, t, etape, feux, poussiere) {
      const v = connu === null ? 1e3 : 1; connu = etape;
      if (glisse(grille, etape > 0, 3.4, dt, 2.4 * v)) for (let i = 0; i < 2; i++) poussiere(al.entre(X0, X1), ZG);
      if (glisse(porte, etape > 1, 3.3, dt, 1.7 * v)) for (let i = 0; i < 2; i++) poussiere(al.entre(-LP, LP), ZP);
      if (glisse(herse, etape < 3, 3, dt, 9 * v)) for (let i = 0; i < 4; i++) poussiere(al.entre(-LP, LP), CZ + R);
      braseros.forEach((b, i) => {
        const f = feux?.[i] || 0, but = f > 0 ? 0.55 + 0.45 * Math.min(1, f * 2.5) : 0; b.k += (but - b.k) * Math.min(1, dt * 6); b.feu.visible = b.k > 0.03; b.feu.scale.setScalar(Math.max(0.01, b.k));
        if (b.feu.visible) b.l.forEach((q, k) => q.vaciller(t, i * 3 + k * 2));
      });
    },
  };
}

/** Des mains décharnées jaillissent du sol, se referment, et redescendent. maj(t) : temps depuis leur sortie */
let mainsG = null; const mainsM = luisant(new T3.MeshBasicMaterial({ color: 0x24211f }));
export function creerMains() {
  if (!mainsG) {
    const f = new Forme(graine(79), 0.2);
    f.tige([0, -1.1, 0], [0, 0.55, 0], 0.13, 0.08, C.main, { cotes: 5 }); f.boule([0, 0.66, 0], 0.17, [0.6, 1, 1.1], C.main, { detail: 0 });
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.09; f.tige([0, 0.74, z], [0.05, 1.02, z * 1.7], 0.04, 0.034, C.main, { cotes: 4 }); f.tige([0.05, 1.02, z * 1.7], [0.24, 1.2, z * 1.6], 0.034, 0.012, C.main, { cotes: 4 }); }
    f.tige([0, 0.6, 0.14], [0.14, 0.86, 0.26], 0.04, 0.014, C.main, { cotes: 4 }); mainsG = f.finir();
  }
  const gp = new T3.Group(), l = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TOUR + 0.4, m = new T3.Mesh(mainsG, mainsM); m.position.set(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8); m.rotation.order = 'YXZ'; m.rotation.y = Math.PI - a; m.scale.setScalar(0.85 + (i * 7 % 5) * 0.09); m.frustumCulled = false; gp.add(m); return m; });
  return { gp, maj(t) { l.forEach((m, i) => { const u = t - (i * 3 % 5) * 0.035, k = Math.max(0, Math.min(1, u / 0.13)) * (1 - Math.max(0, Math.min(1, (u - 0.6) / 0.35))); m.position.y = -1.25 * (1 - k); m.rotation.z = -0.55 * k + 0.06 * Math.sin(t * 30 + i); }); } };
}
