// Boss du niveau 5 : Vélin l'Archiviste. Toutes les valeurs sont dans data/episodes.json.
//
// Il n'a presque rien à lui : il lit les joueurs, note leurs pouvoirs dans son livre avec leurs améliorations, et s'en sert contre
// eux. Le groupe affronte donc ses propres choix de level up. Les seize pouvoirs copiés sont dans copies.js.
//
//   lecture    un fil d'encre le relie à un joueur ; s'il tient jusqu'au bout, un pouvoir de plus dans son livre, qu'il lance aussitôt.
//              Un rayonnage entre eux, ou la distance, casse le fil : il perd sa page et reste un moment sans défense
//   vol        en phase 2, la même lecture prend le pouvoir au joueur : il ne peut plus s'en servir tant que la page n'est pas arrachée,
//              ou que le temps n'est pas écoulé (joueur.vole)
//   page       une parade parfaite sur un pouvoir copié l'arrache de son livre (copies.js)
//   rangement  à certains seuils de vie, les rayonnages glissent jusqu'au plan suivant (shared/arene.js) et écrasent qui s'y trouve
//   phase 2    à mi-vie : il lit tout ce qui lui manquait, et lance ses pouvoirs copiés deux par deux, le second choisi d'après le premier ; ses propres attaques en
//              appellent un aussi (SUITES)
//   illusions  en phase 2, il disparaît et revient au milieu de ses doubles. Chacun tient une page de son livre et la lance à son tour.
//              Tant qu'il en reste, lui aussi se contente de ses pouvoirs copiés : seule son ombre le trahit. Un coup de joueur efface
//              une illusion, qui éclate en encre
//   dernier    presque mort, il déchire son livre et lance toutes ses pages l'une après l'autre, de plus en plus vite. Au bout, il est
//              épuisé, sans défense, et ne ramasse que quelques pages. Une page arrachée avant son tour ne part pas. À plusieurs, des feuilles
//              tombent sur ceux qu'il ne vise pas
//
// États : entree → flotte (il se tient à distance de sa cible) → attaque → rec (il souffle, livre baissé) → flotte…
//   incante → (salve, tourne, charge)   un pouvoir copié
//   vise → salve                        ses plumes, une par joueur à tour de rôle
//   biffe                               il raye la salle de grands traits d'encre, l'un après l'autre
//   chut                                cercle de silence : qui y reste ne peut plus lancer de pouvoir pendant quelques secondes
//   repli → absent → retour             il se défait en pages et réapparaît ailleurs : trop longtemps au contact, sans vue sur sa
//                                       cible, ou pour surgir à côté d'elle avant un pouvoir de près
//   dechire → entre → incante… → epuise son dernier chapitre (b.rafale : les pages qui restent à lancer)
//   rate, sonne                         sans défense : lecture interrompue, foudre arrêtée, bouclier brisé, charge dans un mur
//
// Pour ajouter une attaque à lui : ses valeurs avec un « poids », une entrée dans ACTIONS et ses états dans ETATS ; la finir par finir().

import { hyp, cl, collision, vueLibre, distanceLibre, horsMurs, dansPilier, areneDe, RAYONNAGE } from '../shared/arene.js';
import { tourner } from './partie.js';
import { lancerTrait, norme } from './gladiateurs.js';
import { COPIES, annoncer, poser, parer, rendre, faireTaire, dansZone, cibles, etat, force, vers, dist, livres } from './copies.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const JOUEUR = 12;      // rayon d'un joueur
const AUTRES = 0.55;    // chance de changer de cible après une attaque (coop)
const conf = P => P.d.episodes.monstres.archiviste;
const nb = P => Math.max(1, P.joueurs.size);

export function creerArchiviste(P, c, pv) {
  const g = conf(P), { x, y } = P.arene.centre;
  const b = P.boss = { k: 'archiviste', x, y, z: 0, r: g.rayon, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: x, ty: y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult, furie: 0, vr: 0, sac: [], derniere: '', sens: 1,
    livre: [], tirage: [], page: null, buts: null, apres: null, copies: 1, lu: null, salve: null, moulin: null, elan: null, touches: new Set(),      // page : pouvoir copié en cours ; apres : celui qu'il lancera en réapparaissant ; copies : pouvoirs à lancer avant de souffler ; lu : joueur qu'il lit
    bouclier: null, cri: 0, criForce: 0, criArmure: 0, hate: 1, ancre: null,
    pres: 0, cache: 0, repliCd: g.repli.recharge, chapitre: 0,      // pres : temps passé avec un joueur au contact ; cache : sans voir sa cible
    suite: '', rafale: null, fin: 0, volCd: 0,      // volCd : temps avant qu'il puisse voler un pouvoir ; suite : ce qu'il vient de lancer, pour choisir la suite ; rafale : son dernier chapitre { reste, n, total } ; fin : il l'a commencé
    mirage: false, mirageCd: 0, mirages: 0, tourT: 0 };      // mirage : il va réapparaître avec des illusions ; mirages : combien de fois il l'a fait ; tourT : temps avant le sort de l'illusion suivante
  // Tout ce qui le blesse passe par là : le bouclier copié encaisse d'abord, le cri de guerre et le défi copiés l'endurcissent
  let hp = pv;
  Object.defineProperty(b, 'hp', { enumerable: true, get: () => hp, set(v) { hp = v < hp && v !== 0 ? hp - encaisser(P, b, hp - v) : v; } });
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(x), y: r1(y), big: 1 }, { k: 'phase', phase: 'boss' });
  for (const j of P.joueurs.values()) if (dist(j, b) < g.rayon + j.r + 40) j.inv = Math.max(j.inv, 1.5);
}

function encaisser(P, b, d) {
  if (b.cri > 0) d *= 100 / (100 + b.criArmure);
  if (b.st === 'epuise') d *= conf(P).dernier.faiblesse;
  const q = b.bouclier;
  if (!q) return d;
  const pris = Math.min(q.pv, d);
  q.pv -= pris;
  return d - pris;
}

// ---------- son livre ----------
const connait = (b, id) => b.livre.some(q => q.p === id);
/** Pouvoirs de ce joueur qu'il n'a pas encore */
const aLire = (b, j) => j.pv.filter(v => COPIES[v.id] && !connait(b, v.id));
/** Pouvoirs qu'il peut lui voler en phase 2 : un seul à la fois par joueur */
const aVoler = (b, g, j) => (j.vole ? [] : j.pv.filter(v => COPIES[v.id] && (connait(b, v.id) || b.livre.length < g.pages)));
const aPrendre = (b, g, j) => (b.furie ? aVoler(b, g, j) : aLire(b, j));
function voler(P, b, g, j, v) {
  let page = b.livre.find(q => q.p === v.id);
  if (page) Object.assign(page, { de: j.id, v }); else b.livre.push(page = { p: v.id, de: j.id, v });
  j.vole = { p: v.id, t: g.vol.duree, d: g.vol.duree };
  P.ev.push({ k: 'vole', x: r1(b.x), y: r1(b.y), id: j.id, p: v.id });
  return page;
}
function noter(P, b, j, v) {
  const page = { p: v.id, de: j.id, v };
  b.livre.push(page);
  P.ev.push({ k: 'page', x: r1(b.x), y: r1(b.y), id: j.id, p: v.id });
  return page;
}
const auHasard = (P, l) => l[Math.floor(P.alea() * l.length)];
// Une page par joueur, à tour de rôle, jusqu'à en avoir n (ou tout ce qu'il y a à lire)
function lireTous(P, b, n) {
  const l = P.joueursActifs();
  for (let tour = 0; tour < 4 && b.livre.length < n; tour++) for (const j of l) { const v = auHasard(P, aLire(b, j)); if (v && b.livre.length < n) noter(P, b, j, v); }
}

// ---------- choix d'une attaque ----------
const ACTIONS = {
  copie: { possible: (P, b, g, p) => jouables(P, b, g, p).length > 0, debut: ouvrir },
  plumes: { possible: (P, b, g, p) => vueLibre(b.x, b.y, p.x, p.y, P.arene), debut: (P, b, g) => etat(b, 'vise', g.plumes.preparation * hate(b, g)) },
  ratures: { debut: (P, b, g) => etat(b, 'biffe', g.ratures.preparation * hate(b, g)) },
  silence: { possible: (P, b, g, p) => !(p.silence > 0), debut(P, b, g, p) { b.tx = p.x; b.ty = p.y; etat(b, 'chut', g.silence.preparation); P.ev.push({ k: 'chut', x: r1(p.x), y: r1(p.y) }); } },
  lecture: {
    possible: (P, b, g) => !b.furie && b.livre.length < g.pages && !!aPortee(P, b, g).length,      // en phase 2, elle vient à son heure (volCd)
    debut(P, b, g) { const j = auHasard(P, aPortee(P, b, g)); b.lu = j.id; b.cible = j.id; if (b.furie) b.volCd = g.vol.recharge; etat(b, 'lecture', b.furie ? g.vol.lecture : g.lecture.duree); P.ev.push({ k: 'lit', x: r1(b.x), y: r1(b.y), id: j.id }); },
  },
};
const hate = (b, g) => (b.furie ? g.furie.hate : 1);      // en phase 2, il prépare tout un peu plus vite
const voit = (P, b, j) => vueLibre(b.x, b.y, j.x, j.y, P.arene);
const aPortee = (P, b, g) => P.joueursActifs().filter(j => aPrendre(b, g, j).length && dist(b, j) < g.lecture.portee * 0.85 && voit(P, b, j));
/** Pages dont il peut se servir maintenant contre p */
const jouables = (P, b, g, p) => (masque(P) ? tenables(b) : b.livre).filter(q => !((b.illusion ? b.pret : q.pret) > P.temps) && dIci(P, b, q, p));
const dIci = (P, b, q, p) => !(COPIES[q.p].vue && !voit(P, b, p)) && !(q.p === 'charge' && distanceLibre(b.x, b.y, vers(b, p), b.r, P.arene) < 120);

// Ce qu'il enchaîne de préférence après chaque attaque, dans l'ordre. Sans rien de cela dans son livre, il prend une page au hasard
const SUR_PLACE = ['meteore', 'pluie_de_fleches', 'fleche_percante', 'boule_de_feu'], AU_CONTACT = ['nova_de_givre', 'tourbillon', 'fracas', 'marteau_de_lumiere', 'defi'], TIRS = ['volee', 'chaine_eclairs', 'fleche_glacante', 'charge'], BOND = ['charge', 'fracas', 'tourbillon', 'defi'];
const SUITES = {
  nova_de_givre: SUR_PLACE, fleche_glacante: SUR_PLACE, fracas: SUR_PLACE,      // sa proie est ralentie : ce qui tombe où elle se trouve
  defi: AU_CONTACT, tourbillon: AU_CONTACT, charge: AU_CONTACT,      // les joueurs sont près de lui
  meteore: TIRS, pluie_de_fleches: TIRS, sol_consacre: TIRS, ratures: TIRS,      // il faut quitter la zone : il tire sur qui en sort
  plumes: BOND, volee: BOND, boule_de_feu: BOND, fleche_percante: BOND, chaine_eclairs: BOND, marteau_de_lumiere: BOND,      // on vient d'esquiver de loin : il est déjà là
  cri_de_guerre: ['charge', 'meteore', 'fleche_percante', 'tourbillon'],      // plus fort un moment : ses coups les plus lourds
  bouclier_sacre: BOND,      // à l'abri, il va au contact
  silence: ['charge', 'tourbillon', 'fracas', 'defi'],      // sans pouvoir pour se sortir de là
};

// Tirage « au sac », comme les autres boss : chaque action passe avant qu'une revienne ; deux copies de suite sont permises, ce sont d'autres pages
function choisirAction(P, b, g, p) {
  if (masque(P) && ACTIONS.copie.possible(P, b, g, p)) return 'copie';      // au milieu de ses illusions, il fait comme elles tant qu'il le peut
  const possible = a => (a !== b.derniere || a === 'copie') && (!ACTIONS[a].possible || ACTIONS[a].possible(P, b, g, p));
  for (let essai = 0; essai < 2; essai++) {
    const ok = b.sac.filter(possible);
    if (ok.length) { const a = auHasard(P, ok); b.sac.splice(b.sac.indexOf(a), 1); return a; }
    b.sac = Object.keys(ACTIONS).flatMap(a => Array(g[a].poids).fill(a));
  }
  return null;
}
// Après un premier pouvoir, celui qui va le mieux avec lui (une des deux meilleures suites) ; sinon les pages passent toutes avant qu'une revienne
function choisirPage(P, b, l) {
  b.tirage = b.tirage.filter(q => b.livre.includes(q));
  let ok = (SUITES[b.suite] || []).map(id => l.find(q => q.p === id && q !== b.page)).filter(Boolean).slice(0, 2);
  if (!ok.length) ok = l.filter(q => b.tirage.includes(q) && q !== b.page);
  if (!ok.length) { b.tirage = [...b.livre]; ok = l.filter(q => q !== b.page); }
  const q = auHasard(P, ok.length ? ok : l);
  b.tirage = b.tirage.filter(o => o !== q);
  return q;
}
// Ouvre son livre à une page : il l'annonce, ou surgit d'abord à côté de sa cible si le pouvoir ne porte pas jusqu'à elle
function ouvrir(P, b, g, p) {
  preparer(P, b, g, choisirPage(P, b, jouables(P, b, g, p)), p);
}
function preparer(P, b, g, page, p) {
  const proche = COPIES[page.p].proche?.(g.pouvoirs[page.p]);
  if (proche && dist(b, p) > proche) { b.apres = page; return replier(P, b, g); }
  incanter(P, b, g, page);
}
function incanter(P, b, g, page) {
  b.page = page; b.apres = null; b.buts = null; b.suite = page.p;
  etat(b, 'incante', Math.max(b.rafale ? g.dernier.minimum : 0, g.pouvoirs[page.p].preparation * hate(b, g) * allure(b, g)));
  P.ev.push({ k: 'incante', x: r1(b.x), y: r1(b.y), p: page.p, de: page.de });
}

// Fin d'une attaque : il enchaîne un autre pouvoir copié (phase 2), ou souffle
function finir(P, b, g, repos) {
  const actifs = P.joueursActifs();
  if (actifs.length > 1 && P.alea() < AUTRES) b.cible = auHasard(P, actifs).id;
  if (b.rafale) return etat(b, 'entre', g.dernier.entre * allure(b, g));
  if (--b.copies > 0 && actifs.length) { const p = P.joueurs.get(b.cible); if (p?.etat === 'ok' && jouables(P, b, g, p).some(q => q !== b.page)) return etat(b, 'entre', g.furie.entre); }
  etat(b, 'rec', repos);
}
/** Il a fini de souffler, ou repris ses esprits */
function reprendre(P, b, g) { if (b.rafale) etat(b, 'entre', 0); else etat(b, 'flotte', P.rnd(...(b.furie ? g.furie.pause : g.pause))); }
/** Sans défense : ce qu'il faisait est perdu */
function surprendre(P, b, st, duree) {
  b.salve = b.moulin = b.elan = b.lu = b.apres = null; b.copies = 0;
  etat(b, st, duree);
}

// ---------- repli ----------
function replier(P, b, g) {
  const c = g.repli;
  b.pres = b.cache = 0; b.repliCd = c.recharge; b.ancre = null;
  etat(b, 'repli', c.depart);
  P.ev.push({ k: 'repli', x: r1(b.x), y: r1(b.y) });
  poser(P, { q: 'pages', x: b.x, y: b.y, l: c.pages.rayon, t: c.pages.delai, degats: c.pages.degats * force(b) });
}
// Où réapparaître : à côté de sa cible s'il prépare un pouvoir de près, sinon loin de tous mais en vue d'elle
function reapparaitre(P, b, g, p) {
  const ar = P.arene, l = P.joueursActifs(), pres = b.apres && COPIES[b.apres.p].proche ? Math.min(95, COPIES[b.apres.p].proche(g.pouvoirs[b.apres.p]) - 20) : 0;
  let mieux = null, note = -1e9;
  for (let i = 0; i < 40; i++) {
    const a = P.rnd(0, 6.283), q = pres ? { x: p.x + Math.cos(a) * pres, y: p.y + Math.sin(a) * pres } : { x: P.rnd(ar.murs.x0, ar.murs.x1), y: P.rnd(ar.murs.y0, ar.murs.y1) };
    if (horsMurs(q.x, q.y, ar, b.r + 12) || ar.piliers.some(o => dist(o, q) < o.r + b.r + 4)) continue;
    const loin = Math.min(...l.map(j => dist(j, q))), n = (p && vueLibre(q.x, q.y, p.x, p.y, ar) ? 200 : 0) + Math.min(230, loin) - (p ? Math.max(0, dist(p, q) - 330) : 0);
    if (n > note) { note = n; mieux = q; }
  }
  if (mieux) { b.x = mieux.x; b.y = mieux.y; }
}

// ---------- illusions ----------
export const illusions = P => P.mobs.filter(m => m.k === 'illusion');
const masque = P => P.mobs.some(m => m.k === 'illusion');
// Pages qu'une illusion peut tenir : pas ce qui ne protège que lui
const A_LUI = new Set(['cri_de_guerre', 'bouclier_sacre']);
const tenables = b => b.livre.filter(q => !A_LUI.has(q.p));

/** Il se défait en pages ; à son retour, il ne sera plus seul (dedoubler) */
function disparaitre(P, b, g) {
  replier(P, b, g);
  b.mirage = true; b.mirageCd = g.illusion.recharge;
  P.ev.push({ k: 'mirage', x: r1(b.x), y: r1(b.y) });
}
// Des places loin les unes des autres et des joueurs, aux quatre coins de la salle
function places(P, n, r) {
  const ar = P.arene, joueurs = P.joueursActifs(), essais = [], l = [];
  while (essais.length < 60) {
    const q = { x: P.rnd(ar.murs.x0, ar.murs.x1), y: P.rnd(ar.murs.y0, ar.murs.y1) };
    if (!horsMurs(q.x, q.y, ar, r + 12) && !ar.piliers.some(o => dist(o, q) < o.r + r + 4)) essais.push(q);
  }
  const note = q => Math.min(170, ...joueurs.map(j => dist(j, q))) * 1.5 + Math.min(320, ...l.map(o => dist(o, q)));
  while (l.length < n) { const q = essais.reduce((a, b) => (note(b) > note(a) ? b : a)); l.push(q); essais.splice(essais.indexOf(q), 1); }
  return l;
}
/** Lui et ses illusions réapparaissent en même temps. Celles qui restaient de la fois d'avant s'effacent */
function dedoubler(P, b, g) {
  const s = P.d.episodes.monstres.illusion, n = g.illusion.nombre + g.illusion.parJoueurEnPlus * (nb(P) - 1), l = places(P, n + 1, b.r), actifs = P.joueursActifs();
  P.mobs = P.mobs.filter(m => m.k !== 'illusion' || void P.ev.push({ k: 'efface', x: r1(m.x), y: r1(m.y), id: m.id }));
  b.mirage = false; b.mirages++; b.tourT = P.rnd(...g.illusion.entre);
  Object.assign(b, l.splice(Math.floor(P.alea() * l.length), 1)[0]);
  // Chacune sa page, au hasard ; s'il n'y en a pas assez, plusieurs tiennent la même
  let sac = [];
  for (const [i, q] of l.entries()) {
    if (!sac.length) sac = [...tenables(b)];
    if (!sac.length) break;
    const page = sac.splice(Math.floor(P.alea() * sac.length), 1)[0], m = P.ajouterMob('illusion', q.x, q.y);
    Object.assign(m, { illusion: true, efface: false, z: 0, pret: 0, cible: actifs.length ? actifs[i % actifs.length].id : null, mult: b.mult * s.force, furie: 0, vr: 0, sens: P.alea() < 0.5 ? -1 : 1, dernier: 0,
      livre: [page], tirage: [], page: null, buts: null, apres: null, copies: 1, salve: null, moulin: null, elan: null, touches: new Set(), bouclier: null, cri: 0, criForce: 0, criArmure: 0, hate: 1, ancre: null, pres: 0, cache: 0, repliCd: 0 });
    const p = P.joueurs.get(m.cible); if (p) m.face = vers(m, p);
    etat(m, 'retour', g.repli.retour);
    P.ev.push({ k: 'retour', x: r1(m.x), y: r1(m.y), i: 1 });
  }
}
// Une seule illusion lance son sort à la fois : celle qui attend depuis le plus longtemps, parmi celles qui peuvent
function tourDeRole(P, b, g, dt) {
  const l = illusions(P);
  if (!l.length || l.some(m => m.st !== 'flotte' && m.st !== 'rec' && m.st !== 'rate' && m.st !== 'sonne') || (b.tourT -= dt) > 0) return;
  const pretes = l.filter(m => { const p = P.joueurs.get(m.cible); return m.st === 'flotte' && p?.etat === 'ok' && jouables(P, m, g, p).length; }).sort((m, o) => m.dernier - o.dernier);
  if (!pretes.length) { b.tourT = 0.2; return; }
  const m = pretes[0];
  m.dernier = P.temps; m.copies = 1; b.tourT = P.rnd(...g.illusion.entre);
  ouvrir(P, m, g, P.joueurs.get(m.cible));
}
/** Une illusion : elle flotte comme lui, sans rien faire tant que ce n'est pas son tour. dt : temps écoulé pour elle ; defi : le paladin qui l'a défiée */
export function stepIllusion(P, m, dt, defi) {
  const g = conf(P);
  let p = defi || P.joueurs.get(m.cible);
  if (!p || p.etat !== 'ok') p = P.plusProche(m.x, m.y);
  m.cible = p ? p.id : null;
  if (m.ancre && !(m.ancre.q ? P.sorts.includes(m.ancre) : (m.ancre.t -= dt) > 0)) m.ancre = null;
  m.cri -= dt;
  flotter(P, m, g, p, dt);
  if (m.st === 'flotte') for (const o of [P.boss, ...illusions(P)]) if (o && o !== m && o.z < 30) { const d = dist(m, o) || 1, l = m.r * 2 + 24; if (d < l) { m.x += (m.x - o.x) / d * (l - d) * 0.1; m.y += (m.y - o.y) / d * (l - d) * 0.1; } }
  collision(m, P.arene);
  m.tm -= dt;
  if (m.st === 'rec' || m.st === 'rate' || m.st === 'sonne') { if (m.tm <= 0) etat(m, 'flotte', 0); }
  else if (m.st !== 'flotte') ETATS[m.st].pas(P, m, g, p, dt, m.tm <= 0);
  m.r = m.z < 30 ? P.d.episodes.monstres.illusion.rayon : -1e6;      // défaite en pages, rien ne peut la toucher
}
/** Effacée par un joueur : l'encre dont elle était faite éclate un instant plus tard */
export function eclater(P, x, y, c, mult) { poser(P, { q: 'illusion', x, y, l: c.rayon, t: c.delai, degats: c.degats * mult }); }

// ---------- dernier chapitre ----------
// Multiplie ses préparations et ses pauses : de plus en plus vite, de la première à la dernière page
const allure = (b, g) => { const r = b.rafale; if (!r) return 1; const [de, a] = g.dernier.allure; return de + (a - de) * cl((r.n - 1) / Math.max(1, r.total - 1), 0, 1); };
/** Il déchire son livre : toutes ses pages vont y passer, plusieurs fois s'il en a peu, sans illusions autour de lui */
function dechirer(P, b, g) {
  P.mobs = P.mobs.filter(m => m.k !== 'illusion' || void P.ev.push({ k: 'efface', x: r1(m.x), y: r1(m.y), id: m.id }));
  b.fin = 1; b.ancre = b.apres = b.page = null; b.suite = '';
  const total = Math.max(b.livre.length, g.dernier.lancers + g.dernier.parJoueurEnPlus * (nb(P) - 1)); b.rafale = { reste: Array.from({ length: total }, (_, i) => b.livre[i % b.livre.length]), n: 0, total };
  etat(b, 'dechire', g.dernier.preparation);
  P.ev.push({ k: 'dechire', x: r1(b.x), y: r1(b.y) });
}
function pageSuivante(P, b, g, p) {
  const r = b.rafale;
  r.reste = r.reste.filter(q => b.livre.includes(q));
  if (!r.reste.length) return epuiser(P, b, g);
  if (!p) return etat(b, 'entre', 0.3);
  const ok = r.reste.filter(q => dIci(P, b, q, p)), page = choisirPage(P, b, ok.length ? ok : r.reste);
  r.reste.splice(r.reste.indexOf(page), 1); r.n++;
  // La page arrachée est pour sa cible ; sur chacun des autres joueurs tombe une poignée de feuilles
  const f = g.dernier.feuilles; for (const j of P.joueursActifs()) if (j !== p) poser(P, { q: 'pages', x: j.x, y: j.y, l: f.rayon, t: f.delai, degats: f.degats * force(b) });
  if (ok.length) return preparer(P, b, g, page, p);
  b.apres = page; replier(P, b, g);      // d'ici, il ne peut rien : il réapparaît en vue de sa cible
}
/** Il a tout lancé : les pouvoirs volés reviennent à leurs joueurs, et il n'aura plus que quelques pages en main */
function epuiser(P, b, g) {
  for (const j of P.joueurs.values()) rendre(P, j);
  while (b.livre.length > g.dernier.reprend) b.livre.splice(Math.floor(P.alea() * b.livre.length), 1);
  b.rafale = b.bouclier = b.ancre = b.page = null; b.cri = 0; b.copies = 0; b.suite = ''; b.tirage = []; b.mirageCd = g.illusion.recharge;
  etat(b, 'epuise', g.dernier.epuise);
  P.ev.push({ k: 'epuise', x: r1(b.x), y: r1(b.y) });
}

// ---------- rangement des rayonnages ----------
/** Couloirs que les rayonnages du plan suivant vont occuper */
export const futurs = P => areneDe(P.arene.id, P.brisees + 1).rayons.map(({ x, y, a }) => ({ f: 'l', x: x - Math.cos(a) * RAYONNAGE.longueur / 2, y: y - Math.sin(a) * RAYONNAGE.longueur / 2, a, l: RAYONNAGE.longueur, w: RAYONNAGE.epaisseur }));
function ranger(P, b, g) {
  const l = futurs(P);
  P.brisees = (P.brisees + 1) % P.arene.plans.length;
  P.ev.push({ k: 'range', x: r1(b.x), y: r1(b.y) });
  for (const j of P.joueurs.values()) {
    const touche = o => l.some(z => dansZone(z, o));
    if (!parer(P, j, touche, null) && j.etat === 'ok' && touche(j)) P.blesserJoueur(j, g.rangement.degats * b.mult, j.x - 1, j.y);
  }
}

// ---------- états ----------
// vitesse : allure ; conduite : 'distance' (défaut) ou 'cible' ; tourne : multiplie sa vitesse de rotation (0 : il ne se tourne plus)
// pas(P, b, g, p, dt, fini) : p, sa cible, peut manquer (tout le monde à terre) ; fini : la durée de l'état est écoulée
const ETATS = {
  entree: { pas(P, b, g, p, dt, fini) { if (!fini) return; lireTous(P, b, Math.max(2, nb(P))); etat(b, 'flotte', 0.7); } },
  flotte: {
    vitesse: g => g.vitesse, contact: true,
    pas(P, b, g, p, dt, fini) {
      if (!p) { b.tm = Math.max(b.tm, 0.3); return; }
      if (fini && b.furie && b.mirageCd <= 0 && !b.ancre && !b.bouclier && !(b.cri > 0) && tenables(b).length) return disparaitre(P, b, g);
      if (fini && b.furie && b.volCd <= 0 && !masque(P) && aPortee(P, b, g).length) return ACTIONS.lecture.debut(P, b, g);      // au milieu de ses illusions, le fil dirait lequel est le vrai
      if (b.repliCd <= 0 && !b.ancre && (b.pres >= g.repli.patience || b.cache >= g.repli.cache)) return replier(P, b, g);
      if (!fini) return;
      const a = choisirAction(P, b, g, p);
      if (!a) return b.repliCd <= 0 && !b.ancre ? replier(P, b, g) : etat(b, 'flotte', 0.3);
      b.derniere = a; b.suite = a === 'copie' ? '' : a; b.copies = b.furie && !masque(P) ? g.furie.copies : 1;      // en phase 2, un pouvoir copié suit chacune de ses attaques
      ACTIONS[a].debut(P, b, g, p);
    },
  },
  rec: { pas(P, b, g, p, dt, fini) { if (fini) reprendre(P, b, g); } },
  rate: { pas(P, b, g, p, dt, fini) { if (fini) reprendre(P, b, g); } },
  sonne: { tourne: 0, pas(P, b, g, p, dt, fini) { if (fini) reprendre(P, b, g); } },
  // Entre deux pouvoirs : le suivant est pour un joueur que le premier a ralenti ou fait taire, s'il y en a un
  entre: {
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      const pris = P.joueursActifs().filter(j => j.lent > 0 || j.silence > 0).sort((a, c) => dist(b, a) - dist(b, c))[0];
      if (pris) { p = pris; b.cible = p.id; }
      if (b.rafale) return pageSuivante(P, b, g, p);
      if (b.suite === 'silence' && !(p?.silence > 0)) return etat(b, 'rec', g.silence.recuperation);      // personne dans son cercle : rien à enchaîner
      if (p && jouables(P, b, g, p).length) ouvrir(P, b, g, p); else etat(b, 'rec', g.copie.recuperation);
    },
  },
  dechire: { pas(P, b, g, p, dt, fini) { if (fini) pageSuivante(P, b, g, p); } },
  epuise: { tourne: 0, pas(P, b, g, p, dt, fini) { if (fini) reprendre(P, b, g); } },

  // ---------- pouvoirs copiés ----------
  incante: {
    tourne: 1.6,
    pas(P, b, g, p, dt, fini) {
      const e = COPIES[b.page.p], c = g.pouvoirs[b.page.p];
      if (!b.vr && b.tm > (c.verrou || 0.2)) { if (p) e.vise?.(P, b, c, p); }
      else if (!b.vr) { b.vr = 1; if (p) e.vise?.(P, b, c, p); b.buts = e.buts ? e.buts(P, b, c) : null; }      // il vient encore de tourner : le but doit être dans la direction qui se verrouille
      if (!fini) return;
      if (c.recharge) (b.illusion ? b : b.page).pret = P.temps + c.recharge;      // ses protections ne s'enchaînent pas
      P.ev.push({ k: 'copie', x: r1(b.x), y: r1(b.y), p: b.page.p, ang: r2(b.face) });
      if (!e.jeter(P, b, c, b.page, p)) finir(P, b, g, g.copie.recuperation);
    },
  },
  // Projectiles l'un après l'autre, un joueur à la fois
  salve: {
    tourne: 2.5,
    pas(P, b, g, p, dt, fini) {
      const q = b.salve, l = cibles(P, b), j = l[q.i % Math.max(1, l.length)];
      if (j) b.face = norme(tourner(b.face, vers(b, j), dt * 12));
      if (!fini) return;
      if (j) {      // un tir sur deux anticipe sa course
        const t = q.i % 2 ? 0.8 * dist(b, j) / q.c.trait.vitesse : 0;
        lancerTrait(P, q.k, b, vers(b, { x: j.x + j.vx * t, y: j.y + j.vy * t }), b.r, q.c.trait, force(b), q.plus);
      }
      q.i++;
      if (--q.n > 0 && j) return etat(b, 'salve', q.c.intervalle);
      b.salve = null; finir(P, b, g, q.c.recuperation || g.copie.recuperation);
    },
  },
  tourne: {
    vitesse: (g, b) => b.moulin.c.vitesse, conduite: 'cible', tourne: 3,
    pas(P, b, g, p, dt, fini) {
      const { page, l, c } = b.moulin;
      for (const j of P.joueurs.values()) { const touche = o => dist(b, o) < l + JOUEUR; if (!parer(P, j, touche, page) && j.etat === 'ok' && touche(j)) P.blesserJoueur(j, c.degats * force(b), b.x, b.y); }
      for (const m of livres(P)) if (dist(b, m) < l + m.r) m.hp -= 60 * dt;
      if (!fini) return;
      b.moulin = null; finir(P, b, g, g.copie.recuperation);
    },
  },
  charge: {
    tourne: 0,
    pas(P, b, g, p, dt) {
      // On compte la distance parcourue, sans mesurer celle qui reste jusqu'au but : dévié ou arrêté par un mur, il finit quand même sa charge
      const { page, c, v } = b.elan, reste = b.elan.l, pas = Math.min(reste, v * (b.lent > 0 ? 0.6 : 1) * dt);
      b.elan.l -= pas;
      b.x += Math.cos(b.face) * pas; b.y += Math.sin(b.face) * pas;
      for (const j of P.joueurs.values()) { const touche = o => dist(b, o) < b.r + JOUEUR; if (!b.touches.has(j) && (parer(P, j, touche, page) || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, c.degats * force(b), b.x, b.y))) b.touches.add(j); }
      for (const m of livres(P)) if (!b.touches.has(m) && dist(b, m) < b.r + m.r) { b.touches.add(m); m.hp -= 40; m.hurt = 0.15; }
      if (reste - pas > 0.01) return;
      b.elan = null;
      if (!b.mur) return finir(P, b, g, g.copie.recuperation);
      P.ev.push({ k: 'choc', x: r1(b.x + Math.cos(b.face) * b.r), y: r1(b.y + Math.sin(b.face) * b.r) });
      surprendre(P, b, 'sonne', c.etourdi);
    },
  },

  // ---------- ce qui est à lui ----------
  vise: {
    tourne: 1.6,
    pas(P, b, g, p, dt, fini) { if (!fini) return; b.salve = { k: 'plume', n: g.plumes.nombre + g.plumes.parJoueurEnPlus * (nb(P) - 1), c: g.plumes, i: 0 }; etat(b, 'salve', 0); },
  },
  // Chaque trait traverse toute la salle en passant par un joueur, dans une direction au hasard
  biffe: {
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      const c = g.ratures, l = cibles(P, b), ar = { ...P.arene, piliers: [] };
      for (let i = 0; i < c.nombre + c.parJoueurEnPlus * (nb(P) - 1) && l.length; i++) {
        const j = l[i % l.length], a = P.rnd(0, Math.PI), avant = distanceLibre(j.x, j.y, a + Math.PI, 0, ar);
        poser(P, { q: 'rature', f: 'l', x: j.x - Math.cos(a) * avant, y: j.y - Math.sin(a) * avant, a, l: avant + distanceLibre(j.x, j.y, a, 0, ar), w: c.largeur, t: c.delai + i * c.intervalle, degats: c.degats * force(b) });
      }
      finir(P, b, g, c.recuperation);
    },
  },
  chut: {
    pas(P, b, g, p, dt, fini) {
      const c = g.silence;
      if (b.tm > c.preparation * 0.55 && p) { const d = dist({ x: b.tx, y: b.ty }, p), l = Math.min(d, 110 * dt), a = Math.atan2(p.y - b.ty, p.x - b.tx); b.tx += Math.cos(a) * l; b.ty += Math.sin(a) * l; }
      else b.vr = 1;
      if (!fini) return;
      poser(P, { q: 'silence', x: b.tx, y: b.ty, l: c.rayon, t: 0.001, degats: c.degats * force(b), effet: (P2, j) => { if (j.etat === 'ok') faireTaire(P2, j, c.duree); } });
      finir(P, b, g, c.recuperation);
    },
  },
  lecture: {
    pas(P, b, g, p, dt, fini) {
      const j = P.joueurs.get(b.lu);
      if (!j || j.etat !== 'ok' || dist(b, j) > g.lecture.portee || !voit(P, b, j)) {
        P.ev.push({ k: 'coupe', x: r1(b.x), y: r1(b.y), id: b.lu });
        return surprendre(P, b, 'rate', (b.furie ? g.vol : g.lecture).rate);
      }
      b.face = norme(tourner(b.face, vers(b, j), dt * 8));
      if (!fini) return;
      b.lu = null;
      const v = auHasard(P, aPrendre(b, g, j));
      if (!v) return finir(P, b, g, 0.3);
      b.cible = j.id; b.copies = b.furie ? g.furie.copies : 1;
      preparer(P, b, g, b.furie ? voler(P, b, g, j, v) : noter(P, b, j, v), j);
    },
  },
  repli: { tourne: 0, pas(P, b, g, p, dt, fini) { if (!fini) return; b.z = 99; etat(b, 'absent', b.mirage ? g.illusion.absence : g.repli.absence); } },
  absent: {
    tourne: 0,
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      const mirage = b.mirage;
      if (mirage) dedoubler(P, b, g); else reapparaitre(P, b, g, p);
      b.z = 0;
      if (p) b.face = vers(b, p);
      etat(b, 'retour', g.repli.retour);
      P.ev.push({ k: 'retour', x: r1(b.x), y: r1(b.y), i: b.illusion || mirage ? 1 : undefined });
      if (mirage) P.ev.push({ k: 'dedouble', x: r1(P.arene.centre.x), y: r1(P.arene.centre.y) });      // un seul son, au centre : il ne dit pas où est le vrai
    },
  },
  retour: {
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      if (b.apres && b.livre.includes(b.apres)) return incanter(P, b, g, b.apres);
      b.apres = null; etat(b, b.rafale ? 'entre' : 'flotte', 0.35);
    },
  },
  range: { pas(P, b, g, p, dt, fini) { if (!fini) return; ranger(P, b, g); etat(b, 'rec', g.rangement.recuperation); } },
  cri: {
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      ranger(P, b, g);
      etat(b, 'flotte', 0.4);
    },
  },
};

// Mi-vie : il lit d'un coup tout ce qui lui manque, les livres s'envolent des murs et les rayonnages changent de place
function dechainer(P, b, g) {
  b.furie = 1; b.sac = []; b.tirage = []; b.mirageCd = g.illusion.premiere; b.volCd = g.vol.premiere;
  etat(b, 'cri', g.furie.cri);
  P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  lireTous(P, b, g.pages);
  const c = P.confEpisode(), r = c.boss.renforts, portes = P.arene.portes, n = r.furie.entree + r.furie.parJoueurEnPlus * (nb(P) - 1);
  for (let i = 0; i < n; i++) { const q = portes[i % portes.length]; P.ajouterMob(P.variante(r.monstre), q.x, q.y, c.mult); P.ev.push({ k: 'spawn', x: q.x, y: q.y }); }
}

function flotter(P, b, g, p, dt) {
  const e = ETATS[b.st], but = b.ancre || p;
  if (p && e.tourne !== 0 && !b.vr) b.face = norme(tourner(b.face, vers(b, p), dt * g.virage * (e.tourne || 1)));
  if (!e.vitesse || !but) return;
  const v = e.vitesse(g, b) * (b.lent > 0 ? 0.6 : 1) * dt, d = dist(b, but), a = vers(b, but);
  let dx = 0, dy = 0;
  if (b.ancre || e.conduite === 'cible') { if (d > (b.ancre ? 6 : 24)) { dx = Math.cos(a); dy = Math.sin(a); } }
  else {
    // Il garde ses distances et dérive autour de sa cible ; dos au mur, il repart de l'autre côté
    const f = cl((d - g.distance) / 60, -0.65, 1);
    dx = Math.cos(a) * f - Math.sin(a) * b.sens * 0.45; dy = Math.sin(a) * f + Math.cos(a) * b.sens * 0.45;
    if (horsMurs(b.x + dx * 40, b.y + dy * 40, P.arene, b.r) || dansPilier(b.x + dx * (b.r + 14), b.y + dy * (b.r + 14), P.arene)) b.sens = P.alea() < dt * 3 ? -b.sens : b.sens;
  }
  const l = Math.min(v, b.ancre || e.conduite === 'cible' ? d : 1e9);
  b.x += dx * l; b.y += dy * l;
}

export function stepArchiviste(P, b, dt) {
  const g = conf(P);
  let p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  if (b.ancre && !(b.ancre.q ? P.sorts.includes(b.ancre) : (b.ancre.t -= dt) > 0)) b.ancre = null;      // un sort au sol, ou un simple délai
  b.cri -= dt; b.repliCd -= dt; b.mirageCd -= dt; b.volCd -= dt; if (b.cri <= 0) b.hate = 1;
  // Seuils de vie : il attend d'avoir fini ce qu'il faisait
  if (b.st === 'flotte' || b.st === 'rec') {
    if (!b.furie && b.hp <= b.max * g.furie.seuil) { b.chapitre = Math.max(b.chapitre, 1); dechainer(P, b, g); }
    else if (b.chapitre < g.chapitres.length && b.hp <= b.max * g.chapitres[b.chapitre] && (b.chapitre < 1 || b.furie)) { b.chapitre++; b.ancre = null; etat(b, 'range', g.rangement.preparation); P.ev.push({ k: 'gronde', x: r1(b.x), y: r1(b.y) }); }
    else if (b.furie && !b.fin && b.livre.length && b.hp <= b.max * g.dernier.seuil) dechirer(P, b, g);
  }
  if (b.bouclier) protege(P, b, g, dt);
  tourDeRole(P, b, g, dt);
  b.pres = b.z < 30 && P.joueursActifs().some(j => dist(b, j) < g.repli.portee) ? b.pres + dt : Math.max(0, b.pres - dt * 2);
  b.cache = p && b.z < 30 && !voit(P, b, p) ? b.cache + dt : 0;
  flotter(P, b, g, p, dt);
  collision(b, P.arene);
  if (ETATS[b.st].contact) P.contactBoss(b, g.degatsContact * b.mult);
  b.tm -= dt * (b.st === 'flotte' && b.lent > 0 ? 0.6 : 1);
  ETATS[b.st].pas(P, b, g, p, dt, b.tm <= 0);
}

// Bouclier copié : brisé à temps, il l'étourdit ; sinon il éclate autour de lui
function protege(P, b, g, dt) {
  const q = b.bouclier, c = q.c.eclat;
  q.t -= dt;
  if (q.pv <= 0) {
    b.bouclier = null;
    P.ev.push({ k: 'fend', x: r1(b.x), y: r1(b.y) });
    if (b.z < 30 && !['cri', 'range', 'dechire'].includes(b.st)) surprendre(P, b, 'sonne', g.sonne);
  } else if (q.t <= 0) {
    b.bouclier = null;
    poser(P, { q: 'bouclier_sacre', x: b.x, y: b.y, l: c.rayon, t: c.delai, degats: c.degats * force(b), page: q.page });
  }
}

/** Temps avant qu'une boule de feu copiée arrive à son but */
export const reste = a => Math.max(0, hyp(a.but.x - a.x, a.but.y - a.y) / a.c.vitesse);
/** Zones annoncées au sol (format décrit dans gladiateurs.js, traitsVus), celles des sorts posés comprises */
export function annoncesArchiviste(P) {
  const l = P.sorts.filter(z => z.t > 0 && z.td > 0.05).map(z => ({ id: 's' + z.id, f: z.f, x: r1(z.x), y: r1(z.y), a: r2(z.a), l: Math.round(z.l), w: z.w, o: z.o, k: r2(cl(1 - z.t / z.td, 0, 1)), v: 1 }));
  for (const a of P.traits) if (a.but) l.push({ id: 't' + a.id, f: 'c', x: r1(a.but.x), y: r1(a.but.y), a: 0, l: Math.round(a.but.l), k: r2(cl(1 - reste(a) / a.but.t, 0, 1)), v: 1 });      // boules de feu en vol
  const b = P.boss;
  if (!b || b.k !== 'archiviste' || b.dead > 0) return l;
  for (const m of [b, ...illusions(P)]) annoncesDe(P, m, l);
  return l;
}
function annoncesDe(P, b, l) {
  const g = conf(P), k = r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), ajouter = (z, i, plus) => l.push({ id: (b.illusion ? 'i' + b.id + '_' : 'b') + i, f: z.f, x: r1(z.x), y: r1(z.y), a: r2(z.a || 0), l: Math.round(z.l), w: z.w, o: z.o && r2(z.o), c: z.c, k, v: b.vr, ...plus });
  if (b.st === 'incante') annoncer(P, b, g.pouvoirs[b.page.p], b.page).forEach((z, i) => ajouter(z, i));
  else if (b.st === 'tourne') ajouter({ f: 'c', x: b.x, y: b.y, l: b.moulin.l }, 0, { k: 1, v: 1 });
  else if (b.st === 'charge') ajouter({ f: 'l', x: b.x, y: b.y, a: b.face, l: hyp(b.tx - b.x, b.ty - b.y) + b.r, w: b.r * 2 }, 0, { k: 1, v: 1 });
  else if (b.st === 'chut') ajouter({ f: 'c', x: b.tx, y: b.ty, l: g.silence.rayon }, 0);
  else if (b.st === 'range' || b.st === 'cri') futurs(P).forEach((z, i) => ajouter(z, i, { v: 1 }));
}

const enCours = b => (b.page && ['incante', 'salve', 'tourne', 'charge'].includes(b.st) && !(b.st === 'salve' && b.salve?.k === 'plume') ? b.page.p : undefined);
/** Une illusion se montre comme lui : mêmes champs, une seule page dans son livre */
export const illusionVue = m => (m.k === 'illusion' ? { st: m.st, tm: r2(m.tm), td: m.td, li: m.livre.map(q => [q.p, q.de]), so: enCours(m), cr: m.cri > 0 ? 1 : undefined } : undefined);
/** Ce que les navigateurs montrent de lui : livre ouvert (li : [pouvoir, joueur]), dernier chapitre (rf), pouvoir en cours (so), joueur qu'il lit (lu), bouclier (bo), cri (cr) */
export function archivisteVu(b) {
  if (b.k !== 'archiviste') return undefined;
  const r = b.rafale, l = r ? b.livre.filter(q => r.reste.includes(q) || q === b.apres || q === b.page && enCours(b)) : b.livre;      // les pages déjà lancées ont quitté son livre
  return { li: l.map(q => [q.p, q.de]), rf: r ? 1 : undefined, so: enCours(b), lu: b.lu || undefined, bo: b.bouclier ? r2(Math.max(0.02, b.bouclier.pv / b.bouclier.max)) : undefined, cr: b.cri > 0 ? 1 : undefined };
}
/** Sorts au sol, pour ceux que le navigateur dessine comme les zones des joueurs (pluie, météore, sol consacré) */
export const sortsVus = P => P.sorts.filter(z => ['pluie_de_fleches', 'meteore', 'sol_consacre'].includes(z.q)).map(z => ({ id: 's' + z.id, k: { meteore: 'm', sol_consacre: 's' }[z.q], x: r1(z.x), y: r1(z.y), r: Math.round(z.l), d: z.t > 0 ? r2(z.t) : 0, dt: z.td, t: z.q === 'sol_consacre' ? r2(Math.max(0, z.tenue)) : undefined, mal: 1 }));
