// Boss du niveau 8 : l'Astronome déchu, devenu le Mangeur d'astres. Il flotte au milieu de la salle et pose des planètes sur les rails du sol : ce sont elles qui tirent.
//   planètes  la Braise (éventails rapides vers le joueur le plus proche), la Givrée (anneaux lents, troués), l'Annelée (spirale sans fin), la Lune noire (phase 2 :
//             elle ne tire pas, elle dévie les tirs et les teint en violet). Tant qu'il en reste, il est protégé. En briser une le découvre un moment, mais les
//             autres accélèrent ; toutes brisées, il a faim : c'est le meilleur moment
//   lancer    il jette une planète, qui rebondit sur le bord en semant des tirs et finit fêlée, facile à briser
//   figure    la constellation : des étoiles se plantent au sol, puis les traits qui les relient s'embrasent
//   maree     tous les tirs s'arrêtent en plein vol, puis reviennent vers lui : le danger arrive par derrière
//   mains     chacune de ses quatre mains crache un jet de tirs qui suit un joueur, avec un temps de retard
//   pluie     des étoiles tombent sur les cercles annoncés et éclatent en huit tirs
//   gueule    il aspire les joueurs et les tirs ; l'étoile de son ventre est à découvert. À la fin, il mord
//   ceinture  deux anneaux de rochers tournent autour de lui : on passe par les trous, ou on les casse
//   trou      un trou noir s'ouvre et tourne au-delà des planètes. Il attire un peu les joueurs proches et absorbe ceux qui le touchent (mort sans relève). Il avale aussi les
//             tirs, et grossit : on s'abrite derrière. Rien ne le détruit ; c'est le boss qui l'ouvre et le referme
//   aligne    phase 2 : un rayon balaie toute la salle, seule l'ombre d'une planète ou du trou noir protège
//   nova      à bout de forces, il avale tout et devient un soleil : il faut survivre, puis il s'effondre et on l'achève
// Les tirs eux-mêmes, et les comètes, sont dans astres.js. Valeurs dans data/episodes.json (mangeur). Tout ce qui est annoncé au sol passe par annoncesMangeur.
// Pour une nouvelle attaque : une entrée dans ATTAQUES, ses états dans ETATS, son annonce plus bas, et le danger pour les bots dans bots.js.

import { cl, hyp, borner, TIRS } from '../shared/arene.js';
import { tourner } from './partie.js';
import { TIR, semer, eventail, geler, rappeler, stepAstres, viderAstres } from './astres.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, TOUR = Math.PI * 2;
const conf = P => P.d.episodes.monstres.mangeur;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y), vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const etat = (b, st, t) => { b.st = st; b.tm = b.td = t; b.vr = 0; };
/** Ce que le groupe inflige en une seconde, à peu près : ce qu'il faut briser dure ainsi autant à un qu'à quatre */
const force = P => P.joueursActifs().reduce((n, j) => n + j.st.degats / j.st.cadence, 0) || 20;

export function creerMangeur(P, c, pv) {
  const g = conf(P), C = P.arene.centre;
  P.boss = { k: 'mangeur', x: C.x, y: C.y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: C.x, ty: C.y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, sacre: 0, cible: null, mult: c.mult, furie: 0, vr: 0, sac: [], derniere: '',
    planetes: [], aPoser: [], poses: 0, presse: 1,      // presse : les planètes qui restent vont plus vite
    nu: 0, bouche: 0, renvoi: false,      // nu : temps pendant lequel il est découvert ; bouche : gueule ouverte ; renvoi : le coup reçu est un de ses propres tirs
    figure: null, chutes: [], ceinture: null, trou: null, rayon: null, nova: null, novaFaite: false, calme: false, mains: null };      // calme : les comètes se taisent
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(C.x), y: r1(C.y), big: 1 }, { k: 'phase', phase: 'boss' });
  for (const j of P.joueurs.values()) if (dist(j, C) < g.rayon + j.r + 40) j.inv = Math.max(j.inv, 1.5);
}

// ---------- blessures ----------
const entieres = b => b.planetes.filter(q => q.st !== 'vole');
export const protege = b => !b.nova && !(b.nu > 0) && b.planetes.length > 0;
export function partMangeur(P, b) {
  const g = conf(P);
  if (b.renvoi) return 1;
  if (b.nova) return 0;
  if (b.bouche) return g.gueule.ventre;
  return b.st === 'effondre' || b.st === 'epuise' ? g.nova.recu : protege(b) ? g.protege : 1;
}
/** Rien ne l'achève avant sa supernova. @returns vrai si ce coup l'aurait fait */
export function retenir(P, b) { const mini = b.max * conf(P).nova.seuil; if (b.novaFaite || b.hp > mini) return false; b.hp = mini; return true; }

/** Ses planètes et ses rochers, que l'on peut frapper (format de P.liens) */
export function liensMangeur(P) {
  const b = P.boss; if (b?.k !== 'mangeur' || b.dead > 0) return [];
  const l = entieres(b).map(q => ({ x: q.x, y: q.y, r: q.r, cle: 'astre' + q.id, q: 'astre', felee: q.st === 'felee', couper: d => blesserPlanete(P, b, q, d) }));
  if (b.ceinture && b.ceinture.t <= 0) for (const o of b.ceinture.l) l.push({ x: o.x, y: o.y, r: o.r, cle: 'roc' + o.i, q: 'roc', couper: d => { o.hp -= d; } });
  return l;
}
function blesserPlanete(P, b, q, d) { q.hp -= d * (b.st === 'aligne' || b.st === 'rayon' ? conf(P).aligne.recu : 1); q.hurt = 0.12; }

// ---------- les planètes ----------
/** Il prépare les planètes qu'il va poser. La Lune noire attend la phase 2 */
function preparer(P, b, g) {
  const c = g.planetes, l = b.furie ? ['lune', 'braise', 'givre', 'or'] : ['braise', 'givre', 'or'], n = Math.min(3, b.furie || b.poses ? c.nombre : c.premieres);
  while (l.length > n) l.splice(b.furie ? 1 + Math.floor(P.alea() * (l.length - 1)) : !b.poses ? 2 : Math.floor(P.alea() * l.length), 1);
  const rails = [...P.arene.rails.keys()].sort(() => P.alea() - 0.5), a0 = P.alea() * TOUR;
  b.poses++; b.presse = 1; b.aPoser = l.map((k, i) => ({ k, rail: rails[i % rails.length], a: a0 + i * TOUR / l.length }));
  etat(b, 'pose', c.prepare);
}
function poser(P, b, g, { k, rail, a }) {
  const c = g.planetes, R = P.arene.rails[rail], hp = Math.max(1, force(P) * c.frappes * (c.solide[k] || 1));
  b.planetes.push({ id: P.nid++, k, rail, R, a, w: (rail % 2 ? -1 : 1) * c.vitesse / R, r: c.rayon, hp, max: hp, st: 'vole', t: c.vol, x: b.x, y: b.y, tir: P.rnd(0.4, 1), ph: P.alea() * TOUR, hurt: 0 });
  P.ev.push({ k: 'pose', x: r1(b.x), y: r1(b.y), m: k });
}
const surRail = (P, q, a = q.a) => ({ x: P.arene.centre.x + Math.cos(a) * q.R, y: P.arene.centre.y + Math.sin(a) * q.R });
/** Ce que tire une planète sur son rail */
const TIRS_DE = {
  braise(P, b, g, q) { const c = g.braise, p = P.plusProche(q.x, q.y); if (p) eventail(P, q.x, q.y, vers(q, p), c.nombre + (b.furie ? 2 : 0), c.vitesse, TIR.braise, { ouvert: c.ouvert }); return c.cadence; },
  givre(P, b, g, q) { const c = g.givre, n = c.nombre; q.ph += 0.7; eventail(P, q.x, q.y, q.ph, n, c.vitesse, TIR.givre, { trou: [Math.floor(P.alea() * n), c.trou] }); return c.cadence; },
  or(P, b, g, q) { const c = g.or; q.ph += c.tourne; eventail(P, q.x, q.y, q.ph, c.bras, c.vitesse, TIR.or); return c.cadence; },
  lune: () => 9,
};
function stepPlanetes(P, b, g, dt) {
  const c = g.planetes, muet = b.calme || P.astres.gel;
  for (const q of [...b.planetes]) {
    q.hurt -= dt;
    if (q.hp <= 0) { briser(P, b, g, q); if (P.phase === 'victoire') return; continue; }
    const arret = b.st === 'aligne' || b.st === 'rayon';
    if (q.st === 'vole' || q.st === 'rentre') {
      q.t -= dt; const k = cl(1 - q.t / (q.st === 'vole' ? c.vol : c.rentre), 0, 1), but = surRail(P, q), de = q.de || b;
      q.x = de.x + (but.x - de.x) * k; q.y = de.y + (but.y - de.y) * k;
      if (q.t <= 0) { q.st = 'tourne'; q.de = null; }
    } else if (q.st === 'tourne') {
      if (!arret) q.a += q.w * b.presse * dt;
      Object.assign(q, surRail(P, q));
      if (!muet && !arret && (q.tir -= dt * b.presse * (b.lent > 0 ? 0.7 : 1)) <= 0) q.tir += Math.max(0.03, TIRS_DE[q.k](P, b, g, q) * (b.furie ? g.furie.cadence : 1));
    } else if (q.st === 'lance') filer(P, b, g, q, dt);
    else if (q.st === 'felee' && (q.t -= dt) <= 0) { q.st = 'rentre'; q.t = c.rentre; q.de = { x: q.x, y: q.y }; q.a = Math.atan2(q.y - P.arene.centre.y, q.x - P.arene.centre.x); }
    const lancee = q.st === 'lance', dedans = o => dist(o, q) < q.r + 9;
    if (q.st !== 'vole') for (const j of P.joueurs.values()) if (j.etat === 'ok' && !P.parfaite(j, null, dedans, false) && dedans(j)) P.blesserJoueur(j, (lancee ? g.lancer.degats : c.contact) * b.mult, q.x, q.y);
  }
}
function briser(P, b, g, q) {
  const c = g.planetes; b.planetes.splice(b.planetes.indexOf(q), 1); b.presse *= c.presse;
  P.ev.push({ k: 'astrebrise', x: r1(q.x), y: r1(q.y), m: q.k });
  if (b.nova || b.novaFaite) return;
  eventail(P, q.x, q.y, P.alea() * TOUR, c.eclats, 90, { braise: 0, givre: 1, or: 2, lune: 3 }[q.k]);
  if (P.astres.gel && !b.planetes.length) { rappeler(P, b, g.maree.retour, g.maree.mini); P.ev.push({ k: 'reflue', x: r1(b.x), y: r1(b.y) }); }      // la faim lui fait lâcher la marée qu'il retenait
  const reste = b.planetes.length; b.nu = Math.max(b.nu, reste ? c.decouvert : c.faim);
  P.ev.push({ k: 'decouvert', x: r1(b.x), y: r1(b.y), n: reste });
  if (!reste && !LIBRE.has(b.st)) { b.mains = null; b.bouche = 0; b.rayon = null; b.jet = null; b.calme = false; etat(b, 'affame', c.faim); }
}
const LIBRE = new Set(['cri', 'avaleTout', 'nova', 'effondre', 'epuise', 'pose', 'gueule', 'mord']);      // ce que la perte de sa dernière planète n'interrompt pas

// ---------- le lancer d'astre ----------
/** Une planète jetée : elle rebondit sur le bord de la salle, et sème des tirs */
function filer(P, b, g, q, dt) {
  const c = g.lancer, o = P.arene.ovale, R = o.a - q.r;
  q.x += q.vx * dt; q.y += q.vy * dt;
  if ((q.tir -= dt) <= 0) { q.tir = c.seme; const a = Math.atan2(q.vy, q.vx); for (const k of [-1, 1]) semer(P, q.x, q.y, a + k * 1.7, c.vitesseTir, { braise: 0, givre: 1, or: 2, lune: 3 }[q.k]); }
  const dx = q.x - o.x, dy = q.y - o.y, d = hyp(dx, dy);
  if (d < R || dx * q.vx + dy * q.vy <= 0) return;
  const nx = dx / d, ny = dy / d, s = 2 * (q.vx * nx + q.vy * ny); q.x = o.x + nx * R; q.y = o.y + ny * R; q.vx -= s * nx; q.vy -= s * ny;
  // Elle revient plutôt vers quelqu'un : un rebond est une menace, pas un hasard
  const p = P.plusProche(q.x, q.y), v = c.vitesse; if (p) { const a = tourner(Math.atan2(q.vy, q.vx), vers(q, p), c.devie); q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; }
  P.ev.push({ k: 'rebond', x: r1(q.x), y: r1(q.y), m: q.k }); eventail(P, q.x, q.y, Math.atan2(-ny, -nx), c.gerbe, c.vitesseTir * 1.6, { braise: 0, givre: 1, or: 2, lune: 3 }[q.k], { ouvert: 2.4 });
  if (--q.rebonds > 0) return;
  Object.assign(q, { st: 'felee', t: c.felee, hp: Math.min(q.hp, q.max * c.reste), ...borner(q.x - nx * 30, q.y - ny * 30, P.arene, q.r + 14) });
  P.ev.push({ k: 'felee', x: r1(q.x), y: r1(q.y), m: q.k });
}

// ---------- la constellation ----------
/** Un polygone, des étoiles au milieu, et des traits entre elles : chaque case est un refuge */
function dessiner(P, b, g) {
  const c = g.figure, o = P.arene.ovale, n = 5 + Math.floor(P.alea() * 2), a0 = P.alea() * TOUR, pts = [], l = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i + P.rnd(-0.16, 0.16)) / n * TOUR, R = o.a * P.rnd(0.8, 0.93); pts.push([o.x + Math.cos(a) * R, o.y + Math.sin(a) * R]); }
  const m = P.alea() < 0.5 ? 1 : 3;      // un cœur, ou un triangle au milieu
  for (let i = 0; i < m; i++) { const a = a0 + 0.5 + i / m * TOUR, R = m === 1 ? P.rnd(20, 90) : o.a * P.rnd(0.3, 0.42); pts.push([o.x + Math.cos(a) * R, o.y + Math.sin(a) * R]); }
  for (let i = 0; i < n; i++) l.push([i, (i + 1) % n]);
  if (m === 1) for (let i = 0; i < n; i++) l.push([i, n]);
  else { for (let i = 0; i < 3; i++) l.push([n + i, n + (i + 1) % 3]); for (let i = 0; i < n; i++) { let k = 0; for (let e = 1; e < 3; e++) if (hyp(pts[n + e][0] - pts[i][0], pts[n + e][1] - pts[i][1]) < hyp(pts[n + k][0] - pts[i][0], pts[n + k][1] - pts[i][1])) k = e; l.push([i, n + k]); } }
  b.figure = { pts, l, st: 'tombe', t: pts.length * c.chute, td: pts.length * c.chute, n: 0, touches: new Set() };
}
export const traitFigure = (F, [i, j]) => { const [x, y] = F.pts[i], [u, v] = F.pts[j]; return { x, y, a: Math.atan2(v - y, u - x), l: hyp(u - x, v - y) }; };
const surTrait = (q, { x, y, a, l }, demi) => { const dx = q.x - x, dy = q.y - y, f = dx * Math.cos(a) + dy * Math.sin(a); return f > -demi && f < l + demi && Math.abs(dx * Math.sin(a) - dy * Math.cos(a)) < demi; };
function stepFigure(P, b, g, dt) {
  const F = b.figure, c = g.figure; if (!F) return;
  F.t -= dt;
  if (F.st === 'tombe') {
    const n = Math.min(F.pts.length, Math.floor((F.td - F.t) / c.chute));
    while (F.n < n) { const [x, y] = F.pts[F.n++]; P.ev.push({ k: 'piquee', x: r1(x), y: r1(y) }); }
    if (F.t <= 0) { F.st = 'trace'; F.t = F.td = b.furie ? c.traceFurie : c.trace; }
  } else if (F.st === 'trace') { if (F.t <= 0) { F.st = 'brule'; F.t = F.td = c.brule; P.ev.push({ k: 'embrase', x: r1(b.x), y: r1(b.y) }); } }
  else {
    const L = F.l.map(l => traitFigure(F, l)), demi = c.largeur / 2 + 7;
    for (const j of P.joueurs.values()) {
      if (F.touches.has(j) || j.etat !== 'ok') continue;
      const dedans = q => L.some(l => surTrait(q, l, demi));
      if (P.parfaite(j, b, dedans)) F.touches.add(j);
      else if (dedans(j) && P.blesserJoueur(j, c.degats * b.mult, j.x - Math.cos(b.face), j.y - Math.sin(b.face))) { j.kx *= 0.3; j.ky *= 0.3; }
    }
    if (F.t <= 0) { b.figure = null; if (F.suite) { dessiner(P, b, g); } }
  }
}

// ---------- la pluie d'étoiles ----------
function stepChutes(P, b, g, dt) {
  const c = g.pluie;
  for (const q of [...b.chutes]) {
    if ((q.t -= dt) > 0) continue;
    b.chutes.splice(b.chutes.indexOf(q), 1);
    P.ev.push({ k: 'etoile', x: r1(q.x), y: r1(q.y), r: c.rayon });
    const dedans = o => dist(o, q) < c.rayon + 8;
    for (const j of P.joueurs.values()) if (j.etat === 'ok' && !P.parfaite(j, b, dedans) && dedans(j)) P.blesserJoueur(j, c.degats * b.mult, q.x, q.y);
    eventail(P, q.x, q.y, P.alea() * TOUR, c.eclats, c.vitesse, TIR.etoile, { violets: 4 });
  }
}

// ---------- la ceinture d'astéroïdes ----------
function ceindre(P, b, g) {
  const c = g.ceinture, hp = force(P) * c.frappes, l = [];
  for (const [n, q] of c.anneaux.entries()) {
    const trous = Array.from({ length: q.trous }, (_, i) => Math.floor(q.nombre * (i + P.rnd(0, 0.6)) / q.trous));
    for (let i = 0; i < q.nombre; i++) if (!trous.some(t => (i - t + q.nombre) % q.nombre < q.trou)) l.push({ i: n * 32 + i, n, a: i / q.nombre * TOUR, x: 0, y: 0, r: c.rayon, hp, max: hp });
  }
  b.ceinture = { l, t: c.monte, reste: c.duree, a: c.anneaux.map(() => P.alea() * TOUR), anneaux: c.anneaux.map(q => [q.rayon, q.nombre]) };
}
function stepCeinture(P, b, g, dt) {
  const B = b.ceinture, c = g.ceinture, C = P.arene.centre; if (!B) return;
  if (B.t > 0) B.t -= dt; else B.reste -= dt;
  c.anneaux.forEach((q, n) => { B.a[n] += (n % 2 ? -1 : 1) * q.vitesse * dt; });
  B.l = B.l.filter(o => { if (o.hp > 0) return true; P.ev.push({ k: 'eclate', x: r1(o.x), y: r1(o.y), q: 'roc' }); return false; });
  for (const o of B.l) { const q = c.anneaux[o.n], a = o.a + B.a[o.n]; o.x = C.x + Math.cos(a) * q.rayon; o.y = C.y + Math.sin(a) * q.rayon; }
  if (B.t <= 0) for (const j of P.joueurs.values()) for (const o of B.l) {
    const dedans = q => dist(q, o) < o.r + 9;
    if (j.etat === 'ok' && !P.parfaite(j, null, dedans, false) && dedans(j) && P.blesserJoueur(j, c.degats * b.mult, o.x, o.y)) break;
  }
  if (B.reste <= 0 || !B.l.length) { b.ceinture = null; P.ev.push({ k: 'disperse', x: r1(b.x), y: r1(b.y) }); }
}

// ---------- le trou noir ----------
/** Il s'ouvre le plus loin possible des joueurs, et ne fait rien tant qu'il n'est pas ouvert */
function trouer(P, b, g) {
  const c = g.trou, C = P.arene.centre, l = P.joueursActifs(), place = a => ({ x: C.x + Math.cos(a) * c.orbite, y: C.y + Math.sin(a) * c.orbite });
  const loin = a => Math.min(1e4, ...l.map(j => dist(j, place(a)))), a0 = P.alea() * TOUR, a = Array.from({ length: 24 }, (_, i) => a0 + i * TOUR / 24).sort((p, q) => loin(q) - loin(p))[0];
  b.trou = { a, ...place(a), w: (P.alea() < 0.5 ? -1 : 1) * c.vitesse / c.orbite, r: c.rayon, portee: c.portee, ouvert: false, t: c.preparation, age: 0 };
}
/** Un projectile qui touche le trou noir disparaît, et le fait grossir un peu. @returns vrai s'il est avalé */
export function avaler(P, x, y, r) {
  const T = P.boss?.k === 'mangeur' ? P.boss.trou : null; if (!T?.ouvert || hyp(x - T.x, y - T.y) >= T.r + r) return false;
  const c = conf(P).trou; T.r = Math.min(Math.max(c.rayon, c.rayonMax), T.r + c.grossit); return true;
}
function stepTrou(P, b, g, dt) {
  const T = b.trou, c = g.trou, C = P.arene.centre, arret = b.st === 'aligne' || b.st === 'rayon'; if (!T) return;
  T.t -= dt;
  if (!T.ouvert) { if (T.t > 0) return; T.ouvert = true; T.t = P.rnd(...c.duree); P.ev.push({ k: 'trououvert', x: r1(T.x), y: r1(T.y), r: T.r }); }
  if (T.t <= 0 && !arret) { b.trou = null; P.ev.push({ k: 'trouferme', x: r1(T.x), y: r1(T.y), r: r1(T.r) }); return; }      // pendant l'alignement, on est peut-être caché derrière
  T.age += dt; if (!arret) T.a += T.w * dt;
  T.x = C.x + Math.cos(T.a) * c.orbite; T.y = C.y + Math.sin(T.a) * c.orbite;
  for (const j of P.joueurs.values()) {
    if (j.etat !== 'ok') continue;
    const d = dist(j, T);
    if (d < T.r + TIRS.coeur) { P.perir(j); P.ev.push({ k: 'trouavale', id: j.id, x: r1(j.x), y: r1(j.y) }); continue; }      // ni la roulade ni le bouclier n'y changent rien
    if (d > T.r + T.portee || P.esquive(j) || j.charge > 0) continue;
    const f = c.force * (1 - (d - T.r) / T.portee) * dt, a = vers(j, T); j.kx += Math.cos(a) * f; j.ky += Math.sin(a) * f;
  }
}

// ---------- l'alignement ----------
/** Vrai si une planète, ou le trou noir, cache ce point du rayon */
export function aLombre(b, x, y) {
  const d = hyp(x - b.x, y - b.y), a = Math.atan2(y - b.y, x - b.x);
  return [...entieres(b), ...(b.trou?.ouvert ? [b.trou] : [])].some(q => { const e = dist(q, b); return e > b.r && d > e && ecart(a, vers(b, q)) < Math.asin(Math.min(1, (q.r + 5) / e)); });
}
const angleRayon = (b, k) => b.rayon.a0 + b.rayon.sens * b.rayon.tour * k;

// ---------- attaques ----------
const libres = b => b.planetes.filter(q => q.st === 'tourne');
const ATTAQUES = {
  lancer: { possible: (P, b) => libres(b).some(q => q.k !== 'lune'), debut(P, b, g) {
    const l = libres(b).filter(q => q.k !== 'lune'); b.jet = l[Math.floor(P.alea() * l.length)]; etat(b, 'vise', g.lancer.preparation); P.ev.push({ k: 'empoigne', x: r1(b.jet.x), y: r1(b.jet.y) });
  } },
  figure: { possible: (P, b) => !b.figure, debut(P, b, g) { dessiner(P, b, g); b.figure.suite = !!b.furie; etat(b, 'dessine', b.figure.t + g.figure.trace * 0.5); } },
  maree: { debut(P, b, g) { b.vagues = 0; etat(b, 'maree', g.maree.preparation); } },
  mains: { debut(P, b, g) { etat(b, 'leve', g.mains.preparation); P.ev.push({ k: 'leve', x: r1(b.x), y: r1(b.y) }); } },
  pluie: { debut(P, b, g) { const c = g.pluie; b.reste = c.nombre + c.parJoueur * P.joueursActifs().length; etat(b, 'pluie', c.duree); b.pas = c.duree * 0.8 / b.reste; b.prochaine = b.tm - 0.3; P.ev.push({ k: 'appelle', x: r1(b.x), y: r1(b.y) }); } },
  gueule: { debut(P, b, g) { etat(b, 'inspire', g.gueule.preparation); P.ev.push({ k: 'baille', x: r1(b.x), y: r1(b.y) }); } },
  ceinture: { possible: (P, b) => !b.ceinture, debut(P, b, g) { ceindre(P, b, g); etat(b, 'invoque', g.ceinture.monte); P.ev.push({ k: 'souleve', x: r1(b.x), y: r1(b.y) }); } },
  trou: { possible: (P, b) => !b.trou, debut(P, b, g) { trouer(P, b, g); etat(b, 'invoque', g.trou.preparation); P.ev.push({ k: 'trou', x: r1(b.trou.x), y: r1(b.trou.y) }); } },
  aligne: { possible: (P, b) => !!b.furie && !b.ceinture && libres(b).length > 0, debut(P, b, g) {
    const c = g.aligne, l = P.joueursActifs(), a = l.length ? Math.atan2(l.reduce((s, j) => s + Math.sin(vers(b, j)), 0), l.reduce((s, j) => s + Math.cos(vers(b, j)), 0)) : 0;
    b.rayon = { a0: a + Math.PI, sens: P.alea() < 0.5 ? -1 : 1, tour: TOUR + c.angle, a: a + Math.PI, allume: false }; etat(b, 'aligne', c.preparation); P.ev.push({ k: 'aligne', x: r1(b.x), y: r1(b.y) });
  } },
};
const peut = (P, b, nom) => !ATTAQUES[nom].possible || ATTAQUES[nom].possible(P, b);
/** Tirage au sac : toutes ses attaques passent avant qu'une revienne */
function choisir(P, b, g) {
  const tirer = () => b.sac.filter(n => peut(P, b, n) && n !== b.derniere);
  let l = tirer(); if (!l.length) { b.sac = (b.furie ? g.furie.attaques : g.attaques).slice(); l = tirer(); }
  const nom = l.length ? l[Math.floor(P.alea() * l.length)] : 'pluie', i = b.sac.indexOf(nom); if (i >= 0) b.sac.splice(i, 1);
  return b.derniere = nom;
}
const veiller = (P, b, g) => {
  if (!b.planetes.length && !b.aPoser.length) { if (b.nu > 0) etat(b, 'affame', b.nu); else preparer(P, b, g); return; }
  etat(b, 'veille', P.rnd(...(b.furie ? g.furie.pause : g.pause)));
};

// ---------- états ----------
const ETATS = {
  entree(P, b, g) { if (b.tm <= 0) preparer(P, b, g); },
  // Il recrache ses planètes une à une
  pose(P, b, g) {
    if (b.tm > 0) return;
    const q = b.aPoser.shift(); if (q) poser(P, b, g, q);
    if (b.aPoser.length) etat(b, 'pose', g.planetes.entre); else veiller(P, b, g);
  },
  veille(P, b, g) { if (b.tm <= 0) ATTAQUES[choisir(P, b, g)].debut(P, b, g); },
  rec(P, b, g) { if (b.tm <= 0) veiller(P, b, g); },
  affame(P, b, g) { if (b.tm <= 0 || b.nu <= 0) preparer(P, b, g); },
  // La planète tremble dans sa main, le trait montre où elle part
  vise(P, b, g) {
    const q = b.jet, c = g.lancer, p = q && P.plusProche(q.x, q.y);
    if (!q || q.st !== 'tourne' || !p) { b.jet = null; veiller(P, b, g); return; }
    if (b.tm > c.verrou) b.ja = vers(q, p); else b.vr = 1;
    if (b.tm > 0) return;
    Object.assign(q, { st: 'lance', vx: Math.cos(b.ja) * c.vitesse, vy: Math.sin(b.ja) * c.vitesse, rebonds: c.rebonds, tir: 0 }); b.jet = null;
    P.ev.push({ k: 'jette', x: r1(q.x), y: r1(q.y), a: r2(b.ja), m: q.k }); etat(b, 'rec', c.recuperation);
  },
  dessine(P, b, g) { if (b.tm <= 0) veiller(P, b, g); },
  // Des anneaux partent d'abord, pour qu'il y ait de quoi revenir
  maree(P, b, g) {
    const c = g.maree, n = Math.floor((b.td - b.tm) / c.entre);
    while (b.vagues <= n && b.vagues < c.vagues) { eventail(P, b.x, b.y, b.vagues * 0.13 + P.alea() * 0.1, c.nombre, c.vitesse, b.vagues % 2 ? TIR.givre : TIR.etoile); b.vagues++; P.ev.push({ k: 'vague', x: r1(b.x), y: r1(b.y) }); }
    if (b.tm > 0) return;
    geler(P); etat(b, 'retient', c.arret); P.ev.push({ k: 'gele', x: r1(b.x), y: r1(b.y) });
  },
  retient(P, b, g) { if (b.tm <= 0) { rappeler(P, b, g.maree.retour, g.maree.mini); etat(b, 'reflue', g.maree.reflue); P.ev.push({ k: 'reflue', x: r1(b.x), y: r1(b.y) }); } },
  reflue(P, b, g) { if (b.tm <= 0) veiller(P, b, g); },
  // Une main par joueur ; quand il y a plus de mains que de joueurs, certaines suivent le même avec plus de retard, et les autres balaient les côtés
  leve(P, b, g) {
    if (b.tm > 0) return;
    const l = P.joueursActifs().sort(() => P.alea() - 0.5); if (!l.length) { veiller(P, b, g); return; }
    b.mains = [0, 1, 2, 3].map(i => ({ j: l[i % l.length], n: Math.floor(i / l.length), tir: i * 0.03, o: (i - 1.5) * 0.5, tr: [] })); etat(b, 'mains', g.mains.duree);
  },
  mains(P, b, g, dt) {
    const c = g.mains;
    for (const m of b.mains) {
      if (m.j.etat !== 'ok') { const p = P.plusProche(b.x, b.y); if (!p) continue; m.j = p; m.tr = []; }
      m.tr.push([m.j.x, m.j.y]); const retard = Math.round((c.retard + (m.n === 1 ? c.retard : 0)) * 30); if (m.tr.length > retard + 1) m.tr.shift();
      if ((m.tir -= dt) > 0) continue;
      m.tir += c.cadence;
      const x = b.x + Math.cos(b.face + m.o) * c.bras, y = b.y + Math.sin(b.face + m.o) * c.bras, [u, v] = m.tr[0], k = (b.td - b.tm) / b.td;
      const a = Math.atan2(v - y, u - x) + (m.n > 1 ? (m.n === 2 ? 1 : -1) * (0.95 - 0.55 * Math.sin(k * Math.PI * 3) ** 2) : 0);
      semer(P, x, y, a, c.vitesse, b.mains.indexOf(m) % 2 ? TIR.or : TIR.braise);
    }
    if (b.tm <= 0) { b.mains = null; etat(b, 'rec', c.recuperation); }
  },
  pluie(P, b, g) {
    const c = g.pluie, l = P.joueursActifs();
    while (b.reste > 0 && b.tm <= b.prochaine) {
      b.prochaine -= b.pas; b.reste--;
      const j = l.length && b.reste % 2 === 0 ? l[Math.floor(P.alea() * l.length)] : null, a = P.alea() * TOUR, o = P.arene.ovale, e = j ? P.rnd(0, 45) : Math.sqrt(P.alea()) * o.a * 0.9;
      b.chutes.push({ id: P.nid++, ...borner((j || o).x + Math.cos(a) * e, (j || o).y + Math.sin(a) * e, P.arene, 24), t: c.chute, td: c.chute });
    }
    if (b.tm <= 0) etat(b, 'rec', c.recuperation);
  },
  inspire(P, b, g) { if (b.tm <= 0) { b.bouche = 1; b.calme = false; etat(b, 'gueule', g.gueule.duree); P.ev.push({ k: 'gueule', x: r1(b.x), y: r1(b.y) }); } },
  gueule(P, b, g, dt) {
    const c = g.gueule;
    for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || P.esquive(j) || j.charge > 0) continue;
      const d = dist(j, b); if (d < b.r + 14) continue;
      const a = vers(j, b), f = c.force * (1.1 - 0.35 * d / P.arene.ovale.a) * dt; j.kx += Math.cos(a) * f; j.ky += Math.sin(a) * f;
    }
    if (b.tm <= 0) { etat(b, 'mord', c.mord); b.ar = c.rayon; P.ev.push({ k: 'referme', x: r1(b.x), y: r1(b.y) }); }
  },
  // Les mâchoires se referment : il faut s'être éloigné
  mord(P, b, g) {
    b.vr = 1; if (b.tm > 0) return;
    const c = g.gueule, dedans = q => dist(q, b) < c.rayon + 8;
    b.bouche = 0; P.ev.push({ k: 'mord', x: r1(b.x), y: r1(b.y), r: c.rayon });
    for (const j of P.joueurs.values()) if (j.etat === 'ok' && !P.parfaite(j, b, dedans) && dedans(j)) P.blesserJoueur(j, c.degats * b.mult, b.x, b.y);
    etat(b, 'rec', c.recuperation);
  },
  invoque(P, b, g) { if (b.tm <= 0) veiller(P, b, g); },
  // Les planètes s'arrêtent, le rayon se lève : le temps de gagner une ombre
  aligne(P, b, g) { b.calme = true; if (b.tm <= 0) { b.rayon.allume = true; b.rayon.touches = new Map(); etat(b, 'rayon', g.aligne.duree); P.ev.push({ k: 'rayon', x: r1(b.x), y: r1(b.y) }); } },
  rayon(P, b, g) {
    const c = g.aligne, r = b.rayon; r.a = angleRayon(b, 1 - b.tm / b.td); b.face = r.a;
    for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || P.esquive(j)) continue;
      const d = dist(j, b); if (d > b.r && ecart(vers(b, j), r.a) > c.angle / 2 || aLombre(b, j.x, j.y)) continue;
      if (P.blesserJoueur(j, c.degats * b.mult, b.x, b.y)) { j.kx *= 0.3; j.ky *= 0.3; }
    }
    if (b.tm <= 0) { b.rayon = null; b.calme = false; etat(b, 'rec', c.recuperation); }
  },
  cri(P, b, g) { if (b.tm <= 0) { b.calme = false; preparer(P, b, g); } },
  // Il avale tout ce qui l'entoure, et s'allume
  avaleTout(P, b, g) { if (b.tm > 0) return; b.planetes = []; viderAstres(P); b.nova = { t: g.nova.duree, n: 0, ph: P.alea() * TOUR, a: 0, r: 0, c: 0 }; etat(b, 'nova', g.nova.duree); P.ev.push({ k: 'supernova', x: r1(b.x), y: r1(b.y) }); },
  nova(P, b, g, dt) { rayonner(P, b, g, dt); },
  effondre(P, b, g) { if (b.tm <= 0) etat(b, 'epuise', g.nova.epuise); },
  // À terre, il lâche encore quelques anneaux lents. S'il a le temps de souffler, il se rallume, moins longtemps
  epuise(P, b, g, dt) {
    if ((b.souffle = (b.souffle ?? 2) - dt) <= 0) { b.souffle = g.nova.soupir; eventail(P, b.x, b.y, P.alea() * TOUR, 12, 75, TIR.braise); }
    if (b.tm <= 0) { b.nova = { t: g.nova.duree * 0.5, n: 0, ph: P.alea() * TOUR, a: 0, r: 0, c: 0 }; etat(b, 'nova', g.nova.duree * 0.5); P.ev.push({ k: 'supernova', x: r1(b.x), y: r1(b.y) }); }
  },
};
/** La supernova : deux spirales qui se croisent ; puis des anneaux troués ; puis des gerbes vers chacun. nova.t peut baisser plus vite que le temps (tirs renvoyés) */
function rayonner(P, b, g, dt) {
  const c = g.nova, N = b.nova, k = 1 - N.t / c.duree, l = P.joueursActifs();
  N.t -= dt; b.tm = Math.max(0, N.t);
  N.ph += c.tourne * dt * (1 + 0.5 * Math.sin(P.temps * 0.9));
  if ((N.a -= dt) <= 0) { N.a += c.cadence; N.n++; const v = c.vitesse; eventail(P, b.x, b.y, N.ph, c.bras, v, TIR.braise); if (N.n % 2) eventail(P, b.x, b.y, -N.ph * 0.8 + 1, c.bras, v * 0.85, TIR.or); }
  if (k > 0.3 && (N.r -= dt) <= 0) { N.r += c.anneau.cadence; eventail(P, b.x, b.y, P.alea() * TOUR, c.anneau.nombre, c.anneau.vitesse, TIR.etoile, { trou: [Math.floor(P.alea() * c.anneau.nombre), c.anneau.trou], violets: 5 }); P.ev.push({ k: 'pulse', x: r1(b.x), y: r1(b.y) }); }
  if (k > 0.6 && (N.c -= dt) <= 0) { N.c += c.gerbe.cadence; for (const j of l) eventail(P, b.x, b.y, vers(b, j), c.gerbe.nombre, c.gerbe.vitesse, TIR.violet, { ouvert: c.gerbe.ouvert }); }
  for (const j of l) if (dist(j, b) < c.rayon + 8 && !P.esquive(j)) P.blesserJoueur(j, c.brule * b.mult, b.x, b.y);      // sa chaleur
  if (N.t > 0) return;
  b.nova = null; b.novaFaite = true; b.hp = Math.min(b.hp, b.max * c.seuil); b.souffle = 2.5; viderAstres(P);
  etat(b, 'effondre', c.effondre); P.ev.push({ k: 'seteint', x: r1(b.x), y: r1(b.y) });
}

const PATIENTE = new Set(['gueule', 'mord', 'aligne', 'rayon', 'retient', 'cri', 'avaleTout', 'nova', 'effondre', 'epuise']);      // états qu'il finit avant de changer de phase
/** Il laisse tomber ce qu'il faisait */
function interrompre(b) { b.mains = null; b.bouche = 0; b.rayon = null; b.jet = null; b.aPoser = []; b.figure = null; b.ceinture = null; b.trou = null; b.chutes = []; b.nu = 0; }
export function stepMangeur(P, b, dt) {
  const g = conf(P), C = P.arene.centre;
  let p = P.joueurs.get(b.cible); if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  b.nu -= dt;
  if (!b.novaFaite && b.hp <= b.max * g.nova.seuil && !PATIENTE.has(b.st)) {      // à bout : il avale tout
    interrompre(b); b.calme = true; for (const m of P.mobs) m.hp = 0;
    for (const q of b.planetes) { q.st = 'aspiree'; } etat(b, 'avaleTout', g.nova.avale); P.ev.push({ k: 'avaletout', x: r1(b.x), y: r1(b.y) });
  } else if (!b.furie && b.hp <= b.max * g.furie.seuil && !PATIENTE.has(b.st)) {
    interrompre(b); b.furie = 1; b.sac = []; b.planetes = []; b.calme = true; etat(b, 'cri', g.furie.cri); P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  }
  // Il dérive lentement autour du centre, le visage tourné vers sa cible
  const bouge = !['rayon', 'aligne', 'nova', 'effondre', 'epuise', 'avaleTout'].includes(b.st), t = P.temps * g.derive.vitesse, k = Math.min(1, dt * 1.2);
  b.x += (C.x + (bouge ? Math.cos(t) * g.derive.rayon : 0) - b.x) * k; b.y += (C.y + (bouge ? Math.sin(t * 1.7) * g.derive.rayon * 0.6 : 0) - b.y) * k;
  if (p && b.st !== 'rayon' && !b.nova) b.face = tourner(b.face, vers(b, p), dt * g.virage);
  b.tm -= dt;
  ETATS[b.st](P, b, g, dt, p);
  if (b.st === 'avaleTout') { const f = Math.min(1, dt * 3); for (const q of b.planetes) { q.x += (b.x - q.x) * f; q.y += (b.y - q.y) * f; } }
  else stepPlanetes(P, b, g, dt);
  stepFigure(P, b, g, dt); stepChutes(P, b, g, dt); stepCeinture(P, b, g, dt); stepTrou(P, b, g, dt);
}
/** Vol des tirs : à appeler à chaque pas, même sans boss */
export function stepTirs(P, dt) {
  const b = P.boss?.k === 'mangeur' && P.boss.dead <= 0 ? P.boss : null;
  stepAstres(P, dt, b ? b.planetes.filter(q => q.k === 'lune' && q.st !== 'vole') : [], b && (b.st === 'gueule' || b.st === 'avaleTout') ? b : null, avaler);
}
/** Tout s'arrête (sa mort) */
export function finirMangeur(P, b) { viderAstres(P); if (b.k === 'mangeur') { interrompre(b); b.planetes = []; b.nova = null; } }

// ---------- vers le navigateur ----------
/** Zones annoncées au sol, au format de traitsVus */
export function annoncesMangeur(P) {
  const b = P.boss, l = [];
  if (b?.k !== 'mangeur' || b.dead > 0) return l;
  const g = conf(P), o = { id: 'b', x: r1(b.x), y: r1(b.y), a: r2(b.face), k: r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), v: b.vr };
  if (b.st === 'vise' && b.jet) l.push({ ...o, f: 'l', x: r1(b.jet.x), y: r1(b.jet.y), a: r2(b.ja), l: r1(avantLeBord(P, b.jet, b.ja)), w: b.jet.r * 2 });
  else if (b.st === 'mord') l.push({ ...o, f: 'c', l: g.gueule.rayon });
  else if (b.st === 'aligne') l.push({ ...o, f: 's', a: r2(b.rayon.a0), l: P.arene.ovale.a, o: g.aligne.angle });
  for (const q of b.chutes) l.push({ id: 'e' + q.id, f: 'c', x: r1(q.x), y: r1(q.y), a: 0, l: g.pluie.rayon, k: r2(1 - q.t / q.td), v: q.t < 0.25 ? 1 : 0 });
  const T = b.trou; if (T && !T.ouvert) l.push({ id: 'trou', f: 'c', x: r1(T.x), y: r1(T.y), a: 0, l: r1(T.r + TIRS.coeur), k: r2(cl(1 - T.t / g.trou.preparation, 0, 1)), v: T.t < 0.35 ? 1 : 0 });
  const F = b.figure;
  if (F && F.st !== 'tombe') F.l.forEach((t, i) => { const q = traitFigure(F, t); l.push({ id: 'k' + i, f: 'l', x: r1(q.x), y: r1(q.y), a: r2(q.a), l: r1(q.l), w: g.figure.largeur, k: F.st === 'brule' ? 1 : r2(1 - F.t / F.td), v: F.st === 'brule' ? 1 : 0 }); });
  return l;
}
/** Jusqu'où va la planète jetée avant de toucher le bord */
export function avantLeBord(P, q, a) {
  const o = P.arene.ovale, R = o.a - q.r, x = q.x - o.x, y = q.y - o.y, B = x * Math.cos(a) + y * Math.sin(a), D = B * B - (x * x + y * y - R * R);
  return D > 0 ? Math.max(0, Math.sqrt(D) - B) : 0;
}
/** Champs ajoutés au boss : pr (protégé), nx (temps pendant lequel il reste découvert), pl (planètes : id, sorte, x, y, solidité, état), ce (rochers : [rayon, nombre de places] des anneaux, hauteur, angle des anneaux, [numéro] de
 *  ceux qui restent), tn (trou noir : x, y, rayon, ouvert, tout juste apparu, jusqu'où il attire), ry (rayon de l'alignement : angle, allumé), fg (constellation : étoiles, traits, étoiles plantées, état), bo (gueule ouverte), mn (nombre de mains qui tirent), nv (supernova : temps restant, de 1 à 0) */
export const mangeurVu = b => (b.k === 'mangeur' ? {
  pr: protege(b) ? 1 : undefined, nx: b.nu > 0 && !b.nova ? r2(b.nu) : undefined, bo: b.bouche || undefined, mn: b.mains ? 1 : undefined, nv: b.nova ? r2(cl(b.nova.t / b.td, 0, 1)) : undefined,
  pl: b.planetes.length ? b.planetes.map(q => [q.id, q.k, r1(q.x), r1(q.y), r2(cl(q.hp / q.max, 0, 1)), q.st, q.hurt > 0 ? 1 : 0]) : undefined,
  ce: b.ceinture ? { n: b.ceinture.anneaux, h: r2(1 - cl(b.ceinture.t / 1, 0, 1)), a: b.ceinture.a.map(r2), l: b.ceinture.l.map(o => o.i) } : undefined,
  tn: b.trou ? [r1(b.trou.x), r1(b.trou.y), r1(b.trou.r), b.trou.ouvert ? 1 : 0, b.trou.age < 6 ? 1 : 0, b.trou.portee] : undefined,
  ry: b.rayon ? [r2(b.rayon.a), b.rayon.allume ? 1 : 0] : undefined,
  fg: b.figure ? { p: b.figure.pts.map(p => p.map(Math.round)), l: b.figure.l, n: b.figure.st === 'tombe' ? b.figure.n : b.figure.pts.length, s: b.figure.st } : undefined } : undefined);
