// Arène du niveau 8 : l'observatoire englouti. Une plateforme ronde de pierre bleue, arrachée à sa tour, qui flotte dans le vide étoilé. Construite en code
// (même rayon et mêmes rails que shared/arene.js). Le sol reste sombre et uni : les tirs doivent s'y lire d'un coup d'œil.
// Ce qui dépasse (côtes de la coupole brisée, grande lunette) est au nord, derrière la salle : rien ne cache le combat.

import { W, H, ARENES } from '/shared/arene.js';
import { T3, Corps, graine, halo, RIEN, TOUR } from './astral.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const AR = ARENES.observatoire, OX = tx(AR.ovale.x), OZ = tz(AR.ovale.y), R = AR.ovale.a / U;
const C = { dalle: 0x1c2240, dalle2: 0x202748, dalle3: 0x181d38, joint: 0x0b0d1c, bord: 0x2c3458, roc: 0x23263c, roc2: 0x1a1c30, laiton: 0xa8793a, laiton2: 0xd0a050, cuivre: 0x7a4a2c, verre: 0x7ab0ff };
const au = (a, r, y) => [OX + Math.cos(a) * r, y, OZ + Math.sin(a) * r];

// [x, z, hauteur, couleur, intensité] : lumières partagées avec les autres arènes (voir nid.js)
const BLEU = 0x6a8cff, VIOLET = 0xa060ff, OR = 0xffc070;
export const LUEURS_OBSERVATOIRE = [[OX - 12, OZ - 9, 5, BLEU, 1.1], [OX + 12, OZ - 9, 5, BLEU, 1.1], [OX - 13, OZ + 8, 5, VIOLET, 0.9], [OX + 13, OZ + 8, 5, VIOLET, 0.9], [OX, OZ - 14, 5, OR, 1], [OX, OZ + 13, 5, OR, 0.7], [OX - 6, OZ, 7, BLEU, 0.5], [OX + 6, OZ, 7, VIOLET, 0.5]];

export function creerObservatoire() {
  const gp = new T3.Group(), al = graine(8080);
  const pierre = new Corps(81, 0.06), laiton = new Corps(82, 0.08), roc = new Corps(83, 0.12);

  // ---------- la plateforme ----------
  const anneaux = [0.0001, 1.6, 3.6, 5.9, 7.5, 9.2, 10.9, 12.5, 14.2, 16, 17.6, R - 0.5, R + 0.35], parts = [8, 16, 24, 32, 32, 48, 48, 64, 64, 72, 72, 72];
  for (let i = 0; i < anneaux.length - 1; i++) for (let k = 0; k < parts[i]; k++) {
    const a0 = (k + (i % 2) * 0.5) / parts[i] * TOUR, a1 = a0 + TOUR / parts[i], j = i ? 0.035 / anneaux[i + 1] * 1.4 : 0, r0 = anneaux[i] + (i ? 0.03 : 0), r1 = anneaux[i + 1] - 0.03, y = -0.02 - al() * 0.025, v = al();
    pierre.nappe([[au(a0 + j, r0, y), au((a0 + a1) / 2, r0, y), au(a1 - j, r0, y)], [au(a0 + j, r1, y), au((a0 + a1) / 2, r1, y), au(a1 - j, r1, y)]], i === anneaux.length - 2 ? C.bord : v < 0.3 ? C.dalle2 : v < 0.55 ? C.dalle3 : C.dalle);
  }
  const fond = new T3.Mesh(new T3.CircleGeometry(R + 0.35, 72), new T3.MeshBasicMaterial({ color: C.joint })); fond.rotation.x = -Math.PI / 2; fond.position.set(OX, -0.07, OZ); gp.add(fond);
  // La tranche, puis le rocher arraché qui pend dessous
  pierre.nappe([0, -0.5, -1.3].map((y, i) => Array.from({ length: 73 }, (_, k) => au(k / 72 * TOUR, R + [0.35, 0.3, -0.3][i], y))), C.bord);
  roc.nappe([-1.3, -3, -6, -10, -14].map((y, i) => Array.from({ length: 41 }, (_, k) => { const a = (k % 40) / 40 * TOUR, b = 1 + 0.12 * Math.sin(k * 2.7 + i * 1.9) + 0.08 * Math.sin(k * 5.1); return au(a, (R - 0.3) * [1, 0.86, 0.6, 0.32, 0.04][i] * (i ? b : 1), y); })), (x, y) => (y < -6 ? C.roc2 : C.roc));
  // Constellations gravées, à peine visibles
  const traits = new Corps(84, 0);
  for (const [a, r, n] of [[0.5, 7.5, 5], [2.2, 10.8, 6], [3.6, 7.4, 5], [5.1, 11, 6], [1.3, 13.6, 4], [4.3, 14, 4], [0.2, 16.6, 5], [2.75, 16.4, 4], [5.5, 16.8, 5]]) {
    const p = Array.from({ length: n }, (_, i) => au(a + (i - n / 2) * 0.16 + al.entre(-0.03, 0.03), r + al.entre(-1, 1), 0.005));
    p.forEach((q, i) => { traits.boule(q, i % 3 ? 0.09 : 0.14, [1, 0.1, 1], 0x6a7ac0, { detail: 1 }); if (i) traits.tige(p[i - 1], q, 0.018, 0.018, 0x3c4a86, { cotes: 3 }); });
  }

  // ---------- rails de laiton, et cercle gradué du bord ----------
  for (const r of AR.rails) for (const e of [-0.16, 0.16]) laiton.nappe([-0.05, 0.05].map(k => Array.from({ length: 97 }, (_, i) => au(i / 96 * TOUR, r / U + e + k, 0.03))), C.laiton);
  for (const r of AR.rails) for (let i = 0, n = Math.round(r / 5); i < n; i++) { const a = i / n * TOUR, c = Math.cos(a), s = Math.sin(a); laiton.geo(new T3.BoxGeometry(0.5, 0.03, 0.1), new T3.Matrix4().makeRotationY(-a).setPosition(OX + c * r / U, 0.005, OZ + s * r / U), C.cuivre); }
  const cercle = new Corps(85, 0.08); cercle.armille([0, 0, 0], R + 0.5, 0.16, 0.14, [0, 0, 0], C.laiton, { n: 96, crans: 72, cranT: C.laiton2 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TOUR; cercle.boule([Math.cos(a) * (R + 0.5), 0.2, Math.sin(a) * (R + 0.5)], 0.26, [1, 1, 1], i % 3 ? C.laiton2 : C.verre, { mat: i % 3 ? 2 : 1, detail: 1 }); }

  // ---------- au nord : côtes de la coupole brisée, et la grande lunette ----------
  for (const [a, h, n] of [[-2.75, 5.5, 6], [-2.4, 9, 9], [-2.02, 6.2, 7], [-1.12, 7.4, 8], [-0.74, 9.4, 9], [-0.4, 4.6, 5]]) {
    const pts = Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return [...au(a + k * k * 0.05, R + 1.1 - 2.6 * k * k, h * k), 0.34 - 0.12 * k]; });
    laiton.chaine(pts, C.cuivre, { mat: 2, cotes: 5 });
    for (let i = 1; i < n - 1; i += 2) { const q = pts[i], b = au(a + 0.14 + al() * 0.1, R + 1 - 2.6 * (i / n) ** 2, q[1] + al.entre(-0.3, 0.3)); laiton.tige(q.slice(0, 3), b, 0.1, 0.05, C.laiton, { mat: 2, cotes: 4 }); }
  }
  const lunette = new Corps(86, 0.08);      // elle flotte derrière la salle, l'œil crevé
  lunette.tige([-4.5, 0, 0], [0, 0, 0], 0.8, 1.05, C.laiton, { mat: 2, cotes: 12, ouvert: true }); lunette.tige([0, 0, 0], [5, 0, 0], 1.15, 1.6, C.cuivre, { mat: 2, cotes: 12, ouvert: true });
  for (const [x, r] of [[-4.5, 0.95], [0, 1.25], [2.6, 1.5], [5, 1.8]]) lunette.tore([x, 0, 0], [1, 0, 0], r, 0.14, C.laiton2, { mat: 2, n: 16 });
  lunette.boule([4.7, 0, 0], 1.45, [0.12, 1, 1], 0x28406a, { mat: 5, detail: 2 }); for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.3; lunette.tige([4.92, 0, 0], [4.92, Math.cos(a) * 1.35, Math.sin(a) * 1.35], 0.04, 0.02, 0xbcd8ff, { mat: 1, cotes: 3 }); }

  const matieres = [new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: T3.DoubleSide }), new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T3.DoubleSide }),
    new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.4, side: T3.DoubleSide })]; matieres[2].color.setScalar(1.5);
  const verre = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.25, side: T3.DoubleSide }), toutes = [...matieres, RIEN, RIEN, verre];
  const poser = (f, ombre, m = toutes) => { const o = new T3.Mesh(f.finir(), m); o.receiveShadow = true; o.castShadow = ombre; gp.add(o); return o; };
  poser(pierre, false); poser(roc, false); poser(laiton, true, [matieres[2], matieres[1], matieres[2]]);
  const graves = poser(traits, false, new T3.MeshBasicMaterial({ vertexColors: true })); graves.receiveShadow = false;
  const tour = poser(cercle, false); tour.position.set(OX, 0.05, OZ);
  const scope = poser(lunette, false); scope.position.set(OX + 9.5, 3.4, OZ - R - 5.5); scope.rotation.set(0.2, 2.5, 0.35);

  // ---------- rochers à la dérive ----------
  const debris = [];
  for (let i = 0; i < 20; i++) {
    const f = new Corps(900 + i, 0.14), r = al.entre(0.5, 1.9); f.boule([0, 0, 0], r, [1.2, 0.8, 1], i % 3 ? C.roc : C.dalle2, { bosse: 0.3, detail: 1 }); if (i % 4 === 0) f.tige([-r, 0.2, 0], [r * 1.4, 0.5, 0.2], 0.1, 0.08, C.laiton, { mat: 2, cotes: 4 });
    const o = poser(f, false), a = al() * TOUR, d = al.entre(R + 4, R + 16); o.position.set(OX + Math.cos(a) * d * 1.25, al.entre(-9, -1.5), OZ + Math.sin(a) * d); debris.push({ o, y: o.position.y, v: al.entre(-0.3, 0.3), p: al() * 6 });
  }

  // ---------- le ciel, tout autour et dessous ----------
  const n = 1500, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), teintes = [0xffffff, 0xbcd0ff, 0xffe0b0, 0xd8b0ff].map(h => new T3.Color(h));
  for (let i = 0; i < n; i++) { const a = al() * TOUR, d = Math.sqrt(al()) * 75, t = teintes[Math.floor(al() * 4)], k = al.entre(0.25, 1); pos.set([OX + Math.cos(a) * d, al.entre(-48, -16), OZ - 8 + Math.sin(a) * d], i * 3); col.set([t.r * k, t.g * k, t.b * k], i * 3); }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('color', new T3.BufferAttribute(col, 3));
  const etoiles = new T3.Points(g, new T3.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, toneMapped: false, transparent: true, depthWrite: false })); etoiles.frustumCulled = false; gp.add(etoiles);
  const nues = [[-24, -30, -16, 30, 0x3a2a9a, 0.5], [22, -32, -20, 32, 0x6a2a8a, 0.42], [-30, -30, 14, 26, 0x1a4a9a, 0.4], [30, -28, 12, 26, 0x8a2a6a, 0.34], [0, -34, 24, 30, 0x2a3aa0, 0.34], [4, -36, -34, 34, 0x244a9a, 0.4]].map(([x, y, z, r, t, f]) => { const s = halo(r, t, f); s.renderOrder = -5; s.position.set(OX + x, y, OZ + z); gp.add(s); return { s, f, t: new T3.Color(t).convertSRGBToLinear() }; });
  const ROUGE = new T3.Color(0xa01830).convertSRGBToLinear();

  return {
    gp,
    maj(t, furie) {
      tour.rotation.y = t * 0.03; scope.position.y = 3.4 + Math.sin(t * 0.4) * 0.35; scope.rotation.x = 0.2 + Math.sin(t * 0.23) * 0.06;
      etoiles.material.opacity = 0.85 + 0.15 * Math.sin(t * 1.3);
      for (const q of debris) { q.o.position.y = q.y + Math.sin(t * 0.5 + q.p) * 0.4; q.o.rotation.y = t * q.v; q.o.rotation.x = t * q.v * 0.6; }
      nues.forEach((q, i) => { q.s.material.opacity = q.f * (0.85 + 0.15 * Math.sin(t * 0.35 + i * 1.7)); q.s.material.color.copy(q.t).lerp(ROUGE, furie * 0.6); });
    },
  };
}
