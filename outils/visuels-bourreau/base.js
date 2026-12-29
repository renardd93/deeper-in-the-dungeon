// Outils communs aux quatre propositions de visuels pour les jumeaux du bourreau (niveau 6). Prototype : rien n'est branché au jeu.
// Un seul bourreau est modélisé, puis tranché pour de vrai par le plan z = 0 : chaque moitié a sa section, et le survivant est le modèle entier.
// Repère : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0. cote : -1 moitié gauche, 1 moitié droite, 0 entier.
import * as T3 from 'three';
import { Forme, graine, couleur } from '/js/formes.js';
export { T3, graine, couleur };

const V = () => new T3.Vector3();
function enveloppe(pts) {      // enveloppe convexe 2D
  const p = pts.map(q => [q.x, q.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const moitie = l => { const r = []; for (const q of l) { while (r.length > 1 && c(r[r.length - 2], r[r.length - 1], q) <= 1e-9) r.pop(); r.push(q); } r.pop(); return r; };
  return [...moitie(p), ...moitie(p.slice().reverse())];
}

export class Tranche extends Forme {
  /** @param o coupe : couleur de la section ; lisere : { teinte, large } bord brillant des coques creuses */
  constructor(n, nuance, cote, o = {}) { super(graine(n), nuance); this.cote = cote; this.cotes = cote ? [cote] : [-1, 1]; this.o = o; }
  tri(a, b, c, t, k, o) { const mat = o.mat || 0, lot = this.lots[mat] || (this.lots[mat] = { pos: [], col: [], os: [] }); for (const v of [a, b, c]) { lot.pos.push(v.x, v.y, v.z); lot.col.push(t.r * k, t.g * k, t.b * k); lot.os.push(o.os || 0); } }
  /** o.entier : jamais tranché ; o.plein false : coque creuse (pas de section) */
  geo(g, M, teinte, o = {}) {
    const s = this.cote; if (!s || o.entier) return super.geo(g, M, teinte, o);
    const p = (g.index ? g.toNonIndexed() : g).attributes.position, coupes = [], segs = [];
    for (let i = 0; i < p.count; i += 3) {
      const v = [0, 1, 2].map(k => V().fromBufferAttribute(p, i + k)), m = v[0].clone().add(v[1]).add(v[2]).multiplyScalar(1 / 3);
      const t = couleur(typeof teinte === 'function' ? teinte(m.x, m.y, m.z) : teinte), k = 1 + (this.alea() * 2 - 1) * this.nuance;
      if (M) v.forEach(q => q.applyMatrix4(M));
      const out = [], seg = [];
      for (let j = 0; j < 3; j++) { const a = v[j], b = v[(j + 1) % 3], da = a.z * s, db = b.z * s; if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const q = a.clone().lerp(b, da / (da - db)); q.z = 0; out.push(q); seg.push(q); coupes.push(q); } }
      if (seg.length === 2) segs.push(seg);
      for (let j = 1; j < out.length - 1; j++) this.tri(out[0], out[j], out[j + 1], t, k, o);
    }
    if (coupes.length < 3) return this;
    if (o.plein !== false) { const h = enveloppe(coupes).map(q => new T3.Vector3(q[0], q[1], 0)), t = couleur(o.coupe ?? this.o.coupe ?? 0x5a1410); for (let j = 1; j < h.length - 1; j++) s > 0 ? this.tri(h[0], h[j + 1], h[j], t, 1, { os: o.os }) : this.tri(h[0], h[j], h[j + 1], t, 1, { os: o.os }); }
    if (this.o.lisere && o.lisere !== false) {
      const c = coupes.reduce((a, q) => a.add(q), V()).multiplyScalar(1 / coupes.length), t = couleur(this.o.lisere.teinte), w = this.o.lisere.large;
      for (const [a, b] of segs) { const r = q => { const d = c.clone().sub(q), l = d.length() || 1; const u = q.clone().addScaledVector(d, Math.min(0.6, w / l)); u.z = -s * 0.012; return u; }, e = q => { const u = q.clone(); u.z = -s * 0.012; return u; }; this.tri(e(a), e(b), r(b), t, 1, { os: o.os, mat: 1 }); this.tri(e(a), r(b), r(a), t, 1, { os: o.os, mat: 1 }); }
    }
    return this;
  }
  nappe(pts, teinte, o = {}) { return super.nappe(pts, teinte, { plein: false, lisere: false, ...o }); }
  boite([x, y, z], [a, b, c], teinte, o = {}) { const e = new T3.Euler(o.rx || 0, o.ry || 0, o.rz || 0); return this.geo(new T3.BoxGeometry(a, b, c), new T3.Matrix4().compose(new T3.Vector3(x, y, z), new T3.Quaternion().setFromEuler(e), new T3.Vector3(1, 1, 1)), teinte, o); }
  /** Tache à plat sur la section, en anneaux du bord vers le cœur ; teintes : une couleur par anneau */
  tache(x, y, rx, ry, couche, teintes, o = {}) {
    if (!this.cote) return this;
    const n = o.n || 13, z = -this.cote * 0.014 * couche, k = Array.from({ length: n }, () => 1 + (this.alea() * 2 - 1) * (o.bosse ?? 0.18)), R = teintes.length;
    const pt = (i, q) => { const a = i / n * Math.PI * 2; return new T3.Vector3(x + Math.cos(a) * rx * q * k[i % n], y + Math.sin(a) * ry * q * k[i % n], z - this.cote * (1 - q) * (o.creux ?? 0)); };
    for (let r = 0; r < R; r++) for (let i = 0; i < n; i++) { const a = 1 - r / R, b = 1 - (r + 1) / R, t = couleur(teintes[r]); this.tri(pt(i, a), pt(i + 1, a), pt(i + 1, b), t, 1, { mat: 1, ...o }); if (b > 0) this.tri(pt(i, a), pt(i + 1, b), pt(i, b), t, 1, { mat: 1, ...o }); }
    return this;
  }
}

/** Fer de hache dans le plan XY d'un os « arme » (manche le long de +X) : tranchant vers sens·Y */
export function fer(f, x, sens, t, c, o = {}) {
  const bord = (r, h, e, cx = 0) => Array.from({ length: 9 }, (_, i) => { const k = i / 4 - 1; return [x + k * h * t + cx * t, sens * (r + (1 - k * k) * 0.16 * (r > 0.3 ? 1 : 0)) * t, e * t]; });
  for (const e of [-1, 1]) { f.nappe([bord(0.04, 0.2, 0.075 * e), bord(0.26, 0.24, 0.065 * e), bord(0.56, 0.5, 0.045 * e, -0.04)], c.fer, { ...o, entier: true, mat: 2 }); f.nappe([bord(0.56, 0.5, 0.045 * e, -0.04), bord(0.72, 0.68, 0, -0.06)], c.fil, { ...o, entier: true, mat: 2 }); }
}

const OS = ['bassin', 'torse', 'tete', 'brasG', 'avantG', 'armeG', 'brasD', 'avantD', 'armeD', 'cuisseG', 'tibiaG', 'cuisseD', 'tibiaD', 'teteG', 'teteD'];
export const N = Object.fromEntries(OS.map((n, i) => [n, i]));
export const cote = (n, s) => N[n + (s < 0 ? 'G' : 'D')];
const PERES = { torse: 'bassin', tete: 'torse', teteG: 'torse', teteD: 'torse', brasG: 'torse', avantG: 'brasG', armeG: 'avantG', brasD: 'torse', avantD: 'brasD', armeD: 'avantD', cuisseG: 'bassin', tibiaG: 'cuisseG', cuisseD: 'bassin', tibiaD: 'cuisseD' };

let geoFlamme = null;
/** Monte un personnage : f (formes), A (articulations : nom → [x, y, z]), P (pose : nom → [rx, ry, rz]), lueur : couleurs du flanc */
export function monter(f, A, P, { echelle = 1.15, flammes = [], feu = [0xff5a10, 0xffc050], lumiere = null, sol = null, cote: s = 0, metal = {}, opacite = 0.75 } = {}) {
  const gp = new T3.Group(), corps = new T3.Group(); corps.scale.setScalar(echelle); gp.add(corps);
  const os = OS.map(() => new T3.Bone()), o = Object.fromEntries(OS.map((n, i) => [n, os[i]]));
  for (const n in PERES) o[PERES[n]].add(o[n]);
  for (const n in A) o[n].position.set(...A[n]);
  for (const n in P) if (o[n]) { o[n].rotation.order = 'YXZ'; o[n].rotation.set(...P[n]); }
  if (P['+bassin']) o.bassin.position.add(new T3.Vector3(...P['+bassin']));
  const peau = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, side: T3.DoubleSide, skinning: true }); peau.color.setScalar(1.45);
  const vif = new T3.MeshBasicMaterial({ vertexColors: true, skinning: true, toneMapped: false, side: T3.DoubleSide });
  const mf = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.25, side: T3.DoubleSide, skinning: true, ...metal }); mf.color.setScalar(1.6);
  const m = new T3.SkinnedMesh(f.finir(true), [peau, vif, mf]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(o.bassin); m.bind(new T3.Skeleton(os, os.map(() => new T3.Matrix4())), new T3.Matrix4()); corps.add(m);
  if (!geoFlamme) { geoFlamme = new T3.ConeGeometry(1, 1, 6, 1, true); geoFlamme.translate(0, 0.42, 0); }
  const fm = feu.map(c => new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: opacite, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false }));
  // Flammes : [os, x, y, z, longueur, largeur, inclinaison vers l'extérieur du flanc, vers l'avant]
  for (const [n, x, y, z, l, e, ext = 0.7, av = 0] of flammes) { const g = new T3.Group(); g.position.set(x, y, z); g.rotation.set(s ? -s * ext : ext, 0, -av); for (const k of [0, 1]) { const c = new T3.Mesh(geoFlamme, fm[k]); c.scale.set(e * (k ? 0.55 : 1), l * (k ? 0.6 : 1), e * (k ? 0.55 : 1)); c.renderOrder = 5; g.add(c); } o[n].add(g); }
  if (lumiere) { const L = new T3.PointLight(lumiere.teinte, lumiere.force, lumiere.portee, 2); L.position.set(lumiere.x ?? 0.2, lumiere.y ?? 1.7, s ? -s * 0.95 : 0); corps.add(L); }
  // Lueur au sol du côté ouvert : on sait où frapper même quand le flanc est tourné à l'opposé de la caméra
  if (sol && s) {
    const pos = [], col = [], c = couleur(sol.teinte), R = sol.rayon, n = 28, an = [0, 0.3, 0.62, 1], fo = [1, 0.75, 0.3, 0], pt = (i, k) => { const a = (i / n - 0.5) * Math.PI * 0.96, bordF = Math.cos((i / n - 0.5) * Math.PI) ** 0.7; return [[Math.sin(a) * R * an[k], 0.06, -s * Math.cos(a) * R * an[k]], fo[k] * sol.force * (k ? bordF : 0.8)]; };
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) for (const [a, b] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]) { const [p, q] = pt(a, b); pos.push(...p); col.push(c.r * q, c.g * q, c.b * q); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    const q = new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false, toneMapped: false })); q.renderOrder = 2; gp.add(q);
  }
  return { gp, corps, o };
}
