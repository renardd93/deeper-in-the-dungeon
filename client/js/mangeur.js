// Le Mangeur d'astres, boss du niveau 8 : un morceau de nuit à quatre bras, une tête en croissant de lune, une étoile qui brûle au creux du ventre. Construit en code.
// Il flotte. Chaque bras est plié par le calcul vers l'endroit où la main doit être (POSES) ; les côtes s'écartent quand il ouvre la gueule de son ventre.
// Pendant la supernova, un second corps, solaire, prend la place du premier ; ensuite il retombe, éteint, sur ses quatre mains.
import { T3, Corps, etoile, halo, mix, graine, matieres, bruit, TOUR, V } from './astral.js';

const C = { nuit: 0x1a2070, nuit2: 0x101344, prune: 0x4c2292, rose: 0xa83c98, lune: 0xdcdcec, lune2: 0xa8a8c8, lune3: 0xf4f0ff };
const BRAS = 1.85, AVANT = 1.95, COU = [0.12, 5.7, 0], EPAULES = [[0, 4.85, 0.85], [0, 4.85, -0.85], [0.05, 4.1, 0.82], [0.05, 4.1, -0.82]];
// Où vont les mains : [position, direction des doigts, côté de la paume] pour la main du haut, puis celle du bas ; z et dz sont retournés pour le côté gauche
const POSES = {
  repos: [[[0.5, 5.9, 2.75], [0.5, 0.35, 0.8], [0, 1, 0]], [[1.75, 2.85, 2.1], [0.9, 0.15, 0.45], [0, 1, 0]]],
  pose: [[[0.3, 5.6, 2.9], [0.3, 0.1, 1], [0, 1, 0]], [[2.0, 2.3, 2.3], [1, -0.3, 0.4], [0, -1, 0]]],
  leve: [[[0.3, 7.7, 1.9], [0.15, 1, 0.25], [1, 0, 0]], [[0.9, 3.9, 2.7], [0.3, 0.8, 0.5], [1, 0, 0]]],
  ecarte: [[[0.1, 5.5, 3.5], [0.2, 0.3, 1], [1, 0, 0]], [[0.5, 3.3, 3.4], [0.3, 0, 1], [1, 0, 0]]],
  serre: [[[1.7, 5.2, 0.7], [0.7, 0.6, -0.5], [0, 0, -1]], [[1.8, 3.6, 0.8], [0.7, -0.2, -0.5], [0, 0, -1]]],
  tir: [[[2.5, 5.3, 1.7], [0.25, 1, 0.3], [1, 0, 0]], [[2.6, 3.4, 2.1], [0.25, 0.7, 0.6], [1, 0, 0]]],
  fend: [[[0.2, 6.5, 3.0], [0.1, 0.9, 0.6], [1, 0, 0]], [[1.05, 3.5, 1.25], [0.6, 0, -0.8], [-0.3, 0, -1]]],
  tempes: [[[0.9, 6.9, 1.55], [0.4, 0.8, -0.3], [0, 0, -1]], [[1.0, 3.2, 3.1], [0.4, 0.2, 1], [1, 0, 0]]],
  arriere: [[[-1.3, 6.3, 2.5], [-0.5, 0.7, 0.5], [0, 0, 1]], [[-0.9, 3.1, 2.8], [-0.4, -0.3, 1], [0, 0, 1]]],
  soleil: [[[0.2, 7.3, 2.75], [0.1, 1, 0.5], [1, 0, 0]], [[0.9, 3.7, 3.45], [0.3, 0.25, 1], [1, 0, 0]]],
  terre: [[[2.3, 3.1, 2.3], [1, 0.1, 0.5], [0, -1, 0]], [[1.2, 2.3, 2.0], [0.8, 0.1, 0.6], [0, -1, 0]]],
};
const DE = { entree: 'serre', pose: 'pose', dessine: 'leve', maree: 'ecarte', retient: 'serre', reflue: 'serre', leve: 'tir', mains: 'tir', pluie: 'leve', inspire: 'ecarte', gueule: 'fend', mord: 'fend', invoque: 'leve', aligne: 'tempes', rayon: 'tempes', cri: 'arriere', avaleTout: 'serre', nova: 'soleil', effondre: 'terre', epuise: 'terre', affame: 'serre' };

/** Un corps complet, en morceaux. soleil : la version embrasée */
function corps(soleil) {
  const ciel = (x, y, z) => {
    if (soleil) { const d = Math.hypot(x - 0.2, (y - 4) * 0.9, z); return d < 1.1 ? 0xfff0b0 : d < 2.0 ? mix(0xffe080, 0xffa030, (d - 1.1) / 0.9) : mix(0xffa030, 0xe03c0c, (d - 2.0) / 2.0); }
    const d = Math.hypot(x, y - 4.2, z), b = bruit(x * 0.8, y * 0.8, z * 0.8); return d > 2.1 ? mix(C.nuit, C.prune, (d - 2.1) / 1.6) : b > 0.66 ? 0x2e2a86 : b < 0.3 ? C.nuit2 : C.nuit;
  }, m = { mat: soleil ? 1 : 4 };
  const mats = matieres({ trans: { opacity: soleil ? 0.6 : 0.45 }, nuit: { emissive: 0x070824 } });
  const poser = f => { const q = new T3.Mesh(f.finir(), mats); q.castShadow = !soleil; q.frustumCulled = false; return q; };
  const gp = new T3.Group(), buste = new T3.Group(); gp.add(buste);
  // Torse long et creusé, hanches fines
  const f = new Corps(844, 0.09);
  f.tube([[-0.1, 2.3, 0, 0.3, 0.24], [-0.05, 2.9, 0, 0.44, 0.3], [0, 3.6, 0, 0.72, 0.46], [0.05, 4.35, 0, 0.98, 0.56], [0, 4.95, 0, 0.9, 0.42], [0.05, 5.25, 0, 0.3]], ciel, { n: 16, cotes: 14, haut: [1, 0, 0], ...m });
  EPAULES.forEach((e, i) => f.boule(e, i < 2 ? 0.34 : 0.28, [1, 1, 1], ciel, { detail: 2, ...m }));
  f.tube([[0.03, 5.15, 0, 0.24], [0.12, 5.75, 0, 0.17]], ciel, { n: 4, cotes: 8, haut: [1, 0, 0], ...m });
  if (!soleil) { f.boule([0.28, 3.55, 0], 0.5, [0.55, 1.15, 0.9], 0x06040e, { mat: 5, detail: 2 }); f.etoiler(4, 90, [0xffffff, 0xffe8a0, 0xa8d8ff, 0xffb0e8], { r: 0.045, liens: 30, lienMax: 0.65, ecart: 0.17, lienT: 0x9ab8ff, aire: 0.004 }); }
  buste.add(poser(f));
  // Traîne de nébuleuse : deux nappes de voiles qui ondulent
  const traines = [0, 1].map(n => {
    const q = new Corps(850 + n, 0.09), al = graine(77 + n); if (!n) q.tube([[-0.1, 0, 0, 0.3], [-0.25, -0.75, 0.25, 0.42], [-0.85, -1.4, 0.15, 0.34], [-1.7, -1.7, -0.55, 0.03]], (x, y, z) => ciel(x, y + 2.35, z), { n: 14, cotes: 9, haut: [1, 0, 0], ...m });
    for (let i = n; i < 15; i += 2) { const a = i / 15 * TOUR, l = al.entre(1.3, 2.3), t = al.entre(0.5, 1.3); q.tube([0, 0.35, 0.7, 1].map((u, j) => { const b = a + u * t, r = 0.3 + u * (0.6 + 0.5 * al()); return [-0.12 + Math.cos(b) * r - u * 0.5, 0.2 - u * l, Math.sin(b) * r, [0.16, 0.24, 0.15, 0.01][j], [0.05, 0.07, 0.05, 0.01][j]]; }), soleil ? (i % 4 < 2 ? 0xff7a1c : 0xffc040) : [C.prune, 0x4a3ac0, C.rose][i % 3], { n: 9, cotes: 5, haut: [1, 0, 0], mat: i % 4 < 2 ? 3 : soleil ? 1 : 4 }); }
    const g = new T3.Group(); g.position.set(0, 2.35, 0); g.add(poser(q)); buste.add(g); return g;
  });
  // Les côtes : deux volets qui s'écartent
  const cotes = soleil ? [] : [1, -1].map(s => {
    const q = new Corps(860, 0.06); for (let i = 0; i < 5; i++) { const y = 0.55 - i * 0.26, r = [0.5, 0.58, 0.58, 0.52, 0.42][i]; q.tube([[0, y + 0.1, (r + 0.14 - 0.66) * s, 0.07], [0.42, y + 0.04, (r * 0.85 - 0.66) * s, 0.06], [0.58, y - 0.04, (r * 0.32 - 0.66) * s, 0.015]], C.lune2, { n: 6, cotes: 5, mat: 5 }); }
    const g = new T3.Group(); g.position.set(0.1, 3.55, 0.66 * s); g.add(poser(q)); buste.add(g); return { g, s };
  });
  // Bras : deux segments le long de +X, et une main
  const bras = EPAULES.map((e, i) => {
    const haut = new Corps(870 + i, 0.08), bas = new Corps(880 + i, 0.08), main = new Corps(890 + i, 0.08), s = i % 2 ? -1 : 1, t = (k, l) => (x, y, z) => ciel(x * 0.4 * k + 0.6 * k, 4.4 + y, (1 + k + x * 0.5) * 1);
    haut.tube([[0, 0, 0, 0.25], [BRAS * 0.5, 0.05, 0, 0.21], [BRAS, 0, 0, 0.13]], t(0), { n: 7, cotes: 8, ...m }); haut.boule([BRAS, 0, 0], 0.17, [1, 1, 1], t(0), { detail: 1, ...m });
    bas.tube([[0, 0, 0, 0.13], [AVANT * 0.35, 0.03, 0, 0.18], [AVANT, 0, 0, 0.1]], t(1), { n: 7, cotes: 8, ...m });
    main.paume([0, 0, 0], [1, 0, 0], [0, 1, 0], 0.22, 0.78, 0.3, soleil ? 0xffa030 : C.prune, soleil ? 0xfff0c0 : C.rose, m);
    const o = { h: poser(haut), b: poser(bas), m: poser(main), e: V(...e), s, i, c: V(0, 0, 0), p: V(0.5, 5, 2 * s), d: V(1, 0, 0), n: V(0, 1, 0) }; buste.add(o.h, o.b, o.m); return o;
  });
  // Tête : un croissant couché, pointes en l'air, un sourire au creux de la lune ; ou un visage d'or couronné de rayons
  const t = new Corps(899, 0.07), T = [0.08, 1.15, 0], tete = new T3.Group(); tete.position.set(...COU); buste.add(tete);
  if (!soleil) t.sous(T, [0, 0, 0.22], () => {
    const n = 15, pts = Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1, a = -Math.PI / 2 + u * 2.42, e = Math.pow(Math.cos(u * Math.PI / 2), 0.72); return [0, Math.sin(a) * 1.02, Math.cos(a) * 1.08, 0.02 + 0.58 * e, 0.02 + 0.46 * e]; });
    t.tube(pts, (x, y, z) => { const b = bruit(x * 2.4, y * 2.4, z * 2.4); return b > 0.8 ? C.lune2 : b < 0.18 ? C.lune3 : C.lune; }, { n: 34, cotes: 12, haut: [1, 0, 0], mat: 5 });
    const face = (y, z) => { const u = Math.min(1, Math.abs(Math.atan2(z / 1.08, -y / 1.02)) / 2.42), e = Math.pow(Math.cos(u * Math.PI / 2), 0.72), o = (Math.hypot(y / 1.02, z / 1.08) - 1) * 1.05 / (0.02 + 0.58 * e); return (0.02 + 0.46 * e) * Math.sqrt(Math.max(0, 1 - o * o)); };
    for (const s of [-1, 1]) { const x = face(-0.72, 0.44); t.boule([x - 0.03, -0.72, 0.44 * s], 0.23, [0.45, 0.6, 1.1], 0x120a24, { mat: 5, detail: 1, rx: -0.5 * s }); t.boule([x + 0.03, -0.73, 0.42 * s], 0.13, [0.6, 0.62, 1.2], 0xffe070, { mat: 1, detail: 1, rx: -0.5 * s }); }
    sourire(t, face, 0.86, -1.24, 0.42, 0.17, 0x1a0820, 5, 0xffffff);
  });
  else t.sous(T, [0, 0, 0.2], () => {
    t.boule([0, 0, 0], 1.12, [0.5, 1, 1], (x, y, z) => mix(0xfff4c0, 0xffb030, Math.hypot(y, z) * 1.1 - 0.1), { mat: 1, detail: 3 });
    for (let i = 0; i < 20; i++) { const a = i / 20 * TOUR, l = i % 2 ? 2.15 : 3.0, w = 0.15, p = (r, b) => [0, Math.sin(b) * r, Math.cos(b) * r], o = i % 2 ? 0.16 : 0; t.nappe([[p(1.0, a - w), p(1.0, a + w)], [p((1 + l) / 2, a - w * 0.5 + o), p((1 + l) / 2, a + w * 0.5 + o)], [p(l, a - 0.01), p(l, a + 0.01)]], (x, y, z) => mix(0xffe890, 0xff5a10, (Math.hypot(y, z) - 1) / 1.8), { mat: 1 }); }
    const face = (y, z) => 0.56 * Math.sqrt(Math.max(0, 1 - (y * y + z * z) / 1.254)); for (const s of [-1, 1]) t.boule([face(0.2, 0.42), 0.2, 0.42 * s], 0.24, [0.3, 0.5, 1.15], 0x7a1404, { mat: 1, detail: 1, rx: -0.45 * s });
    sourire(t, face, 0.78, -0.5, 0.5, 0.2, 0x7a1404, 1, 0xfffbe0);
  });
  tete.add(poser(t));
  return { gp, buste, traines, cotes, bras, tete, mats };
}
function sourire(t, face, large, bas, creux, haut, teinte, mat, dents) {
  const L = Array.from({ length: 17 }, (_, i) => { const u = i / 16 * 2 - 1, z = u * large, y = bas + u * u * creux, h = haut * (1 - u * u) + 0.012; return [[face(y + h, z) + 0.015, y + h, z], [face(y, z) + 0.03, y, z], [face(y - h, z) + 0.015, y - h, z]]; }); t.nappe(L, teinte, { mat });
  for (let i = 1; i < 16; i++) { const [a, c, b] = L[i], m = a[1] - b[1]; t.tige([a[0] + 0.03, a[1], a[2]], [c[0] + 0.06, a[1] - m * 0.62, a[2]], 0.052, 0.01, dents, { mat, cotes: 4 }); t.tige([b[0] + 0.03, b[1], b[2] + 0.05], [c[0] + 0.05, b[1] + m * 0.5, b[2] + 0.05], 0.045, 0.01, dents, { mat, cotes: 4 }); }
}

const X = V(1, 0, 0), _u = V(0, 0, 0), _v = V(0, 0, 0), _w = V(0, 0, 0), _m = new T3.Matrix4();
/** Plie un bras : la main en p, le coude du côté de creux */
function plier(o) {
  _u.copy(o.p).sub(o.e); let d = _u.length(); const max = BRAS + AVANT - 0.05; if (d > max) { o.p.copy(o.e).addScaledVector(_u.normalize(), max); d = max; } else _u.normalize();
  const a = (BRAS * BRAS - AVANT * AVANT + d * d) / (2 * d), h = Math.sqrt(Math.max(0, BRAS * BRAS - a * a));
  _v.set(-0.55, o.i < 2 ? -0.5 : -0.75, 0.75 * o.s); _v.addScaledVector(_u, -_v.dot(_u)).normalize();      // les coudes pointent vers l'extérieur, en arrière
  o.c.copy(o.e).addScaledVector(_u, a).addScaledVector(_v, h);
  o.h.position.copy(o.e); o.h.quaternion.setFromUnitVectors(X, _w.copy(o.c).sub(o.e).normalize());
  o.b.position.copy(o.c); o.b.quaternion.setFromUnitVectors(X, _w.copy(o.p).sub(o.c).normalize());
  _u.copy(o.d).normalize(); _v.copy(o.n).addScaledVector(_u, -o.n.dot(_u)).normalize(); _w.copy(_u).cross(_v); o.m.position.copy(o.p); o.m.quaternion.setFromRotationMatrix(_m.makeBasis(_u, _v, _w));
}

export function creerMangeur() {
  const gp = new T3.Group(), nuit = corps(false), jour = corps(true); gp.add(nuit.gp, jour.gp); jour.gp.visible = false;
  const ventre = etoile(0.24, { n: 16, l: 0.7, halo: 0.9 }); ventre.position.set(0.45, 3.5, 0); nuit.buste.add(ventre);
  const noyau = etoile(0.16, { n: 12, l: 0.9, halo: 0.8, coeur: 0xffffff, milieu: 0xd8e8ff, bord: 0x80a8ff }); noyau.position.set(-0.02, 1.65, 0); nuit.tete.add(noyau);
  const gloires = [halo(4, 0xff9a30, 0.45), halo(7.5, 0xff5a10, 0.42)]; gloires[0].position.set(0.2, 6.8, 0); gloires[1].position.set(0, 4.4, 0); jour.buste.add(...gloires);
  // Sa protection : une coquille de verre étoilée, tant que des planètes tournent
  const coque = new T3.Mesh(new T3.IcosahedronGeometry(3.1, 2), new T3.MeshBasicMaterial({ color: 0x5a8aff, wireframe: true, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false, fog: false })); coque.position.y = 4; coque.scale.y = 1.15; gp.add(coque);
  let ouvert = 0, chute = 0, feu = 0, garde = 0, jet = 0, nod = 0, mort = 0;
  const q3 = V(0, 0, 0);
  return {
    gp,
    /** Il vient de lancer une planète, ou de mordre */
    frapper() { jet = 1; },
    /** Main n° i, dans la scène */
    main(i, v) { return v.copy((feu > 0.5 ? jour : nuit).bras[i].p).applyMatrix4((feu > 0.5 ? jour : nuit).buste.matrixWorld); },
    maj(dt, b, x, z, t) {
      const st = b.d > 0 ? 'mort' : b.st, k = b.td > 0 ? Math.min(1, Math.max(0, 1 - b.tm / b.td)) : 1, v = Math.min(1, dt * 5), L = (a, c, e = v) => a + (c - a) * e;
      const solaire = b.nv !== undefined, bas = st === 'effondre' || st === 'epuise' || st === 'mort';
      feu = solaire || st === 'avaleTout' && k > 0.85 ? 1 : 0; jour.gp.visible = feu > 0; nuit.gp.visible = !feu;
      const r = feu ? jour : nuit; if (feu && !jour.reveil) { jour.reveil = true; jour.bras.forEach((o, i) => { o.p.copy(nuit.bras[i].p); }); } else if (!feu) jour.reveil = false;
      ouvert = L(ouvert, b.bo || st === 'inspire' ? (st === 'mord' ? 0.15 + 0.85 * (1 - k) : st === 'inspire' ? k * 0.6 : 1) : b.nx || bas ? 0.45 : 0, dt * 9); chute = L(chute, bas ? 1 : 0, Math.min(1, dt * (bas ? 3.2 : 2))); jet = Math.max(0, jet - dt * 2.4); garde = L(garde, b.pr ? 1 : 0);
      if (b.d > 0) mort += dt; else mort = 0;
      const entree = st === 'entree' ? 1 - (1 - k) ** 3 : 1;
      gp.position.set(x, 0, z); gp.rotation.y = -b.f;
      const flotte = Math.sin(t * 1.15) * 0.16 * (1 - chute), tremble = (b.hu ? 0.05 : 0) + (solaire ? 0.03 : 0) + (b.d > 0 ? 0.12 : 0);
      r.buste.position.set((Math.random() - 0.5) * tremble, 0.35 + flotte - 1.95 * chute - (1 - entree) * 5, (Math.random() - 0.5) * tremble);
      // Le corps se penche : en avant quand il aspire ou s'effondre, en arrière quand il crie ou s'apprête à lancer
      const pli = bas ? -0.42 : st === 'gueule' || st === 'mord' ? -0.16 : st === 'inspire' || st === 'cri' ? 0.24 : st === 'vise' ? 0.2 * k : -0.35 * jet;
      nod = L(nod, pli); r.buste.rotation.z = nod; r.buste.rotation.x = Math.sin(t * 0.7) * 0.03;
      r.tete.rotation.set(Math.sin(t * 0.9) * 0.06, 0, (bas ? 0.55 + Math.sin(t * 1.6) * 0.08 : st === 'cri' ? 0.5 : st === 'gueule' ? 0.2 : 0) + Math.sin(t * 1.15 + 1) * 0.05 - nod * 0.5);
      r.traines.forEach((g, i) => { g.rotation.set(Math.sin(t * 1.3 + i * 2) * 0.13, Math.sin(t * 0.6 + i) * 0.35, Math.sin(t * 0.9 + i * 1.4) * 0.1 - nod); g.scale.y = 1 - 0.45 * chute; });
      for (const c of r.cotes) c.g.rotation.y = -c.s * ouvert * 1.6;
      const P = POSES[DE[st] || 'repos'] || POSES.repos;
      for (const o of r.bras) {
        let [p, d, n] = P[o.i >> 1]; const A = r.bras.length && st === 'vise' && o.i === 0, w = Math.sin(t * 1.3 + o.i * 1.7) * 0.14;
        if (A) { p = [-0.6 - 1.1 * k, 6.5, 2.4]; d = [-0.3, 1, 0.3]; n = [1, 0, 0]; } else if (jet > 0.3 && o.i === 0) { p = [2.9, 4.6, 0.7]; d = [1, -0.3, -0.2]; n = [0, -1, 0]; }
        const tape = st === 'mains' ? Math.sin(t * 28 + o.i * 1.6) * 0.12 : 0;
        q3.set(p[0] + tape, p[1] + w, p[2] * o.s); o.p.lerp(q3, Math.min(1, dt * (jet > 0.3 ? 16 : 6)));
        o.d.lerp(q3.set(d[0], d[1], d[2] * o.s), v); o.n.lerp(q3.set(n[0], n[1], n[2] * o.s), v); plier(o);
      }
      const bat = 1 + Math.sin(t * 7) * 0.08 + ouvert * (b.bo ? 2.3 : 0.9) + (b.nx ? 0.35 : 0) + (bas ? Math.sin(t * 23) * 0.25 - 0.1 : 0); ventre.scale.setScalar(bat); ventre.rotation.y = t * 0.8; noyau.rotation.y = -t; noyau.visible = !bas; noyau.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
      gloires[0].scale.setScalar(8 + Math.sin(t * 9) * 0.5); gloires[1].scale.setScalar(15 + Math.sin(t * 5) * 1.1); if (feu) r.tete.children[0].rotation.x = t * 0.12;
      coque.visible = garde > 0.03 && b.d <= 0; coque.material.opacity = garde * (0.13 + (b.hu ? 0.35 : 0) + Math.sin(t * 2) * 0.03); coque.rotation.y = t * 0.25;
      const c = b.hu && !b.pr ? 0x4a4a68 : b.ra ? 0x4a2a80 : b.le ? 0x203860 : 0; for (const i of [0, 2, 5]) nuit.mats[i].emissive.setHex(c); nuit.mats[4].emissive.setHex(c || (bas ? 0x180408 : b.fu ? 0x1a0638 : 0x070824));
      nuit.mats[4].color.setScalar(bas ? 0.8 : 1.5); nuit.mats[5].color.setScalar(bas ? 0.75 : 1.4);
      const e = b.d > 0 ? Math.max(0.001, 1 - Math.max(0, mort - 0.9) * 1.5) : Math.max(0.001, entree); gp.scale.set(e * 0.92, (b.d > 0 ? 2 - e : 1) * (b.d > 0 && e < 0.01 ? 0.001 : e) * 0.92, e * 0.92);
    },
  };
}
