// Arène du niveau 6 : la place d'exécution, sous la prison. Construite en code (mêmes murs, mêmes potences et mêmes portes que shared/arene.js) :
// dalles creusées de rigoles qui mènent toutes au billot, un gibet et une cage pendue, cachots grillagés d'où sortent les condamnés, grande herse au nord.
//
// Les murs du nord et des côtés montent haut ; celui du sud, devant la caméra, n'est qu'un muret : il ne cache personne.
// Le billot est à ras du sol : on marche dessus. Au-dessus pend une lame immense, qu'on ne voit que pendant l'exécution (voir lame()).

import * as T3 from 'three';
import { W, H, ARENES } from '/shared/arene.js';
import { Forme, graine } from './formes.js';
import { creerPieges } from './pieges.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const AR = ARENES.echafaud, M = AR.murs, X0 = tx(M.x0), X1 = tx(M.x1), Z0 = tz(M.y0), Z1 = tz(M.y1);
const BX = tx(AR.billot.x), BZ = tz(AR.billot.y), BR = AR.billot.r / U;
const TOUR = Math.PI * 2;

// [x, z, hauteur, couleur, intensité] : lumières partagées avec les autres arènes (voir nid.js)
const FEU = 0xff8a3a, FROID = 0x6a9ab8;
export const LUEURS_ECHAFAUD = [
  [-8.2, Z0 + 1.6, 3.6, FEU, 2.1], [8.2, Z0 + 1.6, 3.6, FEU, 2.1], [0, Z0 + 1.4, 4.2, FROID, 1.5],
  [X0 + 1.8, 0.4, 3.2, FEU, 1.8], [X1 - 1.8, 0.4, 3.2, FEU, 1.8], [BX, BZ, 6.5, FROID, 1.1],
  [-12.5, Z1 - 1.8, 3, FEU, 1.6], [12.5, Z1 - 1.8, 3, FEU, 1.6],
];

const C = { dalle: 0x4a4a4c, dalle2: 0x3f4043, dalle3: 0x555350, joint: 0x141316, rigole: 0x1c1414, tache: 0x2e2220, tache2: 0x382624, noir: 0x060507, pierre: 0x46434a, pierre2: 0x3a383f, pierre3: 0x54505a, mousse: 0x3c4a34, bois: 0x4c3422, bois2: 0x3a2718, bois3: 0x62452c, fer: 0x5c5e68, fer2: 0x44464e, rouille: 0x74442c, corde: 0x9a8458, os: 0xb8ac90, toile: 0x5c1a18, toile2: 0x431212, acier: 0xb8bec8, fil: 0xe6ecf2 };

/** Chaîne de maillons entre deux points, avec un peu de mou */
function chaine(f, a, b, mou, r = 0.1) {
  const A = new T3.Vector3(...a), B = new T3.Vector3(...b), n = Math.max(2, Math.round((A.distanceTo(B) + mou) / (r * 2.4))), P = k => A.clone().lerp(B, k).add(new T3.Vector3(0, -Math.sin(k * Math.PI) * mou, 0));
  const g = new T3.TorusGeometry(r, r * 0.3, 3, 6).scale(0.72, 1.25, 1), haut = new T3.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, t = P(Math.min(1, k + 0.02)).sub(P(Math.max(0, k - 0.02))).normalize();
    const q = new T3.Quaternion().setFromUnitVectors(haut, t).multiply(new T3.Quaternion().setFromAxisAngle(haut, i % 2 ? 1.57 : 0));
    f.geo(g, new T3.Matrix4().compose(P(k), q, new T3.Vector3(1, 1, 1)), i % 4 ? C.fer : C.rouille);
  }
}

export function creerEchafaud() {
  const gp = new T3.Group(), al = graine(6066);
  const sol = new Forme(graine(61), 0.1), pierre = new Forme(graine(62), 0.12), bois = new Forme(graine(63), 0.12), fer = new Forme(graine(64), 0.1), feu = new Forme(graine(65), 0.1);
  const boite = (f, x, y, z, lx, ly, lz, teinte, ry = 0, rz = 0, rx = 0) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().makeRotationFromEuler(new T3.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), teinte);
  const plat = (pts, teinte) => sol.nappe([[pts[0], pts[1]], [pts[3], pts[2]]], teinte);

  // ---------- dalles ----------
  sol.nappe([[[-40, -0.32, -30], [40, -0.32, -30]], [[-40, -0.32, 32], [40, -0.32, 32]]], C.noir);
  sol.nappe([[[X0 - 0.6, -0.07, Z0 - 0.6], [X1 + 0.6, -0.07, Z0 - 0.6]], [[X0 - 0.6, -0.07, Z1 + 0.6], [X1 + 0.6, -0.07, Z1 + 0.6]]], C.joint);
  const T = 1.86, e = 0.045;
  for (let i = 0, z = Z0 - 0.4; z < Z1 + 0.4; z += T, i++) for (let x = X0 - 0.4 - (i % 2) * T * 0.5 - al.entre(0, 0.2); x < X1 + 0.4;) {
    const l = T * al.entre(0.8, 1.35), a = Math.max(x, X0 - 0.4) + e, b = Math.min(x + l, X1 + 0.4) - e, c = z + e, d = Math.min(z + T, Z1 + 0.5) - e, v = al(), y = al.entre(-0.045, -0.025);
    x += l;
    if (b - a < 0.15) continue;
    const pres = Math.hypot((a + b) / 2 - BX, (c + d) / 2 - BZ) < BR + 3.5 && al() < 0.4, t = pres ? (v < 0.5 ? C.tache : C.tache2) : v < 0.35 ? C.dalle2 : v < 0.85 ? C.dalle : C.dalle3, k = al.entre(0, 0.2);
    plat([[a + k, y, c], [b, y, c], [b, y, d], [a, y, d]], t);      // un coin parfois cassé
  }
  // Billot : disque de fer ajouré, à ras du sol, cerclé de pierre noircie
  const rond = (r0, r1, y, teinte, n = 56) => sol.nappe([r1, r0].map(r => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * TOUR; return [BX + Math.cos(t) * Math.max(r, 1e-4), y, BZ + Math.sin(t) * Math.max(r, 1e-4)]; })), teinte);
  const trait = (a, r0, r1, w, y, teinte) => { const c = Math.cos(a), s = Math.sin(a); plat([[BX + c * r1 + s * w, y, BZ + s * r1 - c * w], [BX + c * r1 - s * w, y, BZ + s * r1 + c * w], [BX + c * r0 - s * w, y, BZ + s * r0 + c * w], [BX + c * r0 + s * w, y, BZ + s * r0 - c * w]], teinte); };
  rond(0, BR + 0.55, -0.02, C.pierre2); rond(BR - 0.12, BR + 0.3, -0.014, C.tache2); rond(0, BR - 0.12, -0.014, 0x241a1a); rond(BR * 0.62, BR * 0.67, -0.008, C.fer2);
  for (let i = 0; i < 24; i++) trait(i / 24 * TOUR, BR * 0.67, BR - 0.14, 0.07, -0.009, i % 2 ? C.fer2 : C.rouille);      // barreaux
  rond(0, BR * 0.62, -0.01, 0x35302f); for (let i = 0; i < 5; i++) { const a = al() * TOUR, d = al.entre(0, 1.2); trait(a, d, d + al.entre(1, 2.2), 0.028, -0.004, C.noir); }      // entailles laissées par la lame
  rond(0, 0.7, -0.005, C.tache2); for (let i = 0; i < 8; i++) trait(i / 8 * TOUR + 0.2, 0.4, al.entre(1.4, 2.9), 0.09, -0.006, C.tache);
  // Rigoles : elles partent des potences et des murs vers le billot. En phase 2, elles prennent feu (pieges.js)
  const rigole = (x, z) => { const dx = BX - x, dz = BZ - z, l = Math.hypot(dx, dz) - BR - 0.4, a = Math.atan2(dz, dx), c = Math.cos(a), s = Math.sin(a), w = 0.17, q = (u, v, y) => [x + c * u - s * v, y, z + s * u + c * v]; plat([q(0.8, -w - 0.08, -0.016), q(l, -w - 0.08, -0.016), q(l, w + 0.08, -0.016), q(0.8, w + 0.08, -0.016)], C.pierre2); plat([q(0.8, -w, -0.01), q(l, -w, -0.01), q(l, w, -0.01), q(0.8, w, -0.01)], C.rigole); };
  for (const q of AR.rigoles) rigole(tx(q.x), tz(q.y));
  // Paille et os, à plat
  for (let i = 0; i < 90; i++) { const c = i % 6, x = [-14.5, 14.5, X0 + 1.4, X1 - 1.4, -10, 9][c] + al.entre(-1.6, 1.6), z = [Z0 + 1, Z0 + 1, 8, -8, 13, 4][c] + al.entre(-1.4, 1.4), a = al() * TOUR, l = al.entre(0.25, 0.5); if (x < X0 + 0.3 || x > X1 - 0.3 || z < Z0 + 0.3) continue; sol.tige([x - Math.cos(a) * l, 0.01, z - Math.sin(a) * l], [x + Math.cos(a) * l, 0.02, z + Math.sin(a) * l], 0.02, 0.012, i % 9 ? 0x7a6636 : C.os, { cotes: 3 }); }

  // ---------- murs ----------
  // Appareil de pierres du point (x0, z0) sur la longueur l, dans la direction a (la salle est à droite de a) ; trous : [abscisse, demi-largeur, hauteur]
  function mur(x0, z0, a, l, haut, trous) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x0 + c * u + s * v, z0 + s * u - c * v];
    const [mx, mz] = P(l / 2, 1.1); boite(pierre, mx, haut / 2, mz, l + 2, haut, 0.4, C.noir, -a);
    const h = 0.78;
    for (let r = 0; r * h < haut - 0.1; r++) for (let u = -(r % 2) * 0.8 - al.entre(0, 0.3); u < l + 0.4;) {
      const w = al.entre(1.2, 2.1), a0 = Math.max(-0.4, u), a1 = Math.min(l + 0.4, u + w), y = r * h + h / 2, v = al();
      u += w;
      if (a1 - a0 < 0.2) continue;
      const m = (a0 + a1) / 2, T = trous.find(t => a1 > t[0] - t[1] + 0.1 && a0 < t[0] + t[1] - 0.1 && y < t[2]);
      if (T) {      // la pierre s'arrête au bord du passage
        for (const [b0, b1] of [[a0, Math.min(a1, T[0] - T[1])], [Math.max(a0, T[0] + T[1]), a1]]) if (b1 - b0 > 0.15) { const [px, pz] = P((b0 + b1) / 2, 0.5); boite(pierre, px, y, pz, b1 - b0 - 0.05, h - 0.05, 0.95, v < 0.5 ? C.pierre : C.pierre3, -a); }
        continue;
      }
      const [px, pz] = P(m, 0.5 + al.entre(-0.06, 0.06)); boite(pierre, px, y, pz, a1 - a0 - 0.05, h - 0.05, 1, r < 1 && v < 0.3 ? C.mousse : v < 0.4 ? C.pierre2 : v < 0.85 ? C.pierre : C.pierre3, -a);
    }
    const [cx, cz] = P(l / 2, 0.45); boite(pierre, cx, haut + 0.1, cz, l + 1, 0.28, 1.35, C.pierre2, -a);
  }
  // Porte de cachot : arche, fond noir, barreaux (relevés quand un condamné sort : voir ouvrir)
  const PORTE = 1.15, HP = 2.75, grilles = [];
  function cachot(x, z, a) {      // a : direction vers la salle
    const c = Math.cos(a), s = Math.sin(a), R = (u, v) => [x + c * v - s * u, z + s * v + c * u];      // u : le long du mur, v : vers la salle
    const [fx, fz] = R(0, -1.1); boite(pierre, fx, HP / 2, fz, 0.1, HP, PORTE * 2, C.noir, -a);
    for (const q of [-1, 1]) { const [px, pz] = R(q * (PORTE + 0.12), 0); boite(pierre, px, HP / 2, pz, 1.2, HP + 0.2, 0.34, C.pierre3, -a); }
    const [lx, lz] = R(0, 0.02); boite(pierre, lx, HP + 0.18, lz, 1.24, 0.5, PORTE * 2 + 0.7, C.pierre3, -a);
    const f = new Forme(graine(640 + grilles.length), 0.1);
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) * PORTE * 0.38; f.tige([0, 0, u], [0, HP, u], 0.065, 0.065, i % 3 ? C.fer : C.rouille, { cotes: 5 }); f.tige([0, 0, u], [0, -0.22, u], 0.06, 0.005, C.fer, { cotes: 4 }); }
    for (const y of [0.55, 1.4, 2.25]) boite(f, 0, y, 0, 0.09, 0.12, PORTE * 2, C.fer2);
    const g = new T3.Group(); g.position.set(x + c * 0.1, 0, z + s * 0.1); g.rotation.y = -a; g.userData = { f, x, z, t: 0 }; grilles.push(g); gp.add(g);
  }
  const nord = AR.portes.filter(p => p.y < M.y0 + 20), ouest = AR.portes.filter(p => p.x < M.x0 + 20), est = AR.portes.filter(p => p.x > M.x1 - 20);
  const GRANDE = 2.7, HG = 4.3;
  mur(X0, Z0, 0, X1 - X0, 5.5, [...nord.map(p => [tx(p.x) - X0, PORTE, HP]), [-X0, GRANDE, HG]]);
  mur(X0, Z1, -Math.PI / 2, Z1 - Z0, 3.9, ouest.map(p => [Z1 - tz(p.y), PORTE, HP]));
  mur(X1, Z0, Math.PI / 2, Z1 - Z0, 3.9, est.map(p => [tz(p.y) - Z0, PORTE, HP]));
  for (const p of nord) cachot(tx(p.x), Z0 - 0.45, Math.PI / 2);
  for (const p of ouest) cachot(X0 - 0.45, tz(p.y), 0);
  for (const p of est) cachot(X1 + 0.45, tz(p.y), Math.PI);
  // Muret du sud
  boite(pierre, 0, 0.24, Z1 + 0.55, X1 - X0 + 2, 0.66, 0.95, C.pierre2); for (let x = X0 - 0.4; x < X1 + 0.4;) { const l = al.entre(1.1, 2); boite(pierre, x + l / 2, 0.62, Z1 + 0.55, l - 0.06, 0.2, 1.1, al() < 0.5 ? C.pierre : C.pierre3); x += l; }
  // Grande porte du nord : arche massive, herse remontée dont on voit les pointes, nuit derrière
  boite(pierre, 0, HG / 2, Z0 - 1.5, GRANDE * 2, HG, 0.1, C.noir);
  for (const q of [-1, 1]) { boite(pierre, q * (GRANDE + 0.35), HG / 2 + 0.1, Z0 - 0.35, 0.75, HG + 0.4, 1.5, C.pierre3); boite(pierre, q * (GRANDE + 0.35), 0.35, Z0 - 0.3, 1, 0.7, 1.75, C.pierre2); }
  for (let i = 0; i < 9; i++) { const a = Math.PI * (i + 0.5) / 9, r = GRANDE + 0.35; boite(pierre, Math.cos(a) * r, HG + 0.15 + Math.sin(a) * 0.75, Z0 - 0.32, 0.86, 0.62, 1.55, i % 2 ? C.pierre3 : C.pierre, 0, a - Math.PI / 2); }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * GRANDE * 0.23; fer.tige([x, HG + 0.6, Z0 - 0.7], [x, HG - 1.15, Z0 - 0.7], 0.08, 0.08, i % 3 ? C.fer : C.rouille, { cotes: 5 }); fer.tige([x, HG - 1.15, Z0 - 0.7], [x, HG - 1.6, Z0 - 0.7], 0.11, 0.005, C.fer, { cotes: 4 }); }
  boite(fer, 0, HG - 0.95, Z0 - 0.7, GRANDE * 2, 0.14, 0.12, C.fer2); boite(fer, 0, HG - 0.1, Z0 - 0.7, GRANDE * 2, 0.14, 0.12, C.fer2);
  // Couperet et croc croisés au-dessus de la porte
  { const y = 6.5, z = Z0 - 0.1; for (const s of [-1, 1]) bois.tige([-s * 1.3, y - 0.8, z], [s * 1.25, y + 0.75, z + 0.1 * s], 0.09, 0.08, C.bois3, { cotes: 6 }); boite(fer, 1.35, y + 0.55, z + 0.12, 1.1, 0.8, 0.07, C.acier, 0, 0.55); fer.chaine([[-1.25, y + 0.75, z, 0.07], [-1.55, y + 1.05, z, 0.07], [-1.95, y + 0.95, z, 0.06], [-2.0, y + 0.6, z, 0.045], [-1.75, y + 0.45, z, 0.008]], C.acier, { cotes: 5 }); }
  // Bannières déchirées
  for (const [x, l] of [[-5.2, 3.3], [5.2, 3.1], [-15.5, 2.6], [15.5, 2.7]]) { const n = 6, L = Array.from({ length: 5 }, (_, r) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n - 0.5; return [x + u * 1.5, 5.1 - l * r / 4 + (r === 4 ? ((i * 7) % 3) * 0.24 : 0), Z0 + 0.16 + Math.sin(i * 1.7 + r) * 0.07]; })); bois.nappe(L, (a, y, b) => (Math.abs(a - x) < 0.16 || Math.abs(y - 4.1) < 0.14 ? C.os : y < 3 ? C.toile2 : C.toile)); bois.tige([x - 0.95, 5.15, Z0 + 0.16], [x + 0.95, 5.15, Z0 + 0.16], 0.055, 0.055, C.bois3, { cotes: 5 }); }
  // Fers pendus aux murs latéraux
  for (const [x, s] of [[X0 + 0.05, 1], [X1 - 0.05, -1]]) for (const z of [-11.5, -4.3, 4.6, 12.5]) for (const d of [-0.45, 0.45]) { chaine(fer, [x, 2.9, z + d], [x + s * 0.12, 1.5, z + d], 0.02, 0.085); fer.geo(new T3.TorusGeometry(0.2, 0.05, 4, 8), new T3.Matrix4().makeRotationY(Math.PI / 2).setPosition(x + s * 0.14, 1.28, z + d), C.fer2); }

  // ---------- potences ----------
  // Un gros poteau (l'obstacle), un bras vers l'extérieur et ce qui y pend : corde ou cage. Rien n'avance vers le milieu de la salle
  AR.piliers.forEach((p, i) => {
    const x = tx(p.x), z = tz(p.y), s = x < 0 ? -1 : 1, r = p.r / U, h = 4.3;
    pierre.tige([x, 0, z], [x, 0.34, z], r + 0.02, r * 0.92, C.pierre3, { cotes: 9 }); pierre.tige([x, 0.32, z], [x, 0.56, z], r * 0.82, r * 0.74, C.pierre, { cotes: 9 });
    boite(bois, x, h / 2 + 0.3, z, 0.74, h, 0.74, C.bois, 0.06 * (i - 1)); for (const y of [0.95, 2.7]) boite(fer, x, y, z, 0.84, 0.2, 0.84, C.fer2, 0.06 * (i - 1));
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) bois.tige([x + dx * 0.78, 0.5, z + dz * 0.78], [x + dx * 0.3, 1.7, z + dz * 0.3], 0.13, 0.11, C.bois2, { cotes: 4 });
    boite(bois, x + s * 1.1, h + 0.25, z, 3.1, 0.42, 0.46, C.bois3); bois.tige([x + s * 0.3, h - 1.1, z], [x + s * 1.45, h + 0.1, z], 0.13, 0.13, C.bois2, { cotes: 4 });
    const bx = x + s * 2.25;
    if (p.pend === 'corde') {      // corde et son nœud
      bois.tige([bx, h + 0.1, z], [bx, 2.9, z], 0.05, 0.05, C.corde, { cotes: 5 }); bois.tige([bx, 2.95, z], [bx, 2.45, z], 0.1, 0.1, C.corde, { cotes: 6 }); bois.geo(new T3.TorusGeometry(0.34, 0.05, 4, 10).scale(0.8, 1.15, 1), new T3.Matrix4().makeRotationY(Math.PI / 2).setPosition(bx, 2.08, z), C.corde);
    } else {      // cage à gibet
      chaine(fer, [bx, h + 0.1, z], [bx, 3.35, z], 0, 0.1); const pts = [[3.3, 0.04], [3.0, 0.42], [2.2, 0.5], [1.4, 0.44], [1.05, 0.2]];
      for (let k = 0; k < 7; k++) { const a = k / 7 * TOUR; fer.chaine(pts.map(([y, q]) => [bx + Math.cos(a) * q, y, z + Math.sin(a) * q, 0.04]), k % 2 ? C.fer : C.rouille, { cotes: 4 }); }
      for (const [y, q] of pts.slice(1, 4)) fer.geo(new T3.TorusGeometry(q, 0.045, 4, 12), new T3.Matrix4().makeRotationX(Math.PI / 2).setPosition(bx, y, z), C.fer2);
      bois.boule([bx, 1.45, z], 0.2, [1, 0.85, 1], C.os, { detail: 1 }); bois.tige([bx - 0.2, 1.25, z], [bx + 0.24, 1.3, z + 0.1], 0.04, 0.04, C.os, { cotes: 4 }); bois.tige([bx, 1.2, z - 0.2], [bx + 0.05, 1.32, z + 0.22], 0.04, 0.04, C.os, { cotes: 4 });
    }
  });

  // ---------- feux ----------
  function brasero(x, z, h = 1.25) {
    for (let i = 0; i < 3; i++) { const a = i / 3 * TOUR + 0.4; fer.tige([x + Math.cos(a) * 0.52, 0, z + Math.sin(a) * 0.52], [x + Math.cos(a) * 0.2, h, z + Math.sin(a) * 0.2], 0.05, 0.05, C.fer2, { cotes: 4 }); }
    fer.tige([x, h - 0.12, z], [x, h + 0.22, z], 0.3, 0.56, C.fer, { cotes: 9 }); feu.boule([x, h + 0.2, z], 0.44, [1, 0.35, 1], 0x8a2008, { detail: 1 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TOUR, r = i ? 0.24 : 0; feu.tige([x + Math.cos(a) * r, h + 0.2, z + Math.sin(a) * r], [x + Math.cos(a) * r * 0.5, h + 0.65 + (i % 3) * 0.22, z + Math.sin(a) * r * 0.5], 0.17, 0.01, i % 2 ? 0xff7a1c : 0xffb84a, { cotes: 5 }); }
  }
  function torche(x, y, z, nx, nz) { fer.tige([x, y - 0.3, z], [x + nx * 0.4, y, z + nz * 0.4], 0.05, 0.05, C.fer2, { cotes: 4 }); bois.tige([x + nx * 0.34, y - 0.25, z + nz * 0.34], [x + nx * 0.44, y + 0.3, z + nz * 0.44], 0.07, 0.1, C.bois2, { cotes: 5 }); feu.tige([x + nx * 0.45, y + 0.28, z + nz * 0.45], [x + nx * 0.47, y + 0.85, z + nz * 0.47], 0.15, 0.01, 0xff8a24, { cotes: 5 }); feu.tige([x + nx * 0.45, y + 0.28, z + nz * 0.45], [x + nx * 0.46, y + 0.6, z + nz * 0.46], 0.09, 0.01, 0xffd070, { cotes: 5 }); }
  for (const s of [-1, 1]) { brasero(s * 8.2, Z0 + 0.75); brasero(s * 12.5, Z1 - 0.45, 0.9); torche(s < 0 ? X0 : X1, 2.7, 0.4, -s, 0); torche(s * 3.75, 3, Z0 + 0.35, 0, 1); }

  // ---------- la lame ----------
  const fl = new Forme(graine(66), 0.06), LL = BR, lame = new T3.Group();      // aussi large que le billot : là où elle blesse
  for (const e of [-1, 1]) {      // couperet géant suspendu, le fil vers le bas, légèrement en biais comme une guillotine
    fl.nappe([[[-LL, 2.7, 0.22 * e], [LL, 2.7, 0.22 * e]], [[-LL, 1.0, 0.18 * e], [LL, 0.6, 0.18 * e]]], C.fer); fl.nappe([[[-LL, 1.0, 0.18 * e], [LL, 0.6, 0.18 * e]], [[-LL, 0.35, 0], [LL, -0.05, 0]]], C.fil);
    for (const x of [-3.4, -1.7, 0, 1.7, 3.4]) fl.boule([x, 1.9, 0.2 * e], 0.24, [1, 1, 0.3], C.noir, { detail: 1 });
    for (const [x, y, r] of [[-4, 0.95, 0.35], [-1.4, 0.8, 0.3], [0.9, 0.75, 0.45], [3.5, 0.65, 0.3]]) fl.boule([x, y, 0.16 * e], r, [1.4, 0.8, 0.15], C.toile, { detail: 1, bosse: 0.2 });
  }
  boite(fl, 0, 2.9, 0, LL * 2 + 0.1, 0.55, 0.75, C.bois2); for (const s of [-1, 1]) { boite(fl, s * (LL - 0.2), 2.9, 0, 0.3, 0.7, 0.9, C.fer2); chaine(fl, [s * (LL - 0.4), 3.2, 0], [s * (LL - 0.4), 22, 0], 0, 0.2); }

  // ---------- maillages ----------
  const std = (col, o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: T3.DoubleSide, ...o }); m.color.setScalar(col); return m; };
  const maille = (f, m, ombre = true, ou = gp) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = true; o.frustumCulled = false; ou.add(o); return o; };
  const ferM = std(1.5, { roughness: 0.5, metalness: 0.3 }), feuM = new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  maille(sol, std(1.5), false); maille(pierre, std(1.5)); maille(bois, std(1.5)); maille(fer, ferM); maille(feu, feuM, false).receiveShadow = false;
  for (const g of grilles) { maille(g.userData.f, ferM, true, g); g.userData.f = null; }
  // Deux couperets en croix : à eux deux, ils couvrent le billot
  { const q = maille(fl, ferM, true, lame), croix = q.clone(); croix.rotation.y = Math.PI / 2; croix.scale.setScalar(0.985); lame.add(croix); } gp.add(lame); lame.visible = false; lame.position.set(BX, 30, BZ);

  const pieges = creerPieges(std(1.5), ferM, C); gp.add(pieges.gp);

  let avant = null, chute = 9, haut = 30;
  /** k : avancement de l'exécution (0 à 1), ou null quand il n'y en a pas */
  function executer(k) { if (k !== null) { lame.visible = true; chute = 9; const vise = 13.5 - 4.5 * Math.min(1, k * 1.6); haut = Math.min(haut, 26); haut += (vise - haut) * 0.06; if (k > 0.965) haut = Math.max(0.1, haut * (1 - (k - 0.965) / 0.035)); } }
  /** La lame touche le billot, puis remonte */
  function tomber() { lame.visible = true; haut = 0.05; chute = 0; }
  function cacher() { lame.visible = false; haut = 30; chute = 9; }
  function ouvrir(x, y) { let m = null, d = 60 / U; for (const g of grilles) { const l = Math.hypot(g.userData.x - tx(x), g.userData.z - tz(y)); if (l < d + 1) { d = l; m = g; } } if (m) m.userData.t = 1.5; }
  function maj(t, furie = 0) {
    const dt = avant === null ? 0 : Math.min(0.1, Math.max(0, t - avant)); avant = t;
    for (const g of grilles) { const u = g.userData; u.t -= dt; const k = u.t > 1.1 ? (1.5 - u.t) / 0.4 : u.t > 0 ? Math.min(1, u.t / 0.5) : 0; g.position.y = 2.5 * k * k * (3 - 2 * k); }
    if (lame.visible) {
      if (chute < 9) { chute += dt; if (chute > 0.9) haut += dt * (4 + (chute - 0.9) * 16); if (haut > 26) { lame.visible = false; haut = 30; chute = 9; } }
      lame.position.set(BX + (haut > 1 ? Math.sin(t * 1.3) * 0.05 * haut * 0.2 : 0), haut, BZ); lame.rotation.y = 0.35; lame.rotation.z = haut > 1 ? Math.sin(t * 1.1) * 0.02 : 0;
    }
    feuM.color.setScalar(1.05 + 0.14 * Math.sin(t * 11) + 0.09 * Math.sin(t * 27) + furie * 0.25);
  }
  return { gp, maj, ouvrir, executer, tomber, cacher, pieges: pieges.maj, temoins: pieges.temoins };
}
