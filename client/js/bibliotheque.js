// Arène du niveau 5 : la bibliothèque maudite. Construite en code (mêmes murs, mêmes rayonnages et mêmes trous que shared/arene.js) :
// parquet sombre, grand tapis brodé d'un sceau, murs de livres, cierges, et quatre rayonnages qui glissent d'un plan à l'autre.
//
// Les murs du nord et des côtés montent haut ; celui du sud, devant la caméra, n'est qu'un muret de livres : il ne cache personne.

import * as T3 from 'three';
import { W, H, ARENES, RAYONNAGE } from '/shared/arene.js';
import { Forme, graine } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const AR = ARENES.bibliotheque, M = AR.murs, X0 = tx(M.x0), X1 = tx(M.x1), Z0 = tz(M.y0), Z1 = tz(M.y1), CX = tx(AR.centre.x), CZ = tz(AR.centre.y);
const TOUR = Math.PI * 2;
const lisse = k => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

// [x, z, hauteur, couleur, intensité] : lumières partagées avec les autres arènes (voir nid.js)
const CIERGE = 0xffa850, ARCANE = 0x9a5cff;
export const LUEURS_BIBLIO = [
  [-11, Z0 + 2.2, 3.6, CIERGE, 1.9], [0, Z0 + 1.8, 3.4, ARCANE, 1.7], [11, Z0 + 2.2, 3.6, CIERGE, 1.9],
  [X0 + 2, -1, 3.2, CIERGE, 1.6], [X1 - 2, -1, 3.2, CIERGE, 1.6], [CX, CZ, 5.5, ARCANE, 0.9],
  [-10, Z1 - 3, 3.4, CIERGE, 1.4], [10, Z1 - 3, 3.4, CIERGE, 1.4],
];

const C = { bois: 0x4a2d1a, bois2: 0x3a2214, bois3: 0x5e3b22, sombre: 0x1a0f0a, noir: 0x07050a, parquet: 0x46301f, parquet2: 0x3b281a, parquet3: 0x523a26, tapis: 0x1b2a36, tapis2: 0x20323f, or: 0xb08a3a, or2: 0x8a6a2c, papier: 0x9c9070, papier2: 0x857a5e, cire: 0xe0d4b0, fer: 0x4a4a54, laiton: 0xa87e34 };
const RELIURES = [0x6a2422, 0x7c3428, 0x2c4660, 0x24584c, 0x5a4a24, 0x4a2c5c, 0x7a5a2c, 0x33303c, 0x8a6a48, 0x3c5a34];

export function creerBiblio() {
  const gp = new T3.Group(), al = graine(5055);
  const sol = new Forme(graine(51), 0.09), bois = new Forme(graine(52), 0.1), livres = new Forme(graine(53), 0.14), arcane = new Forme(graine(54), 0.12), feu = new Forme(graine(55), 0.1);
  const boite = (f, x, y, z, lx, ly, lz, teinte, ry = 0, rz = 0) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().makeRotationFromEuler(new T3.Euler(0, ry, rz, 'YXZ')).setPosition(x, y, z), teinte);
  const reliure = () => RELIURES[Math.floor(al() * RELIURES.length)];

  // ---------- parquet et tapis ----------
  sol.nappe([[[-40, -0.3, -30], [40, -0.3, -30]], [[-40, -0.3, 32], [40, -0.3, 32]]], C.noir);
  const LAME = 0.92;
  for (let i = 0; X0 - 0.5 + i * LAME < X1 + 0.5; i++) for (let z = Z0 - 0.5 - al.entre(0, 3.5); z < Z1 + 0.5;) {
    const l = al.entre(2.6, 4.6), x = X0 - 0.5 + i * LAME, a = Math.max(z, Z0 - 0.5), b = Math.min(z + l, Z1 + 0.6), v = al();
    if (b > a) sol.nappe([[[x + 0.02, -0.03, a + 0.02], [x + LAME - 0.02, -0.03, a + 0.02]], [[x + 0.02, -0.03, b - 0.02], [x + LAME - 0.02, -0.03, b - 0.02]]], v < 0.3 ? C.parquet2 : v < 0.85 ? C.parquet : C.parquet3);
    z += l;
  }
  // Tapis rond : bandes concentriques, puis un sceau brodé d'or (étoile à sept branches et œil au centre)
  const rond = (r0, r1, y, teinte, n = 56, cx = CX, cz = CZ) => sol.nappe([r1, r0].map(r => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * TOUR; return [cx + Math.cos(t) * Math.max(r, 1e-4), y, cz + Math.sin(t) * Math.max(r, 1e-4)]; })), teinte);
  rond(0, 7.4, -0.018, C.tapis); rond(6.6, 7.0, -0.012, C.or2); rond(5.2, 5.3, -0.012, C.or2); rond(1.25, 1.4, -0.012, C.or); rond(0, 0.55, -0.012, C.or);
  const trait = (x0, z0, x1, z1, e, teinte, y = -0.011) => { const d = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / d * e, nz = (x1 - x0) / d * e; sol.nappe([[[x0 - nx, y, z0 - nz], [x0 + nx, y, z0 + nz]], [[x1 - nx, y, z1 - nz], [x1 + nx, y, z1 + nz]]].reverse(), teinte); };
  for (let i = 0; i < 7; i++) { const a = i / 7 * TOUR - Math.PI / 2, b = (i + 3) / 7 * TOUR - Math.PI / 2; trait(CX + Math.cos(a) * 5.2, CZ + Math.sin(a) * 5.2, CX + Math.cos(b) * 5.2, CZ + Math.sin(b) * 5.2, 0.055, C.or2); }
  for (let i = 0; i < 28; i++) { const a = i / 28 * TOUR; trait(CX + Math.cos(a) * 5.55, CZ + Math.sin(a) * 5.55, CX + Math.cos(a + (i % 3 - 1) * 0.05) * 6.3, CZ + Math.sin(a + (i % 3 - 1) * 0.05) * 6.3, i % 2 ? 0.05 : 0.09, C.or2); }
  for (let i = 0; i < 72; i++) { const a = i / 72 * TOUR; trait(CX + Math.cos(a) * 7.4, CZ + Math.sin(a) * 7.4, CX + Math.cos(a) * 7.75, CZ + Math.sin(a) * 7.75, 0.03, C.papier2, -0.02); }
  // Chemin de tapis vers l'entrée, au sud
  sol.nappe([[[-1.7, -0.02, CZ + 7.2], [1.7, -0.02, CZ + 7.2]], [[-1.7, -0.02, Z1 + 0.4], [1.7, -0.02, Z1 + 0.4]]], C.tapis2); for (const s of [-1, 1]) trait(s * 1.45, CZ + 7.4, s * 1.45, Z1 + 0.4, 0.07, C.or2);

  // Feuilles éparpillées et livres tombés, tous assez plats pour qu'on voie bien qu'on marche dessus
  for (let i = 0; i < 55; i++) {
    const x = al.entre(X0 + 0.6, X1 - 0.6), z = al.entre(Z0 + 0.8, Z1 - 0.8), a = al() * TOUR, c = Math.cos(a), s = Math.sin(a), l = 0.27, h = 0.37, q = (u, v) => [x + c * u - s * v, 0.012 + (i % 4) * 0.004, z + s * u + c * v];
    sol.nappe([[q(-l, -h), q(l, -h)], [q(-l, h), q(l, h)]], i % 3 ? C.papier2 : C.papier); for (let k = -2; k <= 2; k++) sol.nappe([[q(-l * 0.7, k * 0.12 - 0.015), q(l * 0.7 - (k === 2 ? 0.2 : 0), k * 0.12 - 0.015)], [q(-l * 0.7, k * 0.12 + 0.015), q(l * 0.7 - (k === 2 ? 0.2 : 0), k * 0.12 + 0.015)]].map(r => r.map(([a1, b1, c1]) => [a1, b1 + 0.003, c1])), 0x5a5048);
    if (i % 5 === 0) { boite(livres, x + 0.9, 0.04, z + 0.4, 0.6, 0.11, 0.42, reliure(), a); boite(livres, x + 0.9, 0.045, z + 0.4, 0.55, 0.07, 0.44, C.papier2, a); }
  }

  // ---------- murs de livres ----------
  // Une travée : montants, planches, livres de hauteurs inégales. o origine au pied du mur, a direction du mur (vers la salle : à gauche de a)
  const PROF = 0.95, RANG = 1.02;
  function travee(px, pz, a, large, rangs, plein = 1) {
    const cos = Math.cos(a), sin = Math.sin(a), P = (u, v) => [px + cos * u + sin * v, pz + sin * u - cos * v];      // v : vers l'intérieur du mur
    const dans = (f, u, y, v, lu, ly, lv, teinte, rz = 0) => { const [x, z] = P(u, v); boite(f, x, y, z, lu, ly, lv, teinte, -a, rz); };
    const haut = rangs * RANG;
    dans(bois, large / 2, haut / 2, PROF + 0.05, large, haut, 0.1, C.sombre);
    for (const u of [0, large]) dans(bois, u, haut / 2 + 0.05, PROF / 2 - 0.04, 0.17, haut + 0.1, PROF + 0.12, C.bois3);
    for (let r = 0; r <= rangs; r++) dans(bois, large / 2, r * RANG, PROF / 2, large, 0.1, PROF, r % 2 ? C.bois : C.bois2);
    for (let r = 0; r < rangs; r++) for (let u = 0.12; u < large - 0.16;) {
      const l = al.entre(0.11, 0.27), h = al.entre(0.58, 0.88), v = al();
      if (u + l > large - 0.08) break;
      if (v < 0.07 * (2 - plein)) { u += al.entre(0.2, 0.7); continue; }      // trou
      if (v < 0.13) { let y = r * RANG + 0.05; for (let k = 0; k < 3; k++) { dans(livres, u + 0.32, y + 0.08, 0.4, 0.62, 0.15, 0.5, reliure()); y += 0.16; } u += 0.68; continue; }      // pile couchée
      const penche = v > 0.9 ? 0.16 : 0, t = reliure();
      dans(livres, u + l / 2 + penche * 0.2, r * RANG + 0.05 + h / 2, 0.34, l - 0.015, h, 0.6, t, penche);
      if (v > 0.55) dans(livres, u + l / 2 + penche * 0.2, r * RANG + 0.05 + h * 0.72, 0.335, l, 0.05, 0.61, C.or2, penche);
      u += l + penche * 0.6;
    }
  }
  /** Mur du point (x0, z0) sur la longueur l, dans la direction a ; trous : abscisses des passages d'où s'envolent les grimoires */
  function mur(x0, z0, a, l, rangs, trous = []) {
    const cos = Math.cos(a), sin = Math.sin(a), DEMI = 1.35;
    const bornes = [0, ...trous.flatMap(t => [t - DEMI, t + DEMI]), l];
    for (let i = 0; i < bornes.length; i += 2) { const d = bornes[i + 1] - bornes[i], n = Math.max(1, Math.round(d / 2.9)); for (let k = 0; k < n; k++) travee(x0 + cos * (bornes[i] + d * k / n), z0 + sin * (bornes[i] + d * k / n), a, d / n, rangs); }
    // Trou : la travée a éclaté, il n'en reste que des planches rompues autour d'une déchirure violette
    for (const t of trous) {
      const X = (u, v) => [x0 + cos * u + sin * v, z0 + sin * u - cos * v], haut = rangs * RANG, passe = Math.min(haut - 0.9, 2.9);
      const [mx, mz] = X(t, PROF + 0.35); boite(bois, mx, haut / 2, mz, DEMI * 2, haut, 0.1, C.noir, -a);
      const pts = Array.from({ length: 15 }, (_, k) => { const q = k / 14 * TOUR, r = 0.78 + 0.22 * Math.sin(k * 2.7 + t), [px, pz] = X(t + Math.cos(q) * DEMI * 0.8 * r, PROF + 0.12); return [px, 1.55 + Math.sin(q) * 1.35 * r, pz]; });
      pts[14] = pts[0]; const [cx, cz] = X(t, PROF + 0.12); arcane.nappe([pts, pts.map(() => [cx, 1.55, cz])], () => (al() < 0.5 ? 0x8a4cff : 0x5a20c0));
      for (let y = passe + 0.1; y < haut; y += RANG) { const [px, pz] = X(t, PROF / 2); boite(bois, px, y, pz, DEMI * 2, 0.1, PROF, C.bois); for (let u = t - DEMI + 0.2; u < t + DEMI - 0.2; u += 0.24) if (al() < 0.8 && y + 0.9 < haut + 0.2) { const h = al.entre(0.5, 0.8), [bx, bz] = X(u, 0.34); boite(livres, bx, y + 0.05 + h / 2, bz, 0.2, h, 0.6, reliure(), -a); } }
      for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, y = 0.35 + k * 0.42, [ax, az] = X(t + s * DEMI, 0.4), [bx, bz] = X(t + s * (DEMI - al.entre(0.3, 0.75)), al.entre(-0.1, 0.5)); bois.tige([ax, y, az], [bx, y + al.entre(-0.25, 0.25), bz], 0.09, 0.02, k % 3 ? C.bois : C.bois3, { cotes: 4 }); }
      for (let k = 0; k < 7; k++) { const [bx, bz] = X(t + al.entre(-1.3, 1.3), al.entre(-0.9, 0.3)); boite(livres, bx, 0.06, bz, 0.55, 0.12, 0.4, reliure(), al() * TOUR); }
    }
    // Corniche
    const [cx, cz] = [x0 + cos * l / 2 + sin * PROF / 2, z0 + sin * l / 2 - cos * PROF / 2]; boite(bois, cx, rangs * RANG + 0.12, cz, l + 0.3, 0.24, PROF + 0.35, C.bois3, -a);
  }
  const nord = AR.portes.filter(p => p.y < M.y0 + 20), ouest = AR.portes.filter(p => p.x < M.x0 + 20), est = AR.portes.filter(p => p.x > M.x1 - 20);
  mur(X0, Z0, 0, X1 - X0, 6, nord.map(p => tx(p.x) - X0));
  mur(X0, Z1, -Math.PI / 2, Z1 - Z0, 4, ouest.map(p => Z1 - tz(p.y)));
  mur(X1, Z0, Math.PI / 2, Z1 - Z0, 4, est.map(p => tz(p.y) - Z0));
  // Muret du sud : un seul rang, vu de dos
  boite(bois, 0, 0.28, Z1 + 0.5, X1 - X0 + 2, 0.7, 0.9, C.bois2); boite(bois, 0, 0.67, Z1 + 0.5, X1 - X0 + 2.2, 0.1, 1.05, C.bois3);
  for (let x = X0; x < X1;) { const l = al.entre(0.4, 0.8); if (al() < 0.45) { let y = 0.72; for (let k = 0; k < 1 + Math.floor(al() * 3); k++) { boite(livres, x + l / 2, y + 0.07, Z1 + 0.5, l, 0.13, 0.5, reliure(), al.entre(-0.2, 0.2)); y += 0.14; } } x += l + al.entre(0.1, 0.8); }

  // ---------- cierges, échelles et pupitre ----------
  function cierge(x, y, z, h) { bois.tige([x, y, z], [x, y + h, z], 0.09, 0.075, C.cire, { cotes: 6 }); feu.boule([x, y + h + 0.14, z], 0.075, [1, 2, 1], 0xffb050, { detail: 0 }); feu.boule([x, y + h + 0.1, z], 0.045, [1, 1.6, 1], 0xfff0c0, { detail: 0 }); }
  function chandelier(x, z, h) {
    bois.tige([x, 0, z], [x, 0.12, z], 0.42, 0.3, C.fer, { cotes: 8 }); bois.tige([x, 0.1, z], [x, h, z], 0.07, 0.06, C.fer, { cotes: 6 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TOUR + 0.3, r = 0.42; bois.tige([x, h - 0.25, z], [x + Math.cos(a) * r, h, z + Math.sin(a) * r], 0.04, 0.04, C.fer, { cotes: 4 }); cierge(x + Math.cos(a) * r, h, z + Math.sin(a) * r, al.entre(0.22, 0.42)); }
    cierge(x, h, z, 0.5);
  }
  for (const [x, z] of [[-11, Z0 + 0.75], [11, Z0 + 0.75], [X0 + 0.75, -1], [X1 - 0.75, -1], [X0 + 0.8, Z1 - 0.8], [X1 - 0.8, Z1 - 0.8]]) chandelier(x, z, 2.3);
  for (let i = 0; i < 40; i++) { const m = i % 3, x = m ? (m === 1 ? X0 + 0.35 : X1 - 0.35) : al.entre(X0, X1), z = m ? al.entre(Z0, Z1) : Z0 + 0.3; if (AR.portes.some(p => Math.hypot(tx(p.x) - x, tz(p.y) - z) < 2)) continue; cierge(x, 0, z, al.entre(0.15, 0.5)); }
  for (const [x, s] of [[-7.2, 1], [8.4, -1]]) for (const d of [-0.32, 0.32]) { bois.tige([x + d, 0, Z0 + 1.05], [x + d + s * 0.1, 5.6, Z0 + 0.05], 0.06, 0.05, C.bois3, { cotes: 4 }); if (d > 0) for (let k = 1; k < 10; k++) bois.tige([x - 0.32 + s * k * 0.01, k * 0.56, Z0 + 1.05 - k * 0.1], [x + 0.32 + s * k * 0.01, k * 0.56, Z0 + 1.05 - k * 0.1], 0.035, 0.035, C.bois, { cotes: 4 }); }
  // Vitrail de lune au-dessus du trou central
  for (const [r, t] of [[1.5, C.bois3], [1.32, 0x2a2050]]) arcane.geo(new T3.CylinderGeometry(r, r, 0.12, 20), new T3.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 7.4, Z0 - 0.9 + (r < 1.4 ? 0.06 : 0)), t);

  // ---------- rayonnages mobiles ----------
  // Une bibliothèque à deux faces, assez basse pour laisser voir la tête des joueurs qui passent derrière
  const L = RAYONNAGE.longueur / U, E = RAYONNAGE.epaisseur / U, HAUT = 2.05;
  const rayons = AR.rayons.map((_, i) => {
    const fb = new Forme(graine(60 + i), 0.1), fl = new Forme(graine(70 + i), 0.14), ff = new Forme(graine(80 + i), 0.1), ar = graine(90 + i), rel = () => RELIURES[Math.floor(ar() * RELIURES.length)];
    boite(fb, 0, 0.09, 0, L - 0.05, 0.18, E, C.bois2); boite(fb, 0, HAUT / 2, 0, L - 0.3, HAUT, 0.12, C.sombre); boite(fb, 0, HAUT + 0.02, 0, L, 0.14, E + 0.1, C.bois3); boite(fb, 0, HAUT / 2 + 0.05, 0, L - 0.3, 0.09, E - 0.12, C.bois);
    for (const s of [-1, 1]) {      // joues arrondies, comme l'obstacle lui-même, avec un médaillon
      fb.geo(new T3.CylinderGeometry(E / 2, E / 2, HAUT, 10, 1, false, 0, Math.PI), new T3.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(s * (L / 2 - E / 2), HAUT / 2, 0), C.bois);
      boite(fb, s * (L / 2 - E / 2 - 0.05), HAUT / 2, 0, 0.12, HAUT, E, C.bois3); fb.boule([s * (L / 2 - 0.02), HAUT * 0.62, 0], 0.22, [0.35, 1, 1], C.laiton, { detail: 0 });
      for (let r = 0; r < 2; r++) for (let u = -L / 2 + E / 2 + 0.06; u < L / 2 - E / 2 - 0.2;) { const l = ar.entre(0.12, 0.27), h = ar.entre(0.55, 0.8); if (ar() < 0.08) { u += 0.3; continue; } const t = rel(); boite(fl, u + l / 2, 0.18 + r * 0.95 + h / 2 - (r ? 0.02 : 0), s * 0.46, l - 0.015, h, 0.66, t); if (ar() > 0.5) boite(fl, u + l / 2, 0.18 + r * 0.95 + h * 0.72, s * 0.465, l, 0.05, 0.67, C.or2); u += l; }
    }
    // Dessus : piles de livres, rouleaux et cierges
    for (let k = 0; k < 4; k++) { const x = -L / 2 + 0.9 + k * (L - 1.8) / 3 + ar.entre(-0.3, 0.3); if (k === i % 4) { for (const [dx, dz, h] of [[0, 0, 0.42], [0.22, 0.2, 0.26], [-0.18, 0.18, 0.3]]) { fb.tige([x + dx, HAUT + 0.08, dz], [x + dx, HAUT + 0.08 + h, dz], 0.08, 0.07, C.cire, { cotes: 6 }); ff.boule([x + dx, HAUT + 0.22 + h, dz], 0.075, [1, 2, 1], 0xffb050, { detail: 0 }); } continue; } let y = HAUT + 0.09; for (let q = 0; q < 1 + Math.floor(ar() * 3); q++) { boite(fl, x, y + 0.08, ar.entre(-0.2, 0.2), 0.75, 0.15, 0.55, rel(), ar.entre(-0.5, 0.5)); y += 0.16; } }
    return { formes: [fb, fl, ff], gp: new T3.Group(), x: 0, z: 0, a: 0, de: null, vers: null };
  });

  // ---------- maillages ----------
  const std = (col, o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: T3.DoubleSide, ...o }); m.color.setScalar(col); return m; };
  const maille = (f, m, ombre = true, ou = gp) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = true; o.frustumCulled = false; ou.add(o); return o; };
  const boisM = std(1.5), livreM = std(1.55, { roughness: 0.75 });
  maille(sol, std(1.45), false); maille(bois, boisM); maille(livres, livreM);
  const arcaneM = new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide, toneMapped: false }), feuM = new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const [f, m] of [[arcane, arcaneM], [feu, feuM]]) maille(f, m, false).receiveShadow = false;
  for (const r of rayons) { r.formes.forEach((f, i) => maille(f, [boisM, livreM, feuM][i], i < 2, r.gp)); r.formes = null; gp.add(r.gp); }

  // ---------- glissement des rayonnages ----------
  const DUREE = 0.5;
  let plan = -1, k = 1, tremble = 0;
  const placer = (r, q) => { r.x = q.x; r.z = q.z; r.a = q.a; r.gp.position.set(q.x, 0, q.z); r.gp.rotation.set(0, -q.a, 0); };
  /** Plan des rayonnages d'après le serveur ; tout : sans mouvement (arrivée en cours de partie). @returns vrai s'ils se mettent à glisser */
  function ranger(n, tout) {
    n %= AR.plans.length;
    if (n === plan) return false;
    const direct = tout || plan < 0; plan = n; k = direct ? 1 : 0;
    AR.plans[n].forEach((q, i) => {
      const r = rayons[i], v = { x: tx(q.x), z: tz(q.y), a: q.a };
      if (!direct) { let d = (v.a - r.a) % Math.PI; if (d > Math.PI / 2) d -= Math.PI; if (d < -Math.PI / 2) d += Math.PI; r.de = { x: r.x, z: r.z, a: r.a }; r.vers = { ...v, a: r.a + d }; }      // un rayonnage a deux faces : il tourne du côté le plus court
      else placer(r, v);
    });
    return !direct;
  }
  let avant = null;
  function maj(t, furie = 0) {
    const dt = avant === null ? 0 : Math.min(0.1, Math.max(0, t - avant)); avant = t;
    if (k < 1) { k = Math.min(1, k + dt / DUREE); const e = lisse(k); for (const r of rayons) placer(r, { x: r.de.x + (r.vers.x - r.de.x) * e, z: r.de.z + (r.vers.z - r.de.z) * e, a: r.de.a + (r.vers.a - r.de.a) * e }); }
    else if (tremble > 0) rayons.forEach((r, i) => { r.gp.position.set(r.x + Math.sin(t * 61 + i) * 0.05, Math.abs(Math.sin(t * 47 + i * 2)) * 0.04, r.z + Math.cos(t * 53 + i) * 0.05); });
    else rayons.forEach(r => r.gp.position.set(r.x, 0, r.z));
    feuM.color.setScalar(1.05 + 0.12 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23));
    const v = 0.75 + 0.2 * Math.sin(t * 1.7) + furie * (0.5 + 0.25 * Math.sin(t * 6)); arcaneM.color.setRGB(v * (1 + furie * 0.7), v * (1 - furie * 0.45), v * (1 - furie * 0.1));
  }
  return { gp, maj, ranger, trembler(oui) { tremble = oui ? 1 : 0; }, rayons: () => rayons.map(r => ({ x: r.x, z: r.z, a: r.a, l: L })) };
}
