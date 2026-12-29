// Grimoires volants du niveau 5 : des livres ouverts qui battent des couvertures comme des ailes, une paire d'yeux d'encre sur leurs
// pages. Le grimoire scellé est plus gros, bardé de chaînes. Construits et animés en code : os rigides, posture calculée à chaque image.
// Repère du modèle : pages tournées vers +X, dos du livre sur l'axe Y, une couverture de chaque côté (±Z).

import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const OS = { dos: 0, gauche: 1, droite: 2, ruban: 3, ruban2: 4 };
const TEINTES = {
  grimoire: { cuir: 0x7a3226, cuir2: 0x5c2018, page: 0xe6dcc0, page2: 0xcfc2a0, encre: 0x2a1a3a, coin: 0xc89a48, ruban: 0xb02a3a, lueur: 0xa468ff },
  scelle: { cuir: 0x3c2458, cuir2: 0x291640, page: 0xcabfe0, page2: 0xaa9cc8, encre: 0x1a0a2a, coin: 0x9a9aac, ruban: 0x6a3aa0, lueur: 0xff4cc0 },
};
export const GRIMOIRES = Object.keys(TEINTES);
const geometries = {};

function construire(k) {
  const C = TEINTES[k], f = new Forme(graine(k === 'scelle' ? 72 : 71), 0.1), HAUT = 0.62, LARGE = 0.82;
  const boite = (x, y, z, lx, ly, lz, teinte, o) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().setPosition(x, y, z), teinte, o);
  f.chaine([[-0.1, -HAUT, 0, 0.12], [-0.13, 0, 0, 0.13], [-0.1, HAUT, 0, 0.12]], C.cuir2, { os: OS.dos, cotes: 6 }); for (const y of [-0.38, 0, 0.38]) boite(-0.13, y, 0, 0.24, 0.07, 0.27, C.coin, { os: OS.dos });
  for (const [os, s] of [[OS.gauche, -1], [OS.droite, 1]]) {
    boite(-0.06, 0, s * LARGE / 2, 0.07, HAUT * 2 + 0.08, LARGE, C.cuir, { os });
    for (const y of [-1, 1]) boite(-0.07, y * (HAUT - 0.05), s * (LARGE - 0.09), 0.1, 0.2, 0.2, C.coin, { os });
    // Pages : une liasse bombée, qui s'amincit vers le bord
    const l = [0.02, 0.16, 0.34, 0.52, 0.7, 0.78].map((z, i) => [0.05 + 0.13 * Math.sin((i + 0.6) / 5.6 * Math.PI) ** 0.8, z]);
    const nappe = [-1, 1].map(y => l.map(([x, z]) => [x, y * (HAUT - 0.05), s * z])); f.nappe(s > 0 ? nappe : nappe.reverse(), C.page, { os });
    for (const y of [-1, 1]) f.nappe([l.map(([x, z]) => [x, y * (HAUT - 0.05), s * z]), l.map(([, z]) => [-0.03, y * (HAUT - 0.05), s * z])].slice()[y * s > 0 ? 'reverse' : 'slice'](), C.page2, { os });
    // Lignes d'écriture, puis un œil au milieu de la page
    for (let i = 0; i < 6; i++) if (i !== 3 && i !== 2) boite(0.185, 0.44 - i * 0.18, s * 0.4, 0.012, 0.045, 0.42 - (i % 3) * 0.09, C.encre, { os });
    f.boule([0.17, 0.02, s * 0.38], 0.17, [0.3, 0.75, 1.15], C.encre, { os, detail: 1 }); f.boule([0.215, 0.02, s * 0.36], 0.095, [0.4, 1, 0.8], 0xffffff, { os, detail: 0, mat: 1 });
    // Crocs le long du bord
    for (let i = 0; i < 5; i++) f.tige([0.05, -0.44 + i * 0.22, s * (LARGE - 0.03)], [0.26, -0.44 + i * 0.22, s * (LARGE - 0.07)], 0.05, 0.004, C.page, { os, cotes: 4 });
    if (k === 'scelle') for (const y of [-0.3, 0.32]) for (let i = 0; i < 6; i++) boite(-0.12, y + (i % 2) * 0.03, s * (0.08 + i * 0.14), 0.07, i % 2 ? 0.06 : 0.12, 0.12, C.coin, { os });
  }
  if (k === 'scelle') { boite(-0.24, 0, 0, 0.14, 0.32, 0.3, C.coin, { os: OS.dos }); boite(-0.32, -0.02, 0, 0.04, 0.12, 0.07, 0xffffff, { os: OS.dos, mat: 1 }); }
  // Marque-page qui traîne derrière lui
  f.nappe([[[0, 0, -0.05], [0, 0, 0.05]], [[0, -0.42, -0.05], [0, -0.42, 0.05]]], C.ruban, { os: OS.ruban }); f.nappe([[[0, 0, 0.05], [0, 0, -0.05]], [[0, -0.42, 0.05], [0, -0.42, -0.05]]], C.ruban, { os: OS.ruban });
  f.nappe([[[0, 0, -0.05], [0, 0, 0.05]], [[0, -0.4, -0.09], [0, -0.4, 0.09]]], C.ruban, { os: OS.ruban2 }); f.nappe([[[0, 0, 0.05], [0, 0, -0.05]], [[0, -0.4, 0.09], [0, -0.4, -0.09]]], C.ruban, { os: OS.ruban2 });
  return f.finir(true);
}

export function creerGrimoire(k) {
  geometries[k] = geometries[k] || construire(k);
  const gp = new T3.Group(), corps = new T3.Group(); gp.add(corps); corps.scale.setScalar(k === 'scelle' ? 1.3 : 1.02);
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0, skinning: true, side: T3.DoubleSide }); peau.color.setScalar(1.35);
  const yeux = new T3.MeshBasicMaterial({ color: TEINTES[k].lueur, skinning: true, toneMapped: false });
  const os = Array.from({ length: 5 }, () => new T3.Bone()), [dos, gauche, droite, ruban, ruban2] = os;
  dos.add(gauche, droite, ruban); ruban.add(ruban2); ruban.position.set(-0.12, -0.6, 0); ruban2.position.set(0, -0.42, 0);
  const m = new T3.SkinnedMesh(geometries[k], [peau, yeux]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(dos);
  m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);
  return { gp, corps, dos, gauche, droite, ruban, ruban2, peau, yeux, teinte: new T3.Color(TEINTES[k].lueur), t: Math.random() * 10, w: 0, incline: 1, ferme: 0.4, y: 0.4, liberer() { peau.dispose(); yeux.dispose(); m.skeleton.dispose(); } };
}

/** m : grimoire envoyé par le serveur ; m.ge : il va tirer (0 → 1) */
export function majGrimoire(G, dt, m, x, z) {
  const vise = m.ge > 0, k = Math.min(1, dt * (vise ? 12 : 7));
  G.t += dt; G.w += dt * (vise ? 30 : 9.5);
  G.incline += ((vise ? 0.22 : 0.85) - G.incline) * k;      // penché vers le ciel quand il vole, face à sa cible quand il va tirer
  G.y += ((vise ? 1.85 : 2.0) - G.y) * Math.min(1, dt * 4);
  G.gp.position.set(x, G.y + Math.sin(G.t * 2.6) * 0.14, z); G.gp.rotation.y = -m.f;
  const recul = m.at > 0 ? m.at : 0;
  G.corps.position.x = -recul * 1.1; G.dos.rotation.set(Math.sin(G.t * 1.9) * 0.1, 0, G.incline + recul * 0.8);
  const aile = vise ? 0.12 + Math.sin(G.w) * 0.05 : 0.28 + Math.sin(G.w) * 0.52;
  G.gauche.rotation.y = -aile; G.droite.rotation.y = aile;
  G.ruban.rotation.set(Math.sin(G.t * 3) * 0.25, 0, -0.6 + Math.sin(G.t * 4.1) * 0.2); G.ruban2.rotation.set(Math.sin(G.t * 3 - 0.8) * 0.35, 0, -0.3 + Math.sin(G.t * 4.1 - 0.9) * 0.3);
  G.yeux.color.copy(G.teinte).multiplyScalar(vise ? 1.25 + 0.5 * Math.sin(G.t * 34) : 0.9);
}

/** Mort : il claque et tombe à plat */
export function majGrimoireMort(G, dt, x, z, f, age) {
  const k = Math.min(1, age / 0.5);
  G.y = Math.max(0.16, 2 - 1.9 * k * k); G.gp.position.set(x, G.y, z); G.gp.rotation.y = -f + k * 2.2;
  G.corps.position.x = 0; G.dos.rotation.set(k * 1.4, 0, 0.85 - k * 0.85);
  const a = 0.3 + Math.min(1, age / 0.16) * 1.2; G.gauche.rotation.y = -a; G.droite.rotation.y = a;
  G.yeux.color.setHex(0x140a1c);
}
