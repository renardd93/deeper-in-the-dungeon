// 3. Les Arrachés : deux frères siamois, cousus ensemble toute leur vie, que leur hache a séparés. Ils ont chacun leurs jambes et leur tête ; le flanc est une plaie béante.
// Le survivant recoud son frère contre lui avec des chaînes : une carcasse énorme à deux têtes, dont l'une pend, éteinte.
import { T3, Tranche, monter, N, cote } from './base.js';
const C = { peau: 0x8d9a86, peau2: 0x6f7d70, peau3: 0xa3ad95, sac: 0xb8986a, sac2: 0x957850, corde: 0xd8c494, fil: 0x1c1410, cuir: 0x503222, cuir2: 0x382218, toile: 0x5a3a34, toile2: 0x432a28, fer: 0x7c7f88, fer2: 0x5a5c66, tranchant: 0xdfe4ea, rouille: 0x8a4c2c, os: 0xece2c8, chair: 0x7a1c1c, chair2: 0x4c1014, bois: 0x5e3d22, noir: 0x080506 };
const PLAIE = [0x8c1408, 0xe04010, 0xff8a1c, 0xffd060], TOUR = Math.PI * 2;
/** Chaîne de maillons entre les points donnés */
function chaine(f, pts, r, o) {
  const c = new T3.CatmullRomCurve3(pts.map(p => new T3.Vector3(...p))), L = c.getLength(), n = Math.max(2, Math.round(L / (r * 1.5))), g = new T3.TorusGeometry(r, r * 0.3, 4, 7).scale(0.72, 1.12, 1), haut = new T3.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), q = new T3.Quaternion().setFromUnitVectors(haut, c.getTangentAt(i / n).normalize()).multiply(new T3.Quaternion().setFromAxisAngle(haut, i % 2 ? 1.57 : 0)); f.geo(g, new T3.Matrix4().compose(p, q, new T3.Vector3(1, 1, 1)), i % 3 ? C.fer : C.fer2, { mat: 2, ...o }); }
}
function tete(f, os, mort) {      // sac de toile noué par une corde, deux trous brûlants, bouche cousue
  const h = { os };
  f.boule([0.02, 0.3, 0], 0.4, [0.96, 1.12, 0.94], (x, y, z) => (Math.sin(y * 9 + z * 4) > 0.55 ? C.sac2 : C.sac), { ...h, detail: 2, bosse: 0.07 }); f.chaine([[-0.02, 0.62, 0, 0.27], [-0.1, 0.82, 0.03, 0.1], [-0.14, 0.92, 0.03, 0.15], [-0.22, 1.1, 0.05, 0.03]], [C.sac, C.sac2], { ...h, cotes: 7 }); f.tige([-0.09, 0.79, 0.02], [-0.11, 0.86, 0.02], 0.15, 0.15, C.corde, { ...h, cotes: 7 });
  f.nappe([[0.0, 0.33], [-0.14, 0.44], [-0.3, 0.56]].map(([y, r], k) => Array.from({ length: 13 }, (_, i) => { const a = -(i % 12) / 12 * TOUR; return [Math.cos(a) * r, y - (k === 2 ? (i % 2) * 0.12 : 0), Math.sin(a) * r]; })), C.sac2, h); f.chaine(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TOUR; return [Math.cos(a) * 0.37, -0.01, Math.sin(a) * 0.37, 0.055]; }), C.corde, { ...h, cotes: 4 });
  for (const c of [-1, 1]) { f.boule([0.355, 0.36, 0.155 * c], 0.115, [0.5, 1, 0.95], C.noir, { ...h, detail: 1 }); if (!mort) f.boule([0.4, 0.36, 0.155 * c], 0.06, [0.6, 1, 1], 0xffa030, { ...h, detail: 0, mat: 1 }); else for (const r of [-0.7, 0.7]) f.boite([0.42, 0.36, 0.155 * c], [0.02, 0.035, 0.2], C.corde, { ...h, rx: r }); }
  f.boite([0.39, 0.12, 0], [0.05, 0.03, 0.34], C.fil, h); for (let i = 0; i < 5; i++) f.boite([0.4, 0.12, (i - 2) * 0.075], [0.05, 0.12, 0.022], C.fil, h);
}
export function siamois(s, pose) {
  const f = new Tranche(633, 0.09, 0), b = { os: N.bassin }, t = { os: N.torse }, S = s || 1, L = s ? 1 : 1.32, armes = s ? [s] : [-1, 1];
  for (const c of [-1, 1]) {
    const q = { os: cote('cuisse', c) }, i = { os: cote('tibia', c) };
    f.chaine([[0, 0.1, 0, 0.31 * (s ? 1 : 1.2)], [0, -0.24, 0, 0.29], [0, -0.52, 0, 0.23]], [C.toile, C.toile2], { ...q, cotes: 8 }); for (let k = 0; k < 6; k++) { const a = k / 6 * TOUR; f.tige([Math.cos(a) * 0.17, -0.48, Math.sin(a) * 0.17], [Math.cos(a) * 0.25, -0.66, Math.sin(a) * 0.25], 0.1, 0.01, C.toile2, { ...q, cotes: 4 }); }
    f.chaine([[0, 0, 0, 0.17], [-0.03, -0.18, 0, 0.2], [0, -0.46, 0, 0.13]], C.peau, { ...i, cotes: 7 }); f.boule([0.12, -0.52, 0], 0.19, [1.6, 0.6, 1], C.peau2, i); for (let k = 0; k < 3; k++) f.tige([0.0 - 0.02, -0.3 - k * 0.07, 0], [0.0, -0.35 - k * 0.07, 0], 0.17 - k * 0.012, 0.165 - k * 0.012, C.corde, { ...i, cotes: 7 });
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
  // Armes : la droite a la hache-couperet, la gauche un croc de boucher au bout d'une chaîne
  if (armes.includes(1)) {
    const w = { os: N.armeD }; f.tige([-0.6, 0, 0], [1.75, 0, 0], 0.075, 0.07, C.bois, { ...w, cotes: 6 }); for (let i = 0; i < 4; i++) f.tige([-0.35 + i * 0.16, 0, 0], [-0.27 + i * 0.16, 0, 0], 0.09, 0.09, C.corde, { ...w, cotes: 6 });
    for (const e of [-1, 1]) { const P = [[[0.72, 0.1], [1.72, 0.14]], [[0.7, -0.62], [1.86, -0.56]], [[0.62, -0.86], [1.95, -0.78]]].map(([u, v], r) => Array.from({ length: 6 }, (_, i) => { const k = i / 5; return [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k + (r === 2 && i === 2 ? 0.13 : 0), e * [0.075, 0.055, 0][r]]; })); f.nappe(P.slice(0, 2), (x, y) => (y > -0.3 ? C.fer2 : C.fer), { ...w, mat: 2 }); f.nappe(P.slice(1), C.tranchant, { ...w, mat: 2 }); f.boule([1.6, -0.24, e * 0.06], 0.1, [1, 1, 0.2], C.noir, { ...w, detail: 1 }); for (const [x, y, r] of [[0.95, -0.4, 0.13], [1.25, -0.2, 0.1], [1.45, -0.58, 0.12], [1.12, -0.66, 0.08]]) f.boule([x, y, e * 0.055], r, [1.3, 0.8, 0.12], x > 1.3 ? C.chair2 : C.rouille, { ...w, detail: 1, bosse: 0.2 }); }
  }
  if (armes.includes(-1)) { const w = { os: N.armeG }; chaine(f, [[-0.1, 0.1, 0.1], [0.25, -0.16, 0], [0.15, -0.75, 0], [0.4, -1.15, 0.05]], 0.115, w); f.chaine([[0.4, -1.1, 0.05, 0.06], [0.42, -1.45, 0.05, 0.085], [0.6, -1.72, 0.05, 0.09], [0.9, -1.72, 0.05, 0.075], [1.05, -1.48, 0.05, 0.05], [1.02, -1.2, 0.05, 0.004]], C.tranchant, { ...w, mat: 2, cotes: 6 }); chaine(f, [[0.0, 0.2, 0.2], [0.24, 0.26, 0.1], [0.2, 0.26, -0.2], [-0.06, 0.2, -0.24]], 0.1, w); }
  if (s) {
    // La plaie : lambeaux de peau, côtes écartées comme des crocs, points de suture arrachés
    tete(f, N.tete); const e = -s, zp = z0 + e * 0.5;
    f.boule([0.04, 0.42, z0 + e * 0.3], 0.6, [0.86, 1.08, 0.72], C.chair2, { ...t, detail: 2 });
    for (const [x, y, r, k] of [[0.04, 0.42, 0.5, 0], [0.05, 0.42, 0.38, 1], [0.06, 0.4, 0.26, 2], [0.06, 0.38, 0.15, 3]]) f.boule([x, y, zp + e * (0.13 + k * 0.045)], r, [0.92, 1.16, 0.16], PLAIE[k], { ...t, detail: 1, mat: 1, bosse: 0.14 });
    for (let i = 0; i < 15; i++) { const a = i / 15 * TOUR, l = 0.24 + (i * 7 % 5) * 0.045, c = Math.cos(a), n = Math.sin(a), y = 0.42; f.tige([0.04 + c * 0.5, y + n * 0.62, z0 + e * 0.5], [0.04 + c * (0.58 + l * 0.5), y + n * (0.7 + l * 0.5), z0 + e * (0.62 + l * 0.6)], 0.13, 0.008, i % 2 ? C.peau2 : C.chair, { ...t, cotes: 4 }); }
    for (let i = 0; i < 4; i++) for (const c of [-1, 1]) f.chaine([[c * 0.42 + 0.04, 0.88 - i * 0.27, zp, 0.06], [c * 0.44 + 0.04, 0.9 - i * 0.27, zp + e * 0.3, 0.055], [c * 0.24 + 0.04, 0.84 - i * 0.27, zp + e * 0.52, 0.008]], C.os, { ...t, cotes: 5 });
    for (let i = 0; i < 6; i++) { const y = 1.12 - i * 0.24, x = 0.5 - Math.abs(i - 2.5) * 0.06; f.chaine([[x, y, z0 + e * 0.42, 0.03], [x + 0.16, y - 0.02, z0 + e * 0.62, 0.028], [x + 0.14, y - 0.2 - (i % 3) * 0.06, z0 + e * 0.74, 0.01]], C.corde, { ...t, cotes: 4 }); }
    chaine(f, [[-0.3, 0.95, z0 + e * 0.5], [-0.34, 0.7, z0 + e * 0.78], [-0.3, 0.05, z0 + e * 0.84]], 0.08, t); chaine(f, [[0.32, 0.0, z0 + e * 0.52], [0.38, -0.2, z0 + e * 0.74], [0.36, -0.6, z0 + e * 0.76]], 0.08, t);
  } else {
    // Le survivant : suture et chaînes croisées, tête du frère qui pend
    tete(f, N.teteD); tete(f, N.teteG, true);
    const l = [[0.72, -0.3], [0.78, 0.0], [0.76, 0.3], [0.62, 0.62], [0.5, 0.86], [0.2, 1.24], [-0.3, 1.3], [-0.72, 1.0], [-0.8, 0.6]]; f.chaine(l.map(([x, y], i) => [x, y, (i % 2 ? 0.05 : -0.05), 0.06]), 0xff8a20, { ...t, mat: 1, cotes: 5 });
    for (let i = 0; i < 5; i++) { const [x, y] = l[i]; f.tige([x + 0.02, y + 0.1, -0.24], [x + 0.03, y + 0.16, 0.24], 0.035, 0.035, C.corde, { ...t, cotes: 4 }); }
    for (const c of [-1, 1]) chaine(f, [[0.1, 1.24, 0.62 * c], [0.56, 0.92, 0.42 * c], [0.82, 0.36, 0], [0.7, -0.06, -0.5 * c], [0.1, -0.16, -0.92 * c], [-0.6, 0.2, -0.5 * c], [-0.9, 0.66, 0], [-0.6, 1.1, 0.4 * c], [0.1, 1.24, 0.62 * c]], 0.11, t);
  }
  const W = 0.86 * L;
  const A = { bassin: [0, 1.14, 0], torse: [0, 0.42, 0], tete: [0.24, 1.02, S * 0.06], teteD: [0.24, 1.02, 0.42], teteG: [0.3, 0.98, -0.44], brasG: [0, 0.9, -W], brasD: [0, 0.9, W], avantG: [0, -0.66, 0], avantD: [0, -0.66, 0], armeG: [0, -0.76, 0], armeD: [0, -0.76, 0], cuisseG: [0, 0, -0.33 * L], cuisseD: [0, 0, 0.33 * L], tibiaG: [0, -0.52, 0], tibiaD: [0, -0.52, 0] };
  const e = -s, feu = s ? [['torse', 0.05, 0.15, e * 0.55, 0.8, 0.2, 0.9], ['torse', -0.1, 0.5, e * 0.55, 0.9, 0.2, 0.8], ['torse', 0.2, 0.6, e * 0.55, 0.75, 0.17, 0.7]] : [];
  return monter(f, A, pose, { cote: s, echelle: s ? 1.14 : 1.45, flammes: feu, feu: [0xd04008, 0x80480c], opacite: 0.55, lumiere: { teinte: 0xff7a28, force: s ? 2.2 : 1.1, portee: 7 }, sol: { teinte: 0xffa028, rayon: 2.9, force: 0.42 } });
}
export const POSES = {
  cx: 0.1,
  droite: { bassin: [0.1, 0, 0], torse: [0.16, 0.1, -0.2], tete: [-0.1, 0.1, 0], brasD: [-0.5, 0, 1.9], avantD: [0, 0, 1.0], armeD: [0, 0, -0.45], cuisseD: [-0.2, 0, 0.3], tibiaD: [0, 0, -0.4], cuisseG: [0.15, 0, -0.25], tibiaG: [0, 0, -0.1] },
  gauche: { bassin: [-0.1, 0, 0], torse: [-0.16, -0.1, -0.24], tete: [0.1, -0.1, 0.05], brasG: [0.55, 0, 1.1], avantG: [0, 0, 0.7], armeG: [0, -0.4, -1.75], cuisseG: [0.2, 0, 0.35], tibiaG: [0, 0, -0.45], cuisseD: [-0.15, 0, -0.25], tibiaD: [0, 0, -0.1] },
  entier: { torse: [0, 0.1, -0.2], teteD: [0.12, -0.1, 0.05], teteG: [-0.75, 0.2, -0.7], brasD: [-1.7, 0, 0.35], avantD: [-0.7, 0, 0], armeD: [0, 1.57, -1.45], brasG: [0.65, 0, 0.6], avantG: [0.1, 0, 0.7], armeG: [0, -0.5, -1.35], cuisseD: [-0.18, 0, -0.2], tibiaD: [0, 0, -0.1], cuisseG: [0.18, 0, 0.45], tibiaG: [0, 0, -0.45] },
};
