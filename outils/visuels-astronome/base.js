// Outils communs aux propositions de visuels pour l'Astronome déchu, le boss du niveau 8 (bullet hell). Prototype : rien n'est branché au jeu.
// Repère : il regarde +X, sa droite est +Z, Y vers le haut, le sol est à y = 0. Unités du jeu (20 px). Une forme par pose, sans os.
// Matières : 0 peau et tissu, 1 lumineux, 2 laiton, 3 translucide (feu, nébuleuse), 4 nuit étoilée, 5 verre et pierre polie.
import { T3, Bete, graine, couleur, mix, rad, TOUR, V } from '/aveugle/base.js';
export { T3, graine, couleur, mix, rad, TOUR, V };

export class Corps extends Bete {
  /** Cercle gradué (armille) d'axe Y avant rotation r ; large : hauteur de la bande ; ep : épaisseur */
  armille(c, r, large, ep, rot, teinte, o = {}) {
    const g = new T3.LatheGeometry([[r - ep, -large], [r + ep, -large], [r + ep, large], [r - ep, large], [r - ep, -large]].map(p => new T3.Vector2(...p)), o.n || 44);
    return this.sous(c, rot, () => { this.geo(g, null, teinte, { mat: 2, ...o }); if (o.crans) for (let i = 0; i < o.crans; i++) { const a = i / o.crans * TOUR, gros = i % 3 === 0; this.geo(new T3.BoxGeometry(gros ? 0.2 : 0.12, large * 0.7, 0.05), new T3.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (r + ep), 0, Math.sin(a) * (r + ep)), o.cranT ?? teinte, { mat: o.cranMat ?? 2 }); } });
  }
  /** Roue dentée d'axe d */
  roue(c, d, r, ep, n, teinte, o = {}) {
    const q = new T3.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...d).normalize()), e = new T3.Euler().setFromQuaternion(q, 'ZYX');
    return this.sous(c, [e.x, e.y, e.z], () => { this.tige([0, -ep, 0], [0, ep, 0], r, r, teinte, { mat: 2, cotes: 16, ...o }); this.tige([0, -ep * 1.25, 0], [0, ep * 1.25, 0], r * 0.45, r * 0.45, o.coeur ?? teinte, { mat: 2, cotes: 8 }); for (let i = 0; i < n; i++) { const a = i / n * TOUR; this.geo(new T3.BoxGeometry(r * 0.3, ep * 1.7, r * 1.9 / n * 1.6), new T3.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * r * 1.06, 0, Math.sin(a) * r * 1.06), teinte, { mat: 2, ...o }); } });
  }
  /** Main libre : d direction des doigts, n côté de la paume ; doigts : longueur ; plie : de 0 (ouverte) à 1 (serrée) */
  paume(p, d, n, r, l, plie, peau, ongle, o = {}) {
    const D = V(...d).normalize(), N = V(...n); N.addScaledVector(D, -N.dot(D)).normalize(); const S = D.clone().cross(N), P = V(...p), at = (k, e, h) => { const q = P.clone().addScaledVector(D, k).addScaledVector(S, e).addScaledVector(N, h); return [q.x, q.y, q.z]; };
    this.geo(new T3.IcosahedronGeometry(1, 1), new T3.Matrix4().makeBasis(D, N, S).multiply(new T3.Matrix4().makeScale(r * 1.15, r * 0.5, r)).setPosition(...at(r * 0.6, 0, 0)), peau, o);
    for (let i = 0; i < 5; i++) { const pouce = i === 0, e = pouce ? -1 : (i - 2.5) * 0.52, L = l * (pouce ? 0.72 : [0, 0.92, 1.05, 1, 0.8][i]), b = pouce ? r * 0.35 : r * 1.35, ec = e * r * (pouce ? 0.85 : 1), ev = e * L * (pouce ? 0.55 : 0.34) * (1 - plie * 0.6), c = plie * L;
      this.tube([[...at(b, ec, 0), r * 0.27], [...at(b + L * (0.5 - plie * 0.1), ec + ev * 0.6, c * 0.25), r * 0.24], [...at(b + L * (0.85 - plie * 0.4), ec + ev, c * 0.7), r * 0.18]], peau, { n: 4, cotes: 5, haut: n, ...o }); this.griffe(at(b + L * (0.82 - plie * 0.4), ec + ev, c * 0.68), at(b + L * (1.15 - plie * 0.65), ec + ev * 1.15, c * 1.05), r * 0.16, ongle ?? peau, { courbe: [0, 0, 0], mat: o.mat ?? 0 }); }
    return this;
  }
  /** Chaîne de maillons de a à b, creux : hauteur dont elle pend */
  maillons(a, b, n, e, teinte, creux = 0) { const A = V(...a), B = V(...b); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, p = A.clone().lerp(B, u); p.y -= Math.sin(u * Math.PI) * creux; const d = B.clone().sub(A); d.y -= Math.cos(u * Math.PI) * Math.PI * creux; d.normalize(); const q = new T3.Quaternion().setFromUnitVectors(V(1, 0, 0), d).multiply(new T3.Quaternion().setFromAxisAngle(V(1, 0, 0), i % 2 ? Math.PI / 2 : 0)); this.geo(new T3.TorusGeometry(e, e * 0.3, 4, 8), new T3.Matrix4().compose(p, q, V(1.35, 0.85, 1)), teinte, { mat: 2 }); } return this; }
  /** Étoiles et constellations semées sur les faces d'une matière déjà dessinée */
  etoiler(source, n, teintes, o = {}) {
    const l = this.lots[source], al = graine(o.g || 31), P = [], A = V(0, 0, 0), B = V(0, 0, 0), D = V(0, 0, 0); if (!l) return this; const nf = l.pos.length / 9;
    for (let k = 0; k < n * 6 && P.length < n; k++) { const i = Math.floor(al() * nf) * 9; A.fromArray(l.pos, i); B.fromArray(l.pos, i + 3); D.fromArray(l.pos, i + 6); const N = B.clone().sub(A).cross(D.clone().sub(A)); if (N.length() < (o.aire ?? 0.01)) continue; N.normalize(); const c = A.clone().add(B).add(D).multiplyScalar(1 / 3); if (o.centre && N.dot(c.clone().sub(V(...o.centre))) < 0) N.negate(); if (P.some(q => q.c.distanceTo(c) < (o.ecart ?? 0.22))) continue; P.push({ c: c.addScaledVector(N, 0.015), N }); }
    const M = this.M; this.M = null;
    P.forEach(({ c }, i) => { const r = (o.r ?? 0.045) * (i % 5 === 0 ? 2 : al.entre(0.6, 1.1)); this.geo(new T3.OctahedronGeometry(r, 0), new T3.Matrix4().setPosition(c.x, c.y, c.z), teintes[i % teintes.length], { mat: 1, os: 1 }); });
    if (o.liens) { let faits = 0; for (let i = 0; i < P.length && faits < o.liens; i++) for (let j = i + 1; j < P.length; j++) { const d = P[i].c.distanceTo(P[j].c); if (d < (o.lienMax ?? 0.75) && d > 0.2 && P[i].N.dot(P[j].N) > 0.72 && al() < 0.5) { const a = P[i].c.clone().addScaledVector(P[i].N, 0.03), b = P[j].c.clone().addScaledVector(P[j].N, 0.03); this.tige([a.x, a.y, a.z], [b.x, b.y, b.z], 0.014, 0.014, o.lienT ?? teintes[0], { mat: 1, cotes: 3, os: 1 }); faits++; break; } } }
    this.M = M; return this;
  }
}

// ---------- lueurs ----------
let degrade = null;
/** Halo doux, face à la caméra */
export function halo(r, teinte, force = 0.6) {
  if (!degrade) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(0.6, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); degrade = new T3.CanvasTexture(c); }
  const s = new T3.Sprite(new T3.SpriteMaterial({ map: degrade, color: couleur(teinte), opacity: force, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); s.scale.setScalar(r * 2); s.renderOrder = 8; return s;
}
const lum = (o = {}) => new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, side: T3.DoubleSide, ...o });
const bruit = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 3.1 + 1.7 * Math.sin(y * 2.3 + z)) * Math.cos(z * 2.7 + 1.3 * Math.sin(x * 1.9 - y));
/** Étoile : boule de feu à facettes, langues de feu, halos. o.n langues, o.l longueur, o.coeur teinte du centre, o.bord teinte du bord */
export function etoile(r, o = {}) {
  const g = new T3.Group(), f = new Corps(o.g || 8, 0.05), al = graine((o.g || 8) + 1), k0 = o.coeur ?? 0xfff6d0, k1 = o.milieu ?? 0xffc040, k2 = o.bord ?? 0xff6a14;
  f.boule([0, 0, 0], r, [1, 1, 1], (x, y, z) => { const b = bruit(x * 1.3, y * 1.3, z * 1.3); return b > 0.55 ? mix(k1, k0, (b - 0.55) * 3) : mix(k2, k1, b * 1.9); }, { detail: 3, mat: 1, bosse: 0.02 });
  const m = new T3.Mesh(f.finir(), [null, lum()]); g.add(m);
  const q = new Corps(3, 0.1), n = o.n ?? 46; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, s = Math.sqrt(1 - y * y), d = V(Math.cos(a) * s, y, Math.sin(a) * s), L = r * (o.l ?? 0.7) * al.entre(0.35, 1.15), e = V(al.entre(-1, 1), al.entre(-1, 1), al.entre(-1, 1)).cross(d).multiplyScalar(0.28 * L), p = (k, w) => { const v = d.clone().multiplyScalar(r * 0.9 + L * k).addScaledVector(e, w); return [v.x, v.y, v.z]; }; q.chaine([[...p(0, 0), r * 0.17], [...p(0.55, 1), r * 0.1], [...p(1, 0.3), 0.005]], [k1, k2], { mat: 1, cotes: 5 }); }
  const c = new T3.Mesh(q.finir(), [null, lum({ transparent: true, opacity: 0.8, blending: T3.AdditiveBlending, depthWrite: false })]); c.renderOrder = 5; g.add(c);
  g.add(halo(r * 2.1, k1, 0.55 * (o.halo ?? 1)), halo(r * 4.4, k2, 0.42 * (o.halo ?? 1))); return g;
}

/** Les quatre astres, les mêmes pour toutes les propositions. r : rayon */
export function astre(nom, r = 1) {
  const f = new Corps({ braise: 21, givre: 22, annelee: 23, lune: 24 }[nom], 0.08), g = new T3.Group();
  if (nom === 'braise') { f.boule([0, 0, 0], 0.97, [1, 1, 1], (x, y, z) => mix(0xff9a20, 0xff3408, bruit(x * 2, y * 2, z * 2)), { mat: 1, detail: 2 }); const t = new T3.IcosahedronGeometry(1, 2), al = graine(4), p = t.attributes.position, tri = new T3.BufferGeometry(), v = []; for (let i = 0; i < p.count; i += 3) { if (al() < 0.3) continue; const a = [0, 1, 2].map(k => V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))), c = a[0].clone().add(a[1]).add(a[2]).multiplyScalar(1 / 3), h = al.entre(1.02, 1.12); for (const q of a) { q.lerp(c, 0.12).multiplyScalar(h); v.push(q.x, q.y, q.z); } } tri.setAttribute('position', new T3.Float32BufferAttribute(v, 3)); f.geo(tri, null, (x, y) => (y > 0.3 ? 0x6a2418 : 0x45140e), { mat: 0 }); g.add(halo(2.3, 0xff4a10, 0.55)); }
  if (nom === 'givre') { f.boule([0, 0, 0], 0.92, [1, 1, 1], (x, y, z) => mix(0x3a8ae0, 0xc8f0ff, bruit(x * 1.6, y * 2.4, z * 1.6)), { mat: 5, detail: 2, bosse: 0.03 }); const al = graine(6); for (let i = 0; i < 16; i++) { const y = 1 - (i + 0.5) / 16 * 2, a = i * 2.4, s = Math.sqrt(1 - y * y), d = [Math.cos(a) * s, y, Math.sin(a) * s], l = al.entre(1.2, 1.6); f.tige(d.map(q => q * 0.8), d.map(q => q * l), 0.2, 0.01, i % 2 ? 0xe4f8ff : 0x8cd0ff, { mat: 5, cotes: 5 }); } g.add(halo(2.3, 0x3a9cff, 0.5)); }
  if (nom === 'annelee') { f.boule([0, 0, 0], 0.88, [1, 0.94, 1], (x, y) => [0xe8b858, 0xc88a34, 0xf4d890, 0xb87428][Math.abs(Math.floor(y * 4.5 + 10)) % 4], { mat: 5, detail: 3, rz: 0.1 }); for (const [a, b, t] of [[1.2, 1.5, 0xf4d078], [1.56, 1.88, 0xc89238], [1.92, 2.02, 0xffe8a8]]) { const c = R => Array.from({ length: 41 }, (_, i) => [Math.cos(i / 40 * TOUR) * R, 0, Math.sin(i / 40 * TOUR) * R]); f.sous([0, 0, 0], [0.38, 0, 0.28], () => f.nappe([c(a), c(b)], t, { mat: 1 })); } g.add(halo(2.4, 0xffb030, 0.35)); }
  if (nom === 'lune') { f.boule([0, 0, 0], 0.92, [1, 1, 1], (x, y, z) => (bruit(x * 2.2, y * 2.2, z * 2.2) > 0.7 ? 0x0c0814 : 0x1e1430), { mat: 5, detail: 2, bosse: 0.03 }); for (const [R, e, t] of [[1.25, 0.05, 0xc070ff], [1.5, 0.03, 0x8038e0]]) f.tore([0, 0, 0], [0.35, 1, 0.25], R, e, t, { mat: 1, n: 30, cotes: 4 }); g.add(halo(2.5, 0x8a30ff, 0.6)); }
  const m = new T3.Mesh(f.finir(), matieres()); m.castShadow = true; g.add(m); g.scale.setScalar(r); return g;
}

export function matieres({ peau = {}, laiton = {}, trans = {}, nuit = {}, verre = {} } = {}) {
  const S = o => new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T3.DoubleSide, ...o });
  const m = [S({ roughness: 0.75, ...peau }), lum(), S({ roughness: 0.34, metalness: 0.35, ...laiton }), lum({ transparent: true, opacity: 0.5, depthWrite: false, ...trans }), S({ roughness: 0.5, emissive: 0x0a0c30, ...nuit }), S({ roughness: 0.3, ...verre })];
  m[0].color.setScalar(1.4); m[2].color.setScalar(1.75); m[4].color.setScalar(1.5); m[5].color.setScalar(1.4); return m;
}
/** Monte le corps. lueurs : [{ c, r, force, t: [loin, milieu, près] }] : les faces tournées vers l'astre s'embrasent */
export function monter(f, { lueurs = [], matiere = {}, ajouts = [] } = {}) {
  const gp = new T3.Group(), os = f.lots.flatMap(l => (l ? l.os : [])), g = f.finir(), m = new T3.Mesh(g, matieres(matiere)); m.castShadow = m.receiveShadow = true; gp.add(m);
  if (lueurs.length) {
    const p = g.attributes.position, N = g.attributes.normal, col = new Float32Array(p.count * 3), al = graine(5);
    for (let i = 0; i < p.count; i += 3) { if (os[i] === 1) continue; const c = [0, 1, 2].reduce((s, k) => s.add(V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))), V(0, 0, 0)).multiplyScalar(1 / 3), n = V(N.getX(i), N.getY(i), N.getZ(i));
      for (const q of lueurs) { const d = V(...q.c).sub(c), D = d.length(), w = Math.max(0, 1 - D / q.r) * (q.force ?? 1) * (0.45 + 0.55 * Math.abs(n.dot(d.normalize()))) * (0.9 + al() * 0.2); if (w <= 0) continue; const T = (q.t || [0xb01c04, 0xff6a10, 0xffd070]).map(couleur), t = T[0].clone().lerp(T[1], Math.min(1, w * 2)); if (w > 0.5) t.lerp(T[2], (w - 0.5) * 2); t.multiplyScalar(Math.pow(Math.min(1, w), 0.9)); for (let k = 0; k < 3; k++) { col[(i + k) * 3] += t.r; col[(i + k) * 3 + 1] += t.g; col[(i + k) * 3 + 2] += t.b; } } }
    const gl = new T3.BufferGeometry(); gl.setAttribute('position', p); gl.setAttribute('color', new T3.BufferAttribute(col, 3)); const e = new T3.Mesh(gl, lum({ transparent: true, blending: T3.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); e.renderOrder = 4; gp.add(e);
  }
  for (const [o, x, y, z] of ajouts) { o.position.set(x, y, z); gp.add(o); }
  return gp;
}
/** Tête de vieil homme, regarde +X, menton vers -Y. o : peau, peau2, barbe, barbe2, oeil, bandeau, cheveux, longueur de barbe, vent (les mèches flottent) */
export function vieillard(f, o) {
  const al = graine(o.g || 12); f.crane([0, 0.12, 0], 1, [0.98, 1.08, 0.84], [[[0.9, 0.12, 0.38], 0.36, 0.28], [[0.9, 0.12, -0.38], 0.36, 0.28], [[0.45, -0.35, 0.85], 0.5, 0.16], [[0.45, -0.35, -0.85], 0.5, 0.16]], (q, x, y) => (q > 0.05 ? mix(o.peau, o.peau2, q * 1.3) : o.peau), { detail: 3 });
  f.tube([[0.86, 0.3, 0, 0.1], [1.08, 0.0, 0, 0.13], [1.14, -0.2, 0, 0.17], [0.92, -0.28, 0, 0.1]], o.peau, { n: 7, cotes: 6 });
  for (const s of [-1, 1]) { f.tube([[0.9, 0.42, 0.1 * s, 0.09], [0.92, 0.48, 0.36 * s, 0.12], [0.66, 0.36, 0.66 * s, 0.05]], o.barbe, { n: 6, cotes: 5 }); f.boule([0.1, 0, 0.86 * s], 0.24, [0.75, 1.1, 0.35], o.peau2, { detail: 1 }); if (!o.bandeau) f.boule([0.76, 0.17, 0.33 * s], 0.15, [0.8, 0.85, 1.1], o.oeil, { mat: 1, detail: 1, os: 1 }); }
  if (o.bandeau) f.tube([[0.95, 0.2, 0, 0.1, 0.2], [0.6, 0.2, 0.72, 0.09, 0.19], [-0.4, 0.22, 0.86, 0.08, 0.17], [-1.02, 0.25, 0, 0.1, 0.16], [-0.4, 0.22, -0.86, 0.08, 0.17], [0.6, 0.2, -0.72, 0.09, 0.19], [0.95, 0.2, -0.01, 0.1, 0.2]], o.bandeau, { n: 20, cotes: 6 });
  f.boule([0.72, -0.62, 0], 0.2, [0.7, 0.8, 1.2], 0x2a0e12, { detail: 1 });      // bouche entrouverte
  const B = o.longueur ?? 2, n = o.meches ?? 26, w = o.vent ?? 0; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.7, x = Math.cos(a) * 0.72 + 0.1, z = Math.sin(a) * 0.74, y = -0.42 + Math.abs(Math.sin(a)) * 0.34 - (i % 2) * 0.12, l = B * (1 - Math.abs(a) / 2.3) * al.entre(0.75, 1.1) + 0.3, ec = al.entre(-0.25, 0.25); f.tube([[x, y, z, 0.13], [x + 0.18 + w * 0.2, y - l * 0.4, z * 0.85 + ec * 0.5, 0.15], [x + 0.02 + w * al.entre(0.2, 0.7), y - l * 0.75, z * 0.5 + ec, 0.1], [x - 0.12 + w * al.entre(0.4, 1.3), y - l, z * 0.35 + ec * 1.6 + w * al.entre(-0.4, 0.4), 0.01]], i % 3 ? o.barbe : o.barbe2, { n: 7, cotes: 5 }); }
  for (const s of [-1, 1]) f.tube([[0.95, -0.36, 0.06 * s, 0.1], [0.92, -0.5, 0.36 * s, 0.12], [0.7, -0.95, 0.62 * s, 0.02]], o.barbe, { n: 6, cotes: 5 });
  const h = o.cheveux ?? 24; for (let i = 0; i < h; i++) { const a = al.entre(1.15, TOUR - 1.15), x = Math.cos(a) * 0.82 - 0.05, z = Math.sin(a) * 0.76, y = al.entre(0.15, 0.55), l = al.entre(0.8, 1.5) * (o.hl ?? 1), m = w ? al.entre(0.1, 0.9) * w : -1; f.tube([[x, y, z, 0.13], [x * 1.35, y + 0.1 + m * 0.1, z * 1.35, 0.13], [x * (1.35 + 0.4 * w) - 0.1, y + m * l * 0.5, z * (1.35 + 0.5 * w), 0.09], [x * (1.3 + 0.9 * w) - 0.2, y + m * l, z * (1.25 + 0.9 * w), 0.01]], i % 3 ? o.barbe : o.barbe2, { n: 6, cotes: 5 }); }
}
