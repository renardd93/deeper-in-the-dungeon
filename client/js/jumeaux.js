// Boss du niveau 6 : les jumeaux du bourreau, « les Arrachés ». Construits et animés en code (règles et attaques : server/jumeaux.js).
// Deux frères siamois que leur hache a séparés : Couperet a gardé le bras droit et la hache-couperet, Croc le bras gauche et un croc de
// boucher au bout d'une chaîne. Le flanc par lequel ils tenaient l'un à l'autre est une plaie béante, qui éclaire le sol : c'est là qu'on frappe.
// Trop frappé, il plaque un carcan de cuir et de fer sur la plaie : plus de flammes ni de lueur, le temps qu'elle reste couverte.
// Le survivant recoud son frère contre lui : une carcasse à deux têtes, dont l'une pend, éteinte. Pour le fléau, il l'arrache et le fait
// tournoyer au bout de sa chaîne : on revoit alors le frère seul, plaie ouverte, et le mort qui vole.
//
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0. cote : 1 Couperet, -1 Croc, 0 les deux recousus.

import * as T3 from 'three';
import { W, H } from '/shared/arene.js';
import { Forme, graine, couleur } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U, TOUR = Math.PI * 2, QUART = Math.PI / 2;
const lisse = k => { const c = Math.min(1, Math.max(0, k)); return c * c * (3 - 2 * c); };
const C = { peau: 0x8d9a86, peau2: 0x6f7d70, peau3: 0xa3ad95, sac: 0xb8986a, sac2: 0x957850, corde: 0xd8c494, fil: 0x1c1410, cuir: 0x503222, cuir2: 0x382218, toile: 0x5a3a34, toile2: 0x432a28, fer: 0x7c7f88, fer2: 0x5a5c66, tranchant: 0xdfe4ea, rouille: 0x8a4c2c, os: 0xece2c8, chair: 0x7a1c1c, chair2: 0x4c1014, bois: 0x5e3d22, noir: 0x080506 };
const PLAIE = [0x8c1408, 0xe04010, 0xff8a1c, 0xffd060];
const ECHELLE = 1.14, GRAND = 1.45;      // taille des frères, taille du survivant

const OS = ['bassin', 'torse', 'tete', 'brasG', 'avantG', 'armeG', 'brasD', 'avantD', 'armeD', 'cuisseG', 'tibiaG', 'cuisseD', 'tibiaD', 'teteG', 'teteD'];
const N = Object.fromEntries(OS.map((n, i) => [n, i])), cote = (n, s) => N[n + (s < 0 ? 'G' : 'D')];
const PERES = { torse: 'bassin', tete: 'torse', teteG: 'torse', teteD: 'torse', brasG: 'torse', avantG: 'brasG', armeG: 'avantG', brasD: 'torse', avantD: 'brasD', armeD: 'avantD', cuisseG: 'bassin', tibiaG: 'cuisseG', cuisseD: 'bassin', tibiaD: 'cuisseD' };

// ---------- modèles ----------
const boite = (f, [x, y, z], [a, b, c], teinte, o = {}) => f.geo(new T3.BoxGeometry(a, b, c), new T3.Matrix4().compose(new T3.Vector3(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new T3.Vector3(1, 1, 1)), teinte, o);
const maillon = r => new T3.TorusGeometry(r, r * 0.3, 4, 7).scale(0.72, 1.12, 1);
/** Chaîne de maillons figée dans le modèle */
function chaine(f, pts, r, o) {
  const c = new T3.CatmullRomCurve3(pts.map(p => new T3.Vector3(...p))), L = c.getLength(), n = Math.max(2, Math.round(L / (r * 1.5))), g = maillon(r), haut = new T3.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), q = new T3.Quaternion().setFromUnitVectors(haut, c.getTangentAt(i / n).normalize()).multiply(new T3.Quaternion().setFromAxisAngle(haut, i % 2 ? 1.57 : 0)); f.geo(g, new T3.Matrix4().compose(p, q, new T3.Vector3(1, 1, 1)), i % 3 ? C.fer : C.fer2, { mat: 2, ...o }); }
}
// Sac de toile noué par une corde, deux trous brûlants, bouche cousue
function tete(f, os, mort) {
  const h = { os };
  f.boule([0.02, 0.3, 0], 0.4, [0.96, 1.12, 0.94], (x, y, z) => (Math.sin(y * 9 + z * 4) > 0.55 ? C.sac2 : C.sac), { ...h, detail: 2, bosse: 0.07 }); f.chaine([[-0.02, 0.62, 0, 0.27], [-0.1, 0.82, 0.03, 0.1], [-0.14, 0.92, 0.03, 0.15], [-0.22, 1.1, 0.05, 0.03]], [C.sac, C.sac2], { ...h, cotes: 7 }); f.tige([-0.09, 0.79, 0.02], [-0.11, 0.86, 0.02], 0.15, 0.15, C.corde, { ...h, cotes: 7 });
  f.nappe([[0.0, 0.33], [-0.14, 0.44], [-0.3, 0.56]].map(([y, r], k) => Array.from({ length: 13 }, (_, i) => { const a = -(i % 12) / 12 * TOUR; return [Math.cos(a) * r, y - (k === 2 ? (i % 2) * 0.12 : 0), Math.sin(a) * r]; })), C.sac2, h); f.chaine(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TOUR; return [Math.cos(a) * 0.37, -0.01, Math.sin(a) * 0.37, 0.055]; }), C.corde, { ...h, cotes: 4 });
  for (const c of [-1, 1]) { f.boule([0.355, 0.36, 0.155 * c], 0.115, [0.5, 1, 0.95], C.noir, { ...h, detail: 1 }); if (!mort) f.boule([0.4, 0.36, 0.155 * c], 0.06, [0.6, 1, 1], 0xffa030, { ...h, detail: 0, mat: 1 }); else for (const r of [-0.7, 0.7]) boite(f, [0.42, 0.36, 0.155 * c], [0.02, 0.035, 0.2], C.corde, { ...h, rx: r }); }
  boite(f, [0.39, 0.12, 0], [0.05, 0.03, 0.34], C.fil, h); for (let i = 0; i < 5; i++) boite(f, [0.4, 0.12, (i - 2) * 0.075], [0.05, 0.12, 0.022], C.fil, h);
}
// Croc de boucher, pendu à l'origine
const crochet = (f, x, y, z, o) => f.chaine([[x, y, z, 0.06], [x + 0.02, y - 0.35, z, 0.085], [x + 0.2, y - 0.62, z, 0.09], [x + 0.5, y - 0.62, z, 0.075], [x + 0.65, y - 0.38, z, 0.05], [x + 0.62, y - 0.1, z, 0.004]], C.tranchant, { mat: 2, cotes: 6, ...o });

/** s : 1 Couperet, -1 Croc, 0 le survivant ; vivant : côté de la tête encore allumée (survivant) */
function construire(s, vivant) {
  const f = new Forme(graine(633), 0.09), b = { os: N.bassin }, t = { os: N.torse }, L = s ? 1 : 1.32, armes = s ? [s] : [-1, 1];
  for (const c of [-1, 1]) {
    const q = { os: cote('cuisse', c) }, i = { os: cote('tibia', c) };
    f.chaine([[0, 0.1, 0, 0.31 * (s ? 1 : 1.2)], [0, -0.24, 0, 0.29], [0, -0.52, 0, 0.23]], [C.toile, C.toile2], { ...q, cotes: 8 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TOUR; f.tige([Math.cos(a) * 0.17, -0.48, Math.sin(a) * 0.17], [Math.cos(a) * 0.25, -0.66, Math.sin(a) * 0.25], 0.1, 0.01, C.toile2, { ...q, cotes: 4 }); }
    f.chaine([[0, 0, 0, 0.17], [-0.03, -0.18, 0, 0.2], [0, -0.46, 0, 0.13]], C.peau, { ...i, cotes: 7 }); f.boule([0.12, -0.52, 0], 0.19, [1.6, 0.6, 1], C.peau2, i); for (let k = 0; k < 3; k++) f.tige([-0.02, -0.3 - k * 0.07, 0], [0.0, -0.35 - k * 0.07, 0], 0.17 - k * 0.012, 0.165 - k * 0.012, C.corde, { ...i, cotes: 7 });
  }
  f.boule([0, 0.05, 0], 0.56, [0.92, 0.72, 1.08 * L], C.toile, b); f.tige([0, 0.12, 0], [0, 0.26, 0], 0.6, 0.62, C.cuir2, { ...b, cotes: 12 });
  f.nappe([[0.2, 0.68, 0.5], [-0.25, 0.76, 0.52], [-0.66, 0.72, 0.44]].map(([y, x, w], r) => Array.from({ length: 7 }, (_, i) => { const k = i / 3 - 1; return [x - k * k * 0.2, y - (r === 2 ? (i * 5 % 3) * 0.07 : 0), k * w * L]; })), (x, y) => (y < -0.35 ? C.chair2 : C.cuir), b);
  // Torse énorme, bossu, épaule armée démesurée
  const z0 = s ? s * 0.08 : 0;
  f.boule([0.1, 0.14, z0], 0.64, [1, 0.86, 1.02 * L], C.peau, { ...t, detail: 2, bosse: 0.03 }); f.boule([0, 0.66, z0], 0.64, [0.88, 0.8, 1.08 * L], C.peau, { ...t, detail: 2, bosse: 0.03 }); f.boule([-0.32, 0.86, s * 0.18], 0.52, [0.85, 0.8, 1.15 * L], C.peau2, { ...t, detail: 2, bosse: 0.05 });
  for (let i = 0; i < 6; i++) f.tige([-0.5 - Math.sin(i / 5 * 3.1) * 0.3, 1.2 - i * 0.2, s * 0.1], [-0.72 - Math.sin(i / 5 * 3.1) * 0.32, 1.26 - i * 0.2, s * 0.1], 0.1, 0.01, C.os, { ...t, cotes: 5 });
  for (const c of armes) {
    f.boule([0.02, 0.92, 0.72 * c * L], 0.46, [1, 0.9, 0.95], C.peau, { ...t, detail: 2 }); f.boule([0.4, 0.62, 0.32 * c * L], 0.3, [0.62, 0.7, 1], C.peau3, t);
    const q = { os: cote('bras', c) }, a = { os: cote('avant', c) };
    f.boule([0, 0, 0], 0.42, [1, 0.95, 1], C.peau, q); f.chaine([[0, 0, 0, 0.34], [0, -0.3, 0, 0.36], [0, -0.66, 0, 0.24]], C.peau, { ...q, cotes: 8 }); f.chaine([[0, 0, 0, 0.25], [0, -0.24, 0, 0.32], [0, -0.62, 0, 0.2]], C.peau, { ...a, cotes: 8 }); f.boule([0, -0.74, 0], 0.24, [1, 1, 1], C.peau2, a);
    for (let k = 0; k < 3; k++) f.tige([0, -0.28 - k * 0.1, 0], [0, -0.34 - k * 0.1, 0], 0.325 - k * 0.035, 0.315 - k * 0.035, k % 2 ? C.corde : C.cuir, { ...a, cotes: 8 }); for (const y of [-0.25, -0.42]) f.tige([-0.05, y, 0], [-0.05, y - 0.05, 0], 0.375, 0.365, C.cuir2, { ...q, cotes: 8 });
  }
  if (armes.includes(1)) {      // hache-couperet, manche le long de +X, le fil vers -Y
    const w = { os: N.armeD }; f.tige([-0.6, 0, 0], [1.75, 0, 0], 0.075, 0.07, C.bois, { ...w, cotes: 6 }); for (let i = 0; i < 4; i++) f.tige([-0.35 + i * 0.16, 0, 0], [-0.27 + i * 0.16, 0, 0], 0.09, 0.09, C.corde, { ...w, cotes: 6 });
    for (const e of [-1, 1]) { const P = [[[0.72, 0.1], [1.72, 0.14]], [[0.7, -0.62], [1.86, -0.56]], [[0.62, -0.86], [1.95, -0.78]]].map(([u, v], r) => Array.from({ length: 6 }, (_, i) => { const k = i / 5; return [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k + (r === 2 && i === 2 ? 0.13 : 0), e * [0.075, 0.055, 0][r]]; })); f.nappe(P.slice(0, 2), (x, y) => (y > -0.3 ? C.fer2 : C.fer), { ...w, mat: 2 }); f.nappe(P.slice(1), C.tranchant, { ...w, mat: 2 }); f.boule([1.6, -0.24, e * 0.06], 0.1, [1, 1, 0.2], C.noir, { ...w, detail: 1 }); for (const [x, y, r] of [[0.95, -0.4, 0.13], [1.25, -0.2, 0.1], [1.45, -0.58, 0.12], [1.12, -0.66, 0.08]]) f.boule([x, y, e * 0.055], r, [1.3, 0.8, 0.12], x > 1.3 ? C.chair2 : C.rouille, { ...w, detail: 1, bosse: 0.2 }); }
  }
  if (armes.includes(-1)) {      // chaîne enroulée sur le poing (avant-bras), et le croc qui pend (arme : disparaît quand il est lancé)
    const w = { os: N.armeG }, p = { os: N.avantG };
    chaine(f, [[-0.1, 0.1, 0.1], [0.12, -0.2, 0], [0.02, -0.7, 0], [0.0, -1.12, 0]], 0.115, w); crochet(f, 0, -1.1, 0, w);
    for (const y of [-0.5, -0.68]) chaine(f, Array.from({ length: 7 }, (_, i) => { const a = i / 6 * TOUR; return [Math.cos(a) * 0.3, y + 0.03 * Math.sin(a * 2), Math.sin(a) * 0.3]; }), 0.095, p);
  }
  if (s) {      // la plaie : lambeaux de peau, côtes écartées comme des crocs, points de suture arrachés
    tete(f, N.tete); const e = -s, zp = z0 + e * 0.5;
    f.boule([0.04, 0.42, z0 + e * 0.3], 0.6, [0.86, 1.08, 0.72], C.chair2, { ...t, detail: 2 });
    for (const [x, y, r, k] of [[0.04, 0.42, 0.5, 0], [0.05, 0.42, 0.38, 1], [0.06, 0.4, 0.26, 2], [0.06, 0.38, 0.15, 3]]) f.boule([x, y, zp + e * (0.13 + k * 0.045)], r, [0.92, 1.16, 0.16], PLAIE[k], { ...t, detail: 1, mat: 1, bosse: 0.14 });
    for (let i = 0; i < 15; i++) { const a = i / 15 * TOUR, l = 0.24 + (i * 7 % 5) * 0.045, c = Math.cos(a), n = Math.sin(a), y = 0.42; f.tige([0.04 + c * 0.5, y + n * 0.62, z0 + e * 0.5], [0.04 + c * (0.58 + l * 0.5), y + n * (0.7 + l * 0.5), z0 + e * (0.62 + l * 0.6)], 0.13, 0.008, i % 2 ? C.peau2 : C.chair, { ...t, cotes: 4 }); }
    for (let i = 0; i < 4; i++) for (const c of [-1, 1]) f.chaine([[c * 0.42 + 0.04, 0.88 - i * 0.27, zp, 0.06], [c * 0.44 + 0.04, 0.9 - i * 0.27, zp + e * 0.3, 0.055], [c * 0.24 + 0.04, 0.84 - i * 0.27, zp + e * 0.52, 0.008]], C.os, { ...t, cotes: 5 });
    for (let i = 0; i < 6; i++) { const y = 1.12 - i * 0.24, x = 0.5 - Math.abs(i - 2.5) * 0.06; f.chaine([[x, y, z0 + e * 0.42, 0.03], [x + 0.16, y - 0.02, z0 + e * 0.62, 0.028], [x + 0.14, y - 0.2 - (i % 3) * 0.06, z0 + e * 0.74, 0.01]], C.corde, { ...t, cotes: 4 }); }
    chaine(f, [[-0.3, 0.95, z0 + e * 0.5], [-0.34, 0.7, z0 + e * 0.78], [-0.3, 0.05, z0 + e * 0.84]], 0.08, t); chaine(f, [[0.32, 0.0, z0 + e * 0.52], [0.38, -0.2, z0 + e * 0.74], [0.36, -0.6, z0 + e * 0.76]], 0.08, t);
  } else {      // le survivant : suture et chaînes croisées, tête du frère qui pend
    tete(f, N.teteD, vivant < 0); tete(f, N.teteG, vivant > 0);
    const l = [[0.72, -0.3], [0.78, 0.0], [0.76, 0.3], [0.62, 0.62], [0.5, 0.86], [0.2, 1.24], [-0.3, 1.3], [-0.72, 1.0], [-0.8, 0.6]]; f.chaine(l.map(([x, y], i) => [x, y, (i % 2 ? 0.05 : -0.05), 0.06]), 0xff8a20, { ...t, mat: 1, cotes: 5 });
    for (let i = 0; i < 5; i++) { const [x, y] = l[i]; f.tige([x + 0.02, y + 0.1, -0.24], [x + 0.03, y + 0.16, 0.24], 0.035, 0.035, C.corde, { ...t, cotes: 4 }); }
    for (const c of [-1, 1]) chaine(f, [[0.1, 1.24, 0.62 * c], [0.56, 0.92, 0.42 * c], [0.82, 0.36, 0], [0.7, -0.06, -0.5 * c], [0.1, -0.16, -0.92 * c], [-0.6, 0.2, -0.5 * c], [-0.9, 0.66, 0], [-0.6, 1.1, 0.4 * c], [0.1, 1.24, 0.62 * c]], 0.11, t);
  }
  return f.finir(true);
}
const geometries = {};
const FLAMMES = [[0.05, 0.15, 0.8, 0.2, 0.9], [-0.1, 0.5, 0.9, 0.2, 0.8], [0.2, 0.6, 0.75, 0.17, 0.7]];      // x, y, longueur, largeur, inclinaison
let geoFlamme = null, geoSol = null, geoCarcan = null, carcanM = null;
/** Carcan qui couvre la plaie : cuir bombé, trois bandes de fer rivetées, une chaîne en travers. Il regarde +Z, centré sur la plaie */
function carcan() {
  const f = new Forme(graine(91), 0.08);
  f.boule([0, 0, 0], 0.8, [0.95, 1.12, 0.42], (x, y) => (Math.sin(x * 11 + y * 5) > 0.3 ? C.cuir : C.cuir2), { detail: 2, bosse: 0.04 });
  for (const y of [-0.5, 0, 0.5]) { const l = Math.sqrt(1 - (y / 0.95) ** 2) * 0.8, pt = k => [k * l, y, 0.37 * Math.sqrt(Math.max(0.05, 1 - k * k * 0.85 - y * y * 0.8))]; for (let i = 0; i < 6; i++) f.tige(pt(-1 + i / 3), pt(-1 + (i + 1) / 3), 0.1, 0.1, i % 2 ? C.fer : C.fer2, { cotes: 5 }); for (const k of [-0.75, 0, 0.75]) { const [a, b, c] = pt(k); f.boule([a, b, c + 0.09], 0.085, [1, 1, 0.8], C.tranchant, { detail: 0 }); } }
  chaine(f, [[-0.75, 0.75, 0.05], [-0.3, 0.3, 0.5], [0.25, -0.22, 0.5], [0.75, -0.75, 0.05]], 0.12, {});
  return f.finir();
}
const lumineux = o => new T3.MeshBasicMaterial({ transparent: true, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false, toneMapped: false, ...o });

/** Un corps articulé. s et vivant : voir construire */
function creerCorps(s, vivant = 1) {
  const cle = s ? String(s) : 'v' + vivant; geometries[cle] = geometries[cle] || construire(s, vivant);
  const gp = new T3.Group(), corps = new T3.Group(), L = s ? 1 : 1.32, l = 0.86 * L; gp.add(corps);
  const os = OS.map(() => new T3.Bone()), o = Object.fromEntries(OS.map((n, i) => [n, os[i]]));
  for (const n in PERES) o[PERES[n]].add(o[n]);
  for (const b of os) b.rotation.order = 'YXZ';
  const A = { bassin: [0, 1.14, 0], torse: [0, 0.42, 0], tete: [0.24, 1.02, s * 0.06], teteD: [0.24, 1.02, 0.42], teteG: [0.3, 0.98, -0.44], brasG: [0, 0.9, -l], brasD: [0, 0.9, l], avantG: [0, -0.66, 0], avantD: [0, -0.66, 0], armeG: [0, -0.76, 0], armeD: [0, -0.76, 0], cuisseG: [0, 0, -0.33 * L], cuisseD: [0, 0, 0.33 * L], tibiaG: [0, -0.52, 0], tibiaD: [0, -0.52, 0] };
  for (const n in A) o[n].position.set(...A[n]);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: T3.DoubleSide, skinning: true }); peau.color.setScalar(1.45);
  const vif = new T3.MeshBasicMaterial({ vertexColors: true, skinning: true, toneMapped: false, side: T3.DoubleSide });
  const metal = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.25, side: T3.DoubleSide, skinning: true }); metal.color.setScalar(1.6);
  const m = new T3.SkinnedMesh(geometries[cle], [peau, vif, metal]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.bassin); m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);

  const flammes = []; let sol = null, plaque = null;
  if (s) {
    if (!geoCarcan) { geoCarcan = carcan(); carcanM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55, metalness: 0.25, side: T3.DoubleSide }); carcanM.color.setScalar(1.6); }
    plaque = new T3.Mesh(geoCarcan, carcanM); plaque.castShadow = true; plaque.frustumCulled = false; plaque.rotation.y = s > 0 ? Math.PI : 0; plaque.visible = false; o.torse.add(plaque);
    if (!geoFlamme) { geoFlamme = new T3.ConeGeometry(1, 1, 6, 1, true); geoFlamme.translate(0, 0.42, 0); }
    const fm = [0xd04008, 0x80480c].map(c => lumineux({ color: c, opacity: 0.55, toneMapped: true }));
    for (const [x, y, lo, la, ext] of FLAMMES) { const g = new T3.Group(); g.position.set(x, y, -s * 0.55); g.rotation.set(-s * ext, 0, 0); for (const k of [0, 1]) { const c = new T3.Mesh(geoFlamme, fm[k]); c.scale.set(la * (k ? 0.55 : 1), lo * (k ? 0.6 : 1), la * (k ? 0.55 : 1)); c.renderOrder = 5; g.add(c); } o.torse.add(g); flammes.push(g); }
    // Lueur au sol du côté ouvert : on sait où frapper même quand le flanc est tourné à l'opposé de la caméra
    if (!geoSol) {
      const pos = [], col = [], c = couleur(0xffa028), R = 2.9, n = 28, an = [0, 0.3, 0.62, 1], fo = [1, 0.75, 0.3, 0], pt = (i, k) => { const u = i / n - 0.5, a = u * 2.7; return [[Math.sin(a) * R * an[k], 0, Math.cos(a) * R * an[k]], fo[k] * (k ? Math.max(0, Math.cos(u * Math.PI)) ** 0.5 : 0.8)]; };
      for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) { const [p, q] = pt(a, b); pos.push(...p); col.push(c.r * q, c.g * q, c.b * q); }
      geoSol = new T3.BufferGeometry(); geoSol.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geoSol.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    }
    sol = new T3.Mesh(geoSol, lumineux({ vertexColors: true, opacity: 0.5 })); sol.position.y = 0.06; sol.rotation.y = s > 0 ? Math.PI : 0; sol.renderOrder = 2; gp.add(sol);
  }

  const P = {}; let w = Math.random() * 6, px = null, pz = 0, vx = 0, vz = 0, spin = 0;
  const glisse = (cle, v, e) => { P[cle] = P[cle] === undefined ? v : P[cle] + (v - P[cle]) * e; return P[cle]; };
  const tourne = (n, r, e) => { for (let i = 0; i < 3; i++) { const d = r[i] - (P[n + i] ?? r[i]); if (Math.abs(d) > Math.PI + 0.01) P[n + i] += Math.round(d / TOUR) * TOUR; glisse(n + i, r[i], e); } o[n].rotation.set(P[n + 0], P[n + 1], P[n + 2]); };
  /**
   * @param q posture : bassin, torse, tete [rx, ry, rz] ; D, G : bras [écart, torsion, avant, coude, …arme rx ry rz] (écart et torsion vers l'extérieur) ;
   *          plie, fente (jambes) ; y, x : décalage du bassin ; tour : rotation du corps entier, sans transition ; vif : rapidité
   */
  function maj(dt, t, x, y, z, f, q, ech = ECHELLE) {
    const e = 1 - Math.exp(-dt * (q.vif || 9)), souffle = Math.sin(t * 2.1 + (s > 0 ? 0 : 1.7));
    if (px !== null && dt > 0) { const k = Math.min(1, dt * 10); vx += (Math.max(-22, Math.min(22, (x - px) / dt)) - vx) * k; vz += (Math.max(-22, Math.min(22, (z - pz) / dt)) - vz) * k; }
    px = x; pz = z;
    const av = vx * Math.cos(f) + vz * Math.sin(f), co = -vx * Math.sin(f) + vz * Math.cos(f), v = Math.hypot(av, co), pas = q.pied === false ? 0 : Math.min(1, v / 3);
    w += dt * (2.4 + Math.min(16, v) * 0.75) * (av < -0.6 ? -1 : 1);
    const sn = Math.sin(w), cs = Math.cos(w), sA = Math.min(1, Math.abs(av) / 3) * pas, sC = Math.max(-1, Math.min(1, co / 3)) * pas;
    gp.position.set(x, y, z); gp.rotation.y = -f; corps.scale.setScalar(ech);
    if (q.tour !== undefined) spin = q.tour; else spin += (Math.round(spin / TOUR) * TOUR - spin) * e;
    corps.rotation.y = spin;
    tourne('bassin', q.bassin || [0, 0, 0], e); o.bassin.position.set(glisse('x', q.x || 0, e), 1.14 + glisse('y', (q.y || 0) - (q.plie || 0) * 0.16, e) + Math.abs(cs) * 0.07 * pas, 0);
    const T = q.torse || [0, 0, -0.2]; tourne('torse', [T[0] + sn * 0.07 * pas, T[1] - sn * 0.12 * sA, T[2] + souffle * 0.022], e);
    const h = q.tete || [0, 0, 0]; for (const n of s ? ['tete'] : ['teteG', 'teteD']) { const mort = !s && (n === 'teteD') === (vivant < 0); tourne(n, mort ? [(n === 'teteG' ? -1 : 1) * 0.75, 0.2, -0.7 + sn * 0.12 * pas + souffle * 0.05] : h, e); }
    for (const c of s ? [s] : [-1, 1]) {
      const K = c < 0 ? 'G' : 'D', b = q[K] || q.bras || REPOS[K];
      tourne('bras' + K, [-c * b[0], c * b[1], b[2] + (c < 0 ? sn : -sn) * 0.12 * sA], e); tourne('avant' + K, [0, 0, b[3]], e);
      // Le croc pend au bout de sa chaîne : il reste vertical quoi que fasse le bras
      if (c < 0 && !b.fixe) o.armeG.rotation.set(0, -0.4, -(P.bassin2 + P.torse2 + P.brasG2 + P.avantG2) - 0.1 + Math.sin(t * 3.1) * 0.1 - sn * 0.25 * sA); else tourne('arme' + K, [b[4] || 0, (b[5] || 0) * c, b[6] || 0], e);
    }
    const p = glisse('plie', q.plie || 0, e) * 0.55, fe = glisse('fente', q.fente || 0, e) * 0.9;
    if (q.jambes) for (const [n, r] of Object.entries(q.jambes)) tourne(n, r, e);
    else {
      tourne('cuisseG', [0.12 + sC * 0.25 * sn, 0, 0.14 + p + sn * 0.7 * sA - fe * 0.6], Math.max(e, 0.5)); tourne('cuisseD', [-0.12 + sC * 0.25 * sn, 0, -0.1 + p * 0.6 - sn * 0.7 * sA + fe], Math.max(e, 0.5));
      tourne('tibiaG', [0, 0, -0.1 - p * 1.5 - Math.max(0, cs) * 0.9 * pas], Math.max(e, 0.5)); tourne('tibiaD', [0, 0, -p * 1.3 - Math.max(0, -cs) * 0.9 * pas - Math.max(0, fe) * 0.7], Math.max(e, 0.5));
    }
    const ferme = glisse('carcan', q.couvert ? 1 : 0, 1 - Math.exp(-dt * (q.couvert ? 16 : 9)));
    if (plaque) { plaque.visible = ferme > 0.02; plaque.position.set(0.05, 0.42 + (1 - ferme) * 0.5, -s * (0.72 + (1 - ferme) * 0.8)); plaque.scale.setScalar(0.25 + 0.75 * ferme); }
    const vie = (q.feu ?? 1) * (1 - ferme) * (1 - (q.presque || 0) * (0.35 + 0.35 * Math.sin(t * 26)));      // la plaie vacille quand il est sur le point de la couvrir
    flammes.forEach((g, i) => { const k = vie * (0.85 + 0.2 * Math.sin(t * 9 + i * 2.1) + 0.12 * Math.sin(t * 23 + i)); g.scale.set(1, Math.max(0.01, k), 1); });
    if (sol) { sol.visible = vie > 0.05; sol.material.opacity = 0.5 * vie * (0.88 + 0.12 * Math.sin(t * 5)); }
  }
  return {
    gp, maj, peau, o, s,
    /** Position, dans le monde, de sa main (ou de son flanc ouvert). À appeler après maj */
    main(K, v = new T3.Vector3()) { gp.updateMatrixWorld(true); return o['arme' + K].getWorldPosition(v); },
    flanc(v = new T3.Vector3()) { gp.updateMatrixWorld(true); return v.set(0.05, 0.42, -s * 0.75).applyMatrix4(o.torse.matrixWorld); },
    carcan(oui) { if (plaque) plaque.visible = oui; },
    croc(oui) { o.armeG.scale.setScalar(oui ? 1 : 0.001); },
    surprise() { px = null; vx = vz = 0; },
  };
}
const REPOS = { D: [0.5, 0, 1.9, 1.0, 0, 0, -0.45], G: [0.55, 0, 1.1, 0.7] };

// ---------- postures ----------
// Bras : [écart, torsion, avant (0 le long du corps, π/2 devant lui, π en l'air), coude, arme rx ry rz]. « HORS » aligne la hache sur le bras
const HORS = [0, Math.PI, -QUART], HORS2 = [0, 0, -QUART];
const COUP = 0.2;      // durée du coup de taille, dès que le serveur l'a frappé
const LIBRE = { cuisseG: [0.4, 0, 0.6], tibiaG: [0, 0, -0.9], cuisseD: [-0.4, 0, 0.2], tibiaD: [0, 0, -0.6] };      // jambes qui ne touchent plus le sol
/** f : le frère envoyé par le serveur ; av : avancement de son état (0 à 1) ; dep : secondes écoulées depuis le début de l'état */
function posture(f, t, av, dep) {
  const b = Math.sin(t * 17);
  switch (f.st) {
    case 'arme': return { torse: [0.05, -0.75 * lisse(av * 2), -0.12], tete: [0, 0.8, 0], bras: [1.25, 0, 0, 0.15, ...HORS], D: [1.25, 0, 0, 0.15, ...HORS], tour: -0.8 * lisse(av * 1.6), plie: 0.6, vif: 10 };
    case 'fauche': { const k = dep < COUP ? -0.8 + 3.9 * lisse(dep / COUP) : 3.1 + 3.18 * lisse((dep - COUP) / 0.45); return { torse: [0.05, 0.25, -0.15], D: [1.4, 0, 0.2, 0.05, ...HORS], tour: k >= TOUR - 0.01 ? undefined : k, plie: 0.7, vif: 24 }; }
    case 'leve': return { torse: [0, 0, 0.28], tete: [0, 0, -0.25], D: [0.2, 0, 2.9, 0.7, 0, 0, -1.45], plie: 0.2, y: 0.05, fente: -0.2, vif: 7 };
    case 'plante': return { torse: [av > 0.15 ? b * 0.03 : 0, 0.12, -0.78 + (dep > 0.4 ? Math.max(0, Math.sin(t * 7)) * 0.12 : 0)], tete: [0, 0, 0.45], D: [0.15, 0, 1.35, 0.15, 0, 0, -1.1], plie: 0.75, fente: 0.35, vif: dep < 0.3 ? 32 : 9 };
    case 'vise': return { torse: [0, -0.35, 0.12], tete: [0, 0.3, 0], G: [0.55, 0, 2.5, 0.5, Math.sin(t * 15) * 1.1, 0, Math.cos(t * 15) * 1.1], tourne: true, plie: 0.45, fente: -0.15 };
    case 'lance': return { torse: [0, 0.4, -0.45], G: [0.05, 0, 1.75, 0.02], plie: 0.6, fente: 0.4, vif: 30 };
    case 'hisse': return { torse: [0, 0.2 + Math.sin(t * 11) * 0.3, 0.25], G: [0.2, 0, 1.25 - Math.sin(t * 11) * 0.35, 0.7 + Math.sin(t * 11) * 0.5], plie: 0.8, fente: -0.35, vif: 16 };
    case 'tient': return { torse: [0, 0.15 + b * 0.02, -0.3], tete: [0, -0.3, 0.1], G: [0.1, 0, 0.95 + b * 0.03, 0.35], plie: 0.95, fente: 0.35, vif: 14 };
    case 'sert': return { torse: [0, 0, -0.35], tete: [0, 0, 0.15], D: [0.2, 0, 2.7, 0.7, 0, 0, -1.45], plie: 0.5, vif: 12 };
    case 'coince': return { torse: [b * 0.04, 0.15, 0.42 + Math.max(0, Math.sin(t * 6)) * 0.16], tete: [0, 0, -0.35], G: [0.1, 0, 1.2, 0.05], plie: 1, fente: -0.5, vif: 12 };
    case 'amorce': case 'moulinet': return { torse: [Math.cos(f.ha || 0) * 0.1, 0, Math.sin(f.ha || 0) * 0.1 - 0.05], G: [0.5, 0, 2.75, 0.25], plie: 0.45, vif: 10 };
    case 'arrache': return { torse: [0, -0.7 + av * 1.1, 0.35 - av * 0.2], bras: [0.6, 0, 1.5 + av * 1.2, 0.8 - av * 0.6, ...HORS2], plie: 0.7, vif: 9, feu: 1.7 };
    case 'fleau': { const k = lisse(av); return { torse: [0, 0.6 - k * 1.1, 0.35 - k * 1.0], bras: [0.3, 0, 3.3 - k * 1.9, 0.1, ...HORS2], plie: 0.4 + k * 0.5, fente: k * 0.4, vif: 18, feu: 1.7 }; }
    case 'epuise': return { torse: [0.1, 0, -0.62 + Math.sin(t * 5) * 0.07], tete: [0, 0, -0.3], bras: [0.25, 0, 0.7, 0.1, ...HORS2], plie: 1, vif: 7, feu: 2 };
    case 'rec': return { torse: [0.08, 0.1, -0.38], D: [0.35, 0, 0.7, 0.35, 0, 0, -1.1], G: [0.3, 0, 0.5, 0.35], plie: 0.6, vif: 7 };
    case 'sonne': return { torse: [Math.sin(t * 4.2) * 0.2, Math.cos(t * 3.1) * 0.15, 0.1 + Math.cos(t * 4.2) * 0.15], tete: [Math.cos(t * 5) * 0.35, 0, Math.sin(t * 5) * 0.3 - 0.15], D: [0.6, 0, 0.2, 0.2, 0, 0, -1.3], G: [0.6, 0, 0.1, 0.2], plie: 0.95, vif: 8, feu: 1.5 };
    case 'court': return { torse: [0, 0, -0.42], tete: [0, 0, 0.2], D: [0.4, 0, 0.3, 1.0, 0, 0, -0.7], G: [0.4, 0, 0.2, 0.9], plie: 0.5 };
    case 'tend': return { torse: [f.cote * 0.12, 0, -0.55 + b * 0.02], tete: [0, 0, 0.35], D: [0.5, 0, -0.5, 0.9, 0, 0, -1.3], G: [0.5, 0, -0.5, 0.9], plie: 1, fente: 0.3 };
    case 'fonce': return { torse: [f.cote * 0.1, 0, -0.75], tete: [0, 0, 0.5], D: [0.7, 0, -0.8, 0.2, 0, 0, -1.4], G: [0.7, 0, -0.8, 0.2], plie: 0.55, vif: 14 };
    case 'lanceur': return { torse: [0, 0, 0.3], tete: [0, 0, -0.1], G: [0.05, 0, 1.45, 0.05], plie: 0.95, fente: -0.35, vif: 12 };
    case 'lache': return { torse: [0, 0.5, -0.5], G: [0.1, 0, 1.6, 0.0], plie: 0.6, fente: 0.4, vif: dep < 0.4 ? 26 : 7 };
    case 'traine': return { bassin: [0, 0, 1.35], y: -0.72, torse: [0, 0, 0], tete: [0, 0, -0.3], D: [1.1, 0, 0.6, 0.2, 0, 0, -1.4], jambes: LIBRE, pied: false, vif: 12 };
    case 'tournoie': return { bassin: [1.15, 0, 0], y: 0.35, torse: [0, 0, 0.1], tete: [0, 0, 0.2], D: [1.0, 0, 0.7, 0.1, ...HORS2], jambes: LIBRE, pied: false, vif: 12 };
    case 'vol': return { bassin: [0, 0, 0], tangue: true, torse: [0, 0, -0.35], D: [0.2, 0, 2.8, 0.4, 0, 0, -1.4], jambes: LIBRE, pied: false, vif: 14 };
    case 'toupie': return { torse: [-f.cote * 0.12, 0, -0.05], tete: [0, f.cote * 0.3, 0], D: [1.45, 0, 0.1, 0.05, ...HORS2], G: Object.assign([1.45, 0, 0.1, 0.05, -1.35, 0, 0], { fixe: true }), plie: 0.7, vif: 16, feu: 0 };
    case 'cousu': return { torse: [f.cote * -0.12, 0, 0.18], tete: [0, 0, -0.5], D: [0.8, 0, 0.5, 0.4, 0, 0, -1.0], G: [0.8, 0, 0.5, 0.4], plie: 0.3, feu: 1.5 };
    case 'coud': { const k = Math.sin(t * 6.5); return { torse: [f.cote * -0.15, -0.35 + k * 0.2, -0.2], tete: [0, -0.4, 0], bras: [-0.25 + k * 0.2, 0.5, 1.35 + k * 0.45, 1.1 - k * 0.5, 0, 0, -1.2], plie: 0.55, vif: 14 }; }
    case 'brandit': return { torse: [0, 0, 0.18 + b * 0.015], tete: [0, 0, -0.45], D: [0.3, 0, 3.0, 0.1, 0, 0, -QUART], plie: 0.15, y: 0.04, vif: 7 };
    case 'enroule': { const k = Math.sin(t * 7.5); return { torse: [0, k * 0.3, 0.12 + k * 0.12], tete: [0, 0, 0.1], G: [0.1, 0, 1.25 - k * 0.5, 0.65 + k * 0.6], plie: 0.85, fente: -0.3, vif: 16 }; }
    case 'recoud': { const k = Math.sin(t * 8); return { torse: [0, 0.35 + k * 0.12, -0.3], tete: [0, 0.5, 0.1], bras: [-0.35, 0.5, 1.2 + k * 0.3, 1.2 - k * 0.35, 0, 0, -1.2], plie: 0.6, vif: 14, feu: 1.6 }; }
    case 'genoux': return { torse: [Math.sin(t * 2.5) * 0.04, 0, -0.42 + Math.sin(t * 5) * 0.05], tete: [0, 0, -0.25], D: [0.35, 0, 0.75, 0.25, 0, 0, -1.6], G: [0.3, 0, 0.5, 0.2], y: -0.5, jambes: { cuisseG: [0.15, 0, 0.12], tibiaG: [0, 0, -1.6], cuisseD: [-0.15, 0, 0.12], tibiaD: [0, 0, -1.6] }, pied: false, vif: 8, feu: 0.5 };
    case 'mort': case 'meurt': return { bassin: [0, 0.2, -1.42], y: -0.72, torse: [0, 0, 0.05], tete: [0.3, 0, 0.2], D: [0.9, 0, 1.6, 0.4, 0, 0, -1.4], G: [0.9, 0, 1.5, 0.5], jambes: { cuisseG: [0.25, 0, -0.1], tibiaG: [0, 0, -0.1], cuisseD: [-0.25, 0, 0.1], tibiaD: [0, 0, -0.3] }, pied: false, vif: 5, feu: 0 };
    default: return { torse: [0, 0.1, -0.2], tete: [0, 0.1, 0], plie: 0.4 };      // entree, marche
  }
}
// Le frère mort, au bout de la chaîne du survivant : un sac de viande, bras et jambes ballants
const PANTIN = (t, vole) => ({ bassin: [0, 0, vole ? t * -9 : -1.45], y: vole ? 0 : -0.72, torse: [0.2, 0, 0.1], tete: [0.4, 0, -0.5], bras: [1.3, 0, 1.1 + Math.sin(t * 8) * 0.3, 0.5, 0, 0, -1.2], jambes: LIBRE, pied: false, vif: vole ? 40 : 14, feu: 0 });

// ---------- chaînes tendues entre deux points ----------
const HAUT = new T3.Vector3(0, 1, 0), _p = new T3.Vector3(), _t = new T3.Vector3(), _q = new T3.Quaternion(), _r = new T3.Quaternion(), _m = new T3.Matrix4(), _u = new T3.Vector3(1, 1, 1);
function creerChaine(geo, matiere, pas, max = 90) {
  const m = new T3.InstancedMesh(geo, matiere, max); m.frustumCulled = false; m.castShadow = !matiere.transparent; m.visible = false;
  return {
    m,
    /** a et b : Vector3 ; mou : flèche vers le bas ; file : décalage des maillons (0 à 1), pour les faire défiler ; grosseur */
    tracer(a, b, mou = 0, file = 0, grosseur = 1) {
      const L = a.distanceTo(b), n = Math.min(max, Math.max(1, Math.round(L / pas))); m.visible = true; m.count = n; _u.set(grosseur, Math.max(1, L / (n * pas)), grosseur);
      for (let i = 0; i < n; i++) {
        const k = Math.min(1, (i + 0.5 + file % 1) / n); _p.lerpVectors(a, b, k); _p.y = Math.max(0.12, _p.y - Math.sin(k * Math.PI) * mou);
        _t.subVectors(b, a); _t.y -= Math.cos(k * Math.PI) * Math.PI * mou; _q.setFromUnitVectors(HAUT, _t.normalize()); if (i % 2) _q.multiply(_r.setFromAxisAngle(HAUT, 1.57)); m.setMatrixAt(i, _m.compose(_p, _q, _u));
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Les deux frères, le survivant et toutes leurs chaînes. gp est à ajouter à la scène */
export function creerJumeaux() {
  const gp = new T3.Group(), F = [creerCorps(1), creerCorps(-1)], entiers = {}; for (const c of F) gp.add(c.gp);
  const entier = v => { if (!entiers[v]) { entiers[v] = creerCorps(0, v); gp.add(entiers[v].gp); } return entiers[v]; };
  const ferM = () => { const m = new T3.MeshStandardMaterial({ color: 0x8a8d98, roughness: 0.45, metalness: 0.3, flatShading: true }); m.color.convertSRGBToLinear().multiplyScalar(1.7); return m; };
  const gM = maillon(0.17), arme = creerChaine(gM, ferM(), 0.26), lien = creerChaine(gM, ferM(), 0.26), fers = [0, 1, 2, 3].map(() => creerChaine(maillon(0.15), ferM(), 0.23));
  // Fil de la couture : des points de suture brûlants qui filent vers celui qu'on soigne
  const filM = lumineux({ color: 0xffa030, opacity: 1, blending: T3.NormalBlending }), haloM = lumineux({ color: 0xff7a18, opacity: 0.35 });
  const fil = creerChaine(new T3.CylinderGeometry(0.075, 0.075, 0.3, 5), filM, 0.42), halo = creerChaine(new T3.CylinderGeometry(0.24, 0.24, 0.42, 7, 1, true), haloM, 0.42);
  const chaines = [arme, lien, fil, halo, ...fers]; for (const c of chaines) gp.add(c.m);
  // Croc libre, au bout de la chaîne lancée, plantée ou qui tournoie
  const fc = new Forme(graine(77), 0.06); fc.chaine([[0, 0, 0, 0.09], [0.35, 0.03, 0, 0.12], [0.75, 0.16, 0, 0.12], [0.95, 0.48, 0, 0.1], [0.78, 0.8, 0, 0.07], [0.42, 0.84, 0, 0.005]], C.tranchant, { cotes: 6 });
  const crocM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.3, side: T3.DoubleSide }); crocM.color.setScalar(1.7);
  const croc = new T3.Mesh(fc.finir(), crocM); croc.castShadow = true; croc.frustumCulled = false; gp.add(croc);

  const etats = [{ st: '', dep: 0 }, { st: '', dep: 0 }], a = new T3.Vector3(), b2 = new T3.Vector3(), c2 = new T3.Vector3();
  let volN = 0, angle = 0;
  /** Couche le croc le long de la chaîne, la pointe en avant */
  function poserCroc(x, y, z, f, penche = 0) { croc.visible = true; croc.position.set(x, y, z); croc.rotation.set(QUART * 0.85, -f, 0, 'YXZ'); croc.rotation.x = -1.2 + penche; }

  /**
   * @param b boss interpolé (voir jumeauxVus, server/jumeaux.js) ; E état complet ; furie 0 à 1
   * @returns par frère : { x, y, z, ech, corps, visible } en unités 3D, pour les effets
   */
  function maj(dt, t, b, E, furie) {
    for (const c of chaines) c.m.visible = false; croc.visible = false; for (const v in entiers) entiers[v].gp.visible = false;
    const vus = []; b.fr.forEach((f, i) => { f.cote = i ? -1 : 1; });
    b.fr.forEach((f, i) => {
      const u = etats[i], s = i ? -1 : 1, x = tx(f.x), z = tz(f.y), y = (f.z || 0) / U, vit = f.ra || 1, d = dt * vit;
      if (u.st !== f.st) { u.st = f.st; u.dep = 0; } else u.dep += d;
      const av = Math.min(1, Math.max(0, 1 - f.tm / (f.td > 0 ? f.td : 1)));
      const survit = b.sv === i, mortPorte = b.sv >= 0 && !survit && b.fr[b.sv].gr;
      let K = F[i], ech = ECHELLE, q = posture(f, t, av, u.dep), X = x, Y = y, Z = z, face = f.f;
      if (survit && f.gr) {
        if (f.ou) ech = GRAND * 0.98; else { K = entier(s); ech = GRAND; F[i].gp.visible = false; }
        u.grandi = Math.min(1, (u.grandi || 0) + dt * 2.5); ech = ECHELLE + (ech - ECHELLE) * lisse(u.grandi);
      } else u.grandi = 0;
      const avS = Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1)));      // avancement de la phase en cours, quand ils agissent à deux
      if (b.sc === 'recoud' && survit) ech = ECHELLE * (1 + 0.12 * lisse(avS));
      if (q.tangue) { volN += dt * 13; q.bassin = [0, 0, -volN]; } else if (i === 0) volN = 0;
      // Le mort : porté contre le flanc pendant qu'on le recoud, caché une fois cousu, au bout de la chaîne pendant le fléau
      if (mortPorte) {
        const v = b.fr[b.sv]; K.gp.visible = !!(v.ou && v.fl);
        if (!K.gp.visible) { vus[i] = null; return; }
        const g = lanceFrere(v); X = g.x; Y = g.y; Z = g.z; face = g.f; q = PANTIN(t, g.vole); ech = ECHELLE * 1.1;
      } else {
        K.gp.visible = true;
        if (b.sv >= 0 && !survit && b.sc === 'recoud') { const v = b.fr[b.sv], n = v.f - v.cote * QUART, k = lisse(avS * 2.5), h = 1.15; X = x + (tx(v.x) + Math.cos(n) * h - x) * k; Z = z + (tz(v.y) + Math.sin(n) * h - z) * k; face = v.f; q = { bassin: [0, 0, -1.42 * (1 - k)], y: -0.72 * (1 - k) + 0.1 * k, torse: [0, 0, -0.35], tete: [0.5, 0, -0.7], bras: [0.2, 0, 0.4, 0.2, 0, 0, -1.2], jambes: LIBRE, pied: false, vif: 20, feu: 0.6 * k }; }
      }
      // Plaie couverte : il rabat d'abord son bras dessus, puis le carcan tient tout seul
      if (f.cv && !f.gr) { u.cv = (u.cv || 0) + d; q.couvert = 1; if (u.cv < 0.45 && ['marche', 'rec', 'entree'].includes(f.st)) Object.assign(q, { D: undefined, G: undefined, bras: [-0.35, 0.6, 1.2, 1.35, 0, 0, -1.2], torse: [f.cote * -0.2, 0, -0.3], vif: 20 }); } else { u.cv = 0; q.presque = Math.max(0, (f.us || 0) - 0.55) / 0.45; }
      const tourneCroc = q.tourne; if (tourneCroc) q.G = Object.assign(q.G, { fixe: true });
      K.maj(d, t, X, Y, Z, face, q, ech);
      const dehors = ['lance', 'hisse', 'tient', 'coince', 'amorce', 'moulinet'].includes(f.st) || ['chaine', 'fronde'].includes(b.st) && i === 1 || f.ou;
      if (K.s <= 0) K.croc(!dehors);
      vus[i] = { x: X, y: Y, z: Z, ech, corps: K, f: face };
      armer(f, i, K, x, z, u, t);
    });
    // Chaîne qui les relie pendant leurs courses et la fronde
    if (b.st === 'chaine' && vus[0] && vus[1]) lien.tracer(vus[0].corps.flanc(a), vus[1].corps.flanc(b2), b.sc === 'place' ? 0.7 : 0.05 + 0.05 * Math.sin(t * 40));
    if (b.st === 'fronde' && vus[0] && vus[1] && !['lache', 'rec'].includes(b.fr[1].st)) lien.tracer(vus[1].corps.main('G', a), vus[0].corps.flanc(b2), b.sc === 'place' ? 0.8 : 0.05);
    if (b.sc === 'coud' && b.fi > 0 && vus[0] && vus[1]) {
      const so = b.so ? 1 : 0; vus[1 - so].corps.flanc(a); vus[so].corps.flanc(b2); const g = 0.45 + b.fi * 0.75; fil.tracer(a, b2, 0.12, t * 3.5, g); halo.tracer(a, b2, 0.12, 0, g);
      filM.color.setHex(b.fi < 0.4 ? 0xffe8b0 : 0xffa030); haloM.opacity = 0.28 + 0.12 * Math.sin(t * 19);
    }
    // Chaîne de l'exécution, du billot au joueur enchaîné : d'autant plus grosse qu'ils sont nombreux à devoir la briser, elle rougit à mesure
    let n = 0;
    for (const j of E.j) { if (!j.ln || n >= 4) continue; const c = fers[n++], part = j.ln[3]; a.set(tx(j.ln[0]), 0.15, tz(j.ln[1])); b2.set(tx(j.x), 0.95, tz(j.y)); const L = Math.hypot(j.x - j.ln[0], j.y - j.ln[1]); c.tracer(a, b2, Math.max(0.03, Math.min(1.2, (j.ln[2] - L) / U * 0.5)), 0, 1 + 0.25 * (E.j.length - 1)); c.m.material.emissive.setRGB((1 - part) * 0.9, (1 - part) * 0.22, 0); }
    return vus;
  }
  // Où est le frère mort, au bout de la chaîne : au sol là où il est tombé, ou en l'air entre deux coups
  function lanceFrere(v) {
    const x0 = tx(v.fl[0]), z0 = tz(v.fl[1]);
    if (v.st === 'fleau' && v.fb) { const k = lisse(1 - v.tm / (v.td || 1)), x1 = tx(v.fb[0]), z1 = tz(v.fb[1]); return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, y: 0.2 + Math.sin(Math.min(1, k) * Math.PI) * 5.2, f: Math.atan2(z1 - z0, x1 - x0), vole: true }; }
    if (v.st === 'arrache') { const k = 1 - v.tm / (v.td || 1), g = v.f + 2.6 - k * 2.2; return { x: x0 + Math.cos(g) * (1 + k * 1.8), z: z0 + Math.sin(g) * (1 + k * 1.8), y: 0.6 + k * 1.6, f: g, vole: true }; }
    return { x: x0, z: z0, y: 0, f: v.f, vole: false };
  }
  // Ce que chacun tient au bout de sa chaîne
  function armer(f, i, K, x, z, u, t) {
    if (f.ou && f.fl) { const m = lanceFrere(f); arme.tracer(K.main(K.s < 0 ? 'G' : 'D', a), b2.set(m.x, m.y + 0.9, m.z), m.vole ? 0.05 : 0.5); return; }
    if (K.s > 0) return;      // seul Croc, ou le survivant, a une chaîne
    if (f.st === 'amorce' || f.st === 'moulinet') {
      const k = f.st === 'amorce' ? lisse(1 - f.tm / (f.td || 1)) : 1, R = (0.25 + 0.75 * k) * RAYON_MOULINET / U; angle = f.ha || 0;
      const X = x + Math.cos(angle) * R, Z = z + Math.sin(angle) * R; K.main('G', a); arme.tracer(a, b2.set(X, 1.15, Z), 0.25); poserCroc(X, 1.15, Z, angle + 0.35); return;
    }
    if (f.vol) { arme.tracer(K.main('G', a), b2.set(tx(f.vol.x), 1.35, tz(f.vol.y)), 0.1); poserCroc(b2.x, 1.35, b2.z, f.vol.a); return; }
    if (f.pris) { arme.tracer(K.main('G', a), b2.set(tx(f.pris.x), 1.1, tz(f.pris.y)), 0.03); poserCroc(b2.x, 1.1, b2.z, Math.atan2(b2.z - a.z, b2.x - a.x)); return; }
    if (f.st === 'coince' && f.px !== undefined) { arme.tracer(K.main('G', a), b2.set(tx(f.px), 1.4, tz(f.py)), 0.12 + 0.12 * Math.sin(t * 6)); poserCroc(b2.x, 1.4, b2.z, Math.atan2(b2.z - a.z, b2.x - a.x)); }
  }
  // Tout montrer une fois, pour préparer la carte graphique (voir chauffer dans rendu.js)
  const montrer = () => { entier(1); entier(-1); for (const c of F) c.carcan(true); for (const c of chaines) c.tracer(a.set(0, 1, 0), b2.set(2, 1, 0)); croc.visible = true; };
  return { gp, maj, montrer, peaux: i => [F[i].peau, ...Object.values(entiers).map(e => e.peau)], poser() { for (const u of etats) { u.st = ''; u.grandi = 0; } for (const c of F) c.surprise(); } };
}
const RAYON_MOULINET = 138;      // data/episodes.json, jumeaux.moulinet.rayon
