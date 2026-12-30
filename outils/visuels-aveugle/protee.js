// 1. Le Protée : salamandre géante des grottes, rose pâle, peau mouillée, branchies rouges en panache. Longue et basse.
import { Bete, monter, mix, TOUR, V, T3 } from './base.js';
const C = { peau: 0xcfaca2, dos: 0xba8c86, ventre: 0xd9c4b8, veine: 0xb8707a, rouge: 0x9c2230, rouge2: 0xc8444c, bouche: 0x6a1420, langue: 0xb84a58, dent: 0xf4ead8, creux: 0x7e4e52, ongle: 0x8a5a58 };
export function protee(phase) {
  const f = new Bete(701, 0.06), P2 = phase === 2;
  // Corps en S, queue aplatie ; en phase 2, le milieu du corps est distendu
  const G = P2 ? 1.5 : 1, H = P2 ? 1.62 : 1, y0 = P2 ? 1.45 : 1.02;
  const corps = [[3.0, 1.5, 0.1, 0.72, 0.6], [2.2, 1.25, 0.0, 1.0, 0.78], [1.1, y0, -0.15, 1.12 * G, 0.86 * H], [-0.4, y0, -0.1, 1.14 * G, 0.88 * H], [-1.7, 0.95, 0.35, 0.95, 0.72], [-3.1, 0.78, 1.0, 0.6, 0.62], [-4.5, 0.62, 1.0, 0.36, 0.55], [-5.7, 0.5, 0.2, 0.22, 0.42], [-6.6, 0.42, -0.9, 0.05, 0.12]];
  const peau = (x, y, z, u, a) => { const d = Math.abs(a); return d < 0.55 ? (Math.floor(u * 40) % 5 === 0 ? C.veine : C.dos) : d > 2 ? C.ventre : C.peau; };
  const torse = (x, y, z, u, a) => (P2 && u > 0.17 && u < 0.47 ? 0xff9a50 : peau(x, y, z, u, a));
  if (!P2) f.tube(corps, peau, { n: 34, cotes: 13 });
  else {      // la partie gonflée est translucide : elle est faite à part
    f.tube(corps.slice(0, 2).concat([[1.75, 1.3, -0.06, 1.2, 1.0]]), peau, { n: 6, cotes: 13 }); f.tube([[-1.35, 1.12, 0.2, 1.2, 0.95]].concat(corps.slice(4)), peau, { n: 20, cotes: 13 });
    f.boule([0.25, 1.62, -0.1], 1, [2.25, 1.55, 1.95], (x, y, z) => mix(0xffb850, 0xd8481a, Math.hypot(x * 1.1 - 0.1, y * 0.5, z * 0.75) * 1.15), { detail: 3, mat: 3, bosse: 0.02, os: 1 });
    for (let i = 0; i < 6; i++) { const x = 1.75 - i * 0.6, k = Math.sqrt(1 - ((x - 0.25) / 2.35) ** 2); f.tube(Array.from({ length: 9 }, (_, j) => { const a = (j / 8 - 0.5) * 3.9; return [x - Math.abs(a) * 0.14, 1.62 + Math.cos(a) * 1.58 * k, -0.1 + Math.sin(a) * 1.98 * k, 0.085 - Math.abs(a) * 0.022]; }), 0x8a3a34, { n: 16, cotes: 5, os: 1 }); }
    f.tube([[2.1, 1.95, 0, 0.14], [1.2, 3.02, -0.05, 0.17], [0.25, 3.2, -0.1, 0.18], [-0.8, 2.92, 0, 0.17], [-1.6, 1.7, 0.3, 0.13]], C.dos, { n: 18, cotes: 6, os: 1, gonfle: u => 1 + 0.3 * Math.sin(u * 60) });
  }
  // Nageoire sur la queue et crête du dos
  const crete = [[-1.9, 1.62, 0.4, 0.05], [-3.1, 1.75, 1.0, 0.45], [-4.5, 1.6, 1.0, 0.62], [-5.7, 1.28, 0.2, 0.55], [-6.9, 0.55, -1.2, 0.05]], cc = new T3.CatmullRomCurve3(crete.map(p => V(p[0], p[1], p[2])));
  f.nappe([0, 1].map(k => Array.from({ length: 15 }, (_, i) => { const u = i / 14, p = cc.getPoint(u); return [p.x, p.y + (k ? -0.55 : 0.42 * Math.sin(u * 3.14) + (i % 2) * 0.1), p.z]; })), C.rouge2, { mat: 4 });
  // Tête : grande pelle plate, creux de peau à la place des yeux
  const T = P2 ? { x: 3.6, y: 2.05, t: 0.3, m: 0.06 } : { x: 3.7, y: 1.62, t: 0.1, m: 0.52 }, R = (x, y) => [T.x + x * Math.cos(T.t) - y * Math.sin(T.t), T.y + x * Math.sin(T.t) + y * Math.cos(T.t)];
  const boule = (x, y, z, r, e, c, o = {}) => { const [a, b] = R(x, y); f.boule([a, b, z], r, e, c, { rz: T.t + (o.r || 0), ...o }); };
  { const [a, b] = R(0, 0.18); f.crane([a, b, 0], 1, [1.42, 0.55, 1.3], [[[0.36, 0.8, 0.5], 0.42, 0.2], [[0.36, 0.8, -0.5], 0.42, 0.2]], (q, x, y) => (q > 0.05 ? mix(C.dos, C.creux, 0.1 + q * 0.75) : y > 0.35 ? C.dos : C.peau), { rz: T.t }); } boule(0.75, 0.16, 0, 0.8, [1.1, 0.42, 1.18], C.peau, { detail: 2 });
  for (const s of [-1, 1]) { boule(1.5, 0.27, 0.2 * s, 0.055, [0.8, 0.6, 1.5], 0x4a2a2a, { detail: 1 }); }
  const mx = (P2 ? 0.74 : 1.0) * Math.cos(-T.m), my = -0.12 - T.m * 0.75; boule(0.1, -0.14, 0, 1, [1.25, 0.3, 1.12], C.bouche, { detail: 2 });
  boule(mx - 0.42, my, 0, 1, [1.4, 0.26, 1.14], (x, y) => (y > 0.3 ? C.bouche : C.ventre), { detail: 3, r: -T.m * 0.62 }); if (!P2) boule(mx - 0.2, my + 0.18, 0, 0.6, [1.4, 0.3, 0.8], C.langue, { detail: 2, r: -T.m * 0.62 });
  for (let i = 0; i < 17; i++) { const a = (i / 16 - 0.5) * 2.7, c = Math.cos(a), s = Math.sin(a), h = [R(0.35 + c * 1.18, 0.02), R(0.35 + c * 1.16, -0.32)], b = [R(mx - 0.42 + c * 1.24, my + 0.12 - c * T.m * 0.62), R(mx - 0.42 + c * 1.22, my + 0.42 - c * T.m * 0.62)]; f.tige([...h[0], s * 1.05], [...h[1], s * 1.0], 0.07, 0.006, C.dent, { mat: 2, cotes: 4 }); if (!P2) f.tige([...b[0], s * 1.0], [...b[1], s * 0.96], 0.06, 0.006, C.dent, { mat: 2, cotes: 4 }); }
  // Branchies : trois panaches de chaque côté du cou
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const a = (P2 ? -0.15 : 0.35) + k * (P2 ? 0.42 : 0.62), L = [2.5, 2.7, 2.2][k], ou = P2 ? 0.45 : 0, dir = V(-Math.sin(a) * 0.95, 1.05 + ou - k * 0.22, s * (0.95 + ou)).normalize(), o = V(T.x - 0.85 - k * 0.28, T.y + 0.22 - k * 0.1, s * (0.85 - k * 0.03));
    if (P2) dir.set(-Math.sin(a) * 0.6, 1.5, s * 0.6).normalize(); const pt = u => o.clone().addScaledVector(dir, L * u).add(V(-0.75 * u * u, -(P2 ? 0.2 : 0.55) * u * u, 0.15 * s * u)), pts = [0, 0.25, 0.5, 0.75, 1].map(u => { const p = pt(u); return [p.x, p.y, p.z, 0.16 * (1 - u) + 0.03]; }); f.tube(pts, C.rouge, { n: 8, cotes: 5 });
    for (let i = 1; i < 12; i++) for (const q of [-1, 1]) { const u = i / 12, p = pt(u), l = 0.62 * Math.sin(u * 2.7 + 0.25) + 0.08, lat = dir.clone().cross(V(0, 1, 0)).normalize().multiplyScalar(q).add(dir.clone().multiplyScalar(0.5)).add(V(0, -0.35, 0)).normalize(), e = p.clone().addScaledVector(lat, l); f.tige([p.x, p.y, p.z], [e.x, e.y, e.z], 0.06, 0.012, i % 2 ? C.rouge2 : C.rouge, { cotes: 4 }); }
  }
  // Pattes écartées, longs doigts mous
  const W = P2 ? 0.45 : 0;
  const patte = (x, y, z, s, av, ec) => {
    const co = [x + av * 0.55, y + 0.35, z + s * (1.15 + ec)], ma = [x + av * 1.35, 0.16, z + s * (1.55 + ec)]; f.tube([[x, y, z, 0.42], [(x + co[0]) / 2, y + 0.3, (z + co[2]) / 2, 0.36], [...co, 0.3], [(co[0] + ma[0]) / 2 + 0.05 * av, (co[1] + ma[1]) / 2, (co[2] + ma[2]) / 2, 0.24], [...ma, 0.2]], C.peau, { n: 12, cotes: 8 }); f.boule([ma[0], 0.15, ma[2]], 0.33, [1, 0.45, 1], C.peau, { detail: 2 });
    for (let i = 0; i < 4; i++) { const a = Math.atan2(s * 0.55, av > 0 ? 1 : -0.35) + (i - 1.5) * 0.48, l = 0.85 - Math.abs(i - 1.5) * 0.12, p = k => [ma[0] + Math.cos(a) * l * k, ma[2] + Math.sin(a) * l * k]; const [bx, bz] = p(0.55), [ex, ez] = p(1); f.chaine([[ma[0], 0.15, ma[2], 0.13], [bx, 0.17, bz, 0.09], [ex, 0.07, ez, 0.1]], C.ventre, { cotes: 5 }); f.boule([ex, 0.08, ez], 0.12, [1, 0.6, 1], C.dos, { detail: 1 }); }
  };
  patte(2.2, 1.0, 0.75, 1, P2 ? 0.5 : 1, W); patte(2.0, 1.0, -0.75, -1, P2 ? 0.5 : 0.15, W); patte(-1.6, 0.85, 1.0, 1, -0.5, W * 0.5); patte(-1.6, 0.85, -0.45, -1, 0.75, W * 0.5);
  return monter(f, { peau: { roughness: 0.32 }, membrane: { transparent: true, opacity: 0.85, roughness: 0.4 }, ventre: { opacity: 0.62 }, ...(P2 ? { lueurs: [{ c: [0.2, 1.2, -0.1], r: 3.6, force: 0.8 }], braise: [0.2, 1.7, 0.2, 1.7, 1.15] } : {}) });
}
export const TRACE = 'bave';
