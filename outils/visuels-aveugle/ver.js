// 4. Le Ver du puits : une gueule ronde pleine de dents au bout d'un corps annelé, couleur d'ivoire. Il se traîne sur des bras humains.
import { Bete, monter, mix, TOUR, V, T3, graine } from './base.js';
const C = { peau: 0xb8ab8c, peau2: 0xa39372, peau3: 0xc6bca2, pli: 0x85735a, chair: 0x4e1418, chair2: 0x2c090e, noir: 0x1c060a, dent: 0xeee2c8, bras: 0xcab8a4, ongle: 0x3a2a20, soie: 0x54402e };
const anneau = (n, k = 0.1) => u => 1 + k * (Math.abs(Math.sin(u * n * Math.PI)) - 0.5);
function gueule(f, R) {      // regarde +X
  f.tore([0.05, 0, 0], [1, 0, 0], R * 0.94, R * 0.2, 0x9c6c5c, { n: 16, cotes: 7 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TOUR; f.boule([0.12, Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02], R * 0.21, [0.8, 1, 1], i % 2 ? 0x9c6c5c : 0x84564c, { detail: 1 }); }
  f.nappe([[0.1, 0.9], [-0.12, 0.72], [-0.4, 0.45], [-0.9, 0.18], [-1.2, 0.001]].map(([x, r]) => Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TOUR; return [x, Math.cos(a) * r * R, Math.sin(a) * r * R]; })), (x, y, z) => { const d = Math.hypot(y, z) / R; return d > 0.62 ? C.chair : d > 0.32 ? C.chair2 : C.noir; });
  for (const [n, r, x, l, e] of [[14, 0.84, 0.05, 0.55, 0.12], [11, 0.58, -0.2, 0.42, 0.09], [7, 0.34, -0.5, 0.3, 0.07]]) for (let i = 0; i < n; i++) { const a = (i + r) / n * TOUR, c = Math.cos(a), s = Math.sin(a), k = l * (0.85 + (i * 7 % 4) * 0.12); f.chaine([[x, c * r * R, s * r * R, e], [x + k * 0.62, c * (r * R - k * 0.12), s * (r * R - k * 0.12), e * 0.7], [x + k, c * (r * R - k * 0.6), s * (r * R - k * 0.6), 0.005]], C.dent, { mat: 2, cotes: 4 }); }
}
/** Bras humain, maigre : épaule, coude, main tournée vers la direction v */
function bras(f, ep, co, po, sol) { f.boule(ep, 0.3, [1, 1, 1], C.bras, { detail: 1 }); f.tube([[...ep, 0.25], [...co, 0.16]], C.bras, { n: 3, cotes: 6, haut: [1, 0, 0.1] }); f.boule(co, 0.18, [1, 1, 1], C.bras, { detail: 1 }); f.tube([[...co, 0.17], [(co[0] + po[0]) / 2, (co[1] + po[1]) / 2, (co[2] + po[2]) / 2, 0.18], [...po, 0.11]], C.bras, { n: 4, cotes: 6, haut: [1, 0, 0.1] });
  if (sol) return f.main(po, Math.atan2(po[2] - ep[2], po[0] - ep[0] + 0.8), 0.24, C.bras, C.ongle, [[-0.8, 0.4], [-0.25, 0.62], [0.05, 0.66], [0.35, 0.6], [0.65, 0.48]]);
  const v = V(...po).sub(V(...co)).normalize(), l = v.clone().cross(V(0, 1, 0)).normalize(), h = l.clone().cross(v); f.boule(po, 0.2, [1, 1, 1], C.bras, { detail: 1 }); for (let i = 0; i < 5; i++) { const k = (i - 2) * 0.33, q = (t, d) => { const p = V(...po).addScaledVector(v, t * Math.cos(k)).addScaledVector(l, t * Math.sin(k)).addScaledVector(h, d); return [p.x, p.y, p.z]; }; f.chaine([[...q(0.1, 0), 0.08], [...q(0.42, 0.12), 0.065], [...q(0.74 - Math.abs(k) * 0.2, -0.02), 0.03]], C.bras, { cotes: 4 }); } }
export function ver(phase) {
  const f = new Bete(704, 0.07), P2 = phase === 2;
  const N = 23, bandes = (x, y, z, u, a) => { const k = Math.abs(Math.sin(u * N * Math.PI)); return k < 0.3 ? C.pli : Math.abs(a) > 2 ? C.peau3 : Math.abs(a) < 0.6 ? C.peau2 : C.peau; };
  if (!P2) {
    const pts = [[-5.6, 0.3, 4.3, 0.1], [-6.1, 0.6, 2.6, 0.55], [-5.4, 0.95, 0.6, 1.0], [-3.7, 1.15, -0.9, 1.28], [-1.6, 1.2, -1.2, 1.4], [0.1, 1.65, -0.5, 1.42], [0.8, 3.1, 0, 1.3], [1.35, 4.5, 0.1, 1.2], [2.6, 5.25, 0.1, 1.22], [3.9, 5.0, 0.1, 1.32]];
    const c = f.tube(pts, bandes, { n: N * 4, cotes: 13, gonfle: anneau(N, 0.16), ouvert: true });
    f.sous([3.95, 4.98, 0.1], [0, 0, -0.2], () => gueule(f, 1.36));
    // Soies raides sur le dos, bras par paires sous le corps
    const al = graine(12); for (let i = 0; i < 60; i++) { const u = al.entre(0.12, 0.93), p = c.getPoint(u), t = c.getTangent(u), s = t.clone().cross(V(0, 1, 0)).normalize(), h = s.clone().cross(t).normalize(), a = al.entre(-1, 1), d = h.multiplyScalar(Math.cos(a)).addScaledVector(s, Math.sin(a)), b = p.clone().addScaledVector(d, 1.05 * Math.min(1, u * 5)), e = b.clone().addScaledVector(d, 0.75).addScaledVector(t, -0.4); f.tige([b.x, b.y, b.z], [e.x, e.y, e.z], 0.045, 0.004, C.soie, { cotes: 3 }); }
    const sol = [[-4.7, 0.9, 0.95, -4.2, 1.6, 2.3, -3.4, 0.2, 2.6], [-3.0, 0.9, 0.25, -2.6, 1.7, 1.5, -1.9, 0.2, 2.0], [-1.0, 1.0, 0.25, -0.5, 1.9, 1.6, 0.5, 0.2, 2.1], [0.9, 1.3, 0.75, 1.6, 2.1, 1.9, 2.4, 0.2, 1.7], [-4.3, 0.9, -1.8, -4.4, 1.7, -2.9, -3.5, 0.2, -3.6], [-1.9, 1.0, -2.45, -1.6, 1.9, -3.5, -0.6, 0.2, -3.8], [0.7, 1.3, -1.6, 1.4, 2.1, -2.6, 2.3, 0.2, -2.6]];
    for (const q of sol) bras(f, q.slice(0, 3), q.slice(3, 6), q.slice(6), true);
    for (const s of [-1, 1]) { bras(f, [1.7, 2.6, 0.95 * s], [2.6, 2.1, 1.75 * s], [3.7, 2.7, 1.35 * s]); bras(f, [2.1, 3.6, 0.95 * s], [2.9, 3.0, 1.9 * s], [4.1, 3.4, 1.7 * s]); }
    return monter(f, { peau: { roughness: 0.4 } });
  }
  // Phase 2 : il a avalé la torche ; le milieu du corps, distendu, forme une arche lumineuse
  f.tube([[-6.0, 0.3, 3.6, 0.1], [-6.4, 0.6, 1.8, 0.6], [-5.3, 1.0, 0.1, 1.05], [-3.7, 1.6, -0.75, 1.3], [-2.45, 2.2, -0.75, 1.5]], (x, y, z, u, a) => bandes(x, y, z, u * 0.43, a), { n: 40, cotes: 13, gonfle: u => anneau(N, 0.16)(u * 0.43) });
  f.tube([[1.75, 2.35, 0.1, 1.5], [2.8, 1.9, 0.5, 1.25], [3.9, 1.75, 0.8, 1.2], [5.0, 1.75, 0.9, 1.3]], (x, y, z, u, a) => bandes(x, y, z, u * 0.3, a), { n: 28, cotes: 13, gonfle: u => anneau(N, 0.16)(u * 0.3), ouvert: true });
  f.boule([-0.35, 2.45, -0.35], 1, [2.65, 1.95, 2.15], (x, y, z) => mix(0xffb850, 0xd2441a, Math.hypot(x * 1.05, y * 0.6, z * 0.8) * 1.1), { detail: 3, mat: 3, bosse: 0.02, os: 1 });
  for (let i = 0; i < 6; i++) { const k = (i - 2.5) / 2.5, r = Math.sqrt(1 - (k * 0.78) ** 2); f.geo(new T3.TorusGeometry(1, 0.055, 5, 20).scale(2.17 * r, 1.97 * r, 1.9), new T3.Matrix4().compose(V(-0.35 + k * 2.05, 2.45, -0.35 + k * 0.3), new T3.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2 - 0.15), V(1, 1, 1)), 0x6e2e22, { os: 1 }); }
  f.ombre = 2; f.sous([5.05, 1.75, 0.92], [0, -0.1, 0.12], () => gueule(f, 1.34)); f.ombre = 0;
  for (const q of [[-5.0, 0.9, 1.0, -4.6, 1.7, 2.3, -3.7, 0.2, 2.8], [-3.0, 1.2, 0.6, -2.7, 1.9, 2.0, -1.9, 0.2, 2.7], [2.6, 1.3, 1.6, 3.0, 2.1, 2.8, 3.8, 0.2, 3.2], [4.1, 1.2, 1.9, 4.7, 1.8, 2.9, 5.7, 0.2, 2.9], [-4.4, 1.0, -1.6, -4.5, 1.8, -2.8, -3.6, 0.2, -3.5], [2.4, 1.4, -0.9, 2.7, 2.2, -2.1, 3.7, 0.2, -2.6], [4.2, 1.2, -0.3, 4.9, 1.9, -1.2, 5.9, 0.2, -1.3], [-2.6, 1.3, -2.0, -2.4, 2.1, -3.2, -1.5, 0.2, -3.7]]) bras(f, q.slice(0, 3), q.slice(3, 6), q.slice(6), true);
  return monter(f, { peau: { roughness: 0.4 }, ventre: { opacity: 0.62 }, lueurs: [{ c: [-0.35, 2.3, -0.35], r: 4.4, force: 0.78 }], braise: [-0.35, 2.5, -0.2, 1.85, 1.0], lumiere: 3.1 });
}
export const TRACE = 'sillon';
export const CADRE = { pres: { x: -0.6, y: 2.5, d: 21.5, f: 45, h: 20 }, ventre: { x: -0.2, y: 1.7, d: 20, f: 32, h: 26 }, jeu: { x: -3.4, z: -3.0, f: 48 }, jeu2: { x: -0.8, z: -2.0, f: 30, p: [5.4, 5.0], b: [-3.2, 4.2] } };
