// Arène du niveau 7 : le puits sans lumière. Construite en code (mêmes murs, trous et braseros que shared/arene.js) :
// un long couloir au sud, barré d'une grille puis d'une porte, et une grande salle ronde où débouchent des galeries. Au milieu, un gouffre et deux ponts
// en croix ; autour, des trous garnis de pieux, des colonnes qui peuvent s'écrouler, des petites dalles fragiles et une cage à feu pendue au plafond.
// Le sol est d'un seul tenant : ce qui est creux y est découpé au moment de dessiner (percer), et les parois sont dessous.
// Rien n'est visible hors des sources de lumière (noir.js) ; les règles de la torche et des braseros sont dans server/puits.js.
//
// Les murs du nord et des côtés montent haut ; celui du sud de la salle, devant la caméra, n'est qu'un muret.

import * as T3 from 'three';
import { W, H, ARENES, DALLE, dallesDe } from '/shared/arene.js';
import { Forme, graine } from './formes.js';
import { creerFlamme } from './rampant.js';
import { luisant } from './noir.js';

const UN = 20, tx = x => (x - W / 2) / UN, tz = y => (y - H / 2) / UN;
const AR = ARENES.puits, S = AR.salle, K = AR.couloir, CX = tx(S.x), CZ = tz(S.y), R = S.a / UN;
const X0 = tx(K.x0), X1 = tx(K.x1), ZS = tz(K.y1), ZG = tz(K.grille), ZP = tz(K.porte), LP = 2.5;      // LP : demi-largeur du passage vers la salle
const TOUR = Math.PI * 2, mixer = (a, b, k) => [16, 8, 0].reduce((c, n) => c | Math.round((a >> n & 255) + ((b >> n & 255) - (a >> n & 255)) * k) << n, 0);
const TROUS = AR.tousTrous.map(q => ({ x: tx(q.x), z: tz(q.y), r: q.r / UN, prof: 0.7 + 0.85 * q.r / UN })), G = { r: AR.gouffre.r / UN, pont: AR.gouffre.pont / UN, coeur: AR.gouffre.coeur / UN };
const CAGE = { x: tx(AR.cage.x), z: tz(AR.cage.y), y: 6.2 }, CH = { x: tx(AR.chaine.x), z: tz(AR.chaine.y) };

// [x, z, hauteur, couleur, intensité] : six lumières pour les feux les plus proches, deux qui suivent les boules de feu (voir imagePuits dans rendu.js)
export const LUEURS_PUITS = Array.from({ length: 8 }, () => [0, 0, 3, 0xff8a30, 0]);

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

/** Découpe dans le sol les trous, le gouffre et les dalles tombées. dalles : (x, z, angle, 1 si elle est tombée) pour chacune */
function percer(m, dalles) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTrou: { value: TROUS.map(q => new T3.Vector3(q.x, q.z, q.r)) }, uGouffre: { value: new T3.Vector3(CX, CZ, G.r) }, uDalle: { value: dalles } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vSolP;\nvoid main() {\nvSolP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 uTrou[${TROUS.length}]; uniform vec3 uGouffre; uniform vec4 uDalle[${DALLE.nombre}]; varying vec2 vSolP;
float ebreche(vec2 d, float n) { float a = atan(d.y, d.x); return 1.0 + 0.035 * sin(a * 5.0 + n) + 0.025 * sin(a * 11.0 + n * 2.0); }
void main() {
  for (int i = 0; i < ${TROUS.length}; i++) { vec2 d = vSolP - uTrou[i].xy; float r = uTrou[i].z; if (dot(d, d) < r * r * 1.2 && length(d) < r * ebreche(d, float(i))) discard; }
  vec2 g = vSolP - uGouffre.xy; if (length(g) < uGouffre.z * (1.0 + 0.2 * (ebreche(g * 1.0, 3.0) - 1.0))) discard;
  for (int i = 0; i < ${DALLE.nombre}; i++) if (uDalle[i].w > 0.5) { vec2 d = vSolP - uDalle[i].xy; float c = cos(uDalle[i].z), s = sin(uDalle[i].z); if (max(abs(d.x * c + d.y * s), abs(d.y * c - d.x * s)) < ${(DALLE.l / UN).toFixed(3)}) discard; }`);
  };
  return m;
}

export function creerPuits() {
  const gp = new T3.Group(), al = graine(7071), sol = new Forme(graine(71), 0.12), pierre = new Forme(graine(72), 0.14), noir = new Forme(graine(73), 0), fer = new Forme(graine(74), 0.12);
  const boite = (f, x, y, z, lx, ly, lz, teinte, ry = 0, rz = 0, rx = 0) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().makeRotationFromEuler(new T3.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), teinte);
  const std = (o = {}) => { const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, side: T3.DoubleSide, ...o }); m.color.setScalar(1.7); return m; };
  const tombees = Array.from({ length: DALLE.nombre }, () => new T3.Vector4(0, 0, 0, 0)), solM = percer(std(), tombees), osM = std(), pierreM = std(), ferM = std({ roughness: 0.55, metalness: 0.35 }), noirM = new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide });
  const poser = (f, m, ombre, ou = gp) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = ombre; o.receiveShadow = m !== noirM; ou.add(o); return o; };

  // ---------- sol ----------
  sol.nappe([[[CX - R - 12, -0.3, CZ - R - 12], [CX + R + 12, -0.3, CZ - R - 12]], [[CX - R - 12, -0.3, ZS + 3], [CX + R + 12, -0.3, ZS + 3]]], C.noir);
  sol.nappe([[[X0 - 0.5, -0.07, ZP - 0.5], [X1 + 0.5, -0.07, ZP - 0.5]], [[X0 - 0.5, -0.07, ZS + 0.5], [X1 + 0.5, -0.07, ZS + 0.5]]], C.joint);
  sol.nappe([[[-LP - 0.5, -0.075, CZ + R - 2], [LP + 0.5, -0.075, CZ + R - 2]], [[-LP - 0.5, -0.075, ZP + 0.5], [LP + 0.5, -0.075, ZP + 0.5]]], C.joint);
  sol.nappe([R + 0.4, 0.001].map(r => Array.from({ length: 73 }, (_, i) => [CX + Math.cos(i / 72 * TOUR) * r, -0.07, CZ + Math.sin(i / 72 * TOUR) * r])), C.joint);
  // Dalles du couloir, usées au milieu ; celles qui bordent un trou sont cassées
  const T = 1.62, e = 0.045;
  for (let i = 0, z = ZP - 0.3; z < ZS + 0.4; z += T, i++) for (let x = X0 - 0.4 - (i % 2) * 0.8; x < X1 + 0.4;) {
    const l = T * al.entre(0.85, 1.4), a = Math.max(x, X0 - 0.4) + e, b = Math.min(x + l, X1 + 0.4) - e, c = z + e, d = z + T - e, y = al.entre(-0.045, -0.02), v = al(); x += l;
    if (b - a < 0.15) continue;
    const t = v < 0.33 ? C.dalle2 : v < 0.82 ? C.dalle : C.dalle3, k = al() < 0.25 ? al.entre(0.1, 0.35) : 0;
    sol.nappe([[[a + k, y, c], [b, y, c]], [[a, y, d], [b - k * 0.6, y, d]]], t);
  }
  for (let z = CZ + R - 1; z < ZP; z += 1.3) for (const s of [-1, 0, 1]) { const y = al.entre(-0.05, -0.03); sol.nappe([[[s * 1.67 - 0.8, y, z + e], [s * 1.67 + 0.8, y, z + e]], [[s * 1.67 - 0.8, y, z + 1.26], [s * 1.67 + 0.8, y, z + 1.26]]], al() < 0.5 ? C.dalle : C.dalle2); }
  // Salle ronde : dalles en couronnes autour du gouffre
  for (let k = 0, r = G.r - 0.4; r < R + 0.3; k++) {
    const h = al.entre(1.3, 1.75), r1 = Math.min(R + 0.35, r + h), n = Math.max(6, Math.round(TOUR * (r + h / 2) / 1.9)), dec = al();
    for (let i = 0; i < n; i++) {
      const a0 = (i + dec) / n * TOUR + e / r, a1 = (i + 1 + dec) / n * TOUR - e / r, y = al.entre(-0.045, -0.02), v = al(), am = (a0 + a1) / 2;
      sol.nappe([[r + e, a0], [r1 - e, a0]].map(([q]) => [a0, am, a1].map(a => [CX + Math.cos(a) * q, y, CZ + Math.sin(a) * q])), v < 0.36 ? C.dalle2 : v < 0.86 ? C.dalle : C.dalle3);
    }
    r = r1;
  }
  // Sous la cage, des braises tombées depuis des années
  sol.nappe([2.1, 0.001].map(r => Array.from({ length: 19 }, (_, i) => [CAGE.x + Math.cos(i / 18 * TOUR) * r * (1 + 0.12 * Math.sin(i * 5)), -0.012, CAGE.z + Math.sin(i / 18 * TOUR) * r * (1 + 0.12 * Math.sin(i * 5))])), C.cendre);

  // ---------- trous : des parois, un fond, et des pieux ----------
  const ombre = (c, k) => { const v = n => Math.round((c >> n & 255) * k) << n; return v(16) | v(8) | v(0); };
  // Paroi ronde qui descend par paliers : niveaux = [[profondeur, rayon, clarté], …]
  const paroi = (x, z, n, niveaux, g) => { for (let q = 0; q < niveaux.length - 1; q++) { const [y0, r0, c0] = niveaux[q], [y1, r1] = niveaux[q + 1]; for (let i = 0; i < n; i++) { const a = [i, i + 0.5, i + 1].map(u => (u + (q % 2) * 0.5) / n * TOUR), e = g.entre(-0.07, 0.07); pierre.nappe([a.map(a => [x + Math.cos(a) * (r0 + e), y0, z + Math.sin(a) * (r0 + e)]), a.map(a => [x + Math.cos(a) * (r1 + e), y1 + 0.03, z + Math.sin(a) * (r1 + e)])], ombre([C.pierre, C.pierre2, C.pierre3][g() * 3 | 0], c0)); } } };
  for (const [n, q] of TROUS.entries()) {
    const g = graine(740 + n), p = q.prof, r = q.r;
    paroi(q.x, q.z, 11, [[-0.03, r * 1.04, 1], [-p * 0.36, r * 1.03, 0.85], [-p * 0.7, r * 1.0, 0.7], [-p, r * 0.98, 0.6]], g);
    pierre.nappe([r * 1.02, 0.001].map(r => Array.from({ length: 13 }, (_, i) => [q.x + Math.cos(i / 12 * TOUR) * r, -p, q.z + Math.sin(i / 12 * TOUR) * r])), 0x2a2523);
    const nb = Math.round(3 + r * r * 5.5);
    for (let i = 0; i < nb; i++) {      // en tournesol, pour qu'ils soient bien répartis
      const a = i * 2.4 + n, d = r * 0.86 * Math.sqrt((i + 0.35) / nb), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, h = p * g.entre(0.52, 0.74), dx = g.entre(-0.1, 0.1), dz = g.entre(-0.1, 0.1);
      fer.tige([x, -p, z], [x + dx, -p + h * 0.72, z + dz], 0.085, 0.06, i % 3 ? 0x5a4632 : 0x4a3a2c, { cotes: 5 }); fer.tige([x + dx, -p + h * 0.7, z + dz], [x + dx * 1.4, -p + h, z + dz * 1.4], 0.075, 0.004, i % 4 === 1 ? 0x6a1c16 : 0x9a8f84, { cotes: 5 });
    }
    for (let i = 0; i < 3; i++) { const a = g() * TOUR, d = r * 0.6 * g(), b = g() * TOUR; fer.tige([q.x + Math.cos(a) * d, -p + 0.06, q.z + Math.sin(a) * d], [q.x + Math.cos(a) * d + Math.cos(b) * 0.45, -p + 0.1, q.z + Math.sin(a) * d + Math.sin(b) * 0.45], 0.05, 0.045, C.os, { cotes: 4 }); }
    for (let i = 0; i < 16; i++) { const a = (i + g()) / 16 * TOUR; pierre.boule([q.x + Math.cos(a) * r * 1.09, -0.02, q.z + Math.sin(a) * r * 1.09], g.entre(0.1, 0.22), [1.3, 0.4, 1], i % 3 ? C.pierre2 : C.pierre3, { detail: 0, ry: g() * 3 }); }
  }

  // ---------- gouffre et ponts ----------
  const gg = graine(790), surUnPont = a => Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) * G.r < G.pont + 0.15;
  paroi(CX, CZ, 34, [[-0.03, G.r + 0.12, 1], [-0.9, G.r + 0.06, 0.85], [-1.9, G.r, 0.7], [-3.1, G.r - 0.1, 0.52], [-4.6, G.r - 0.2, 0.36], [-6.4, G.r - 0.3, 0.2], [-9, G.r - 0.4, 0.08], [-13, G.r - 0.5, 0.01]], gg);
  for (let i = 0; i < 70; i++) { const a = (i + gg()) / 70 * TOUR; if (!surUnPont(a)) pierre.boule([CX + Math.cos(a) * (G.r + 0.18), -0.02, CZ + Math.sin(a) * (G.r + 0.18)], gg.entre(0.16, 0.36), [1.3, 0.42, 1], i % 3 ? C.pierre2 : C.pierre3, { detail: 0, ry: gg() * 3 }); }
  for (let b = 0; b < 4; b++) {      // de la plate-forme au bord : un rang de pierres de taille, usé sur les côtés, porté par une poutre
    const c = Math.round(Math.cos(b * Math.PI / 2)), s = Math.round(Math.sin(b * Math.PI / 2)), pose = (u, v, y, lu, lv, h, t, ry = 0) => boite(pierre, CX + c * u - s * v, y, CZ + s * u + c * v, c ? lu : lv, h, c ? lv : lu, t, ry);
    for (let u = G.coeur - 0.35, i = 0; u < G.r + 0.25; i++) { const l = Math.min(gg.entre(0.95, 1.25), G.r + 0.4 - u); if (l < 0.2) break; for (const d of [-1, 1]) { const w = G.pont + gg.entre(-0.07, 0.05); pose(u + l / 2, d * w / 2, -0.24 + gg.entre(-0.012, 0.006), l - 0.05, w - 0.04, 0.45, [C.dalle3, C.dalle, C.pierre3][gg() * 3 | 0]); } u += l; }
    pose((G.coeur + G.r) / 2, 0, -0.75, G.r - G.coeur + 0.6, G.pont * 0.9, 0.6, C.pierre2);
    for (const d of [-1, 1]) for (let u = G.coeur + 0.9; u < G.r; u += 2) pose(u, d * G.pont * 0.62, -0.62, 0.3, 0.7, 0.3, C.pierre2);
  }
  pierre.tige([CX, -0.7, CZ], [CX, -0.045, CZ], G.coeur - 0.25, G.coeur + 0.06, C.pierre2, { cotes: 18 }); pierre.tige([CX, -11, CZ], [CX, -0.6, CZ], 0.9, 1.9, ombre(C.pierre2, 0.6), { cotes: 9 });
  for (const [r0, r1, n] of [[1.62, G.coeur, 14], [0.62, 1.58, 8]]) for (let i = 0; i < n; i++) { const a = [i + 0.03, i + 0.5, i + 0.97].map(u => u / n * TOUR), y = gg.entre(-0.03, -0.012); pierre.nappe([r1 - 0.02, r0 + 0.03].map(r => a.map(a => [CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r])), [C.dalle3, C.dalle, C.pierre3][gg() * 3 | 0]); }
  pierre.nappe([0.6, 0.001].map(r => Array.from({ length: 13 }, (_, i) => [CX + Math.cos(i / 12 * TOUR) * r, -0.015, CZ + Math.sin(i / 12 * TOUR) * r])), C.cendre);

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
  const gal = AR.portes.filter(p => p.t !== undefined).map(p => p.t), n = 72;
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
  for (let i = 0; i < 60; i++) { const a = -Math.PI * al.entre(0.06, 0.94); if (gal.some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < 0.16)) continue; main(CX + Math.cos(a) * (R - 0.18), al.entre(0.9, 3.4), CZ + Math.sin(a) * (R - 0.18), a + Math.PI / 2, al() < 0.75 ? C.main : C.sang, al.entre(0.2, 0.32)); }

  // ---------- os, vieilles torches ----------
  const os = new Forme(graine(75), 0.12), crane = (x, z, a) => { os.boule([x, 0.2, z], 0.24, [1.1, 0.95, 0.9], C.os, { detail: 1, ry: a }); os.boule([x + Math.cos(a) * 0.17, 0.1, z - Math.sin(a) * 0.17], 0.14, [1, 0.7, 1], C.os, { detail: 0, ry: a }); for (const s of [-1, 1]) os.boule([x + Math.cos(a) * 0.21 + Math.sin(a) * 0.09 * s, 0.23, z - Math.sin(a) * 0.21 + Math.cos(a) * 0.09 * s], 0.065, [1, 1, 1], 0x0a0808, { detail: 0 }); };
  for (let i = 0; i < 52; i++) {
    let x, z; if (i < 11) { x = (al() < 0.5 ? -1 : 1) * al.entre(3.6, 4.7); z = al.entre(ZP + 1, ZS - 2); } else { const a = al() * TOUR, d = al.entre(i % 3 ? R * 0.84 : R * 0.45, R - 0.7); x = CX + Math.cos(a) * d; z = CZ + Math.sin(a) * d; if (Math.abs(x) < 3 && z > CZ) continue; }
    if (TROUS.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 1.1) || AR.colonnes.some(q => Math.hypot(tx(q.x) - x, tz(q.y) - z) < 2)) continue;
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

  poser(sol, solM, false); poser(pierre, pierreM, true); poser(noir, noirM, false); poser(fer, ferM, true); poser(os, osM, true);

  // ---------- colonnes : debout, ou en gravats le long de leur chute ----------
  const objet = (m, dessin, f = new Forme(graine(80), 0.14)) => { const g = new T3.Group(); dessin(f); poser(f, m, true, g); return g; };
  const colonnes = AR.colonnes.map((q, i) => {
    const g = graine(800 + i), r = q.r / UN, h = 3.5 + g() * 1.5, o = new T3.Group(); o.position.set(tx(q.x), 0, tz(q.y)); gp.add(o);
    const socle = objet(pierreM, f => { f.tige([0, -0.05, 0], [0, 0.28, 0], r * 1.02, r, C.pierre2, { cotes: 8 }); f.tige([0, 0.26, 0], [0, 0.46, 0], r * 0.96, r * 0.82, C.pierre3, { cotes: 10 }); }), fut = objet(pierreM, f => {
      for (let y = 0.44; y < h; y += 0.86) { const l = Math.min(0.84, h - y), e = g.entre(-0.05, 0.05); f.tige([e, y, -e], [e, y + l, -e], r * 0.77, r * 0.74, [C.pierre, C.pierre2, C.pierre3][g() * 3 | 0], { cotes: 10 }); }
      for (let k = 0; k < 7; k++) { const a = g() * TOUR, d = r * 0.5 * g(); f.boule([Math.cos(a) * d, h + 0.05, Math.sin(a) * d], g.entre(0.2, 0.42), [1, 0.9, 1], k % 2 ? C.pierre : C.pierre2, { detail: 0, ry: a }); }      // cassée en haut
      f.tige([0, h * 0.62, 0], [0, h * 0.62 + 0.16, 0], r * 0.84, r * 0.84, C.fer, { cotes: 10 });
    }), gravats = objet(pierreM, f => {
      for (let k = 0; k < 30; k++) { const u = g() ** 0.8 * (h + 0.4), v = g.entre(-0.85, 0.85); f.boule([u, 0.04, v], g.entre(0.14, 0.36), [1.3, g.entre(0.45, 0.8), 1], [C.pierre, C.pierre2, C.pierre3][k % 3], { detail: 0, ry: g() * 3 }); }
      for (let k = 0; k < 4; k++) f.boule([g.entre(-0.4, 0.4), 0.12, g.entre(-0.5, 0.5)], g.entre(0.3, 0.5), [1.2, 0.6, 1], C.pierre, { detail: 0, ry: g() * 3 });
    });
    o.add(socle, fut, gravats); fut.rotation.order = 'YXZ'; gravats.visible = false; return { o, socle, fut, gravats, t: -1, a: 0 };
  });

  // ---------- dalles fragiles : fendues, plus pâles que les autres, et le vide dessous ----------
  const LD = DALLE.l / UN, dalles = Array.from({ length: DALLE.nombre }, (_, i) => {
    const g = graine(850 + i), o = new T3.Group(), m = [g.entre(-0.25, 0.25), g.entre(-0.25, 0.25)]; gp.add(o);
    const bouts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const p = objet(pierreM, f => boite(f, (m[0] + a * LD) / 2, -0.06, (m[1] + b * LD) / 2, Math.abs(m[0] - a * LD) - 0.07, 0.17, Math.abs(m[1] - b * LD) - 0.07, mixer(C.dalle3, 0x7a7064, g()), g.entre(-0.03, 0.03), g.entre(-0.02, 0.02), g.entre(-0.02, 0.02)), new Forme(graine(860 + i), 0.12)); o.add(p); return p; });
    const vide = objet(pierreM, f => { for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2); [[0, 0.8], [-1.1, 0.5], [-2.6, 0.25], [-5, 0.05]].forEach(([y, l], n, t) => { if (t[n + 1]) f.nappe([y - 0.03, t[n + 1][0]].map(y => [-1, 0, 1].map(u => [c * LD - s * u * LD, y, s * LD + c * u * LD])), ombre(C.pierre, l)); }); } }); o.add(vide); vide.visible = false;
    return { o, bouts, vide, v: 0, y: 0, tours: bouts.map(() => [g.entre(-3, 3), g.entre(-3, 3)]) };
  });
  let tirage = null;

  // ---------- cage à feu, pendue très haut, et sa chaîne accrochée au mur ----------
  // Tant qu'elle pend, ses propres braises la font voir dans le noir
  const lueurM = luisant(new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide })); lueurM.color.setRGB(0.55, 0.3, 0.17);
  const maillons = (f, A, B, r, clair = () => 1) => { const l = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.round(l / (r * 4.4)); for (let i = 0; i < n; i++) { const P = u => A.map((v, k) => v + (B[k] - v) * u), a = P((i + 0.08) / n), b = P((i + 0.92) / n), k = clair(i / n); f.tige(a, b, r * (i % 2 ? 1.5 : 0.8), r * (i % 2 ? 1.5 : 0.8), ombre(i % 2 ? 0x8a8078 : 0x6a6058, k), { cotes: 4 }); } };
  const cage = objet(lueurM, f => {
    const r = 1.5; for (const [y, k] of [[0, 0.72], [0.5, 1], [1.5, 1], [2.2, 0.6]]) for (let i = 0; i < 12; i++) { const a = i / 12 * TOUR, b = (i + 1) / 12 * TOUR; f.tige([Math.cos(a) * r * k, y, Math.sin(a) * r * k], [Math.cos(b) * r * k, y, Math.sin(b) * r * k], 0.075, 0.075, C.rouille, { cotes: 4 }); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TOUR, P = (y, k) => [Math.cos(a) * r * k, y, Math.sin(a) * r * k], l = [P(0, 0.72), P(0.5, 1), P(1.5, 1), P(2.2, 0.6), [0, 2.75, 0]]; for (let k = 0; k < 4; k++) f.tige(l[k], l[k + 1], 0.065, 0.065, 0x7a7070, { cotes: 4 }); }
    f.tige([0, -0.06, 0], [0, 0.06, 0], r * 0.74, r * 0.74, C.rouille, { cotes: 12 }); for (let i = 0; i < 9; i++) f.boule([Math.cos(i * 2.4) * 0.3 * Math.sqrt(i), 0.16, Math.sin(i * 2.4) * 0.3 * Math.sqrt(i)], 0.22, [1.2, 0.7, 1], i % 2 ? 0xa83c10 : 0x3a1c12, { detail: 0, ry: i });
  }); cage.position.set(CAGE.x, CAGE.y, CAGE.z); gp.add(cage);
  const feuCage = new T3.Group(), flammes = [0, 1, 2, 3, 4].map(k => { const f = creerFlamme(); f.position.set(k ? Math.cos(k * 1.57) * 0.62 : 0, 0.15, k ? Math.sin(k * 1.57) * 0.62 : 0); feuCage.add(f); return f; }); cage.add(feuCage);
  const POULIE = [CH.x + 0.5, 6.6, CH.z - 0.4], tendue = objet(lueurM, f => { const h = CAGE.y + 2.75; maillons(f, [CAGE.x, h + 6, CAGE.z], [CAGE.x, h, CAGE.z], 0.08, u => u); maillons(f, [CAGE.x, h + 6, CAGE.z], POULIE, 0.07, u => 0.2 + 0.5 * u); maillons(f, POULIE, [CH.x, 1.05, CH.z], 0.075, u => 0.7 + 0.6 * u); }); gp.add(tendue);
  const borne = objet(ferM, f => { f.tige([CH.x, -0.05, CH.z], [CH.x, 0.75, CH.z], 0.5, 0.36, C.pierre2, { cotes: 7 }); f.tige([CH.x, 0.72, CH.z], [CH.x, 1.05, CH.z], 0.16, 0.16, C.fer, { cotes: 6 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TOUR, b = (i + 1) / 8 * TOUR; f.tige([CH.x + Math.cos(a) * 0.32, 1.12 + Math.sin(a) * 0.32, CH.z], [CH.x + Math.cos(b) * 0.32, 1.12 + Math.sin(b) * 0.32, CH.z], 0.07, 0.07, 0x8a8078, { cotes: 5 }); } }); gp.add(borne);
  const etatCage = { st: 0, k: 0.35, y: CAGE.y };
  gp.traverse(o => { o.frustumCulled = false; });

  const torche = creerTorche(); gp.add(torche.g);
  const glisse = (o, bas, prof, dt, v) => { const but = bas ? -prof : 0; const av = o.position.y; o.position.y += Math.max(-v * dt, Math.min(v * dt, but - o.position.y)); return Math.abs(o.position.y - av) > 1e-4; };
  let connu = null;
  return {
    gp, torche, braseros, maj() {},
    /** Profondeur du trou à pieux à cet endroit */
    fond: (x, z) => TROUS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)).prof,
    /** La colonne i s'écroule dans cette direction */
    tomber(i, a) { const c = colonnes[i]; if (c) c.a = a; },
    /** Où brûle la cage à feu, et avec quelle force (0 : elle pend encore, ou elle est éteinte) */
    cage: () => ({ x: CAGE.x, z: CAGE.z, y: etatCage.y, k: etatCage.st === 2 ? etatCage.k : 0, pend: etatCage.st === 0 }),
    /** Portes, feux, et tout ce qui s'écroule. ca : étape et colonnes tombées ; pu : ce que dit le serveur (puitsVu) ; dessous : [x, z] du Rampant quand la cage est posée sur son dos ; poussiere(x, z) là où quelque chose bouge */
    vivre(dt, t, ca, pu, dessous, poussiere) {
      const v = connu === null ? 1e3 : 1, etape = ca & 3, feux = pu?.b, neuf = connu === null || connu > etape; connu = etape;
      colonnes.forEach((c, i) => {
        if (!(ca >> 2 + i & 1)) { if (c.t >= 0) { c.t = -1; c.fut.visible = true; c.gravats.visible = false; c.fut.rotation.set(0, 0, 0); } return; }
        if (c.t < 0) { c.t = neuf ? 9 : 0; c.fut.rotation.y = c.gravats.rotation.y = -c.a; }
        c.t += dt; c.fut.rotation.z = -1.5 * Math.min(1, c.t / 0.55) ** 2.2; if (c.t > 0.55 && c.fut.visible) { c.fut.visible = false; c.gravats.visible = true; if (!neuf) for (let k = 0; k < 14; k++) poussiere(c.o.position.x + Math.cos(c.a) * k * 0.35, c.o.position.z + Math.sin(c.a) * k * 0.35); }
      });
      if (pu?.d) {
        if (tirage !== pu.d[0]) { tirage = pu.d[0]; dallesDe(tirage).forEach((q, i) => { const o = dalles[i]; o.o.position.set(tx(q.x), 0, tz(q.y)); o.o.rotation.y = -q.a; o.v = o.y = 0; tombees[i].set(tx(q.x), tz(q.y), q.a, 0); o.vide.visible = false; for (const p of o.bouts) { p.visible = true; p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); } }); }
        dalles.forEach((o, i) => {
          const s = +pu.d[1][i] || 0, p = o.o.position;
          if (s < 9) { const k = s / 8; o.bouts.forEach((b, n) => { b.position.set(0, k ? -0.05 * k * (0.6 + 0.4 * Math.sin(n * 2)) + 0.025 * k * Math.sin(t * 47 + n * 2) : 0, 0); b.rotation.z = 0.05 * k * Math.sin(t * 39 + n * 1.7); }); if (k && Math.random() < 0.3 + k) poussiere(p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2); return; }
          if (!tombees[i].w) { tombees[i].w = 1; o.vide.visible = true; o.v = 0.5; }
          if (o.y > -12) { o.v += 22 * dt; o.y -= o.v * dt; o.bouts.forEach((b, n) => { b.position.y = o.y * (1 - n * 0.07); b.rotation.x = o.tours[n][0] * -o.y * 0.12; b.rotation.z = o.tours[n][1] * -o.y * 0.12; b.visible = o.y > -11; }); }
        });
      }
      if (pu?.c) {
        const [st, k] = pu.c, e = etatCage; e.st = st; tendue.visible = st === 0; const M = st < 2 ? lueurM : ferM; if (cage.children[0].material !== M) cage.children[0].material = M;
        e.y = st === 0 ? CAGE.y + 0.05 * Math.sin(t * 0.9) : st === 1 ? CAGE.y * (1 - k * k) : dessous ? Math.max(1.75, e.y - 20 * dt) + 0.03 * Math.sin(t * 23) : Math.max(0, e.y - 9 * dt); const vers = (a, b) => a + (b - a) * Math.min(1, dt * 12); cage.position.set(vers(cage.position.x, dessous ? CAGE.x * 0.4 + dessous[0] * 0.6 : CAGE.x), e.y, vers(cage.position.z, dessous ? CAGE.z * 0.4 + dessous[1] * 0.6 : CAGE.z)); cage.rotation.set(st > 1 ? 0.12 : 0.03 * Math.sin(t * 0.7), st > 1 ? 0.4 : 0, st > 1 ? -0.16 : 0.03 * Math.cos(t * 0.8));
        e.k += ((st < 2 ? 0.35 : st === 2 ? k : 0) - e.k) * Math.min(1, dt * 8); feuCage.visible = e.k > 0.03; flammes.forEach((f, n) => { f.vaciller(t, n * 2); f.scale.setScalar(Math.max(0.01, e.k * (st > 1 ? (n ? 3 : 4.4) : 1.6))); });
      }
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
