// Pièges du niveau 6 : trappes, rigoles en feu, corde du gibet (règles dans server/pieges.js, emplacements dans shared/arene.js).
// Le sol de la salle cache tout ce qui passe dessous : une trappe ouverte est donc un trou peint sur les dalles, dont les battants se replient.

import * as T3 from 'three';
import { W, H, ARENES } from '/shared/arene.js';
import { Forme, graine } from './formes.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U, AR = ARENES.echafaud;
const TOUR = Math.PI * 2, HAUT = 5.25;      // hauteur de la potence, d'où pend la corde
const doux = (v, but, k) => v + (but - v) * Math.min(1, k);

/** @param bois, fer matières de la salle ; @param C ses couleurs */
export function creerPieges(bois, fer, C) {
  const gp = new T3.Group(), al = graine(671);
  const maille = (f, m, ou, ombre = true) => { const o = new T3.Mesh(f.finir(), m); o.castShadow = false; o.receiveShadow = ombre; o.frustumCulled = false; ou.add(o); return o; };
  const boite = (f, x, y, z, lx, ly, lz, teinte) => f.geo(new T3.BoxGeometry(lx, ly, lz), new T3.Matrix4().setPosition(x, y, z), teinte);

  // ---------- trappes ----------
  const troueM = new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide });
  const trappes = AR.trappes.map((q, i) => {
    const l = q.l / U, g = new T3.Group(), cadre = new Forme(graine(680 + i), 0.12), trou = new Forme(graine(690 + i), 0.14);
    g.position.set(tx(q.x), 0, tz(q.y)); gp.add(g);
    for (const s of [-1, 1]) { boite(cadre, s * (l + 0.13), 0.02, 0, 0.26, 0.14, l * 2 + 0.52, C.fer2); boite(cadre, 0, 0.02, s * (l + 0.13), l * 2, 0.14, 0.26, C.fer2); for (const t of [-1, 1]) boite(cadre, s * (l + 0.13), 0.09, t * (l + 0.13), 0.34, 0.08, 0.34, C.rouille); }
    // Le trou : noir, avec la paroi du fond qu'on voit en premier depuis la caméra
    trou.nappe([[[-l, 0.006, -l], [l, 0.006, -l]], [[-l, 0.006, l], [l, 0.006, l]]], 0x040305);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) { const x0 = -l + (k + (r % 2) * 0.5 - 0.25) * l * 0.4, x1 = x0 + l * 0.38, z0 = -l + r * 0.3, f = 1 - r / 4; trou.nappe([[[Math.max(-l, x0), 0.012, z0], [Math.min(l, x1), 0.012, z0]], [[Math.max(-l, x0), 0.012, z0 + 0.27], [Math.min(l, x1), 0.012, z0 + 0.27]]], new T3.Color(0x3a3436).multiplyScalar(f * f).getHex()); }
    const fond = maille(trou, troueM, g, false); fond.visible = false;
    maille(cadre, fer, g);
    const battants = [-1, 1].map(s => {
      const f = new Forme(graine(700 + i * 2 + s), 0.2), b = new T3.Group(); b.position.set(s * l, 0.03, 0); g.add(b);
      for (let k = 0; k < 4; k++) boite(f, -s * l * (k + 0.5) / 4, 0, 0, l / 4 - 0.05, 0.05, l * 2 - 0.05, k % 2 ? C.bois3 : C.bois);
      const m = maille(f, bois, b), ff = new Forme(graine(710 + i * 2 + s), 0.1);
      for (const z of [-l * 0.6, l * 0.6]) { boite(ff, -s * l * 0.45, 0.035, z, l * 0.86, 0.03, 0.2, C.fer2); for (const k of [0.12, 0.45, 0.78]) boite(ff, -s * l * k, 0.055, z, 0.09, 0.03, 0.09, C.rouille); }
      ff.geo(new T3.TorusGeometry(0.17, 0.035, 4, 10), new T3.Matrix4().makeRotationX(-Math.PI / 2).setPosition(-s * l * 0.84, 0.05, 0), C.fer);
      maille(ff, fer, b); return b;
    });
    return { g, fond, battants, a: 0 };
  });

  // ---------- rigoles en feu ----------
  // Des langues de feu toutes pareilles, que l'on étire et que l'on couche une à une ; dessous, un lit de braises
  const flamme = new Forme(graine(66), 0.12);
  flamme.tige([0, 0, 0], [0, 0.3, 0], 0.17, 0.25, 0xffd860, { cotes: 6 }); flamme.tige([0, 0.3, 0], [0.04, 0.72, 0], 0.25, 0.17, 0xff9a24, { cotes: 6 }); flamme.tige([0.04, 0.72, 0], [0.16, 1.5, 0.03], 0.17, 0.005, 0xf4540e, { cotes: 6 }); flamme.tige([0, 0.1, 0.16], [-0.06, 0.85, 0.27], 0.15, 0.005, 0xffc040, { cotes: 5 });
  const flammeG = flamme.finir(), flammeM = new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T3.DoubleSide });
  const rigoles = AR.rigoles.map((z, i) => {
    const l = z.l / U, g = new T3.Group(), n = Math.round(l * 4.2), f = new Forme(graine(720 + i), 0), w = 0.72;
    g.position.set(tx(z.x), 0, tz(z.y)); g.rotation.y = -z.a; gp.add(g);
    const m = Math.round(l * 2); for (const [a, b, c0, c1] of [[-w, -0.2, 0, 1], [-0.2, 0.2, 1, 1], [0.2, w, 1, 0]]) for (let k = 0; k < m; k++) f.nappe([[[l * k / m, 0.02, a], [l * k / m, 0.02, b]], [[l * (k + 1) / m, 0.02, a], [l * (k + 1) / m, 0.02, b]]], 0xffffff);
    // Couleur sommet par sommet : vive au milieu, éteinte sur les bords
    const geo = f.finir(), pos = geo.attributes.position, col = geo.attributes.color, vif = new T3.Color(0xff5a14); for (let k = 0; k < pos.count; k++) { const v = Math.max(0, 1 - Math.abs(pos.getZ(k)) / w), e = Math.min(1, v * v * 1.5) * al.entre(0.75, 1); col.setXYZ(k, vif.r * e, vif.g * e * v, vif.b * e * v); }
    const braise = new T3.Mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false, toneMapped: false, side: T3.DoubleSide })); braise.frustumCulled = false; braise.visible = false; g.add(braise);
    const feu = new T3.InstancedMesh(flammeG, flammeM, n); feu.frustumCulled = false; feu.visible = false; g.add(feu);
    const langues = Array.from({ length: n }, (_, k) => ({ u: (k + al()) / n * (l - 0.2) + 0.1, v: al.entre(-0.5, 0.5), h: al.entre(0.6, 1.3), w: al.entre(0.8, 1.35), p: al() * TOUR, a: al() * TOUR, s: al.entre(7, 13) }));
    return { g, l, braise, feu, langues, chaud: 0, front: 0, brule: 0 };
  });

  // ---------- corde du gibet ----------
  const N = AR.noeud, nx = tx(N.x), nz = tz(N.y), noeud = new Forme(graine(730), 0.12), brin = new Forme(graine(731), 0.1);
  noeud.tige([0, 0.42, 0], [0, 0.85, 0], 0.11, 0.1, C.corde, { cotes: 6 }); noeud.geo(new T3.TorusGeometry(0.36, 0.06, 5, 12).scale(0.85, 1.15, 1), null, C.corde);
  brin.tige([0, 0, 0], [0, 1, 0], 0.06, 0.06, C.corde, { cotes: 5 }); for (let k = 0; k < 9; k++) brin.tige([0, k / 9, 0], [0, k / 9 + 0.03, 0], 0.075, 0.075, 0x6e5e38, { cotes: 5 });
  const corde = maille(brin, bois, gp, false), boucle = maille(noeud, bois, gp, false), haut = new T3.Vector3(nx, HAUT, nz), bas = new T3.Vector3(nx, 2.2, nz), dir = new T3.Vector3(), Y = new T3.Vector3(0, 1, 0);
  corde.castShadow = boucle.castShadow = true;
  const cercleF = new Forme(graine(732), 0.1), tirets = 22;
  for (let i = 0; i < tirets; i++) cercleF.geo(new T3.RingGeometry(0.955, 1, 4, 1, i / tirets * TOUR, TOUR / tirets * 0.62).rotateX(-Math.PI / 2), null, 0xffffff);
  const cercle = new T3.Mesh(cercleF.finir(), new T3.MeshBasicMaterial({ color: 0xd8a860, transparent: true, opacity: 0, depthWrite: false })); cercle.position.set(nx, 0.03, nz); cercle.frustumCulled = false; cercle.visible = false; gp.add(cercle);
  let coupee = 0;

  const M = new T3.Matrix4(), Q = new T3.Quaternion(), E3 = new T3.Euler(), V = new T3.Vector3(), Ech = new T3.Vector3();
  /**
   * @param pg état des pièges (piegesVus), ou rien hors du combat ; @param cou où se trouve le cou du pendu, ou null
   * @param souffler(x, z, force) appelé là où le feu jette des étincelles
   */
  function maj(dt, t, pg, cou, souffler) {
    for (const [i, q] of trappes.entries()) {
      const k = pg?.tr[i] || 0, ouverte = k >= 1, but = ouverte ? 1.5 : k * 0.16;
      q.a = doux(q.a, but, dt * (ouverte ? 16 : 7));
      const a = Math.max(0, k > 0 && !ouverte ? q.a + Math.sin(t * 47 + i) * 0.05 * k : q.a);
      q.fond.visible = a > 0.02;
      for (const [s, b] of q.battants.entries()) { b.scale.x = Math.max(0.09, Math.cos(a)); b.position.y = 0.03 + (k > 0 && !ouverte ? Math.abs(Math.sin(t * 39 + s * 2)) * 0.05 * k : 0); }
    }
    for (const [i, q] of rigoles.entries()) {
      const ici = !!pg?.ri?.includes(i), brule = ici && pg.rk >= 1;
      q.chaud = doux(q.chaud, brule ? 1 : ici ? 0.2 + 0.5 * pg.rk : 0, dt * (ici ? 7 : 2.5)); q.brule = doux(q.brule, brule ? 1 : 0, dt * (brule ? 12 : 5)); q.front = brule ? q.front + dt * 34 : q.brule > 0.02 ? q.front : 0;
      q.braise.visible = q.chaud > 0.02; q.braise.material.opacity = q.chaud * (0.8 + 0.14 * Math.sin(t * 13 + i) + 0.06 * Math.sin(t * 31 + i * 2));
      q.feu.visible = q.brule > 0.02;
      if (!q.feu.visible) continue;
      for (const [k, f] of q.langues.entries()) {
        const vive = Math.max(0, Math.min(1, (q.front - f.u) / 1.4)) * q.brule, h = Math.max(0.001, vive * f.h * (0.85 + 0.3 * Math.sin(t * f.s + f.p) + 0.12 * Math.sin(t * f.s * 2.3 + f.p)));
        Q.setFromEuler(E3.set(Math.sin(t * 5 + f.p) * 0.16, f.a, Math.cos(t * 6 + f.p) * 0.16));
        q.feu.setMatrixAt(k, M.compose(V.set(f.u, 0, f.v), Q, Ech.set(f.w * Math.max(0.001, vive), h, f.w * Math.max(0.001, vive))));
      }
      q.feu.instanceMatrix.needsUpdate = true;
      if (souffler && brule && Math.random() < dt * q.l * 2.2) { const u = Math.random() * Math.min(q.l, q.front), z = AR.rigoles[i]; souffler(q.g.position.x + Math.cos(z.a) * u, q.g.position.z + Math.sin(z.a) * u, q.brule); }
    }
    // La corde : au repos elle se balance ; prête à prendre, elle remue et son cercle s'éclaire ; coupée, il n'en reste qu'un bout
    const prete = (pg?.co || 0) > 0;
    coupee = cou ? 0 : doux(coupee, pg?.co === 0 ? 1 : 0, dt * (pg?.co === 0 ? 20 : 1.6));
    if (cou) bas.lerp(V.set(cou.x, cou.y, cou.z), Math.min(1, dt * 22));
    else { const b = prete ? 0.34 : 0.07; V.set(nx + Math.sin(t * (prete ? 2.6 : 1.1)) * b, 3.2 + coupee * 1.3 + (prete ? Math.sin(t * 5.2) * 0.05 : 0), nz + Math.cos(t * (prete ? 2.1 : 0.9)) * b); bas.lerp(V, Math.min(1, dt * 9)); }
    dir.subVectors(bas, haut); const l = dir.length(); corde.position.copy(haut); corde.quaternion.setFromUnitVectors(Y, dir.divideScalar(l)); corde.scale.set(1, l, 1);
    boucle.position.copy(bas); boucle.position.y -= 0.8; boucle.visible = coupee < 0.5; boucle.quaternion.setFromUnitVectors(Y, dir.negate()); boucle.rotateY(Math.PI / 2 + t * 0.2 * (cou ? 0 : 1));
    cercle.visible = prete && !cou; if (cercle.visible) { cercle.scale.setScalar(pg.co / U); cercle.rotation.y = t * 0.12; cercle.material.opacity = 0.62 + 0.18 * Math.sin(t * 3); }
  }
  maj(1, 0, null, null);
  /** De quoi compiler d'avance les matières qui ne servent que pendant le combat */
  function temoins() { const g = new T3.Group(), f = new T3.InstancedMesh(flammeG, flammeM, 1); f.setMatrixAt(0, M.identity()); g.add(f, new T3.Mesh(rigoles[0].braise.geometry, rigoles[0].braise.material.clone()), new T3.Mesh(cercle.geometry, cercle.material), new T3.Mesh(trappes[0].fond.geometry, troueM)); return g; }
  return { gp, maj, temoins };
}
