// Outils communs aux propositions de visuels pour l'Aveugle, le boss du puits sans lumière (niveau 7). Prototype : rien n'est branché au jeu.
// Repère : la bête regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0. Unités du jeu (20 px). Une forme par pose, sans os.
// Matières : 0 peau, 1 lumineux, 2 os et griffes, 3 ventre translucide, 4 membrane.
import * as T3 from 'three';
import { Forme, graine, couleur } from '/js/formes.js';
export { T3, graine, couleur };
export const TOUR = Math.PI * 2, rad = d => d * Math.PI / 180, V = (x, y, z) => new T3.Vector3(x, y, z);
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

let fl = null;
/** Teinte du ventre avalé : clair autour de la flamme, sombre au bord */
export const braisier = (c, r) => (x, y, z) => { const d = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return d < 0.55 ? mix(0xffc868, 0xff8a28, d / 0.55) : mix(0xff8a28, 0xa82408, (d - 0.55) / 0.5); };
/** Flamme en deux cônes ; ech : hauteur */
export function flamme(ech = 1) {
  if (!fl) { fl = new T3.ConeGeometry(0.32, 1, 6, 1, true); fl.translate(0, 0.42, 0); }
  const g = new T3.Group(); for (const [c, k, o] of [[0xff5a10, 1, 0.85], [0xffc050, 0.62, 0.95], [0xfff0c0, 0.32, 1]]) { const m = new T3.Mesh(fl, new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false, toneMapped: false })); m.scale.set(k * ech, k * ech * 1.05, k * ech); m.rotation.y = k * 3; m.renderOrder = 6; g.add(m); }
  return g;
}
/** Torche (manche vers le bas, flamme en haut), longueur 1 */
export function torche(ech = 1, feu = true) {
  const f = new Forme(graine(70), 0.1); f.tige([0, -0.75, 0], [0, 0.2, 0], 0.055, 0.075, 0x6a4628, { cotes: 6 }); f.tige([0, 0.12, 0], [0, 0.38, 0], 0.12, 0.15, 0x8a7250, { cotes: 7 }); for (const y of [0.16, 0.3]) f.tige([0, y, 0], [0, y + 0.05, 0], 0.16, 0.165, 0x3a3a40, { cotes: 7 });
  const g = new T3.Group(), m = new T3.Mesh(f.finir(), new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 })); m.material.color.setScalar(1.5); m.castShadow = false; g.add(m);
  if (feu) { const q = flamme(0.85); q.position.y = 0.36; g.add(q); } g.scale.setScalar(ech); return g;
}

/**
 * Monte la bête. lueurs : [{ c: [x, y, z], r, force }] : la peau proche s'embrase de l'intérieur (os : 1 = jamais, comme les côtes qui restent en ombre)
 * braise : [x, y, z, taille, rotation z] torche avalée, vue à travers la peau ; peau : réglages de matière
 */
export function monter(f, { lueurs = [], braise = null, peau = {}, membrane = {}, ventre = {}, halo = 1, lumiere = 3.4, portee = 15 } = {}) {
  const gp = new T3.Group(), S = o => new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T3.DoubleSide, ...o }), nu = 1.35;
  const mats = [S({ roughness: 0.6, ...peau }), new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T3.DoubleSide }), S({ roughness: 0.4 }), new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false, side: T3.DoubleSide, ...ventre }), S({ roughness: 0.7, ...membrane })];
  for (const i of [0, 2, 4]) mats[i].color.setScalar(nu);
  const os = f.lots.flatMap(l => (l ? l.os : [])), g = f.finir(), m = new T3.Mesh(g, mats); m.castShadow = m.receiveShadow = true; gp.add(m);
  if (lueurs.length) {
    const p = g.attributes.position, col = new Float32Array(p.count * 3), al = graine(5), R = [couleur(0xb01c04), couleur(0xff6a10), couleur(0xffd070)];
    for (let i = 0; i < p.count; i += 3) {
      if (os[i] === 1) continue; const c = [0, 1, 2].reduce((s, k) => [s[0] + p.getX(i + k) / 3, s[1] + p.getY(i + k) / 3, s[2] + p.getZ(i + k) / 3], [0, 0, 0]);
      let w = 0; for (const q of lueurs) { const d = Math.hypot(c[0] - q.c[0], c[1] - q.c[1], c[2] - q.c[2]) / q.r; w = Math.max(w, Math.max(0, 1 - d) * (q.force ?? 1)); } if (os[i] === 2) w *= 0.45;
      w = Math.min(1, w * (0.9 + al() * 0.2)); if (w <= 0) continue; const k = w < 0.5 ? w * 2 : 1, t = R[0].clone().lerp(R[1], k); if (w > 0.5) t.lerp(R[2], (w - 0.5) * 2); t.multiplyScalar(Math.pow(w, 0.9) * 1.15);
      for (let k2 = 0; k2 < 3; k2++) { col[(i + k2) * 3] = t.r; col[(i + k2) * 3 + 1] = t.g; col[(i + k2) * 3 + 2] = t.b; }
    }
    const gl = new T3.BufferGeometry(); gl.setAttribute('position', p); gl.setAttribute('color', new T3.BufferAttribute(col, 3));
    const e = new T3.Mesh(gl, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); e.renderOrder = 4; gp.add(e);
  }
  if (braise) {
    const [x, y, z, e, rz = 0.9] = braise, t = torche(e); t.children[1].scale.multiplyScalar(0.78); t.position.set(x + Math.sin(rz) * 0.18 * e, y - Math.cos(rz) * 0.18 * e, z); t.rotation.set(0.25, 0, rz); t.traverse(o => { if (o.isMesh) { o.castShadow = false; if (o.material.transparent) o.renderOrder = 7; else { o.material = new T3.MeshBasicMaterial({ color: 0x3a0c04, transparent: true, toneMapped: false }); o.renderOrder = 6; } } }); gp.add(t);
    const L = new T3.PointLight(0xff8a30, lumiere, portee, 1.6); L.position.set(x, y + 0.4, z); gp.add(L);
    const h = new T3.Mesh(new T3.IcosahedronGeometry(0.62 * e, 1), new T3.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.55 * halo, blending: T3.AdditiveBlending, depthWrite: false, toneMapped: false })); h.position.set(x, y, z); h.renderOrder = 5; gp.add(h);
  }
  return gp;
}
