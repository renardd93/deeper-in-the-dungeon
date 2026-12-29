// Studio de prise de vue : la salle du niveau 1 et ses lumières (mêmes réglages que rendu.js), deux moitiés, le survivant, des héros à l'échelle.
import * as T3 from 'three';
import { GLTFLoader } from '/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { W, H, TORCHES } from '/shared/arene.js';
import { creerPaladin } from '/js/paladin.js'; import { creerBarbare } from '/js/barbare.js'; import { creerMage } from '/js/mage.js';
const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const r = new T3.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(r.domElement);
r.setPixelRatio(1); r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap; r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
const sc = new T3.Scene(); sc.background = new T3.Color(0x07060b); sc.fog = new T3.Fog(0x07060b, 30, 58);
const cam = new T3.PerspectiveCamera(40, 16 / 9, 0.5, 140);
sc.add(new T3.AmbientLight(0x2a2238, 0.45), new T3.HemisphereLight(0x405070, 0x100808, 0.15));
const lune = new T3.DirectionalLight(0x8fa0d0, 0.4); lune.position.set(-14, 30, 12); lune.castShadow = true; Object.assign(lune.shadow.camera, { left: -28, right: 28, top: 20, bottom: -20, near: 1, far: 90 }); lune.shadow.mapSize.set(4096, 4096); lune.shadow.bias = -0.0006; lune.shadow.normalBias = 0.03; sc.add(lune);
const cle = new T3.DirectionalLight(0xffe0c0, 0); cle.position.set(-6, 12, 14); sc.add(cle, cle.target);      // appoint, seulement pour les vues rapprochées
const g = await new Promise((ok, ko) => new GLTFLoader().load('/modeles/arene_ep1.glb', ok, undefined, ko)), noeuds = {};
g.scene.traverse(o => { noeuds[o.name] = o; if (!o.isMesh) return; if (/^Sol/.test(o.name)) { o.material = o.material.clone(); o.material.name = 'Dalles'; } const m = o.material; m.flatShading = true; o.receiveShadow = true; o.castShadow = !/^Sol|^Cercle/.test(o.name); if (/^Cercle/.test(o.name) || o.material.name === 'Runes') o.visible = false; if (m.name === 'Runes') m.emissiveIntensity = 0.55; else if (m.name === 'Metal') { m.color.setScalar(1.6); m.metalness = 0.4; m.roughness = 0.55; } else m.color.setScalar(m.name === 'Dalles' ? 3.2 : 1.8); m.needsUpdate = true; });
sc.add(g.scene); g.scene.updateMatrixWorld(true);
TORCHES.forEach((t, i) => { const n = noeuds['Torche_' + i], v = new T3.Vector3(tx(t.x), 2.9, tz(t.y)); if (n) n.getWorldPosition(v); const L = new T3.PointLight(0xff7a2a, 2.2, 14, 2); L.position.set(v.x + t.nx * 0.6, v.y + 0.2, v.z + t.ny * 0.6); sc.add(L); });
for (const i of [0, 1]) { const n = noeuds['Brasero_' + i]; if (n) { const L = new T3.PointLight(0xff6a20, 1.3, 9, 2); n.getWorldPosition(L.position); sc.add(L); } }
const scene = new T3.Group(); sc.add(scene);
function heros(creer, x, z, f, clip, t) { const h = creer(), gp = new T3.Group(); h.modele.rotation.y = Math.PI / 2; h.modele.scale.setScalar(h.echelle); gp.add(h.modele); gp.position.set(x, 0, z); gp.rotation.y = -f; const mx = new T3.AnimationMixer(h.modele), c = h.clips.find(q => q.name === clip) || h.clips[0]; mx.clipAction(c).play(); mx.update(t); const L = new T3.PointLight(0xffd8a8, 1.4, 11, 2); L.position.set(0, 3, 0); gp.add(L); scene.add(gp); }
const rad = d => d * Math.PI / 180;
window.erreur = null;
window.prendre = async (version, plan, w, h) => {
  const M = await import(`/proto/${version}.js`), creer = M[version], q = M.POSES; r.setSize(w, h); cam.aspect = w / h; while (scene.children.length) scene.remove(scene.children[0]);
  const poser = (s, pose, x, z, f) => { const b = creer(s, pose); b.gp.position.set(x, 0, z); b.gp.rotation.y = -rad(f); scene.add(b.gp); return b; };
  cle.intensity = 0; cam.fov = 40; const vise = (x, y, z, d, haut, az) => { cam.position.set(x + Math.sin(rad(az)) * Math.cos(rad(haut)) * d, y + Math.sin(rad(haut)) * d, z + Math.cos(rad(az)) * Math.cos(rad(haut)) * d); cam.lookAt(x, y, z); cle.position.set(x - 2.5, 9, z + 14); cle.target.position.set(x, 1, z); };
  if (plan === 'jumeaux') { poser(1, q.droite, -1.95, 0, q.fd || 142); poser(-1, q.gauche, 1.95, 0, q.fg || 80); cle.intensity = 0.85; cam.fov = 30; vise(0, 1.95, 0.2, 13, 26, 0); }
  if (plan === 'entier') { poser(0, q.entier, 0, 0, 62); cle.intensity = 0.85; cam.fov = 30; vise(q.cx ?? -0.55, 2.7, 0, 18, 24, 0); }
  if (plan === 'jeu') {      // la vraie caméra du jeu ; à droite, une moitié montre son dos : seule la lueur au sol trahit son flanc
    poser(1, q.droite, -4.2, -1.6, 150); poser(-1, q.gauche, 4.4, -2.2, 160); heros(creerPaladin, -1.4, 0.9, rad(222), 'Attack1', 0.25); heros(creerBarbare, 3.3, 1.4, rad(285), 'Attack1', 0.2); heros(creerMage, 0.6, 3.6, rad(300), 'Idle', 0.4);
    cam.position.set(0, 24, 16); cam.lookAt(0, 0, 2);
  }
  if (plan === 'jeu_entier') { poser(0, q.entier, 0.4, -2, 75); heros(creerPaladin, -2.6, 1.4, rad(310), 'Attack1', 0.25); heros(creerBarbare, 3.4, 1.0, rad(225), 'Attack1', 0.2); heros(creerMage, 0.6, 4.2, rad(270), 'Idle', 0.4); cam.position.set(0, 24, 16); cam.lookAt(0, 0, 2); }
  if (plan.startsWith('tour')) { const a = Number(plan.slice(4)); poser(1, q.droite, -1.9, 0, 138); poser(-1, q.gauche, 1.9, 0, 42); cle.intensity = 0.85; cam.fov = 30; vise(0, 1.6, 0, 13, 24, a); }
  cam.updateProjectionMatrix(); r.render(sc, cam); r.render(sc, cam); return r.info.render.triangles;
};
window.pret = true;
