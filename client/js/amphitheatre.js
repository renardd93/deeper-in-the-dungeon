// Arène du niveau 3 : un amphithéâtre gallo-romain en fin d'après-midi. Construite en code (même ovale, mêmes colonnes et mêmes
// portes que shared/arene.js) : piste de sable, podium en petit appareil à bandes de brique, grilles qui se lèvent quand un
// gladiateur entre, gradins et public. Les colonnes basculent et se brisent quand le centaure les heurte.
//
// Le podium et les gradins sont bas du côté de la caméra (au sud) et montent vers le nord : ils ne cachent jamais la piste.

import * as T3 from 'three';
import { W, H, ARENES } from '/shared/arene.js';
import { Forme, graine } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const AR = ARENES.amphitheatre, O = AR.ovale;
const OX = tx(O.x), OZ = tz(O.y), RA = O.a / U, RB = O.b / U;
const TOUR = Math.PI * 2;
const lisse = k => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };

/** Hauteur du podium à l'angle t de l'ovale (t = π/2 : au sud, devant la caméra) */
const podium = t => 0.55 + 2.3 * lisse((0.85 - Math.sin(t)) / 1.6);
/** Point de l'ovale à l'angle t, à d unités vers l'extérieur */
const bord = (t, d, y) => [OX + Math.cos(t) * (RA + d), y, OZ + Math.sin(t) * (RB + d)];

// [x, z, hauteur, couleur, intensité] : lumières partagées avec les autres arènes (voir nid.js). Ici, les vasques des portes
const VASQUE = 0xff8a3a, CIEL = 0x7fa0e0;
const PORTES = AR.portes, large = i => (i ? 1.35 : 2.3);      // demi-largeur d'une porte ; la première est la grande
export const LUEURS_AMPHI = [
  [tx(PORTES[0].x) - 3.4, tz(PORTES[0].y) + 1.4, 3.2, VASQUE, 1.5], [tx(PORTES[0].x) + 3.4, tz(PORTES[0].y) + 1.4, 3.2, VASQUE, 1.5],
  [tx(PORTES[1].x) + 1, tz(PORTES[1].y) + 1, 3, VASQUE, 1.2], [tx(PORTES[2].x) - 1, tz(PORTES[2].y) + 1, 3, VASQUE, 1.2],
  [tx(PORTES[3].x) + 1.6, tz(PORTES[3].y), 3, VASQUE, 1.1], [tx(PORTES[4].x) - 1.6, tz(PORTES[4].y), 3, VASQUE, 1.1],
  [-8, 12, 5, CIEL, 0.35], [8, 12, 5, CIEL, 0.35],
];

const C = { sable: 0x8d6e47, sable2: 0x856640, sable3: 0x94754e, humide: 0x6c5033, sang: 0x5b3a28, pierre: 0xb3a689, pierre2: 0x9f9276, pierre3: 0xc4b89c, mortier: 0x6e634e, brique: 0x9a4a30, brique2: 0x853d28, gradin: 0xa2967c, gradin2: 0x8e836b, marche: 0x7b705b,
  noir: 0x120c08, bois: 0x5a3b22, bois2: 0x74502f, fer: 0x5a5a5e, bronze: 0xa87a34, or: 0xd8a640, pourpre: 0x6e1a2c, rouge: 0x9c2a1e, os: 0xd8cca8 };
const TUNIQUES = [0xc8b890, 0xb8a47c, 0x9c4a34, 0x6a7a4a, 0x4c6684, 0xb88a3c, 0x7a4a5a, 0xd4c8ac, 0x8a6a48];

export function creerAmphi() {
  const gp = new T3.Group(), al = graine(4044);
  const sol = new Forme(graine(41), 0.035), pierre = new Forme(graine(42), 0.1), divers = new Forme(graine(43), 0.1), feu = new Forme(graine(44), 0.1);
  const pave = (f, x0, y0, z0, x1, y1, z1, teinte) => f.geo(new T3.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new T3.Matrix4().setPosition((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), teinte);
  // Bloc posé dans un repère tourné : [x, z] origine, a direction de son axe x, (u, v) position le long et en travers
  const bloc = (f, [x, z], a, u, y, v, lu, ly, lv, teinte) => f.geo(new T3.BoxGeometry(lu, ly, lv), new T3.Matrix4().makeRotationY(-a).setPosition(x + Math.cos(a) * u - Math.sin(a) * v, y + ly / 2, z + Math.sin(a) * u + Math.cos(a) * v), teinte);

  // ---------- piste de sable ----------
  // Sillons de râteau en ovales, sable plus sombre au pied du podium, vieilles taches de sang
  sol.nappe([[[-44, -0.16, -34], [44, -0.16, -34]], [[-44, -0.16, 34], [44, -0.16, 34]]], C.noir);
  const NA = 96, anneaux = [1e-5, 0.07, 0.14, 0.21, 0.28, 0.35, 0.42, 0.49, 0.56, 0.63, 0.7, 0.76, 0.82, 0.88, 0.93, 0.97, 1.012];
  const grille = anneaux.map((k, i) => Array.from({ length: NA + 1 }, (_, a) => { const n = a % NA, t = -(n + (i % 2) * 0.5) / NA * TOUR, q = k + (i && i < anneaux.length - 1 ? 0.012 * Math.sin(n * 7.3 + i * 2.1) : 0); return [OX + Math.cos(t) * RA * q, -0.02, OZ + Math.sin(t) * RB * q]; }));
  sol.nappe(grille, (x, y, z) => {
    const k = Math.hypot((x - OX) / RA, (z - OZ) / RB), q = Math.sin(x * 0.42 + 1.3 * Math.sin(z * 0.31)) + Math.sin(z * 0.55 - 0.8 * Math.sin(x * 0.27 + 2));
    return k > 0.94 ? C.humide : k > 0.88 ? C.sable2 : q > 0.75 ? C.sable3 : q < -0.75 ? C.sable2 : C.sable;
  });
  for (let i = 0; i < 7; i++) {
    const a = al() * TOUR, d = Math.sqrt(al.entre(0.05, 0.7)), x = OX + Math.cos(a) * d * RA, z = OZ + Math.sin(a) * d * RB, r = al.entre(0.35, 0.8), n = 13, l = [];
    for (let k = 0; k < n; k++) l.push(r * al.entre(0.65, 1.1));
    sol.nappe([Array.from({ length: n + 1 }, (_, k) => { const q = -(k % n) / n * TOUR; return [x + Math.cos(q) * l[k % n] * 1.3, -0.012, z + Math.sin(q) * l[k % n]]; }), Array.from({ length: n + 1 }, () => [x, -0.012, z])].reverse(), C.sang);
    for (let k = 0; k < 4; k++) { const q = al() * TOUR, e = r * al.entre(1.4, 2); sol.boule([x + Math.cos(q) * e, -0.02, z + Math.sin(q) * e], al.entre(0.05, 0.13), [1.3, 0.1, 1], C.sang, { detail: 0 }); }
  }
  // Débris laissés par les combats précédents : rien de haut, on marche dessus
  for (let i = 0; i < 46; i++) {
    const a = al() * TOUR, d = Math.sqrt(al.entre(0.02, 0.9)), x = OX + Math.cos(a) * d * RA, z = OZ + Math.sin(a) * d * RB, q = al() * TOUR, c = Math.cos(q), s = Math.sin(q);
    if (i % 6 === 0) { divers.tige([x, 0.03, z], [x + c * 1.3, 0.03, z + s * 1.3], 0.035, 0.03, C.bois2, { cotes: 4 }); if (i % 12) divers.tige([x + c * 1.3, 0.03, z + s * 1.3], [x + c * 1.65, 0.03, z + s * 1.65], 0.08, 0.005, C.fer, { cotes: 4 }); }
    else if (i % 6 === 1) divers.tige([x, 0.03, z], [x + c * 0.4, 0.03, z + s * 0.4], 0.045, 0.035, C.os, { cotes: 4 });
    else if (i % 6 === 2 && i < 30) { divers.boule([x, 0, z], 0.42, [1, 0.16, 1], i % 4 ? C.bois2 : C.bois, { detail: 1 }); divers.boule([x, 0.05, z], 0.12, [1, 0.5, 1], C.bronze, { detail: 0 }); }
    else pierre.boule([x, 0, z], al.entre(0.05, 0.14), [1.3, 0.6, 1], C.pierre2, { detail: 0, ry: q });
  }

  // ---------- podium : petit appareil et bandes de brique ----------
  const enPorte = t => PORTES.findIndex((p, i) => Math.abs(Math.atan2(Math.sin(t - p.t), Math.cos(t - p.t))) * Math.hypot(Math.sin(p.t) * RA, Math.cos(p.t) * RB) < large(i) + 0.25);
  const RANG = 0.27, NB = 190;
  // Mortier derrière les blocs, puis les blocs, rang par rang
  pierre.nappe([-0.3, 0, 1].map(q => Array.from({ length: 121 }, (_, i) => { const t = -(i % 120) / 120 * TOUR; return bord(t, 0.13, q < 0 ? q : podium(t) * q); })), C.mortier);
  for (let r = 0; r * RANG < 2.9; r++) for (let i = 0; i < NB; i++) {
    const t0 = (i + (r % 2) * 0.5 + 0.03) / NB * TOUR, t1 = t0 + 0.94 / NB * TOUR, t = (t0 + t1) / 2, h = podium(t), y0 = r * RANG - 0.05;
    if (y0 > h - 0.12 || enPorte(t) >= 0) continue;
    const bande = r % 5 === 3, y1 = Math.min(h, y0 + RANG - 0.03), d = al.entre(0, 0.07) + (bande ? -0.03 : 0), v = al();
    const teinte = bande ? (v < 0.5 ? C.brique : C.brique2) : v < 0.25 ? C.pierre2 : v < 0.85 ? C.pierre : C.pierre3;
    pierre.nappe([[bord(t0, d + 0.14, y1), bord(t1, d + 0.14, y1)], [bord(t0, d, y1), bord(t1, d, y1)], [bord(t0, d, y0), bord(t1, d, y0)]], teinte);
  }
  // Corniche
  for (let i = 0; i < 96; i++) { const t0 = i / 96 * TOUR, t1 = (i + 1) / 96 * TOUR, h = podium((t0 + t1) / 2); pierre.nappe([[bord(t0, 0.75, h + 0.2), bord(t1, 0.75, h + 0.2)], [bord(t0, -0.1, h + 0.2), bord(t1, -0.1, h + 0.2)], [bord(t0, -0.1, h - 0.02), bord(t1, -0.1, h - 0.02)], [bord(t0, 0.13, h - 0.08), bord(t1, 0.13, h - 0.08)]], i % 3 ? C.pierre3 : C.pierre); }

  // ---------- gradins ----------
  const RANGS = 7, PROF = 1.15, MONTE = 0.62, assise = (t, k) => podium(t) + 0.25 + k * MONTE;
  const escalier = i => i % 12 === 0;
  for (let k = 0; k < RANGS; k++) for (let i = 0; i < 96; i++) {
    const t0 = i / 96 * TOUR, t1 = (i + 1) / 96 * TOUR, t = (t0 + t1) / 2, y = assise(t, k), d = 0.75 + k * PROF, v = al(), g = escalier(i) ? C.marche : v < 0.5 ? C.gradin : C.gradin2;
    pierre.nappe([[bord(t0, d + PROF, y), bord(t1, d + PROF, y)], [bord(t0, d, y), bord(t1, d, y)], [bord(t0, d, y - MONTE), bord(t1, d, y - MONTE)]], g);
    if (escalier(i)) pierre.nappe([[bord(t0, d + PROF * 0.5, y - MONTE / 2), bord(t1, d + PROF * 0.5, y - MONTE / 2)], [bord(t0, d - 0.35, y - MONTE / 2), bord(t1, d - 0.35, y - MONTE / 2)], [bord(t0, d - 0.35, y - MONTE), bord(t1, d - 0.35, y - MONTE)]], C.pierre);
  }

  // ---------- portes ----------
  const grilles = [];
  const grilleM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.25 }); grilleM.color.setScalar(1.6);
  PORTES.forEach((p, i) => {
    const l = large(i), [x, , z] = bord(p.t, 0, 0), a = Math.atan2(Math.cos(p.t) * RB, -Math.sin(p.t) * RA), o = [x, z], h = i ? Math.min(2.4, podium(p.t) + 0.5) : 3.7, n = 9;
    // a : direction du mur ; v compté vers la piste
    const dedans = -Math.sin(a) * (OX - x) + Math.cos(a) * (OZ - z) > 0 ? 1 : -1;
    const P = (u, y, v) => [x + Math.cos(a) * u - Math.sin(a) * v * dedans, y, z + Math.sin(a) * u + Math.cos(a) * v * dedans];
    // Couloir sombre, piédroits, arc de claveaux
    const base = h - l * 0.75, arc = Array.from({ length: n + 1 }, (_, q) => { const an = Math.PI * q / n; return P(Math.cos(an) * l, base + Math.sin(an) * l * 0.75, 0.04); });
    divers.nappe([[P(l, -0.1, 0.04), ...arc, P(-l, -0.1, 0.04)], Array.from({ length: n + 3 }, () => P(0, base * 0.6, 0.04))], C.noir);
    for (const s of [-1, 1]) { bloc(pierre, o, a, s * (l + 0.26), -0.1, 0.1 * dedans, 0.55, base + 0.12, 0.75, C.pierre3); bloc(pierre, o, a, s * (l + 0.26), base - 0.06, 0.14 * dedans, 0.72, 0.2, 0.9, C.pierre); }
    for (let q = 0; q < n; q++) { const an = Math.PI * (q + 0.5) / n, r = l + 0.24, m = new T3.Matrix4().makeRotationY(-a).multiply(new T3.Matrix4().makeRotationZ(an)); m.setPosition(...P(Math.cos(an) * r, base + Math.sin(an) * (r * 0.75 + 0.05), 0.1)); pierre.geo(new T3.BoxGeometry(0.5, Math.PI * l * 0.9 / n, 0.7), m, q % 2 ? C.brique : C.pierre3); }
    // Grille de fer et de bois, qui se lève
    const f = new Forme(graine(50 + i), 0.1);
    for (let u = -l + 0.18; u <= l - 0.1; u += 0.34) f.tige([u, 0, 0], [u, base + Math.sqrt(Math.max(0, 1 - (u / l) ** 2)) * l * 0.75 - 0.05, 0], 0.055, 0.055, C.fer, { cotes: 4 });
    for (let y = 0.35; y < base + 0.2; y += 0.55) f.geo(new T3.BoxGeometry(l * 2 - 0.1, 0.13, 0.09), new T3.Matrix4().setPosition(0, y, 0.02), C.bois2);
    for (let u = -l + 0.18; u <= l - 0.1; u += 0.34) f.tige([u, 0.02, 0], [u, -0.2, 0], 0.07, 0.01, C.fer, { cotes: 4 });
    const g = new T3.Mesh(f.finir(), grilleM); g.castShadow = g.receiveShadow = true; g.position.set(...P(0, 0.1, 0.2)); g.rotation.y = -a; gp.add(g);
    grilles.push({ o: g, x: p.x, y: p.y, haut: h - 0.5, up: 0, k: 0 });
    // Vasques allumées de chaque côté
    for (const s of [-1, 1]) {
      const [vx, , vz] = P(s * (l + 1.15), 0, -0.45), hv = Math.max(podium(p.t) + 0.2, 1);
      divers.tige([vx, hv - 0.1, vz], [vx, hv + 0.5, vz], 0.1, 0.07, C.bronze, { cotes: 6 }); divers.tige([vx, hv + 0.45, vz], [vx, hv + 0.75, vz], 0.12, 0.36, C.bronze, { cotes: 8 });
      feu.geo(new T3.ConeGeometry(0.24, 0.75, 6), new T3.Matrix4().setPosition(vx, hv + 1.05, vz), 0xffa040); feu.geo(new T3.ConeGeometry(0.13, 0.5, 5), new T3.Matrix4().setPosition(vx + 0.05, hv + 0.95, vz + 0.1), 0xffe0a0);
    }
  });

  // ---------- loge impériale, au-dessus de la grande porte ----------
  const lz = OZ - RB, ly = podium(-Math.PI / 2) + 0.9;
  pave(pierre, OX - 3.6, ly - 0.7, lz - 4.6, OX + 3.6, ly, lz - 0.1, C.pierre3); pave(pierre, OX - 3.6, ly, lz - 0.4, OX + 3.6, ly + 0.5, lz - 0.1, C.pierre); pave(divers, OX - 3.3, ly - 0.55, lz - 0.12, OX + 3.3, ly - 0.12, lz - 0.04, C.pourpre);
  for (const s of [-1, 1]) for (const z of [-0.6, -4]) { divers.tige([OX + s * 3.2, ly, lz + z], [OX + s * 3.2, ly + 2.6, lz + z], 0.17, 0.14, C.pierre3, { cotes: 8 }); divers.boule([OX + s * 3.2, ly + 2.65, lz + z], 0.24, [1, 0.5, 1], C.or, { detail: 0 }); }
  divers.nappe([-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].map((x, i) => [[OX + x, ly + 2.75 - (i % 2) * 0.12, lz - 4.3], [OX + x, ly + 3.0 - (i % 2) * 0.15, lz - 2.3], [OX + x, ly + 2.75 - (i % 2) * 0.12, lz - 0.3], [OX + x, ly + 2.4 - (i % 2) * 0.05, lz - 0.2]]), x => (Math.floor((x + 3.6) / 1.2) % 2 ? C.pourpre : C.or));
  pave(divers, OX - 0.55, ly, lz - 3.4, OX + 0.55, ly + 0.7, lz - 2.6, C.or); pave(divers, OX - 0.55, ly + 0.7, lz - 3.4, OX + 0.55, ly + 1.7, lz - 3.2, C.pourpre);
  // L'empereur, assis
  divers.boule([OX, ly + 1.0, lz - 2.9], 0.36, [1, 1.1, 0.8], C.pourpre, { detail: 1 }); divers.boule([OX, ly + 1.55, lz - 2.85], 0.2, [1, 1.1, 1], 0xc89870, { detail: 1 }); divers.boule([OX, ly + 1.66, lz - 2.87], 0.21, [1.05, 0.4, 1.05], C.or, { detail: 0 });

  // Tentures et boucliers accrochés au podium, là où il est assez haut pour les porter
  for (let i = 0; i < 40; i++) {
    const t = i / 40 * TOUR + 0.05, h = podium(t);
    if (h < 1.5 || enPorte(t - 0.045) >= 0 || enPorte(t + 0.045) >= 0) continue;
    const A = (dt, y, d = -0.12) => bord(t + dt, d, y);
    if (i % 2) divers.nappe([[A(-0.028, h - 0.1), A(0, h - 0.1), A(0.028, h - 0.1)], [A(-0.028, h - 1.15, -0.2), A(0, h - 1.15, -0.16), A(0.028, h - 1.15, -0.2)], [A(-0.028, h - 1.3, -0.16), A(0, h - 1.55, -0.18), A(0.028, h - 1.3, -0.16)]], (x, y) => (y > h - 0.5 ? C.or : C.rouge));
    else { const [x, , z] = A(0, 0, -0.08), nx = OX - x, nz = OZ - z, q = Math.hypot(nx, nz), m = new T3.Matrix4().makeRotationFromQuaternion(new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), new T3.Vector3(nx / q, 0, nz / q))); divers.geo(new T3.CylinderGeometry(0.32, 0.38, 0.09, 12), m.clone().setPosition(x, h - 0.65, z), i % 4 ? C.bronze : C.rouge); divers.boule([x + nx / q * 0.06, h - 0.65, z + nz / q * 0.06], 0.12, [1, 1, 1], C.or, { detail: 0 }); }
  }

  // ---------- colonnes ----------
  // Celles du nord sont entières ; celles du sud, plus proches de la caméra, sont brisées pour ne cacher personne.
  // Chacune a ses propres maillages, construits autour de son pied : le centaure peut les renverser
  const colonnes = AR.piliers.map((q, i) => {
    const pierre = new Forme(graine(70 + i), 0.1), divers = new Forme(graine(80 + i), 0.1), gravats = new Forme(graine(90 + i), 0.12);
    const x = 0, z = 0, r = q.r / U, nord = q.y < O.y, h = nord ? 4.6 : [0, 0, 1.7, 2.1][i], n = 20, l = [];
    pave(pierre, x - r, -0.05, z - r, x + r, 0.22, z + r, C.pierre2); pierre.tige([x, 0.2, z], [x, 0.42, z], r * 0.98, r * 0.86, C.pierre3, { cotes: 14 });
    for (let k = 0; k <= 5; k++) l.push(Array.from({ length: n + 1 }, (_, a) => { const b = a % n, t = -b / n * TOUR, rr = r * (0.8 - k * 0.018) * (b % 2 ? 0.9 : 1); return [x + Math.cos(t) * rr, 0.4 + k / 5 * h + (k === 5 && !nord ? 0.35 * Math.sin(b * 0.9 + i) : 0), z + Math.sin(t) * rr]; }));
    pierre.nappe(l, () => (al() < 0.3 ? C.pierre : C.pierre3));
    if (nord) {
      pierre.tige([x, h + 0.35, z], [x, h + 0.75, z], r * 0.72, r * 1.05, C.pierre3, { cotes: 12 }); pave(pierre, x - r * 1.05, h + 0.75, z - r * 1.05, x + r * 1.05, h + 1.0, z + r * 1.05, C.pierre);
      // Aigle de bronze, ailes ouvertes
      const y = h + 1.0, s2 = i ? -1 : 1; divers.boule([x, y + 0.55, z], 0.3, [0.8, 1.3, 0.8], C.bronze, { detail: 0 }); divers.boule([x + 0.05 * s2, y + 1.02, z + 0.1], 0.15, [1, 1, 1.2], C.or, { detail: 0 });
      for (const s of [-1, 1]) divers.nappe([[[x + s * 0.15, y + 0.85, z], [x + s * 0.75, y + 1.35, z - 0.1], [x + s * 1.15, y + 1.2, z - 0.15]], [[x + s * 0.15, y + 0.3, z], [x + s * 0.7, y + 0.5, z - 0.05], [x + s * 1.05, y + 0.7, z - 0.15]]], C.bronze);
    } else { pierre.boule([x, 0.3 + h, z], r * 0.7, [1, 0.35, 1], C.pierre2, { bosse: 0.3 }); for (let k = 0; k < 4; k++) { const a = al() * TOUR; pierre.boule([x + Math.cos(a) * r * 1.15, 0.05, z + Math.sin(a) * r * 1.15], al.entre(0.14, 0.26), [1.2, 0.8, 1], C.pierre, { detail: 0, ry: a }); } }
    // Guirlande de bronze et marque de coups
    for (let k = 0; k < 12; k++) { const t = k / 12 * TOUR; divers.boule([x + Math.cos(t) * r * 0.82, 1.1 + 0.08 * Math.sin(k * 2.6), z + Math.sin(t) * r * 0.82], 0.09, [1, 1.1, 1], C.bronze, { detail: 0 }); }
    // Ce qu'il en reste : des morceaux à demi enfouis, assez plats pour qu'on voie bien qu'on peut marcher dessus. Elle tombe vers les x positifs
    const long = nord ? h + 1.4 : h + 0.4;
    for (let k = 0; k < (nord ? 34 : 20); k++) { const d = al() * long, l = r * (1.15 - 0.5 * d / long), g = al.entre(0.12, 0.34); gravats.boule([d - r * 0.4, -0.02, al.entre(-l, l)], g, [1.25, al.entre(0.18, 0.32), 1], [C.pierre, C.pierre2, C.pierre3][k % 3], { detail: 0, ry: al() * TOUR }); }
    for (let k = 0; k < 9; k++) { const a = k / 9 * TOUR + al.entre(-0.2, 0.2); gravats.boule([Math.cos(a) * r * 0.85, -0.02, Math.sin(a) * r * 0.85], al.entre(0.2, 0.32), [1.2, 0.22, 1], C.pierre2, { detail: 0, ry: a }); }
    return { q, r, long, formes: [pierre, divers, gravats], etat: 0, t: 0, ang: 0, impact: null };
  });

  // ---------- maillages ----------
  const std = (col, o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: T3.DoubleSide, ...o }); m.color.setScalar(col); return m; };
  const maille = (f, m, ombre = true) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = true; o.frustumCulled = false; gp.add(o); return o; };
  maille(sol, std(1), false); maille(pierre, std(1)); maille(divers, std(1.15, { roughness: 0.75 }));
  const colPierre = std(1), colDivers = std(1.15, { roughness: 0.75 });
  for (const c of colonnes) {
    c.pied = new T3.Group(); c.pied.position.set(tx(c.q.x), 0, tz(c.q.y)); gp.add(c.pied);
    c.fut = new T3.Group(); c.pied.add(c.fut);
    const [a, b, g] = c.formes.map((f, i) => { const o = new T3.Mesh(f.finir(), i === 1 ? colDivers : colPierre); o.castShadow = i < 2; o.receiveShadow = true; o.frustumCulled = false; return o; });
    c.fut.add(a, b); c.gravats = g; g.visible = false; c.pied.add(g); c.formes = null;
  }
  const flammes = maille(feu, new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), false); flammes.receiveShadow = false;

  // ---------- public ----------
  // Un seul maillage répété : chaque spectateur sautille à son rythme, plus haut quand la foule s'enflamme
  const temps = { value: 0 }, ferveur = { value: 0 };
  const corps = new Forme(graine(60), 0.08);
  corps.tige([0, 0, 0], [0, 0.62, 0], 0.27, 0.19, 0xffffff, { cotes: 5, ouvert: true }); corps.boule([0, 0.8, 0], 0.17, [1, 1.1, 1], 0xf0b890, { detail: 0 }); corps.boule([0, 0.89, -0.03], 0.17, [1.05, 0.7, 1.05], 0x5a4030, { detail: 0 });
  const places = [];
  for (let k = 0; k < RANGS; k++) for (let i = 0; i < 150; i++) {
    const t = (i + al.entre(-0.3, 0.3)) / 150 * TOUR, s = ((t / TOUR * 96) % 96 + 96) % 96;
    if (al() < 0.22 || s % 12 < 1.1 || s % 12 > 11.9 || k > 4 && Math.sin(t) > 0.3) continue;
    const [x, , z] = bord(t, 0.75 + k * PROF + 0.6, 0);
    if (Math.abs(x - OX) < 4 && z < lz && z > lz - 5.2) continue;      // la loge
    places.push([x, assise(t, k), z, t]);
  }
  const fouleM = new T3.MeshLambertMaterial({ vertexColors: true });
  fouleM.onBeforeCompile = s => {
    s.uniforms.uT = temps; s.uniforms.uF = ferveur;
    s.vertexShader = 'uniform float uT; uniform float uF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
      transformed.y += (0.03 + uF * 0.3) * abs(sin(uT * (2.2 + uF * 4.0) + ph));
      transformed.x += 0.05 * sin(uT * 1.3 + ph) * position.y;`);
  };
  const foule = new T3.InstancedMesh(corps.finir(), fouleM, places.length), m4 = new T3.Matrix4(), teinte = new T3.Color();
  places.forEach(([x, y, z, t], i) => { const e = al.entre(0.85, 1.1); m4.makeRotationY(-t - Math.PI / 2).scale(new T3.Vector3(e, e, e)).setPosition(x, y, z); foule.setMatrixAt(i, m4); foule.setColorAt(i, teinte.setHex(TUNIQUES[Math.floor(al() * TUNIQUES.length)]).convertSRGBToLinear()); });
  foule.frustumCulled = false; gp.add(foule);

  /** Un gladiateur (ou le centaure) entre : la grille la plus proche se lève un instant */
  function ouvrir(x, y) { let b = null, bd = 1e9; for (const g of grilles) { const d = Math.hypot(g.x - x, g.y - y); if (d < bd) { bd = d; b = g; } } if (b) b.up = b === grilles[0] ? 2.6 : 1.6; }
  /** La foule s'enflamme, puis se calme */
  function acclamer(k) { ferveur.value = Math.max(ferveur.value, k); }
  const AXE = new T3.Vector3();
  /** La colonne i tombe dans la direction ang ; impact(x, z, longueur, ang) est appelé quand elle touche le sol */
  function briser(i, ang, impact) {
    const c = colonnes[i];
    if (!c || c.etat === 2 || c.etat === 1 && c.impact) return;
    Object.assign(c, { ang, impact }); if (!c.etat) { c.etat = 1; c.t = 0; }
  }
  /** Colonnes renversées d'après le serveur (un bit chacune) : elles se relèvent toutes au début d'un épisode */
  function colonnesBrisees(bits, tout) {
    colonnes.forEach((c, i) => {
      if (!(bits >> i & 1)) { if (c.etat) { c.etat = 0; c.impact = null; c.fut.visible = true; c.fut.rotation.set(0, 0, 0); c.fut.position.set(0, 0, 0); c.gravats.visible = false; } }
      else if (!c.etat) { briser(i, 0, null); if (tout) c.t = 1; }
    });
  }
  function tomber(c, dt) {
    c.t += dt; const k = Math.min(1, c.t / (c.long > 4 ? 0.6 : 0.38));      // une colonne entière met plus longtemps à tomber
    AXE.set(Math.sin(c.ang), 0, -Math.cos(c.ang)); c.fut.quaternion.setFromAxisAngle(AXE, k * k * 1.5); c.fut.position.set(Math.cos(c.ang) * k * c.r * 0.5, -0.5 * k * k, Math.sin(c.ang) * k * c.r * 0.5);
    if (k < 1) return;
    c.etat = 2; c.fut.visible = false; c.gravats.visible = true; c.gravats.rotation.y = -c.ang;
    if (c.impact) c.impact(c.pied.position.x, c.pied.position.z, c.long, c.ang);
  }
  let avant = null;
  function maj(t) {
    const dt = avant === null ? 0 : Math.min(0.1, Math.max(0, t - avant)); avant = t;
    temps.value = t % 1000; ferveur.value = Math.max(0.12, ferveur.value - dt * 0.45);
    for (const c of colonnes) if (c.etat === 1) tomber(c, dt);
    for (const g of grilles) { g.up -= dt; g.k += ((g.up > 0 ? 1 : 0) - g.k) * Math.min(1, dt * (g.up > 0 ? 9 : 5)); g.o.position.y = 0.1 + g.k * g.haut; g.o.scale.y = 1 - g.k * 0.75; }
    flammes.material.color.setScalar(1.15 + 0.15 * Math.sin(t * 9) + 0.1 * Math.sin(t * 23));
  }
  return { gp, maj, ouvrir, acclamer, briser, colonnesBrisees };
}
