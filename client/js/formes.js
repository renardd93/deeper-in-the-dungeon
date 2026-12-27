// Petit atelier de formes low-poly pour les modèles construits en code (araignées, nid) : on empile des
// volumes simples colorés face par face, puis on obtient une seule géométrie (un seul appel de dessin par matière).

import * as T3 from 'three';

// Hasard reproductible : tous les joueurs voient exactement le même décor
export function graine(n) {
  let s = n >>> 0;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.entre = (a, b) => a + f() * (b - a);
  return f;
}

const memo = new Map();
export function couleur(hex) {
  let c = memo.get(hex);
  if (!c) { c = new T3.Color(hex).convertSRGBToLinear(); memo.set(hex, c); }
  return c;
}

const AXE = new T3.Vector3(0, 1, 0);
const _m = new T3.Matrix4(), _q = new T3.Quaternion(), _v = new T3.Vector3(), _a = new T3.Vector3(), _b = new T3.Vector3(), _c = new T3.Vector3(), _e = new T3.Euler();
const UN = new T3.Vector3(1, 1, 1);

export class Forme {
  /** @param alea hasard (graine) ; @param nuance variation de luminosité d'une face à l'autre (0 = uni) */
  constructor(alea = graine(1), nuance = 0.1) { this.alea = alea; this.nuance = nuance; this.lots = []; }

  /**
   * Ajoute une géométrie three.js.
   * @param teinte couleur (hex) ou fonction (x, y, z du centre de la face) → hex
   * @param o { os : numéro d'os (0 par défaut), mat : numéro de matière (0 par défaut) }
   */
  geo(g, matrice, teinte, o = {}) {
    const mat = o.mat || 0, os = o.os || 0;
    const lot = this.lots[mat] || (this.lots[mat] = { pos: [], col: [], os: [] });
    const p = (g.index ? g.toNonIndexed() : g).attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1); _c.fromBufferAttribute(p, i + 2);
      const t = couleur(typeof teinte === 'function' ? teinte((_a.x + _b.x + _c.x) / 3, (_a.y + _b.y + _c.y) / 3, (_a.z + _b.z + _c.z) / 3) : teinte);
      const k = 1 + (this.alea() * 2 - 1) * this.nuance;
      for (const v of [_a, _b, _c]) {
        if (matrice) v.applyMatrix4(matrice);
        lot.pos.push(v.x, v.y, v.z); lot.col.push(t.r * k, t.g * k, t.b * k); lot.os.push(os);
      }
    }
    return this;
  }

  /** Boule à facettes (icosaèdre), étirée par [ex, ey, ez] ; bosse : irrégularité du contour */
  boule([x, y, z], r, [ex, ey, ez], teinte, o = {}) {
    const g = new T3.IcosahedronGeometry(1, o.detail ?? 1);
    if (o.bosse) {
      const p = g.attributes.position, dep = new Map();
      for (let i = 0; i < p.count; i++) {
        const cle = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
        if (!dep.has(cle)) dep.set(cle, 1 + (this.alea() * 2 - 1) * o.bosse);
        const k = dep.get(cle); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
      }
    }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    return this.geo(g, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), new T3.Vector3(r * ex, r * ey, r * ez)), teinte, o);
  }

  /** Tronc de cône du point a au point b (rayons ra et rb) */
  tige(a, b, ra, rb, teinte, o = {}) {
    const A = new T3.Vector3(...a), B = new T3.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new T3.CylinderGeometry(rb, ra, L, o.cotes || 6, 1, !!o.ouvert);
    return this.geo(g, _m.compose(A.add(B).multiplyScalar(0.5), _q.setFromUnitVectors(AXE, d.normalize()), UN), teinte, o);
  }

  /** Suite de troncs de cône : pts = [[x, y, z, rayon], …] */
  chaine(pts, teinte, o = {}) {
    for (let i = 0; i < pts.length - 1; i++) {
      const t = Array.isArray(teinte) ? teinte[i % teinte.length] : teinte;
      this.tige(pts[i].slice(0, 3), pts[i + 1].slice(0, 3), pts[i][3], pts[i + 1][3], t, o);
    }
    return this;
  }

  /** Nappe de quadrilatères : pts[i][j] = [x, y, z] ; teinte peut dépendre du centre de la face */
  nappe(pts, teinte, o = {}) {
    const v = [];
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < pts[0].length - 1; j++) {
      const a = pts[i][j], b = pts[i][j + 1], c = pts[i + 1][j + 1], d = pts[i + 1][j];
      v.push(...a, ...d, ...c, ...a, ...c, ...b);
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
    return this.geo(g, null, teinte, o);
  }

  /** Géométrie finale (un groupe par matière). avecOs : attributs pour un SkinnedMesh à os rigides */
  finir(avecOs = false) {
    const g = new T3.BufferGeometry(), pos = [], col = [], os = [];
    let debut = 0;
    this.lots.forEach((l, i) => {
      if (!l) return;
      const n = l.pos.length / 3;
      for (const v of l.pos) pos.push(v);
      for (const v of l.col) col.push(v);
      for (const v of l.os) os.push(v);
      g.addGroup(debut, n, i); debut += n;
    });
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    if (avecOs) {
      const si = new Uint16Array(os.length * 4), sw = new Float32Array(os.length * 4);
      os.forEach((b, i) => { si[i * 4] = b; sw[i * 4] = 1; });
      g.setAttribute('skinIndex', new T3.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new T3.BufferAttribute(sw, 4));
    }
    g.computeVertexNormals();
    return g;
  }
}
