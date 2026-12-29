// Boss du niveau 5 : Vélin l'Archiviste. Un érudit sans jambes qui flotte dans une robe trempée d'encre : masque de porcelaine à l'œil
// unique, couronne de plumes, collerette faite de pages, une grande plume à la main et un livre ouvert devant lui. Autour de lui
// tournent les pages qu'il a copiées, une par pouvoir, bordées de la couleur du joueur à qui il l'a pris.
// Os rigides, posture calculée à chaque image d'après l'état envoyé par le serveur (server/archiviste.js).
// Repère du modèle : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0.

import * as T3 from 'three';
import { Forme, graine, couleur } from './formes.js';

const TOUR = Math.PI * 2;
const C = { robe: 0x3a2c58, robe2: 0x2a2044, encre: 0x0e0a18, doublure: 0x6a2a4a, or: 0xc89a44, papier: 0xe4d9ba, papier2: 0xc8ba94, os: 0xe8e2d4, os2: 0xc4bca8, peau: 0xb8b0b4, doigt: 0x1c1428, plume: 0x5a3c8c, plume2: 0x3c2a64, plume3: 0x8a6cc0, cuir: 0x4a1c28, trait: 0x3a2a48 };
const OS = { robe: 0, torse: 1, tete: 2, brasG: 3, avantG: 4, brasD: 5, avantD: 6, bas: 7 };
let geometrie = null, geoLivre = null;

function plume(f, a, b, large, os, teintes, mat = 0) {      // penne de a à b : tige et deux barbes, vue des deux côtés
  const A = new T3.Vector3(...a), B = new T3.Vector3(...b), d = B.clone().sub(A).normalize(), n = new T3.Vector3().crossVectors(d, Math.abs(d.x) > 0.8 ? new T3.Vector3(0, 0, 1) : new T3.Vector3(1, 0, 0)).normalize();
  f.tige(a, b, 0.03, 0.012, C.os2, { os, cotes: 4, mat });
  for (const s of [-1, 1]) { const l = [0.22, 0.4, 0.62, 0.84, 1].map((k, i) => { const p = A.clone().lerp(B, k), e = large * [0.35, 1, 0.95, 0.6, 0.02][i]; return [[p.x, p.y, p.z], [p.x + n.x * s * e - d.x * e * 0.5, p.y + n.y * s * e - d.y * e * 0.5, p.z + n.z * s * e - d.z * e * 0.5]]; }); let i = 0; f.nappe(l, () => teintes[(i++ >> 1) % teintes.length], { os, mat }); }
}

function construire() {
  const f = new Forme(graine(5151), 0.09), N = 14;
  // Robe : des plis qui s'évasent, puis des lambeaux trempés d'encre
  const cercle = (y, r, x, creux) => Array.from({ length: N + 1 }, (_, i) => { const a = -(i % N) / N * TOUR, q = r * (i % 2 ? 1 : creux); return [x + Math.cos(a) * q, y, Math.sin(a) * q * 1.08]; });
  f.nappe([cercle(1.0, 0.36, 0, 0.94), cercle(0.62, 0.46, -0.03, 0.88), cercle(0.2, 0.62, -0.08, 0.84)].reverse().map(l => l.slice().reverse()), (x, y, z) => (x > 0.25 && Math.abs(z) < 0.16 ? C.doublure : y > 0.6 ? C.robe : C.robe2), { os: OS.robe });
  f.nappe([cercle(0.2, 0.62, -0.08, 0.84), cercle(-0.2, 0.8, -0.16, 0.82), cercle(-0.5, 0.92, -0.26, 0.82)].reverse().map(l => l.slice().reverse()), (x, y) => (y < -0.25 ? C.encre : C.robe2), { os: OS.bas });
  for (let i = 0; i < N; i++) { const a = i / N * TOUR, r = 0.86, l = 0.3 + (i * 7 % 5) * 0.09; f.chaine([[-0.26 + Math.cos(a) * r, -0.46, Math.sin(a) * r, 0.17], [-0.32 + Math.cos(a) * r * 1.08, -0.46 - l * 0.6, Math.sin(a) * r * 1.08, 0.1], [-0.4 + Math.cos(a) * r * 1.02, -0.46 - l, Math.sin(a) * r * 1.02, 0.01]], C.encre, { os: OS.bas, cotes: 4 }); }
  // Étole de parchemin qui pend devant, couverte d'écriture, et ceinture
  f.nappe([[[0.4, 0.98, 0.14], [0.4, 0.98, -0.14]], [[0.5, 0.55, 0.16], [0.5, 0.55, -0.16]], [[0.62, 0.1, 0.17], [0.62, 0.1, -0.17]], [[0.66, -0.2, 0.1], [0.66, -0.12, -0.17]]], C.papier, { os: OS.robe });
  for (let i = 0; i < 6; i++) f.geo(new T3.BoxGeometry(0.02, 0.035, 0.22 - (i % 3) * 0.05), new T3.Matrix4().setPosition(0.44 + i * 0.03, 0.85 - i * 0.14, 0), C.trait, { os: OS.robe });
  f.tige([0, 0.96, 0], [0, 1.08, 0], 0.4, 0.38, C.or, { os: OS.robe, cotes: 12 });
  for (const [z, l] of [[-0.3, 0.34], [-0.38, 0.22]]) f.tige([0.18, 0.95, z], [0.2, 0.95 - l, z * 1.15], 0.02, 0.055, C.or, { os: OS.robe, cotes: 5 });      // encriers pendus à la ceinture
  // Torse voûté
  f.chaine([[0, 0, 0, 0.37], [-0.03, 0.34, 0, 0.42], [0.0, 0.66, 0, 0.36], [0.06, 0.82, 0, 0.18]], [C.robe, C.robe2], { os: OS.torse, cotes: 9 });
  for (const s of [-1, 1]) f.chaine([[0.36, 0.02, 0.1 * s, 0.035], [0.42, 0.36, 0.13 * s, 0.035], [0.3, 0.7, 0.16 * s, 0.03]], C.or, { os: OS.torse, cotes: 4 });
  // Collerette : deux rangs de pages en éventail
  for (const [n, r, y, l, h] of [[15, 0.2, 0.74, 0.62, -0.08], [12, 0.16, 0.8, 0.44, 0.09]]) for (let i = 0; i < n; i++) {
    const a = (i + 0.5) / n * TOUR, c = Math.cos(a), s = Math.sin(a), w = 0.15, y1 = y + h + (i % 2) * 0.05, P = (d, v, yy) => [0.05 + c * d - s * v, yy, s * d + c * v];
    f.nappe([[P(r, -w * 0.5, y), P(r, w * 0.5, y)], [P(r + l, -w, y1), P(r + l, w, y1)]], i % 3 ? C.papier : C.papier2, { os: OS.torse }); f.nappe([[P(r, w * 0.5, y - 0.01), P(r, -w * 0.5, y - 0.01)], [P(r + l, w, y1 - 0.01), P(r + l, -w, y1 - 0.01)]], C.papier2, { os: OS.torse });
    for (let k = 1; k < 4; k++) { const d = r + l * (0.3 + k * 0.17); f.nappe([[P(d, -w * 0.6, y + (y1 - y) * (d - r) / l + 0.012), P(d, w * 0.6, y + (y1 - y) * (d - r) / l + 0.012)], [P(d + 0.03, -w * 0.6, y + (y1 - y) * (d + 0.03 - r) / l + 0.012), P(d + 0.03, w * 0.6, y + (y1 - y) * (d + 0.03 - r) / l + 0.012)]], C.trait, { os: OS.torse }); }
  }
  // Tête : masque de porcelaine fendu, œil unique (seconde matière), capuche et couronne de plumes
  f.boule([-0.06, 0.24, 0], 0.3, [0.95, 1.12, 0.95], C.robe2, { os: OS.tete }); f.boule([0.08, 0.22, 0], 0.255, [0.85, 1.2, 0.86], C.os, { os: OS.tete, detail: 2 }); f.tige([0.22, 0.05, 0], [0.24, -0.26, 0], 0.09, 0.02, C.os2, { os: OS.tete, cotes: 5 });
  f.tige([0.25, 0.28, 0.01], [0.33, 0.28, 0.01], 0.175, 0.165, C.or, { os: OS.tete, cotes: 10 }); f.boule([0.33, 0.28, 0.01], 0.135, [0.45, 1, 1], 0xffffff, { os: OS.tete, detail: 1, mat: 1 });
  f.chaine([[0.29, 0.4, 0.06, 0.012], [0.25, 0.48, 0.03, 0.012], [0.2, 0.52, 0.08, 0.008]], C.encre, { os: OS.tete, cotes: 3 }); f.geo(new T3.BoxGeometry(0.02, 0.02, 0.13), new T3.Matrix4().setPosition(0.285, 0.07, 0), C.encre, { os: OS.tete });
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, l = 1.05 - Math.abs(i - 3) * 0.1; plume(f, [-0.18, 0.34, Math.sin(a) * 0.16], [-0.42 - Math.cos(a) * l * 0.35, 0.36 + Math.cos(a) * l * 0.86, Math.sin(a) * l], 0.14, OS.tete, i % 2 ? [C.plume, C.plume2] : [C.plume3, C.plume]); }
  // Bras : manches larges, mains décharnées aux doigts noirs d'encre
  for (const [b, a, s] of [[OS.brasG, OS.avantG, -1], [OS.brasD, OS.avantD, 1]]) {
    f.boule([0, 0, 0], 0.17, [1, 1, 1], C.robe, { os: b }); f.chaine([[0, 0, 0, 0.14], [0, -0.3, 0, 0.15], [0, -0.6, 0, 0.13]], [C.robe, C.robe2], { os: b });
    f.chaine([[0, 0.02, 0, 0.13], [-0.04, -0.3, 0, 0.2], [-0.09, -0.5, 0, 0.27]], [C.robe2, C.robe], { os: a, cotes: 7 }); f.tige([-0.09, -0.49, 0], [-0.1, -0.53, 0], 0.285, 0.28, C.or, { os: a, cotes: 7 });
    f.tige([-0.03, -0.42, 0], [0, -0.7, 0], 0.06, 0.05, C.peau, { os: a, cotes: 5 }); f.boule([0, -0.74, 0], 0.085, [0.8, 1, 1], C.peau, { os: a, detail: 0 });
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.05; f.chaine([[0.01, -0.78, z, 0.026], [0.05, -0.9, z * 1.5, 0.022], [0.1, -1.0, z * 1.7, 0.006]], i % 2 ? C.doigt : C.peau, { os: a, cotes: 4 }); }
    f.chaine([[0.03, -0.72, -0.07 * s, 0.026], [0.1, -0.8, -0.09 * s, 0.018], [0.14, -0.86, -0.05 * s, 0.006]], C.doigt, { os: a, cotes: 4 });
  }
  // Grande plume, tenue comme une lame dans la main droite : bec d'or vers l'avant
  plume(f, [0.62, -0.84, 0], [-1.25, -0.6, 0.02], 0.27, OS.avantD, [C.plume3, C.plume, 0xb8a0e0]); f.tige([0.6, -0.84, 0], [0.84, -0.87, 0], 0.035, 0.004, C.or, { os: OS.avantD, cotes: 5 });
  return f.finir(true);
}
// Livre ouvert à plat : chaque moitié pivote autour du dos (axe X)
function construireLivre() {
  const f = new Forme(graine(5252), 0.08), boite = (x, y, z, lx, ly, lz, t, o) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().setPosition(x, y, z), t, o);
  boite(0, -0.03, 0.34, 0.98, 0.06, 0.68, C.cuir); for (const x of [-0.42, 0.42]) boite(x, -0.03, 0.62, 0.16, 0.075, 0.16, C.or);
  const l = [0.01, 0.12, 0.28, 0.46, 0.6].map((z, i) => [z, 0.03 + 0.12 * Math.sin((i + 0.7) / 4.7 * Math.PI) ** 0.7]);
  f.nappe([0.44, -0.44].map(x => l.map(([z, y]) => [x, y, z])), C.papier); for (const x of [-0.44, 0.44]) f.nappe([l.map(([z, y]) => [x, y, z]), l.map(([z]) => [x, 0, z])], C.papier2);
  for (let i = 0; i < 7; i++) boite(-0.33 + i * 0.11, 0.155, 0.31, 0.03, 0.012, 0.4 - (i % 3) * 0.08, C.trait);
  return f.finir();
}

// Texture d'une page copiée : liseré clair (teinté de la couleur du joueur) et écriture
let texPage = null;
function texturePage() {
  if (texPage) return texPage;
  const c = document.createElement('canvas'); c.width = 96; c.height = 128; const g = c.getContext('2d'), al = graine(77);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 96, 128); g.fillStyle = '#cfcfcf'; g.fillRect(9, 9, 78, 110); g.strokeStyle = '#2a2038'; g.lineWidth = 5; g.beginPath(); g.arc(48, 46, 21, 0, TOUR); g.stroke();
  g.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 2 / 5 * TOUR - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](48 + Math.cos(a) * 21, 46 + Math.sin(a) * 21); } g.stroke(); g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(18, 82 + i * 10); g.lineTo(al.entre(58, 78), 82 + i * 10); g.stroke(); }
  return (texPage = new T3.CanvasTexture(c));
}

// Tache d'ombre : pleine au centre, fondue au bord
let texOmbre = null;
function textureOmbre() {
  if (texOmbre) return texOmbre;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  d.addColorStop(0, 'rgba(255,255,255,0.92)'); d.addColorStop(0.7, 'rgba(255,255,255,0.85)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  return (texOmbre = new T3.CanvasTexture(c));
}

const REPOS = { haut: 0.55, penche: 0.12, roule: 0, tete: 0, brasG: 0.95, ecartG: 0.35, coudeG: 0.9, brasD: 0.45, ecartD: 0.45, coudeD: 0.7, livreH: 1.55, livreX: 1.0, livreI: 0.55, ouvre: 1, taille: 1, large: 1 };
const POSES = {
  entree: { haut: 0.9, brasG: 1.9, ecartG: 0.9, brasD: 1.9, ecartD: 0.9, coudeG: 0.3, coudeD: 0.3, tete: 0.2, livreH: 2.3 },
  incante: { haut: 0.8, penche: 0.05, brasG: 1.7, ecartG: 0.5, coudeG: 0.6, brasD: 2.5, ecartD: 0.5, coudeD: 0.3, livreH: 1.95, livreI: 0.85, tete: 0.1 },
  salve: { penche: 0.3, brasD: 1.55, ecartD: 0.1, coudeD: 0.05, livreH: 1.5 },
  vise: { penche: 0.0, brasD: 2.0, ecartD: 0.75, coudeD: 1.3 },
  biffe: { penche: 0.25, brasD: 2.2, ecartD: 0.9, coudeD: 0.2, haut: 0.9 },
  chut: { penche: 0.28, brasG: 1.15, ecartG: -0.1, coudeG: 2.05, brasD: 0.2, ecartD: 0.7, coudeD: 0.3, livreX: 0.75, livreH: 0.9, tete: -0.1 },      // un doigt sur la bouche du masque
  lecture: { penche: 0.42, brasG: 1.6, ecartG: 0.15, coudeG: 0.1, brasD: 0.9, ecartD: 0.5, coudeD: 1.2, tete: 0.15, livreH: 1.7, livreI: 0.3 },
  tourne: { haut: 0.45, penche: 0, brasG: 1.55, ecartG: 1.35, coudeG: 0.1, brasD: 1.55, ecartD: 1.35, coudeD: 0.05, livreH: 2.9, livreX: 0, livreI: 0 },
  charge: { haut: 0.35, penche: 0.85, brasG: -0.6, ecartG: 0.4, coudeG: 0.2, brasD: 1.2, ecartD: 0.05, coudeD: 0.1, tete: 0.5, livreX: 0.1, livreH: 2.3 },
  rec: { haut: 0.38, penche: 0.32, brasG: 0.5, coudeG: 0.6, brasD: 0.2, coudeD: 0.4, livreH: 1.05, livreI: 0.35, tete: -0.15 },
  rate: { haut: 0.25, penche: 0.5, brasG: 0.3, ecartG: 0.5, coudeG: 0.3, brasD: 0.2, ecartD: 0.5, coudeD: 0.3, livreH: 0.7, livreI: 0.2, ouvre: 0.45, tete: -0.45 },
  repli: { haut: 0.6, penche: 0, brasG: 1.2, ecartG: -0.3, coudeG: 1.9, brasD: 1.2, ecartD: -0.3, coudeD: 1.9, livreX: 0.3, livreH: 1.4, ouvre: 0.1, taille: 0.06, large: 0.5 },
  retour: { haut: 0.7, brasG: 1.4, ecartG: 0.9, coudeG: 0.3, brasD: 1.4, ecartD: 0.9, coudeD: 0.3 },
  range: { haut: 1.1, penche: -0.12, brasG: 2.4, ecartG: 0.7, coudeG: 0.3, brasD: 2.4, ecartD: 0.7, coudeD: 0.3, tete: 0.3, livreH: 2.6, livreX: 0.6 },
  dechire: { haut: 1.2, penche: -0.15, brasG: 2.0, ecartG: 1.15, coudeG: 0.35, brasD: 2.0, ecartD: 1.15, coudeD: 0.35, tete: 0.35, livreH: 3.1, livreX: 0.7, livreI: 0.9 },
  epuise: { haut: 0.02, penche: 0.85, brasG: 0.1, ecartG: 0.3, coudeG: 0.25, brasD: 0.1, ecartD: 0.3, coudeD: 0.25, livreH: 0.2, livreX: 1.35, livreI: 0, ouvre: 0.3, tete: -0.6, taille: 0.88, large: 1.06 },      // à genoux dans sa robe, le livre tombé devant lui
  mort: { haut: -0.2, penche: 1.0, brasG: 0.3, ecartG: 0.9, coudeG: 0.1, brasD: 0.3, ecartD: 0.9, coudeD: 0.1, tete: -0.6, livreH: 0.1, livreX: 1.4, livreI: 0, taille: 0.3, large: 1.25 },
};
Object.assign(POSES, { sonne: POSES.rate, cri: POSES.range, entre: POSES.incante });
const DEUX = { livreH: 0.035, haut: 0.02 };      // tremblement quand il est sans défense
const PAGES = 8, FIL_LIT = couleur(0xa050ff), FIL_VOL = couleur(0xff2848);

/** illusion : son double de papier et d'encre, en tout point pareil à lui, mais sans ombre */
export function creerArchiviste(illusion = false) {
  geometrie = geometrie || construire(); geoLivre = geoLivre || construireLivre();
  const gp = new T3.Group(), corps = new T3.Group(); gp.add(corps); corps.scale.setScalar(1.42);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0, skinning: true, side: T3.DoubleSide }); peau.color.setScalar(1.6);
  const oeil = new T3.MeshBasicMaterial({ color: 0xa468ff, skinning: true, toneMapped: false });
  const os = Array.from({ length: 8 }, () => new T3.Bone()), o = Object.fromEntries(Object.entries(OS).map(([k, i]) => [k, os[i]]));
  o.robe.add(o.torse, o.bas); o.torse.add(o.tete, o.brasG, o.brasD); o.brasG.add(o.avantG); o.brasD.add(o.avantD);
  o.torse.position.set(0, 1.02, 0); o.tete.position.set(0.1, 0.84, 0); for (const [s, b, a] of [[-1, o.brasG, o.avantG], [1, o.brasD, o.avantD]]) { b.position.set(0.02, 0.62, 0.42 * s); a.position.set(0, -0.58, 0); }
  const m = new T3.SkinnedMesh(geometrie, [peau, oeil]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.robe);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);
  // Livre qui flotte devant lui
  const livreM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, side: T3.DoubleSide, emissive: 0x000000 }); livreM.color.setScalar(1.4);
  const livre = new T3.Group(), moities = [1, -1].map(s => { const q = new T3.Mesh(geoLivre, livreM); q.castShadow = true; q.scale.z = s; livre.add(q); return q; }); corps.add(livre);
  // Pages copiées, en orbite
  const orbite = new T3.Group(); gp.add(orbite); const pageG = new T3.PlaneGeometry(0.62, 0.84);
  const pages = Array.from({ length: PAGES }, () => { const q = new T3.Mesh(pageG, new T3.MeshBasicMaterial({ map: texturePage(), side: T3.DoubleSide, transparent: true, toneMapped: false })); q.visible = false; q.frustumCulled = false; q.userData = { a: 0, e: 0, cle: '' }; orbite.add(q); return q; });
  // Bouclier copié
  const bulle = new T3.Mesh(new T3.IcosahedronGeometry(1, 2), new T3.MeshBasicMaterial({ color: couleur(0xc890ff), transparent: true, opacity: 0.2, blending: T3.AdditiveBlending, depthWrite: false, fog: false })); bulle.visible = false; gp.add(bulle);
  // Fil d'encre de la lecture : cœur noir et halo violet, posés le long d'une corde qui ondule
  const FIL = 34, filG = new T3.IcosahedronGeometry(1, 0), fil = [new T3.MeshBasicMaterial({ color: 0x120820 }), new T3.MeshBasicMaterial({ color: couleur(0xa050ff), transparent: true, opacity: 0.55, blending: T3.AdditiveBlending, depthWrite: false, fog: false })].map(mt => { const q = new T3.InstancedMesh(filG, mt, FIL); q.frustumCulled = false; q.visible = false; return q; });

  // Son ombre, bien nette au sol : c'est à elle qu'on le reconnaît parmi ses illusions
  const ombre = new T3.Mesh(new T3.CircleGeometry(2.5, 40), new T3.MeshBasicMaterial({ map: textureOmbre(), transparent: true, depthWrite: false, color: 0x000000 })); ombre.rotation.x = -Math.PI / 2; ombre.position.y = 0.035; ombre.renderOrder = 1; gp.add(ombre);

  const P = { ...REPOS }, violet = new T3.Color(0xa468ff), rouge = new T3.Color(0xff3058), M4 = new T3.Matrix4(), blanc = new T3.Color(0xffffff);
  let t = Math.random() * 10, toupie = 0, px = null, pz = 0, vx = 0, vz = 0, choc = 0;
  /**
   * @param b boss envoyé par le serveur ; av : avancement de l'état (0 → 1) ; teinte(id) : couleur d'un joueur
   * @param cible { x, z } du joueur qu'il lit, ou null
   */
  function maj(dt, b, x, z, av, furie, teinte, cible) {
    t += dt;
    const mort = b.d > 0, st = mort ? 'mort' : b.st, pose = POSES[st] || {}, k = 1 - Math.exp(-dt * (st === 'repli' || st === 'retour' || st === 'salve' ? 13 : mort ? 3 : 8));
    for (const c in REPOS) P[c] += ((pose[c] ?? REPOS[c]) - P[c]) * k;
    if (px !== null && dt > 0) { const e = Math.min(1, dt * 6); vx += (Math.max(-9, Math.min(9, (x - px) / dt)) - vx) * e; vz += (Math.max(-9, Math.min(9, (z - pz) / dt)) - vz) * e; } px = x; pz = z;
    const c = Math.cos(b.f), s = Math.sin(b.f), avance = vx * c + vz * s, cote = -vx * s + vz * c, faible = st === 'rate' || st === 'sonne' || st === 'epuise';
    toupie = st === 'tourne' ? toupie + dt * 17 : 0; choc = Math.max(0, choc - dt * 5);
    gp.position.set(x, 0, z); corps.rotation.set(0, -b.f + toupie, 0);
    corps.position.y = Math.max(0, P.haut + (mort ? 0 : Math.sin(t * 1.9) * 0.1)) + 0.75 * P.taille; corps.scale.set(1.42 * P.large, 1.42 * P.taille, 1.42 * P.large);
    o.robe.rotation.set(-cote * 0.035 + (faible ? Math.sin(t * 6) * 0.1 : 0), 0, -P.penche * 0.55 - avance * 0.03);
    o.bas.rotation.set(cote * 0.07 + Math.sin(t * 2.3) * 0.05, 0, P.penche * 0.3 + avance * 0.07 + Math.sin(t * 1.7) * 0.04);
    o.torse.rotation.set(0, Math.sin(t * 1.1) * 0.05, -P.penche * 0.6 + Math.sin(t * 1.9 + 0.6) * 0.03 + choc * 0.15); o.tete.rotation.set(Math.sin(t * 0.9) * 0.08 + (faible ? Math.sin(t * 6 + 1) * 0.25 : 0), 0, P.penche * 0.7 + P.tete + 0.28);      // la face relevée : on la voit d'en haut
    const ecrit = st === 'incante' || st === 'biffe' ? Math.sin(t * 13) * 0.22 : 0, geste = st === 'biffe' ? Math.sin(av * Math.PI * 3) * 0.7 : 0;
    o.brasG.rotation.set(P.ecartG, 0, P.brasG + Math.sin(t * 1.6) * 0.06); o.avantG.rotation.set(0, 0, P.coudeG + Math.sin(t * 2.1) * 0.05);
    o.brasD.rotation.set(-P.ecartD + geste, 0, P.brasD + Math.sin(t * 1.6 + 1) * 0.06 + ecrit * 0.5 - choc * 0.6); o.avantD.rotation.set(ecrit, 0, P.coudeD + ecrit);
    const lueur = st === 'incante' || st === 'dechire' || st === 'lecture' || st === 'entree' || st === 'cri';
    oeil.color.copy(violet).lerp(rouge, furie).multiplyScalar(mort ? 0.08 : lueur ? 1.3 + 0.4 * Math.sin(t * 20) : 0.95 + 0.1 * Math.sin(t * 3));
    // Livre : il s'élève quand il incante, retombe à demi fermé quand on l'a surpris
    const tr = faible ? Math.sin(t * 40) * DEUX.livreH : 0; livre.position.set(P.livreX, P.livreH + Math.sin(t * 2.4) * 0.05 + tr, st === 'chut' ? 0.3 : 0); livre.rotation.set(0, Math.sin(t * 1.3) * 0.08, P.livreI * 0.8); livre.scale.setScalar(0.92);
    const aile = (1 - P.ouvre) * 1.45 + 0.1; moities[0].rotation.x = -aile; moities[1].rotation.x = aile;
    // Pages en orbite : celle dont il se sert vient se dresser au-dessus de son livre
    const li = b.li || []; pages.forEach((q, i) => {
      const e = li[i], u = q.userData; if (!e || mort) { q.visible = false; u.cle = ''; return; }
      const cle = e.join(), n = li.length, actif = b.so === e[0], cache = st === 'repli' || st === 'absent';
      if (u.cle !== cle) { if (!q.visible) u.e = 0; u.cle = cle; }
      u.e += ((cache ? 0 : 1) - u.e) * Math.min(1, dt * 8); u.k = (u.k || 0) + ((actif ? 1 : 0) - (u.k || 0)) * Math.min(1, dt * 10);
      const a = t * (0.7 + furie * 0.7) + i / n * TOUR, r = 2.05, y = 1.75 + Math.sin(t * 1.5 + i * 2) * 0.25, ax = 0, az = -1.5;      // au-dessus de sa tête, sans le cacher
      q.visible = u.e > 0.03; q.position.set(Math.cos(a) * r * (1 - u.k) + ax * u.k, y * (1 - u.k) + 4.7 * u.k, Math.sin(a) * r * (1 - u.k) + az * u.k); q.scale.setScalar(u.e * (1 + u.k * 0.75));
      q.rotation.set(-0.85, 0, Math.sin(t * 2 + i) * 0.16 * (1 - u.k)); q.material.color.setHex(teinte(e[1])).lerp(blanc, 0.18).multiplyScalar(0.72 + u.k * (0.5 + 0.2 * Math.sin(t * 18)));      // face à la caméra
    });
    livreM.emissive.setHex(0x5a2aa0).multiplyScalar(mort ? 0 : lueur ? 0.9 + 0.3 * Math.sin(t * 16) : 0.22);
    ombre.scale.setScalar(Math.max(0.01, Math.min(1, P.taille * P.large))); ombre.material.opacity = mort ? 0.4 : 1;
    bulle.visible = !!b.bo && !mort; if (bulle.visible) { bulle.position.y = 2.6; bulle.scale.set(2.35, 3.0, 2.35).multiplyScalar(1 + Math.sin(t * 5) * 0.015 + choc * 0.05); bulle.rotation.y = t * 0.6; bulle.material.opacity = 0.09 + 0.2 * b.bo + choc * 0.25; }
    // Fil d'encre : il s'épaissit à mesure que la lecture avance
    for (const q of fil) q.visible = !!cible && !mort;
    fil[1].material.color.copy(furie > 0.5 ? FIL_VOL : FIL_LIT);      // rouge quand il va voler ce qu'il lit
    if (cible && !mort) { const dx = cible.x - x, dz = cible.z - z, l = Math.hypot(dx, dz) || 1; for (let i = 0; i < FIL; i++) { const u = (i + 0.5 + (t * 3) % 1) / FIL, e = Math.sin(u * Math.PI), w = Math.sin(u * 9 - t * 9) * 0.28 * e, h = 3.1 + (1.35 - 3.1) * u + Math.sin(u * 7 + t * 6) * 0.2 * e, r = 0.055 + 0.075 * av + 0.03 * Math.sin(u * 30 - t * 24); fil.forEach((q, n) => { const g = r * (n ? 2.3 : 1); q.setMatrixAt(i, M4.makeScale(g, g, g).setPosition(x + dx * u - dz / l * w, h, z + dz * u + dx / l * w)); }); } for (const q of fil) q.instanceMatrix.needsUpdate = true; }
  }
  if (illusion) { ombre.visible = false; gp.traverse(q => { q.castShadow = false; }); }
  return { gp, fil, peau, maj, frapper() { choc = 1; } };
}
