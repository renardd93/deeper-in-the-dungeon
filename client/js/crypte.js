// Arène du niveau 3 : la crypte inondée. Construite en code (mêmes murs, colonnes, fosses et îlots que shared/arene.js) :
// dalles usées, niches funéraires, puits d'eau noire, îlots éclairés aux bougies, et l'eau qui monte et descend.
//
// Le haut des îlots est à y = 0, comme le sol des autres niveaux : les zones annoncées au sol restent ainsi toujours visibles,
// au-dessus de l'eau et des îlots. Le fond de la crypte est donc un peu plus bas (y = -PROFOND).

import * as T3 from 'three';
import { W, H, ARENES, SOMMET, hauteurSol, rayonSec } from '/shared/arene.js';
import { Forme, graine } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const AR = ARENES.crypte, A = AR.murs;
const X0 = tx(A.x0), X1 = tx(A.x1), Z0 = tz(A.y0), Z1 = tz(A.y1);
const PAS = 0.38, PROFOND = SOMMET * PAS;      // hauteur 3D d'une unité d'eau, et du fond sous le haut des îlots

/** Hauteur du sol sous un point du jeu, et hauteur de la surface de l'eau à un niveau donné */
export const solY = (x, y) => (hauteurSol(x, y, AR) - SOMMET) * PAS;
export const eauY = n => n * PAS - PROFOND;

// [x, z, hauteur, couleur, intensité] : lumières partagées avec les autres arènes (voir nid.js)
const BOUGIE = 0xffa24a, ONDE = 0x2fd0c4, LUNE = 0x5a8cff;
const [F0, F1, F2] = AR.fosses, [I0, I1, I2] = AR.ilots;
export const LUEURS_CRYPTE = [
  [tx(I0.x), tz(I0.y), 3.4, BOUGIE, 2.0], [tx(I1.x), tz(I1.y), 3.2, BOUGIE, 1.9], [tx(I2.x), tz(I2.y), 3.2, BOUGIE, 1.9],
  [tx(F0.x), Z0 + 1.6, 3.4, ONDE, 2.1], [tx(F1.x) - 1, tz(F1.y) + 2, 2.8, ONDE, 1.9], [tx(F2.x) + 1, tz(F2.y) + 2, 2.8, ONDE, 1.9],
  [X0 + 1.5, tz(300), 3.8, LUNE, 0.8], [X1 - 1.5, tz(300), 3.8, LUNE, 0.8],
];

const C = { dalle: 0x3a4448, dalle2: 0x313a3f, dalle3: 0x455156, joint: 0x141a1d, mur: 0x39434a, mur2: 0x2d363c, mur3: 0x4a565d, noir: 0x040608, mousse: 0x2c3f3a, algue: 0x3c6a3a, os: 0xcfc6ac, bois: 0x4a3426, bois2: 0x5c4430, fer: 0x565c62, rouille: 0x6a4630, cire: 0xe6dcc0, seche: 0x6a6458, seche2: 0x585348, seche3: 0x7a7365 };

export function creerCrypte() {
  const gp = new T3.Group(), al = graine(3033);
  const pierre = new Forme(graine(31), 0.13), sol = new Forme(graine(32), 0.1), divers = new Forme(graine(33), 0.1), feu = new Forme(graine(34), 0.1);
  const pave = (f, x0, y0, z0, x1, y1, z1, teinte, ry = 0) => f.geo(new T3.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new T3.Matrix4().makeRotationY(ry).setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), teinte);
  const dans = (x, z, l, marge = 0) => l.some(q => Math.hypot(x - tx(q.x), z - tz(q.y)) < q.r / U + marge);
  const crane = (f, x, y, z, a, e = 1) => {
    const c = Math.cos(a), s = Math.sin(a);
    f.boule([x, y + 0.17 * e, z], 0.19 * e, [1.05, 1, 0.9], C.os, { detail: 1, ry: -a });
    f.boule([x + c * 0.12 * e, y + 0.06 * e, z + s * 0.12 * e], 0.11 * e, [1, 0.7, 0.9], C.os, { detail: 0 });
    for (const q of [-0.075, 0.075]) f.boule([x + (c * 0.16 - s * q) * e, y + 0.18 * e, z + (s * 0.16 + c * q) * e], 0.045 * e, [1, 1.1, 1], C.noir, { detail: 0 });
  };

  // ---------- fond : grandes dalles usées, joints sombres ----------
  const fond = -PROFOND;
  sol.nappe([[[-32, fond - 0.12, -24], [32, fond - 0.12, -24]], [[-32, fond - 0.12, 26], [32, fond - 0.12, 26]]], C.noir);
  sol.nappe([[[X0 - 0.4, fond - 0.06, Z0 - 0.4], [X1 + 0.4, fond - 0.06, Z0 - 0.4]], [[X0 - 0.4, fond - 0.06, Z1 + 0.4], [X1 + 0.4, fond - 0.06, Z1 + 0.4]]], C.joint);
  const T = 1.72, nx = Math.ceil((X1 - X0) / T), nz = Math.ceil((Z1 - Z0) / T);
  for (let i = 0; i < nz; i++) for (let j = -1; j < nx; j++) {
    const dx = i % 2 ? T / 2 : 0, x0 = Math.max(X0, X0 + j * T + dx + 0.05), x1 = Math.min(X1, X0 + (j + 1) * T + dx - 0.05), z0 = Z0 + i * T + 0.05, z1 = Math.min(Z1, z0 + T - 0.1);
    if (x1 - x0 < 0.2 || z1 - z0 < 0.2) continue;
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    if (dans(x, z, AR.ilots, -0.9) || dans(x, z, AR.fosses, -1.1)) continue;
    const h = () => fond - al() * 0.05, a = [x0, h(), z0], b = [x1, h(), z0], c = [x1, h(), z1], d = [x0, h(), z1], q = al();
    const teinte = q < 0.12 ? C.mousse : q < 0.45 ? C.dalle2 : q < 0.85 ? C.dalle : C.dalle3;
    sol.nappe([[a, b], [d, c]], teinte);
    for (const [u, v] of [[b, a], [c, b], [d, c], [a, d]]) sol.nappe([[u, v], [[u[0], fond - 0.1, u[2]], [v[0], fond - 0.1, v[2]]]], C.joint);
  }

  // ---------- îlots : tertres de pierre sèche, seuls au-dessus de l'eau à marée haute ----------
  AR.ilots.forEach((q, i) => {
    const x = tx(q.x), z = tz(q.y), R = q.r / U, n = 30, l = [];
    for (const k of [1.03, 0.94, 0.85, 0.76, 0.67, 0.58, 0.5, 0.45, 0.3, 0.15, 0.001]) {
      l.push(Array.from({ length: n + 1 }, (_, a) => {
        const an = -(a % n) / n * Math.PI * 2, y = solY(q.x + Math.cos(an) * k * q.r, q.y + Math.sin(an) * k * q.r) - (k > 1 ? 0.12 : 0);
        return [x + Math.cos(an) * k * R, y + (k > 0.45 ? 0.012 * Math.sin((a % n) * 5 + k * 40) : 0), z + Math.sin(an) * k * R];
      }));
    }
    // Pente mouillée et moussue, sommet clair et sec
    sol.nappe(l, (px, py) => { const v = al(); return py < -0.26 ? (v < 0.4 ? C.mousse : C.dalle2) : py < -0.04 ? (v < 0.25 ? C.mousse : v < 0.6 ? C.dalle : C.dalle3) : v < 0.35 ? C.seche2 : v < 0.8 ? C.seche : C.seche3; });
    // Cercle gravé, bougies en bouquets, crânes
    for (let a = 0; a < 26; a++) { const an = a / 26 * Math.PI * 2, r = R * 0.4; pave(divers, x + Math.cos(an) * r - 0.13, 0, z + Math.sin(an) * r - 0.04, x + Math.cos(an) * r + 0.13, 0.015, z + Math.sin(an) * r + 0.04, C.noir, -an + Math.PI / 2); }
    for (let g = 0; g < 5; g++) {
      const an = g / 5 * Math.PI * 2 + i * 0.7 + 0.4, r = R * 0.47, cx = x + Math.cos(an) * r, cz = z + Math.sin(an) * r;
      for (let k = 0; k < 4; k++) {
        const px = cx + al.entre(-0.24, 0.24), pz = cz + al.entre(-0.24, 0.24), h = al.entre(0.14, 0.42);
        divers.tige([px, -0.06, pz], [px, h, pz], 0.075, 0.06, C.cire, { cotes: 6 });
        feu.geo(new T3.ConeGeometry(0.045, 0.17, 5), new T3.Matrix4().setPosition(px, h + 0.1, pz), 0xffd890);
      }
      divers.boule([cx, -0.02, cz], 0.3, [1, 0.12, 1], C.cire, { detail: 0 });
      if (g % 2 === 0) crane(divers, x + Math.cos(an + 0.5) * r, -0.03, z + Math.sin(an + 0.5) * r, an + 0.5);
    }
  });

  // ---------- fosses : margelle de blocs disjoints, qui dépasse à marée haute ----------
  AR.fosses.forEach((q, i) => {
    const x = tx(q.x), z = tz(q.y), R = q.r / U, n = 17;
    for (let a = 0; a < n; a++) {
      const an = a / n * Math.PI * 2 + i, r = R - 0.05 + al.entre(-0.06, 0.06), h = al() < 0.18 ? -0.16 : al.entre(0.02, 0.2), l = Math.PI * 2 * R / n * 0.46;
      pave(pierre, x + Math.cos(an) * r - 0.34, fond - 0.1, z + Math.sin(an) * r - l, x + Math.cos(an) * r + 0.34, h, z + Math.sin(an) * r + l, al() < 0.3 ? C.mousse : al() < 0.5 ? C.mur : C.mur3, -an);
    }
    for (let a = 0; a < 7; a++) { const an = al() * 6.28, r = R + 0.3, px = x + Math.cos(an) * r, pz = z + Math.sin(an) * r; divers.chaine([[px, 0.02, pz, 0.06], [px + Math.cos(an) * 0.35, -0.2, pz + Math.sin(an) * 0.35, 0.05], [px + Math.cos(an + 0.3) * 0.8, fond + 0.02, pz + Math.sin(an + 0.3) * 0.8, 0.015]], C.algue, { cotes: 4 }); }
  });

  // ---------- colonnes : trois debout, une brisée ; l'eau y a laissé sa marque ----------
  AR.piliers.forEach((q, i) => {
    const x = tx(q.x), z = tz(q.y), r = q.r / U, h = [5.2, 4.8, 2.1, 5.0][i], n = 10, l = [];
    const teinte = (_x, y) => (y < 0.05 ? (al() < 0.5 ? C.mousse : C.mur2) : al() < 0.3 ? C.mur3 : C.mur);
    pave(pierre, x - r * 1.02, fond - 0.1, z - r * 1.02, x + r * 1.02, fond + 0.3, z + r * 1.02, C.mur2, 0.3 * i);
    for (let k = 0; k <= 7; k++) { const v = k / 7, rr = r * (k % 3 === 1 ? 0.93 : 0.84); l.push(Array.from({ length: n + 1 }, (_, a) => { const an = -(a % n) / n * Math.PI * 2; return [x + Math.cos(an) * rr, fond + 0.2 + v * h + (k === 7 && i === 2 ? 0.45 * Math.sin((a % n) * 2.1) : 0), z + Math.sin(an) * rr]; })); }
    pierre.nappe(l, teinte);
    if (i !== 2) { pierre.tige([x, h - 0.35, z], [x, h, z], r * 0.9, r * 1.25, C.mur3, { cotes: n }); pave(pierre, x - r * 1.2, h, z - r * 1.2, x + r * 1.2, h + 0.35, z + r * 1.2, C.mur, 0.3 * i); }
    else { pierre.boule([x, h - 0.2, z], r * 0.72, [1, 0.4, 1], C.mur3, { bosse: 0.25 }); pierre.tige([x + 1.5, fond + 0.45, z + 0.8], [x + 3.2, fond + 0.4, z + 1.5], 0.55, 0.5, C.mur, { cotes: 8 }); }
    // Chaîne rouillée enroulée
    for (let k = 0; k < 14; k++) { const an = k * 0.62 + i, y = 1.1 + k * 0.05; divers.boule([x + Math.cos(an) * r * 0.92, y, z + Math.sin(an) * r * 0.92], 0.085, [1.3, 0.7, 0.8], C.rouille, { detail: 0, ry: -an + 1.57 }); }
  });

  // ---------- murs ----------
  // Appareil de pierres : rangées de blocs en quinconce, avec une face un peu irrégulière
  function appareil(long, haut, place, g) {
    const a2 = graine(g), rang = 0.72;
    for (let k = 0, y = fond - 0.1; y < haut; k++, y += rang) {
      let u = k % 2 ? -0.7 : 0;
      while (u < long) {
        const l = a2.entre(1.15, 1.9), u0 = Math.max(0, u), u1 = Math.min(long, u + l) - 0.05, p = a2.entre(0, 0.14), y1 = Math.min(haut + a2.entre(-0.12, 0.12), y + rang - 0.05);
        if (u1 - u0 > 0.1) pierre.nappe([[place(u0, y, p), place(u1, y, p)], [place(u0, y1, p), place(u1, y1, p)], [place(u0, y1, p + 1.2), place(u1, y1, p + 1.2)]].reverse(), y < 0.1 ? (a2() < 0.55 ? C.mousse : C.mur2) : a2() < 0.25 ? C.mur3 : a2() < 0.5 ? C.mur2 : C.mur);
        u += l;
      }
    }
  }
  pave(pierre, X0 - 6, fond - 0.2, Z0 - 6, X1 + 6, 4.5, Z0 - 0.35, C.noir); pave(pierre, X0 - 6, fond - 0.2, Z0 - 1, X0 - 0.35, 2.9, Z1 + 4, C.noir); pave(pierre, X1 + 0.35, fond - 0.2, Z0 - 1, X1 + 6, 2.9, Z1 + 4, C.noir); pave(pierre, X0 - 6, fond - 0.2, Z1 + 0.35, X1 + 6, 0.2, Z1 + 5, C.noir);
  appareil(X1 - X0 + 0.4, 4.6, (u, y, p) => [X0 - 0.2 + u, y, Z0 - p], 71);
  appareil(Z1 - Z0 + 1, 3.0, (u, y, p) => [X0 - p, y, Z1 + 0.5 - u], 72);
  appareil(Z1 - Z0 + 1, 3.0, (u, y, p) => [X1 + p, y, Z0 - 0.5 + u], 73);
  appareil(X1 - X0 + 0.4, 0.25, (u, y, p) => [X1 + 0.2 - u, y, Z1 + p], 74);
  // Contreforts et niches funéraires du mur du fond
  for (let i = 0; i < 6; i++) { const x = X0 + (X1 - X0) * (i + 0.5) / 6 + (i === 2 ? -1.1 : i === 3 ? 1.1 : 0); pave(pierre, x - 0.45, fond - 0.1, Z0 - 0.2, x + 0.45, 4.9, Z0 + 0.35, i % 2 ? C.mur3 : C.mur); pave(pierre, x - 0.6, 4.3, Z0 - 0.3, x + 0.6, 4.7, Z0 + 0.5, C.mur3); }
  for (let i = 1; i < 6; i++) {
    const x = X0 + (X1 - X0) * i / 6, l = i === 3 ? 1.5 : 1.25, h = 2.9, n = 10, arc = Array.from({ length: n + 1 }, (_, a) => { const an = Math.PI * a / n; return [x + Math.cos(an) * l, 1.55 + Math.sin(an) * (h - 1.55), Z0 + 0.05]; });
    pierre.nappe([[[x + l, fond, Z0 + 0.05], ...arc, [x - l, fond, Z0 + 0.05]], Array.from({ length: n + 3 }, () => [x, 0.9, Z0 + 0.05])], C.noir);
    for (let a = 0; a < n; a++) { const an = Math.PI * (a + 0.5) / n; pave(pierre, x + Math.cos(an) * (l + 0.18) - 0.2, 1.55 + Math.sin(an) * (h - 1.4) - 0.17, Z0 - 0.1, x + Math.cos(an) * (l + 0.18) + 0.2, 1.55 + Math.sin(an) * (h - 1.4) + 0.17, Z0 + 0.2, a % 2 ? C.mur3 : C.mur); }
    // Cercueil dressé, ou rangées de crânes
    if (i % 2) { for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) crane(divers, x - 0.75 + k * 0.5 + al.entre(-0.05, 0.05), 0.35 + r * 0.62, Z0 + 0.16, Math.PI / 2 + al.entre(-0.4, 0.4), 1.05); for (let r = 0; r < 3; r++) pave(pierre, x - l + 0.05, 0.2 + r * 0.62, Z0, x + l - 0.05, 0.33 + r * 0.62, Z0 + 0.36, C.mur2); }
    else { pave(divers, x - 0.55, fond, Z0 + 0.05, x + 0.55, 2.0, Z0 + 0.32, C.bois); pave(divers, x - 0.42, 0.1, Z0 + 0.3, x + 0.42, 1.85, Z0 + 0.36, C.bois2); pave(divers, x - 0.06, 0.4, Z0 + 0.35, x + 0.06, 1.6, Z0 + 0.4, C.fer); pave(divers, x - 0.26, 1.15, Z0 + 0.35, x + 0.26, 1.27, Z0 + 0.4, C.fer); }
  }
  // Grilles d'égout des murs de côté, d'où sortent des noyés
  for (const s of [-1, 1]) {
    const x = s < 0 ? X0 : X1, z = tz(300), n = 10, d = -s * 0.07, rond = Array.from({ length: n + 1 }, (_, a) => { const an = Math.PI * a / n; return [x + d, fond + Math.sin(an) * 1.9, z + Math.cos(an) * 1.35 * -s]; });
    pierre.nappe([rond, rond.map(() => [x + d, fond + 0.4, z])], C.noir);
    for (let a = 0; a < n; a++) { const an = Math.PI * (a + 0.5) / n; pave(pierre, x - 0.2, fond + Math.sin(an) * 2.05 - 0.18, z + Math.cos(an) * 1.5 - 0.2, x + 0.2, fond + Math.sin(an) * 2.05 + 0.18, z + Math.cos(an) * 1.5 + 0.2, C.mur3); }
    for (const [u, h] of [[-0.9, 1.35], [-0.45, 0.5], [0.45, 1.75], [0.9, 1.4]]) divers.tige([x + d * 2, fond + (h < 1 ? 1.1 : 0), z + u], [x + d * 2 + (h < 1 ? -s * 0.4 : 0), fond + h, z + u * (h < 1 ? 0.6 : 1)], 0.05, 0.05, C.rouille, { cotes: 5 });
  }
  // Algues qui pendent, débris au fond
  for (let i = 0; i < 34; i++) { const x = al.entre(X0 + 0.5, X1 - 0.5), y = al.entre(1.8, 4.4), l = al.entre(0.5, 1.5); divers.chaine([[x, y, Z0 + 0.12, 0.07], [x + al.entre(-0.1, 0.1), y - l * 0.6, Z0 + 0.2, 0.05], [x + al.entre(-0.15, 0.15), y - l, Z0 + 0.16, 0.01]], C.algue, { cotes: 4 }); }
  for (let i = 0; i < 60; i++) {
    const x = al.entre(X0 + 0.6, X1 - 0.6), z = al.entre(Z0 + 0.6, Z1 - 0.6), a = al() * 6.28;
    if (dans(x, z, AR.ilots, 0.1) || dans(x, z, AR.fosses, 0.6)) continue;
    if (i % 5 === 0) crane(divers, x, fond - 0.05, z, a, 0.9);
    else if (i % 5 < 3) divers.tige([x, fond + 0.05, z], [x + Math.cos(a) * 0.4, fond + 0.05, z + Math.sin(a) * 0.4], 0.045, 0.035, C.os, { cotes: 4 });
    else pierre.boule([x, fond + 0.02, z], al.entre(0.12, 0.34), [1.2, 0.6, 1], C.mur2, { detail: 0, ry: a });
  }

  // ---------- maillages ----------
  const std = (col, o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: T3.DoubleSide, ...o }); m.color.setScalar(col); return m; };
  const maille = (f, m, ombre = true) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = true; o.frustumCulled = false; gp.add(o); return o; };
  maille(sol, std(1.95, { roughness: 0.7 }), false); maille(pierre, std(1.9)); maille(divers, std(1.6));
  const flammes = maille(feu, new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false); flammes.receiveShadow = false;

  // ---------- eau ----------
  // Elle est dessinée avant les autres surfaces transparentes et n'écrit pas la profondeur : zones annoncées, anneaux et effets
  // restent visibles par-dessus.
  const temps = { value: 0 }, houle = { value: 0 };
  const eauG = new T3.PlaneGeometry(X1 - X0 + 0.5, Z1 - Z0 + 0.5, 46, 30); eauG.rotateX(-Math.PI / 2);
  const eauM = new T3.MeshPhongMaterial({ color: 0x06262c, emissive: 0x01090b, specular: 0x2c5a5c, shininess: 60, flatShading: true, transparent: true, opacity: 0.74, depthWrite: false });
  eauM.onBeforeCompile = s => {
    s.uniforms.uT = temps; s.uniforms.uH = houle;
    s.vertexShader = 'uniform float uT; uniform float uH;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += uH * (sin(position.x * 1.7 + uT * 1.6) * 0.5 + sin(position.z * 2.3 - uT * 1.9 + position.x * 0.6) * 0.5 + sin((position.x + position.z) * 3.1 + uT * 2.7) * 0.35);`);
  };
  const eau = new T3.Mesh(eauG, eauM); eau.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); eau.renderOrder = -3; eau.receiveShadow = true; eau.frustumCulled = false; gp.add(eau);
  // Eau noire des fosses : toujours là, au ras du fond ou à la surface
  const puitsG = new T3.CircleGeometry(1, 40), pc = [], pp = puitsG.attributes.position, c0 = new T3.Color(0x010608).convertSRGBToLinear(), c1 = new T3.Color(0x1a5c60).convertSRGBToLinear();
  for (let i = 0; i < pp.count; i++) { const c = i ? c1 : c0; pc.push(c.r, c.g, c.b); }
  puitsG.setAttribute('color', new T3.Float32BufferAttribute(pc, 3)); puitsG.rotateX(-Math.PI / 2);
  const puitsM = new T3.MeshBasicMaterial({ vertexColors: true }), puits2M = new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false });
  const surface = AR.fosses.map(q => {
    const r = q.r / U, a = new T3.Mesh(puitsG, puitsM), b = new T3.Mesh(puitsG, puits2M);
    a.position.set(tx(q.x), fond + 0.015, tz(q.y)); a.scale.setScalar(r); b.position.copy(a.position); b.scale.setScalar(r * 0.95); b.renderOrder = -2; gp.add(a, b); return b;
  });
  // Écume : sur les îlots, elle marque exactement la limite à partir de laquelle l'eau ralentit
  function anneau(al2, l0) { const n = 64, l = [[], []]; for (let i = 0; i <= n; i++) { const a = -(i % n) / n * Math.PI * 2, d = 0.02 * Math.sin((i % n) * 1.1) + 0.015 * al2(); l[0].push([Math.cos(a) * (1 + d), 0, Math.sin(a) * (1 + d)]); l[1].push([Math.cos(a) * (1 + d + l0), 0, Math.sin(a) * (1 + d + l0)]); } l[0][n] = l[0][0]; l[1][n] = l[1][0]; const f = new Forme(graine(1), 0); f.nappe(l, 0xffffff); return f.finir(); }
  const ecumeM = new T3.MeshBasicMaterial({ color: 0xbfeee6, transparent: true, opacity: 0, depthWrite: false, side: T3.DoubleSide }), ecumeG = anneau(graine(5), 0.035);
  const ecumes = AR.ilots.map(q => { const m = new T3.Mesh(ecumeG, ecumeM); m.position.set(tx(q.x), 0, tz(q.y)); m.renderOrder = -1; m.userData.q = q; gp.add(m); return m; });
  // Débris qui flottent quand l'eau monte
  const flotte = [], libre = (x, z) => !dans(x, z, AR.ilots, 0.6) && !dans(x, z, AR.fosses, 1) && !dans(x, z, AR.piliers, 0.7);
  const boisM = std(1.6);
  for (let i = 0; i < 11; i++) {
    let x = 0, z = 0; do { x = al.entre(X0 + 1.2, X1 - 1.2); z = al.entre(Z0 + 1.2, Z1 - 1.2); } while (!libre(x, z));
    const f = new Forme(graine(80 + i), 0.14);
    if (i % 3 === 0) { pave(f, -0.75, -0.06, -0.34, 0.75, 0.06, 0.34, C.bois2); pave(f, -0.5, 0.05, -0.05, 0.5, 0.1, 0.05, C.fer); pave(f, 0.1, 0.05, -0.22, 0.2, 0.1, 0.22, C.fer); }
    else if (i % 3 === 1) { f.tige([-0.65, 0, 0], [0.65, 0, 0.1], 0.1, 0.08, C.bois, { cotes: 5 }); f.tige([-0.3, 0, -0.25], [0.7, 0, -0.2], 0.06, 0.05, C.bois2, { cotes: 5 }); }
    else crane(f, 0, -0.1, 0, 0, 1.2);
    const m = new T3.Mesh(f.finir(), boisM); m.castShadow = m.receiveShadow = true; m.position.set(x, fond, z); m.rotation.y = al() * 6.28; m.userData = { x, z, p: al() * 6.28, h: i % 3 === 2 ? 0.02 : 0.04 }; gp.add(m); flotte.push(m);
  }

  /** @param furie 0 → 1 ; n : niveau de l'eau (0 à sec, 1 marée haute) */
  function maj(t, furie = 0, n = 0) {
    const y = eauY(n), plein = Math.min(1, n * 3);
    temps.value = t * (1 + furie * 0.4) % 1000; houle.value = (0.028 + furie * 0.03) * plein;
    eau.visible = n > 0.01; eau.position.y = y; eauM.opacity = 0.3 + 0.48 * plein;
    eauM.color.setHex(0x06262c).lerp(FURIE, furie * 0.8); eauM.emissive.setHex(0x01090b).lerp(FURIE_E, furie);
    for (const b of surface) { b.visible = n > 0.01; b.position.y = y + 0.03; }
    ecumeM.opacity = (0.5 + 0.18 * Math.sin(t * 2.6)) * plein;
    for (const m of ecumes) { const r = rayonSec(m.userData.q, n); m.visible = n > 0.05; m.position.y = Math.max(y + 0.05, solY(m.userData.q.x + r, m.userData.q.y) + 0.03); m.scale.set(r / U, 1, r / U); }
    for (const m of flotte) { const u = m.userData, h = Math.max(fond + u.h, y + u.h), leve = Math.min(1, Math.max(0, (y - fond) * 6)); m.position.set(u.x + Math.sin(t * 0.3 + u.p) * 0.35 * leve, h + Math.sin(t * 1.4 + u.p) * 0.03 * leve, u.z + Math.cos(t * 0.23 + u.p) * 0.3 * leve); m.rotation.x = Math.sin(t * 1.1 + u.p) * 0.08 * leve; m.rotation.z = Math.cos(t * 0.9 + u.p) * 0.08 * leve; }
    flammes.material.color.setScalar(1.25 + 0.2 * Math.sin(t * 9) + 0.1 * Math.sin(t * 23));
  }
  return { gp, maj };
}
const FURIE = new T3.Color(0x2c0716), FURIE_E = new T3.Color(0x0a0106);
