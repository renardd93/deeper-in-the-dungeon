// Arène du niveau 2 : le nid de la Matriarche. Construite en code (mêmes murs et mêmes obstacles que
// shared/arene.js), en low-poly : roche, soie, cocons, terriers et grappes d'œufs luisants.

import * as T3 from 'three';
import { W, H, ARENES } from '/shared/arene.js';
import { Forme, graine } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const A = ARENES.nid.murs, COL = ARENES.nid.colonnes.map(q => [tx(q.x), tz(q.y)]);      // tout le décor suit les murs et les colonnes
const X0 = tx(A.x0), X1 = tx(A.x1), Z0 = tz(A.y0), Z1 = tz(A.y1);

// Lumières du nid : [x, z, hauteur, couleur, intensité]. Autant que de torches et de braseros dans la salle
// du Gardien : on déplace les mêmes lumières au lieu d'en créer (sinon tous les matériaux se recompilent).
const VERT = 0x4affb0, VIOLET = 0xa060ff, AMBRE = 0xffa050;
export const LUEURS = [
  [X0 + 4.4, Z0 + 3.6, 3.4, VERT, 1.6], [tx(472), Z0 + 1.2, 3.2, VIOLET, 2.2], [X1 - 4.4, Z0 + 3.6, 3.4, VERT, 1.6],
  [X0 + 1.4, Z1 - 3.4, 2.4, VIOLET, 1.8], [X1 - 1.4, Z1 - 3.2, 2.4, AMBRE, 1.5], [COL[1][0], COL[1][1] + 1.8, 2.2, VERT, 1.5],
  [COL[3][0], COL[3][1] + 1.6, 2.0, VERT, 1.3], [COL[0][0], COL[0][1] + 1.8, 2.2, VIOLET, 1.3],
];

const C = { roche: 0x3c3444, roche2: 0x2c2634, roche3: 0x4c4256, terre: 0x2b242b, terre2: 0x322931, mousse: 0x29332e, soie: 0xbcb6ac, soie2: 0x908a88, noir: 0x060508, os: 0xcfc4a8, fer: 0x5a5c66, oeuf: 0x1f7a52 };

// ---------- texture de toile (rayons + spirale), partagée par toutes les toiles ----------
let texToile = null;
export function textureToile() {
  if (texToile) return texToile;
  const T = 512, c = document.createElement('canvas'); c.width = c.height = T;
  const g = c.getContext('2d'), al = graine(42), n = 17, m = T / 2;
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  const angles = Array.from({ length: n }, (_, i) => (i + al.entre(-0.25, 0.25)) / n * Math.PI * 2);
  const bouts = angles.map(() => m * al.entre(0.84, 0.99));
  const pt = (i, r) => [m + Math.cos(angles[i % n]) * r, m + Math.sin(angles[i % n]) * r];
  g.lineWidth = 3; g.globalAlpha = 0.95;
  angles.forEach((_, i) => { g.beginPath(); g.moveTo(m, m); g.lineTo(...pt(i, bouts[i])); g.stroke(); });
  for (let k = 1; k <= 13; k++) {
    g.lineWidth = k % 4 ? 1.8 : 2.8; g.globalAlpha = k % 4 ? 0.7 : 0.95;
    for (let i = 0; i < n; i++) {
      const r0 = k / 13.5 * m * (1 + al.entre(-0.02, 0.02)), r1 = k / 13.5 * m;
      if (r0 > bouts[i] || r1 > bouts[(i + 1) % n] || al() < 0.05) continue;
      const a = pt(i, r0), b = pt(i + 1, r1);
      // Chaque fil pend un peu vers le centre
      const mx = m + ((a[0] + b[0]) / 2 - m) * 0.9, my = m + ((a[1] + b[1]) / 2 - m) * 0.9;
      g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(mx, my, ...b); g.stroke();
    }
  }
  texToile = new T3.CanvasTexture(c); texToile.anisotropy = 4;
  return texToile;
}

export function creerNid() {
  const gp = new T3.Group(), al = graine(2027);
  const sol = new Forme(graine(2), 0.07), roche = new Forme(graine(3), 0.13), soie = new Forme(graine(4), 0.08), lueur = new Forme(graine(6), 0.2);
  // Bruit lisse à une dimension, pour des parois irrégulières mais continues
  const bruit = g0 => { const v = Array.from({ length: 200 }, graine(g0)); return x => { x = Math.abs(x) + 3; const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return v[i % 200] * (1 - k) + v[(i + 1) % 200] * k; }; };

  // ---------- sol : terre et roche, sous les marquages (jamais au-dessus de 0,02) ----------
  const nx = 66, nz = 48, gx0 = -30, gx1 = 30, gz0 = Z0 - 4.2, gz1 = Z1 + 6, bs = bruit(8), bs2 = bruit(9);
  const hs = Array.from({ length: nz + 1 }, () => Array.from({ length: nx + 1 }, () => -al() * 0.1 + 0.02));
  const pts = hs.map((l, i) => l.map((h, j) => [gx0 + (gx1 - gx0) * (j + ((i % 2) - 0.5) * 0.4) / nx, h, gz0 + (gz1 - gz0) * i / nz]));
  sol.nappe(pts, (x, y, z) => {
    if (x < X0 - 0.5 || x > X1 + 0.5 || z > Z1 + 0.6) return C.noir;
    const n = bs(x * 0.45 + 40) * 0.6 + bs2(z * 0.5 + 40) * 0.4 + (al() - 0.5) * 0.25;
    return n > 0.68 ? C.mousse : n > 0.5 ? C.terre2 : n > 0.34 ? C.terre : C.roche2;
  });

  // ---------- parois de la grotte ----------
  // dessus(u, v) → point ; u le long du mur, v de bas (0) en haut (1)
  function paroi(long, n, haut, place, g0) {
    const b1 = bruit(g0), b2 = bruit(g0 + 1), nv = 5, l = [];
    for (let i = 0; i <= n; i++) {
      const u = long * i / n, h = haut * (0.82 + b1(u * 0.5) * 0.4), rang = [];
      for (let k = 0; k <= nv; k++) {
        const v = k / nv, creux = b2(u * 0.9 + k * 7.3) * 0.75 + v * v * 0.9;       // la paroi recule, jamais dans la salle
        rang.push(place(u, k === 0 ? 0.12 : creux + 0.12, v * h));
      }
      rang.push(place(u, 3.6, h * 0.96));
      l.push(rang);
    }
    roche.nappe(l, (x, y) => { const q = al(); return y < 0.7 && q < 0.35 ? C.mousse : q < 0.3 ? C.roche2 : q < 0.75 ? C.roche : C.roche3; });
  }
  const LX = X1 - X0 + 6, LZ = Z1 - Z0 + 4;
  paroi(LX, 40, 4.6, (u, p, y) => [X0 - 3 + u, y, Z0 - p], 21);
  paroi(LZ, 34, 3.0, (u, p, y) => [X0 - p, y, Z1 + 1.5 - u], 31);
  paroi(LZ, 34, 3.0, (u, p, y) => [X1 + p, y, Z0 - 2 + u], 41);
  paroi(LX, 40, 0.55, (u, p, y) => [X1 + 3 - u, y, Z1 + p], 51);

  // ---------- outils de décor ----------
  const fil = (a, b, r = 0.035, creux = 0.12) => {
    // Un fil de soie qui pend un peu entre deux points
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), p = [];
    for (let i = 0; i <= 4; i++) { const k = i / 4; p.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * L * creux, a[2] + (b[2] - a[2]) * k, r]); }
    soie.chaine(p, C.soie, { cotes: 3, ouvert: true });
  };
  // Cocon : proie emballée. reste : ce qui dépasse encore de la soie
  function cocon(x, y, z, L, { couche = 0, dir = 0, reste = '' } = {}) {
    const c = Math.cos(dir), s = Math.sin(dir), pt = (k, r) => (couche ? [x + c * (k - 0.5) * L, y + r * 0.8, z + s * (k - 0.5) * L] : [x, y + k * L, z]);
    const prof = [0.03, 0.17, 0.25, 0.27, 0.22, 0.2, 0.13, 0.02].map(v => v * L * 0.9);
    soie.chaine(prof.map((r, i) => [...pt(i / (prof.length - 1), L * 0.24), r]), [C.soie, C.soie2], { cotes: 7 });
    const [ex, ey, ez] = pt(couche ? 0.98 : 0.06, L * 0.24);
    if (reste === 'crane') { roche.boule([ex, ey, ez], 0.2, [1, 1.1, 0.95], C.os); for (const q of [-0.07, 0.07]) roche.boule([ex + c * 0.15 - s * q, ey + 0.04, ez + s * 0.15 + c * q + (couche ? 0 : 0.17)], 0.045, [1, 1, 1], C.noir, { detail: 0 }); }
    if (reste === 'main') for (let i = 0; i < 4; i++) roche.tige([ex, ey, ez], [ex + c * 0.45 - s * (i - 1.5) * 0.12, ey + 0.1 + (i % 2) * 0.06, ez + s * 0.45 + c * (i - 1.5) * 0.12], 0.035, 0.02, C.os, { cotes: 4 });
    if (reste === 'epee') { roche.tige([ex, ey, ez], [ex + c * 0.95, ey + 0.25, ez + s * 0.95], 0.06, 0.03, C.fer, { cotes: 4 }); }
  }
  // Grappe d'œufs luisants, collée à la paroi (décor : plus petits et plus verts que ceux du boss)
  function grappe(x, z, n, e, y = 0) {
    for (let i = 0; i < n; i++) {
      const a = al() * 6.28, d = Math.sqrt(al()) * e, r = al.entre(0.12, 0.24);
      lueur.boule([x + Math.cos(a) * d, y + r * 0.7 + (e - d) * 0.35, z + Math.sin(a) * d * 0.8], r, [1, 1.2, 1], C.oeuf, { detail: 0 });
    }
    soie.boule([x, y, z], e, [1.15, 0.28, 1], C.soie2, { bosse: 0.2 });
  }

  // ---------- colonnes de roche prises dans la toile ----------
  const ar = ARENES.nid, sommets = [];
  ar.colonnes.forEach((q, i) => {
    const x = tx(q.x), z = tz(q.y), r = q.r / U, h = al.entre(3.6, 4.5), l = [];
    const ph = al() * 6;
    for (let k = 0; k <= 6; k++) {
      const v = k / 6, rr = r * (1.02 - 0.42 * Math.sin(Math.min(1, v * 1.15) * Math.PI) + 0.06 * Math.sin(k * 2 + ph)), rang = [];
      for (let a = 0; a <= 9; a++) { const an = -a / 9 * Math.PI * 2, b = 1 - 0.13 * (0.5 + 0.5 * Math.sin((a % 9) * 2.4 + k * 1.7 + ph)); rang.push([x + Math.cos(an) * rr * b, v * h, z + Math.sin(an) * rr * b]); }
      l.push(rang);
    }
    roche.nappe(l, (_x, y) => (y < 0.6 ? C.roche2 : al() < 0.3 ? C.roche3 : C.roche));
    roche.boule([x, h, z], r * 0.95, [1, 0.4, 1], C.roche3, { bosse: 0.18 });
    // Bandes de soie enroulées
    for (const v of [0.24, 0.42, 0.72]) {
      const rr = r * (1.05 - 0.42 * Math.sin(Math.min(1, v * 1.15) * Math.PI)), y = v * h, p = [];
      for (let a = 0; a <= 10; a++) { const an = a / 10 * Math.PI * 2; p.push([x + Math.cos(an) * rr, y + Math.sin(an + ph) * 0.22, z + Math.sin(an) * rr, 0.075]); }
      soie.chaine(p, [C.soie, C.soie2], { cotes: 4, ouvert: true });
    }
    if (i % 2 === 0) cocon(x + r * 0.75, h * 0.34, z + r * 0.72, 1.35, { reste: i === 2 ? 'crane' : '' });
    sommets.push([x, h, z]);
  });

  // ---------- coins : amas de soie ----------
  ar.amas.forEach((q, i) => {
    const x = tx(q.x), z = tz(q.y), r = q.r / U, h = i < 2 ? 2.4 : 1.1, l = [];
    for (let k = 0; k <= 5; k++) {
      const v = k / 5, rang = [];
      for (let a = 0; a <= 18; a++) { const an = -a / 18 * Math.PI * 2, b = 1 - 0.09 * (0.5 + 0.5 * Math.sin((a % 18) * 1.9 + k + i)); rang.push([x + Math.cos(an) * r * Math.cos(v * Math.PI / 2) * b, Math.sin(v * Math.PI / 2) * h, z + Math.sin(an) * r * Math.cos(v * Math.PI / 2) * b]); }
      l.push(rang);
    }
    soie.nappe(l, () => (al() < 0.5 ? 0x5c5660 : al() < 0.5 ? 0x7a7478 : 0x48424e));
    const sx = x < 0 ? 1 : -1, sz = z < 0 ? 1 : -1;
    grappe(x + sx * r * 0.62, z + sz * r * 0.62, 9, 0.75, h * 0.42);
    cocon(x + sx * r * 0.95, 0, z + sz * r * 0.2, 1.5, { couche: 1, dir: al() * 0.6 + (sx < 0 ? Math.PI : 0), reste: ['crane', 'epee', 'main', 'crane'][i] });
  });

  // ---------- terriers d'où sortent les petites araignées ----------
  for (const q of ar.portes) {
    const nord = q.y < A.y0 + 30, x = nord ? tx(q.x) : X1, z = nord ? Z0 : tz(q.y), n = 14, l = [];
    // Entonnoir de soie : de l'anneau extérieur vers le trou
    for (const [r, p] of [[1.55, 0.06], [1.3, 0.3], [0.95, 0.16], [0.8, -0.5]]) {
      l.push(Array.from({ length: n + 1 }, (_, a) => {
        const an = a / n * Math.PI * 2, rr = r * (1 + 0.08 * Math.sin((a % n) * 2.3)), h = Math.max(-0.02, 0.85 + Math.sin(an) * rr), c = Math.cos(an) * rr;
        return nord ? [x + c, h, z + p] : [x - p, h, z + c];
      }));
    }
    soie.nappe(l, () => (al() < 0.5 ? C.soie2 : 0x6c666a), { });
    const trou = Array.from({ length: n + 1 }, (_, a) => { const an = a / n * Math.PI * 2, rr = 0.98, h = Math.max(0, 0.85 + Math.sin(an) * rr), c = Math.cos(an) * rr; return nord ? [x + c, h, z + 0.1] : [x - 0.1, h, z + c]; });
    roche.nappe([trou, trou.map(() => (nord ? [x, 0.8, z + 0.1] : [x - 0.1, 0.8, z]))], C.noir);
    for (let i = 0; i < 6; i++) { const an = al.entre(0.1, 3.0), r2 = al.entre(2.1, 3.0), c = Math.cos(an), s = Math.sin(an); fil(nord ? [x + c * 1.4, 0.85 + s * 1.4, z + 0.2] : [x - 0.2, 0.85 + s * 1.4, z + c * 1.4], nord ? [x + c * r2, 0.6 + s * r2, z - 0.3] : [x + 0.3, 0.6 + s * r2, z + c * r2], 0.03, 0.04); }
  }

  // ---------- fils tendus, proies suspendues, ossements ----------
  const [c0, c1, c2, c3] = sommets, bas = ([x, y, z], k = 0.93) => [x, y * k, z];
  fil(bas(c0), [tx(230), 3.6, Z0], 0.05); fil(bas(c0), [X0, 2.6, tz(160)], 0.05); fil(bas(c0, 0.8), [tx(400), 3.9, Z0], 0.04);
  fil(bas(c1), [tx(610), 3.9, Z0], 0.05); fil(bas(c1), [tx(740), 3.8, Z0], 0.05); fil(bas(c2), [X1, 2.7, tz(200)], 0.05); fil(bas(c2, 0.8), [X1, 2.4, tz(440)], 0.04);
  fil(bas(c1, 0.9), bas(c2, 0.9), 0.045, 0.1); fil(bas(c3), [X0, 2.4, tz(440)], 0.045, 0.1);
  for (const [x, z, y] of [[tx(255), Z0 + 0.9, 1.0], [tx(660), Z0 + 0.8, 1.2], [X0 + 0.9, tz(210), 0.8]]) { cocon(x, y, z, 1.6, { reste: al() < 0.5 ? 'crane' : '' }); fil([x, y + 1.55, z], [x, 3.8, z - 0.5], 0.035, 0); }
  for (const [x, z, d, r] of [[tx(150), Z1 - 0.8, 0.2, 'main'], [tx(455), Z1 - 0.7, 3.0, 'crane'], [tx(700), Z1 - 0.8, 0.1, 'epee'], [X0 + 0.9, tz(300), 1.5, ''], [tx(655), Z0 + 0.8, 0.1, 'main']]) cocon(x, 0, z, al.entre(1.3, 1.8), { couche: 1, dir: d, reste: r });
  grappe(tx(472), Z0 + 0.35, 14, 0.8); grappe(X0 + 0.4, tz(385), 9, 0.65); grappe(X1 - 0.35, tz(350), 9, 0.65); grappe(X0 + 0.4, tz(70), 9, 0.65); grappe(COL[1][0] + 0.4, COL[1][1] + 1.25, 6, 0.45); grappe(COL[3][0] - 0.3, COL[3][1] + 1.3, 6, 0.45); grappe(COL[0][0] + 0.3, COL[0][1] + 1.45, 6, 0.45);
  for (let i = 0; i < 70; i++) {
    const x = al.entre(X0 + 1, X1 - 1), z = al.entre(Z0 + 0.8, Z1 - 0.8), a = al() * 6.28, L = al.entre(0.2, 0.5);
    if (Math.hypot(x, z - tz(280)) < 3) continue;
    if (i % 2) roche.tige([x, 0.05, z], [x + Math.cos(a) * L, 0.05, z + Math.sin(a) * L], 0.045, 0.035, C.os, { cotes: 4 });
    else roche.boule([x, 0.03, z], al.entre(0.1, 0.28), [1.2, 0.6, 1], C.roche2, { detail: 0, ry: a });
  }

  for (const q of ar.toiles) {
    const x = tx(q.x), z = tz(q.y), r = q.r / U, n = Math.round(r * 2.6);
    for (let i = 0; i < n; i++) {
      const a = (i + al.entre(-0.2, 0.2)) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = r + al.entre(0.25, 0.7);
      soie.chaine([[x + c * r * 0.72, 0.03, z + s * r * 0.72, 0.03], [x + c * r * 0.96, 0.08, z + s * r * 0.96, 0.05], [x + c * e, 0.02, z + s * e, 0.02]], C.soie, { cotes: 3 });
      soie.boule([x + c * r * 0.97, 0.06, z + s * r * 0.97], 0.1, [1.3, 0.7, 1.3], C.soie, { detail: 0 });
    }
  }

  // ---------- maillages ----------
  const std = (col, o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, side: T3.DoubleSide, ...o }); m.color.setScalar(col); return m; };
  const maille = (f, m, ombre = true) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = true; o.frustumCulled = false; gp.add(o); return o; };
  maille(sol, std(1.9, { side: T3.FrontSide }), false); maille(roche, std(2.1)); maille(soie, std(1.4));
  const mLueur = std(1, { emissive: 0x18a868, emissiveIntensity: 0.75 });
  maille(lueur, mLueur, false);

  // ---------- grandes toiles (texture transparente) ----------
  const mToile = o => new T3.MeshStandardMaterial({ map: textureToile(), transparent: true, depthWrite: false, side: T3.DoubleSide, roughness: 1, color: 0xd8d4e0, ...o });
  const toileMur = mToile({ opacity: 0.55 }), toileSol = mToile({ opacity: 0.6, color: 0xc8c4d4 });
  const plan = new T3.PlaneGeometry(1, 1);
  const toile = (m, x, y, z, l, h, rx, ry, rz) => { const o = new T3.Mesh(plan, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.set(l, h, 1); o.receiveShadow = true; gp.add(o); };
  // Toiles au sol qui ralentissent : dessinées à la taille exacte de la zone, avec des fils ancrés tout autour
  ar.toiles.forEach((q, i) => { const d = q.r / U * 2.08; toile(toileSol, tx(q.x), 0.026 + i * 0.001, tz(q.y), d, d, -Math.PI / 2, 0, 0.3 + i * 0.8); });
  toile(toileMur, tx(300), 2.9, Z0 + 0.35, 4.6, 4.4, -0.12, 0, 0.4); toile(toileMur, tx(655), 3.0, Z0 + 0.35, 5, 4.6, -0.12, 0, 1.4);
  toile(toileMur, X0 + 1.7, 3.2, Z0 + 1.7, 6.2, 5.2, -0.25, Math.PI / 4, 0.8); toile(toileMur, X1 - 1.7, 3.2, Z0 + 1.7, 6.2, 5.2, -0.25, -Math.PI / 4, 0.2);
  toile(toileMur, X0 + 0.35, 2.2, tz(300), 4.4, 3.6, -0.1, Math.PI / 2, 0.5); toile(toileMur, X1 - 0.35, 2.2, tz(200), 3.6, 3.6, -0.1, -Math.PI / 2, 0.9);

  // furie (0 → 1) : seconde phase du combat, les œufs du décor virent au pourpre sombre et battent plus vite
  // (surtout pas à l'orange : c'est la couleur des œufs du boss sur le point d'éclore)
  const vert = new T3.Color(0x18a868), pourpre = new T3.Color(0x5a0848), blanc = new T3.Color(0xffffff), terne = new T3.Color(0x602050);
  let pouls = 0, avant = 0;
  return { gp, maj(t, furie = 0) {
    pouls += Math.min(0.1, Math.max(0, t - avant)) * (1.7 + furie * 4); avant = t;
    mLueur.emissive.copy(vert).lerp(pourpre, furie); mLueur.color.copy(blanc).lerp(terne, furie);
    mLueur.emissiveIntensity = 0.7 + Math.sin(pouls) * (0.18 + furie * 0.2);
  } };
}
