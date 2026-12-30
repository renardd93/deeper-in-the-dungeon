// Studio de prise de vue : un puits rond et noir, la vraie caméra du jeu et ses réglages de rendu (rendu.js), une torche portée ou avalée.
import { T3, torche, flamme, graine, rad, TOUR, V, couleur } from './base.js';
import { Forme } from '/js/formes.js';
import { creerPaladin } from '/js/paladin.js'; import { creerBarbare } from '/js/barbare.js'; import { creerMage } from '/js/mage.js';
const r = new T3.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap; r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const sc = new T3.Scene(); sc.background = new T3.Color(0x030206); sc.fog = new T3.Fog(0x030206, 30, 58);
const cam = new T3.PerspectiveCamera(40, 16 / 9, 0.5, 140);
const amb = new T3.AmbientLight(0x2a2a40, 0.4), hemi = new T3.HemisphereLight(0x405070, 0x100808, 0.1); sc.add(amb, hemi);
const cle = new T3.DirectionalLight(0xffdcb8, 0), contre = new T3.DirectionalLight(0x6a90d0, 0); sc.add(cle, cle.target, contre, contre.target);
cle.castShadow = true; Object.assign(cle.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 }); cle.shadow.mapSize.set(2048, 2048); cle.shadow.bias = -0.003; cle.shadow.normalBias = 0.08;
// Sol du puits : dalles en anneaux, mur rond
{ const f = new Forme(graine(77), 0.13), al = graine(78), R = 15.5; f.nappe([[[-60, -0.3, -60], [60, -0.3, -60]], [[-60, -0.3, 60], [60, -0.3, 60]]], 0x050407);
  for (let k = 0; k < 9; k++) { const r0 = k * 1.72 + (k ? 0.04 : 0), r1 = (k + 1) * 1.72 - 0.05, n = k ? Math.round(TOUR * (r0 + 0.8) / 2.1) : 6, d = al() * TOUR; for (let i = 0; i < n; i++) { const e = 0.03 / Math.max(0.6, r0), a0 = d + i / n * TOUR + e, a1 = d + (i + 1) / n * TOUR - e, y = al.entre(-0.05, 0), v = al(), am = (a0 + a1) / 2, p = (q, a) => [Math.cos(a) * q, y, Math.sin(a) * q]; f.nappe([[p(r1, a0), p(r1, am), p(r1, a1)], [p(r0, a0), p(r0, am), p(r0, a1)]].map(l => l.slice()), v < 0.3 ? 0x4a4c52 : v < 0.8 ? 0x565860 : 0x62625f); } }
  for (let y = 0; y < 7; y++) for (let i = 0; i < 44; i++) { const a = Math.PI + (i + (y % 2) / 2) / 44 * Math.PI, m = new T3.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (R + 0.6), y * 0.95 + 0.45, Math.sin(a) * (R + 0.6)); f.geo(new T3.BoxGeometry(1.2 + al() * 0.2, 0.88, 1.08), m, al() < 0.25 ? 0x3c4a44 : 0x4c4c56); }
  const m = new T3.Mesh(f.finir(), new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, side: T3.DoubleSide })); m.material.color.setScalar(1.25); m.receiveShadow = true; sc.add(m); }
const scene = new T3.Group(); sc.add(scene);
function lumiereTorche(x, y, z, force = 3.2, portee = 13) { const L = new T3.PointLight(0xff9a48, force, portee, 1.7); L.position.set(x, y, z); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.008; L.shadow.normalBias = 0.06; L.shadow.radius = 2; scene.add(L); return L; }
/** Héros ; range : os de l'arme à cacher ; porte : tient la torche */
function heros(creer, x, z, f, clip, t, { range = [], porte = false } = {}) {
  const h = creer(), gp = new T3.Group(); h.modele.rotation.y = Math.PI / 2; h.modele.scale.setScalar(h.echelle); gp.add(h.modele); gp.position.set(x, 0, z); gp.rotation.y = -rad(f); const mx = new T3.AnimationMixer(h.modele), c = h.clips.find(q => q.name === clip) || h.clips[0]; mx.clipAction(c).play(); mx.update(t);
  const os = {}; h.modele.traverse(o => { if (o.isBone) os[o.name] = o; }); for (const n of range) os[n]?.scale.setScalar(0.001);
  if (porte) { os.upperarmR.rotation.set(-1.45, 0, 0.1); os.forearmR.rotation.set(-0.5, 0, 0); os.handR.rotation.set(0, 0, 0); }
  scene.add(gp); gp.updateMatrixWorld(true);
  if (porte) { const p = os.handR.getWorldPosition(V(0, 0, 0)), T = torche(1.25); T.position.set(p.x, p.y + 0.35, p.z); scene.add(T); lumiereTorche(p.x, p.y + 1.3, p.z); }
  else { const L = new T3.PointLight(0xc8b8ff, 0.35, 4, 2); L.position.set(x, 3, z); scene.add(L); }
}
/** Boule de feu du mage : petite lueur autour du projectile */
function feu(x, z, a, e = 0.3) { const g = new T3.Group(), b = new T3.Mesh(new T3.IcosahedronGeometry(e, 1), new T3.MeshBasicMaterial({ color: 0xffc860, toneMapped: false })), h = new T3.Mesh(new T3.IcosahedronGeometry(e * 1.7, 1), new T3.MeshBasicMaterial({ color: 0xff6a18, transparent: true, opacity: 0.4, blending: T3.AdditiveBlending, depthWrite: false })), q = flamme(e * 4.5); q.rotation.z = Math.PI / 2; g.add(b, h, q); g.position.set(x, 1.3, z); g.rotation.y = -rad(a); const L = new T3.PointLight(0xff7a28, 1.7, 5.5, 1.8); L.position.set(x, 1.6, z); scene.add(g, L); }
/** Traces laissées au sol, à peine luisantes : tout ce qu'on voit de la bête dans le noir */
function traces(genre, pts) {
  const c = new T3.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1]))), n = 60, pos = [], col = [], al = graine(9), t0 = couleur({ bave: 0x8fb8b0, griffes: 0xa8b0c8, mains: 0xa8b0c8, sillon: 0xb0b890 }[genre]);
  const tri = (a, b, d, k) => { for (const q of [a, b, d]) { pos.push(q[0], 0.02, q[1]); col.push(t0.r * k, t0.g * k, t0.b * k); } }, quad = (a, b, d, e, k) => { tri(a, b, d, k); tri(a, d, e, k); };
  const rep = u => { const p = c.getPointAt(u), t = c.getTangentAt(u); return (x, y) => [p.x + t.x * x - t.z * y, p.z + t.z * x + t.x * y]; }, tache = (R, x, y, rx, ry, k, a = 0) => { const P = i => { const q = i / 9 * TOUR; const X = Math.cos(q) * rx, Y = Math.sin(q) * ry; return R(x + X * Math.cos(a) - Y * Math.sin(a), y + X * Math.sin(a) + Y * Math.cos(a)); }; for (let i = 0; i < 9; i++) tri(R(x, y), P(i), P(i + 1), k); };
  const fondu = u => 0.18 + 0.82 * u;
  if (genre === 'bave' || genre === 'sillon') { const w = genre === 'bave' ? 0.5 : 0.95, L = Array.from({ length: n + 1 }, (_, i) => { const R = rep(i / n), e = al.entre(0.75, 1.2); return [R(0, -w * e), R(0, w * e), R(0, -w * 0.45), R(0, w * 0.45)]; }); for (let i = 0; i < n; i++) { const k = fondu(i / n); if (genre === 'bave') quad(L[i][0], L[i][1], L[i + 1][1], L[i + 1][0], 0.15 * k); else { quad(L[i][0], L[i][2], L[i + 1][2], L[i + 1][0], 0.15 * k * (i % 2 ? 1 : 0.6)); quad(L[i][3], L[i][1], L[i + 1][1], L[i + 1][3], 0.15 * k * (i % 2 ? 1 : 0.6)); } } }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const u = (i + (s > 0 ? 0.5 : 0.1)) / 9.2, R = rep(u), k = fondu(u);
    if (genre === 'mains') { tache(R, 0, s * 1.25, 0.34, 0.3, 0.45 * k); for (let d = 0; d < 5; d++) { const a = (d - 2) * 0.42 + (d === 0 ? -0.4 * s : 0); tache(R, 0.3 + Math.cos(a) * 0.45, s * 1.25 + Math.sin(a) * 0.62, 0.34, 0.075, 0.45 * k, a); } }
    if (genre === 'griffes') for (let d = 0; d < 3; d++) tache(R, d * 0.08, s * 1.5 + (d - 1) * 0.28, 0.62, 0.06, 0.5 * k, s * 0.2);
    if (genre === 'bave') for (let d = 0; d < 4; d++) { const a = (d - 1.5) * 0.5 + s * 0.6; tache(R, Math.cos(a) * 0.4, s * 1.35 + Math.sin(a) * 0.4, 0.2, 0.07, 0.4 * k, a); }
  }
  const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); const m = new T3.Mesh(g, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T3.CustomBlending, blendEquation: T3.MaxEquation, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, depthWrite: false, side: T3.DoubleSide })); m.renderOrder = 1; scene.add(m);
}
const vise = (x, y, z, d, haut, az) => { cam.position.set(x + Math.sin(rad(az)) * Math.cos(rad(haut)) * d, y + Math.sin(rad(haut)) * d, z + Math.cos(rad(az)) * Math.cos(rad(haut)) * d); cam.lookAt(x, y, z); };
window.prendre = async (version, plan, w, h) => {
  const M = await import(`/proto/${version}.js`), creer = M[version], K = M.CADRE || {}; r.setSize(w, h); cam.aspect = w / h; while (scene.children.length) scene.remove(scene.children[0]);
  const poser = (phase, x, z, f) => { const b = creer(phase); b.position.set(x, 0, z); b.rotation.y = -rad(f); scene.add(b); return b; };
  cle.intensity = contre.intensity = 0; amb.intensity = 0.4; hemi.intensity = 0.1;
  const eclairer = P2 => { const k = P2 ? 0.45 : 1; cle.intensity = 0.34 * k; contre.intensity = 0.42; cle.position.set(5, 13, 15); contre.position.set(-9, 8, -12); amb.intensity = 0.26; hemi.intensity = 0.08; const L = lumiereTorche(6.5, 6.5, 7.5, 2.7 * k, 19); L.shadow.bias = -0.012; L.shadow.normalBias = 0.1; };
  if (plan.startsWith('pres') || plan.startsWith('ventre')) {      // vues rapprochées, éclairées pour bien voir la forme ; « pres90 » : tourne autour
    const P2 = plan.startsWith('ventre'), n = plan.replace(/\D/g, ''), k = K[P2 ? 'ventre' : 'pres'] || {}; cam.fov = 30; eclairer(P2); poser(P2 ? 2 : 1, 0, 0, k.f ?? 38); vise(k.x ?? 0, k.y ?? 1.6, k.z ?? 0, k.d ?? 18.5, k.h ?? 24, n ? Number(n) : 0);
  }
  if (plan === 'jeu') {      // caméra du jeu : le porteur approche, la tête sort du noir, le reste se devine
    const k = K.jeu || {}; poser(1, k.x ?? -3.4, k.z ?? -2.6, k.f ?? 32); traces(M.TRACE, k.t || [[-12.6, 3.6], [-12.2, -2.2], [-9.6, -5.8], [-6.5, -4.6]]);
    heros(creerPaladin, ...(k.p || [4.4, 1.7]), 205, 'Idle', 0.3, { range: ['marteau'], porte: true }); heros(creerBarbare, ...(k.b || [1.2, 4.0]), 235, 'Attack1', 0.1); heros(creerMage, 8.6, 4.2, 210, 'Cast', 0.2); feu(6.0, -3.0, 25);
    cam.fov = 40; cam.position.set(0, 24, 15); cam.lookAt(0, 0, 1);
  }
  if (plan === 'jeu2') {      // phase 2 : plus de torche, le ventre éclaire seul la salle
    const k = K.jeu2 || {}; poser(2, k.x ?? 0, k.z ?? -1.8, k.f ?? 40);
    heros(creerPaladin, ...(k.p || [4.3, 2.6]), 215, 'Attack1', 0.25); heros(creerBarbare, ...(k.b || [-3.6, 3.0]), 310, 'Attack1', 0.2); heros(creerMage, 0.6, 6.2, 270, 'Idle', 0.4); cam.fov = 40; cam.position.set(0, 24, 15); cam.lookAt(0, 0, 1);
  }
  cam.updateProjectionMatrix(); r.render(sc, cam); r.render(sc, cam); return r.info.render.triangles;
};
window.pret = true;
