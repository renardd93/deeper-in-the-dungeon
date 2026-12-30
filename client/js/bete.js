// Outils pour les bêtes décharnées construites en code (le Rampant et ses rejetons) : tubes le long d'une courbe, crânes creusés, longues mains.
// Repère : la bête regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0. Unités de la scène (20 px).
// Matières : 0 peau, 1 lumineux, 2 os et griffes, 3 ventre translucide.
import * as T3 from 'three';
import { Forme, graine } from './formes.js';

const TOUR = Math.PI * 2, V = (x, y, z) => new T3.Vector3(x, y, z);
/** Mélange de deux couleurs */
export const mix = (a, b, k) => { k = Math.max(0, Math.min(1, k)); const f = d => Math.round(((a >> d) & 255) * (1 - k) + ((b >> d) & 255) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };

export class Bete extends Forme {
  constructor(n, nuance = 0.07) { super(graine(n), nuance); this.M = null; this.ombre = 0; }
  geo(g, m, t, o = {}) { if (this.ombre && !o.os) o = { ...o, os: this.ombre }; if (!this.M) return super.geo(g, m, t, o); const q = this.M.clone(); if (m) q.multiply(m); return super.geo(g, q, t, o); }
  /** Dessine dans un repère placé en p, tourné de [x, y, z] (ordre ZYX : z d'abord dans le monde) */
  sous(p, r, dessin, e = 1) { const a = this.M; const m = new T3.Matrix4().compose(V(...p), new T3.Quaternion().setFromEuler(new T3.Euler(...r, 'ZYX')), V(e, e, e)); this.M = a ? a.clone().multiply(m) : m; dessin(); this.M = a; return this; }
  /** Crâne : boule fine où la peau s'enfonce. dents : [direction (x, y, z), demi-angle, profondeur] ; teinte(creux de 0 à 1, x, y) */
  crane(c, r, [ex, ey, ez], dents, teinte, o = {}) {
    const g = new T3.IcosahedronGeometry(1, o.detail ?? 4), p = g.attributes.position, D = dents.map(([d, a, h]) => [V(...d).normalize(), a, h]), v = V(0, 0, 0), creux = (x, y, z) => { v.set(x, y, z).normalize(); let q = 0, h = 0; for (const [d, a, k] of D) { const e = v.angleTo(d) / a; if (e < 1) { const w = (1 - e * e) ** 1.5; h = Math.max(h, k * w); q = Math.max(q, w); } } return [q, h]; };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - creux(x, y, z)[1]; p.setXYZ(i, x * k, y * k, z * k); }
    return this.geo(g, new T3.Matrix4().compose(V(...c), new T3.Quaternion().setFromEuler(new T3.Euler(0, 0, o.rz || 0)), V(r * ex, r * ey, r * ez)), (x, y, z) => teinte(creux(x, y, z)[0], x, y), o);
  }
  /** Tore d'axe d */
  tore(c, d, r, e, teinte, o = {}) { return this.geo(new T3.TorusGeometry(r, e, o.cotes || 5, o.n || 14), new T3.Matrix4().compose(V(...c), new T3.Quaternion().setFromUnitVectors(V(0, 0, 1), V(...d).normalize()), V(1, 1, 1)), teinte, o); }
  /** Main ou pied à longs doigts, posé en p (au sol), tourné vers la direction a ; doigts : [écart, longueur] */
  main(p, a, r, peau, ongle, doigts, o = {}) {
    this.boule([p[0] + Math.cos(a) * r * 0.5, p[1], p[2] + Math.sin(a) * r * 0.5], r, [1.15, 0.5, 1.0], peau, { ry: -a, detail: 2, ...o });
    for (const [e, l] of doigts) { const c = Math.cos(a + e), s = Math.sin(a + e), q = (k, y) => [p[0] + c * (r * 0.75 + l * k), p[1] + y, p[2] + s * (r * 0.75 + l * k)]; this.tube([[...q(-0.1, 0.02), r * 0.34], [...q(0.42, l * 0.3), r * 0.25], [...q(0.8, l * 0.12), r * 0.2]], peau, { n: 4, cotes: 5, ...o }); this.griffe(q(0.76, l * 0.13), q(1.18, -p[1] + 0.03), r * 0.18, ongle, { courbe: [0, 0.06, 0] }); }
  }
  /**
   * Tube à facettes le long d'une courbe. pts : [x, y, z, rayon sur les côtés, rayon en hauteur (même valeur si absent)]
   * o.n anneaux, o.cotes, o.haut : direction du « dessus » ; teinte : couleur ou (x, y, z, u, a) → couleur (a : 0 = dessus, ±π = dessous)
   * o.gonfle : (u, a) → facteur du rayon
   */
  tube(pts, teinte, o = {}) {
    const c = new T3.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), n = o.n || pts.length * 3, m = o.cotes || 9, ref = V(...(o.haut || [0, 1, 0])), L = pts.length - 1;
    const r = (u, k) => { const q = u * L, i = Math.min(L - 1, Math.floor(q)), f = q - i, s = f * f * (3 - 2 * f), g = p => p[k] ?? p[3]; return g(pts[i]) * (1 - s) + g(pts[i + 1]) * s; };
    const anneaux = []; let cote = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = c.getPoint(u), t = c.getTangent(u).normalize(); let s = t.clone().cross(ref);
      if (s.lengthSq() < 0.02 && cote) s = cote.clone().addScaledVector(t, -cote.dot(t)); s.normalize(); if (cote && s.dot(cote) < 0) s.negate(); cote = s;
      const h = s.clone().cross(t).normalize();
      anneaux.push(Array.from({ length: m + 1 }, (_, j) => { const a = ((j % m) + (o.vrille ? i % 2 / 2 : 0)) / m * TOUR, g = o.gonfle ? o.gonfle(u, a > Math.PI ? a - TOUR : a) : 1, v = p.clone().addScaledVector(h, Math.cos(a) * r(u, 4) * g).addScaledVector(s, Math.sin(a) * r(u, 3) * g); return [v.x, v.y, v.z]; }));
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = ((j + 0.5) / m * TOUR), aa = a > Math.PI ? a - TOUR : a, u = (i + 0.5) / n;
      const t = typeof teinte === 'function' ? (x, y, z) => teinte(x, y, z, u, aa) : teinte;
      super.nappe([[anneaux[i][j + 1], anneaux[i][j]], [anneaux[i + 1][j + 1], anneaux[i + 1][j]]], t, o);
    }
    for (const i of o.ouvert ? [0] : [0, n]) { const q = anneaux[i], ce = q.slice(0, m).reduce((s, v) => s.add(V(...v)), V(0, 0, 0)).multiplyScalar(1 / m), t = typeof teinte === 'function' ? teinte(ce.x, ce.y, ce.z, i / n, 0) : teinte; for (let j = 0; j < m; j++) super.nappe([[q[j], q[j + 1]], [[ce.x, ce.y, ce.z], [ce.x, ce.y, ce.z]]], t, o); }
    return c;
  }
  /** Griffe ou croc recourbé */
  griffe(a, b, r, teinte, o = {}) { const A = V(...a), B = V(...b), m = A.clone().lerp(B, 0.55).add(V(...(o.courbe || [0, 0.1, 0]))); return this.chaine([[...a, r], [m.x, m.y, m.z, r * 0.7], [...b, r * 0.05]], teinte, { mat: 2, cotes: 5, ...o }); }
}
