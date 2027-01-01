// Tout ce qui vole au niveau 8, sauf le boss : les tirs, ses planètes, la ceinture de rochers, le trou noir, les constellations, le rayon de l'alignement, et les comètes qui tournent autour de la salle.
// Un tir se lit en un coup d'œil : cœur blanc, disque de couleur vive, bord sombre. Seuls les violets, qu'une parade parfaite renvoie, sont des losanges.
// Les tirs et la zone de collision du joueur (son cœur) sont dessinés par-dessus tout le reste, à la même hauteur : si les deux dessins se touchent, le joueur est touché.
// Le cœur ne doit jamais ressembler à un tir : un petit point blanc cerné de noir (le bord du noir est la limite exacte), sans lueur, montré au seul joueur concerné et seulement quand un tir approche.
import { T3, Corps, astre, halo, graine, couleur, bruit, matieres, RIEN, TOUR } from './astral.js';
import { W, H, ARENES, TIRS } from '/shared/arene.js';

const U = 20, tx = x => (x - W / 2) / U, tz = y => (y - H / 2) / U, HAUT = 0.55, MAX = 620;
const O = ARENES.observatoire.ovale, OX = tx(O.x), OZ = tz(O.y), R = O.a / U;
// Même ordre que TIR dans server/astres.js : braise, givre, or, violet, étoile, rendu au boss
const TEINTES = [0xff5418, 0x3fa4ff, 0xffc21e, 0x9a48ff, 0xff4a78, 0x5cffa0].map(h => new T3.Color(h)), BLANC = new T3.Color(0xffffff);
export const MATIERE_TIR = ['feu', 'givre', 'gold', 'magic', 'red', 'heal'];      // éclats d'un tir qui disparaît (rendu.js)
/** Un tir s tout près de q, ou qui file vers lui et l'atteint bientôt : c'est alors que le joueur voit son cœur */
const menace = (s, q) => { const dx = q.x - s.px, dy = q.y - s.py, d = Math.hypot(dx, dy), v = Math.hypot(s.vx, s.vy); return s.k !== 5 && (d < 38 || d < 45 + v * 0.35 && dx * s.vx + dy * s.vy > 0.9 * d * v); };
const NOMS = { braise: 'braise', givre: 'givre', or: 'annelee', lune: 'lune' };

/** Disques tournés vers la caméra, tous dessinés en un seul appel. Forme : 0 rond, 1 losange, 2 cœur du joueur, dont la teinte donne l'opacité (rouge) */
function creerDisques() {
  const m = new T3.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor,
    vertexShader: `varying vec2 vP; varying vec3 vC; varying float vF;
      void main() { vP = position.xy * 2.6; vC = instanceColor; vF = instanceMatrix[1][0]; vec4 c = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0); c.xy += position.xy * 2.6 * instanceMatrix[0][0]; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vC; varying float vF;
      void main() {
        float rond = length(vP), d = vF > 0.5 && vF < 1.5 ? (abs(vP.x) + abs(vP.y)) * 0.8 : rond;
        float plein = 1.0 - smoothstep(0.94, 1.06, d), coeur = 1.0 - smoothstep(0.42, 0.6, d), bord = smoothstep(0.78, 0.92, d);
        float lueur = pow(max(0.0, 1.0 - rond / 2.5), 2.2) * 0.75;
        vec3 c = mix(mix(vC, vec3(1.0), coeur), vC * 0.28, bord);
        if (vF > 1.5) { plein *= vC.r; c = mix(vec3(1.0), vec3(0.02, 0.02, 0.06), smoothstep(0.52, 0.66, d)); lueur = 0.0; }
        gl_FragColor = vec4(c * plein + vC * lueur * (1.0 - plein), plein);
      }` });
  const o = new T3.InstancedMesh(new T3.PlaneGeometry(2, 2), m, MAX); o.setColorAt(0, BLANC); o.frustumCulled = false; o.renderOrder = 30; o.count = 0;
  const M = o.instanceMatrix.array; let n = 0;
  return { o, debut() { n = 0; }, mettre(x, y, z, r, forme, teinte) { if (n >= MAX) return; M.fill(0, n * 16, n * 16 + 16); M[n * 16] = r; M[n * 16 + 4] = forme; M[n * 16 + 12] = x; M[n * 16 + 13] = y; M[n * 16 + 14] = z; M[n * 16 + 15] = 1; o.setColorAt(n++, teinte); },
    fin() { o.count = n; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } };
}

const sol = (o, y, x = OX, z = OZ) => { o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); return o; };
const lumineux = (teinte, opacity, o = {}) => new T3.MeshBasicMaterial({ color: couleur(teinte), transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, blending: T3.AdditiveBlending, side: T3.DoubleSide, ...o });

/** Le rayon de l'alignement, posé au sol. L'ombre des planètes est calculée point par point, avec la même règle que le serveur (aLombre) */
function creerRayon() {
  const u = { angle: { value: 0 }, demi: { value: 0.6 }, allume: { value: 0 }, t: { value: 0 }, c: { value: new T3.Vector2() }, pl: { value: Array.from({ length: 4 }, () => new T3.Vector4()) } };
  const o = new T3.Mesh(new T3.CircleGeometry(R + 0.2, 64), new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec2 vP; uniform float angle, demi, allume, t; uniform vec2 c; uniform vec4 pl[4];
      float ecart(float a, float b) { return abs(atan(sin(a - b), cos(a - b))); }
      void main() {
        vec2 p = vP - c; float d = length(p), a = atan(p.y, p.x), e = ecart(a, angle), ombre = 0.0;
        for (int i = 0; i < 4; i++) { if (pl[i].w < 0.5) continue; vec2 q = pl[i].xy - c; float f = length(q); if (d > f) ombre = max(ombre, 1.0 - smoothstep(-0.02, 0.015, ecart(a, atan(q.y, q.x)) - asin(min(1.0, pl[i].z / f)))); }
        float dans = (1.0 - smoothstep(demi - 0.02, demi, e)) * allume * smoothstep(1.2, 2.2, d);
        float vagues = 0.5 + 0.5 * sin(d * 2.2 - t * 26.0 + 2.0 * sin(a * 9.0)), bord = smoothstep(demi * 0.72, demi, e);
        vec3 feu = mix(vec3(1.0, 0.82, 0.38), vec3(1.0, 0.34, 0.08), bord) * (0.72 + 0.28 * vagues);
        float k = dans * (1.0 - ombre) * 0.86;
        vec3 abri = vec3(0.16, 0.5, 1.0) * ombre * (0.3 + 0.35 * dans);      // où se cacher : en bleu, dès l'annonce
        gl_FragColor = vec4(feu * k + abri, k + ombre * dans * 0.35);
      }` })); o.renderOrder = 3;
  return { o, u };
}

/**
 * Le trou noir : une boule d'un noir absolu, à la taille exacte du danger et à la hauteur des tirs, un disque de matière brûlante, et l'arc de lumière qui passe au-dessus.
 * Au sol, l'ombre qui tourne et le cercle montrent jusqu'où il attire.
 */
function creerTrou() {
  const gp = new T3.Group(), u = { t: { value: 0 }, r: { value: 1 }, p: { value: 4.5 }, e: { value: 0 } }, melange = { transparent: true, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, side: T3.DoubleSide };
  const fond = sol(new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ ...melange, uniforms: u, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float t, r, p, e;
      void main() {
        float R = r + p, d = length(vP) * R, a = atan(vP.y, vP.x); if (d > R) discard;
        float k = 1.0 - smoothstep(r, R, d), s = a * 3.0 + 9.0 * log(max(d, 0.01)) + t * 5.0;
        float bras = pow(0.5 + 0.5 * sin(s), 5.0) * (0.55 + 0.45 * sin(a * 2.0 + t * 1.3)), bord = smoothstep(R - 0.09, R - 0.05, d) * (0.45 + 0.55 * step(0.0, sin(a * 24.0 + t * 2.0)));
        vec3 c = vec3(1.0, 0.62, 0.34) * bras * k * 0.55 + vec3(1.0, 0.5, 0.3) * bord * 0.6;
        gl_FragColor = vec4(c, clamp(k * 0.85 + bord * 0.3, 0.0, 1.0)) * e;
      }` })), 0.065, 0, 0); fond.renderOrder = 2;
  const boule = new T3.Mesh(new T3.SphereGeometry(1, 40, 24), new T3.MeshBasicMaterial({ color: 0x000000, fog: false, toneMapped: false })); boule.position.y = HAUT;
  const disque = new T3.Mesh(new T3.RingGeometry(1, 2, 72, 1), new T3.ShaderMaterial({ ...melange, uniforms: u, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float t, e;
      void main() {
        float d = length(vP), a = atan(vP.y, vP.x), k = clamp((d - 1.04) / 0.9, 0.0, 1.0), v = a + t * 3.6 - 4.0 * log(d);
        float grain = 0.6 + 0.2 * sin(v * 3.0) + 0.1 * sin(v * 7.0 + 1.0) + 0.14 * sin(d * 40.0), force = smoothstep(1.02, 1.1, d) * pow(1.0 - k, 1.6) * grain;
        vec3 c = mix(vec3(1.0, 0.97, 0.9), mix(vec3(1.0, 0.66, 0.36), vec3(0.75, 0.16, 0.12), smoothstep(0.3, 1.0, k)), smoothstep(0.0, 0.35, k));
        gl_FragColor = vec4(c * force * 1.7, force * 0.75) * e;
      }` })); disque.position.y = HAUT; disque.renderOrder = 4;
  // L'arc reste face à la caméra : c'est la lumière de l'arrière du disque, courbée par-dessus la boule
  const arc = new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.ShaderMaterial({ ...melange, uniforms: u, vertexShader: 'varying vec2 vP; uniform float r; void main() { vP = position.xy * 1.6; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * 1.6 * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }',
    fragmentShader: `varying vec2 vP; uniform float t, e;
      void main() {
        float d = length(vP), a = atan(vP.y, vP.x), haut = smoothstep(-0.05, 0.25, vP.y);
        float trait = smoothstep(0.985, 1.03, d) * (1.0 - smoothstep(1.06, 1.14, d)), lueur = smoothstep(0.98, 1.06, d) * pow(max(0.0, 1.0 - (d - 1.0) / 0.55), 2.5) * (0.6 + 0.2 * sin(a * 9.0 - t * 7.0));
        vec3 c = vec3(1.0, 0.95, 0.86) * trait * 1.3 + vec3(1.0, 0.6, 0.32) * lueur * 0.9;
        gl_FragColor = vec4(c, trait * 0.8 + lueur * 0.4) * haut * e;
      }` })); arc.position.y = HAUT; arc.renderOrder = 5; arc.frustumCulled = false;
  const corps = new T3.Group(); corps.add(boule, disque, arc); for (const o of corps.children) o.position.y = 0; gp.add(fond, corps); gp.visible = false;
  let e = 0, r = 1, portee = 4.5;      // e : ouverture, de 0 à 1 ; portee : jusqu'où il attire, à partir de son bord
  return {
    gp, get x() { return gp.position.x; }, get z() { return gp.position.z; },
    /** Vrai si ce tir est déjà dans la boule : le serveur ne l'a pas encore dit, mais il ne faut plus le voir */
    cache: s => gp.visible && e > 0.6 && Math.hypot(tx(s.px) - gp.position.x, tz(s.py) - gp.position.z) < r + s.r / U * 0.4,
    /** tn : [x, y, rayon, ouvert, récent, portée]. Sans lui, le trou noir se referme sur place */
    maj(t, dt, tn, part) {
      const lisse = k => 1 - Math.exp(-dt * k), but = !tn ? 0 : tn[3] ? 1 : 0.3; if (!tn && e < 0.02) { e = 0; gp.visible = false; return; }
      if (tn) { portee = tn[5] / U; if (!gp.visible) { r = tn[2] / U; e = 0; } gp.position.set(tx(tn[0]), 0, tz(tn[1])); r += (tn[2] / U - r) * lisse(7); } gp.visible = true;
      e += (but - e) * lisse(tn && !tn[3] ? 2.2 : 10);
      u.t.value = t; u.r.value = r; u.p.value = portee; u.e.value = Math.min(1, e); const g = Math.max(0.001, r * e * (1 + (e < 0.9 ? 0.06 * Math.sin(t * 30) : 0)));
      fond.scale.setScalar(Math.max(0.01, (r + portee) * e)); corps.position.y = HAUT; corps.scale.setScalar(g); disque.rotation.set(-Math.PI / 2 + 0.16 * Math.cos(t * 0.7), 0.16 * Math.sin(t * 0.7), 0);
      if (part && tn) for (let n = Math.random() < dt * (tn[3] ? 45 : 70) ? 1 : 0; n > 0; n--) { const a = Math.random() * TOUR, d = r + 0.6 + Math.random() * portee * 0.8, v = d / 0.5; part(Math.random() < 0.6 ? 'gold' : 'ember', gp.position.x + Math.cos(a) * d, 0.3 + Math.random() * 0.7, gp.position.z + Math.sin(a) * d, -Math.cos(a) * v - Math.sin(a) * v * 0.9, 0, -Math.sin(a) * v + Math.cos(a) * v * 0.9, 0.42, 0.55, 0); }
    },
  };
}

export function creerAstres() {
  const gp = new T3.Group(), disques = creerDisques(), rayon = creerRayon(), trou = creerTrou(), coeur = new T3.Color(0, 0, 0); gp.add(disques.o, sol(rayon.o, 0.07), trou.gp); rayon.o.visible = false;
  // Repère de la pesanteur d'une lune noire : là où les tirs dévient
  const cercleG = new T3.RingGeometry(0.985, 1, 72), planetes = new Map();
  const jaugeG = new T3.RingGeometry(1.35, 1.52, 40), fondJ = lumineux(0x8090c0, 0.22);
  function planete(id, k) {
    let p = planetes.get(id); if (p) return p;
    const g = astre(NOMS[k] || 'braise', 1.1), corps = g.children.find(c => c.isMesh), socle = new T3.Group(), jauge = new T3.Mesh(jaugeG.clone(), lumineux({ braise: 0xff6a30, givre: 0x60b8ff, or: 0xffd050, lune: 0xb070ff }[k], 0.95)), ombre = new T3.Mesh(new T3.CircleGeometry(1, 20), new T3.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.4, depthWrite: false }));
    socle.add(sol(ombre, 0.035, 0, 0), sol(new T3.Mesh(jaugeG, fondJ), 0.05, 0, 0), sol(jauge, 0.06, 0, 0)); jauge.rotation.z = Math.PI / 2;
    const champ = k === 'lune' ? sol(new T3.Mesh(cercleG, lumineux(0x9a50ff, 0.55)), 0.045, 0, 0) : null; if (champ) { champ.scale.setScalar(6.25); socle.add(champ); }
    gp.add(g, socle); p = { id, k, g, corps, socle, jauge, champ, y: 6.2, e: 0.4, choc: 0, tour: 0 }; planetes.set(id, p); return p;
  }
  function oter(p) { gp.remove(p.g, p.socle); p.jauge.geometry.dispose(); planetes.delete(p.id); }
  // Ceinture : rochers fendus de cristal
  const rf = new Corps(18, 0.14); rf.boule([0, 0, 0], 0.72, [1.1, 0.9, 1], (x, y, z) => (bruit(x * 3, y * 3, z * 3) > 0.62 ? 0x8a78d0 : 0x524a70), { bosse: 0.22, detail: 1 }); for (const [x, y, z] of [[0.5, 0.4, 0.2], [-0.4, 0.5, 0.3], [0.1, 0.45, -0.5]]) rf.tige([x * 0.9, y * 0.9, z * 0.9], [x * 1.9, y * 1.9, z * 1.7], 0.15, 0.01, 0xd0b0ff, { cotes: 4 });
  const rochers = new T3.InstancedMesh(rf.finir(), new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, emissive: 0x181030 }), 40); rochers.material.color.setScalar(1.5); rochers.castShadow = true; rochers.frustumCulled = false; rochers.count = 0; gp.add(rochers);
  const _m = new T3.Matrix4(), _q = new T3.Quaternion(), _e = new T3.Euler(), _p = new T3.Vector3(), _s = new T3.Vector3();
  // Constellation : étoiles plantées dans le sol, traits d'or quand ils brûlent
  const etoileG = new T3.OctahedronGeometry(0.34, 0), etoileM = new T3.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false, fog: false }), traitG = new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pas = Array.from({ length: 14 }, () => { const o = new T3.Group(), c = new T3.Mesh(etoileG, etoileM), h = halo(1.3, 0xffc040, 0.75); o.add(c, h); o.visible = false; o.userData = { c, h, v: 0 }; gp.add(o); return o; });
  const feux = Array.from({ length: 16 }, () => { const o = new T3.Group(); for (const [l, t, a, y] of [[1.35, 0xff8a20, 0.55, 0.09], [0.9, 0xffc850, 0.85, 0.1], [0.36, 0xffffff, 1, 0.11]]) { const m = new T3.Mesh(traitG, lumineux(t, a)); m.position.set(0.5, y, 0); m.scale.z = l; m.renderOrder = 4; o.add(m); } o.visible = false; gp.add(o); return o; });
  const filM = new T3.LineBasicMaterial({ color: 0x8aa0ff, transparent: true, opacity: 0.5, fog: false }), fils = new T3.LineSegments(new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(new Float32Array(16 * 6), 3)), filM); fils.frustumCulled = false; fils.visible = false; gp.add(fils);
  // Supernova : le sol brûle à ses pieds
  const brasier = sol(new T3.Mesh(new T3.CircleGeometry(1, 48), lumineux(0xff5a10, 0.5)), 0.08), couronne = sol(new T3.Mesh(new T3.RingGeometry(0.94, 1, 64), lumineux(0xffd070, 0.95)), 0.09); brasier.visible = couronne.visible = false; gp.add(brasier, couronne);

  return {
    gp, trou,
    vider() { trou.gp.visible = false; for (const p of [...planetes.values()]) oter(p); disques.o.count = 0; rochers.count = 0; rayon.o.visible = fils.visible = brasier.visible = couronne.visible = false; for (const o of [...pas, ...feux]) o.visible = false; },
    /** Hauteur et place d'une planète (pour la main qui la vise, les éclats) */
    planete: id => planetes.get(id),
    /** tirs : sortie de Tirs.avancer. moi : { x, y } du joueur de cette page s'il est debout, sinon rien */
    maj(t, dt, b, tirs, moi, part) {
      trou.maj(t, dt, b && !(b.d > 0) && b.tn, part);
      // ---------- tirs, et cœur du joueur à leur approche ----------
      disques.debut();
      for (const s of tirs) { if (trou.cache(s)) continue; const n = Math.min(1, s.age * 9), bat = s.k === 3 ? 1.12 + 0.1 * Math.sin(t * 9 + s.px * 0.05) : 1; disques.mettre(tx(s.px), HAUT, tz(s.py), s.r / U * bat * (1.5 - 0.5 * n) * (0.4 + 0.6 * n), s.k === 3 || s.k === 5 ? 1 : 0, TEINTES[s.k]); }
      const pres = moi && tirs.some(s => menace(s, moi));
      coeur.r += ((pres ? 1 : 0) - coeur.r) * (1 - Math.exp(-dt * (pres ? 16 : 5))); if (moi && coeur.r > 0.02) disques.mettre(tx(moi.x), HAUT, tz(moi.y), TIRS.coeur / U, 2, coeur);
      disques.fin();
      const vif = b && !(b.d > 0), lisse = k => 1 - Math.exp(-dt * k);
      // ---------- planètes ----------
      const vus = new Set();
      for (const [id, k, x, y, v, st, touche] of (vif && b.pl) || []) {
        vus.add(id); const p = planete(id, k), X = tx(x), Z = tz(y), vers = st === 'rentre' || st === 'aspiree', d = Math.hypot(X - tx(b.x), Z - tz(b.y));
        p.y += ((vers ? 1.2 + 2.3 * Math.max(0, 1 - d / 5) : st === 'felee' ? 0.75 : 1.25) - p.y) * lisse(st === 'vole' ? 3.2 : 7); p.e += ((vers ? 0.35 + 0.65 * Math.min(1, d / 5) : 1) - p.e) * lisse(5); p.choc = touche ? 1 : Math.max(0, p.choc - dt * 6);
        p.tour += dt * (st === 'lance' ? 9 : st === 'felee' ? 0 : 0.7);
        p.g.position.set(X + (st === 'felee' ? Math.sin(t * 50) * 0.03 : 0), p.y + Math.sin(t * 2 + id) * 0.07, Z); p.g.scale.setScalar(1.1 * p.e * (1 + p.choc * 0.14)); p.g.rotation.set(st === 'lance' ? p.tour : 0.15, p.tour, k === 'or' ? -0.35 : 0);
        for (const i of [0, 5]) p.corps.material[i].emissive.setHex(p.choc > 0.5 ? 0x808080 : st === 'felee' ? 0x401408 : 0);
        p.corps.material[1].color.setScalar(st === 'felee' ? 0.45 + 0.25 * Math.sin(t * 14) : 1);
        p.socle.position.set(X, 0, Z); p.jauge.geometry.setDrawRange(0, 6 * Math.round(40 * v)); p.socle.children[1].visible = p.jauge.visible = st === 'tourne' || st === 'felee'; if (p.champ) { p.champ.visible = st === 'tourne'; p.champ.scale.setScalar(6.25 + 0.06 * Math.sin(t * 3)); }
        if (st === 'lance' && part && Math.random() < dt * 60) part('feu', X + (Math.random() - 0.5), 1 + Math.random(), Z + (Math.random() - 0.5), 0, 1, 0, 0.45, 1.1, 0);
        if (st === 'felee' && part && Math.random() < dt * 14) part('fumee', X, 1.4, Z, 0, 1.2, 0, 0.9, 1.2, 0);
      }
      for (const p of [...planetes.values()]) if (!vus.has(p.id)) oter(p);
      // ---------- ceinture ----------
      const ce = vif && b.ce; let n = 0;
      if (ce) for (const q of ce.l) {
        const k = q >> 5, i = q & 31, [r, nb] = ce.n[k], a = i / nb * TOUR + ce.a[k], g = 0.9 + 0.25 * bruit(i, k, 1);
        _p.set(OX + Math.cos(a) * r / U, 0.75 - 2.6 * (1 - ce.h) + Math.sin(t * 2 + i) * 0.08, OZ + Math.sin(a) * r / U); _q.setFromEuler(_e.set(t * 0.6 + i, t * 0.4 + i * 2, 0)); rochers.setMatrixAt(n++, _m.compose(_p, _q, _s.setScalar(g)));
      }
      rochers.count = n; rochers.instanceMatrix.needsUpdate = true;
      // ---------- constellation ----------
      const fg = vif && b.fg, brule = fg && fg.s === 'brule';
      pas.forEach((o, i) => {
        const on = fg && i < fg.n && fg.p[i]; if (!on) { o.visible = false; o.userData.v = 0; return; }
        o.userData.v = Math.min(1, o.userData.v + dt * 5); const v = o.userData.v; o.visible = true; o.position.set(tx(fg.p[i][0]), 0.5 + (1 - v) * (1 - v) * 7, tz(fg.p[i][1])); o.userData.c.rotation.y = t * 3 + i; o.scale.setScalar(brule ? 1.35 : 1 + 0.12 * Math.sin(t * 8 + i));
      });
      feux.forEach((o, i) => {
        const l = brule && fg.l[i]; o.visible = !!l; if (!l) return; const [a, c] = l.map(j => fg.p[j]), x = tx(a[0]), z = tz(a[1]), dx = tx(c[0]) - x, dz = tz(c[1]) - z;
        o.position.set(x, 0, z); o.rotation.y = -Math.atan2(dz, dx); o.scale.set(Math.hypot(dx, dz), 1, 1 + 0.18 * Math.sin(t * 40 + i)); if (part && Math.random() < dt * 30) { const u = Math.random(); part('feu', x + dx * u, 0.2, z + dz * u, 0, 2.5, 0, 0.5, 1, 0); }
      });
      fils.visible = !!fg && !brule; if (fils.visible) { const P = fils.geometry.attributes.position; let m = 0; for (const [i, j] of fg.l) { if (i >= fg.n || j >= fg.n || m > 30) continue; for (const q of [i, j]) P.setXYZ(m++, tx(fg.p[q][0]), 0.3, tz(fg.p[q][1])); } fils.geometry.setDrawRange(0, m); P.needsUpdate = true; }
      // ---------- alignement ----------
      const ry = vif && b.ry; rayon.o.visible = !!ry;
      if (ry) { const u = rayon.u; u.angle.value = ry[0]; u.allume.value += ((ry[1] ? 1 : 0) - u.allume.value) * lisse(18); u.t.value = t; u.c.value.set(tx(b.x), tz(b.y)); const l = (b.pl || []).filter(p => p[5] === 'tourne').map(p => [p[2], p[3], 27]); if (b.tn?.[3]) l.push([b.tn[0], b.tn[1], b.tn[2] + 5]); u.pl.value.forEach((v, i) => (l[i] ? v.set(tx(l[i][0]), tz(l[i][1]), l[i][2] / U, 1) : v.set(0, 0, 0, 0))); } else rayon.u.allume.value = 0;
      // ---------- supernova ----------
      const nova = vif && b.nv !== undefined; brasier.visible = couronne.visible = nova;
      if (nova) { const r = 62 / U; for (const o of [brasier, couronne]) { o.position.x = tx(b.x); o.position.z = tz(b.y); } brasier.scale.setScalar(r); couronne.scale.setScalar(r); brasier.material.opacity = 0.42 + 0.12 * Math.sin(t * 11); }
    },
  };
}

// ---------- comètes ----------
// Une tête de glace au regard violet, une queue d'étincelles derrière elle. Elle tourne autour de la salle sans y entrer
export function creerComete() {
  const f = new Corps(61, 0.12), gp = new T3.Group(), tete = new T3.Group(), queue = new T3.Group(); gp.add(tete, queue);
  f.boule([0, 0, 0], 0.72, [1, 0.95, 0.95], (x, y, z) => (bruit(x * 2.5, y * 2.5, z * 2.5) > 0.6 ? 0x9ad8ff : 0x3a5a9a), { mat: 5, detail: 1, bosse: 0.12 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TOUR, r = 0.62; f.tige([-0.1, Math.cos(a) * r, Math.sin(a) * r], [-0.95, Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5], 0.2, 0.01, i % 2 ? 0xd0f0ff : 0x70b0f0, { mat: 5, cotes: 4 }); }
  f.boule([0.5, 0.05, 0], 0.4, [0.55, 0.8, 1.1], 0x120828, { mat: 5, detail: 1 }); f.boule([0.68, 0.05, 0], 0.24, [0.6, 0.8, 1], 0xd090ff, { mat: 1, detail: 1 });
  const mats = matieres(), corps = new T3.Mesh(f.finir(), mats); corps.castShadow = true; tete.add(corps);
  const aura = halo(1.9, 0x5aa0ff, 0.6), charge = halo(1, 0xb060ff, 0); charge.position.set(0.95, 0.05, 0); tete.add(aura, charge);
  const q = new Corps(62, 0.1), al = graine(63); for (let i = 0; i < 12; i++) { const a = i / 12 * TOUR, l = al.entre(2, 4.2), r = al.entre(0.2, 0.55); q.chaine([[0, Math.cos(a) * r, Math.sin(a) * r, 0.26], [-l * 0.5, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 0.16], [-l, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, 0.01]], [0x60b0ff, 0x8050ff], { mat: 1, cotes: 5 }); }
  const qm = new T3.Mesh(q.finir(), [RIEN, new T3.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, transparent: true, opacity: 0.45, blending: T3.AdditiveBlending, depthWrite: false })]); qm.renderOrder = 5; queue.add(qm);
  return { gp, k: 'comete', peau: mats[5], tete, queue, charge, aura, px: null, pz: null, cap: 0, ge: 0, liberer() { for (const m of mats) m.dispose(); qm.material[1].dispose(); } };
}
export function majComete(K, dt, m, x, z, t) {
  if (K.px !== null && dt > 0) { const dx = x - K.px, dz = z - K.pz; if (Math.hypot(dx, dz) > 0.002) K.cap = Math.atan2(dz, dx); } K.px = x; K.pz = z;
  K.ge += ((m.ge ? 1 : 0) - K.ge) * Math.min(1, dt * 7);
  K.gp.position.set(x, 1.15 + Math.sin(t * 2.2 + m.id) * 0.2, z); K.tete.rotation.y = -m.f; K.queue.rotation.y = -K.cap; K.queue.rotation.x = t * 1.5; K.queue.scale.set(1 - K.ge * 0.4 + Math.sin(t * 17 + m.id) * 0.06, 1, 1);
  K.tete.scale.setScalar(1 + K.ge * 0.16 + (m.at > 0 ? 0.2 : 0)); K.charge.material.opacity = K.ge; K.charge.scale.setScalar(0.4 + K.ge * (2.4 + 0.5 * Math.sin(t * 30)));
}
/** Abattue, elle file dans le vide en brûlant */
export function majCometeMort(K, dt, x, z, age) { const a = K.cap; K.gp.position.set(x + Math.cos(a) * age * 9, 1.15 - age * age * 9, z + Math.sin(a) * age * 9); K.tete.rotation.z += dt * 9; K.charge.material.opacity = 0; K.gp.scale.setScalar(Math.max(0.01, 1 - age * 0.45)); }
