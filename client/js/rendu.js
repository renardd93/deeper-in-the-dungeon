// Rendu Three.js (r128) de l'arène, adapté de la maquette 3D low-poly : caméra inclinée qui suit le joueur,
// lune + torches + lanterne, modèles GLB animés (archer, squelette, Gardien, arène). Le barbare, le mage et le paladin sont construits en code (barbare.js, mage.js, paladin.js).
// Les niveaux 4 (nid, Matriarche, petites araignées : nid.js et araignee.js) et 2 (crypte inondée, Engloutisseuse, noyés :
// crypte.js, pieuvre.js et noye.js) sont construits en code, comme le 4 (amphithéâtre, centaure, gladiateurs : amphitheatre.js, centaure.js et gladiateur.js)
// le 5 (bibliothèque, Archiviste, grimoires : bibliotheque.js, archiviste.js et grimoire.js)
// le 6 (place d'exécution, jumeaux du bourreau, condamnés : echafaud.js, jumeaux.js et condamne.js)
// le 7 (puits sans lumière, Rampant et ses rejetons : puits.js, rampant.js ; l'obscurité est dans noir.js)
// et le 8 (observatoire, Mangeur d'astres : observatoire.js, mangeur.js ; ses planètes, les comètes et les tirs sont dans astres.js).

import * as T3 from 'three';
import { noir, luisant } from './noir.js';      // avant tout le reste : il complète les matières de three.js
import { GLTFLoader } from '/vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { SkeletonUtils } from '/vendor/three/examples/jsm/utils/SkeletonUtils.js';
import { W, H, A, PILIERS, PORTES, TORCHES, ARENES } from '/shared/arene.js';
import { Forme, graine, couleur } from './formes.js';
import { creerNid, textureToile, LUEURS } from './nid.js';
import { creerAraignee, majMatriarche, majPetite, majMorte } from './araignee.js';
import { creerCrypte, LUEURS_CRYPTE, solY, eauY } from './crypte.js';
import { creerPieuvre, creerTentacule } from './pieuvre.js';
import { creerNoye, majNoye, majNoyeMort } from './noye.js';
import { creerAmphi, LUEURS_AMPHI } from './amphitheatre.js';
import { creerCentaure, creerHache } from './centaure.js';
import { creerGladiateur, majGladiateur, majGladiateurMort, GLADIATEURS } from './gladiateur.js';
import { creerBiblio, LUEURS_BIBLIO } from './bibliotheque.js';
import { creerArchiviste } from './archiviste.js';
import { creerGrimoire, majGrimoire, majGrimoireMort, GRIMOIRES } from './grimoire.js';
import { creerEchafaud, LUEURS_ECHAFAUD } from './echafaud.js';
import { creerJumeaux } from './jumeaux.js';
import { creerCondamne, majCondamne, majCondamneMort, CONDAMNES } from './condamne.js';
import { creerPuits, creerMains, LUEURS_PUITS } from './puits.js';
import { creerRampant, creerRejeton, majRejeton, majRejetonMort, REJETONS } from './rampant.js';
import { creerObservatoire, LUEURS_OBSERVATOIRE } from './observatoire.js';
import { creerMangeur } from './mangeur.js';
import { creerAstres, creerComete, majComete, majCometeMort, MATIERE_TIR } from './astres.js';
import { creerBarbare } from './barbare.js';
import { creerMage } from './mage.js';
import { creerPaladin } from './paladin.js';
import { creerDiablotin, majDiablotin, creerBanniere } from './invocations.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U;
const rnd = (a, b) => a + Math.random() * (b - a);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const COULEURS = [0x5ec46a, 0x4da3ff, 0xffb347, 0xd36bff];
const BAS = /^(root|hips|thigh|shin|foot)/;
const EN_CODE = { barbare: creerBarbare, mage: creerMage, paladin: creerPaladin };      // les autres personnages viennent d'un fichier .glb

function lerpAngle(a, b, k) { const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * k; }

export function creerRendu(scene3d) {
  const r = new T3.WebGLRenderer({ antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFSoftShadowMap;
  r.outputEncoding = T3.sRGBEncoding; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  scene3d.prepend(r.domElement);
  const sc = new T3.Scene();
  sc.background = new T3.Color(0x07060b); sc.fog = new T3.Fog(0x07060b, 30, 58);
  const cam = new T3.PerspectiveCamera(40, 16 / 9, 0.5, 140);
  function taille() { const w = scene3d.clientWidth, h = scene3d.clientHeight; if (!w) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  new ResizeObserver(taille).observe(scene3d);
  const mat = (col, o = {}) => new T3.MeshStandardMaterial(Object.assign({ color: col, flatShading: true, roughness: 0.85, metalness: 0 }, o));
  const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };

  // ---------- arène de secours (remplacée par arene_ep1.glb) ----------
  const salle = new T3.Group(); sc.add(salle);     // tout le décor du niveau 1
  const secours = new T3.Group(); salle.add(secours);
  const sol = new T3.Mesh(new T3.PlaneGeometry(W / U, H / U), mat(0x1e1924, { roughness: 0.95 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; secours.add(sol);
  const X0 = tx(A.x0), X1 = tx(A.x1), Z0 = tz(A.y0), Z1 = tz(A.y1), HW = W / 2 / U, HH = H / 2 / U, wm = mat(0x16121b);
  const box = (x0, z0, x1, z1, h, m = wm, y = 0) => { const o = mesh(new T3.BoxGeometry(x1 - x0, h, z1 - z0), m, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2); secours.add(o); return o; };
  box(-HW - 2, -HH - 2, HW + 2, Z0, 4.2); box(-HW - 2, Z0, X0, Z1, 2.6); box(X1, Z0, HW + 2, Z1, 2.6); box(-HW - 2, Z1, HW + 2, HH + 2, 0.7);
  for (const q of PILIERS) secours.add(mesh(new T3.CylinderGeometry(1.0, 1.15, 5.2, 8), mat(0x332b3e), tx(q.x), 2.6, tz(q.y)));

  // ---------- lumières ----------
  const ambiante = new T3.AmbientLight(0x2a2238, 0.45); sc.add(ambiante); sc.add(new T3.HemisphereLight(0x405070, 0x100808, 0.15));
  const lune = new T3.DirectionalLight(0x8fa0d0, 0.4); lune.position.set(-14, 30, 12); lune.castShadow = true;
  Object.assign(lune.shadow.camera, { left: -28, right: 28, top: 20, bottom: -20, near: 1, far: 90 }); lune.shadow.camera.updateProjectionMatrix();
  lune.shadow.mapSize.set(2048, 2048); lune.shadow.bias = -0.0006; lune.shadow.normalBias = 0.03; sc.add(lune); sc.add(lune.target);
  const flM = new T3.MeshBasicMaterial({ color: 0xffa040 }), flG = new T3.ConeGeometry(0.2, 0.6, 5), brM = mat(0x222228, { metalness: 0.6 });
  const torches = TORCHES.map((q, i) => {
    const haut = q.y < A.y0, x = haut ? tx(q.x) : (q.x < W / 2 ? X0 + 0.25 : X1 - 0.25), z = haut ? Z0 + 0.25 : tz(q.y);
    const support = mesh(new T3.BoxGeometry(0.22, 0.6, 0.22), brM, x, 2.3, z); secours.add(support);
    const f = new T3.Mesh(flG, flM); f.position.set(x, 2.95, z); salle.add(f);
    const L = new T3.PointLight(0xff7a2a, 2.2, 14, 2); L.position.set(x + q.nx * 0.7, 3.1, z + q.ny * 0.7); sc.add(L);
    return { f, L, i, x, z, base: L.position.clone() };
  });
  let arene = null;
  const pret = { archer: null, squelette: null, gardien: null };
  const charg = new GLTFLoader();
  const charger = url => new Promise((ok, ko) => charg.load(url, ok, undefined, ko));
  function prepGLB(root, mats) {
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const m = o.material; m.flatShading = true;
      if (m.name === 'Yeux') { m.emissiveIntensity = 2.4; m.toneMapped = false; }
      else { m.color.setScalar(m.name === 'Armure' ? 2.1 : 1.45); if (m.name === 'Armure') { m.metalness = 0.35; m.roughness = 0.5; } else m.metalness = 0; }
      m.needsUpdate = true; if (mats) mats[m.name] = m;
    });
  }
  const chargement = Promise.allSettled([
    charger('/modeles/arene_ep1.glb').then(g => {
      const m = g.scene, nodes = {};
      m.traverse(o => {
        nodes[o.name] = o; if (!o.isMesh) return;
        if (/^Sol/.test(o.name)) { o.material = o.material.clone(); o.material.name = 'Dalles'; }
        const mt = o.material; mt.flatShading = true; o.receiveShadow = true; o.castShadow = !/^Sol|^Cercle/.test(o.name);
        if (mt.name === 'Runes') mt.emissiveIntensity = 0.55;
        else if (mt.name === 'Metal') { mt.color.setScalar(1.6); mt.metalness = 0.4; mt.roughness = 0.55; }
        else mt.color.setScalar(mt.name === 'Dalles' ? 3.2 : 1.8);
        mt.needsUpdate = true;
      });
      salle.add(m); secours.visible = false; m.updateMatrixWorld(true);
      const v = new T3.Vector3();
      for (const q of torches) { const n = nodes['Torche_' + q.i]; if (!n) continue; n.getWorldPosition(v); const t = TORCHES[q.i]; q.f.position.copy(v); q.base.set(v.x + t.nx * 0.6, v.y + 0.2, v.z + t.ny * 0.6); }
      const braz = [0, 1].map(i => { const n = nodes['Brasero_' + i]; if (!n) return null; n.getWorldPosition(v); const L = new T3.PointLight(0xff6a20, 1.3, 9, 2); L.position.copy(v); L.userData.base = v.clone(); sc.add(L); return L; }).filter(Boolean);
      const herses = ['Herse_Nord', 'Herse_Ouest', 'Herse_Est'].map((k, i) => ({ o: nodes[k], y0: nodes[k] ? nodes[k].position.y : 0, g: PORTES[i], up: 0 }));
      arene = { braz, herses };
      eclairer();
    }),
    charger('/modeles/archer.glb').then(g => { pret.archer = g; }),
    charger('/modeles/squelette.glb').then(g => { pret.squelette = g; }),
    charger('/modeles/gardien.glb').then(g => { pret.gardien = g; }),
  ]).then(res => { res.forEach(x => x.status === 'rejected' && console.warn('modèle', x.reason)); });

  // ---------- choix de l'arène (envoyée par le serveur) ----------
  // Décors construits en code, chacun à la première visite ; sans entrée ici, c'est la salle du Gardien (fichier .glb)
  // jour : couleur et force de la lumière du ciel et de l'ambiance (nuit de lune par défaut), éclat : reflet du sable clair sur les joueurs ; brume : distances où tout s'estompe
  const NUIT = { ciel: 0x8fa0d0, force: 0.4, ambiance: 0x2a2238, douce: 0.45 }, JOUR = { ciel: 0xffcf9c, force: 1.2, ambiance: 0x6a5a6a, douce: 0.7, eclat: 0x14110d, soir: 0xb8748c };      // soir : couleur du ciel pendant la phase 2 du centaure
  let jour = NUIT;
  const DECORS = { nid: { creer: creerNid, lueurs: LUEURS, fond: 0x06080b, prechauffer: chaufferNid }, crypte: { creer: creerCrypte, lueurs: LUEURS_CRYPTE, fond: 0x03080b, prechauffer: chaufferCrypte },
    amphitheatre: { creer: creerAmphi, lueurs: LUEURS_AMPHI, fond: 0x1c120c, prechauffer: chaufferAmphi, jour: JOUR, brume: [38, 80] },
    bibliotheque: { creer: creerBiblio, lueurs: LUEURS_BIBLIO, fond: 0x0a0710, prechauffer: chaufferBiblio, jour: { ciel: 0xb8a8e0, force: 0.55, ambiance: 0x4a3a58, douce: 0.55 } },
    echafaud: { creer: creerEchafaud, lueurs: LUEURS_ECHAFAUD, fond: 0x07070a, prechauffer: chaufferEchafaud, jour: { ciel: 0xa8b8d0, force: 0.6, ambiance: 0x45404c, douce: 0.6 } },
    puits: { creer: creerPuits, lueurs: LUEURS_PUITS, fond: 0x000000, prechauffer: chaufferPuits, jour: { ciel: 0x8a7a70, force: 0.12, ambiance: 0x50463e, douce: 0.42 }, brume: [60, 120] },
    observatoire: { creer: creerObservatoire, lueurs: LUEURS_OBSERVATOIRE, fond: 0x04050e, prechauffer: chaufferObservatoire, jour: { ciel: 0x9ab0ff, force: 0.7, ambiance: 0x4a4a78, douce: 0.62 }, brume: [60, 120] } };
  let areneId = 'arene_ep1', froid = null;      // froid : préchauffage en attente des lanternes des joueurs (voir image)
  const decors = {};
  function choisirArene(id) {
    if (id === areneId) return;
    areneId = id;
    const D = DECORS[id], neuf = D && !decors[id];
    if (neuf) { decors[id] = D.creer(); sc.add(decors[id].gp); }
    salle.visible = !D; for (const k in decors) decors[k].gp.visible = k === id;
    sc.background.setHex(D ? D.fond : 0x07060b); sc.fog.color.copy(sc.background); [sc.fog.near, sc.fog.far] = D?.brume || [30, 58];
    jour = D?.jour || NUIT; lune.color.setHex(jour.ciel); ambiante.color.setHex(jour.ambiance);
    eclairer();
    if (neuf) froid = D.prechauffer; else chauffe = 3;
  }
  // Hauteur du sol sous un point du jeu : la crypte a des îlots, les autres arènes sont plates
  const hautSol = (x, y) => (areneId === 'crypte' ? solY(x, y) : 0);
  // Compile dès l'entrée dans une arène les matériaux des attaques à venir : sans cela, l'image se fige un instant
  // la première fois qu'un œuf, un jet ou un nuage apparaît. Les modèles témoins restent cachés sous le sol.
  function prechauffer(remplir) {
    const g = new T3.Group(); g.position.y = -50; sc.add(g);
    remplir(g);
    g.traverse(q => { q.frustumCulled = false; });      // dessinés une fois pour de vrai, même hors champ
    r.compile(sc, cam); r.render(sc, cam); g.visible = false;
    // La lanterne d'un joueur qui arrive change le nombre de lumières, et tout est à recompiler : on attend donc ceux du début avant de préchauffer,
    // et ces modèles sont redessinés quand un autre arrive (voir chauffe)
    chauds[areneId] = g; chauffe = 3;
  }
  function chaufferNid(g) {
    if (!matriarche) { matriarche = creerAraignee('matriarche', ECH_MATRIARCHE); sc.add(matriarche.gp); }
    const o = oeuf('temoin'), j = jet('temoin'), n = ['toile', 'poison'].map(k => nappe({ id: 'temoin-' + k, k, x: 0, y: 0 })), a = { gp: g, soie: null };
    entrave(a); cocon(a); g.add(creerAraignee('araignee', 1).gp, o, j, ...n, ...n.map(q => q.userData.balle));
    oeufs.delete('temoin'); jets.delete('temoin'); for (const k of ['toile', 'poison']) nappes.delete('temoin-' + k);
  }
  function chaufferCrypte(g) {
    if (!pieuvre) { pieuvre = creerPieuvre(); sc.add(pieuvre.gp); }
    const T = creerTentacule(), a = annonce();
    T.maj(1, 0, { k: 'frappe', st: 'pose', a: 0, l: 200, la: 20, t: 1, td: 1, hp: 1, s: 1 }, 0, 0, 0, null);
    g.add(T.m, a, creerNoye().gp, new T3.Mesh(boulG, encreM), new T3.Mesh(boulG, flaqueM));
  }
  const arcG = new T3.RingGeometry(2.75, 3.0, 28, 1, -0.8, 1.6).rotateX(-Math.PI / 2), arcM = new T3.MeshBasicMaterial({ color: 0xffc860, transparent: true, depthWrite: false, toneMapped: false });
  function chaufferAmphi(g) {
    if (!centaure) { centaure = creerCentaure(); sc.add(centaure.gp); }
    for (const k of GLADIATEURS) g.add(creerGladiateur(k).gp);
    const c = creerCentaure(); c.maj(0.01, { st: 'tournoie', f: 0, ha: 0, v: 100 }, 0, 0, 1, 5);
    c.maj(0.01, { st: 'moulinet', f: 0, vi: 0, v: 100 }, 0, 0, 1, 5);
    g.add(c.gp, annonce(), new T3.Mesh(filetGeo(), filetM), sillage(105), creerHache(), new T3.Mesh(eclatG, eclatM), new T3.Mesh(arcG, arcM)); resille({ gp: g, filet: null }); nuage([{ id: 1, x: 0, y: 0, r: 60, t: 1, tt: 2 }], 0);
  }
  function chaufferBiblio(g) {
    if (!archiviste) { archiviste = creerArchiviste(); sc.add(archiviste.gp, ...archiviste.fil); }
    for (const k of GRIMOIRES) g.add(creerGrimoire(k).gp);
    const c = creerArchiviste(); c.maj(0.01, { st: 'lecture', f: 0, bo: 1, li: [['volee', '']], so: 'volee' }, 0, 0, 1, 0, () => 0xffffff, { x: 1, z: 1 });
    g.add(c.gp, ...c.fil, annonce(), ...Object.keys(COPIE).map(traitCopie), traitCopie('mot'), traitCopie('plume'));
  }
  function chaufferEchafaud(g) {
    if (!jumeaux) { jumeaux = creerJumeaux(); sc.add(jumeaux.gp); }
    for (const k of CONDAMNES) g.add(creerCondamne(k).gp);
    const c = creerJumeaux(); c.montrer(); g.add(c.gp, annonce(), sillage(165), new T3.Mesh(jaugeG, jaugeM[0]), new T3.Mesh(fenteG, fenteM));
    g.add(decors.echafaud.temoins()); decors.echafaud.executer(0); decors.echafaud.maj(0); decors.echafaud.cacher();
  }
  function chaufferPuits(g) {
    if (!rampant) { rampant = creerRampant(); sc.add(rampant.gp); }
    for (const ve of [undefined, 1]) { const c = creerRampant(); c.maj(0.01, { st: 'tourne', tm: 1, td: 1, f: 0, d: 0, ve }, 0, 0); g.add(c.gp); }
    g.add(creerRejeton().gp, creerMains().gp, annonce());
  }
  function chaufferObservatoire(g) {
    if (!mangeur) { mangeur = creerMangeur(); astres = creerAstres(); sc.add(mangeur.gp, astres.gp); }
    const c = creerMangeur(), a = creerAstres(), b = { x: 480, y: 280, f: 0, d: 0, st: 'nova', tm: 1, td: 1, nv: 1, pr: 1, ry: [0, 1], tn: [480, 280, 20, 1, 0, 90], fg: { p: [[480, 280], [500, 300]], l: [[0, 1]], n: 2, s: 'brule' }, ce: { n: [[151, 15], [217, 21]], h: 1, a: [0, 0], l: [0, 1] }, pl: ['braise', 'givre', 'or', 'lune'].map((k, i) => [i, k, 480, 280, 1, 'tourne', 0]) };
    c.maj(0.01, b, 0, 0, 0); c.maj(0.01, { ...b, nv: undefined, st: 'pose' }, 0, 0, 0); for (const q of c.gp.children) q.visible = true; a.maj(0, 0.01, b, [], [[480, 280, new T3.Color(0xffffff), 1]]); g.add(c.gp, a.gp, creerComete().gp, annonce());
  }
  // Les mêmes lumières servent à toutes les arènes : torches et braseros ici, lueurs du nid ou bougies de la crypte là
  function eclairer() {
    const D = DECORS[areneId], L = [...torches.map(q => q.L), ...(arene ? arene.braz : [])];
    L.forEach((l, i) => {
      const g = D && D.lueurs[i], torche = i < torches.length;
      if (D) { l.position.set(g[0], g[2], g[1]); l.color.setHex(g[3]); l.distance = 15; }
      else { l.position.copy(torche ? torches[i].base : l.userData.base); l.color.setHex(torche ? 0xff7a2a : 0xff6a20); l.distance = torche ? 14 : 9; }
    });
  }

  const additif = (teinte, opacity, o = {}) => new T3.MeshBasicMaterial({ color: couleur(teinte), opacity, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, fog: false, ...o });
  const boulG = new T3.IcosahedronGeometry(1, 1), solM = additif(0xffc850, 0.5);

  // ---------- animations ----------
  function mixJouer(o, n, op = {}) {
    const a = o.acts[n]; if (!a) return; const once = !!op.once; if (o.cur === n && !once) return; const prev = o.acts[o.cur];
    a.reset(); a.timeScale = op.ts || 1; a.time = op.t0 || 0; a.setLoop(once ? T3.LoopOnce : T3.LoopRepeat, Infinity); a.clampWhenFinished = once; a.play();
    if (prev && prev !== a) a.crossFadeFrom(prev, op.fade ?? 0.15, false); o.cur = n; o.lock = once ? a : null;
  }

  // ---------- personnages des joueurs (archer, barbare, mage ou paladin, un par joueur) ----------
  const archers = new Map();
  const lanternes = [];
  function creerArcher(id, idx, perso) {
    const gp = new T3.Group(); sc.add(gp);
    const coul = COULEURS[idx % COULEURS.length];
    const anneau = new T3.Mesh(new T3.RingGeometry(0.55, 0.68, 32), new T3.MeshBasicMaterial({ color: coul, transparent: true, opacity: 0.75, depthWrite: false }));
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.04; gp.add(anneau);
    const relev = new T3.Mesh(new T3.RingGeometry(0.8, 0.95, 48, 1, 0, 0.001), new T3.MeshBasicMaterial({ color: 0xffe080, transparent: true, opacity: 0.9, depthWrite: false, side: T3.DoubleSide }));
    relev.rotation.x = -Math.PI / 2; relev.position.y = 0.06; relev.visible = false; gp.add(relev);
    const corps = new T3.Group(); gp.add(corps);
    const a = { gp, corps, anneau, relev, idx, perso, toupie: 0, sens: 1, arc: null, cercle: null, soie: null, cocon: null, choc: 0, mixer: null, acts: {}, cur: { h: '', b: '' }, lock: { h: null, b: null }, mt: null, prim: null, etat: 'ok', roll: 0, braise: null, eclat: 0, bulle: null, aura: null, pare: null, choque: 0 };
    const fait = EN_CODE[perso]?.();
    if (fait || pret.archer) {
      const m = fait ? fait.modele : SkeletonUtils.clone(pret.archer.scene);
      if (fait) { a.mt = fait.matiere; a.braise = fait.braise || null; }
      else m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material.flatShading = true; o.material.metalness = 0; o.material.color.setScalar(1.55); o.material.needsUpdate = true; a.mt = o.material; } });
      m.rotation.y = Math.PI / 2; m.scale.setScalar(fait ? fait.echelle : 1.15); corps.add(m);
      a.mixer = new T3.AnimationMixer(m);
      for (const c of fait ? fait.clips : pret.archer.animations) {
        const lo = c.tracks.filter(t => BAS.test(t.name)), up = c.tracks.filter(t => !BAS.test(t.name));
        a.acts[c.name + '|b'] = a.mixer.clipAction(new T3.AnimationClip(c.name + '_bas', c.duration, lo));
        a.acts[c.name + '|h'] = a.mixer.clipAction(new T3.AnimationClip(c.name + '_haut', c.duration, up));
      }
      arJouer(a, 'b', 'Idle'); arJouer(a, 'h', 'Idle');
    } else {
      const c = mat(coul);
      corps.add(mesh(new T3.ConeGeometry(0.55, 1.5, 7), c, 0, 0.75, 0)); corps.add(mesh(new T3.IcosahedronGeometry(0.3, 0), mat(0xc8905a), 0.06, 1.55, 0));
      a.prim = c;
    }
    // Lanterne : chaque joueur porte une lumière (ombres seulement pour le joueur local, coût GPU)
    const L = new T3.PointLight(0xffd8a8, 1.4, 11, 2); L.shadow.normalBias = 0.05; sc.add(L); a.L = L; lanternes.push(L);
    // Traînée dessinée une première fois, transparente, dès l'arrivée : sinon l'image se fige un instant au premier coup
    if (perso === 'barbare') a.arc = trainee(a, secteur(70, 2.5, 1));
    if (perso === 'paladin') a.arc = trainee(a, secteur(64, 2, 1));
    chauffe = 3;
    archers.set(id, a); return a;
  }
  function arJouer(a, L, n, o = {}) {
    const act = a.acts[n + '|' + L]; if (!act) return; const once = !!o.once; if (a.cur[L] === n && !once) return; const prev = a.acts[a.cur[L] + '|' + L];
    act.reset(); act.timeScale = o.ts || 1; act.time = o.t0 || 0; act.setLoop(once ? T3.LoopOnce : T3.LoopRepeat, Infinity); act.clampWhenFinished = once; act.play();
    if (prev && prev !== act) act.crossFadeFrom(prev, o.fade ?? 0.15, false); a.cur[L] = n; a.lock[L] = once ? act : null;
  }
  const occupe = (a, L) => a.lock[L] && a.lock[L].isRunning();

  // Traînée de la hache : secteur lumineux au ras de l'arc réellement frappé, plus vif du côté où la lame finit
  const secteurs = new Map();
  function secteur(portee, angle, sens) {
    const cle = [portee, angle, sens].join();
    let g = secteurs.get(cle);
    if (!g) {
      const n = 32, R0 = portee / U; g = new T3.RingGeometry(R0 * 0.45, R0, n, 2, -angle / 2, angle);
      const p = g.attributes.position, col = [];
      for (let i = 0; i < p.count; i++) {
        const k = Math.max(0, Math.min(1, (Math.atan2(p.getY(i), p.getX(i)) * sens + angle / 2) / angle)), bord = (Math.hypot(p.getX(i), p.getY(i)) / R0 - 0.45) / 0.55;
        const v = Math.pow(k, 1.6) * (0.05 + 0.95 * bord * bord); col.push(v, v * 0.82, v * 0.58);
      }
      g.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); secteurs.set(cle, g);
    }
    return g;
  }
  function trainee(a, geo) { const m = arcLumiere(geo); a.corps.add(m); return m; }
  function arcLumiere(geo) {
    const m = new T3.Mesh(geo, new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide, fog: false }));
    m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.position.y = 1.15; return m;
  }
  // Un coup de hache : les deux gestes (droite → gauche, gauche → droite) alternent
  function coupDeHache(a, portee, angle) {
    if (!a || !a.mixer) return;
    a.sens = -a.sens;
    arJouer(a, 'h', a.sens < 0 ? 'Attack1' : 'Attack2', { once: true, fade: 0.05 });
    const geo = secteur(portee, angle, -a.sens);
    if (!a.arc) a.arc = trainee(a, geo);
    a.arc.geometry = geo; a.arcT = 0; a.arc.userData.sens = -a.sens;
  }
  // Traînées et rotation du tourbillon, à chaque image
  function majMelee(a, j, dt) {
    if (a.arc && a.arcT !== undefined) {
      a.arcT += dt;
      const t = a.arcT - 0.06, u = Math.min(1, Math.max(0, t / 0.1));
      a.arc.visible = t > 0 && t < 0.3;
      a.arc.rotation.y = -(1 - u) * 1.1 * a.arc.userData.sens; a.arc.material.opacity = Math.max(0, t < 0.1 ? u : 1 - (t - 0.1) / 0.2) * 0.75;
    }
    if (j.tb) {
      a.toupie += dt * Math.PI * 2 / 0.38;
      if (!a.cercle) { a.cercle = trainee(a, secteur(80, 5.2, 1)); a.cercle.rotation.y = 1.85; }      // le bord vif suit la lame
      a.cercle.visible = true; a.cercle.material.opacity = 0.6;
      if (Math.random() < dt * 40) burst('stone', j.x, j.y, 0.15, 1, 2, 5, 0.5, 2, 0.3, 0.5, 0.4, 0.8, -10);
    } else { a.toupie = 0; if (a.cercle) a.cercle.visible = false; }
  }

  // ---------- paladin ----------
  const OR = 0xffc850;
  const GESTES = { fracas: 'Smash', cri_de_guerre: 'Cry', sol_consacre: 'Smash', bouclier_sacre: 'Bless', marteau_de_lumiere: 'Throw', defi: 'Cry' };
  // Limite de son aura au sol, et lueur devant le bouclier pendant la charge
  function majPaladin(a, j, t, dt) {
    if (!a.aura) {
      a.aura = new T3.Mesh(new T3.RingGeometry(0.985, 1, 72), new T3.MeshBasicMaterial({ color: couleur(OR), transparent: true, opacity: 0, depthWrite: false }));
      a.aura.rotation.x = -Math.PI / 2; a.aura.position.y = 0.05; a.gp.add(a.aura);
      a.pare = trainee(a, secteur(33, 2.4, 1)); a.pare.material.vertexColors = false; a.pare.material.color.copy(couleur(OR)); a.pare.position.y = 0.9;
    }
    a.aura.visible = j.e === 'ok' && j.ra > 0; a.aura.scale.setScalar((j.ra || 1) / U); a.aura.material.opacity = 0.2 + 0.05 * Math.sin(t * 2);
    a.pare.visible = j.ro > 0 && j.e === 'ok'; a.pare.material.opacity = 0.4;
    if (a.pare.visible) part('lumiere', a.gp.position.x + rnd(-0.5, 0.5), rnd(0.2, 1.4), a.gp.position.z + rnd(-0.5, 0.5), 0, rnd(0.3, 1), 0, 0.35, 0.6, 0);
  }
  // Bouclier sacré : bulle dorée autour de celui qui est protégé, plus vive quand elle encaisse un coup
  const bulleG = new T3.IcosahedronGeometry(1, 2), bulleM = additif(OR, 0.2);
  function majBulle(a, j, t, dt) {
    a.choque = Math.max(0, a.choque - dt * 4);
    if (!j.bo && !a.bulle) return;
    if (!a.bulle) { a.bulle = new T3.Mesh(bulleG, bulleM.clone()); a.bulle.position.y = 1.2; a.gp.add(a.bulle); }
    a.bulle.visible = j.bo > 0 && j.e === 'ok';
    a.bulle.rotation.y = t * 0.7; a.bulle.scale.set(1.15 + a.choque * 0.12, 1.5 + a.choque * 0.12, 1.15 + a.choque * 0.12);
    a.bulle.material.opacity = 0.13 + 0.03 * Math.sin(t * 4) + a.choque * 0.4;
  }
  // Marteau de lumière : il tournoie à plat
  const marteauG = [new T3.CylinderGeometry(0.05, 0.05, 0.9, 5), new T3.BoxGeometry(0.62, 0.34, 0.34)], marteauM = luisant(new T3.MeshBasicMaterial({ color: couleur(0xffe9a8) }));
  function marteauLumiere(copie) {
    const o = new T3.Group(), c = new T3.Group(), M = copie ? encreurs.coeur : marteauM;
    const m = new T3.Mesh(marteauG[0], M), t = new T3.Mesh(marteauG[1], M), h = new T3.Mesh(boulG, copie ? encreurs.halo : feuM.sacre);
    t.position.y = 0.45; h.position.y = 0.3; h.scale.setScalar(0.62); c.add(m, t, h); c.rotation.x = Math.PI / 2;
    const pivot = new T3.Group(); pivot.add(c); o.add(pivot); o.userData.pivot = pivot; o.scale.setScalar(1.2);
    return o;
  }
  // Sol consacré : disque doré, croix au centre et lueurs qui montent
  const sols = new Map(), solG = { disque: new T3.CircleGeometry(1, 48), bord: new T3.RingGeometry(0.95, 1, 64), fin: new T3.RingGeometry(0.98, 1, 72), cercle: new T3.RingGeometry(0.6, 0.625, 48), long: new T3.PlaneGeometry(0.09, 1.0), large: new T3.PlaneGeometry(0.62, 0.09) };
  const solMal = additif(0x9a40ff, 0.6);      // le même, copié par l'Archiviste
  function solConsacre(z) {
    let o = sols.get(z.id);
    if (!o) {
      o = new T3.Group(); o.position.set(tx(z.x), 0, tz(z.y)); o.userData = { m: [], t: 0 };
      for (const [k, op, y, dy] of [['disque', 0.16, 0.04, 0], ['bord', 0.8, 0.055, 0], ['cercle', 0.5, 0.055, 0], ['long', 0.55, 0.05, 0], ['large', 0.55, 0.052, -0.16]]) {
        const m = new T3.Mesh(solG[k], (z.mal ? solMal : solM).clone()); m.rotation.x = -Math.PI / 2; m.position.set(0, y, dy); m.userData.op = op; o.add(m); o.userData.m.push(m);
      }
      sc.add(o); sols.set(z.id, o);
    }
    return o;
  }
  function oterSol(id, o) { sc.remove(o); for (const m of o.userData.m) m.material.dispose(); sols.delete(id); }

  // ---------- consommables ----------
  // Bannière sacrée : plantée au milieu de la zone qu'elle protège (bord doré)
  const bannieres = new Map();
  function banniere(z) {
    let o = bannieres.get(z.id);
    if (!o) {
      o = creerBanniere(); o.t = 0; o.gp.position.set(tx(z.x), hautSol(z.x, z.y), tz(z.y));
      o.ronds = [[solG.disque, 0.08, 0.045], [solG.fin, 0.6, 0.06]].map(([g, op, y]) => { const m = new T3.Mesh(g, solM.clone()); m.rotation.x = -Math.PI / 2; m.position.y = y; m.userData.op = op; m.scale.setScalar(z.r / U); o.gp.add(m); return m; });
      sc.add(o.gp); bannieres.set(z.id, o);
    }
    return o;
  }
  function oterBanniere(id, o) { sc.remove(o.gp); for (const m of o.ronds) m.material.dispose(); o.liberer(); bannieres.delete(id); }
  const diablotins = new Map();
  const oterDiablotin = (id, o) => { sc.remove(o.gp); o.liberer(); diablotins.delete(id); };
  // Corde du grappin, tendue entre l'archer et l'endroit (ou l'allié) où la flèche s'est plantée
  const cordes = [], cordeG = new T3.CylinderGeometry(0.035, 0.035, 1, 5), cordeM = new T3.MeshBasicMaterial({ color: couleur(0xc8a468) }), versZ = new T3.Vector3(), debutC = new T3.Vector3(), finC = new T3.Vector3();
  function tendre(e) {
    const m = new T3.Mesh(cordeG, cordeM); sc.add(m);
    cordes.push({ m, de: e.id, a: e.a, x: tx(e.x1), z: tz(e.y1), l: e.a ? 1.5 : Math.hypot(e.x1 - e.x, e.y1 - e.y) / 900 + 0.08 });
  }
  function majCordes(E, dt) {
    for (let i = cordes.length - 1; i >= 0; i--) {
      const c = cordes[i], j = E.j.find(j => j.id === c.de), b = c.a && E.j.find(j => j.id === c.a);
      c.l -= dt;
      if (b) { c.x = tx(b.x); c.z = tz(b.y); }
      if (j) { debutC.set(tx(j.x), 1.25, tz(j.y)); finC.set(c.x, b ? 0.5 : 1, c.z); }
      const l = debutC.distanceTo(finC);
      if (c.l <= 0 || !j || c.a && (!b || b.e !== 'aterre' || l < 2.2)) { sc.remove(c.m); cordes.splice(i, 1); continue; }
      c.m.position.copy(debutC).add(finC).multiplyScalar(0.5); c.m.quaternion.setFromUnitVectors(haut, versZ.copy(finC).sub(debutC).normalize()); c.m.scale.set(1, l, 1);
    }
  }
  /** Effets passagers des consommables sur un joueur (les seuls qui se voient sur lui : tous s'arrêtent avec l'effet) */
  function majEffets(a, j, px, ys, pz, t, dt) {
    if (j.ha && j.mv && j.e === 'ok' && Math.random() < dt * 60) part('givre', px + rnd(-0.3, 0.3), ys + rnd(0.15, 1.5), pz + rnd(-0.3, 0.3), 0, rnd(0, 0.3), 0, rnd(0.3, 0.55), rnd(0.6, 1), 0);      // hâte
    if (j.ic && j.e === 'ok' && Math.random() < dt * 48) part(Math.random() < 0.6 ? 'red' : 'ember', px + rnd(-0.55, 0.55), ys + rnd(0.1, 1.6), pz + rnd(-0.55, 0.55), 0, rnd(1.2, 2.6), 0, rnd(0.3, 0.6), rnd(0.5, 0.9), 0);      // hydromel enragé
    if (j.et > 0 && j.e === 'ok') {      // étourdi : des étoiles lui tournent autour de la tête
      a.corps.rotation.z = Math.sin(t * 7) * 0.13;
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 40) { const k = t * 5 + i * 2.09; part('gold', px + Math.cos(k) * 0.55, ys + 2.35 + Math.sin(k * 2) * 0.08, pz + Math.sin(k) * 0.55, 0, 0, 0, 0.16, 1.05, 0); }
    }
    if (j.lu !== undefined && Math.random() < dt * 60) { const k = t * 6, h = 1.7 - j.lu * 0.55; part('luciole', px + Math.cos(k) * 0.75, ys + Math.max(0.3, h), pz + Math.sin(k) * 0.75, 0, rnd(-0.1, 0.3), 0, rnd(0.3, 0.7), rnd(0.5, 0.9), 0); }      // luciole qui vient le relever
  }

  // ---------- mage ----------
  // Geste d'attaque à distance : l'archer décoche, le mage pointe son bâton
  function gesteTir(a) {
    if (!a || !a.mixer) return;
    if (a.braise) { arJouer(a, 'h', 'Cast', { once: true, fade: 0.04 }); a.eclat = 1; }
    else arJouer(a, 'h', 'Shoot', { once: true, fade: 0.05, t0: 0.24, ts: 1.15 });
  }
  // Braise du bâton : elle palpite, s'embrase à chaque sort et laisse monter quelques étincelles
  const vb = new T3.Vector3();
  function majMage(a, j, t, dt) {
    a.eclat = Math.max(0, a.eclat - dt * 3.5);
    const vie = j.e === 'ok' ? 1 : 0.35, [coeur, halo] = a.braise.children;
    coeur.rotation.y = t * 1.5; coeur.scale.setScalar(vie * (1 + 0.08 * Math.sin(t * 7) + a.eclat * 0.5));
    halo.scale.setScalar(vie * (1 + 0.12 * Math.sin(t * 5) + a.eclat * 1.3)); halo.material.opacity = 0.55 + a.eclat * 0.35;
    if (j.e === 'ok' && !j.co && Math.random() < dt * (5 + a.eclat * 40)) { a.braise.getWorldPosition(vb); part('feu', vb.x + rnd(-0.08, 0.08), vb.y, vb.z + rnd(-0.08, 0.08), rnd(-0.3, 0.3), rnd(0.5, 1.4), rnd(-0.3, 0.3), rnd(0.4, 0.8), 0.32, 0.4); }
    // Arrivée d'une téléportation : silhouette étirée qui reprend sa forme
    const k = Math.min(1, Math.max(0, j.ro) / 0.25) ** 2;
    a.corps.scale.set(1 - 0.75 * k, 1 + 0.6 * k, 1 - 0.75 * k);
  }
  // Lueurs brèves qui s'effacent : colonne d'une téléportation, boule d'une explosion (maj : taille selon le temps restant, 1 → 0)
  const colonneG = new T3.CylinderGeometry(0.42, 0.55, 3, 10, 1, true), lueurs = [];
  const sablierM = additif(0xffb840, 0.7, { side: T3.DoubleSide }), lucioleM = luisant(additif(0xb8ff40, 0.7, { side: T3.DoubleSide }));
  const colonneM = additif(0x3f86ff, 0.8, { side: T3.DoubleSide }), souffleM = additif(0xff5a12, 0.75);
  function lueur3d(geo, modele, x, y, z, duree, maj) { const m = new T3.Mesh(geo, modele.clone()); m.position.set(x, y, z); maj(m, 1); sc.add(m); lueurs.push({ m, l: duree, d: duree, op: modele.opacity, maj }); }
  function teleport(x0, y0, x, y) {
    for (const [wx, wy, n] of [[x0, y0, 16], [x, y, 26]]) {
      burst('mana', wx, wy, 0.9, n, 0.3, 2.2, 0.5, 4, 0.3, 0.7, 0.6, 1.1, 0.5);
      ring(wx, wy, 32, couleur(0x3f86ff));
      lueur3d(colonneG, colonneM, tx(wx), 1.5, tz(wy), 0.28, (m, k) => m.scale.set(k, 1.5 - k * 0.5, k));
    }
    // Traînée d'étincelles sur le trajet
    for (let i = 1; i < 12; i++) part('mana', tx(x0 + (x - x0) * i / 12), rnd(0.6, 1.6), tz(y0 + (y - y0) * i / 12), rnd(-0.4, 0.4), rnd(0, 0.8), rnd(-0.4, 0.4), 0.2 + i * 0.03, 0.55, 0);
  }

  // Éclairs : lignes brisées tracées au hasard, cœur blanc et halo bleu
  const eclairG = new T3.CylinderGeometry(1, 1, 1, 4, 1, true), haut = new T3.Vector3(0, 1, 0), eclairs = [];
  const eclairM = [new T3.MeshBasicMaterial({ color: 0xf0f6ff, fog: false }), additif(0x3a78ff, 0.6)].map(luisant), eclairMal = [new T3.MeshBasicMaterial({ color: 0xf6e8ff, fog: false }), additif(0xa030ff, 0.8)];
  function foudre(pts, mal) {
    const gp = new T3.Group(), P = pts.map(([x, y], i) => new T3.Vector3(tx(x), i ? 1.1 : mal ? 3.4 : 1.9, tz(y)));
    for (let i = 1; i < P.length; i++) {
      const n = Math.max(2, Math.ceil(P[i].distanceTo(P[i - 1]) / 1.1));
      let av = P[i - 1];
      for (let k = 1; k <= n; k++) {
        const q = P[i - 1].clone().lerp(P[i], k / n), e = k < n ? 0.38 : 0; q.x += rnd(-e, e); q.y += rnd(-e, e); q.z += rnd(-e, e);
        const d = q.clone().sub(av), l = d.length();
        (mal ? eclairMal : eclairM).forEach((mt, h) => { const m = new T3.Mesh(eclairG, mt), r = (h ? 0.13 : 0.035) * (i > 1 ? 0.8 : 1); m.position.copy(av).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(haut, d.clone().normalize()); m.scale.set(r, l + 0.05, r); gp.add(m); });
        av = q;
      }
      burst(mal ? 'magic' : 'mana', pts[i][0], pts[i][1], 1.1, 10, 1, 4, 0.5, 4, 0.2, 0.5, 0.5, 0.9, -6);
      flashes.push({ x: pts[i][0], y: pts[i][1], l: 0.12 });
    }
    sc.add(gp); eclairs.push({ gp, l: 0.22 });
  }

  // Projectiles de feu : cœur clair, halo et flamme qui traîne derrière. k 'f' : attaque de base, 'b' : boule de feu
  const feuM = { coeur: new T3.MeshBasicMaterial({ color: couleur(0xffd070) }), halo: additif(0xff7a18, 0.75), queue: additif(0xff4a08, 0.8), sacre: additif(0xffb030, 0.55) };
  for (const m of Object.values(feuM)) luisant(m);
  // Tout ce que l'Archiviste copie garde sa forme mais vire au violet d'encre : on reconnaît le pouvoir, et on sait que c'est le sien
  const encreurs = { coeur: new T3.MeshBasicMaterial({ color: couleur(0xe8c8ff) }), halo: additif(0x9038ff, 0.8), queue: additif(0x6a18ff, 0.85) }, halosMal = additif(0x5a18c0, 0.4);
  const refletM = { coeur: new T3.MeshBasicMaterial({ color: couleur(0xe8fff4) }), halo: additif(0x38e090, 0.8), queue: additif(0x18b070, 0.85) };
  const flammeG = new T3.ConeGeometry(1, 1, 7, 1, true); flammeG.rotateZ(Math.PI / 2); flammeG.translate(-0.5, 0, 0);
  function flamme(k, F = feuM) {
    const o = new T3.Group(), e = k === 'b' ? 2.3 : 1;
    for (const [g, m, s] of [[boulG, F.coeur, [0.16, 0.16, 0.16]], [boulG, F.halo, [0.29, 0.27, 0.27]], [flammeG, F.halo, [0.75, 0.19, 0.19]], [flammeG, F.queue, [1.2, 0.26, 0.26]]]) { const q = new T3.Mesh(g, m); q.scale.set(...s); o.add(q); }
    o.scale.setScalar(e); o.userData.feu = e;
    return o;
  }

  // Météore : cercle au sol qui se remplit, rocher en feu qui tombe en biais
  const meteores = new Map(), rocheG = new T3.IcosahedronGeometry(0.95, 1), rocheM = mat(0x4a2a1c, { emissive: couleur(0xff5a10), emissiveIntensity: 0.7 }), encrierM = mat(0x24143a, { emissive: couleur(0x7a20ff), emissiveIntensity: 0.8 });
  const cibleM = new T3.MeshBasicMaterial({ color: couleur(0xff6a10), transparent: true, depthWrite: false }), MET_H = 11, MET_X = 5;      // hauteur et recul du départ
  function meteore(z) {
    let o = meteores.get(z.id);
    if (!o) {
      const plat = (g, op, y) => { const m = new T3.Mesh(g, cibleM.clone()); m.material.opacity = op; m.rotation.x = -Math.PI / 2; m.position.set(tx(z.x), y, tz(z.y)); sc.add(m); return m; };
      o = { bord: plat(new T3.RingGeometry(0.94, 1, 56), 0.9, 0.06), fond: plat(new T3.CircleGeometry(1, 48), 0.25, 0.05), roche: new T3.Group(), d: z.d };
      const F = z.mal ? encreurs : feuM, c = mesh(rocheG, z.mal ? encrierM : rocheM), h = new T3.Mesh(boulG, F.halo), q = new T3.Mesh(flammeG, F.queue);
      o.bord.visible = o.fond.visible = !z.mal;      // la zone est déjà annoncée comme les autres attaques du boss
      h.scale.setScalar(1.3); q.scale.set(4.5, 1.2, 1.2); q.rotation.z = -Math.atan2(MET_H, MET_X); o.roche.add(c, h, q);      // la flamme suit la trajectoire
      sc.add(o.roche); meteores.set(z.id, o);
    }
    return o;
  }
  function oterMeteore(id, o) { for (const m of [o.bord, o.fond]) { sc.remove(m); m.geometry.dispose(); m.material.dispose(); } sc.remove(o.roche); meteores.delete(id); }

  // ---------- squelettes ----------
  const boneM = mat(0xd8cfb4), rustM = mat(0x6a6c74, { metalness: 0.5, roughness: 0.5 });
  const squelettes = new Map(), cadavres = [];
  // Monstres déjà tombés à l'écran : l'état interpolé peut encore les contenir un instant, on ne les redessine pas
  const tombes = new Set();
  // Squelette explosif : os noircis, braise dans la cage thoracique. Elle palpite de plus en plus vite quand la mèche brûle
  function creerExplosif() {
    const gp = creerSquelette(), u = gp.userData, coeur = new T3.Mesh(boulG, feuM.coeur), halo = new T3.Mesh(boulG, feuM.halo);
    u.bm.color.setRGB(0.62, 0.3, 0.2); coeur.position.set(0.05, 1.25, 0); halo.position.copy(coeur.position); gp.add(coeur, halo);
    u.braise = [coeur, halo]; braise(gp, 0, 0);
    return gp;
  }
  function braise(gp, t, k) {
    const e = 1 + 0.12 * Math.sin(t * 5) + k * (0.9 + 0.5 * Math.sin(t * (18 + 30 * k)));
    gp.userData.braise[0].scale.setScalar(0.15 * e); gp.userData.braise[1].scale.setScalar(0.3 * e); gp.scale.setScalar(1 + 0.18 * k);
  }
  // Emporté par son explosion, debout ou déjà tombé
  function volatiliser(id) {
    tombes.add(id);
    const o = squelettes.get(id), i = cadavres.findIndex(c => c.id === id);
    if (o) { sc.remove(o); squelettes.delete(id); }
    if (i >= 0) { sc.remove(cadavres[i].o); cadavres.splice(i, 1); }
  }
  // Zone d'une bombe allumée : cercle au sol qui se remplit
  const bombes = new Map(), bombeG = [new T3.RingGeometry(0.94, 1, 48), new T3.CircleGeometry(1, 40)].map(g => g.rotateX(-Math.PI / 2));
  const bombeM = [0.95, 0.4].map(opacity => new T3.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity, depthWrite: false }));
  function bombe(id) {
    let o = bombes.get(id);
    if (!o) { o = new T3.Group(); bombeG.forEach((g, i) => { const m = new T3.Mesh(g, bombeM[i]); m.position.y = 0.06 - i * 0.01; o.add(m); }); sc.add(o); bombes.set(id, o); }
    return o;
  }
  // Fait tomber un monstre. Appelé par l'événement de mort ou dès qu'il manque dans l'état reçu, au premier des deux :
  // attendre l'événement seul laissait le temps d'effacer le corps avant son animation.
  function creerPetite(k) { const o = GRIMOIRES.includes(k) ? creerGrimoire(k) : GLADIATEURS.includes(k) ? creerGladiateur(k) : CONDAMNES.includes(k) ? creerCondamne(k) : REJETONS.includes(k) ? creerRejeton() : k === 'comete' ? creerComete() : k === 'noye' ? creerNoye() : creerAraignee(k, PETITES[k]); o.k = k; return o; }
  function faireTomber(id) {
    tombes.add(id);
    const p = petites.get(id), o = squelettes.get(id);
    if (p) { petites.delete(id); mortes.push({ o: p, x: p.gp.position.x, z: p.gp.position.z, f: -p.gp.rotation.y, t: 0 }); }
    if (!o) return;
    squelettes.delete(id);
    const G = o.userData.G;
    if (!G) { sc.remove(o); return; }
    o.userData.bm.emissive.setHex(0);
    if (o.userData.braise) for (const q of o.userData.braise) q.position.y = 0.35;      // la braise tombe avec lui
    mixJouer(G, 'Death', { once: true, fade: 0.05, t0: 0.07, ts: 1.5 }); cadavres.push({ id, o, G, t: 2.2, ang: o.userData.ang, v: o.userData.ang === undefined ? 0 : 3.5 });
  }
  function creerSquelette() {
    const gp = new T3.Group();
    if (pret.squelette) {
      const m = SkeletonUtils.clone(pret.squelette.scene), mats = {};
      m.traverse(o => { if (o.isMesh) o.material = o.material.clone(); }); prepGLB(m, mats); m.rotation.y = Math.PI / 2; m.scale.setScalar(1.05); gp.add(m);
      const mixer = new T3.AnimationMixer(m), acts = {}; for (const c of pret.squelette.animations) acts[c.name] = mixer.clipAction(c);
      gp.userData = { bm: mats.Os, G: { mixer, acts, cur: '', lock: null, px: null, py: null, atk: 0 } };
      mixJouer(gp.userData.G, 'Rise', { once: true, ts: 1.6, fade: 0 });
    } else {
      const bm = boneM.clone();
      gp.add(mesh(new T3.BoxGeometry(0.3, 1.4, 0.55), bm, 0, 0.7, 0)); gp.add(mesh(new T3.IcosahedronGeometry(0.28, 0), bm, 0.05, 1.62, 0));
      gp.userData = { bm };
    }
    sc.add(gp); return gp;
  }

  // ---------- niveau 4 : petites araignées, Matriarche, œufs, jets, nappes ----------
  const VERT_POISON = 0x4cc814;
  const petites = new Map(), mortes = [];
  const PETITES = { araignee: 0.3, venimeuse: 0.35, noye: 1, comete: 1, ...Object.fromEntries([...GLADIATEURS, ...GRIMOIRES, ...CONDAMNES, ...REJETONS].map(k => [k, 1])) };      // monstres construits en code : type → échelle
  const petit = k => k === 'araignee' || k === 'venimeuse';      // au ras du sol
  const ECH_MATRIARCHE = 0.92;
  let matriarche = null, mangeur = null, astres = null;
  // Fil de soie auquel elle est suspendue quand elle descend ou remonte
  const filSoie = new T3.Mesh(new T3.CylinderGeometry(0.05, 0.05, 40, 4), new T3.MeshBasicMaterial({ color: 0xcfd0d8, transparent: true, opacity: 0.7 })); filSoie.visible = false; sc.add(filSoie);
  // Crachat qui se forme dans sa gueule pendant la préparation (blanc : toile, vert : poison)
  const crachatM = { toile: new T3.MeshBasicMaterial({ color: 0xe8e6f0 }), poison: new T3.MeshBasicMaterial({ color: VERT_POISON }), braise: luisant(new T3.MeshBasicMaterial({ color: 0xff7a18, toneMapped: false })) };
  const bouleG = new T3.IcosahedronGeometry(1, 1);
  const crachat = new T3.Mesh(bouleG, crachatM.toile); crachat.visible = false; sc.add(crachat);

  const oeufs = new Map(), jets = new Map(), nappes = new Map();
  let oeufG = null;
  function oeuf(id) {
    let o = oeufs.get(id);
    if (!o) {
      if (!oeufG) {
        const f = new Forme(graine(9), 0.1);
        f.boule([0, 0.62, 0], 0.52, [1, 1.25, 1], (x, y) => (y > 0.3 ? 0xf0e8d0 : 0xd8c8a8), { bosse: 0.06 });
        for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; f.tige([Math.cos(a) * 0.4, 0.35, Math.sin(a) * 0.4], [Math.cos(a) * 0.95, 0.02, Math.sin(a) * 0.95], 0.07, 0.02, 0xbcb6ac, { cotes: 3 }); }
        oeufG = f.finir();
      }
      const m = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, emissive: 0xff3000, emissiveIntensity: 0 });
      o = new T3.Mesh(oeufG, m); o.castShadow = o.receiveShadow = true; o.rotation.y = rnd(0, 6.28); sc.add(o); oeufs.set(id, o);
    }
    return o;
  }
  const oterOeuf = (id, o) => { sc.remove(o); o.material.dispose(); oeufs.delete(id); };
  const jetM = new T3.MeshBasicMaterial({ color: 0xf4f2ff }), queueG = new T3.ConeGeometry(0.16, 1.9, 5); queueG.rotateZ(Math.PI / 2);
  const queueM = new T3.MeshBasicMaterial({ color: 0xd8d6f0, transparent: true, opacity: 0.55, depthWrite: false });
  function jet(id) {
    let o = jets.get(id);
    if (!o) { o = new T3.Group(); const b = new T3.Mesh(bouleG, jetM); b.scale.set(0.42, 0.24, 0.24); const q = new T3.Mesh(queueG, queueM); q.position.x = -1.0; o.add(b, q); sc.add(o); jets.set(id, o); }
    return o;
  }
  // Flaque de braises : un bord déchiqueté, rouge sombre, et un cœur presque jaune
  let flaqueBG = null;
  function flaque() {
    if (flaqueBG) return flaqueBG;
    const al = graine(41), n = 40, R = [0, 0.3, 0.55, 0.78, 1], teintes = [0xff8a1c, 0xd84c08, 0x9c2402, 0x4c0c00, 0x0c0200].map(c => new T3.Color(c)), p = [], c = [], bords = Array.from({ length: n }, () => al.entre(0.78, 1.02));
    const mettre = (k, i) => { const a = (i % n) / n * 6.2832, d = R[k] * (k ? 1 + (bords[i % n] - 1) * k / 4 : 1), q = teintes[k]; p.push(Math.cos(a) * d, Math.sin(a) * d, 0); c.push(q.r, q.g, q.b); };
    for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { mettre(k, i); mettre(k + 1, i); mettre(k + 1, i + 1); if (k) { mettre(k, i); mettre(k + 1, i + 1); mettre(k, i + 1); } }
    flaqueBG = new T3.BufferGeometry(); flaqueBG.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); flaqueBG.setAttribute('color', new T3.Float32BufferAttribute(c, 3)); return flaqueBG;
  }
  const bordG = new T3.RingGeometry(0.965, 1, 64), disqueG = new T3.CircleGeometry(1, 48);
  function nappe(z) {
    let o = nappes.get(z.id);
    if (o) return o;
    o = new T3.Group(); o.position.set(tx(z.x), 0, tz(z.y));
    const poison = z.k === 'poison', braise = z.k === 'braise', plat = (g, m, y) => { const q = new T3.Mesh(g, m); q.rotation.x = -Math.PI / 2; q.position.y = y; o.add(q); return q; };
    const bord = plat(bordG, luisant(new T3.MeshBasicMaterial({ color: braise ? 0xe03010 : poison ? VERT_POISON : 0xb8b6cc, transparent: true, opacity: 0.6, depthWrite: false })), 0.05);
    const fond = braise ? plat(flaque(), luisant(new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, blending: T3.AdditiveBlending, toneMapped: false })), 0.045) : poison ? plat(disqueG, new T3.MeshBasicMaterial({ color: 0x2a7a0c, transparent: true, opacity: 0.2, depthWrite: false }), 0.04)
      : plat(new T3.PlaneGeometry(2.04, 2.04), new T3.MeshBasicMaterial({ map: textureToile(), color: 0xc8c6d6, transparent: true, opacity: 0.8, depthWrite: false }), 0.045);
    fond.rotation.z = rnd(0, 6.28);
    const balle = new T3.Mesh(bouleG, crachatM[z.k]); balle.scale.setScalar(z.k === 'braise' ? 0.3 : 0.65); sc.add(balle);
    const volutes = [];
    let vm = null;
    if (poison) {
      vm = new T3.MeshLambertMaterial({ color: 0x4a9a18, emissive: 0x1c4a06, transparent: true, opacity: 0.2, depthWrite: false });
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4, d = Math.sqrt((i + 0.5) / 24) * 0.86, q = new T3.Mesh(bouleG, vm);
        q.userData = { a, d, s: rnd(0.17, 0.27), h: rnd(0.5, 1.5), p: rnd(0, 6.28) }; o.add(q); volutes.push(q);
      }
    }
    o.userData = { bord, fond, balle, volutes, vm }; sc.add(o); nappes.set(z.id, o);
    return o;
  }
  function oterNappe(id, o) {
    const u = o.userData; sc.remove(o); sc.remove(u.balle); u.bord.material.dispose(); u.fond.material.dispose(); u.vm?.dispose();
    nappes.delete(id);
  }
  // Toile qui entrave les jambes d'un joueur immobilisé
  let entraveG = null;
  function entrave(a) {
    if (a.soie) return a.soie;
    if (!entraveG) {
      const f = new Forme(graine(12), 0.1);
      for (let k = 0; k < 6; k++) { const p = []; for (let i = 0; i <= 9; i++) { const q = i / 9 * 6.283; p.push([Math.cos(q) * (0.52 - k * 0.035), 0.1 + k * 0.15 + Math.sin(q + k) * 0.09, Math.sin(q) * (0.52 - k * 0.035), 0.06]); } f.chaine(p, [0xe8e4ee, 0xc8c4d0], { cotes: 4, ouvert: true }); }
      for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283, r = 1.0 + (i % 3) * 0.2; f.tige([Math.cos(q) * 0.42, 0.45, Math.sin(q) * 0.42], [Math.cos(q) * r, 0.02, Math.sin(q) * r], 0.05, 0.02, 0xe0dce8, { cotes: 3 }); }
      entraveG = f.finir();
    }
    a.soie = new T3.Mesh(entraveG, new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: 0x606070, roughness: 0.8 }));
    a.soie.castShadow = true; a.gp.add(a.soie);
    return a.soie;
  }

  // Cocon qui emballe un joueur touché par deux salves de suite
  let coconG = null;
  function cocon(a) {
    if (a.cocon) return a.cocon;
    if (!coconG) {
      const f = new Forme(graine(14), 0.1);
      f.chaine([[0, 0, 0, 0.42], [0, 0.35, 0, 0.62], [0, 0.95, 0, 0.74], [0, 1.45, 0, 0.68], [0, 1.9, 0, 0.5], [0, 2.25, 0, 0.3], [0, 2.5, 0, 0.04]], [0x8a8694, 0x74707e], { cotes: 9 });
      // Bandes de soie croisées, puis fils ancrés au sol
      for (let k = 0; k < 6; k++) {
        const y0 = 0.35 + k * 0.33, r = 0.79 - Math.abs(y0 - 1.0) * 0.26, p = [];
        for (let i = 0; i <= 10; i++) { const q = i / 10 * 6.283; p.push([Math.cos(q) * r, y0 + Math.sin(q + k * 2.1) * 0.17, Math.sin(q) * r, 0.055]); }
        f.chaine(p, 0xb8b4c0, { cotes: 4, ouvert: true });
      }
      for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283, r = 1.25 + (i % 3) * 0.25; f.tige([Math.cos(q) * 0.6, 0.7 + (i % 2) * 0.4, Math.sin(q) * 0.6], [Math.cos(q) * r, 0.02, Math.sin(q) * r], 0.05, 0.02, 0xa8a4b0, { cotes: 3 }); }
      coconG = f.finir();
    }
    a.cocon = new T3.Mesh(coconG, new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: 0x0c0c12, roughness: 0.9 }));
    a.cocon.castShadow = a.cocon.receiveShadow = true; a.gp.add(a.cocon);
    return a.cocon;
  }

  // ---------- niveau 2 : Engloutisseuse, tentacules, encre ----------
  let pieuvre = null;
  const tentacules = new Map(), encres = new Map();
  const encreM = new T3.MeshStandardMaterial({ color: 0x120a1e, emissive: 0x140826, roughness: 0.15, flatShading: true });
  const flaqueM = new T3.MeshBasicMaterial({ color: 0x07040d, transparent: true, opacity: 0.8, depthWrite: false }), flaqueG = new T3.CircleGeometry(1, 14); flaqueG.rotateX(-Math.PI / 2);
  // Annonce au sol d'une tentacule : couloir (elle va s'abattre), cercle (elle va jaillir ou balayer)
  const aAnneauG = new T3.RingGeometry(0.972, 1, 72), aDisqueG = new T3.CircleGeometry(1, 56), aPlan = new T3.PlaneGeometry(1, 1); for (const g of [aAnneauG, aDisqueG, aPlan]) g.rotateX(-Math.PI / 2); aPlan.translate(0.5, 0, 0);
  const chocM = new T3.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.85, depthWrite: false });
  function annonce() {
    const o = new T3.Group(), M = op => new T3.MeshBasicMaterial({ transparent: true, opacity: op, depthWrite: false }), bord = M(0.9), plein = M(0.28);
    const [fond, g, d, bout, anneau, disque] = [[aPlan, plein], [aPlan, bord], [aPlan, bord], [aPlan, bord], [aAnneauG, bord], [aDisqueG, plein]].map(([q, m], i) => { const p = new T3.Mesh(q, m); p.position.y = m === bord ? 0.055 : 0.045; o.add(p); return p; });
    o.userData = { bord, plein, fond, g, d, bout, anneau, disque }; return o;
  }
  const CORAIL = 0xff3a2a, VIF = 0xff8a10;

  // ---------- niveau 3 : zones annoncées par le serveur, projectiles, filets, hache qui tourne ----------
  // Une zone porte tout ce qu'il faut pour la dessiner (format décrit dans server/gladiateurs.js) : une nouvelle attaque
  // annoncée par un couloir, un secteur ou un cercle n'a donc rien à ajouter ici.
  const annonces = new Map(), parts = new Map();
  function part2(o) {      // secteur d'ouverture o : bord et fond, de rayon 1
    const cle = Math.round(o * 100);
    if (!parts.has(cle)) parts.set(cle, [new T3.RingGeometry(0.93, 1, 24, 1, -o / 2, o), new T3.CircleGeometry(1, 24, -o / 2, o)].map(g => g.rotateX(-Math.PI / 2)));
    return parts.get(cle);
  }
  function part3(q) {      // anneau : q, part du rayon qui ne craint rien au centre. Bord des deux côtés, pour qu'on voie qu'on peut s'y mettre à l'abri
    const cle = 'a' + Math.round(q * 100);
    if (!parts.has(cle)) { const f = new Forme(graine(1), 0), rond = (a, b) => f.nappe([b, a].map(r => Array.from({ length: 73 }, (_, i) => [Math.cos(i / 72 * 6.2832) * r, 0, Math.sin(i / 72 * 6.2832) * r])), 0xffffff); rond(0.975, 1); rond(q, q + 0.03); parts.set(cle, [f.finir(), new T3.RingGeometry(q, 1, 72).rotateX(-Math.PI / 2)]); }
    return parts.get(cle);
  }
  function tracerZone(z) {
    let o = annonces.get(z.id);
    if (!o) { o = annonce(); sc.add(o); annonces.set(z.id, o); }
    const u = o.userData, l = z.l / U, r = (z.w || 0) / U / 2, couloir = z.f === 'l', ligne = couloir && z.c, e = ligne ? 0.05 : 0.1, plein = Math.max(0.01, z.k);
    o.position.set(tx(z.x), z.h || 0, tz(z.y)); o.rotation.y = -z.a;
    u.fond.visible = couloir; u.g.visible = u.d.visible = u.bout.visible = couloir && !ligne; u.anneau.visible = u.disque.visible = !couloir;
    if (couloir) { u.fond.scale.set(ligne ? l : l * plein, 1, ligne ? 0.05 + 0.1 * z.k : r * 2); u.g.scale.set(l, 1, e); u.d.scale.set(l, 1, e); u.g.position.z = -r; u.d.position.z = r; u.bout.scale.set(e, 1, r * 2 + e); u.bout.position.x = l - e / 2; }
    else { const large = z.f === 'a'; [u.anneau.geometry, u.disque.geometry] = z.f === 's' ? part2(z.o) : large ? part3(1 - z.w / z.l) : [aAnneauG, aDisqueG]; u.anneau.scale.setScalar(l); u.disque.scale.setScalar(large ? l : l * plein); }
    // Verrouillée, elle ne tournera plus : bord presque blanc et rouge plus dense, seuls contrastes nets sur le sable
    u.bord.color.setHex(z.v ? 0xffd8a0 : 0xc01008); u.plein.color.setHex(z.v ? 0xe01000 : 0xb00a04);
    u.bord.opacity = 0.95; u.plein.opacity = (ligne ? (z.v ? 0.9 : 0.55) : z.v ? 0.62 : 0.45) * (z.f === 'a' ? 0.25 + 0.6 * z.k : 1);
  }
  function oterZone(id, o) { sc.remove(o); o.userData.bord.dispose(); o.userData.plein.dispose(); annonces.delete(id); }
  // Filet : mailles de corde lestées de plomb, à plat quand il vole, tombé en cloche sur sa victime
  const filetM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a3020, roughness: 0.9, side: T3.DoubleSide });
  let filetG = null, resilleG = null;
  function mailles(haut) {
    const f = new Forme(graine(17), 0.12), n = 14, R = [0.12, 0.36, 0.6, 0.84, 1], p = (k, i) => { const a = (i % n) / n * 6.283 + k * 0.22; return [Math.cos(a) * R[k], haut(R[k], i % n), Math.sin(a) * R[k]]; };
    for (let k = 0; k < R.length; k++) for (let i = 0; i < n; i++) { f.tige(p(k, i), p(k, i + 1), 0.022, 0.022, 0xd8caa0, { cotes: 3, ouvert: true }); if (k) { f.tige(p(k - 1, i), p(k, i), 0.02, 0.02, 0xb8a878, { cotes: 3, ouvert: true }); f.tige(p(k - 1, i + 1), p(k, i), 0.02, 0.02, 0xb8a878, { cotes: 3, ouvert: true }); } if (k === R.length - 1 && i % 2) f.boule(p(k, i), 0.06, [1, 1, 1], 0x50505a, { detail: 0 }); }
    return f.finir();
  }
  function filetGeo() { return (filetG = filetG || mailles((r, i) => 0.12 * Math.cos(r * 1.5) + 0.05 * Math.sin(i * 2.6))); }
  function resille(a) {
    if (!a.filet) { resilleG = resilleG || mailles((r, i) => (r < 0.7 ? 2.35 - r * r * 1.5 : 1.6 - (r - 0.6) * 3.7 + 0.1 * Math.sin(i * 2.6))); a.filet = new T3.Mesh(resilleG, filetM); a.filet.castShadow = true; a.gp.add(a.filet); }
    return a.filet;
  }
  const traits = new Map(), traitG = [new T3.CylinderGeometry(0.045, 0.045, 1.9, 5), new T3.ConeGeometry(0.11, 0.34, 4), new T3.PlaneGeometry(0.42, 0.24)]; traitG[0].rotateZ(Math.PI / 2); traitG[1].rotateZ(-Math.PI / 2);
  const traitM = mat(0xc89858, { emissive: 0x402408 }), plumeM = mat(0xd03020, { emissive: 0x401008, side: T3.DoubleSide }), sillageM = additif(0xffb060, 0.5);
  function trait(a) {
    let o = traits.get(a.id);
    if (!o) {
      o = new T3.Group();
      if (a.k === 'filet') { const m = new T3.Mesh(filetGeo(), filetM); m.castShadow = true; o.add(m); }
      else if (a.k === 'hache') o.add(creerHache(), sillage(38));
      else if (a.k === 'lasso' || a.k === 'croc') o.visible = false;      // dessinés avec le centaure ou avec Croc, qui en tiennent la corde ou la chaîne
      else if (a.k === 'mot' || a.k === 'plume' || COPIE[a.k]) o = traitCopie(a.k);
      else { o.add(mesh(traitG[0], traitM), mesh(traitG[1], rustM, 1.05)); for (const q of [0, Math.PI / 2]) { const p = mesh(traitG[2], plumeM, -0.8); p.rotation.x = q; o.add(p); } const s = new T3.Mesh(flammeG, sillageM); s.scale.set(2.2, 0.1, 0.1); s.position.x = -0.6; o.add(s); o.scale.setScalar(1.15); }
      sc.add(o); traits.set(a.id, o);
    }
    return o;
  }
  // Niveau 5 : le mot d'encre des grimoires, les plumes de l'Archiviste, et les projectiles des joueurs tels qu'il les copie
  const COPIE = { c_fleche: 'n', c_percante: 'p', c_glace: 'g', c_feu: 'b', c_marteau: 'l' }, motM = new T3.MeshStandardMaterial({ color: 0x1a0c2c, emissive: couleur(0x4a10a0), roughness: 0.3, flatShading: true });
  const plumeG = (() => { const f = new Forme(graine(19), 0.1); f.tige([-0.75, 0, 0], [0.62, 0, 0], 0.03, 0.02, 0xe8e2d4, { cotes: 4 }); f.tige([0.6, 0, 0], [0.86, 0, 0], 0.045, 0.004, 0xd8a640, { cotes: 4 }); for (const s of [-1, 1]) f.nappe([[[0.35, 0, 0], [0.2, 0.03, 0.05 * s]], [[0.05, 0, 0], [-0.12, 0.05, 0.19 * s]], [[-0.4, 0, 0], [-0.6, 0.05, 0.2 * s]], [[-0.75, 0, 0], [-0.95, 0.03, 0.08 * s]]], (x, y, z) => (x > -0.3 ? 0x8a6cc0 : 0x5a3c8c)); return f.finir(); })();
  const plumeVM = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T3.DoubleSide, emissive: couleur(0x3a1880), roughness: 0.7 });
  function traitCopie(k) {
    let o = new T3.Group();
    if (k === 'c_feu') return flamme('b', encreurs);
    if (k === 'c_marteau') return marteauLumiere(true);
    const lueur = (l, e, x) => { const s = new T3.Mesh(flammeG, encreurs.queue); s.scale.set(l, e, e); s.position.x = x; o.add(s); };
    if (k === 'mot') { for (const [x, y, z, r] of [[0, 0, 0, 0.21], [-0.22, 0.06, 0.09, 0.14], [-0.2, -0.05, -0.1, 0.12]]) { const m = mesh(boulG, motM, x, y, z); m.scale.setScalar(r); o.add(m); } const h = new T3.Mesh(boulG, encreurs.halo); h.scale.setScalar(0.34); o.add(h); lueur(1.1, 0.2, -0.1); return o; }
    if (k === 'plume') { const m = new T3.Mesh(plumeG, plumeVM); m.castShadow = true; m.scale.setScalar(1.25); o.add(m); lueur(1.6, 0.13, -0.5); return o; }
    o.add(mesh(arrG, k === 'c_glace' ? arM.g : arM.mal), mesh(tipG, k === 'c_glace' ? arM.g : arM.mal, 0.6)); lueur(k === 'c_percante' ? 3 : 1.5, k === 'c_percante' ? 0.24 : 0.12, 0.1); o.scale.setScalar(k === 'c_percante' ? 1.7 : 1.25);
    return o;
  }
  // Traînée de la double hache du centaure, au ras du cercle réellement balayé
  const SILLAGE = 2.6, sillageLameM = new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T3.DoubleSide, fog: false });
  function sillage(rayon) {
    const R = rayon / U, g = new T3.RingGeometry(R * 0.62, R, 40, 3, -SILLAGE, SILLAGE), p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const k = 1 + Math.max(-SILLAGE, -((Math.atan2(-p.getY(i), p.getX(i)) + Math.PI * 4) % (Math.PI * 2))) / SILLAGE, r = (Math.hypot(p.getX(i), p.getY(i)) / R - 0.62) / 0.38; col.push(1, 0.55 + 0.4 * r, 0.3 + 0.55 * r, Math.max(0, k) ** 1.2 * (0.25 + 0.7 * r)); }
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 4)); g.rotateX(-Math.PI / 2);
    return new T3.Mesh(g, sillageLameM);
  }
  let centaure = null, trace = null, archiviste = null, jumeaux = null, fauche = null;
  // Le billot : la lame de Couperet fend les dalles, et la fente reste un moment
  const fenteG = (() => { const f = new Forme(graine(23), 0), n = 12, al = graine(24), l = [-1, 1].map(s => Array.from({ length: n + 1 }, (_, i) => { const k = i / n; return [k, 0, s * (0.5 * Math.sin(Math.min(1, k * 4 + 0.15) * 1.57) * (1 - k * 0.8)) * al.entre(0.6, 1.1) + 0.25 * Math.sin(i * 2.3) * k]; })); f.nappe(l, 0x050304); for (let i = 0; i < 9; i++) { const k = al.entre(0.15, 0.95), s = i % 2 ? 1 : -1, d = al.entre(0.8, 2); f.nappe([[[k, 0, 0], [k + 0.05, 0, d * s]], [[k + 0.025, 0, 0], [k + 0.055, 0, d * s]]], 0x050304); } return f.finir(); })();
  const fenteM = new T3.MeshBasicMaterial({ color: 0x050304, transparent: true, opacity: 0.85, depthWrite: false, side: T3.DoubleSide });
  function fissure(wx, wy, a, l) { lueur3d(fenteG, fenteM, tx(wx), 0.035, tz(wy), 2.2, m => { m.rotation.y = -a; m.scale.set(l / U, 1, 0.55); }); }
  const doubles = [], fauxs = new Map();      // illusions de l'Archiviste (réemployées d'une fois à l'autre) ; traînée du tourbillon copié, une par lanceur
  // Nuage de sable : grosses volutes opaques qui cachent les flèches et les visées, mais s'écartent autour du joueur local
  const VOLUTES = 6, NUAGES = 64, voluteM = new T3.MeshLambertMaterial({ color: couleur(0xc89a62), emissive: couleur(0x3a2614), transparent: true, opacity: 0.88 });
  const eclatG = new T3.BufferGeometry(), eclatM = new T3.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, blending: T3.AdditiveBlending, depthTest: false, depthWrite: false, fog: false, side: T3.DoubleSide });
  { const v = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); v.push(c, 0, s, -s * 0.09, 0, c * 0.09, s * 0.09, 0, -c * 0.09); } eclatG.setAttribute('position', new T3.Float32BufferAttribute(v, 3)); }
  const voluteG = new T3.IcosahedronGeometry(1, 1); voluteG.computeVertexNormals();      // à facettes, comme le reste
  let volutes = null, eclat = null;
  function nuage(l, t) {
    if (!volutes) { if (!l.length) return; volutes = new T3.InstancedMesh(voluteG, voluteM, VOLUTES * NUAGES); volutes.frustumCulled = false; volutes.renderOrder = 3; sc.add(volutes); }
    let n = 0; const M = new T3.Matrix4(), Q = new T3.Quaternion(), E3 = new T3.Euler(), V = new T3.Vector3(), S = new T3.Vector3();
    for (const z of l.slice(-NUAGES)) {
      const g = graine(z.id * 7 + 3), age = z.tt - z.t, vie = Math.min(1, age / 0.35) * Math.min(1, z.t / 1.4), R = z.r / U;
      for (let i = 0; i < VOLUTES; i++) {
        const a = g() * 6.283, d = Math.sqrt(g()) * R * 0.85, r = g.entre(0.75, 1.35), x = tx(z.x) + Math.cos(a) * d * (1 + age * 0.03), za = tz(z.y) + Math.sin(a) * d * (1 + age * 0.03), y = g.entre(0.35, 1.5) + Math.sin(t * 0.9 + i) * 0.12 + age * 0.06;
        const k = r * vie;      // il reste aussi épais autour des joueurs : on ne s'y voit plus
        volutes.setMatrixAt(n++, M.compose(V.set(x, y, za), Q.setFromEuler(E3.set(a + t * 0.25, a * 2 + t * 0.2, i)), S.set(k, k * 0.85, k)));
      }
    }
    volutes.count = n; volutes.visible = n > 0; volutes.instanceMatrix.needsUpdate = true;
  }
  const sable = (x, z, n, force) => { for (let i = 0; i < n; i++) part('sable', x + rnd(-0.7, 0.7), 0.1, z + rnd(-0.7, 0.7), rnd(-1, 1) * force, rnd(0.6, 2.6) * force, rnd(-1, 1) * force, rnd(0.35, 0.75), rnd(0.6, 1.5), -7); };
  function tracerAnnonce(o, T, av) {
    const u = o.userData, frappe = T.k === 'frappe' && (T.st === 'leve' || T.st === 'abat'), balaye = T.k === 'balaye' && T.st !== 'rentre', remous = T.k === 'etreinte' && T.st === 'remous';
    o.visible = frappe || balaye || remous; if (!o.visible) return;
    o.position.set(tx(T.x), 0, tz(T.y)); o.rotation.y = -T.a;
    const l = T.l / U, r = T.la / U, e = 0.1, couloir = frappe || balaye && T.st === 'leve', vif = T.v || T.st === 'abat' || T.st === 'tourne';
    for (const q of [u.fond, u.g, u.d, u.bout]) q.visible = couloir;
    u.anneau.visible = u.disque.visible = !frappe;
    if (couloir) { u.fond.scale.set(Math.max(0.01, l * (frappe ? av : 1)), 1, r * 2); u.g.scale.set(l, 1, e); u.d.scale.set(l, 1, e); u.g.position.z = -r; u.d.position.z = r; u.bout.scale.set(e, 1, r * 2 + e); u.bout.position.x = l - e / 2; }
    else if (balaye) u.fond.visible = false;
    if (!frappe) { const R = balaye ? l : r; u.anneau.scale.setScalar(R); u.disque.scale.setScalar(Math.max(0.01, R * (T.st === 'tourne' ? 1 : av))); }
    u.bord.color.setHex(vif ? VIF : CORAIL); u.plein.color.setHex(vif ? 0xff3000 : 0xff1a08);      // plus opaque que chez les autres boss : l'eau bleue mange le rouge
    u.plein.opacity = balaye ? (T.st === 'tourne' ? 0.12 : 0.3) : vif ? 0.55 : 0.42;
  }
  // Écume autour de sa base, là où elle perce la surface
  const remousG = new T3.RingGeometry(0.62, 1, 20), remousM = new T3.MeshBasicMaterial({ color: 0xbfeee6, transparent: true, opacity: 0.26, depthWrite: false }); remousG.rotateX(-Math.PI / 2);
  function oterTentacule(id, o) { sc.remove(o.T.m, o.an, o.ec); o.T.liberer(); o.an.userData.bord.dispose(); o.an.userData.plein.dispose(); tentacules.delete(id); }

  // ---------- Gardien ----------
  const Bg = new T3.Group(); sc.add(Bg); Bg.scale.setScalar(1.15); Bg.visible = false;
  let GD = null;
  function preparerGardien() {
    if (GD || !pret.gardien) return;
    const m = pret.gardien.scene, mats = {}; prepGLB(m, mats); m.rotation.y = Math.PI / 2; Bg.add(m);
    const mixer = new T3.AnimationMixer(m), acts = {}; for (const c of pret.gardien.animations) acts[c.name] = mixer.clipAction(c);
    GD = { mixer, acts, cur: '', lock: null, mats, prev: '', atk: '', px: 0, py: 0 }; mixJouer(GD, 'Idle');
  }
  // Gardiens supplémentaires (banc d'essai de performances : le jeu n'en a qu'un)
  const gardiensSupp = new Map();
  function creerGardienSupp() {
    const gp = new T3.Group(); gp.scale.setScalar(1.15);
    if (pret.gardien) {
      const m = SkeletonUtils.clone(pret.gardien.scene), mats = {};
      m.traverse(o => { if (o.isMesh) o.material = o.material.clone(); }); prepGLB(m, mats); m.rotation.y = Math.PI / 2; gp.add(m);
      const mixer = new T3.AnimationMixer(m), acts = {}; for (const c of pret.gardien.animations) acts[c.name] = mixer.clipAction(c);
      gp.userData.G = { mixer, acts, cur: '', lock: null }; mixJouer(gp.userData.G, 'Walk', { ts: 1.1, fade: 0 });
    } else gp.add(mesh(new T3.DodecahedronGeometry(1.25, 0), mat(0x2c2436, { metalness: 0.55 }), 0, 2.4, 0));
    sc.add(gp); return gp;
  }
  let BgPrim = null;
  function gardienSecours() {
    if (BgPrim) return; BgPrim = new T3.Group();
    BgPrim.add(mesh(new T3.DodecahedronGeometry(1.25, 0), mat(0x2c2436, { metalness: 0.55 }), 0, 2.4, 0));
    BgPrim.add(mesh(new T3.IcosahedronGeometry(0.5, 0), mat(0x2c2436), 0.25, 3.7, 0)); Bg.add(BgPrim);
  }
  const bL = new T3.PointLight(0xff2a1a, 1.6, 9, 2); sc.add(bL);
  const tL = new T3.PointLight(0xff2a1a, 0, 9, 2); sc.add(tL);
  const tRing = new T3.Mesh(new T3.RingGeometry(0.94, 1, 64), new T3.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthWrite: false })); tRing.rotation.x = -Math.PI / 2; tRing.position.y = 0.05; sc.add(tRing);
  const tFill = new T3.Mesh(new T3.CircleGeometry(1, 48), new T3.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.28, depthWrite: false })); tFill.rotation.x = -Math.PI / 2; tFill.position.y = 0.04; sc.add(tFill);

  // Couloir de la charge du Gardien : bords, bout, et remplissage qui avance pendant la préparation
  const couloir = new T3.Group(); couloir.visible = false; sc.add(couloir);
  const cBordM = new T3.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.9, depthWrite: false });
  const cFondM = new T3.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.28, depthWrite: false });
  const cPlan = new T3.PlaneGeometry(1, 1); cPlan.rotateX(-Math.PI / 2); cPlan.translate(0.5, 0, 0);      // part du Gardien, vers +x
  const [cFond, cGauche, cDroite, cBout] = [cFondM, cBordM, cBordM, cBordM].map((m, i) => { const o = new T3.Mesh(cPlan, m); o.position.y = i ? 0.05 : 0.04; couloir.add(o); return o; });
  function tracerCouloir(b, avance) {
    const dx = b.tx - b.x, dy = b.ty - b.y, r = b.ar / U, l = Math.hypot(dx, dy) / U + r, e = 0.1, charge = b.st === 'charge';
    couloir.visible = true; couloir.position.set(tx(b.x), 0, tz(b.y)); couloir.rotation.y = -b.f;
    cFond.scale.set(Math.max(0.01, l * (charge ? 1 : avance)), 1, r * 2);
    cGauche.scale.set(l, 1, e); cDroite.scale.set(l, 1, e); cGauche.position.z = -r; cDroite.position.z = r;
    cBout.scale.set(e, 1, r * 2 + e); cBout.position.x = l - e / 2;
    // Direction verrouillée : le couloir s'éclaircit, il ne tournera plus
    const vif = b.vr || charge; cBordM.color.setHex(vif ? 0xff7a10 : 0xff3a2a); cFondM.color.setHex(vif ? 0xff3000 : 0xff2a1a); cFondM.opacity = vif ? 0.5 : 0.28;
    tL.color.setHex(0xff2a1a); tL.position.set(tx(b.x) + Math.cos(b.f) * l * 0.5, 1.5, tz(b.y) + Math.sin(b.f) * l * 0.5); tL.intensity = 1 + (charge ? 1 : avance) * 2;
  }

  // ---------- flèches, zones, particules ----------
  const arrG = new T3.CylinderGeometry(0.035, 0.035, 1.1, 4); arrG.rotateZ(Math.PI / 2);
  const tipG = new T3.ConeGeometry(0.07, 0.2, 4); tipG.rotateZ(-Math.PI / 2);
  const arM = { mal: mat(0x8a5ac8, { emissive: 0x4a1890 }), n: mat(0xd8c090, { emissive: 0x302010 }), p: mat(0xe8f0ff, { emissive: 0x4060a0 }), g: mat(0x9be8ff, { emissive: 0x2080a0 }) };
  const fleches = new Map();
  function fleche(id, k) {
    let o = fleches.get(id);
    if (!o && (k === 'f' || k === 'b')) { o = flamme(k); sc.add(o); fleches.set(id, o); }
    if (!o && k === 'l') { o = marteauLumiere(); sc.add(o); fleches.set(id, o); }
    if (!o && k === 'd') { o = flamme('f'); o.scale.setScalar(0.6); o.userData.feu = 0.3; sc.add(o); fleches.set(id, o); }      // diablotin
    if (!o && k === 'r') { o = flamme('f', refletM); o.scale.setScalar(1.25); o.userData.feu = 0; o.userData.reflet = true; sc.add(o); fleches.set(id, o); }      // renvoyé par un miroir de poche
    if (!o) { o = new T3.Group(); const c = mesh(arrG, arM[k] || arM.n); o.add(c); o.add(mesh(tipG, rustM, 0.6, 0, 0)); if (k === 'p') o.scale.setScalar(1.5); sc.add(o); fleches.set(id, o); }
    return o;
  }
  const zones = new Map();
  function zone(id, mal) {
    let o = zones.get(id);
    if (!o) {
      o = new T3.Mesh(new T3.RingGeometry(0.9, 1, 48), new T3.MeshBasicMaterial({ color: mal ? 0xb060ff : 0xffd070, transparent: true, opacity: 0.8, depthWrite: false }));
      o.rotation.x = -Math.PI / 2; o.position.y = 0.06; sc.add(o); zones.set(id, o);
    }
    return o;
  }
  const PG = new T3.TetrahedronGeometry(0.12);
  const PM = { spark: new T3.MeshBasicMaterial({ color: 0xffb050 }), ember: new T3.MeshBasicMaterial({ color: 0xff6a20 }), bone: mat(0xd8cfb4), stone: mat(0x4a4058), blood: mat(0x6a0a14),
    magic: new T3.MeshBasicMaterial({ color: 0xa070ff }), red: new T3.MeshBasicMaterial({ color: 0xff4020 }), ice: new T3.MeshBasicMaterial({ color: 0x9be8ff }), gold: new T3.MeshBasicMaterial({ color: 0xffe080 }),
    heal: new T3.MeshBasicMaterial({ color: 0x70ff90 }), lumiere: new T3.MeshBasicMaterial({ color: couleur(0xffd870) }), soie: new T3.MeshBasicMaterial({ color: 0xdedbe8 }), ichor: new T3.MeshBasicMaterial({ color: 0xb8d838 }), poison: new T3.MeshBasicMaterial({ color: 0x6fd030 }), mana: new T3.MeshBasicMaterial({ color: couleur(0x5a9cff) }), sable: mat(0x8f6f45), corde: mat(0xd8caa0), eau: new T3.MeshBasicMaterial({ color: couleur(0xa8e8e4) }), encre: new T3.MeshBasicMaterial({ color: 0x0c0616 }), sang: new T3.MeshBasicMaterial({ color: couleur(0x4a78e8) }),      // la pieuvre saigne bleu
    page: mat(0xd8cba4, { emissive: 0x2a2418, side: T3.DoubleSide }), feu: new T3.MeshBasicMaterial({ color: couleur(0xff6a14) }), givre: new T3.MeshBasicMaterial({ color: couleur(0x70d4ff) }), luciole: new T3.MeshBasicMaterial({ color: couleur(0xd8ff60) }) };
  PM.sable ||= mat(0x8a7a66); PM.fumee = new T3.MeshBasicMaterial({ color: 0x4a4644 }); luisant(PM.feu); luisant(PM.ember); luisant(PM.luciole);
  const pool = [], live = [];
  // Un éclat de chaque matière, caché sous le sol et dessiné quelques images à l'arrivée d'un joueur : sa lanterne
  // oblige la carte graphique à recompiler les matières, ce qui figeait l'image au premier coup porté
  const temoins = new T3.Group(); temoins.position.y = -50; sc.add(temoins);
  for (const k in PM) { const m = new T3.Mesh(PG, PM[k]); m.castShadow = true; m.frustumCulled = false; temoins.add(m); }
  for (const m of [...Object.values(feuM), ...eclairM, rocheM, colonneM, souffleM, cibleM, solM, bulleM, marteauM, encreM, flaqueM, traitM, plumeM, ...Object.values(encreurs), ...Object.values(refletM), cordeM, encrierM, motM, solMal, ...eclairMal]) { const q = new T3.Mesh(boulG, m); q.castShadow = m === rocheM; q.frustumCulled = false; temoins.add(q); }
  temoins.add(creerDiablotin().gp, creerBanniere().gp);
  let chauffe = 3; const chauds = {};      // chauds : modèles témoins de chaque arène
  function part(type, x, y, z, vx, vy, vz, life, s, gv) {
    if (live.length > 700) return; if (!PM[type]) type = 'stone';      // une matière inconnue arrêterait tout l'affichage
    let m = pool.pop(); if (!m) { m = new T3.Mesh(PG, PM[type]); m.castShadow = true; } else m.material = PM[type];
    m.scale.setScalar(s); m.position.set(x, y, z); m.userData = { vx, vy, vz, life, max: life, g: gv, s }; sc.add(m); live.push(m);
  }
  function burst(type, wx, wy, h, n, v0, v1, u0, u1, l0, l1, s0, s1, gv) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(v0, v1); part(type, tx(wx), h, tz(wy), Math.cos(a) * v, rnd(u0, u1), Math.sin(a) * v, rnd(l0, l1), rnd(s0, s1), gv); } }
  const rings = [];
  function ring(wx, wy, rr, col = 0xffa060) { const m = new T3.Mesh(new T3.RingGeometry(0.85, 1, 48), new T3.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(tx(wx), 0.08, tz(wy)); m.userData = { r: rr / U, l: 0.45, m: 0.45 }; sc.add(m); rings.push(m); }
  const TEINTE_ASTRE = { braise: 0xff6a30, givre: 0x60b8ff, or: 0xffc040, lune: 0xa060ff }, filetEtoileG = new T3.CylinderGeometry(0.16, 0.7, 10, 8, 1, true), filetEtoileM = additif(0x90c0ff, 0.8);
  // Onde fine, pour les très grands rayons
  const ondeG = new T3.RingGeometry(0.955, 1, 72);
  function onde(wx, wy, rr, col) { ring(wx, wy, rr, couleur(col)); rings[rings.length - 1].geometry = ondeG; }
  const VIOLET = 0xa070ff;      // parade parfaite, et ennemi qu'elle a ralenti
  // Éclats qui flottent autour d'un ennemi ralenti par une parade parfaite
  const fige = (o, dt, n, large, haut) => { if (o.ra && Math.random() < dt * n) part('magic', tx(o.x) + rnd(-large, large), rnd(0.2, haut), tz(o.y) + rnd(-large, large), 0, rnd(0.1, 0.4), 0, rnd(0.5, 0.9), rnd(0.5, 0.9), 0); };
  const flashes = [];
  const fL = new T3.PointLight(0xffb070, 0, 20, 2); fL.position.y = 2; sc.add(fL);
  let secousse = 0;

  // Événements de jeu → effets (appelés au moment où l'état interpolé les atteint)
  function evenement(e, moi) {
    switch (e.k) {
      case 'shoot': burst('spark', e.x, e.y, 1.1, 3, 1, 3, 0, 1, 0.1, 0.25, 0.4, 0.7, -5); if (e.id !== moi) gesteTir(archers.get(e.id)); break;
      case 'tp': if (e.id !== moi) teleport(e.x0, e.y0, e.x, e.y); break;      // la nôtre est déjà affichée (main.js)
      case 'amorce': burst('spark', e.x, e.y, 1.3, 10, 1, 3, 1, 4, 0.2, 0.4, 0.4, 0.7, -6); break;
      case 'explose': volatiliser(e.id); burst('bone', e.x, e.y, 1, 26, 3, 8, 2, 8, 0.7, 1.3, 0.7, 1.4, -16);   // puis comme les autres explosions
      case 'boum': lueur3d(boulG, souffleM, tx(e.x), 0.8, tz(e.y), 0.3, (m, k) => m.scale.setScalar(e.r / U * (1 - k * k * 0.75)));
        burst('feu', e.x, e.y, 0.8, Math.round(e.r * 0.5), 2, e.r / 11, 1, 7, 0.4, 1, 0.8, 1.7, -7); burst('spark', e.x, e.y, 0.8, 18, 2, 7, 1, 5, 0.2, 0.5, 0.5, 1, -8); burst('stone', e.x, e.y, 0.3, Math.round(e.r * 0.2), 2, 7, 2, 7, 0.6, 1.1, 0.8, 1.8, -18);
        ring(e.x, e.y, e.r, couleur(0xff6a10)); flashes.push({ x: e.x, y: e.y, l: 0.26 }); secousse = Math.max(secousse, e.r > 80 ? 15 : 7); break;
      case 'nova': burst('givre', e.x, e.y, 0.5, 50, 4, 9, 0.2, 3, 0.3, 0.6, 0.7, 1.4, -4); burst('ice', e.x, e.y, 0.5, 20, 3, 8, 0.2, 3, 0.3, 0.6, 0.6, 1.2, -4); ring(e.x, e.y, e.r, couleur(0x4cc4ff)); ring(e.x, e.y, e.r * 0.6, couleur(0x9ce4ff)); secousse = Math.max(secousse, 5); break;
      case 'foudre': foudre(e.pts); secousse = Math.max(secousse, 4); break;
      case 'rate': burst('mana', e.x, e.y, 1.7, 7, 0.4, 1.6, 0.5, 2, 0.2, 0.4, 0.4, 0.7, -4); break;
      case 'coup': if (e.id !== moi) coupDeHache(archers.get(e.id), e.r, e.o); break;
      case 'fracas': burst('stone', e.x, e.y, 0.3, 34, 2, 8, 3, 8, 0.6, 1.2, 1, 2.2, -18); burst('spark', e.x, e.y, 0.4, 16, 3, 8, 1, 4, 0.2, 0.4, 0.4, 0.8, -9); ring(e.x, e.y, e.r, 0xffc070); flashes.push({ x: e.x, y: e.y, l: 0.18 }); secousse = Math.max(secousse, 10); break;
      case 'hit': { const o = squelettes.get(e.id); if (o) { o.userData.ang = e.ang; o.userData.eclat = 0.12; } }
        burst('bone', e.x, e.y, 1.2, 9, 1.5, 4, 1, 4, 0.5, 0.9, 0.6, 1.1, -14); if (e.fe) burst('feu', e.x, e.y, 1.1, 12, 1, 4, 0.5, 3, 0.3, 0.6, 0.6, 1.1, -4); break;
      case 'bhit': burst(areneId === 'nid' ? 'ichor' : areneId === 'crypte' ? 'sang' : areneId === 'amphitheatre' ? 'blood' : areneId === 'bibliotheque' ? 'page' : areneId === 'echafaud' ? 'blood' : areneId === 'puits' ? 'encre' : areneId === 'observatoire' ? (e.pr ? 'magic' : 'gold') : 'red', e.x, e.y, 2.4, e.pr ? 2 : 8, 2, 5, 0, 4, 0.2, 0.4, 0.5, 0.9, -9); if (e.fl) { burst('blood', e.x, e.y, 2.1, 10, 1, 5, 1, 5, 0.3, 0.7, 0.6, 1.2, -13); burst('feu', e.x, e.y, 2.1, 7, 1, 4, 0.5, 4, 0.2, 0.5, 0.5, 1, -4); } burst('spark', e.x, e.y, 2.4, 5, 2, 5, 0, 3, 0.1, 0.25, 0.4, 0.7, -9); if (areneId === 'bibliotheque') archiviste?.frapper(); if (e.rd) { burst('heal', e.x, e.y, 2.6, 14, 2, 6, 1, 5, 0.3, 0.6, 0.7, 1.3, -6); onde(e.x, e.y, 30, 0x5cffa0); } break;
      case 'spark': if (e.fe) burst('feu', e.x, e.y, 1.1, 9, 1, 3.5, 0.5, 3, 0.3, 0.6, 0.5, 1, -5); burst('spark', e.x, e.y, 1.1, 6, 1.5, 4, 0, 3, 0.1, 0.3, 0.4, 0.7, -9); break;
      case 'mobdie': {
        if (PETITES[e.m]) {
          if (e.m === 'comete') { burst('givre', e.x, e.y, 1.1, 34, 2, 7, 1, 6, 0.4, 0.9, 0.8, 1.6, -6); burst('magic', e.x, e.y, 1.1, 16, 1, 5, 1, 4, 0.4, 0.8, 0.8, 1.4, -4); onde(e.x, e.y, 44, 0x6ab0ff); flashes.push({ x: e.x, y: e.y, l: 0.12 }); }
          else if (REJETONS.includes(e.m)) burst('encre', e.x, e.y, 0.9, 26, 1, 5, 1, 5, 0.4, 0.9, 0.7, 1.4, -12);
          else if (GLADIATEURS.includes(e.m)) { burst('blood', e.x, e.y, 1.1, 24, 1, 4.5, 1, 5, 0.4, 0.9, 0.5, 1.1, -14); sable(tx(e.x), tz(e.y), 10, 1); decors[areneId]?.acclamer?.(0.7); }
          else if (e.m === 'illusion') { burst('page', e.x, e.y, 2.2, 44, 1, 5, 0.5, 6, 0.6, 1.4, 1, 2.1, -4); burst('encre', e.x, e.y, 1.8, 26, 1, 5, 0.5, 5, 0.4, 0.9, 0.8, 1.6, -11); }
          else if (GRIMOIRES.includes(e.m)) { burst('page', e.x, e.y, 1.8, 16, 0.6, 3, 0.5, 4, 0.6, 1.3, 1, 1.9, -4); burst('encre', e.x, e.y, 1.8, 12, 1, 4, 0.5, 4, 0.4, 0.8, 0.6, 1.2, -12); burst('magic', e.x, e.y, 1.6, 8, 0.3, 1.4, 1, 3, 0.5, 1, 0.5, 1, 1); }
          else if (CONDAMNES.includes(e.m)) { burst('blood', e.x, e.y, 1.1, 20, 1, 4.5, 1, 5, 0.4, 0.9, 0.5, 1.1, -14); burst('spark', e.x, e.y, 0.9, 6, 1, 3, 0.5, 3, 0.2, 0.4, 0.4, 0.7, -9); }
          else if (e.m === 'noye') { burst('eau', e.x, e.y, 0.9, 22, 1, 4, 1, 5, 0.4, 0.8, 0.5, 1.1, -14); burst('poison', e.x, e.y, 1, 8, 0.5, 2.5, 1, 4, 0.4, 0.8, 0.5, 0.9, -12); }
          else burst(e.m === 'venimeuse' ? 'poison' : 'ichor', e.x, e.y, 0.5, 14, 1, 4, 1, 4, 0.4, 0.8, 0.5, 1, -14);
          faireTomber(e.id);
          break;
        }
        burst('bone', e.x, e.y, 1, 20, 1.5, 5, 2, 6, 0.7, 1.3, 0.7, 1.4, -16); burst('magic', e.x, e.y, 1, 10, 0.3, 1, 1, 3, 0.6, 1.1, 0.6, 1, 1.5);
        faireTomber(e.id);
        break;
      }
      case 'slam': burst('stone', e.x, e.y, 0.3, 40, 3, 10, 4, 9, 0.8, 1.4, 1.2, 2.6, -18); burst('spark', e.x, e.y, 0.4, 22, 3, 9, 1, 5, 0.2, 0.5, 0.4, 0.8, -9); ring(e.x, e.y, e.r); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = 16; break;
      case 'choc': burst('stone', e.x, e.y, 1.6, 46, 2, 9, 1, 9, 0.7, 1.4, 1.1, 2.6, -18); burst('spark', e.x, e.y, 1.8, 20, 2, 8, 0, 5, 0.2, 0.5, 0.4, 0.8, -9); ring(e.x, e.y, 60); flashes.push({ x: e.x, y: e.y, l: 0.25 }); secousse = Math.max(secousse, 18); break;
      case 'spawn':
        if (areneId === 'nid') { burst(e.big ? 'stone' : 'soie', e.x, e.y, 0.4, e.big ? 40 : 10, 1, e.big ? 7 : 3, 1, 4, 0.4, 0.9, 0.6, 1.3, -10); if (e.big) { ring(e.x, e.y, 80, 0xd0c8e0); secousse = Math.max(secousse, 12); } break; }
        if (areneId === 'crypte') { burst('eau', e.x, e.y, 0, 20, 0.5, 2.5, 2, 6, 0.4, 0.9, 0.5, 1.1, -14); ring(e.x, e.y, 30, 0x9fe0da); break; }
        if (areneId === 'amphitheatre') { sable(tx(e.x), tz(e.y), e.big ? 50 : 12, e.big ? 2.2 : 1); decors.amphitheatre.ouvrir(e.x, e.y); if (e.big) { decors.amphitheatre.acclamer(1); secousse = Math.max(secousse, 12); } break; }
        if (areneId === 'bibliotheque') { burst('page', e.x, e.y, e.big ? 1 : 1.6, e.big ? 60 : 9, 0.5, e.big ? 6 : 3, 0.5, 5, 0.5, 1.3, 0.8, 1.8, -4); burst('magic', e.x, e.y, 1.4, e.big ? 40 : 14, 0.3, 2, 0.5, 3, 0.5, 1, 0.6, 1.1, 0.5); if (e.big) { ring(e.x, e.y, 90, VIOLET); secousse = Math.max(secousse, 10); } break; }
        if (areneId === 'echafaud') { burst('stone', e.x, e.y, 0.2, e.big ? 30 : 6, 0.5, e.big ? 5 : 2, 0.5, 3, 0.4, 0.8, 0.5, 1.2, -12); decors.echafaud.ouvrir(e.x, e.y); if (e.big) { ring(e.x, e.y, 120, 0xffa028); secousse = Math.max(secousse, 12); } break; }
        if (areneId === 'puits') { burst('stone', e.x, e.y, 0.3, e.big ? 40 : 10, 1, e.big ? 6 : 3, 0.5, 4, 0.5, 1, 0.6, 1.5, -12); if (e.big) secousse = Math.max(secousse, 14); break; }
        burst('magic', e.x, e.y, 0.2, e.big ? 60 : 24, 0.2, 1.6, 1, 4, 0.6, 1.2, 0.6, 1.1, 1.5);
        if (arene && !e.big) { let best = null, bd = 1e9; for (const h of arene.herses) { const d = Math.hypot(h.g.x - e.x, h.g.y - e.y); if (d < bd) { bd = d; best = h; } } if (best) best.up = 1.6; }
        break;
      case 'parfait': burst('lumiere', e.x, e.y, 1.1, 14, 2, 6, 0.5, 4, 0.2, 0.5, 0.6, 1.1, -6); burst('magic', e.x, e.y, 0.8, 16, 2, 5, 0.5, 3, 0.3, 0.6, 0.6, 1.1, -3);
        ring(e.x, e.y, 48, 0xe2ccff); ring(e.x, e.y, 26, VIOLET); flashes.push({ x: e.x, y: e.y, l: 0.2 }); if (e.id === moi) secousse = Math.max(secousse, 4);
        if (e.ex !== undefined) { burst('magic', e.ex, e.ey, 1.3, 18, 0.5, 2, 0.5, 2.5, 0.4, 0.8, 0.6, 1.1, 0); ring(e.ex, e.ey, 34, VIOLET); } break;
      case 'roll': burst('stone', e.x, e.y, 0.1, 5, 0.5, 1.5, 0.5, 1.5, 0.3, 0.5, 0.4, 0.7, -12); break;
      case 'phit': burst('blood', e.x, e.y, 1, 12, 1.5, 4, 1, 4, 0.4, 0.8, 0.5, 1, -14); if (e.id === moi) secousse = Math.max(secousse, 7);
        { const a = archers.get(e.id); if (a && a.mixer && !occupe(a, 'h')) arJouer(a, 'h', 'Hit', { once: true, fade: 0.04 }); } break;
      case 'ami': burst('spark', e.x, e.y, 1.1, 8, 1, 3, 0, 2, 0.2, 0.4, 0.4, 0.7, -6); break;
      case 'pdown': burst('blood', e.x, e.y, 0.8, 20, 1, 4, 1, 4, 0.5, 1, 0.5, 1, -14); break;
      case 'soin': burst('heal', e.x, e.y, 0.7, 9, 0.2, 0.9, 1, 2.6, 0.5, 0.9, 0.5, 0.8, 0.5); burst('lumiere', e.x, e.y, 0.7, 4, 0.2, 0.8, 1, 2.4, 0.4, 0.8, 0.4, 0.7, 0.5); break;
      case 'pare': burst('lumiere', e.x, e.y, 1.1, 16, 1.5, 5, 0.5, 4, 0.2, 0.5, 0.6, 1.1, -8); burst('spark', e.x, e.y, 1.1, 8, 2, 5, 0, 3, 0.1, 0.3, 0.4, 0.8, -8); flashes.push({ x: e.x, y: e.y, l: 0.12 }); if (e.id === moi) secousse = Math.max(secousse, 4); break;
      case 'protege': burst('lumiere', e.x, e.y, 0.3, 26, 0.6, 1.8, 1.5, 4, 0.4, 0.9, 0.5, 1, -1); ring(e.x, e.y, 34, couleur(OR)); { const a = archers.get(e.id); if (a) a.choque = 1; } break;
      case 'absorbe': burst('lumiere', e.x, e.y, 1.2, 12, 2, 5, 0, 3, 0.2, 0.5, 0.5, 0.9, -6); { const a = archers.get(e.id); if (a) a.choque = 1; } break;
      case 'brise': burst('lumiere', e.x, e.y, 1.2, 34, 2, 6, 0.5, 5, 0.3, 0.8, 0.7, 1.4, -10); ring(e.x, e.y, 30, couleur(OR)); break;
      case 'releve': if (e.lu) { burst('luciole', e.x, e.y, 0.4, 34, 0.4, 2.6, 2, 6, 0.6, 1.2, 0.6, 1.1, -1); lueur3d(colonneG, lucioleM, tx(e.x), 1.5, tz(e.y), 0.5, (m, k) => m.scale.set(0.4 + k, 1.6, 0.4 + k)); ring(e.x, e.y, 70, couleur(0xd8ff60)); break; }
        burst('gold', e.x, e.y, 0.5, 30, 0.5, 2, 1, 4, 0.6, 1.2, 0.5, 0.9, 1); ring(e.x, e.y, 50, 0xffe080); break;
      case 'conso': burst('heal', e.x, e.y, 0.5, 24, 0.3, 1.5, 1, 3, 0.6, 1.2, 0.5, 0.9, 1); break;
      case 'pouvoir': if (e.p === 'volee') burst('spark', e.x + Math.cos(e.ang) * 20, e.y + Math.sin(e.ang) * 20, 1.1, 10, 1, 4, 0, 2, 0.1, 0.3, 0.4, 0.7, -5);
        if (e.p === 'fleche_glacante') burst('ice', e.x, e.y, 1.1, 10, 0.5, 2, 0, 2, 0.3, 0.6, 0.4, 0.7, -3);
        if (e.p === 'charge') burst('stone', e.x, e.y, 0.2, 16, 1, 5, 0.5, 3, 0.3, 0.7, 0.6, 1.2, -12);
        { const a = archers.get(e.id); if (a && a.mixer) { if (GESTES[e.p]) arJouer(a, 'h', GESTES[e.p], { once: true, fade: 0.06 });
          if (a.braise) { arJouer(a, 'h', e.p === 'nova_de_givre' ? 'Plant' : 'CastBig', { once: true, fade: 0.05 }); a.eclat = 1.6; } } }
        if (e.p === 'sol_consacre') { ring(e.x, e.y, 60, couleur(OR)); burst('lumiere', e.x, e.y, 0.2, 40, 1, 5, 1, 4, 0.4, 0.9, 0.6, 1.2, -4); secousse = Math.max(secousse, 5); }
        if (e.p === 'defi') { ring(e.x, e.y, 140, couleur(0xff7a30)); ring(e.x, e.y, 70, couleur(OR)); burst('lumiere', e.x, e.y, 1.6, 26, 2, 6, 0, 3, 0.4, 0.8, 0.5, 1, -2); secousse = Math.max(secousse, 6); }
        if (e.p === 'cri_de_guerre') { ring(e.x, e.y, 150, 0xc06a28); burst('gold', e.x, e.y, 1.6, 34, 2, 7, 0, 3, 0.4, 0.8, 0.5, 0.9, -2); secousse = Math.max(secousse, 6); }
        break;
      case 'ponte': burst('soie', e.x, e.y, 2.5, 26, 1, 5, 2, 6, 0.4, 0.9, 0.6, 1.1, -10); break;
      case 'oeuf': burst('ichor', e.x, e.y, 0.6, 14, 1, 4, 1, 5, 0.4, 0.8, 0.6, 1.1, -14); burst('soie', e.x, e.y, 0.6, 8, 1, 3, 1, 3, 0.4, 0.8, 0.6, 1, -12); break;
      case 'eclot': burst('soie', e.x, e.y, 0.6, 16, 1.5, 5, 1, 5, 0.4, 0.8, 0.6, 1.2, -12); burst('ember', e.x, e.y, 0.6, 8, 1, 3, 1, 3, 0.3, 0.6, 0.5, 0.9, -8); break;
      case 'jet': burst('soie', e.x, e.y, 1.4, 6, 1, 3, 0, 2, 0.15, 0.35, 0.5, 0.9, -5); break;
      case 'splat': burst('soie', e.x, e.y, 1, 9, 1, 3.5, 0, 3, 0.25, 0.5, 0.5, 0.9, -10); break;
      case 'englue': burst('soie', e.x, e.y, 0.6, 18, 0.5, 2.5, 0.5, 3, 0.4, 0.8, 0.6, 1.1, -8); break;
      case 'emballe': burst('soie', e.x, e.y, 1.2, 40, 1, 4, 0.5, 4, 0.4, 0.9, 0.7, 1.3, -8); ring(e.x, e.y, 40, 0xe0dcf0); if (e.id === moi) secousse = Math.max(secousse, 9); break;
      case 'cocon': case 'debat': burst('soie', e.x, e.y, 1.3, 7, 1, 3, 0, 3, 0.25, 0.5, 0.5, 0.9, -10); { const a = archers.get(e.id); if (a) a.choc = 1; } break;
      case 'libere': burst('soie', e.x, e.y, 1.2, 50, 2, 7, 1, 6, 0.4, 0.9, 0.7, 1.4, -12); ring(e.x, e.y, 45, 0xffe080); break;
      // Niveau 2
      case 'maree': if (e.st === 'monte') secousse = Math.max(secousse, 6); break;
      case 'agrippe': if (areneId === 'echafaud') { burst('blood', e.x, e.y, 1, 18, 1, 4, 0.5, 4, 0.3, 0.7, 0.5, 1, -12); burst('spark', e.x, e.y, 1, 12, 1, 5, 0, 3, 0.2, 0.4, 0.4, 0.8, -9); ring(e.x, e.y, 34, 0xff7a50); const a = archers.get(e.id); if (a) a.choc = 1; if (e.id === moi) secousse = Math.max(secousse, 10); break; }
        if (areneId === 'amphitheatre') { burst('corde', e.x, e.y, 1, 16, 1, 3, 0.5, 3, 0.3, 0.6, 0.5, 0.9, -8); sable(tx(e.x), tz(e.y), 18, 1.6); ring(e.x, e.y, 34, 0xff7a50); const a = archers.get(e.id); if (a) a.choc = 1; if (e.id === moi) secousse = Math.max(secousse, 10); break; }
        burst('eau', e.x, e.y, 0.8, 22, 1, 4, 1, 5, 0.3, 0.7, 0.6, 1.1, -12); ring(e.x, e.y, 34, 0xff7a50); if (e.id === moi) secousse = Math.max(secousse, 8); break;
      case 'degage': burst(areneId === 'amphitheatre' ? 'corde' : areneId === 'echafaud' ? 'spark' : areneId === 'puits' ? 'stone' : 'eau', e.x, e.y, 0.9, 7, 1, 3, 0.5, 3, 0.2, 0.5, 0.5, 0.9, -10); { const a = archers.get(e.id); if (a) a.choc = 1; } break;
      case 'lache': burst(areneId === 'amphitheatre' ? 'sable' : areneId === 'echafaud' ? 'spark' : areneId === 'puits' ? 'stone' : 'eau', e.x, e.y, 0.9, 26, 2, 6, 1, 5, 0.3, 0.7, 0.6, 1.1, -12); ring(e.x, e.y, 36, 0xffe080); break;
      case 'gerbe': for (let i = 0; i < 40; i++) { const a = rnd(0, 6.283), d = rnd(2.4, e.r / U); part('eau', tx(e.x) + Math.cos(a) * d, 0.1, tz(e.y) + Math.sin(a) * d, Math.cos(a) * 2, rnd(4, 9), Math.sin(a) * 2, rnd(0.6, 1.1), rnd(0.8, 1.8), -15); }
        burst('eau', e.x, e.y, 0.4, 90, 2, 9, 4, 13, 0.7, 1.4, 0.8, 2, -16); burst('stone', e.x, e.y, 0.3, 14, 2, 8, 3, 8, 0.6, 1.1, 0.8, 1.8, -18); ring(e.x, e.y, e.r, 0xbfeee6); ring(e.x, e.y, e.r * 0.6, 0xbfeee6); secousse = Math.max(secousse, 15); break;
      case 'sort': burst('eau', e.x, e.y, 0, 18, 0.5, 2.5, 2, 7, 0.4, 0.9, 0.6, 1.3, -14); ring(e.x, e.y, 34, 0x9fe0da); break;
      case 'jaillit': burst('eau', e.x, e.y, 0.1, 44, 0.8, 4, 4, 11, 0.5, 1.1, 0.7, 1.5, -15); ring(e.x, e.y, 46, 0xbfeee6); secousse = Math.max(secousse, 6); break;
      case 'claque': {
        const dx = e.x2 - e.x, dy = e.y2 - e.y, n = Math.max(3, Math.hypot(dx, dy) / 22 | 0), l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
        for (let i = 1; i <= n; i++) for (const s of [-1, 1]) { const x = tx(e.x + dx * i / n), z = tz(e.y + dy * i / n); for (let k = 0; k < 3; k++) part(k ? 'eau' : 'stone', x + nx * s * 0.6, 0.15, z + ny * s * 0.6, nx * s * rnd(2, 6), rnd(1, 5), ny * s * rnd(2, 6), rnd(0.3, 0.8), rnd(0.7, 1.5), -15); }
        flashes.push({ x: e.x + dx * 0.6, y: e.y + dy * 0.6, l: 0.12 }); secousse = Math.max(secousse, 12); break;
      }
      case 'tranche': burst('sang', e.x, e.y, 0.8, 60, 1, 7, 2, 8, 0.5, 1.2, 0.8, 1.7, -15); burst('eau', e.x, e.y, 0.3, 20, 1, 5, 1, 5, 0.4, 0.8, 0.6, 1.2, -14); ring(e.x, e.y, 60, 0x6a90ff); secousse = Math.max(secousse, 9); break;
      case 'entaille': burst(e.q === 'fil' ? 'feu' : e.q === 'main' ? 'encre' : e.q === 'chaine' || e.q === 'maillon' || e.q === 'astre' ? 'spark' : e.q === 'roc' ? 'stone' : e.q || 'sang', e.x, e.y, 0.9, 8, 1, 4, 0.5, 4, 0.3, 0.6, 0.5, 1, -12); break;
      // Niveau 8
      case 'pose': onde(e.x, e.y, 60, TEINTE_ASTRE[e.m]); burst('spark', e.x, e.y, 4, 14, 1, 4, 0, 3, 0.3, 0.6, 0.6, 1, -4); break;
      case 'astrebrise': { const c = TEINTE_ASTRE[e.m], q = { braise: 'feu', givre: 'givre', or: 'gold', lune: 'magic' }[e.m] || 'feu'; burst(q, e.x, e.y, 1.2, 50, 2, 10, 1, 9, 0.5, 1.2, 1, 2.3, -9); burst('stone', e.x, e.y, 1.2, 26, 2, 7, 2, 8, 0.6, 1.3, 1, 2.2, -15);
        onde(e.x, e.y, 120, c); onde(e.x, e.y, 60, 0xffffff); lueur3d(boulG, souffleM, tx(e.x), 1.2, tz(e.y), 0.35, (m, k) => m.scale.setScalar(3.4 * (1 - k * k * 0.75))); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 10); break; }
      case 'decouvert': onde(e.x, e.y, 90, 0xffc050); onde(e.x, e.y, 50, 0xffffff); burst('ice', e.x, e.y, 3.5, 50, 3, 9, 0, 6, 0.4, 0.9, 0.9, 1.8, -9); secousse = Math.max(secousse, 8); break;
      case 'empoigne': onde(e.x, e.y, 40, 0xff6a30); burst('feu', e.x, e.y, 1.2, 10, 1, 3, 1, 3, 0.3, 0.6, 0.6, 1.1, 0); break;
      case 'jette': mangeur?.frapper(); burst('stone', e.x, e.y, 0.3, 16, 2, 6, 1, 4, 0.4, 0.8, 0.8, 1.6, -12); onde(e.x, e.y, 60, 0xff6a30); secousse = Math.max(secousse, 7); break;
      case 'rebond': burst('stone', e.x, e.y, 0.8, 22, 2, 8, 2, 7, 0.5, 1, 0.9, 2, -14); burst('feu', e.x, e.y, 1, 20, 2, 7, 1, 5, 0.3, 0.7, 0.8, 1.6, -6); onde(e.x, e.y, 80, 0xff8a40); flashes.push({ x: e.x, y: e.y, l: 0.14 }); secousse = Math.max(secousse, 9); break;
      case 'felee': burst('stone', e.x, e.y, 0.6, 20, 1, 5, 2, 6, 0.5, 1, 0.8, 1.7, -13); burst('fumee', e.x, e.y, 1, 12, 0.5, 2, 1, 2, 0.8, 1.4, 1, 2, 0); break;
      case 'piquee': burst('gold', e.x, e.y, 0.3, 10, 1, 3, 1, 4, 0.25, 0.5, 0.5, 0.9, -6); onde(e.x, e.y, 26, 0xffd070); break;
      case 'embrase': flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 8); break;
      case 'etoile': burst('givre', e.x, e.y, 0.5, 26, 2, 7, 1, 6, 0.3, 0.7, 0.8, 1.6, -8); burst('spark', e.x, e.y, 0.5, 10, 2, 6, 1, 4, 0.2, 0.4, 0.5, 0.9, -8); onde(e.x, e.y, e.r, 0x80b8ff); flashes.push({ x: e.x, y: e.y, l: 0.12 }); secousse = Math.max(secousse, 3);
        lueur3d(filetEtoileG, filetEtoileM, tx(e.x), 5, tz(e.y), 0.25, (m, k) => m.scale.set(k, 1, k)); break;
      case 'gueule': onde(e.x, e.y, 300, 0xffa040); flashes.push({ x: e.x, y: e.y, l: 0.2 }); break;
      case 'mord': burst('ember', e.x, e.y, 0.6, 50, 3, 10, 1, 6, 0.3, 0.8, 1, 2, -7); burst('stone', e.x, e.y, 0.3, 30, 3, 9, 2, 7, 0.5, 1, 1, 2, -15); onde(e.x, e.y, e.r, 0xff5020); onde(e.x, e.y, e.r * 0.6, 0xffc060); flashes.push({ x: e.x, y: e.y, l: 0.25 }); secousse = Math.max(secousse, 14); break;
      case 'souleve': onde(e.x, e.y, 217, 0xa070ff); onde(e.x, e.y, 151, 0xa070ff); secousse = Math.max(secousse, 6); break;
      case 'eclate': if (e.q === 'roc') { burst('stone', e.x, e.y, 0.8, 16, 1, 5, 1, 5, 0.4, 0.9, 0.8, 1.7, -13); burst('magic', e.x, e.y, 0.8, 8, 1, 4, 1, 4, 0.3, 0.6, 0.6, 1.1, -5); } break;
      case 'trou': onde(e.x, e.y, 110, 0xffa060); flashes.push({ x: e.x, y: e.y, l: 0.12 }); break;
      case 'trououvert': onde(e.x, e.y, 130, 0xffb070); onde(e.x, e.y, 60, 0xfff0e0); burst('gold', e.x, e.y, 0.5, 26, 2, 7, 0, 3, 0.3, 0.7, 0.6, 1.1, -3); flashes.push({ x: e.x, y: e.y, l: 0.2 }); secousse = Math.max(secousse, 6); break;
      case 'trouferme': onde(e.x, e.y, 70, 0xffb070); burst('gold', e.x, e.y, 0.6, 20, 1, 5, 0, 3, 0.3, 0.6, 0.5, 0.9, -2); break;
      case 'trouavale': { const a = archers.get(e.id); if (a) a.vide = { t: 0, x: tx(e.x), z: tz(e.y), trou: true }; onde(e.x, e.y, 90, 0xfff0e0); burst('ember', e.x, e.y, 0.7, 24, 1, 5, 0, 4, 0.3, 0.8, 0.5, 1.1, -2); flashes.push({ x: e.x, y: e.y, l: 0.25 }); if (e.id === moi) secousse = Math.max(secousse, 12); break; }
      case 'vague': onde(e.x, e.y, 90, 0xff80b0); secousse = Math.max(secousse, 2.5); break;
      case 'gele': onde(e.x, e.y, 340, 0xd0b0ff); onde(e.x, e.y, 220, 0xd0b0ff); flashes.push({ x: e.x, y: e.y, l: 0.15 }); break;
      case 'reflue': onde(e.x, e.y, 320, 0x9a48ff); secousse = Math.max(secousse, 5); break;
      case 'rayon': flashes.push({ x: e.x, y: e.y, l: 0.35 }); onde(e.x, e.y, 200, 0xffc850); secousse = Math.max(secousse, 12); break;
      case 'supernova': burst('feu', e.x, e.y, 3, 110, 4, 15, 1, 12, 0.6, 1.5, 1.3, 3, -5); for (const q of [420, 300, 160]) onde(e.x, e.y, q, 0xffb040); lueur3d(boulG, souffleM, tx(e.x), 2, tz(e.y), 0.7, (m, k) => m.scale.setScalar(14 * (1 - k * k * 0.75))); flashes.push({ x: e.x, y: e.y, l: 0.5 }); secousse = Math.max(secousse, 22); break;
      case 'pulse': onde(e.x, e.y, 120, 0xffb040); secousse = Math.max(secousse, 3); break;
      case 'seteint': burst('fumee', e.x, e.y, 2, 50, 1, 5, 0, 4, 0.9, 1.9, 1.4, 3, 0); burst('stone', e.x, e.y, 0.2, 30, 2, 7, 2, 6, 0.5, 1.1, 1, 2, -14); onde(e.x, e.y, 200, 0x8090c0); secousse = Math.max(secousse, 13); break;
      case 'cometetir': burst('magic', e.x, e.y, 1.1, 8, 1, 4, 0, 2, 0.2, 0.4, 0.6, 1, 0); break;
      case 'sablier':      // le temps se rembobine : du sable le suit d'un endroit à l'autre
        for (const [wx, wy, n] of [[e.x0, e.y0, 18], [e.x, e.y, 30]]) { burst('gold', wx, wy, 0.9, n, 0.3, 2.4, 0.5, 4, 0.3, 0.8, 0.5, 1, 0.5); ring(wx, wy, 36, 0xffd070); lueur3d(colonneG, sablierM, tx(wx), 1.5, tz(wy), 0.35, (m, k) => m.scale.set(k, 1.5 - k * 0.5, k)); }
        for (let i = 1; i < 22; i++) part('gold', tx(e.x0 + (e.x - e.x0) * i / 22), rnd(0.4, 1.7), tz(e.y0 + (e.y - e.y0) * i / 22), rnd(-0.3, 0.3), rnd(-0.3, 0.5), rnd(-0.3, 0.3), 0.55 - i * 0.015, 0.6, 0);
        break;
      case 'grappin': tendre(e); burst('spark', e.x1, e.y1, 1, 8, 1, 3, 0.5, 3, 0.15, 0.35, 0.4, 0.7, -9); { const a = archers.get(e.id); if (a) gesteTir(a); } break;
      case 'diablotin': burst('feu', e.x, e.y, 1.4, 34, 0.5, 3, 0.5, 4, 0.3, 0.8, 0.6, 1.2, 0.5); burst('fumee', e.x, e.y, 1.2, 14, 0.4, 1.6, 0.5, 2, 0.5, 1, 0.9, 1.6, 0.3); ring(e.x, e.y, 34, couleur(0xff6a20)); flashes.push({ x: e.x, y: e.y, l: 0.14 }); break;
      case 'diablotinmort': burst('fumee', e.x, e.y, 1.7, 18, 0.5, 2, 0.5, 2.5, 0.4, 0.9, 0.9, 1.7, 0.3); burst('feu', e.x, e.y, 1.7, 12, 0.6, 2.4, 0.5, 2.5, 0.25, 0.6, 0.5, 0.9, 0.3); break;
      case 'tientbon': burst('red', e.x, e.y, 1.2, 26, 1.5, 5, 1, 4, 0.3, 0.6, 0.6, 1.1, -6); ring(e.x, e.y, 46, 0xff4020); if (e.id === moi) secousse = Math.max(secousse, 6); break;      // il aurait dû tomber
      case 'etourdi': burst('gold', e.x, e.y, 2.2, 14, 0.6, 2, 0.3, 2, 0.3, 0.6, 0.6, 1, -4); break;
      case 'renvoi': burst('heal', e.x, e.y, 1, 16, 2, 6, 0.5, 3, 0.25, 0.5, 0.7, 1.2, -2); onde(e.x, e.y, 30, 0x5cffa0); break;
      case 'encre': burst('encre', e.x, e.y, 1.1, 30, 1, 6, 0, 4, 0.3, 0.7, 0.8, 1.7, -9); break;
      case 'tache': burst('encre', e.x, e.y, 0.8, 12, 1, 4, 0.5, 3, 0.3, 0.6, 0.7, 1.4, -12);
        lueur3d(flaqueG, flaqueM, tx(e.x), 0.03, tz(e.y), 2.4, (m, k) => { const q = 0.9 * (1 - Math.pow(k, 8) * 0.7); m.scale.set(q, 1, q * 0.8); }); break;
      // Niveau 3
      case 'estoc': { const l = e.l / U, c = Math.cos(e.ang), s = Math.sin(e.ang); burst('spark', e.x + c * e.l * 0.9, e.y + s * e.l * 0.9, 1.3, 3, 0.5, 2, 0, 1, 0.1, 0.2, 0.4, 0.7, -5); for (let i = 0; i < 6; i++) part('sable', tx(e.x) + c * l * i / 6, 0.1, tz(e.y) + s * l * i / 6, c * rnd(0, 2), rnd(0.5, 1.6), s * rnd(0, 2), rnd(0.2, 0.45), rnd(0.5, 1), -7); break; }
      case 'bloque': burst('spark', e.x, e.y, 1.3, 10, 1.5, 4.5, 0, 3, 0.1, 0.3, 0.4, 0.8, -8); break;
      case 'lance': if (areneId === 'bibliotheque') { burst('magic', e.x, e.y, 1.7, 5, 1, 3, 0, 1.5, 0.12, 0.3, 0.4, 0.8, -4); break; }
        if (e.q === 'croc') { burst('spark', e.x, e.y, 1.7, 12, 1, 5, 0, 2, 0.1, 0.3, 0.5, 0.9, -7); secousse = Math.max(secousse, 3); break; }
        if (e.q === 'filet') burst('corde', e.x, e.y, 1.6, 6, 0.5, 2, 0, 2, 0.2, 0.4, 0.4, 0.7, -6); else burst('spark', e.x, e.y, 1.7, 5, 1, 3, 0, 1, 0.1, 0.25, 0.4, 0.7, -5); break;
      case 'tombe': if (areneId === 'bibliotheque') { burst('encre', e.x, e.y, 1, 6, 0.8, 3, 0, 2.5, 0.2, 0.45, 0.5, 1, -9); burst('magic', e.x, e.y, 1, e.q === 'mot' ? 4 : 8, 0.8, 3, 0, 2, 0.15, 0.4, 0.4, 0.8, -4); break; }
        if (areneId === 'echafaud') { burst('spark', e.x, e.y, 1.2, 9, 1, 4, 0, 3, 0.1, 0.35, 0.4, 0.8, -8); break; }
        if (e.q === 'filet') { burst('corde', e.x, e.y, 0.6, 14, 0.5, 3, 0.5, 2.5, 0.3, 0.6, 0.4, 0.9, -8); sable(tx(e.x), tz(e.y), 6, 0.8); } else { burst('spark', e.x, e.y, 1, 6, 1, 3, 0, 2, 0.1, 0.3, 0.4, 0.7, -8); sable(tx(e.x), tz(e.y), 4, 0.8); } break;
      case 'filet': burst('corde', e.x, e.y, 1.5, 18, 0.5, 2.5, 0.5, 2.5, 0.3, 0.7, 0.5, 1, -8); ring(e.x, e.y, 30, 0xe8d8a8); { const a = archers.get(e.id); if (a) a.choc = 1; } if (e.id === moi) secousse = Math.max(secousse, 6); break;
      case 'ruade': centaure?.ruer(); for (let i = 0; i < 34; i++) { const q = e.ang + rnd(-0.75, 0.75), v = rnd(3, 10); part('sable', tx(e.x) + Math.cos(e.ang) * 1.6, rnd(0.2, 1.2), tz(e.y) + Math.sin(e.ang) * 1.6, Math.cos(q) * v, rnd(1, 5), Math.sin(q) * v, rnd(0.35, 0.8), rnd(0.8, 1.8), -10); } secousse = Math.max(secousse, 11); break;
      case 'corde': burst('corde', e.x, e.y, 1.6, 30, 1, 5, 1, 5, 0.4, 0.9, 0.6, 1.1, -10); ring(e.x, e.y, 40, 0xffe080); break;
      case 'ricoche': burst('spark', e.x, e.y, 1.3, 22, 2, 7, 0, 4, 0.2, 0.5, 0.5, 1, -9); burst('stone', e.x, e.y, 1.2, 14, 1, 4, 1, 4, 0.5, 0.9, 0.7, 1.3, -14); secousse = Math.max(secousse, 7); break;
      case 'rattrape': burst('spark', e.x, e.y, 2.8, 12, 1, 4, 0, 3, 0.15, 0.35, 0.5, 0.8, -7); break;
      case 'signal': ring(e.x, e.y, 30, 0xff7a50); ring(e.x, e.y, 16, 0xff7a50); burst('spark', e.x, e.y, 2.6, 14, 0.5, 2.5, 1, 4, 0.25, 0.5, 0.5, 1, -6); break;
      case 'essouffle': sable(tx(e.x), tz(e.y), 30, 1.8); ring(e.x, e.y, 70, VIOLET); decors.amphitheatre?.acclamer(1.2); break;
      case 'colonne': if (areneId === 'puits') { decors.puits.tomber(e.i, e.ang); burst('stone', e.x, e.y, 2, 90, 2, 10, 1, 9, 0.7, 1.6, 1.3, 3, -17); for (let i = 0; i < 40; i++) { const d = rnd(0, 4.5); part('stone', tx(e.x) + Math.cos(e.ang) * d + rnd(-0.8, 0.8), rnd(0.1, 0.6), tz(e.y) + Math.sin(e.ang) * d + rnd(-0.8, 0.8), rnd(-3, 3), rnd(1, 6), rnd(-3, 3), rnd(0.6, 1.2), rnd(0.9, 2), -14); } secousse = Math.max(secousse, 24); break; }
        secousse = Math.max(secousse, 12); burst('stone', e.x, e.y, 1, 26, 1, 6, 2, 7, 0.5, 1.1, 0.8, 1.8, -17); sable(tx(e.x), tz(e.y), 24, 1.8); decors.amphitheatre?.acclamer(1.2);
        decors.amphitheatre?.briser(e.i, e.ang, (x, z, l, a) => {      // elle touche le sol : éclats et poussière sur toute sa longueur
          for (let i = 0; i < 60; i++) { const d = rnd(0, l), q = rnd(-1, 1), k = i % 3; part(k ? 'sable' : 'stone', x + Math.cos(a) * d - Math.sin(a) * q, rnd(0.1, 0.9), z + Math.sin(a) * d + Math.cos(a) * q, -Math.sin(a) * q * rnd(2, 6), rnd(1.5, k ? 4 : 7), Math.cos(a) * q * rnd(2, 6), rnd(0.4, 1), k ? rnd(1.2, 2.6) : rnd(0.8, 2), k ? -7 : -17); }
          secousse = Math.max(secousse, 15);
        }); break;
      // Niveau 5. Les pouvoirs copiés frappent comme ceux des joueurs, en violet
      case 'incante': ring(e.x, e.y, 46, VIOLET); burst('magic', e.x, e.y, 2.6, 14, 0.5, 2, 0.5, 3, 0.3, 0.7, 0.5, 1, 0); break;
      case 'copie': if (e.p === 'cri_de_guerre' || e.p === 'bouclier_sacre') { ring(e.x, e.y, 150, VIOLET); ring(e.x, e.y, 70, VIOLET); burst('magic', e.x, e.y, 2, 40, 2, 7, 0, 4, 0.4, 0.8, 0.7, 1.3, -2); secousse = Math.max(secousse, 6); }
        else burst('magic', e.x + Math.cos(e.ang) * 30, e.y + Math.sin(e.ang) * 30, 2, 14, 1, 4, 0, 3, 0.2, 0.5, 0.5, 1, -4); break;
      case 'page': { const a = archers.get(e.id); if (a) { const p = a.gp.position; for (let i = 0; i < 16; i++) { const k = rnd(0, 0.35); part(i % 3 ? 'magic' : 'page', p.x + (tx(e.x) - p.x) * k, 1.4, p.z + (tz(e.y) - p.z) * k, (tx(e.x) - p.x) * rnd(0.9, 1.5), rnd(0.8, 2.6), (tz(e.y) - p.z) * rnd(0.9, 1.5), rnd(0.4, 0.7), rnd(0.7, 1.3), 0); } ring(p.x * U + W / 2, p.z * U + H / 2, 30, VIOLET); } } break;
      // Vol d'un pouvoir : il file du joueur jusqu'au livre de l'Archiviste ; puis il lui revient
      case 'vole': { const a = archers.get(e.id); if (a) { const p = a.gp.position; for (let i = 0; i < 40; i++) { const k = rnd(0, 0.45); part(['red', 'magic', 'page'][i % 3], p.x + (tx(e.x) - p.x) * k, rnd(1, 2), p.z + (tz(e.y) - p.z) * k, (tx(e.x) - p.x) * rnd(1, 1.7), rnd(0.8, 2.8), (tz(e.y) - p.z) * rnd(1, 1.7), rnd(0.4, 0.8), rnd(0.8, 1.5), 0); } ring(p.x * U + W / 2, p.z * U + H / 2, 46, 0xff3058); } ring(e.x, e.y, 60, 0xff3058); if (e.id === moi) secousse = Math.max(secousse, 9); } break;
      case 'rendu': burst('gold', e.x, e.y, 1.6, 24, 0.5, 2.5, 1, 4, 0.4, 0.9, 0.6, 1.1, -2); ring(e.x, e.y, 40, 0xffe080); break;
      case 'dechire': burst('page', e.x, e.y, 3, 110, 2, 10, 1, 8, 0.8, 1.9, 1.2, 2.4, -4); burst('encre', e.x, e.y, 2.6, 40, 1, 6, 0.5, 6, 0.5, 1.2, 0.8, 1.7, -9); ring(e.x, e.y, 420, 0xff3058); ring(e.x, e.y, 160, VIOLET); secousse = Math.max(secousse, 14); break;
      case 'epuise': burst('page', e.x, e.y, 2.4, 60, 0.5, 4, 0.5, 4, 1, 2.2, 1.1, 2.2, -4); burst('gold', e.x, e.y, 2, 26, 1, 5, 0.5, 4, 0.4, 0.9, 0.6, 1.1, -5); ring(e.x, e.y, 90, 0xffe080); secousse = Math.max(secousse, 8); break;
      case 'arrache': if (areneId === 'echafaud') { burst('blood', e.x, e.y, 2.4, 60, 1.5, 7, 1, 7, 0.5, 1.2, 0.8, 1.7, -14); burst('feu', e.x, e.y, 2.2, 26, 1, 5, 0.5, 5, 0.3, 0.7, 0.8, 1.5, -5); burst('spark', e.x, e.y, 2, 18, 2, 6, 0, 4, 0.2, 0.5, 0.5, 0.9, -9); ring(e.x, e.y, 80, 0xffa028); secousse = Math.max(secousse, 11); break; }
        burst('page', e.x, e.y, 2.8, 40, 1.5, 6, 1, 6, 0.6, 1.4, 1, 2.2, -5); burst('gold', e.x, e.y, 2.8, 22, 1.5, 5, 0.5, 4, 0.4, 0.8, 0.5, 1, -4); ring(e.x, e.y, 60, 0xffe080); flashes.push({ x: e.x, y: e.y, l: 0.18 }); break;
      case 'coupe': burst('encre', e.x, e.y, 2.8, 24, 1, 4, 0, 4, 0.3, 0.8, 0.6, 1.3, -10); ring(e.x, e.y, 44, 0xffe080); break;
      case 'muet': burst('encre', e.x, e.y, 1.7, 26, 0.6, 2.4, 0.5, 3, 0.4, 0.8, 0.6, 1.2, -7); ring(e.x, e.y, 32, VIOLET); if (e.id === moi) secousse = Math.max(secousse, 5); break;
      case 'mirage': burst('encre', e.x, e.y, 2, 40, 1, 6, 1, 6, 0.5, 1.1, 0.9, 1.9, -8); ring(e.x, e.y, 150, VIOLET); ring(e.x, e.y, 300, 0x6a30c0); secousse = Math.max(secousse, 7); break;
      case 'efface': tombes.add(e.id); burst('page', e.x, e.y, 1.8, 26, 0.5, 3, 0.5, 3, 0.6, 1.3, 1, 1.9, -3); break;
      case 'repli': burst('page', e.x, e.y, 2, 46, 0.6, 4, 1, 6, 0.6, 1.4, 1, 2, -2); break;
      case 'retour': burst('page', e.x, e.y, 1.6, 40, 1, 5, 0.5, 5, 0.5, 1.2, 1, 2, -4); burst('magic', e.x, e.y, 1.5, 24, 0.6, 3, 0.5, 4, 0.4, 0.9, 0.7, 1.2, 0); ring(e.x, e.y, 56, VIOLET); secousse = Math.max(secousse, 5); break;
      case 'gronde': secousse = Math.max(secousse, 5); break;
      case 'range': for (const q of decors.bibliotheque?.rayons() || []) for (let i = 0; i < 18; i++) { const d = rnd(-q.l / 2, q.l / 2); part(i % 3 ? 'sable' : 'page', q.x + Math.cos(q.a) * d, rnd(0.1, i % 3 ? 0.4 : 2), q.z + Math.sin(q.a) * d, rnd(-3, 3), rnd(0.8, 4), rnd(-3, 3), rnd(0.5, 1.1), rnd(0.9, 2), -6); } secousse = Math.max(secousse, 15); break;
      case 'fend': burst('magic', e.x, e.y, 2.4, 60, 2, 9, 0.5, 6, 0.4, 0.9, 0.8, 1.7, -8); burst('lumiere', e.x, e.y, 2.4, 30, 2, 8, 0.5, 6, 0.3, 0.8, 0.7, 1.3, -8); ring(e.x, e.y, 90, 0xffe080); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 12); break;
      case 'eclair': foudre(e.pts, true); secousse = Math.max(secousse, 5); break;
      case 'magie': {
        const x = tx(e.x), z = tz(e.y), R = e.r / U, souffle = () => lueur3d(boulG, encreurs.halo, x, 0.8, z, 0.32, (m, k) => m.scale.setScalar(R * (1 - k * k * 0.75)));
        if (e.q === 'boule_de_feu' || e.q === 'meteore') { souffle(); burst('magic', e.x, e.y, 0.8, Math.round(e.r * 0.55), 2, e.r / 11, 1, 7, 0.4, 1, 0.8, 1.7, -7); burst('encre', e.x, e.y, 0.5, 18, 2, 7, 2, 7, 0.5, 1, 0.8, 1.6, -16); ring(e.x, e.y, e.r, VIOLET); flashes.push({ x: e.x, y: e.y, l: 0.22 }); secousse = Math.max(secousse, e.q === 'meteore' ? 13 : 7); }
        else if (e.q === 'fracas' || e.q === 'defi_eclat' || e.q === 'bouclier_sacre') { burst('stone', e.x, e.y, 0.3, 26, 2, 8, 3, 8, 0.6, 1.2, 1, 2.2, -18); burst('magic', e.x, e.y, 0.4, 26, 3, 8, 1, 5, 0.3, 0.6, 0.6, 1.2, -9); ring(e.x, e.y, e.r, VIOLET); if (e.q !== 'fracas') souffle(); secousse = Math.max(secousse, 10); }
        else if (e.q === 'nova_de_givre') { burst('givre', e.x, e.y, 0.5, 40, 4, 9, 0.2, 3, 0.3, 0.6, 0.7, 1.4, -4); burst('magic', e.x, e.y, 0.5, 34, 3, 9, 0.2, 3, 0.3, 0.6, 0.6, 1.2, -4); ring(e.x, e.y, e.r, VIOLET); ring(e.x, e.y, e.r * 0.6, couleur(0x9ce4ff)); secousse = Math.max(secousse, 5); }
        else if (e.q === 'defi') { for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), d = R * rnd(0.6, 1); part('magic', x + Math.cos(a) * d, rnd(0.3, 1.6), z + Math.sin(a) * d, -Math.cos(a) * d * 2.2, 0.4, -Math.sin(a) * d * 2.2, 0.4, rnd(0.8, 1.5), 0); } ring(e.x, e.y, e.r, VIOLET); secousse = Math.max(secousse, 6); }
        else if (e.q === 'sol_consacre') { ring(e.x, e.y, e.r, VIOLET); burst('magic', e.x, e.y, 0.2, 40, 1, 5, 1, 4, 0.4, 0.9, 0.6, 1.2, -4); }
        else if (e.q === 'illusion') { burst('encre', e.x, e.y, 0.5, 60, 3, e.r / 9, 1, 7, 0.4, 0.9, 1, 2, -14); burst('page', e.x, e.y, 0.8, 14, 2, 6, 1, 5, 0.5, 1, 0.9, 1.6, -5); ring(e.x, e.y, e.r, 0x6a30c0); secousse = Math.max(secousse, 7); }
        else if (e.q === 'silence' || e.q === 'malediction') { burst('encre', e.x, e.y, 0.3, 34, 1, e.r / 14, 0.5, 4, 0.4, 0.8, 0.8, 1.6, -8); burst('magic', e.x, e.y, 0.4, 14, 1, e.r / 16, 0.5, 3, 0.4, 0.8, 0.5, 1, -2); ring(e.x, e.y, e.r, 0x6a30c0); }
        else if (e.q === 'pages') { for (let i = 0; i < 46; i++) { const a = rnd(0, 6.283), v = rnd(3, 9); part('page', x, rnd(0.6, 2), z, Math.cos(a) * v, rnd(-0.2, 1.6), Math.sin(a) * v, rnd(0.3, 0.6), rnd(1, 2), -1); } ring(e.x, e.y, e.r, 0xe8dcc0); }
        else if (e.q === 'rature') { const l = R, c = Math.cos(e.a), s = Math.sin(e.a), n = Math.round(l * 2.4); for (let i = 0; i < n; i++) part(i % 3 ? 'encre' : 'magic', x + c * l * i / n + rnd(-0.6, 0.6), 0.1, z + s * l * i / n + rnd(-0.6, 0.6), rnd(-1, 1), rnd(2, 6), rnd(-1, 1), rnd(0.3, 0.7), rnd(0.8, 1.7), -13); secousse = Math.max(secousse, 5); }
        else if (e.q === 'rate') burst('magic', e.x, e.y, 3, 14, 0.4, 2, 0.5, 2, 0.2, 0.5, 0.5, 0.9, -4);
        break;
      }
      // Niveau 6
      case 'fauche': { const n = 44; for (let i = 0; i < n; i++) { const q = e.a + (i / n - 0.5) * e.o, d = e.r / U * rnd(0.6, 1); part(i % 3 ? 'stone' : 'spark', tx(e.x) + Math.cos(q) * d, rnd(0.15, 1.4), tz(e.y) + Math.sin(q) * d, Math.sin(q) * rnd(2, 7), rnd(0.5, 3), -Math.cos(q) * rnd(2, 7), rnd(0.2, 0.5), rnd(0.6, 1.3), -9); }
        fauche = { x: tx(e.x), z: tz(e.y), a: e.a, r: e.r / U, o: e.o, t: 0 }; secousse = Math.max(secousse, 7); break; }
      case 'billot': { const c = Math.cos(e.a), s = Math.sin(e.a), x0 = tx(e.x) - c * e.l / U * 0.55, z0 = tz(e.y) - s * e.l / U * 0.55, l = e.l / U, w = e.w / U / 2;
        for (let i = 0; i < 60; i++) { const d = rnd(0.5, l), q = rnd(-w, w), k = i % 4; part(k ? 'stone' : 'spark', x0 + c * d - s * q, 0.15, z0 + s * d + c * q, -s * q * rnd(1, 5), rnd(2, k ? 8 : 5), c * q * rnd(1, 5), rnd(0.4, 1), k ? rnd(0.8, 2.2) : rnd(0.5, 0.9), k ? -18 : -9); }
        fissure(x0 * U + W / 2, z0 * U + H / 2, e.a, e.l); flashes.push({ x: e.x, y: e.y, l: 0.18 }); secousse = Math.max(secousse, 14); break; }
      case 'plante': for (let i = 0; i < 22; i++) { const q = e.ang + Math.PI + rnd(-1.1, 1.1), v = rnd(1, 6); part(i % 2 ? 'stone' : 'spark', tx(e.x), 1.4, tz(e.y), Math.cos(q) * v, rnd(0, 4), Math.sin(q) * v, rnd(0.3, 0.7), rnd(0.6, 1.4), -13); } ring(e.x, e.y, 40, 0xffe080); secousse = Math.max(secousse, 6); break;
      case 'croche': burst('blood', e.x, e.y, 1.2, 26, 1, 6, 1, 5, 0.4, 0.9, 0.6, 1.3, -13); flashes.push({ x: e.x, y: e.y, l: 0.12 }); secousse = Math.max(secousse, e.id === moi ? 13 : 5); break;
      case 'couvre': burst('spark', e.x, e.y, 2, 26, 1, 6, 0.5, 4, 0.2, 0.5, 0.5, 1, -9); ring(e.x, e.y, 60, 0xb8c4d8); for (const f of dernierB?.fr || []) if (f.hp > 0 && f !== dernierB.fr[e.n]) ring(f.x, f.y, 95, 0xffa028); secousse = Math.max(secousse, 4); break;      // cercle orange : c'est l'autre qu'il faut frapper
      case 'sert': ring(e.x, e.y, 80, 0xff5030); { const a = archers.get(e.id); if (a) ring((a.gp?.position.x ?? 0) * U + W / 2, (a.gp?.position.z ?? 0) * U + H / 2, 60, 0xff5030); } break;
      case 'echappe': burst('spark', e.x, e.y, 1.2, 26, 2, 7, 0.5, 5, 0.2, 0.6, 0.5, 1, -9); burst('lumiere', e.x, e.y, 1, 16, 1, 5, 0.5, 4, 0.3, 0.7, 0.6, 1.1, -5); ring(e.x, e.y, 60, 0xffe080); if (e.id === moi) secousse = Math.max(secousse, 5); break;
      case 'duo': for (const f of dernierB?.fr || []) if (f.hp > 0) ring(f.x, f.y, 70, 0xffa028); break;
      case 'fronde': burst('stone', e.x, e.y, 0.6, 18, 1, 6, 0, 3, 0.3, 0.6, 0.6, 1.2, -10); burst('spark', e.x, e.y, 1.6, 14, 2, 7, 0, 3, 0.2, 0.4, 0.5, 0.9, -7); secousse = Math.max(secousse, 7); break;
      case 'recolle': burst('blood', e.x, e.y, 1.8, 26, 1, 5, 1, 5, 0.4, 0.9, 0.6, 1.3, -12); ring(e.x, e.y, 80, 0xff5030); secousse = Math.max(secousse, 6); break;
      case 'separe': burst('feu', e.x, e.y, 1.9, 40, 2, 9, 1, 7, 0.4, 0.9, 0.9, 1.8, -7); burst('blood', e.x, e.y, 1.9, 34, 2, 8, 1, 7, 0.4, 0.9, 0.7, 1.4, -13); ring(e.x, e.y, 110, 0xffe080); flashes.push({ x: e.x, y: e.y, l: 0.25 }); secousse = Math.max(secousse, 13); break;
      case 'cogne': burst('stone', e.x, e.y, 1.4, 30, 2, 8, 1, 7, 0.5, 1, 0.8, 1.8, -16); burst('spark', e.x, e.y, 2, 30, 2, 9, 0.5, 6, 0.2, 0.6, 0.5, 1.1, -9); burst('gold', e.x, e.y, 3, 14, 1, 4, 0.5, 3, 0.4, 0.8, 0.6, 1.1, -4); ring(e.x, e.y, 90, 0xffe080); flashes.push({ x: e.x, y: e.y, l: 0.2 }); secousse = Math.max(secousse, 14); break;
      case 'coud': ring(e.x, e.y, 60, 0xffa028); burst('feu', e.x, e.y, 2, 14, 0.5, 3, 0.5, 3, 0.3, 0.6, 0.6, 1.1, -3); break;
      case 'coupefil': burst('feu', e.x, e.y, 2, 34, 2, 8, 0.5, 5, 0.3, 0.7, 0.7, 1.4, -7); burst('lumiere', e.x, e.y, 2, 18, 2, 7, 0.5, 5, 0.3, 0.6, 0.6, 1.2, -7); ring(e.x, e.y, 80, 0xffe080); flashes.push({ x: e.x, y: e.y, l: 0.16 }); secousse = Math.max(secousse, 7); break;
      case 'genoux': burst('blood', e.x, e.y, 1.6, 44, 1, 6, 1, 6, 0.5, 1.1, 0.7, 1.5, -13); burst('stone', e.x, e.y, 0.2, 20, 1, 5, 1, 4, 0.4, 0.8, 0.7, 1.4, -14); ring(e.x, e.y, 200, 0xffe080); ring(e.x, e.y, 90, 0xffa028); secousse = Math.max(secousse, 10); break;
      case 'survivant': burst('blood', e.x, e.y, 1.8, 30, 1, 5, 1, 5, 0.4, 0.9, 0.7, 1.4, -12); ring(e.x, e.y, 130, 0xff3020); secousse = Math.max(secousse, 6); break;
      case 'grandit': burst('feu', e.x, e.y, 2, 70, 2, 11, 1, 9, 0.5, 1.2, 1.1, 2.3, -7); burst('blood', e.x, e.y, 2, 60, 2, 9, 2, 9, 0.6, 1.3, 0.9, 1.9, -13); burst('stone', e.x, e.y, 0.3, 40, 3, 10, 2, 8, 0.6, 1.2, 1, 2.2, -17); ring(e.x, e.y, 420, 0xff3020); ring(e.x, e.y, 200, 0xffa028); flashes.push({ x: e.x, y: e.y, l: 0.4 }); secousse = Math.max(secousse, 22); break;
      case 'raccroche': burst('spark', e.x, e.y, 2.2, 24, 1, 5, 0, 4, 0.2, 0.5, 0.5, 1, -9); burst('blood', e.x, e.y, 2, 16, 1, 4, 0.5, 4, 0.3, 0.7, 0.6, 1.1, -12); ring(e.x, e.y, 60, 0xff5030); secousse = Math.max(secousse, 5); break;
      case 'designe': ring(e.x, e.y, 110, 0xff5030); ring(e.x, e.y, 60, 0xff5030); break;
      case 'grince': burst('stone', e.x, e.y, 0.1, 10, 1, 3, 0.3, 1.6, 0.3, 0.6, 0.4, 0.8, -7); break;
      case 'trappe': burst('stone', e.x, e.y, 0.2, 26, 1, 4, 0.5, 3, 0.4, 0.9, 0.6, 1.3, -9); secousse = Math.max(secousse, 4); break;
      case 'fosse': burst('stone', e.x, e.y, 0.3, 24, 1, 4, 1, 5, 0.4, 0.9, 0.6, 1.2, -13); if (e.id === moi) secousse = Math.max(secousse, 11); break;
      case 'couve': for (const z of ARENES.echafaud.rigoles) burst('stone', z.x + Math.cos(z.a) * 20, z.y + Math.sin(z.a) * 20, 0.3, 5, 0.3, 1.2, 0.5, 2, 0.5, 1, 0.5, 1, -1); break;
      case 'flambe': for (const i of e.l || []) { const z = ARENES.echafaud.rigoles[i]; for (let u = 10; u < z.l; u += 26) burst('feu', z.x + Math.cos(z.a) * u, z.y + Math.sin(z.a) * u, 0.4, 6, 0.5, 2, 2, 6, 0.3, 0.8, 0.8, 1.6, -4); } secousse = Math.max(secousse, 6); break;
      case 'enchaine': burst('spark', e.x, e.y, 0.9, 22, 1, 5, 0.5, 5, 0.2, 0.6, 0.5, 1, -10); ring(e.x, e.y, 36, 0xff5030); { const a = archers.get(e.id); if (a) a.choc = 1; } if (e.id === moi) secousse = Math.max(secousse, 9); break;
      case 'brisee': burst('spark', e.x, e.y, 0.9, 34, 2, 8, 1, 6, 0.3, 0.7, 0.6, 1.2, -10); burst('lumiere', e.x, e.y, 0.9, 14, 1, 5, 1, 4, 0.3, 0.7, 0.6, 1.1, -5); ring(e.x, e.y, 60, 0xffe080); if (e.id === moi) secousse = Math.max(secousse, 6); break;
      case 'lame': decors.echafaud?.tomber(); lueur3d(aDisqueG, chocM, tx(e.x), 0.07, tz(e.y), 0.7, m => m.scale.setScalar(e.r / U));      // tout le billot s'embrase : c'est la zone qui blesse
        burst('stone', e.x, e.y, 0.3, 70, 3, 13, 3, 11, 0.7, 1.4, 1.2, 2.8, -18); burst('spark', e.x, e.y, 0.4, 50, 3, 12, 1, 8, 0.3, 0.8, 0.6, 1.2, -10); ring(e.x, e.y, e.r, 0xffe8d0); flashes.push({ x: e.x, y: e.y, l: 0.45 }); secousse = Math.max(secousse, 26); break;
      // Niveau 7
      case 'torche': if (e.q === 'posee' || e.q === 'tombe') { burst('ember', e.x, e.y, 0.5, e.q === 'tombe' ? 26 : 9, 0.6, e.q === 'tombe' ? 4 : 2, 0.5, 3, 0.3, 0.7, 0.4, 0.8, -6); burst('stone', e.x, e.y, 0.1, 6, 0.5, 2, 0.3, 1.5, 0.3, 0.5, 0.4, 0.8, -10); } break;
      case 'eteint': burst('fumee', e.x, e.y, 1.6, 22, 0.2, 1.4, 0.8, 2.6, 0.7, 1.5, 0.9, 2, 0.4); burst('ember', e.x, e.y, 1.6, 14, 0.8, 4, 0.2, 2, 0.4, 0.9, 0.35, 0.7, -5); break;
      case 'allume': burst('feu', e.x, e.y, 1.6, e.q === 'torche' ? 24 : 40, 0.5, 3, 1.5, 6, 0.4, 0.9, 0.7, 1.5, -4); burst('ember', e.x, e.y, 1.6, 20, 0.6, 3, 2, 6, 0.6, 1.3, 0.4, 0.8, -4); flashes.push({ x: e.x, y: e.y, l: 0.22 }); break;
      case 'chute': burst('stone', e.x, e.y, 0.1, 16, 0.5, 2.5, 0.5, 3, 0.4, 0.8, 0.5, 1.1, -14); if (e.q !== 'pieux') { const a = archers.get(e.id); if (a) a.vide = { t: 0, x: tx(e.x), z: tz(e.y) }; } if (e.id === moi) secousse = Math.max(secousse, 10); break;
      case 'empale': burst('blood', e.x, e.y, -0.8, 34, 1, 5, 2, 8, 0.5, 1, 0.6, 1.3, -15); if (e.id === moi) secousse = Math.max(secousse, 14); break;
      case 'tremble': burst('stone', e.x, e.y, 0.1, 12, 0.3, 1.6, 0.4, 2, 0.3, 0.7, 0.5, 1, -8); break;
      case 'effondre': burst('stone', e.x, e.y, 0, 34, 0.5, 3.5, 0.5, 4, 0.5, 1.1, 0.8, 1.8, -15); secousse = Math.max(secousse, 5); break;
      case 'decroche': burst('spark', e.x, e.y, 1.1, 30, 2, 8, 1, 7, 0.2, 0.6, 0.6, 1.2, -10); secousse = Math.max(secousse, 4); break;
      case 'cage': burst('feu', e.x, e.y, 0.8, 110, 3, 14, 2, 12, 0.5, 1.4, 1.1, 2.5, -8); burst('ember', e.x, e.y, 0.8, 80, 2, 12, 3, 13, 0.8, 1.9, 0.5, 1.1, -7); burst('stone', e.x, e.y, 0.2, 60, 3, 12, 1, 8, 0.5, 1.1, 1, 2.2, -17); ring(e.x, e.y, e.r, 0xffa028); ring(e.x, e.y, e.r * 1.8, 0xff5a20); flashes.push({ x: e.x, y: e.y, l: 0.45 }); secousse = Math.max(secousse, 26); break;
      case 'ecrase': burst('blood', e.x, e.y, 1.6, 50, 2, 9, 1, 8, 0.5, 1.2, 0.8, 1.7, -13); break;
      case 'glisse': burst('stone', e.x, e.y, 0.1, 44, 1, 6, 0.5, 4, 0.5, 1.1, 0.9, 1.9, -14); secousse = Math.max(secousse, 12); break;
      case 'hisse': burst('stone', e.x, e.y, 0.2, 26, 1, 5, 1, 5, 0.4, 0.9, 0.7, 1.5, -13); secousse = Math.max(secousse, 7); break;
      case 'precipite': burst('blood', e.x, e.y, 0.2, 40, 1, 6, 1, 6, 0.5, 1, 0.7, 1.5, -13); burst('stone', e.x, e.y, 0.1, 36, 1, 6, 1, 5, 0.5, 1.1, 0.8, 1.8, -15); ring(e.x, e.y, 70, 0xffe080); secousse = Math.max(secousse, 14); break;
      case 'abime': for (let i = 0; i < 40; i++) { const a = rnd(0, 6.283), d = rnd(4, 8.5); part('fumee', tx(AR7.x) + Math.cos(a) * d, rnd(-3, -1), tz(AR7.y) + Math.sin(a) * d, 0, rnd(1.5, 4), 0, rnd(0.8, 1.6), rnd(1.4, 2.8), 0); } secousse = Math.max(secousse, 22); break;
      case 'remonte': burst('stone', e.x, e.y, 0, 26, 1, 4, 1, 5, 0.5, 1.1, 0.7, 1.6, -13); secousse = Math.max(secousse, 5); break;
      case 'mains': saisir(e.x, e.y); if (e.id === moi) secousse = Math.max(secousse, 7); break;
      case 'rampe': case 'inspire': case 'guette': secousse = Math.max(secousse, 2); break;
      case 'grille': case 'porte': secousse = Math.max(secousse, 5); break;
      case 'scelle': secousse = Math.max(secousse, 14); for (let i = 0; i < 40; i++) part('stone', rnd(-2.6, 2.6), rnd(0, 0.6), tz(e.y) + rnd(-0.4, 0.4), rnd(-3, 3), rnd(0.5, 4), rnd(-3, 3), rnd(0.4, 0.9), rnd(0.7, 1.6), -12); break;
      case 'revers': for (let i = 0; i < 46; i++) { const q = e.a + (i / 46 - 0.5) * e.o, d = e.r / U * rnd(0.55, 1); part('stone', tx(e.x) + Math.cos(q) * d, rnd(0.1, 1.2), tz(e.y) + Math.sin(q) * d, Math.sin(q) * e.s * rnd(2, 7), rnd(0.5, 4), -Math.cos(q) * e.s * rnd(2, 7), rnd(0.3, 0.7), rnd(0.7, 1.6), -12); }
        fauche = { x: tx(e.x), z: tz(e.y), a: e.a, r: e.r / U, o: e.o, s: e.s, t: 0 }; secousse = Math.max(secousse, 8); break;
      case 'projete': burst('blood', e.x, e.y, 1, 16, 2, 6, 1, 5, 0.4, 0.8, 0.6, 1.1, -13); if (e.id === moi) secousse = Math.max(secousse, 14); break;
      case 'souffle': secousse = Math.max(secousse, 7); break;
      case 'avale': burst('feu', e.x, e.y, 2.2, 60, 1, 7, 1, 8, 0.5, 1.2, 0.9, 1.9, -6); burst('ember', e.x, e.y, 2.2, 40, 1, 6, 2, 9, 0.8, 1.6, 0.5, 1, -6); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 15); break;
      case 'recrache': for (let i = 0; i < 70; i++) { const k = rnd(0, 1); part(i % 3 ? 'feu' : 'encre', tx(e.x + (e.x2 - e.x) * k), rnd(0.6, 2) + Math.sin(k * Math.PI) * 1.4, tz(e.y + (e.y2 - e.y) * k), rnd(-1.5, 1.5), rnd(0.5, 4), rnd(-1.5, 1.5), rnd(0.4, 1), rnd(0.8, 1.7), -9); }
        ring(e.x2, e.y2, 60, 0xffa028); flashes.push({ x: e.x2, y: e.y2, l: 0.3 }); secousse = Math.max(secousse, 12); break;
      case 'etouffe': burst('stone', e.x, e.y, 0.2, 30, 2, 8, 0.5, 4, 0.3, 0.8, 0.8, 1.7, -14); burst('ember', e.x, e.y, 0.4, 22, 2, 7, 0.3, 2.5, 0.3, 0.7, 0.4, 0.8, -7); secousse = Math.max(secousse, 12); break;
      case 'decouvre': burst('feu', e.x, e.y, 0.6, 34, 1, 6, 2, 8, 0.4, 0.9, 0.9, 1.8, -5); burst('encre', e.x, e.y, 1, 20, 2, 6, 1, 6, 0.4, 0.8, 0.6, 1.2, -12); ring(e.x, e.y, 90, 0xffa028); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 9); break;
      case 'griffe': for (let i = 0; i < 22; i++) { const d = e.l / U * rnd(0.3, 1); part('stone', tx(e.x) + Math.cos(e.a) * d + rnd(-0.6, 0.6), 0.15, tz(e.y) + Math.sin(e.a) * d + rnd(-0.6, 0.6), Math.cos(e.a) * rnd(1, 5), rnd(0.5, 3), Math.sin(e.a) * rnd(1, 5), rnd(0.3, 0.6), rnd(0.6, 1.3), -11); } secousse = Math.max(secousse, 5); break;
      case 'happe': burst('blood', e.x, e.y, 0.6, 16, 1, 4, 1, 4, 0.4, 0.8, 0.5, 1, -12); { const a = archers.get(e.id); if (a) a.choc = 1; } if (e.id === moi) secousse = Math.max(secousse, 13); break;
      case 'delivre': burst('encre', e.x, e.y, 1.6, 30, 2, 7, 1, 6, 0.4, 0.9, 0.7, 1.4, -11); ring(e.x, e.y, 80, 0xffe080); secousse = Math.max(secousse, 7); break;
      case 'grimpe': burst('stone', e.x, e.y, 0.6, 26, 1, 5, 1, 6, 0.5, 1, 0.7, 1.5, -13); secousse = Math.max(secousse, 5); break;
      case 'retombe': burst('stone', e.x, e.y, 0.3, 70, 3, 12, 2, 10, 0.6, 1.3, 1.1, 2.5, -17); burst('ember', e.x, e.y, 0.4, 24, 2, 9, 1, 6, 0.4, 0.9, 0.4, 0.9, -8); ring(e.x, e.y, e.r, 0xffc890); flashes.push({ x: e.x, y: e.y, l: 0.25 }); secousse = Math.max(secousse, 20); break;
      case 'paumes': burst('stone', e.x, e.y, 0.3, 60, 3, 13, 2, 9, 0.5, 1.2, 1.1, 2.4, -17); flashes.push({ x: e.x, y: e.y, l: 0.18 }); secousse = Math.max(secousse, 18); break;
      case 'renverse': burst('stone', e.x, e.y, 0.2, 14, 1, 4, 1, 4, 0.3, 0.7, 0.6, 1.2, -12); if (e.id === moi) secousse = Math.max(secousse, 12); break;
      case 'crachebraise': for (let i = 0; i < 46; i++) { const q = e.a + rnd(-0.5, 0.5), v = rnd(3, 13); part(i % 3 ? 'feu' : 'ember', tx(e.x), rnd(1.4, 2.2), tz(e.y), Math.cos(q) * v, rnd(1, 6), Math.sin(q) * v, rnd(0.3, 0.7), rnd(0.8, 1.7), -8); } flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 8); break;
      case 'fonce': burst('stone', e.x, e.y, 0.2, 26, 1, 7, 0.5, 4, 0.3, 0.8, 0.7, 1.5, -12); secousse = Math.max(secousse, 7); break;
      case 'percute': burst('stone', e.x, e.y, 1.8, 60, 2, 10, 1, 9, 0.7, 1.5, 1.2, 2.8, -17); burst('ember', e.x, e.y, 2, 30, 1, 6, 1, 7, 0.6, 1.2, 0.4, 0.9, -8); ring(e.x, e.y, 70, 0xffc080); flashes.push({ x: e.x, y: e.y, l: 0.3 }); secousse = Math.max(secousse, 20); break;
      case 'manque': burst('stone', e.x, e.y, 0.3, 40, 2, 8, 1, 7, 0.5, 1, 0.9, 1.9, -15); ring(e.x, e.y, 60, 0xffe080); secousse = Math.max(secousse, 11); break;
      case 'hache': ring(e.x, e.y, e.r, 0xffb060); sable(tx(e.x), tz(e.y), 16, 1.4); secousse = Math.max(secousse, 7); break;
      case 'elance': if (areneId === 'echafaud') { burst('stone', e.x, e.y, 0.2, 24, 1, 6, 0.5, 3, 0.3, 0.7, 0.6, 1.4, -12); secousse = Math.max(secousse, 7); break; }
        sable(tx(e.x), tz(e.y), 26, 1.9); ring(e.x, e.y, 44, 0xffd090); secousse = Math.max(secousse, 8); break;
      case 'derape': for (let i = 0; i < 28; i++) { const q = e.ang + rnd(-0.7, 0.7), v = rnd(2, 8); part('sable', tx(e.x) + rnd(-0.8, 0.8), 0.15, tz(e.y) + rnd(-0.8, 0.8), Math.cos(q) * v, rnd(1, 4), Math.sin(q) * v, rnd(0.4, 0.8), rnd(0.8, 1.8), -9); } secousse = Math.max(secousse, 6); break;
      case 'furie': if (areneId === 'amphitheatre') { decors.amphitheatre.acclamer(2.5); sable(tx(e.x), tz(e.y), 50, 2.4);      // une explosion de feu, et une onde qui traverse toute la piste
          burst('feu', e.x, e.y, 1.5, 45, 3, 12, 2, 11, 0.6, 1.4, 1.3, 2.6, -8); lueur3d(boulG, souffleM, tx(e.x), 1.2, tz(e.y), 0.45, (m, k) => m.scale.setScalar(6 * (1 - k * k * 0.75))); flashes.push({ x: e.x, y: e.y, l: 0.35 }); ring(e.x, e.y, 420, 0xff5a20); }
        if (areneId === 'bibliotheque') { burst('page', e.x, e.y, 2, 90, 2, 10, 2, 9, 0.8, 1.8, 1.2, 2.4, -4); ring(e.x, e.y, 420, VIOLET); }
        if (areneId === 'observatoire') { burst('magic', e.x, e.y, 3, 80, 3, 12, 1, 9, 0.6, 1.4, 1.2, 2.6, -4); burst('gold', e.x, e.y, 3, 40, 3, 10, 1, 8, 0.5, 1.2, 0.9, 1.8, -5); onde(e.x, e.y, 420, VIOLET); onde(e.x, e.y, 250, 0xffc050); }
        if (areneId === 'crypte') burst('eau', e.x, e.y, 0.4, 70, 2, 9, 3, 11, 0.6, 1.3, 0.8, 1.8, -15);
        if (areneId === 'echafaud') { burst('blood', e.x, e.y, 2, 60, 2, 9, 2, 9, 0.6, 1.4, 0.9, 2, -12); burst('feu', e.x, e.y, 1.5, 30, 2, 9, 1, 8, 0.5, 1.1, 1, 2, -7); ring(e.x, e.y, 420, 0xffa028); }
        burst('red', e.x, e.y, 2, 40, 2, 8, 1, 6, 0.4, 0.9, 0.6, 1.2, -6); burst('stone', e.x, e.y, 0.3, 30, 3, 9, 1, 5, 0.5, 1, 0.8, 1.6, -16); ring(e.x, e.y, 130, 0xff3020); ring(e.x, e.y, 220, 0xa01810); secousse = Math.max(secousse, 22); break;
      case 'bond': burst('stone', e.x, e.y, 0.2, 30, 2, 7, 1, 6, 0.5, 1, 0.8, 1.6, -16); ring(e.x, e.y, 60, 0xc0b8d0); secousse = Math.max(secousse, 8); break;
      case 'crache': burst(e.q === 'poison' ? 'poison' : 'soie', e.x + Math.cos(e.ang) * 40, e.y + Math.sin(e.ang) * 40, 2.2, 16, 1, 4, 1, 4, 0.3, 0.6, 0.6, 1.1, -8); break;
      case 'etale': if (e.q === 'braise') { burst('feu', e.x, e.y, 0.4, 26, 1.5, 6, 1, 5, 0.3, 0.7, 0.8, 1.6, -6); burst('ember', e.x, e.y, 0.4, 14, 1, 5, 2, 6, 0.5, 1, 0.4, 0.8, -8); flashes.push({ x: e.x, y: e.y, l: 0.14 }); break; }
        burst(e.q === 'poison' ? 'poison' : 'soie', e.x, e.y, 0.4, 46, 3, 11, 1, 4, 0.4, 0.8, 0.7, 1.4, -8); ring(e.x, e.y, e.r * 0.62, e.q === 'poison' ? VERT_POISON : 0xb8b6cc); break;
      case 'bossdie': if (areneId === 'crypte') { burst('sang', e.x, e.y, 1.8, 90, 1, 9, 1, 9, 0.8, 1.8, 0.8, 1.7, -10); burst('encre', e.x, e.y, 1.2, 60, 1, 8, 1, 6, 0.8, 1.6, 0.8, 1.8, -8); }
        if (areneId === 'amphitheatre') { burst('blood', e.x, e.y, 1.8, 70, 1, 7, 1, 8, 0.8, 1.6, 0.7, 1.5, -10); sable(tx(e.x), tz(e.y), 50, 2.2); decors.amphitheatre.acclamer(2.2); }
        if (areneId === 'bibliotheque') { burst('page', e.x, e.y, 2, 150, 1, 9, 1, 10, 1, 2.4, 1.2, 2.6, -3); burst('encre', e.x, e.y, 1.4, 60, 1, 7, 1, 7, 0.8, 1.6, 0.8, 1.7, -9); }
        if (areneId === 'observatoire') { burst('gold', e.x, e.y, 3, 120, 2, 12, 1, 11, 0.9, 2, 1, 2.4, -4); burst('magic', e.x, e.y, 3, 90, 2, 10, 1, 10, 0.9, 2, 1.2, 2.6, -4); for (const q of [420, 260]) onde(e.x, e.y, q, 0xffd080); flashes.push({ x: e.x, y: e.y, l: 0.5 }); secousse = Math.max(secousse, 20); }
        if (areneId === 'echafaud') { burst('blood', e.x, e.y, 1.8, 110, 1, 8, 1, 9, 0.8, 1.7, 0.8, 1.8, -11); burst('spark', e.x, e.y, 1.8, 50, 2, 9, 1, 8, 0.3, 0.8, 0.5, 1, -9); ring(e.x, e.y, 300, 0xffa028); secousse = Math.max(secousse, 18); }
        if (areneId === 'puits') { burst('encre', e.x, e.y, 1.8, 90, 1, 8, 1, 8, 0.8, 1.7, 0.8, 1.8, -11); burst('feu', e.x, e.y, 1.8, 80, 1, 9, 2, 10, 0.7, 1.6, 0.9, 2, -6); }
        if (areneId === 'nid') burst('ichor', e.x, e.y, 1.8, 120, 1, 9, 1, 9, 0.8, 1.8, 0.7, 1.5, -10);   // puis comme les autres morts

      case 'pdie': if (e.v) break;      // tombé dans le vide : voir « chute »
        burst('ember', e.x, e.y, 1.5, 140, 1, 8, 1, 8, 0.8, 1.8, 0.5, 1.1, -3); flashes.push({ x: e.x, y: e.y, l: 0.6 }); break;
    }
  }

  function vider() {
    astres?.vider(); rampant?.oublier(); for (const m of saisies) sc.remove(m.gp); saisies.length = 0;
    for (const m of live) { sc.remove(m); pool.push(m); } live.length = 0;
    for (const o of squelettes.values()) sc.remove(o); squelettes.clear();
    for (const c of cadavres) sc.remove(c.o); cadavres.length = 0; tombes.clear();
    for (const o of bombes.values()) sc.remove(o); bombes.clear();
    for (const o of fleches.values()) sc.remove(o); fleches.clear();
    for (const o of zones.values()) sc.remove(o); zones.clear();
    for (const [id, o] of meteores) oterMeteore(id, o);
    for (const [id, o] of sols) oterSol(id, o);
    for (const [id, o] of bannieres) oterBanniere(id, o);
    for (const [id, o] of diablotins) oterDiablotin(id, o);
    for (const c of cordes) sc.remove(c.m); cordes.length = 0;
    for (const c of eclairs) sc.remove(c.gp); eclairs.length = 0;
    for (const o of petites.values()) { sc.remove(o.gp); o.liberer(); } petites.clear();
    for (const c of mortes) { sc.remove(c.o.gp); c.o.liberer(); } mortes.length = 0;
    for (const [id, o] of oeufs) oterOeuf(id, o);
    for (const o of jets.values()) sc.remove(o); jets.clear();
    for (const [id, o] of nappes) oterNappe(id, o);
    for (const [id, o] of tentacules) oterTentacule(id, o);
    for (const o of encres.values()) sc.remove(o); encres.clear();
    for (const [id, o] of annonces) oterZone(id, o);
    for (const o of traits.values()) sc.remove(o); traits.clear();
    if (jumeaux) { jumeaux.poser(); jumeaux.gp.visible = false; } if (balai) balai.visible = false; for (const q of jauges) q.visible = false; fauche = dernierB = null; decors.echafaud?.cacher();
  }

  // ---------- image ----------
  let cx = 0, cz = 0, premier = true, swPrev = '', furie = 0, penche = 0, recul = 0;
  const ROUGE = new T3.Color(0xff2010), soirC = new T3.Color();
  const rc = new T3.Raycaster(), v2 = new T3.Vector2(), plan = new T3.Plane(new T3.Vector3(0, 1, 0), -1.1), pt = new T3.Vector3(), proj = new T3.Vector3();

  /**
   * @param E  état interpolé {ar, j:[], m:[], b, f:[], z:[], o:[], p:[], n:[], ea, te:[], en:[], tr:[], an:[], nu:[]} (le joueur local a déjà sa position prédite)
   * @param moi id du joueur local
   */
  function image(t, dt, E, moi, ordre) {
    if (GD === null && pret.gardien) preparerGardien();
    choisirArene(E.ar || 'arene_ep1');
    if (areneId === 'amphitheatre') decors.amphitheatre.colonnesBrisees(E.ca || 0, premier);
    if (areneId === 'bibliotheque') { decors.bibliotheque.ranger(E.ca || 0, premier); decors.bibliotheque.trembler(E.b && (E.b.st === 'range' || E.b.st === 'cri')); }
    if (arcGarde) arcGarde.visible = false;
    const D = DECORS[areneId], eau = E.ea ? E.ea.n : 0, surface = eauY(eau);      // surface de l'eau (niveau 2)
    const me = E.j.find(j => j.id === moi) || E.j[0];
    if (me) {
      const px = tx(me.x), pz = tz(me.y);
      const suivi = D ? 0.8 : 0.5;      // le nid et la crypte sont plus hauts que l'écran : la caméra y suit davantage le joueur
      let visee = Math.min(pz * suivi, 10), large = 0, vers = 0;      // sans trop montrer le vide derrière le mur du bas
      // L'Engloutisseuse ne quitte pas ses fosses : la caméra recule un peu et se décale pour la garder à l'écran
      if (E.b && E.b.k === 'pieuvre' && !(E.b.d > 0)) { const zb = tz(E.b.y); visee = Math.max(pz - 4.5, Math.min(pz + 4, visee + (zb - 1 - visee) * 0.42)); large = 1; }
      // Le centaure court partout : vue plus large, qui penche vers lui sans perdre le joueur
      if (areneId === 'amphitheatre') {
        large = 1;
        if (E.b && !(E.b.d > 0)) { visee = Math.max(pz - 5, Math.min(pz + 3.5, visee + (tz(E.b.y) - visee) * 0.4)); vers = Math.max(-4, Math.min(4, (tx(E.b.x) - px) * 0.22)); large = 1.7; }
      }
      if (areneId === 'bibliotheque') { large = 1; visee = Math.min(visee, 7.5); if (E.b && !(E.b.d > 0) && E.b.st !== 'absent') { visee = Math.max(pz - 7, Math.min(pz + 3.5, visee + (tz(E.b.y) - 0.8 - visee) * 0.55)); vers = Math.max(-3, Math.min(3, (tx(E.b.x) - px) * 0.16)); } }
      // Deux boss à surveiller : vue plus large, centrée entre eux et le joueur ; plus haute encore pendant l'exécution
      if (areneId === 'echafaud') { large = 1.5; visee = Math.min(visee, 8); if (E.b && !(E.b.d > 0)) { visee = Math.max(pz - 6, Math.min(pz + 4, visee + (tz(E.b.y) - 0.5 - visee) * 0.45)); vers = Math.max(-4, Math.min(4, (tx(E.b.x) - px) * 0.2)); if (E.b.st === 'execution') { large = 2; visee += (tz(280) - visee) * 0.5; }
        // Celui des deux qui est le plus au nord ne doit pas passer derrière les barres de vie
        if (E.b.fr && E.b.sv === undefined) { const nord = Math.min(...E.b.fr.map(f => tz(f.y))); if (E.b.st === 'chaine') large = 2.2; visee = Math.min(visee, Math.max(pz - 7.5, nord + 7)); } } }
      if (areneId === 'puits') {
        const sud = pz > tz(600), q = E.pu?.t; large = sud ? 0.2 : 1.2; visee = sud ? pz - 1.5 : pz * 0.94 - 0.7;
        if (q && !sud) { const qx = q[2] === 2 && E.b ? E.b.x : q[0], qy = q[2] === 2 && E.b ? E.b.y : q[1]; vers = Math.max(-4, Math.min(4, (tx(qx) - px) * 0.3)); visee += Math.max(-3.5, Math.min(3, (tz(qy) - pz) * 0.3)); }
      }
      // Pluie de tirs : il faut en voir venir le plus possible. Vue large, entre le joueur et le boss, et encore plus large pendant la supernova
      if (areneId === 'observatoire') {
        large = E.b && E.b.nv !== undefined ? 3.6 : 2.9; visee = Math.min(pz * 0.75, 8);
        if (E.b && !(E.b.d > 0)) { const zb = tz(E.b.y); visee = Math.max(pz - 9, Math.min(pz + 5, pz * 0.5 + (zb - 4.6) * 0.5)); vers = Math.max(-3, Math.min(3, (tx(E.b.x) - px) * 0.2)); }
      }
      recul += (large - recul) * Math.min(1, dt * 1.5);
      const suitX = areneId === 'puits' ? 0.95 : 0.55;      // la grande salle du puits est bien plus large que l'écran
      if (premier) { cx = px * suitX; cz = visee; premier = false; }
      cx += (px * suitX + vers - cx) * Math.min(1, dt * 4); cz += (visee - cz) * Math.min(1, dt * 4);
    }
    secousse = Math.max(0, secousse - dt * 40);
    const shk = RM ? 0 : secousse * 0.03;
    cam.position.set(cx + rnd(-shk, shk), 24 + recul * 2.6, cz + 15 + recul * 1.6 + rnd(-shk, shk)); cam.lookAt(cx, 0, cz + 1);
    // Seconde phase du boss : le nid ou la crypte s'assombrit et rougeoie. Les lanternes des joueurs, elles, ne faiblissent pas
    furie += ((D && E.b && E.b.fu && !(E.b.d > 0) ? 1 : 0) - furie) * Math.min(1, dt * 1.8);
    if (furie < 0.001) furie = 0;
    lune.intensity = jour.force * (1 - (jour.soir ? 0.5 : 0.6) * furie); ambiante.intensity = jour.douce * (1 - 0.35 * furie);
    if (jour.soir) { lune.color.setHex(jour.ciel); if (furie) lune.color.lerp(soirC.setHex(jour.soir), furie); }
    // Dans la crypte, les bougies des îlots restent dorées : elles montrent où se mettre à l'abri de l'eau
    const lueur = (L, i, v) => { const g = D.lueurs[i], f = areneId === 'crypte' && i < 3 ? furie * 0.25 : furie; L.intensity = g[4] * (1 + v * (0.16 + furie * 0.2)) * (1 - 0.5 * f); L.color.setHex(g[3]).lerp(ROUGE, f * 0.85); };
    if (D) { torches.forEach((q, i) => lueur(q.L, i, Math.sin(t * (1.3 + (furie > 0.5 ? 2 : 0)) + i * 2))); decors[areneId].maj(t, furie, eau); }
    noir.debut(areneId === 'puits');
    if (areneId === 'puits') { /* rien ne flotte dans le noir */ }
    else if (areneId === 'crypte') { if (Math.random() < dt * 7) part('eau', cx + rnd(-13, 13), 8, cz + rnd(-8, 8), 0, -4, 0, 1.2, 0.35, -9); }
    else if (areneId === 'amphitheatre') { if (Math.random() < dt * 6) part('sable', cx + rnd(-14, 14), rnd(0.2, 3), cz + rnd(-8, 8), rnd(0.8, 1.8), rnd(-0.1, 0.3), rnd(-0.2, 0.2), rnd(1.2, 2.4), 0.22, 0); }
    else if (areneId === 'bibliotheque') { if (Math.random() < dt * (4 + furie * 7)) part(Math.random() < 0.4 ? 'page' : 'magic', cx + rnd(-14, 14), rnd(0.4, 6), cz + rnd(-9, 9), rnd(-0.5, 0.5), rnd(-0.35, 0.3), rnd(-0.4, 0.4), rnd(1.6, 3.2), rnd(0.25, 0.6), 0); }
    else if (areneId === 'echafaud') { if (Math.random() < dt * (3 + furie * 8)) part('ember', cx + rnd(-14, 14), rnd(0.3, 5), cz + rnd(-9, 9), rnd(-0.3, 0.3), rnd(0.2, 0.7), rnd(-0.3, 0.3), rnd(1.4, 2.8), rnd(0.25, 0.5), 0); }
    else if (areneId === 'observatoire') { if (Math.random() < dt * 5) part(Math.random() < 0.5 ? 'givre' : 'magic', cx + rnd(-16, 16), rnd(-3, 5), cz + rnd(-10, 10), rnd(-0.2, 0.2), rnd(0.1, 0.5), rnd(-0.2, 0.2), rnd(2, 4), 0.3, 0); }
    else if (D) { if (Math.random() < dt * 5) part('soie', cx + rnd(-13, 13), rnd(1, 7), cz + rnd(-8, 8), rnd(-0.2, 0.2), -0.25, rnd(-0.2, 0.2), rnd(2, 4), 0.22, 0); }
    else torches.forEach(q => { q.L.intensity = 2.1 + Math.sin(t * 13 + q.i * 3) * 0.3 + Math.sin(t * 31 + q.i) * 0.15; q.f.scale.set(1, 1 + Math.sin(t * 20 + q.i) * 0.25, 1); if (Math.random() < dt * 4) part('ember', q.x + rnd(-0.1, 0.1), 3.1, q.z + rnd(-0.1, 0.1), rnd(-0.2, 0.2), rnd(0.8, 1.6), rnd(-0.2, 0.2) + 0.3, rnd(0.8, 1.6), 0.35, 0.4); });

    // Personnages des joueurs
    const vus = new Set();
    for (const j of E.j) {
      vus.add(j.id);
      let a = archers.get(j.id);
      const perso = j.p || 'archer';
      if (a && (a.perso !== perso || !a.mixer && pret.archer)) { sc.remove(a.gp); sc.remove(a.L); archers.delete(j.id); a = null; }
      if (!a) a = creerArcher(j.id, ordre.indexOf(j.id), perso);
      const px = tx(j.x), pz = tz(j.y), ys = hautSol(j.x, j.y);
      a.gp.position.set(px, ys, pz);
      a.L.position.set(px, a.braise ? 4.2 : 3, pz);      // plus haut pour le mage : son chapeau ferait de l'ombre tout autour de lui
      a.L.castShadow = j.id === moi; a.L.intensity = j.e === 'mort' || areneId === 'puits' ? 0 : j.id === moi ? 1.4 : 0.9;
      a.gp.visible = j.e !== 'mort';
      if (j.px !== undefined) {      // sur les pieux : il tombe, reste au fond, puis se hisse
        const prof = decors.puits?.fond(px, pz) || 1.5, k = j.px; a.gp.position.y = -(prof - 0.25) * (k < 0.28 ? (k / 0.28) ** 2 : 1 - Math.max(0, (k - 0.72) / 0.28) ** 1.5);
      } else if (a.vide) {      // précipité dans le vide : on le voit disparaître
        const o = a.vide; o.t += dt; if (o.t > (o.trou ? 0.75 : 1.6) || j.e === 'ok' && o.t > 0.3) { a.vide = null; a.gp.rotation.set(0, 0, 0); a.gp.scale.setScalar(1); }
        else if (o.trou) {      // avalé par le trou noir : il y tombe en tournant, de plus en plus petit
          const k = o.t / 0.75, q = (1 - k) * (1 - k), T = astres?.trou || o, dx = o.x - T.x, dz = o.z - T.z, c = k * k * 7, C = Math.cos(c), S = Math.sin(c); a.gp.visible = true;
          a.gp.position.set(T.x + (dx * C - dz * S) * q, 0.5 * k, T.z + (dx * S + dz * C) * q); a.gp.rotation.set(0, -c * 2, 0); a.gp.scale.setScalar(Math.max(0.02, 1 - k * k));
        } else { a.gp.visible = true; a.gp.position.set(o.x, -9 * o.t * o.t, o.z); a.gp.rotation.set(o.t * 1.7, 0, o.t * 1.1); }
      }
      a.corps.visible = !j.co && !(j.iv && j.ro <= 0 && !j.ch && !j.tb && j.e === 'ok' && ((t * 24 | 0) & 1));
      const ang = j.ro > 0 && !a.braise || j.ch > 0 ? Math.atan2(j.ry, j.rx) : j.a;
      if (perso === 'barbare' || perso === 'paladin') majMelee(a, j, dt);
      if (perso === 'paladin') majPaladin(a, j, t, dt);
      majBulle(a, j, t, dt);
      if (a.braise) majMage(a, j, t, dt);
      a.corps.rotation.y = -ang + a.toupie;
      if (j.ch > 0) part('stone', px, 0.15, pz, rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.4, rnd(0.6, 1.2), -8);
      if (j.cg && Math.random() < dt * 12) part('gold', px + rnd(-0.5, 0.5), 0.3, pz + rnd(-0.5, 0.5), 0, rnd(1.2, 2.2), 0, 0.7, 0.45, 0);
      if (j.au && !j.ra && j.e === 'ok' && Math.random() < dt * 5) part('lumiere', px + rnd(-0.5, 0.5), 0.2, pz + rnd(-0.5, 0.5), 0, rnd(0.8, 1.4), 0, 0.7, 0.35, 0);      // protégé par l'aura d'un paladin
      a.anneau.material.opacity = j.e === 'ok' ? 0.75 : 0.25;
      // Anneau autour de lui : relèvement en cours, ou solidité restante du cocon ou de la prise qui le tient
      const tenu = j.e === 'ok' ? j.co || (j.tr && E.b?.lx ? Math.min(j.pr, E.b.lx.p) : j.pr) || 0 : 0;
      a.relev.visible = j.e === 'aterre' || tenu > 0; a.relev.material.color.setHex(j.co > 0 ? 0xf4f0ff : tenu ? 0xff7a50 : 0xffe080);
      if (a.relev.visible) { a.relev.geometry.dispose(); a.relev.geometry = new T3.RingGeometry(tenu ? 1.05 : 0.8, tenu ? 1.22 : 0.95, 48, 1, Math.PI / 2, Math.max(0.001, (tenu || (j.rv || 0) / 2.5) * Math.PI * 2)); }
      const crocheteur = j.pr && E.b?.fr?.find(f => f.hi === j.id);
      const remorque = j.pr && E.b?.ti?.[0] === j.id;      // le Rampant le tient par la jambe
      if (j.tr && E.b?.lx || crocheteur || remorque) trainer(a, j, crocheteur || E.b, ang, px, pz, t, dt);
      else if (a.traine) { a.traine = false; a.corps.rotation.set(0, -ang + a.toupie, 0); a.corps.position.set(0, 0, 0); a.relev.position.y = 0.06; }
      else if (j.pr) { a.choc = Math.max(0, a.choc - dt * 4); a.corps.rotation.z = Math.sin(t * 38) * (0.05 + 0.12 * a.choc); a.relev.position.y = 0.06 - ys; } else if (a.corps.rotation.z) { a.corps.rotation.z = 0; a.relev.position.y = 0.06; }
      // Tombé dans une trappe : le sol cache ce qui est dessous
      const pose = j.fo ? -1.25 : 0;
      if (pose || a.pose) { a.pose = Math.abs((a.pose || 0) - pose) < 0.02 ? pose : (a.pose || 0) + (pose - (a.pose || 0)) * Math.min(1, dt * (pose ? 14 : 9)); if (!a.traine) a.corps.position.y = a.pose; }
      // Renversé par l'onde des paumes : à plat dos, puis il se relève
      if (j.rn || a.sol) { a.sol = Math.max(0, Math.min(1, (a.sol || 0) + dt * (j.rn > 0.28 ? 9 : -4))); if (!a.traine) { a.corps.rotation.z = 1.45 * a.sol; a.corps.position.y = 0.28 * a.sol; } }
      // Il se baisse pour prendre ou poser la torche
      if (j.gt || a.baisse) { const k = j.gt ? Math.sin(Math.min(1, j.gt[1]) * Math.PI) : 0; a.baisse = j.gt ? Math.max(k, 0.01) : 0; if (!a.traine) { a.corps.position.y = -0.22 * k; a.corps.rotation.z = -0.75 * k; } }
      if (j.en > 0 && j.e === 'ok' && Math.random() < dt * 16) part('encre', px + rnd(-0.35, 0.35), rnd(1.4, 2), pz + rnd(-0.35, 0.35), 0, -0.5, 0, 0.5, rnd(0.5, 0.9), -6);      // aveuglé par l'encre
      if (j.si > 0 && j.e === 'ok' && Math.random() < dt * 14) part('encre', px + rnd(-0.3, 0.3), rnd(1.9, 2.5), pz + rnd(-0.3, 0.3), 0, rnd(-0.6, 0.6), 0, 0.5, rnd(0.6, 1), 0);      // réduit au silence
      if (areneId === 'crypte' && j.mv && surface - ys > 0.08 && Math.random() < dt * 14) part('eau', px + rnd(-0.4, 0.4), surface + 0.05, pz + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(0.8, 2.2), rnd(-0.8, 0.8), 0.35, rnd(0.4, 0.7), -9);
      if (a.mixer) {
        const base = j.mv ? 'Walk' : 'Idle', ts = j.mv ? 1.3 : 1;
        if (j.e !== 'ok') { for (const L of 'hb') if (a.cur[L] !== 'Death') arJouer(a, L, 'Death', { once: true, fade: 0.1 }); }
        else if (j.ro > 0 && !a.braise) { if (a.roll <= 0) for (const L of 'hb') arJouer(a, L, 'Roll', { once: true, fade: 0.05, ts: 0.5 / 0.32 }); }
        else {
          if (a.cur.b === 'Death' || a.cur.b === 'Roll' && !occupe(a, 'b')) { arJouer(a, 'b', base, { fade: 0.2, ts }); }
          if (!occupe(a, 'b')) arJouer(a, 'b', base, { fade: 0.15, ts });
          // Barbare : tourbillon et charge tiennent leur pose tant que le serveur les annonce
          const pose = j.tb ? 'Spin' : j.ch > 0 ? 'Charge' : '';
          if (pose) arJouer(a, 'h', pose, { fade: 0.06 });
          else if (a.cur.h === 'Death' || (!occupe(a, 'h') && a.cur.h !== base)) { const lb = a.acts[base + '|b']; arJouer(a, 'h', base, { fade: 0.2, ts, t0: a.cur.b === base ? lb.time : 0 }); }
        }
        a.roll = j.ro;
        a.mixer.update(dt);
        if (a.mt) a.mt.emissive.setHex(j.hu ? 0x801010 : j.po ? 0x143004 : j.im && !j.pr && areneId !== 'puits' ? 0x303038 : j.le ? (j.lk < 0.6 ? 0x1c1c24 : 0x103050) : jour.eclat || 0);
      } else if (a.prim) a.prim.emissive.setHex(j.hu ? 0x801010 : 0);
      const pris = !!j.im && !j.pr && !j.co && !j.fo && j.e === 'ok' && areneId !== 'puits', filet = areneId === 'amphitheatre';
      if (pris && !filet || a.soie) { const s = entrave(a); s.visible = pris && !filet; if (s.visible) s.scale.setScalar(1 + Math.sin(t * 30) * 0.03); }
      if (pris && filet || a.filet) { const s = resille(a); s.visible = pris && filet; if (s.visible) { a.choc = Math.max(0, a.choc - dt * 3); s.rotation.y = Math.sin(t * 9) * 0.08; s.scale.set(0.95 + a.choc * 0.5 + Math.sin(t * 17) * 0.03, 1 + a.choc * 0.15, 0.95 + a.choc * 0.5 + Math.cos(t * 15) * 0.03); } }
      if (j.co || a.cocon) {
        const c = cocon(a); c.visible = j.co > 0;
        a.choc = Math.max(0, a.choc - dt * 4);
        if (c.visible) { c.rotation.z = Math.sin(t * 42) * 0.17 * a.choc + Math.sin(t * 5) * 0.02; c.rotation.x = Math.cos(t * 37) * 0.12 * a.choc; c.scale.setScalar(0.92 + 0.08 * j.co + a.choc * 0.06); }
      }
      majEffets(a, j, px, ys, pz, t, dt);
      if (j.po && Math.random() < dt * 14) part('poison', px + rnd(-0.4, 0.4), 1.2, pz + rnd(-0.4, 0.4), 0, rnd(0.8, 1.6), 0, 0.6, 0.6, 0.5);
    }
    for (const [id, a] of archers) if (!vus.has(id)) { sc.remove(a.gp); sc.remove(a.L); archers.delete(id); }
    if (froid) { const f = froid; froid = null; prechauffer(f); }

    // Squelettes
    const vm = new Set();
    for (const m of E.m) {
      if (tombes.has(m.id)) continue;
      vm.add(m.id);
      if (m.k === 'illusion') continue;      // dessinées avec l'Archiviste (imageArchiviste)
      if (m.fe && Math.random() < dt * 16) part(Math.random() < 0.7 ? 'feu' : 'spark', tx(m.x) + rnd(-0.35, 0.35), rnd(0.3, petit(m.k) ? 0.7 : 1.7), tz(m.y) + rnd(-0.35, 0.35), 0, rnd(1, 2.4), 0, rnd(0.3, 0.6), rnd(0.5, 0.9), 0.5);
      if (m.sa && Math.random() < dt * 14) part('lumiere', tx(m.x) + rnd(-0.35, 0.35), rnd(0.2, petit(m.k) ? 0.6 : 1.5), tz(m.y) + rnd(-0.35, 0.35), 0, rnd(1, 2.4), 0, rnd(0.3, 0.6), rnd(0.5, 0.9), 0.5);
      if (m.df && Math.random() < dt * 7) part('red', tx(m.x) + rnd(-0.15, 0.15), petit(m.k) ? 1.1 : 2.3, tz(m.y), 0, 0.6, 0, 0.35, 0.6, 0);      // défié par un paladin
      fige(m, dt, 16, 0.5, petit(m.k) ? 0.9 : 1.9);
      if (PETITES[m.k]) {
        let o = petites.get(m.id);
        if (!o) { o = creerPetite(m.k); sc.add(o.gp); petites.set(m.id, o); }
        if (m.k === 'venimeuse' && Math.random() < dt * 9) part('poison', tx(m.x) + rnd(-0.3, 0.3), 0.7, tz(m.y) + rnd(-0.3, 0.3), 0, rnd(0.5, 1.2), 0, rnd(0.4, 0.8), 0.5, 0.4);
        if (GRIMOIRES.includes(m.k)) { majGrimoire(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y)); if (m.ge && Math.random() < dt * 40) part('magic', tx(m.x) + Math.cos(m.f) * 0.8 + rnd(-0.5, 0.5), 1.9 + rnd(-0.5, 0.5), tz(m.y) + Math.sin(m.f) * 0.8 + rnd(-0.5, 0.5), 0, 0, 0, 0.25, rnd(0.5, 0.9), 0); }
        else if (CONDAMNES.includes(m.k)) { majCondamne(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y)); if (m.hg && Math.random() < dt * 16) part('ember', tx(m.x) + rnd(-0.3, 0.3), rnd(0.8, 1.8), tz(m.y) + rnd(-0.3, 0.3), 0, rnd(0.8, 2), 0, rnd(0.3, 0.6), rnd(0.7, 1.2), 0.6); if (m.k === 'boulet' && !m.gk && Math.random() < dt * 6) part('stone', tx(m.x) - Math.cos(m.f) * 1.6, 0.1, tz(m.y) - Math.sin(m.f) * 1.6, rnd(-0.5, 0.5), rnd(0.4, 1.2), rnd(-0.5, 0.5), 0.3, rnd(0.4, 0.8), -8); }
        else if (m.k === 'comete') { majComete(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y), t); if (Math.random() < dt * 14) part('givre', tx(m.x) + rnd(-0.3, 0.3), 1.1 + rnd(-0.3, 0.3), tz(m.y) + rnd(-0.3, 0.3), rnd(-0.4, 0.4), 0, rnd(-0.4, 0.4), 0.7, 0.7, 0); }
        else if (REJETONS.includes(m.k)) majRejeton(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y));
        else if (GLADIATEURS.includes(m.k)) majGladiateur(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y));
        else if (m.k === 'noye') { const ys = hautSol(m.x, m.y); majNoye(o, dt * (m.ra || 1), m, tx(m.x), ys, tz(m.y), surface - ys); if (surface - ys > 0.08 && Math.random() < dt * 5) part('eau', tx(m.x) + rnd(-0.4, 0.4), surface + 0.05, tz(m.y) + rnd(-0.4, 0.4), 0, rnd(0.6, 1.6), 0, 0.35, rnd(0.4, 0.7), -8); }
        else majPetite(o, dt * (m.ra || 1), m, tx(m.x), tz(m.y));
        o.peau.emissive.setHex(m.hu ? 0x808080 : m.ra ? 0x4a2a80 : m.le ? 0x204060 : 0);
        continue;
      }
      let o = squelettes.get(m.id);
      if (!o) { o = m.k === 'explosif' ? creerExplosif() : creerSquelette(); squelettes.set(m.id, o); }
      if (o.userData.braise) { const b = (E.bb || []).find(b => b.m === m.id); braise(o, t, b ? 1 - b.t / (b.tt || 1) : 0); if (Math.random() < dt * (b ? 60 : 12)) part('ember', tx(m.x) + rnd(-0.25, 0.25), 1.3, tz(m.y) + rnd(-0.25, 0.25), rnd(-0.4, 0.4), rnd(0.8, 2.2), rnd(-0.4, 0.4), rnd(0.4, 0.8), 0.5, 0.4); }
      o.position.set(tx(m.x), 0, tz(m.y)); o.rotation.y = -m.f;
      const G = o.userData.G;
      o.userData.eclat = (o.userData.eclat || 0) - dt;
      if (o.userData.bm) o.userData.bm.emissive.setHex(m.hu || o.userData.eclat > 0 ? 0x808080 : m.ra ? 0x4a2a80 : m.le ? 0x204060 : 0);
      if (G) {
        const mv = G.px !== null && Math.hypot(m.x - G.px, m.y - G.py) > dt * 20; G.px = m.x; G.py = m.y;
        const busy = G.lock && G.lock.isRunning();
        if (m.at > 0.2 && G.atk <= 0.2) mixJouer(G, 'Attack', { once: true, t0: 0.3, ts: 1.35, fade: 0.05 });
        else if (m.hu && !busy) mixJouer(G, 'Hit', { once: true, fade: 0.04 });
        else if (!busy) mixJouer(G, mv ? 'Walk' : 'Idle', { ts: mv ? 1.5 : 1, fade: 0.2 });
        G.atk = m.at; G.mixer.update(dt * (m.ra || 1));
      }
    }
    for (const id of [...squelettes.keys()]) if (!vm.has(id)) faireTomber(id);
    for (let i = cadavres.length - 1; i >= 0; i--) { const c = cadavres[i]; c.t -= dt; c.G.mixer.update(dt);
      if (c.v > 0) { c.o.position.x += Math.cos(c.ang) * c.v * dt; c.o.position.z += Math.sin(c.ang) * c.v * dt; c.v -= dt * 9; }      // projeté dans le sens du coup
      if (c.t < 0.6) c.o.position.y = -(0.6 - c.t) * 0.8; if (c.t <= 0) { sc.remove(c.o); cadavres.splice(i, 1); } }

    const vb = new Set();
    for (const b of E.bb || []) { vb.add(b.id); const o = bombe(b.id), R = b.r / U; o.position.set(tx(b.x), 0, tz(b.y)); o.children[0].scale.setScalar(R); o.children[1].scale.setScalar(Math.max(0.01, R * (1 - b.t / (b.tt || 1)))); }
    for (const [id, o] of bombes) if (!vb.has(id)) { sc.remove(o); bombes.delete(id); }

    for (const id of [...petites.keys()]) if (!vm.has(id)) faireTomber(id);
    for (let i = mortes.length - 1; i >= 0; i--) {
      const c = mortes[i]; c.t += dt;
      if (GRIMOIRES.includes(c.o.k)) majGrimoireMort(c.o, dt, c.x, c.z, c.f, c.t);
      else if (CONDAMNES.includes(c.o.k)) majCondamneMort(c.o, dt, c.x, c.z, c.f, c.t);
      else if (c.o.k === 'comete') majCometeMort(c.o, dt, c.x, c.z, c.t);
      else if (REJETONS.includes(c.o.k)) majRejetonMort(c.o, dt, c.x, c.z, c.f, c.t);
      else if (GLADIATEURS.includes(c.o.k)) majGladiateurMort(c.o, dt, c.x, c.z, c.f, c.t);
      else if (c.o.k === 'noye') majNoyeMort(c.o, dt, c.x, hautSol(c.x * U + W / 2, c.z * U + H / 2), c.z, c.f, c.t); else majMorte(c.o, dt, c.x, c.z, c.f, c.t);
      if (c.t > 1.6) c.o.gp.position.y -= (c.t - 1.6) * 0.9;
      if (c.t > 2.2) { sc.remove(c.o.gp); c.o.liberer(); mortes.splice(i, 1); }
    }

    // Boss. Les jumeaux (niveau 6) ont chacun leurs brûlures et leurs ralentissements : voir imageJumeaux
    dernierB = E.b;
    if (E.b && E.b.fe && !(E.b.d > 0) && E.b.z < 30 && Math.random() < dt * 30) part('feu', tx(E.b.x) + rnd(-1.4, 1.4), rnd(0.8, 3.4), tz(E.b.y) + rnd(-1.4, 1.4), 0, rnd(1.2, 2.8), 0, rnd(0.4, 0.8), rnd(0.7, 1.2), 0.5);
    if (E.b && E.b.sa && !(E.b.d > 0) && Math.random() < dt * 26) part('lumiere', tx(E.b.x) + rnd(-1.5, 1.5), rnd(0.3, 2.6), tz(E.b.y) + rnd(-1.5, 1.5), 0, rnd(1.2, 2.8), 0, rnd(0.4, 0.8), rnd(0.7, 1.2), 0.5);
    if (E.b && !(E.b.d > 0) && E.b.z < 30) fige(E.b, dt, 40, 1.8, 3.4);
    const estM = !!E.b && E.b.k === 'matriarche', estP = !!E.b && E.b.k === 'pieuvre', estC = !!E.b && E.b.k === 'centaure', estA = !!E.b && E.b.k === 'archiviste', estJ = !!E.b && E.b.k === 'jumeaux', estR = !!E.b && E.b.k === 'rampant', estD = !!E.b && E.b.k === 'mangeur';
    const b = estM || estP || estC || estA || estJ || estR || estD ? null : E.b;
    Bg.visible = !!b && (!(b.d > 0) || b.d > 0.2);
    let tele = null, piste = false;
    if (b) {
      if (!GD) gardienSecours();
      Bg.position.set(tx(b.x), b.z / U, tz(b.y)); Bg.rotation.y = -b.f;
      // Durée de l'état en cours. Un serveur pas encore redémarré ne l'envoie pas : sans valeur de repli,
      // l'intensité de la lumière d'annonce vaudrait NaN et tout l'écran deviendrait noir.
      const duree = b.td > 0 ? b.td : 1, avance = Math.min(1, Math.max(0, 1 - b.tm / duree));
      if (b.d <= 0) {
        if (b.st === 'wind') tele = { x: b.tx, y: b.ty, r: b.ar, k: avance };
        else if (b.st === 'leap') tele = { x: b.tx, y: b.ty, r: b.ar, k: 1 };
        else if (b.st === 'swind') tele = { x: b.x, y: b.y, r: b.ar, k: avance };
        else if (b.st === 'cwind' || b.st === 'charge') piste = true;
      }
      // Charge : il se ramasse en arrière, fonce buste en avant, et titube s'il a heurté un mur ou un pilier
      const sonne = b.st === 'sonne' && b.d <= 0;
      penche += ((b.d > 0 ? 0 : b.st === 'cwind' ? 0.16 : b.st === 'charge' ? -0.38 : sonne ? 0.14 + Math.sin(t * 7) * 0.1 : 0) - penche) * Math.min(1, dt * 14);
      Bg.rotation.z = penche;
      if (b.st === 'charge' && b.d <= 0) { secousse = Math.max(secousse, 4); for (let i = Math.random() < dt * 90 ? 2 : 0; i > 0; i--) part('stone', tx(b.x) + rnd(-1.2, 1.2), 0.2, tz(b.y) + rnd(-1.2, 1.2), -Math.cos(b.f) * rnd(0, 3), rnd(1, 4), -Math.sin(b.f) * rnd(0, 3), rnd(0.4, 0.8), rnd(0.7, 1.6), -14); }
      if (sonne && Math.random() < dt * 40) { const q = t * 7 + (Math.random() * 3 | 0) * 2.094; part('gold', tx(b.x) + Math.cos(q) * 1.3, 5.4, tz(b.y) + Math.sin(q) * 1.3, 0, 0, 0, 0.35, 1, 0); }
      if (GD) {
        const G = GD, st = b.d > 0 ? 'dead' : b.st, ch = st !== G.prev;
        if (ch) {
          // Chaque animation d'attaque est calée sur la durée réelle de l'état
          const cale = n => (G.acts[n] ? G.acts[n].getClip().duration / duree : 1);
          if (st === 'dead') mixJouer(G, 'Death', { once: true, fade: 0.1 });
          else if (st === 'wind') { G.atk = 'leap'; mixJouer(G, 'LeapWind', { once: true, ts: cale('LeapWind'), fade: 0.12 }); }
          else if (st === 'leap') mixJouer(G, 'Leap', { once: true, ts: cale('Leap'), fade: 0.05 });
          else if (st === 'swind') { G.atk = 'spin'; mixJouer(G, 'SpinWind', { once: true, ts: cale('SpinWind'), fade: 0.12 }); }
          else if (st === 'cwind') { G.atk = 'charge'; mixJouer(G, 'LeapWind', { once: true, ts: cale('LeapWind'), fade: 0.12 }); }
          else if (st === 'charge') mixJouer(G, 'Walk', { fade: 0.08, ts: 4 });
          else if (st === 'sonne') mixJouer(G, 'Idle', { fade: 0.15, ts: 0.6 });
          else if (st === 'rec' && G.atk === 'charge') mixJouer(G, 'Idle', { fade: 0.25, ts: 1.1 });
          else if (st === 'rec') { const n = G.atk === 'leap' ? 'Slam' : 'Spin'; mixJouer(G, n, { once: true, ts: cale(n), fade: 0.04 }); }
          else if (st === 'walk' && (G.prev === '' || G.prev === 'dead')) mixJouer(G, 'Roar', { once: true, fade: 0 });
        }
        G.prev = st;
        if (st === 'walk' && !(G.lock && G.lock.isRunning() && G.cur === 'Roar')) { const mv = Math.hypot(b.x - G.px, b.y - G.py) > dt * 15; mixJouer(G, mv ? 'Walk' : 'Idle', { fade: 0.25, ts: mv ? 1.7 : 1.1 }); }
        G.px = b.x; G.py = b.y;
        if (b.d > 0) Bg.position.y = b.d > 1.3 ? 0 : -(1 - b.d / 1.3) * 5;
        if (G.mats.Armure) G.mats.Armure.emissive.setHex(b.hu ? 0x603030 : b.ra ? 0x4a2a80 : b.le ? 0x203860 : 0);
        G.mixer.update(dt * (b.d > 0 ? 1 : b.ra || 1));
      }
      bL.position.set(tx(b.x), 4.5 + b.z / U, tz(b.y)); bL.intensity = b.d > 0 ? 0 : 1.6; bL.color.setHex(0xff2a1a);
    } else { bL.intensity = 0; if (GD) GD.prev = ''; }
    if (matriarche) matriarche.gp.visible = false;
    filSoie.visible = crachat.visible = false;
    if (estM) tele = imageMatriarche(t, dt, E.b);
    if (pieuvre) pieuvre.gp.visible = false;
    if (estP) tele = imagePieuvre(t, dt, E.b, surface);
    if (centaure) centaure.gp.visible = false;
    if (trace) trace.visible = false;
    if (eclat) eclat.visible = false;
    if (estC) imageCentaure(t, dt, E.b, E, moi);
    if (archiviste && !estA) { archiviste.gp.visible = false; for (const q of archiviste.fil) q.visible = false; }
    for (const V of doubles) V.gp.visible = false;
    for (const f of fauxs.values()) f.visible = false;
    if (estA) imageArchiviste(t, dt, E.b, E, ordre);
    if (jumeaux) jumeaux.gp.visible = false;
    if (estJ) imageJumeaux(t, dt, E.b, E);
    if (rampant) rampant.gp.visible = false;
    if (estR) imageRampant(t, dt, E.b, E);
    if (mangeur) { mangeur.gp.visible = false; astres.gp.visible = areneId === 'observatoire'; }
    if (areneId === 'observatoire') imageMangeur(t, dt, estD ? E.b : null, E, moi);
    if (areneId === 'echafaud' && decors.echafaud) decors.echafaud.pieges(dt, t, E.pg, (x, z, f) => { part('feu', x + rnd(-0.5, 0.5), rnd(0.3, 0.9), z + rnd(-0.5, 0.5), rnd(-0.4, 0.4), rnd(1.2, 3), rnd(-0.4, 0.4), rnd(0.4, 0.9), rnd(0.35, 0.8) * f, 0.6); });
    if (areneId === 'echafaud' && decors.echafaud) decors.echafaud.executer(estJ && E.b.st === 'execution' && E.b.sc === 'tire' ? Math.min(1, 1 - E.b.tm / (E.b.td || 1)) : null);
    nuage(E.nu || [], t);
    imageTentacules(t, dt, E, surface);
    imageTraits(t, dt, E);
    if (tele) { const s = tele.r / U, col = tele.col || 0xff2a1a; tRing.material.color.setHex(tele.col || 0xff3a2a); tFill.material.color.setHex(col); tL.color.setHex(col); tRing.visible = tFill.visible = true; tRing.position.set(tx(tele.x), 0.05, tz(tele.y)); tRing.scale.setScalar(s); tFill.position.set(tx(tele.x), 0.04, tz(tele.y)); tFill.scale.setScalar(Math.max(0.01, s * tele.k)); tL.position.set(tx(tele.x), 1.5, tz(tele.y)); tL.intensity = 1 + tele.k * 2; }
    else { tRing.visible = tFill.visible = false; tL.intensity = 0; }
    couloir.visible = false;
    if (piste) tracerCouloir(b, Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1))));

    // Gardiens supplémentaires (banc d'essai)
    const vg = new Set();
    for (const g of E.bs || []) {
      vg.add(g.id);
      let o = gardiensSupp.get(g.id);
      if (!o) { o = creerGardienSupp(); gardiensSupp.set(g.id, o); }
      o.position.set(tx(g.x), 0, tz(g.y)); o.rotation.y = -g.f;
      if (o.userData.G) o.userData.G.mixer.update(dt);
    }
    for (const [id, o] of gardiensSupp) if (!vg.has(id)) { gardiensSupp.delete(id); sc.remove(o); }

    // Flèches
    const vf = new Set();
    for (const f of E.f) { vf.add(f.id); const o = fleche(f.id, f.k); o.position.set(tx(f.x), 1.1, tz(f.y)); o.rotation.y = -f.a;
      if (o.userData.reflet && Math.random() < dt * 60) part('heal', o.position.x, 1.1 + rnd(-0.15, 0.15), o.position.z, rnd(-0.5, 0.5), rnd(-0.3, 0.5), rnd(-0.5, 0.5), 0.35, 0.6, 0);
      if (o.userData.pivot) { o.userData.pivot.rotation.y = t * 17; if (Math.random() < dt * 60) part('lumiere', o.position.x + rnd(-0.4, 0.4), 1.1 + rnd(-0.2, 0.2), o.position.z + rnd(-0.4, 0.4), 0, rnd(0, 0.6), 0, rnd(0.25, 0.5), 0.7, 0); }
      const e = o.userData.feu; if (!e) continue;
      o.children[2].scale.x = 0.75 + 0.2 * Math.sin(t * 47 + f.id); o.children[3].scale.x = 1.2 + 0.35 * Math.sin(t * 38 + f.id);
      if (Math.random() < dt * 45 * e) part('feu', o.position.x + rnd(-0.12, 0.12) * e, 1.1 + rnd(-0.12, 0.12) * e, o.position.z + rnd(-0.12, 0.12) * e, rnd(-0.4, 0.4), rnd(0, 1), rnd(-0.4, 0.4), rnd(0.2, 0.45), 0.4 * e ** 0.5, 0.3);
    }
    for (const [id, o] of fleches) if (!vf.has(id)) { sc.remove(o); fleches.delete(id); }
    // Zones (pluie de flèches, météore)
    const vz = new Set();
    for (const z of E.z) {
      vz.add(z.id);
      if (z.k === 'd') {
        const o = banniere(z); o.t += dt;
        const k = Math.min(1, o.t / 0.22), fin = Math.min(1, z.t / 0.5);      // elle se plante d'un coup, puis s'efface à la fin
        o.tour.position.y = (1 - k) * 3.5; o.tour.scale.setScalar(Math.max(0.01, fin)); o.pan.rotation.set(0, Math.sin(t * 1.7 + 1) * 0.06, Math.sin(t * 2.3) * 0.07 + 0.04);
        for (const m of o.ronds) m.material.opacity = m.userData.op * fin * k * (0.9 + 0.1 * Math.sin(t * 3));
        if (Math.random() < dt * 14) { const a = rnd(0, 6.283), d = z.r / U * rnd(0.85, 1); part('lumiere', o.gp.position.x + Math.cos(a) * d, o.gp.position.y + 0.1, o.gp.position.z + Math.sin(a) * d, 0, rnd(0.5, 1.3), 0, rnd(0.5, 1), rnd(0.35, 0.6), 0.1); }
        continue;
      }
      if (z.k === 's') {
        const o = solConsacre(z), R = z.r / U, u = o.userData; if (z.d > 0) { o.visible = false; continue; } o.visible = true; u.t += dt;
        const ouvre = Math.min(1, u.t / 0.25), fin = Math.min(1, z.t / 0.6);
        o.scale.set(R * ouvre, 1, R * ouvre);
        for (const m of u.m) m.material.opacity = m.userData.op * fin * (0.9 + 0.1 * Math.sin(t * 3));
        if (Math.random() < dt * 30) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * R; part(z.mal ? 'magic' : 'lumiere', o.position.x + Math.cos(a) * d, 0.1, o.position.z + Math.sin(a) * d, 0, rnd(0.8, 2), 0, rnd(0.6, 1.2), rnd(0.4, 0.8), 0.2); }
        continue;
      }
      if (z.k === 'm') {
        const o = meteore(z), R = z.r / U; o.d = Math.max(0, Math.min(o.d - dt, z.d + 0.05));      // chute continue entre deux états reçus
        const k = Math.min(1, o.d / (z.dt || 1));
        o.bord.scale.setScalar(R); o.fond.scale.setScalar(Math.max(0.01, R * (1 - k)));
        if (z.mal) { o.roche.children[1].scale.setScalar(1.12); o.roche.children[1].material = halosMal; }
        o.roche.position.set(tx(z.x) - MET_X * k, 0.6 + MET_H * k, tz(z.y)); o.roche.children[0].rotation.set(t * 6, t * 4, 0);
        if (Math.random() < dt * 90) part(z.mal ? 'magic' : 'feu', o.roche.position.x + rnd(-0.6, 0.6), o.roche.position.y + rnd(0, 1), o.roche.position.z + rnd(-0.6, 0.6), rnd(-1, 1), rnd(0, 2), rnd(-1, 1), rnd(0.3, 0.7), rnd(0.8, 1.6), 0);
        continue;
      }
      const o = zone(z.id, z.mal); if (z.mal) { o.visible = z.d <= 0; if (z.d <= 0 && Math.random() < dt * 30) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * z.r; part('magic', tx(z.x + Math.cos(a) * d), 6, tz(z.y + Math.sin(a) * d), 0, -22, 0, 0.3, 0.8, 0); } } o.position.set(tx(z.x), 0.06, tz(z.y)); o.scale.setScalar(z.r / U);
      o.material.opacity = z.d > 0 ? 0.4 + 0.4 * Math.sin(t * 20) : 0.85;
      if (z.d <= 0 && Math.random() < dt * 40) { const a = rnd(0, 6.283), rr = Math.sqrt(Math.random()) * z.r; part('spark', tx(z.x + Math.cos(a) * rr), 6, tz(z.y + Math.sin(a) * rr), 0, -22, 0, 0.3, 0.5, 0); }
    }
    for (const [id, o] of zones) if (!vz.has(id)) { sc.remove(o); o.geometry.dispose(); zones.delete(id); }
    for (const [id, o] of meteores) if (!vz.has(id)) oterMeteore(id, o);
    for (const [id, o] of sols) if (!vz.has(id)) oterSol(id, o);
    for (const [id, o] of bannieres) if (!vz.has(id)) oterBanniere(id, o);
    // Diablotins des mages, et cordes de grappin
    const vd = new Set();
    for (const d of E.di || []) {
      vd.add(d.id); let o = diablotins.get(d.id);
      if (!o) { o = creerDiablotin(); sc.add(o.gp); diablotins.set(d.id, o); }
      majDiablotin(o, dt, d, tx(d.x), tz(d.y));
      if (Math.random() < dt * (d.ti > 0 ? 60 : 16)) part('feu', o.main.x + rnd(-0.05, 0.05), o.main.y, o.main.z + rnd(-0.05, 0.05), rnd(-0.15, 0.15), rnd(0.5, 1.2), rnd(-0.15, 0.15), rnd(0.2, 0.4), rnd(0.35, 0.6), 0.3);
    }
    for (const [id, o] of diablotins) if (!vd.has(id)) oterDiablotin(id, o);
    majCordes(E, dt);
    for (let i = eclairs.length - 1; i >= 0; i--) { const c = eclairs[i]; c.l -= dt; c.gp.visible = c.l > 0.1 || Math.random() < 0.6; if (c.l <= 0) { sc.remove(c.gp); eclairs.splice(i, 1); } }
    for (let i = lueurs.length - 1; i >= 0; i--) { const c = lueurs[i], k = Math.max(0.001, c.l / c.d); c.l -= dt; c.m.material.opacity = c.op * k; c.maj(c.m, k); if (c.l <= 0) { sc.remove(c.m); c.m.material.dispose(); lueurs.splice(i, 1); } }

    // Œufs : vol en cloche, puis palpitation de plus en plus forte et rougeoiement avant l'éclosion
    const vo = new Set();
    for (const e of E.o || []) {
      vo.add(e.id); const o = oeuf(e.id);
      if (e.v > 0) {
        const k = 1 - e.v / (e.vt || 1); o.position.set(tx(e.sx + (e.x - e.sx) * k), 2.6 * (1 - k) + Math.sin(k * Math.PI) * 4.5, tz(e.sy + (e.y - e.sy) * k)); o.rotation.x = k * 9; o.scale.setScalar(0.9);
      } else {
        const k = 1 - Math.min(1, e.t / 2), s = 1 + Math.sin(t * (6 + k * 22) + e.id) * (0.03 + k * 0.09);
        o.rotation.x = k > 0.7 ? Math.sin(t * 40 + e.id) * 0.12 : 0; o.position.set(tx(e.x), 0, tz(e.y)); o.scale.set(s, 2 - s, s); o.material.emissiveIntensity = k * 0.8 * (0.8 + 0.2 * Math.sin(t * 24)); o.material.color.setRGB(1, 1 - k * 0.65, 1 - k * 0.8);
      }
    }
    for (const [id, o] of oeufs) if (!vo.has(id)) oterOeuf(id, o);
    // Jets de toile
    const vj = new Set();
    for (const p of E.p || []) { vj.add(p.id); const o = jet(p.id); o.position.set(tx(p.x), 1.1, tz(p.y)); o.rotation.y = -p.a; if (Math.random() < dt * 60) part('soie', o.position.x, 1.1, o.position.z, rnd(-0.6, 0.6), rnd(-0.3, 0.6), rnd(-0.6, 0.6), 0.3, 0.55, -2); }
    for (const [id, o] of jets) if (!vj.has(id)) { sc.remove(o); jets.delete(id); }
    // Nappes de toile et nuages de poison
    const vn = new Set();
    for (const z of E.n || []) {
      vn.add(z.id); const o = nappe(z), u = o.userData, R = z.r / U, vole = z.v > 0;
      u.balle.visible = vole;
      if (vole) { const k = 1 - z.v / (z.vt || 1); u.balle.position.set(tx(z.sx + (z.x - z.sx) * k), 2.2 * (1 - k) + Math.sin(k * Math.PI) * 3, tz(z.sy + (z.y - z.sy) * k)); }
      const age = vole ? 0 : z.tt - z.t, ouvre = vole ? 0.001 : Math.min(1, age / 0.25), fin = Math.min(1, z.t / 0.9);
      u.bord.scale.setScalar(R); u.fond.visible = !vole; u.fond.scale.setScalar(R * ouvre);
      u.bord.material.opacity = 0.55 * (vole ? 1 : fin); u.fond.material.opacity = (z.k === 'poison' ? 0.22 : z.k === 'braise' ? 0.6 + 0.12 * Math.sin(t * 7 + z.id) : 0.85) * fin;
      if (z.k === 'braise') {
        if (vole) { if (Math.random() < dt * 60) part('feu', u.balle.position.x, u.balle.position.y, u.balle.position.z, rnd(-0.5, 0.5), rnd(0, 1), rnd(-0.5, 0.5), rnd(0.25, 0.5), rnd(0.7, 1.4), -2); }
        else for (let i = Math.random() < dt * 34 * fin ? 1 : 0; i > 0; i--) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * R * 0.8; part(Math.random() < 0.7 ? 'feu' : 'ember', o.position.x + Math.cos(a) * d, 0.15, o.position.z + Math.sin(a) * d, 0, rnd(1.2, 2.8), 0, rnd(0.35, 0.8), rnd(0.6, 1.3), 0.5); }
      }
      if (u.vm) {
        u.vm.opacity = 0.2 * fin;
        for (const q of u.volutes) { const w = q.userData, a = w.a + t * 0.22, d = w.d * R * ouvre; q.visible = !vole; q.position.set(Math.cos(a) * d, w.h + Math.sin(t * 1.3 + w.p) * 0.3, Math.sin(a) * d); q.scale.setScalar(Math.max(0.01, w.s * R * ouvre * (1 + 0.15 * Math.sin(t * 2 + w.p)))); }
        if (!vole && Math.random() < dt * 26) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * R; part('poison', o.position.x + Math.cos(a) * d, 0.2, o.position.z + Math.sin(a) * d, 0, rnd(0.6, 1.5), 0, rnd(0.6, 1.2), rnd(0.4, 0.8), 0.3); }
      }
    }
    for (const [id, o] of nappes) if (!vn.has(id)) oterNappe(id, o);

    // Particules et effets
    for (let i = live.length - 1; i >= 0; i--) {
      const m = live[i], u = m.userData; u.life -= dt; if (u.life <= 0) { sc.remove(m); pool.push(m); live.splice(i, 1); continue; }
      m.position.x += u.vx * dt; m.position.y += u.vy * dt; m.position.z += u.vz * dt; u.vy += u.g * dt;
      if (m.position.y < 0.06 && u.g < 0) { m.position.y = 0.06; u.vx *= 0.5; u.vz *= 0.5; u.vy = -u.vy * 0.3; }
      m.rotation.x += dt * 6; m.rotation.y += dt * 4; if (u.g > -10) m.scale.setScalar(u.s * Math.min(1, u.life / u.max * 1.5));
    }
    for (let i = rings.length - 1; i >= 0; i--) { const m = rings[i], u = m.userData; u.l -= dt; if (u.l <= 0) { sc.remove(m); m.geometry.dispose(); rings.splice(i, 1); continue; } const k2 = 1 - u.l / u.m; m.scale.setScalar(u.r * (0.5 + k2 * 1.2)); m.material.opacity = u.l / u.m; }
    let fi = 0; for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.l -= dt; if (f.l <= 0) { flashes.splice(i, 1); continue; } fi = Math.max(fi, f.l * 8); fL.position.set(tx(f.x), 2, tz(f.y)); } fL.intensity = fi;
    if (arene && D) arene.braz.forEach((L, i) => lueur(L, torches.length + i, Math.sin(t * 1.6 + i * 3)));
    else if (arene) {
      for (const [i, L] of arene.braz.entries()) L.intensity = 1.3 + (RM ? 0 : Math.sin(t * 11 + i * 2) * 0.15 + Math.sin(t * 23 + i) * 0.1);
      for (const h of arene.herses) { if (!h.o) continue; h.up -= dt; const k = h.up > 1.1 ? 1 - (h.up - 1.1) / 0.5 : h.up > 0 ? 1 : Math.max(0, 1 + h.up / 0.6); h.o.position.y = h.y0 + Math.max(0, Math.min(1, k)) * 2.4; }
    }
    if (areneId === 'puits') imagePuits(t, dt, E, moi);
    noir.fin(cam);
    temoins.visible = chauffe-- > 0; for (const k in chauds) chauds[k].visible = temoins.visible && k === areneId;
    r.render(sc, cam);
  }

  // Matriarche : position, posture, fil de soie, crachat. Renvoie la zone à annoncer au sol (toile et poison
  // seulement : le saut depuis le plafond n'est volontairement pas annoncé).
  function imageMatriarche(t, dt, b) {
    if (!matriarche) { matriarche = creerAraignee('matriarche', ECH_MATRIARCHE); sc.add(matriarche.gp); }
    const M = matriarche, mort = b.d > 0, x = tx(b.x), z = tz(b.y), y = b.z / U;
    const av = Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1)));
    if (!mort && b.st === 'plafond') { bL.intensity = 0; majMatriarche(M, dt, b, x, y, z, av, t); return null; }
    M.gp.visible = !mort || b.d > 0.15;
    majMatriarche(M, dt * (mort ? 1 : b.ra || 1), b, x, y, z, av, t);
    if (mort && b.d < 1.3) M.gp.position.y = -(1 - b.d / 1.3) * 4;
    M.peau.emissive.setHex(b.hu ? 0x583028 : b.ra && !mort ? 0x4a2a80 : b.le ? 0x203860 : 0);
    if (!mort && !b.hu && furie > 0) M.peau.emissive.r += furie * (0.05 + 0.04 * Math.sin(t * 6));
    M.yeux.color.setHex(mort ? 0x301010 : 0xff3a20);
    bL.position.set(x, 4.8 + y, z); bL.intensity = mort ? 0 : 1.1 * Math.max(0, 1 - y / 12); bL.color.setHex(b.st === 'poison' ? VERT_POISON : 0xff8a5a); if (b.st !== 'poison') { bL.color.lerp(ROUGE, furie * 0.7); bL.intensity *= 1 + furie * 0.7; }
    if (b.st === 'entree' || b.st === 'monte') { filSoie.visible = true; filSoie.position.set(x, y + 22.5, z); }
    if (mort || (b.st !== 'toile' && b.st !== 'poison')) return null;
    crachat.visible = true; crachat.material = crachatM[b.st]; crachat.position.copy(M.bouche()); crachat.scale.setScalar(0.1 + av * 0.6 + Math.sin(t * 30) * 0.04);
    return { x: b.tx, y: b.ty, r: b.ar, k: av, col: b.st === 'poison' ? VERT_POISON : 0xa8a6c4 };
  }

  // Au bout du lasso : à plat ventre, la tête vers le centaure, dans une gerbe de sable
  const axeT = new T3.Vector3(), quatT = new T3.Quaternion();
  function trainer(a, j, b, ang, px, pz, t, dt) {
    const dx = tx(b.x) - px, dz = tz(b.y) - pz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l; a.traine = true; a.choc = Math.max(0, a.choc - dt * 4);
    a.corps.rotation.set(0, -ang, 0); a.corps.quaternion.premultiply(quatT.setFromAxisAngle(axeT.set(uz, 0, -ux), 1.12 + Math.sin(t * 23) * 0.06 - a.choc * 0.25));
    a.corps.position.set(-ux * 0.9, 0.22 + Math.abs(Math.sin(t * 17)) * 0.12, -uz * 0.9);
    if (Math.random() < dt * 60) part(areneId === 'echafaud' ? 'stone' : 'sable', px - ux * rnd(0, 1.2) + rnd(-0.4, 0.4), 0.15, pz - uz * rnd(0, 1.2) + rnd(-0.4, 0.4), -uz * rnd(-2, 2) - ux, rnd(1, 3), ux * rnd(-2, 2) - uz, rnd(0.35, 0.7), rnd(0.7, 1.5), -8);
  }
  // Centaure : posture, poussière des sabots, traînée de la hache. Ses zones au sol arrivent toutes prêtes (tracerZone)
  const boutL = new T3.Vector3();
  function imageCentaure(t, dt, b, E, moi) {
    if (!centaure) { centaure = creerCentaure(); sc.add(centaure.gp); }
    const K = centaure, mort = b.d > 0, x = tx(b.x), z = tz(b.y), v = b.v || 0;
    K.gp.visible = !mort || b.d > 0.15; K.gp.position.y = mort && b.d < 1 ? -(1 - b.d) * 3 : 0;
    const zone = b.st === 'tournoie' && annonces.get('b'), rayon = zone ? zone.userData.anneau.scale.x : 5.25;      // rayon annoncé par le serveur
    chute = mort ? Math.min(1, chute + dt / 0.6) : 0;
    // Bout de sa corde : le nœud en vol, ou le joueur qu'il traîne
    let lasso = null; const vol = (E.tr || []).find(a => a.k === 'lasso'), pris = b.lx && E.j.find(j => j.id === b.lx.j);
    if (!mort && (vol || pris)) { lasso = pris ? boutL.set(tx(pris.x), 0.75, tz(pris.y)) : boutL.set(tx(vol.x), 1.5, tz(vol.y)); lasso.couper = !!pris && pris.id !== moi; }
    K.maj(dt * (mort ? 1 : b.ra || 1), b, x, z, Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1))), rayon, chute * chute, lasso, (E.tr || []).some(a => a.k === 'hache'));
    K.peau.emissive.setHex(b.hu ? 0x603028 : b.ra && !mort ? 0x4a2a80 : b.le ? 0x203860 : 0);
    bL.position.set(x, 5, z); bL.intensity = mort ? 0 : 0.7 + furie * (2.4 + 0.5 * Math.sin(t * 7)); bL.color.setHex(0xffb070).lerp(ROUGE, furie * 0.75);
    if (mort) return;
    if (furie > 0) {      // furie : sa robe rougeoie, des braises montent de son dos et ses sabots crachent des étincelles
      if (!b.hu && !b.ra) K.peau.emissive.r += furie * (0.2 + 0.08 * Math.sin(t * 7));
      if (Math.random() < dt * 45 * furie) { const d = rnd(-1.6, 1.2); part(Math.random() < 0.5 ? 'feu' : 'ember', x + Math.cos(b.f) * d + rnd(-0.5, 0.5), rnd(1.6, 3.6), z + Math.sin(b.f) * d + rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(1.5, 4), rnd(-0.5, 0.5), rnd(0.5, 1.1), rnd(0.6, 1.3), 1); }
      if (Math.random() < dt * v * 0.16 * furie) part('feu', x - Math.cos(b.f) * rnd(-1, 1.6) + rnd(-0.4, 0.4), 0.15, z - Math.sin(b.f) * rnd(-1, 1.6) + rnd(-0.4, 0.4), rnd(-1, 1), rnd(1, 3), rnd(-1, 1), rnd(0.25, 0.5), rnd(0.5, 1), -7);
    }
    // Arc de bronze au sol, du côté où un mirmillon le couvre de son bouclier : de là, presque rien ne passe
    const garde = b.ga && E.m.find(m => m.id === b.ga);
    if (garde) {
      if (!arcGarde) { arcGarde = new T3.Mesh(arcG, arcM); arcGarde.renderOrder = 4; sc.add(arcGarde); }
      arcGarde.visible = true; arcGarde.position.set(x, 0.07, z); arcGarde.rotation.y = -Math.atan2(tz(garde.y) - z, tx(garde.x) - x); arcGarde.material.opacity = 0.65 + 0.25 * Math.sin(t * 9);
    }
    if (Math.random() < dt * v * 0.13) part('sable', x - Math.cos(b.f) * rnd(-1, 1.6) + rnd(-0.4, 0.4), 0.1, z - Math.sin(b.f) * rnd(-1, 1.6) + rnd(-0.4, 0.4), -Math.cos(b.f) * v * 0.012 + rnd(-0.6, 0.6), rnd(0.6, 2.2), -Math.sin(b.f) * v * 0.012 + rnd(-0.6, 0.6), rnd(0.3, 0.7), rnd(0.6, 1.4), -5);
    if (b.st === 'ruee') { secousse = Math.max(secousse, 4); sable(x - Math.cos(b.f) * 1.4, z - Math.sin(b.f) * 1.4, Math.random() < dt * 60 ? 3 : 1, 1.3); }
    if (b.st === 'trot' && Math.random() < dt * 5) part('spark', x + Math.cos(b.f) * 1.9, 3.9, z + Math.sin(b.f) * 1.9, Math.cos(b.f) * 1.2, 0.3, Math.sin(b.f) * 1.2, 0.4, 0.4, 0.5);      // il souffle
    // Dans son nuage, seul un éclat sur la pointe trahit la flèche qui va partir
    if (b.st === 'tir' && b.vo && b.vr) {
      if (!eclat) { eclat = new T3.Mesh(eclatG, eclatM); eclat.renderOrder = 9; sc.add(eclat); }
      eclat.visible = true; eclat.position.set(x + Math.cos(b.vi) * 1.9, 3.3, z + Math.sin(b.vi) * 1.9); eclat.quaternion.copy(cam.quaternion); eclat.rotateX(Math.PI / 2); eclat.rotateY(t * 5); eclat.scale.setScalar(2.1 + Math.sin(t * 50) * 0.35);
    }
    if (b.st === 'tournoie' && b.ha !== undefined) {
      if (!trace) { trace = sillage(105); sc.add(trace); }
      trace.visible = true; trace.position.set(x, 1.1, z); trace.scale.set(rayon / 5.25, 1, rayon / 5.25); trace.rotation.y = -b.ha;
      const d = rayon * rnd(0.75, 1); if (Math.random() < dt * 70) part('sable', x + Math.cos(b.ha) * d, 0.2, z + Math.sin(b.ha) * d, -Math.sin(b.ha) * rnd(2, 6), rnd(0.6, 2.6), Math.cos(b.ha) * rnd(2, 6), rnd(0.3, 0.6), rnd(0.6, 1.3), -8);
    }
  }
  let chute = 0, arcGarde = null;
  // Archiviste : posture, livre et pages (archiviste.js), traînée du tourbillon copié, pages qui volent quand il se replie
  // Au milieu de ses illusions, il ne montre qu'une page, comme elles, et n'éclaire plus autour de lui : rien ne le trahit que son ombre
  function imageArchiviste(t, dt, b, E, ordre) {
    if (!archiviste) { archiviste = creerArchiviste(); sc.add(archiviste.gp, ...archiviste.fil); }
    const l = E.m.filter(m => m.k === 'illusion' && !tombes.has(m.id)), masque = l.length > 0;
    l.forEach((m, i) => {
      if (!doubles[i]) { doubles[i] = creerArchiviste(true); sc.add(doubles[i].gp); }
      imageVelin(t, dt, doubles[i], { ...m, fu: b.fu }, E, ordre, masque);
    });
    imageVelin(t, dt, archiviste, masque ? { ...b, li: b.li.filter(q => (b.so ? q[0] === b.so : q === b.li[0])) } : b, E, ordre, masque);
    if (masque) bL.intensity = 0;
  }
  function imageVelin(t, dt, V, b, E, ordre) {
    const mort = b.d > 0, x = tx(b.x), z = tz(b.y), av = Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1))), lu = b.lu && E.j.find(j => j.id === b.lu);
    const teinte = id => COULEURS[Math.max(0, ordre.indexOf(id)) % COULEURS.length];
    V.maj(dt * (mort ? 1 : b.ra || 1), b, x, z, av, furie, teinte, lu && !mort ? { x: tx(lu.x), z: tz(lu.y) } : null);
    V.gp.visible = b.st !== 'absent' && (!mort || b.d > 0.15);
    V.peau.emissive.setHex(b.hu ? 0x503048 : b.ra && !mort ? 0x4a2a80 : b.le ? 0x203860 : 0);
    if (!mort && !b.hu && !b.ra) V.peau.emissive.r += furie * (0.06 + 0.03 * Math.sin(t * 6)) + (b.cr ? 0.12 : 0);
    if (V === archiviste) bL.position.set(x + Math.cos(b.f) * 1.5, 4.2, z + Math.sin(b.f) * 1.5); if (V === archiviste) bL.intensity = mort || b.st === 'absent' ? 0 : 1.3 + (b.st === 'incante' ? 1.1 + 0.3 * Math.sin(t * 16) : 0) + furie * 0.6; bL.color.setHex(0xa870ff).lerp(ROUGE, furie * 0.35);
    if (mort) { if (Math.random() < dt * 40) part('page', x + rnd(-1, 1), rnd(0.3, 2), z + rnd(-1, 1), rnd(-1.5, 1.5), rnd(1, 4), rnd(-1.5, 1.5), rnd(0.6, 1.4), rnd(0.8, 1.7), -1); return; }
    if (Math.random() < dt * 9) part('encre', x + rnd(-0.8, 0.8), 0.7, z + rnd(-0.8, 0.8), 0, -0.6, 0, 0.6, rnd(0.6, 1.1), -5);      // sa robe goutte
    if (b.cr && Math.random() < dt * 34) part('red', x + rnd(-1.2, 1.2), rnd(0.6, 3), z + rnd(-1.2, 1.2), 0, rnd(1.5, 3), 0, rnd(0.3, 0.7), rnd(0.6, 1.2), 0.5);
    if (b.st === 'incante' && Math.random() < dt * 50) { const a = rnd(0, 6.283); part('magic', x + Math.cos(a) * 2, rnd(0.3, 3), z + Math.sin(a) * 2, -Math.cos(a) * 3, rnd(0.5, 2), -Math.sin(a) * 3, 0.5, rnd(0.6, 1.1), 0); }
    if (b.st === 'repli' && Math.random() < dt * 90 || b.st === 'entree' && Math.random() < dt * 60) { const a = t * 11 + rnd(0, 1.2), r = rnd(0.5, 1.8); part('page', x + Math.cos(a) * r, rnd(0.2, 3), z + Math.sin(a) * r, -Math.sin(a) * 5, rnd(0.5, 3), Math.cos(a) * 5, 0.5, rnd(1, 1.8), 0); }
    if ((b.rf || b.st === 'dechire') && Math.random() < dt * 55) { const a = t * 9 + rnd(0, 1.5), r = rnd(1.4, 3); part('page', x + Math.cos(a) * r, rnd(0.3, 4), z + Math.sin(a) * r, -Math.sin(a) * 7, rnd(0.5, 3.5), Math.cos(a) * 7, rnd(0.4, 0.8), rnd(1, 1.9), 0); }      // dernier chapitre : son livre s'effeuille autour de lui
    if ((b.st === 'rate' || b.st === 'sonne' || b.st === 'epuise') && Math.random() < dt * 40) { const q = t * 7 + (Math.random() * 3 | 0) * 2.094; part('gold', x + Math.cos(q) * 1.1, b.st === 'epuise' ? 3.6 : 4.7, z + Math.sin(q) * 1.1, 0, 0, 0, 0.35, 0.9, 0); }
    if (b.st === 'charge') { secousse = Math.max(secousse, 4); if (Math.random() < dt * 90) part('page', x + rnd(-1, 1), rnd(0.2, 2.2), z + rnd(-1, 1), -Math.cos(b.f) * rnd(1, 5), rnd(0, 2), -Math.sin(b.f) * rnd(1, 5), rnd(0.4, 0.8), rnd(0.8, 1.5), -2); }
    if (b.st === 'tourne') {      // cercle réellement balayé, d'après la zone envoyée par le serveur
      const q = annonces.get(b.id === undefined ? 'b0' : 'i' + b.id + '_0'), R = q ? q.userData.anneau.scale.x : 5;
      let faux = fauxs.get(V); if (!faux) { faux = arcLumiere(secteur(100, 5.2, 1)); faux.material.color.setHex(0xb070ff); sc.add(faux); fauxs.set(V, faux); }
      faux.visible = true; faux.material.opacity = 0.38; faux.position.set(x, 1.3, z); faux.scale.setScalar(R / 5); faux.rotation.y = -t * 17;
      if (Math.random() < dt * 70) { const a = rnd(0, 6.283); part(Math.random() < 0.5 ? 'page' : 'magic', x + Math.cos(a) * R * 0.8, rnd(0.3, 1.6), z + Math.sin(a) * R * 0.8, -Math.sin(a) * 6, rnd(0, 2), Math.cos(a) * 6, 0.4, rnd(0.7, 1.4), -2); }
    }
  }
  // Jumeaux : corps, chaînes et fil (jumeaux.js), flammes de leurs plaies, poussière de leurs courses, jauge des coups qui les séparent
  let dernierB = null, balai = null;
  const jaugeG = new T3.RingGeometry(3.35, 3.7, 20, 1, -0.75, 1.5).rotateX(-Math.PI / 2), jaugeM = [0, 1].map(() => new T3.MeshBasicMaterial({ color: 0xffa028, transparent: true, depthWrite: false, toneMapped: false })), jauges = jaugeM.map(m => { const q = new T3.Mesh(jaugeG, m); q.visible = false; q.renderOrder = 4; sc.add(q); return q; });
  function imageJumeaux(t, dt, b, E) {
    if (!jumeaux) { jumeaux = creerJumeaux(); sc.add(jumeaux.gp); }
    jumeaux.gp.visible = true;
    const mort = b.d > 0, croc = (E.tr || []).find(a => a.k === 'croc');
    for (const f of b.fr) { f.vol = f.st === 'lance' ? croc : null; f.pris = f.hi !== undefined ? E.j.find(j => j.id === f.hi) : null; }
    const vus = jumeaux.maj(dt, t, b, E, furie);
    let n = 0, mx = 0, mz = 0;
    b.fr.forEach((f, i) => {
      const v = vus[i]; if (!v) return;
      const vif = f.hp > 0 && !mort, haut = v.ech / 1.14, c = Math.cos(f.f), s = Math.sin(f.f), fx = v.x + s * f.cote, fz = v.z - c * f.cote;      // fx, fz : son flanc ouvert
      v.corps.peau.emissive.setHex(f.hu ? 0x603028 : f.ra && vif ? 0x4a2a80 : f.le ? 0x203860 : 0);
      if (!f.hu && !f.ra && vif) v.corps.peau.emissive.r += furie * (0.05 + 0.03 * Math.sin(t * 6)) + (f.gr ? 0.05 : 0);
      if (mort) { v.corps.gp.position.y -= b.d < 1.3 ? (1 - b.d / 1.3) * 3 : 0; if (Math.random() < dt * 20) part('blood', v.x + rnd(-1, 1), 0.4, v.z + rnd(-1, 1), rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1), 0.5, rnd(0.6, 1.2), -9); return; }
      if (!vif) return;
      n++; mx += v.x; mz += v.z;
      if (f.fe && Math.random() < dt * 30) part('feu', v.x + rnd(-1, 1), rnd(0.8, 3.2) * haut, v.z + rnd(-1, 1), 0, rnd(1.2, 2.8), 0, rnd(0.4, 0.8), rnd(0.7, 1.2), 0.5);
      if (f.sa && Math.random() < dt * 22) part('lumiere', v.x + rnd(-1, 1), rnd(0.3, 2.6), v.z + rnd(-1, 1), 0, rnd(1.2, 2.8), 0, rnd(0.4, 0.8), rnd(0.7, 1.2), 0.5);
      if (f.df && Math.random() < dt * 9) part('red', v.x + rnd(-0.2, 0.2), 4.2 * haut, v.z, 0, 0.6, 0, 0.35, 0.9, 0);
      if (!f.z) fige(f, dt, 26, 1.2, 3.2);
      // La plaie : braises et gouttes de sang du côté où l'on doit frapper
      if (f.st !== 'toupie' && !f.cv && (!f.gr || f.ou) && Math.random() < dt * (f.ou ? 60 : 16)) part(Math.random() < 0.5 ? 'feu' : 'ember', fx + rnd(-0.3, 0.3), rnd(1.2, 2.6) * haut, fz + rnd(-0.3, 0.3), s * f.cote * rnd(0.3, 1.6), rnd(0.8, 2.4), -c * f.cote * rnd(0.3, 1.6), rnd(0.35, 0.8), rnd(0.5, 1.1), 0.8);
      if (!f.cv && Math.random() < dt * 5) part('blood', fx, 1.4, fz, s * f.cote * 0.6, 0, -c * f.cote * 0.6, 0.6, rnd(0.6, 1.1), -9);
      if (f.st === 'fonce') { secousse = Math.max(secousse, 4); if (Math.random() < dt * 70) part('stone', v.x + rnd(-0.6, 0.6), 0.15, v.z + rnd(-0.6, 0.6), -c * rnd(1, 4), rnd(0.8, 3), -s * rnd(1, 4), rnd(0.3, 0.6), rnd(0.6, 1.3), -11); }
      if (f.st === 'traine' && Math.random() < dt * 70) part(Math.random() < 0.4 ? 'spark' : 'stone', v.x + rnd(-1, 1), 0.15, v.z + rnd(-1, 1), rnd(-2, 2), rnd(0.8, 3), rnd(-2, 2), rnd(0.3, 0.6), rnd(0.6, 1.2), -11);
      if ((f.st === 'tournoie' || f.st === 'vol') && Math.random() < dt * 60) part('blood', v.x, v.y + 1.2, v.z, rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1), rnd(0.3, 0.6), rnd(0.7, 1.4), -6);
      if ((f.st === 'sonne' || f.st === 'epuise') && Math.random() < dt * 40) { const q = t * 7 + (Math.random() * 3 | 0) * 2.094; part('gold', v.x + Math.cos(q) * 1.1, 4.4 * haut, v.z + Math.sin(q) * 1.1, 0, 0, 0, 0.35, 0.95, 0); }
      if (f.st === 'plante' && Math.random() < dt * 12) part('stone', v.x + c * 3, 0.2, v.z + s * 3, rnd(-1.5, 1.5), rnd(1, 3), rnd(-1.5, 1.5), 0.4, rnd(0.6, 1.2), -12);
      if (f.st === 'coince' && Math.random() < dt * 14) part('spark', tx(f.px), 1.4, tz(f.py), -c * rnd(0.5, 3), rnd(0, 2), -s * rnd(0.5, 3), 0.3, rnd(0.4, 0.8), -9);
      if ((f.st === 'hisse' || f.st === 'tient') && Math.random() < dt * 30) part('spark', v.x + c * 1.3, 2, v.z + s * 1.3, rnd(-1, 1), rnd(0, 2), rnd(-1, 1), 0.25, rnd(0.4, 0.7), -8);
      if (f.st === 'moulinet' && Math.random() < dt * 80) { const d = 6.9; part('spark', v.x + Math.cos(f.ha) * d, 1.1, v.z + Math.sin(f.ha) * d, Math.sin(f.ha) * rnd(1, 5), rnd(0, 2), -Math.cos(f.ha) * rnd(1, 5), 0.25, rnd(0.5, 0.9), -7); }
      if (f.st === 'sert' && Math.random() < dt * 40) part('stone', v.x - c, 0.15, v.z - s, rnd(-2, 2), rnd(0.8, 2.6), rnd(-2, 2), 0.35, rnd(0.6, 1.2), -11);
      if (f.st === 'cousu' && Math.random() < dt * 34) part('heal', v.x + rnd(-0.9, 0.9), rnd(0.4, 3), v.z + rnd(-0.9, 0.9), 0, rnd(1, 2.4), 0, rnd(0.4, 0.8), rnd(0.6, 1), 0.4);
      if (f.st === 'recoud') { if (Math.random() < dt * 50) part(Math.random() < 0.5 ? 'heal' : 'blood', v.x + rnd(-1.2, 1.2), rnd(0.5, 3.4), v.z + rnd(-1.2, 1.2), 0, rnd(1, 3), 0, rnd(0.4, 0.9), rnd(0.7, 1.3), 0.3); secousse = Math.max(secousse, 1.5); }
      if (f.st === 'enroule' && Math.random() < dt * 20) part('spark', v.x + c * 1.2, 1.8, v.z + s * 1.2, rnd(-1.5, 1.5), rnd(0, 2), rnd(-1.5, 1.5), 0.3, rnd(0.4, 0.8), -9);
      if (f.st === 'genoux' && Math.random() < dt * 24) part('blood', v.x + rnd(-0.5, 0.5), 1.4, v.z + rnd(-0.5, 0.5), rnd(-1, 1), rnd(0, 1.5), rnd(-1, 1), 0.6, rnd(0.6, 1.2), -9);
    });
    // Traînée du coup de taille : elle balaie l'arc annoncé, plaie exceptée
    if (fauche) {
      fauche.t += dt; if (!balai) { balai = sillage(165); sc.add(balai); }
      const k = Math.min(1, fauche.t / 0.2); balai.visible = fauche.t < 0.32; balai.position.set(fauche.x, 1.5, fauche.z); balai.scale.set(fauche.r / 8.25, 1, -fauche.r / 8.25); balai.rotation.y = -(fauche.a + fauche.o / 2 - fauche.o * k);
      if (fauche.t > 0.32) fauche = null;
    } else if (balai) balai.visible = false;
    // Recollés : deux arcs opposés se remplissent, d'un orange de plus en plus vif, à mesure que des coups viennent des deux côtés
    const jauge = b.co && b.sc === 'toupie' && !mort;
    jauges.forEach((q, i) => { q.visible = !!jauge; if (!jauge) return; const k = b.co[1 + i]; q.position.set(tx(b.sx), 0.07, tz(b.sy)); q.rotation.y = -(b.co[0] + (i ? Math.PI : 0)); q.scale.setScalar(1 + 0.06 * k * Math.sin(t * 14)); jaugeM[i].opacity = 0.18 + 0.75 * k; jaugeM[i].color.setHex(k >= 1 ? 0xfff0b0 : 0xffa028); });
    if (b.sc === 'toupie' || b.sc === 'gronde') { const x = tx(b.x), z = tz(b.y); if (Math.random() < dt * 80) { const a = rnd(0, 6.283), d = 2.9; part(Math.random() < 0.6 ? 'stone' : 'spark', x + Math.cos(a) * d, rnd(0.2, 1.6), z + Math.sin(a) * d, -Math.sin(a) * 6, rnd(0, 2.5), Math.cos(a) * 6, 0.4, rnd(0.6, 1.3), -7); } secousse = Math.max(secousse, b.sc === 'gronde' ? 6 : 2.5); }
    if (b.st === 'execution' && b.sc === 'tire') secousse = Math.max(secousse, 1 + 4 * (1 - b.tm / (b.td || 1)));
    for (const j of E.j) if (j.ln && Math.random() < dt * 14) part('spark', tx(j.x), 0.7, tz(j.y), rnd(-1.5, 1.5), rnd(0, 2), rnd(-1.5, 1.5), 0.3, rnd(0.4, 0.8), -9);
    bL.position.set(n ? mx / n : 0, 4.4, (n ? mz / n : 0) + 0.8); bL.intensity = mort || !n ? 0 : 1.2 + furie * 0.5; bL.color.setHex(0xff9040).lerp(ROUGE, furie * 0.4);
  }

  // ---------- niveau 7 : le puits ----------
  const AR7 = ARENES.puits.gouffre;
  // La cage à feu est tombée sur le Rampant : elle reste sur son dos tant qu'il est sonné
  let CL = false; const cloue = () => CL;
  let rampant = null; const saisies = [], boucheR = new T3.Vector3();
  /** Des mains sortent du sol et se referment sur lui */
  function saisir(x, y) { const m = creerMains(); m.gp.position.set(tx(x), 0, tz(y)); m.t = 0; sc.add(m.gp); saisies.push(m); if (saisies.length > 6) sc.remove(saisies.shift().gp); }
  function imageRampant(t, dt, q, E) {
    const prise = q.ti && E.j.find(j => j.id === q.ti[0]), b = { ...q, cl: cloue(), pr: q.pr && [tx(q.pr[0]), tz(q.pr[1]), q.pr[2]], ma: q.ma && [tx(q.ma[0]), tz(q.ma[1]), q.ma[2]], mx: tx(q.tx), mz: tz(q.ty), pj: prise ? { x: tx(prise.x), z: tz(prise.y) } : null };
    if (!rampant) { rampant = creerRampant(); sc.add(rampant.gp); }
    const K = rampant, x = tx(b.x), z = tz(b.y), mort = b.d > 0;
    K.gp.visible = (!mort || b.d > 0.15) && (mort || b.st !== 'plafond' && b.st !== 'abime');
    K.maj(dt * (mort ? 1 : b.ra || 1), b, x, z);
    K.peau.emissive.setHex(b.hu ? 0x503028 : b.ra && !mort ? 0x4a2a80 : b.le ? 0x203860 : 0);
    const plein = !mort && b.ve !== undefined;
    bL.position.set(x, 3.4, z + 0.6); bL.color.setHex(0xff8a30); bL.distance = plein ? 14 : 9; bL.intensity = plein ? 2.6 + 0.4 * Math.sin(t * 9) : 0;
    if (b.nu && !mort) { bL.intensity = 1.5 + 0.3 * Math.sin(t * 6); bL.distance = 8; }
    if (mort) return;
    if (b.st === 'abime') return;
    if ((b.st === 'pend' || b.st === 'remonte') && Math.random() < dt * 26) { const [px, pz] = b.pr || [x, z]; part('stone', px + rnd(-1, 1), rnd(-0.6, 0), pz + rnd(-1, 1), rnd(-0.6, 0.6), rnd(-1, 1), rnd(-0.6, 0.6), rnd(0.6, 1.1), rnd(0.5, 1.2), -14); }
    if (b.st === 'plafond') {      // il est là-haut : de la poussière et des gravats tombent là où il va s'abattre
      const zo = annonces.get('b'); if (zo) { secousse = Math.max(secousse, 2.5); const R = zo.userData.anneau.scale.x; for (let i = Math.min(4, dt * 150 | 0) + 1; i > 0; i--) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * R * 0.8; part(i % 2 ? 'sable' : 'stone', b.mx + Math.cos(a) * d, rnd(5, 9), b.mz + Math.sin(a) * d, 0, rnd(-9, -5), 0, rnd(0.6, 1), rnd(0.5, 1.2), -6); } }
      return;
    }
    if (b.st === 'monte' && Math.random() < dt * 40) part('stone', x + rnd(-1, 1), (b.z || 0) / U + rnd(0, 2), z + rnd(-1, 1), rnd(-1, 1), rnd(-2, 1), rnd(-1, 1), rnd(0.5, 0.9), rnd(0.6, 1.3), -12);
    if ((b.st === 'contracte' || b.st === 'retourne') && Math.random() < dt * 40) { K.bouche(boucheR); part('ember', boucheR.x, boucheR.y, boucheR.z, rnd(-1, 1), rnd(0.5, 2.5), rnd(-1, 1), rnd(0.4, 0.8), rnd(0.35, 0.7), 0); }
    if (b.st === 'envers' && Math.random() < dt * 90) part(Math.random() < 0.6 ? 'stone' : 'ember', x + rnd(-1.2, 1.2), rnd(0.1, 0.8), z + rnd(-1.2, 1.2), rnd(-2, 2), rnd(1, 4), rnd(-2, 2), rnd(0.3, 0.7), rnd(0.6, 1.4), -11);
    if (plein && Math.random() < dt * 16) part('ember', x + rnd(-0.7, 0.7), rnd(2.6, 3.6), z + rnd(-0.7, 0.7), rnd(-0.5, 0.5), rnd(1, 2.5), rnd(-0.5, 0.5), rnd(0.4, 0.9), rnd(0.35, 0.7), 0.5);
    const c = Math.cos(b.f), s = Math.sin(b.f);
    if (b.st === 'souffle') {      // le vent : la poussière file dans le cône annoncé
      K.bouche(boucheR); secousse = Math.max(secousse, 3);
      for (let i = Math.min(8, dt * 260 | 0) + 1; i > 0; i--) { const q = b.f + rnd(-0.42, 0.42), v = rnd(13, 24), d = rnd(0, 11); part(i % 3 ? 'sable' : 'soie', boucheR.x + Math.cos(q) * d, rnd(0.2, 2), boucheR.z + Math.sin(q) * d, Math.cos(q) * v, rnd(-0.6, 1.2), Math.sin(q) * v, rnd(0.2, 0.45), rnd(0.4, 1), 0); }
    }
    if (b.st === 'inspire') { K.bouche(boucheR); for (let i = Math.random() < dt * 90 ? 2 : 0; i > 0; i--) { const q = b.f + rnd(-0.5, 0.5), d = rnd(2.5, 7), v = d / 0.45; part('sable', boucheR.x + Math.cos(q) * d, rnd(0.3, 2.2), boucheR.z + Math.sin(q) * d, -Math.cos(q) * v, 0.4, -Math.sin(q) * v, 0.42, rnd(0.4, 0.9), 0); } }
    if ((b.st === 'sonne' || b.st === 'vide' || b.st === 'etourdi') && Math.random() < dt * 40) { const q = t * 7 + (Math.random() * 3 | 0) * 2.094; part('gold', x + c * 2.4 + Math.cos(q) * 1.1, 3.2, z + s * 2.4 + Math.sin(q) * 1.1, 0, 0, 0, 0.35, 0.95, 0); }
    if (b.st === 'vide' && Math.random() < dt * 30) part('fumee', x + c * 2.8 + rnd(-0.3, 0.3), 1.6, z + s * 2.8 + rnd(-0.3, 0.3), c * 0.6, rnd(0.8, 2), s * 0.6, rnd(0.6, 1.2), rnd(0.8, 1.6), 0.3);
  }
  // Niveau 8 : le Mangeur d'astres et tout ce qui vole
  const mainV = new T3.Vector3(); let mordait = false;
  function imageMangeur(t, dt, b, E, moi) {
    if (!mangeur) { mangeur = creerMangeur(); astres = creerAstres(); sc.add(mangeur.gp, astres.gp); }
    astres.maj(t, dt, b, E.tirs || [], E.j.find(j => j.id === moi && j.e === 'ok'), part);
    for (const s of E.perdus || []) { const X = tx(s.x), Z = tz(s.y); for (let i = 0; i < 2; i++) part(MATIERE_TIR[s.k], X, 0.6, Z, rnd(-1.5, 1.5), rnd(0.5, 2), rnd(-1.5, 1.5), 0.25, 0.7, -3); }
    if (!b) return;
    const x = tx(b.x), z = tz(b.y), mort = b.d > 0, nova = b.nv !== undefined; mangeur.gp.visible = true; mangeur.maj(dt * (mort ? 1 : b.ra || 1), b, x, z, t);
    bL.position.set(x, 4.5, z + 1.4); bL.color.setHex(nova ? 0xff9a40 : b.nx || b.bo ? 0xffb050 : 0x8a70ff); bL.distance = nova ? 34 : b.bo ? 16 : 11; bL.intensity = mort ? 0 : nova ? 3.2 + 0.4 * Math.sin(t * 13) : b.bo ? 3 : b.nx ? 2.2 : b.st === 'effondre' || b.st === 'epuise' ? 0.8 : 1.5;
    if (mort) { if (b.d > 0.2 && Math.random() < dt * 70) part(Math.random() < 0.5 ? 'gold' : 'magic', x + rnd(-1.5, 1.5), rnd(0.5, 6), z + rnd(-1.5, 1.5), rnd(-1, 1), rnd(1, 4), rnd(-1, 1), rnd(0.6, 1.2), rnd(0.7, 1.4), 0); return; }
    if (b.nx && Math.random() < dt * 30) part('gold', x + rnd(-0.6, 0.6), rnd(2.6, 4), z + rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(0.6, 2), rnd(-0.6, 0.6), rnd(0.4, 0.8), rnd(0.5, 0.9), 0);
    const mord = b.st === 'mord'; if (mordait && !mord && !mort) mangeur.frapper(); mordait = mord;
    if (b.st === 'inspire' || b.st === 'gueule') {      // tout file vers son ventre
      const n = Math.min(9, dt * (b.st === 'gueule' ? 300 : 110) | 0) + 1; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), d = rnd(4, 14), v = d / 0.5; part(i % 3 ? 'ember' : 'gold', x + Math.cos(a) * d, rnd(0.3, 2), z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * v * 0.35, rnd(2, 4.5), -Math.sin(a) * v + Math.cos(a) * v * 0.35, 0.42, rnd(0.6, 1.1), 0); }
      if (b.st === 'gueule') secousse = Math.max(secousse, 2.5);
    }
    if (b.mn) { secousse = Math.max(secousse, 1.5); for (let i = 0; i < 4; i++) if (Math.random() < dt * 30) { mangeur.main(i, mainV); part('spark', mainV.x, mainV.y, mainV.z, rnd(-2, 2), rnd(-1, 2), rnd(-2, 2), 0.25, 0.8, -4); } }
    if (b.st === 'aligne' && Math.random() < dt * 60) { const a = rnd(0, 6.283), d = rnd(1.5, 4); part('gold', x + Math.cos(a) * d, 5.5 + rnd(-1, 1), z + Math.sin(a) * d, -Math.cos(a) * d * 2, 0.5, -Math.sin(a) * d * 2, 0.45, 0.9, 0); }
    if (b.st === 'rayon') { secousse = Math.max(secousse, 3); for (let i = Math.min(6, dt * 200 | 0) + 1; i > 0; i--) { const a = b.ry ? b.ry[0] + rnd(-0.5, 0.5) : b.f, d = rnd(2, 15); part('feu', x + Math.cos(a) * d, 0.2, z + Math.sin(a) * d, Math.cos(a) * 5, rnd(1, 4), Math.sin(a) * 5, rnd(0.2, 0.5), rnd(0.7, 1.4), -3); } }
    if (b.st === 'avaleTout') { secousse = Math.max(secousse, 4); for (let i = Math.min(8, dt * 240 | 0) + 1; i > 0; i--) { const a = rnd(0, 6.283), d = rnd(6, 17), v = d / 0.55; part(['magic', 'gold', 'givre'][i % 3], x + Math.cos(a) * d, rnd(0.3, 5), z + Math.sin(a) * d, -Math.cos(a) * v, rnd(1, 4), -Math.sin(a) * v, 0.5, rnd(0.8, 1.5), 0); } }
    if (nova) { secousse = Math.max(secousse, 1.2); if (Math.random() < dt * 60) { const a = rnd(0, 6.283); part('feu', x + Math.cos(a) * rnd(0.5, 3), rnd(0.2, 5), z + Math.sin(a) * rnd(0.5, 3), Math.cos(a) * 2, rnd(2, 5), Math.sin(a) * 2, rnd(0.4, 0.9), rnd(0.9, 1.9), 0.5); } }
    if ((b.st === 'effondre' || b.st === 'epuise') && Math.random() < dt * 30) part(Math.random() < 0.5 ? 'fumee' : 'ember', x + rnd(-1.4, 1.4), rnd(0.3, 2.5), z + rnd(-1.4, 1.4), rnd(-0.3, 0.3), rnd(0.8, 2), rnd(-0.3, 0.3), rnd(0.7, 1.4), rnd(0.8, 1.7), 0.3);
  }
  // La torche, les braseros, et tout ce qui éclaire : sans source, il ne reste que le noir
  function imagePuits(t, dt, E, moi) {
    const D = decors.puits, q = E.pu, T = D.torche;
    CL = !!E.b && E.b.st === 'sonne' && q?.c[0] === 2 && Math.hypot(E.b.x - ARENES.puits.cage.x, E.b.y - ARENES.puits.cage.y) < 90;
    D.vivre(dt, t, E.ca || 0, q, CL ? [tx(E.b.x), tz(E.b.y)] : null, (x, z) => { if (Math.random() < dt * 40) part('stone', x, rnd(0, 0.4), z + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(0.5, 2), rnd(-0.8, 0.8), rnd(0.4, 0.8), rnd(0.5, 1.2), -9); });
    T.g.visible = false;
    if (fauche) {      // traînée du revers, dans le sens du bras
      fauche.t += dt; if (!balai) { balai = sillage(165); sc.add(balai); }
      const k = Math.min(1, fauche.t / 0.18), s = fauche.s || 1; balai.visible = fauche.t < 0.3; balai.position.set(fauche.x, 1.3, fauche.z); balai.scale.set(fauche.r / 8.25, 1, -s * fauche.r / 8.25); balai.rotation.y = -(fauche.a + s * (fauche.o / 2 - fauche.o * k));
      if (fauche.t > 0.3) fauche = null;
    } else if (balai) balai.visible = false;
    for (let i = saisies.length - 1; i >= 0; i--) { const m = saisies[i]; m.t += dt; m.maj(m.t); if (m.t > 1.1) { sc.remove(m.gp); saisies.splice(i, 1); } }
    const vac = 1 + 0.035 * Math.sin(t * 11) + 0.025 * Math.sin(t * 23.7), lampe = archers.get(moi)?.L;
    if (lampe) lampe.intensity = 0;
    if (q) {
      const [x, y, feu, par, souf] = q.t, j = par && E.j.find(o => o.id === par), g = j?.gt?.[1] ?? (E.j.find(o => o.gt?.[0] === 'prend')?.gt[1] || 0);
      if (feu === 3) {      // sous la main du Rampant : un peu de lueur filtre entre ses doigts, davantage à mesure qu'elle cède
        const k = 1 - (E.b?.ma?.[2] ?? 1), px = tx(x), pz = tz(y); noir.source(px, pz, (1.9 + 1.3 * k) * vac, 0.62 + 0.3 * k + 0.08 * Math.sin(t * 13));
        if (Math.random() < dt * (10 + 30 * k)) { const a = rnd(0, 6.283); part('ember', px + Math.cos(a) * 0.7, 0.25, pz + Math.sin(a) * 0.7, Math.cos(a) * rnd(0.5, 2), rnd(0.6, 1.8), Math.sin(a) * rnd(0.5, 2), rnd(0.3, 0.7), rnd(0.3, 0.55), -2); }
        if (lampe) { lampe.position.set(px, 0.7, pz); lampe.color.setHex(0xff7020); lampe.distance = 5; lampe.intensity = 2 + 2 * k; }
      } else if (feu < 2) {
        T.g.visible = true;
        if (j) {      // dans sa main gauche ; il la baisse devant lui pour la poser
          const c = Math.cos(j.a), s = Math.sin(j.a), k = j.gt?.[0] === 'pose' ? g * g : 0, roule = j.ro > 0;
          T.g.position.set(tx(j.x) + (c * 0.35 + s * 0.42) * (1 - k) + c * 1.3 * k, (roule ? 0.9 : 1.9 + (j.mv ? 0.05 * Math.sin(t * 14) : 0)) * (1 - k) + 0.95 * k + (j.px !== undefined ? archers.get(j.id)?.gp.position.y || 0 : 0), tz(j.y) + (s * 0.35 - c * 0.42) * (1 - k) + s * 1.3 * k); T.g.rotation.set(0, 0, 0);
        } else { T.g.position.set(tx(x), 0.95, tz(y)); T.g.rotation.set(0.1, 0, 0.12); }
        T.flamme.visible = feu === 1; T.braise.visible = true; const p = T.g.position, b = E.b;
        if (feu === 1) {
          T.flamme.vaciller(t); T.flamme.scale.setScalar((1.15 - 0.6 * souf) * vac);
          const v = b && souf > 0 ? 1.25 * souf : 0, w = b ? b.f : 0; T.flamme.rotation.set(Math.sin(w) * v, 0, -Math.cos(w) * v);
          if (Math.random() < dt * 9) part('ember', p.x + rnd(-0.1, 0.1), p.y + 0.7, p.z + rnd(-0.1, 0.1), rnd(-0.4, 0.4), rnd(1, 2.2), rnd(-0.4, 0.4), rnd(0.5, 1), rnd(0.25, 0.45), 0.4);
          noir.source(p.x, p.z, q.r[0] / U * vac * (1 - 0.45 * souf), 1);
          if (lampe) { lampe.position.set(p.x, p.y + 1.5, p.z); lampe.color.setHex(0xffa050); lampe.distance = 15; lampe.intensity = 2.5 * vac * (1 - 0.6 * souf); }
        } else {
          noir.source(p.x, p.z, 0.9, 0.55 + 0.15 * Math.sin(t * 5));
          if (Math.random() < dt * 5) part('fumee', p.x, p.y + 0.4, p.z, rnd(-0.1, 0.1), rnd(0.5, 1), rnd(-0.1, 0.1), rnd(0.7, 1.2), rnd(0.5, 0.9), 0);
        }
      } else if (feu === 2 && E.b && !(E.b.d > 0)) noir.source(tx(E.b.x), tz(E.b.y), q.r[2] / U * vac, 1);
      if (E.b?.nu && !(E.b.d > 0)) noir.source(tx(E.b.x), tz(E.b.y), q.r[4] / U * vac, 0.9);
      for (const z of E.n || []) if (z.k === 'braise') { if (z.v > 0) { const k = 1 - z.v / (z.vt || 1); noir.source(tx(z.sx + (z.x - z.sx) * k), tz(z.sy + (z.y - z.sy) * k), 2, 0.7); } else { const f = Math.min(1, z.t / 0.9, (z.tt - z.t) / 0.2 + 0.2); noir.source(tx(z.x), tz(z.y), q.r[3] / U * (0.6 + 0.4 * f) * vac, 0.9 * f); } }
      const L = [...torches.map(o => o.L), ...(arene ? arene.braz : [])], feux = [], K = D.cage();
      if (K.k > 0.02) {      // la cage à terre : un grand feu
        const v = 1 + 0.04 * Math.sin(t * 8) + 0.03 * Math.sin(t * 21); feux.push([K.x, K.z, 2.9 * K.k * v, 19]); noir.source(K.x, K.z, q.r[5] / U * (0.4 + 0.6 * K.k) * v, Math.min(1, K.k * 1.5));
        for (let i = Math.random() < dt * 40 ? 2 : 0; i > 0; i--) part(i % 2 ? 'ember' : 'feu', K.x + rnd(-1.3, 1.3), rnd(0.5, 2.4), K.z + rnd(-1.1, 1.1), rnd(-0.5, 0.5), rnd(1.5, 4), rnd(-0.5, 0.5), rnd(0.5, 1.2), rnd(0.5, 1.1), 0.5);
      } else if (K.pend && Math.random() < dt * 5) part('ember', K.x + rnd(-0.7, 0.7), K.y, K.z + rnd(-0.7, 0.7), rnd(-0.15, 0.15), -1, rnd(-0.15, 0.15), 1.5, rnd(0.3, 0.55), -3);      // des braises en tombent : on sait où elle pend
      D.braseros.forEach((b, i) => {
        const v = 1 + 0.04 * Math.sin(t * 9 + i * 2) + 0.03 * Math.sin(t * 19 + i); if (b.k > 0.02) feux.push([b.x, b.z, 2.1 * b.k * v, 13]);
        noir.source(b.x, b.z, q.r[1] / U * b.k * v, Math.min(1, b.k * 1.6));
        if (b.k > 0.1 && Math.random() < dt * 7) part('ember', b.x + rnd(-0.3, 0.3), 2.2, b.z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.8, 2), rnd(-0.3, 0.3), rnd(0.6, 1.2), rnd(0.3, 0.55), 0.4);
      });
      feux.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cz) - Math.hypot(b[0] - cx, b[1] - cz));
      for (let i = 0; i < 6; i++) if (L[i]) { const f = feux[i]; L[i].intensity = f ? f[2] : 0; if (f) { L[i].position.set(f[0], 3, f[1]); L[i].distance = f[3]; } }
      // Les deux premières boules de feu éclairent vraiment le décor
      const boules = E.f.filter(f => f.k === 'b' || f.k === 'l'); for (const i of [6, 7]) if (L[i]) { const f = boules[i - 6]; L[i].intensity = f ? 1.7 : 0; L[i].distance = 7; if (f) L[i].position.set(tx(f.x), 1.6, tz(f.y)); }
    }
    for (const f of E.f) if (f.k === 'b') noir.source(tx(f.x), tz(f.y), 3.4, 0.95); else if (f.k === 'l') noir.source(tx(f.x), tz(f.y), 2.4, 0.8);
    for (const d of E.di || []) noir.source(tx(d.x), tz(d.y), 1.5, 0.6);      // la petite flamme du diablotin
    for (const j of E.j) if (j.lu !== undefined) noir.source(tx(j.x), tz(j.y), 1.9, 0.7);
    for (const f of flashes) noir.source(tx(f.x), tz(f.y), 5.2, Math.min(1, f.l * 5));      // explosions, éclairs, parades parfaites
    for (const z of E.z) if ((z.k === 's' || z.k === 'd') && z.d <= 0) noir.source(tx(z.x), tz(z.y), z.r / U * 1.15, 0.7);
    for (const o of meteores.values()) noir.source(o.roche.position.x, o.roche.position.z, 3.5, 0.9);
    for (const j of E.j) {
      if (j.e !== 'ok') continue;
      if (j.p === 'paladin') noir.source(tx(j.x) + Math.cos(j.a + 0.9) * 0.6, tz(j.y) + Math.sin(j.a + 0.9) * 0.6, 1.25, 0.5 + 0.08 * Math.sin(t * 3));
    }
    for (const m of E.b && !(E.b.d > 0) ? [E.b, ...E.m] : E.m) if (m.fe) noir.source(tx(m.x), tz(m.y), m === E.b ? 2.6 : 1.7, 0.6);
    for (const f of E.f) if (f.k === 'f' || f.k === 'r') noir.source(tx(f.x), tz(f.y), 1.75, 0.7); else if (f.k === 'd') noir.source(tx(f.x), tz(f.y), 1, 0.5);
  }
  /** Peut-on voir ce point du jeu ? Toujours vrai hors du puits */
  const visible = (x, y) => noir.clarte(tx(x), tz(y)) > 0.12;

  // Projectiles du niveau 3 et zones annoncées
  function imageTraits(t, dt, E) {
    const vz = new Set(), va = new Set();
    for (const z of E.an || []) { vz.add(z.id); tracerZone(z); }
    for (const [id, o] of annonces) if (!vz.has(id)) oterZone(id, o);
    for (const a of E.tr || []) {
      va.add(a.id); const o = trait(a); o.rotation.y = -a.a;
      if (a.k === 'lasso' || a.k === 'croc') continue;
      if (areneId === 'bibliotheque') {
        o.position.set(tx(a.x), 1.3, tz(a.y));
        if (o.userData.pivot) o.userData.pivot.rotation.y = t * 17;
        if (a.k === 'mot') o.children[0].rotation.x = t * 9;
        if (Math.random() < dt * (a.k === 'mot' ? 22 : 55)) part(Math.random() < 0.4 ? 'encre' : 'magic', o.position.x + rnd(-0.2, 0.2), 1.3 + rnd(-0.2, 0.2), o.position.z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(-0.2, 0.6), rnd(-0.4, 0.4), rnd(0.2, 0.4), rnd(0.4, 0.9), -1);
        continue;
      }
      if (a.k === 'hache') { o.position.set(tx(a.x), 1.35, tz(a.y)); o.rotation.y = -t * 21; if (Math.random() < dt * 50) sable(o.position.x, o.position.z, 1, 1); continue; }
      if (a.k === 'filet') { o.position.set(tx(a.x), 1.5, tz(a.y)); o.userData.t = (o.userData.t || 0) + dt; o.children[0].rotation.y = t * 9; o.scale.setScalar(Math.min(1.15, 0.35 + o.userData.t * 2.6)); }
      else { o.position.set(tx(a.x), 1.35, tz(a.y)); if (Math.random() < dt * 40) part('spark', o.position.x, 1.35, o.position.z, rnd(-0.4, 0.4), rnd(-0.2, 0.6), rnd(-0.4, 0.4), 0.25, 0.5, -2); }
    }
    for (const [id, o] of traits) if (!va.has(id)) { sc.remove(o); traits.delete(id); }
  }

  // Engloutisseuse : renvoie la zone à annoncer au sol, là où elle va surgir
  function imagePieuvre(t, dt, b, surface) {
    if (!pieuvre) { pieuvre = creerPieuvre(); sc.add(pieuvre.gp); }
    const mort = b.d > 0, x = tx(b.x), z = tz(b.y), av = Math.min(1, Math.max(0, 1 - b.tm / (b.td > 0 ? b.td : 1))), vue = Math.max(0, 1 - b.z / 60);
    pieuvre.maj(dt * (mort ? 1 : b.ra || 1), t, b, x, z, surface, av, mort ? 0 : furie);
    bL.position.set(x + 1.5, 6.2, z + 2.5); bL.intensity = mort ? 0 : (1.25 + furie * 0.6) * vue; bL.color.setHex(0xffb48a).lerp(ROUGE, furie * 0.7);
    // Bouillonnement au-dessus d'elle quand elle est sous l'eau
    if (!mort && b.z > 20) for (let i = Math.random() < dt * 60 ? 2 : 0; i > 0; i--) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * 3.2; part('eau', x + Math.cos(a) * d, surface, z + Math.sin(a) * d, 0, rnd(1, 3.5), 0, rnd(0.3, 0.7), rnd(0.5, 1.2), -7); }
    if (!mort && b.st === 'encre') { if (Math.random() < dt * 40) part('encre', x + Math.cos(b.f) * 2.6 + rnd(-0.4, 0.4), 1.1, z + Math.sin(b.f) * 2.6 + rnd(-0.4, 0.4), 0, rnd(-1, 1), 0, 0.4, rnd(0.8, 1.5), -5); }
    if (!mort && b.st === 'sous') { secousse = Math.max(secousse, 2 + av * 3); return { x: b.x, y: b.y, r: b.ar, k: av }; }
    return null;
  }
  // Tentacules d'attaque, avec leur annonce au sol, et boules d'encre en vol
  function imageTentacules(t, dt, E, surface) {
    const vt = new Set(), ralenti = E.b && E.b.ra || 1;
    for (const T of E.te || []) {
      vt.add(T.id); let o = tentacules.get(T.id);
      if (!o) { o = { T: creerTentacule(), an: annonce(), ec: new T3.Mesh(remousG, remousM) }; sc.add(o.T.m, o.an, o.ec); tentacules.set(T.id, o); }
      const x = tx(T.x), z = tz(T.y), av = Math.min(1, Math.max(0, 1 - T.t / (T.td || 1))), p = T.j && E.j.find(j => j.id === T.j);
      o.T.maj(dt * ralenti, t, T, x, z, surface, p ? { x: tx(p.x), y: hautSol(p.x, p.y), z: tz(p.y) } : null, furie);
      tracerAnnonce(o.an, T, av);
      o.ec.visible = T.k !== 'balaye'; o.ec.position.set(x, surface + 0.04, z); o.ec.rotation.y = t * 2; o.ec.scale.setScalar((T.k === 'frappe' ? 1.75 : 1) * (1 + 0.1 * Math.sin(t * 8 + T.id)));
      if (T.k === 'etreinte' && T.st === 'remous') for (let i = Math.random() < dt * 45 ? 2 : 0; i > 0; i--) { const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * T.la / U; part('eau', x + Math.cos(a) * d, 0, z + Math.sin(a) * d, 0, rnd(1, 3), 0, rnd(0.3, 0.6), rnd(0.5, 1), -7); }
      if (T.k === 'balaye' && T.st === 'tourne' && Math.random() < dt * 90) { const d = rnd(0.35, 1) * T.l / U; part('eau', x + Math.cos(T.a) * d, 0.2, z + Math.sin(T.a) * d, -Math.sin(T.a) * T.s * rnd(2, 6), rnd(1, 4), Math.cos(T.a) * T.s * rnd(2, 6), rnd(0.3, 0.7), rnd(0.7, 1.4), -13); }
      if (T.st === 'leve' && Math.random() < dt * 14) part('eau', x + rnd(-0.6, 0.6), rnd(0.5, 4), z + rnd(-0.6, 0.6), 0, -1, 0, 0.6, rnd(0.4, 0.8), -9);
    }
    for (const [id, o] of tentacules) if (!vt.has(id)) oterTentacule(id, o);
    const ve = new Set();
    for (const e of E.en || []) {
      ve.add(e.id); let o = encres.get(e.id);
      if (!o) { o = mesh(boulG, encreM); o.scale.set(0.6, 0.46, 0.46); sc.add(o); encres.set(e.id, o); }
      o.position.set(tx(e.x), 1.1, tz(e.y)); o.rotation.y = -e.a; o.rotation.x = t * 5;
      if (Math.random() < dt * 60) part('encre', o.position.x + rnd(-0.2, 0.2), 1.1 + rnd(-0.2, 0.2), o.position.z + rnd(-0.2, 0.2), rnd(-0.4, 0.4), rnd(-0.6, 0.4), rnd(-0.4, 0.4), rnd(0.25, 0.5), rnd(0.8, 1.5), -4);
    }
    for (const [id, o] of encres) if (!ve.has(id)) { sc.remove(o); encres.delete(id); }
  }

  // Coût de la dernière image : appels de dessin, triangles, géométries/textures en mémoire GPU
  const infos = () => ({ appels: r.info.render.calls, triangles: r.info.render.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures, programmes: r.info.programs.length });

  // Animation locale immédiate du tir (le joueur local n'attend pas le serveur pour voir son geste)
  function tirLocal(id, melee) { const a = archers.get(id); if (melee) coupDeHache(a, melee.portee, melee.angle); else gesteTir(a); }

  // Position écran (px CSS) d'un point du monde, pour les noms au-dessus des têtes
  function versEcran(x, y, h = 2.6) {
    proj.set(tx(x), h, tz(y)).project(cam);
    return { x: (proj.x + 1) / 2 * scene3d.clientWidth, y: (1 - proj.y) / 2 * scene3d.clientHeight, ok: proj.z < 1 };
  }
  function versMonde(sx, sy) {
    v2.set(sx / scene3d.clientWidth * 2 - 1, -(sy / scene3d.clientHeight) * 2 + 1); rc.setFromCamera(v2, cam);
    if (!rc.ray.intersectPlane(plan, pt)) return null; return { x: pt.x * U + W / 2, y: pt.z * U + H / 2 };
  }
  taille();
  return { image, evenement, vider, versMonde, versEcran, visible, tirLocal, teleport, chargement, infos, el: r.domElement, recentrer: () => { premier = true; },
    compte: () => ({ debout: squelettes.size + petites.size, corps: cadavres.length + mortes.length }) };      // pour les essais automatisés
}
