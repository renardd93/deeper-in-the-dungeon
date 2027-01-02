// Boss du niveau 3 : Nessos, un centaure qui ne s'arrête jamais. Toutes les valeurs sont dans data/episodes.json.
//
// Quoi qu'il fasse, il avance : chaque état donne une allure (vitesse) et une conduite (où aller), et « avancer » le fait
// tourner avant les murs et les colonnes. Une parade parfaite ou le givre le ralentissent sans jamais l'immobiliser.
//
// États : entree → galop (il frôle sa cible, s'éloigne, revient) → attaque → galop → attaque… → trot (il souffle : plus lent
// qu'un joueur, sans danger au contact, c'est le moment de le frapper) → galop
// Son repos se mérite : il enchaîne plusieurs attaques (« attaques ») avant de souffler. Une parade parfaite le fait souffler
// tout de suite, quoi qu'il fasse.
//   hache → tournoie   il dégaine sa double hache, qui fait ensuite plusieurs tours autour de lui pendant qu'il poursuit sa cible
//   arc → tir          il tourne à distance en tirant des flèches, une sur deux anticipe la course de sa cible
//   elan → ruee        accélérations : couloir annoncé, direction verrouillée, puis il fonce ; plusieurs de suite
//   arme → elan ou moulinet → rattrape    il lance sa hache à travers l'arène et, pendant qu'elle vole, il fonce ou lance son
//                      lasso ; s'il a fini avant elle, il galope à mains nues jusqu'à ce qu'elle lui revienne
//   moulinet → jette → traine   lasso : il attrape un joueur et le traîne dans le sable (corde à couper, voir « lasso »)
//   poussiere → tir    il galope autour de sa cible en soulevant un nuage de sable, puis tire à travers : ni ligne de visée ni flèche visibles dedans
//   cri                phase 2, à mi-vie : les grilles s'ouvrent, des gladiateurs entrent ; ensuite l'arc et les ruées s'enchaînent
//
// La ruade n'est pas un état : quoi qu'il soit en train de faire (états marqués « arriere »), un joueur resté derrière lui est
// projeté au loin, sans qu'il ralentisse.
//
// Les colonnes n'arrêtent ni sa ruée ni sa hache : elles les renversent (briser), jusqu'à la fin de l'épisode.
//
// Pour ajouter une attaque :
//   1. ses valeurs dans data/episodes.json, sous « centaure », avec un « poids » (nombre d'exemplaires dans le sac) ;
//   2. une entrée dans ATTAQUES (debut) et ses états dans ETATS ; la finir par finir() ;
//   3. au besoin, sa zone au sol dans annoncesCentaure, sa posture dans client/js/centaure.js (POSTURES), et le danger pour les
//      bots dans server/bots.js (dangers).

import { hyp, cl, collision, distanceLibre, areneDe } from '../shared/arene.js';
import { tourner } from './partie.js';
import { lancerTrait, norme, faireSigne, appelerGarde } from './gladiateurs.js';
import { saisir } from './crypte.js';
import { refleter } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const TOUR = Math.PI * 2;
const JOUEUR = 12;      // rayon d'un joueur
const AUTRES = 0.5;     // chance de changer de cible après une attaque (coop)
const COURSE = 120;     // course minimale d'une ruée
const MARGE = 14;       // il s'arrête de foncer juste avant le mur : s'y coller ne protège pas
const conf = P => P.d.episodes.monstres.centaure;
const murs = P => areneDe(P.arene.id, -1);      // l'arène sans ses colonnes : ce qui arrête vraiment sa ruée
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(norme(a - b));

function etat(b, st, duree) { b.st = st; b.tm = b.td = duree; b.vr = 0; }

export function creerCentaure(P, c, pv) {
  const g = conf(P), x = P.arene.centre.x, y = P.arene.murs.y0 + g.rayon + 2;      // sous la grande porte
  P.boss = { k: 'centaure', x, y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: x, ty: y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult, sac: [], derniere: '', iCible: 0, vr: 0,
    v: g.galop, vise: Math.PI / 2, lame: 0, sens: 1, cote: 1, passe: 0, attente: 0, age: 0, touches: new Set(), coupes: new Map(),
    furie: 0, fleches: 0, ruees: 0, premiere: false, volee: 0, voile: 0, trace: 0, bouffee: false, corde: null, suite: g.attaques, fige0: 0, signal: null, garde: null, dos: 0, ruade: 0, ruadeCd: 0 };      // voile : il tire depuis son nuage ; trace : distance depuis la dernière bouffée ; dos : temps passé par un joueur derrière lui
                                                                                      // suite : attaques avant de souffler ; signal : rétiaire à qui il a fait signe ; garde : mirmillon qui le couvre
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(x), y: r1(y), big: 1 }, { k: 'phase', phase: 'boss' });
}

// ---------- attaques ----------
// debut(P, b, g, p) : passe dans le premier état de l'attaque ; possible(P, b, g, p) : absent, elle l'est toujours
const ATTAQUES = {
  hache: { possible: P => !hacheVole(P), debut: (P, b, g) => etat(b, 'hache', g.hache.preparation) },
  arc: {
    debut(P, b, g, p) {
      viserTous(P, b, p, g.arc);
      b.ruees = b.furie ? 1 : 0; b.premiere = false;      // phase 2 : ses flèches finissent par une ruée
      etat(b, 'arc', g.arc.preparation);
    },
  },
  ruee: { debut(P, b, g, p) { b.ruees = b.furie ? g.furie.ruees : g.ruee.nombre; b.premiere = true; elancer(b, faireSigne(P, b, g.signal, p) ? g.signal.preparation : g.ruee.preparation); } },
  jet: { possible: P => !hacheVole(P), debut: (P, b, g) => etat(b, 'arme', g.jet.preparation) },
  lasso: { possible: (P, b, g, p) => !p.prise && p.repit <= 0 && p.imm <= 0, debut(P, b, g) { b.corde = null; etat(b, 'moulinet', g.lasso.preparation); } },
  sable: { debut(P, b, g, p) { viserTous(P, b, p, g.sable.tir); b.ruees = 0; b.voile = 1; b.trace = 1e9; etat(b, 'poussiere', g.sable.duree); } },
};
// Une flèche par joueur à tour de rôle, en commençant par sa cible
function viserTous(P, b, p, c) {
  b.fleches = c.nombre + c.parJoueurEnPlus * (Math.max(1, P.joueurs.size) - 1);
  b.volee = 0; b.iCible = Math.max(0, P.joueursActifs().indexOf(p));
}
function elancer(b, duree) { b.attente = 0; b.recule = false; etat(b, 'elan', duree); }

// Tirage « au sac », comme les autres boss : chaque attaque passe avant qu'une revienne, jamais deux fois la même de suite
function choisirAttaque(P, b, g, p) {
  const possible = a => a !== b.derniere && (!ATTAQUES[a].possible || ATTAQUES[a].possible(P, b, g, p));
  for (let essai = 0; essai < 2; essai++) {
    const ok = b.sac.filter(possible);
    if (ok.length) {
      const a = ok[Math.floor(P.alea() * ok.length)];
      b.sac.splice(b.sac.indexOf(a), 1);
      return a;
    }
    b.sac = Object.keys(ATTAQUES).flatMap(a => Array(g[a].poids).fill(a));
  }
  return Object.keys(ATTAQUES).find(possible);
}

// Fin d'une attaque : il en enchaîne une autre, ou souffle s'il en a fait assez
function finir(P, b, g) {
  b.voile = 0;
  if (hacheVole(P)) return etat(b, 'rattrape', 0);
  const actifs = P.joueursActifs();
  if (actifs.length > 1 && P.alea() < AUTRES) b.cible = actifs[Math.floor(P.alea() * actifs.length)].id;
  if (--b.suite > 0 && actifs.length) return etat(b, 'galop', P.rnd(...g.entre));
  souffler(P, b, g);
}
// Il repasse au trot et reprend son souffle. pris : une parade parfaite l'a surpris, aucun mirmillon n'a le temps de venir le couvrir
function souffler(P, b, g, pris) {
  etat(b, 'trot', pris ? g.surpris : b.furie ? g.furie.souffle : g.souffle);
  b.voile = 0; b.ruade = b.dos = 0; b.signal = null;
  b.suite = serie(P, b, g);
  b.garde = pris ? null : appelerGarde(P, b);
}
// Attaques qu'il enchaîne avant de souffler : une de plus à partir de trois joueurs, qui le surprennent plus souvent
const serie = (P, b, g) => (b.furie ? g.furie.attaques : g.attaques) + (P.joueurs.size > 2 ? 1 : 0);
const hacheVole = P => P.traits.some(a => a.k === 'hache');

// Il vise jusqu'au dernier moment. Lancé au galop, il vise depuis l'endroit d'où le tir partira. avance : part de la course de sa cible qu'il anticipe
function viser(b, q, vitesse, avance, pas) {
  const t = hyp(q.x - b.x, q.y - b.y) / vitesse * avance, l = b.v * Math.max(0, b.tm), depart = { x: b.x + Math.cos(b.face) * l, y: b.y + Math.sin(b.face) * l };
  b.vise = norme(tourner(b.vise, vers(depart, { x: q.x + q.vx * t, y: q.y + q.vy * t }), pas));
}

// ---------- états ----------
// vitesse : allure visée ; virage : multiplie sa vitesse de rotation ; conduite : voir CONDUITES ; contact : il piétine ceux qu'il touche ;
// arriere : il rue si un joueur reste derrière lui
// pas(P, b, g, p, dt, fini) : p, sa cible, peut manquer (tout le monde à terre) ; fini : la durée de l'état est écoulée
const ETATS = {
  entree: { vitesse: g => g.galop, conduite: 'devant', pas(P, b, g, p, dt, fini) { if (fini) etat(b, 'galop', 0.8); } },
  galop: {
    vitesse: g => g.galop, conduite: 'passe', contact: true, arriere: true,
    pas(P, b, g, p, dt, fini) {
      if (!p) { b.tm = Math.max(b.tm, 0.3); return; }
      if (!fini) return;
      const a = b.derniere = choisirAttaque(P, b, g, p);
      ATTAQUES[a].debut(P, b, g, p);
    },
  },
  trot: { vitesse: g => g.trot, conduite: 'large', arriere: true, pas(P, b, g, p, dt, fini) { if (!fini) return; b.garde = null; etat(b, 'galop', P.rnd(...(b.furie ? g.furie.pause : g.pause))); } },
  cri: { vitesse: g => g.galop, conduite: 'tour', pas(P, b, g, p, dt, fini) { if (fini) etat(b, 'galop', 0.4); } },

  // ---------- double hache ----------
  hache: {
    vitesse: g => g.hache.vitesse, conduite: 'cible',
    pas(P, b, g, p, dt, fini) {
      if (!fini) return;
      etat(b, 'tournoie', g.hache.duree);
      b.lame = norme(b.face - 1); b.age = 0; b.coupes = new Map();
      P.ev.push({ k: 'hache', x: r1(b.x), y: r1(b.y), r: g.hache.rayon });
    },
  },
  tournoie: {
    vitesse: g => g.hache.vitesse, conduite: 'cible',
    pas(P, b, g, p, dt, fini) { moudre(P, b, g.hache, dt); if (fini) finir(P, b, g); },
  },

  // ---------- arc ----------
  arc: {
    vitesse: g => g.arc.vitesse, conduite: 'large', contact: true, arriere: true,
    pas(P, b, g, p, dt, fini) {
      if (p) b.vise = norme(tourner(b.vise, vers(b, p), dt * 7));
      if (fini) etat(b, 'tir', g.arc.intervalle * 0.6);
    },
  },
  tir: {
    vitesse: g => g.arc.vitesse, conduite: 'large', contact: true, arriere: true,
    pas(P, b, g, p, dt, fini) {
      const c = b.voile ? g.sable.tir : g.arc, actifs = P.joueursActifs(), q = actifs[b.iCible % actifs.length];
      if (!q) return finir(P, b, g);
      if (b.voile) soulever(P, b, g);
      if (b.tm > c.verrou) viser(b, q, g.arc.trait.vitesse, b.fleches % 2 ? 0 : 1, dt * 14); else b.vr = 1;
      if (!fini) return;
      lancerTrait(P, 'fleche', b, b.vise, b.r, g.arc.trait, b.mult);
      b.iCible++;
      if (--b.fleches > 0) etat(b, 'tir', b.volee ? g.furie.intervalle : c.intervalle);
      else if (b.ruees > 0) elancer(b, g.ruee.relance);
      else finir(P, b, g);
    },
  },

  // ---------- nuage de sable ----------
  poussiere: {
    vitesse: g => g.sable.vitesse, virage: 1.4, conduite: 'large', contact: true, arriere: true,
    pas(P, b, g, p, dt, fini) {
      soulever(P, b, g);
      if (p) b.vise = norme(tourner(b.vise, vers(b, p), dt * 7));
      if (fini) etat(b, 'tir', g.sable.tir.intervalle);
    },
  },

  // ---------- hache lancée ----------
  arme: {
    vitesse: g => g.jet.vitesse, conduite: 'large',
    pas(P, b, g, p, dt, fini) {
      const c = g.jet;
      if (b.tm <= c.verrou) b.vr = 1; else if (p) viser(b, p, c.trait.vitesse, 0.5, dt * 9);
      if (!fini) return;
      const l = distanceLibre(b.x, b.y, b.vise, 0, P.arene);      // jusqu'au mur ou à la première colonne
      lancerTrait(P, 'hache', b, b.vise, b.r, c.trait, b.mult, { pas: volerHache, touches: new Set(), retour: 0, bx: b.x + Math.cos(b.vise) * (l - 10), by: b.y + Math.sin(b.vise) * (l - 10) });
      // Pendant qu'elle vole, un second danger : le lasso ou une ruée
      if (p && P.alea() < 0.5 && ATTAQUES.lasso.possible(P, b, g, p)) { b.derniere = 'lasso'; b.corde = null; return etat(b, 'moulinet', c.lasso); }
      b.derniere = 'ruee'; b.ruees = 1; b.premiere = false; elancer(b, c.ruee);
    },
  },
  rattrape: { vitesse: g => g.arc.vitesse, conduite: 'large', contact: true, arriere: true, pas(P, b, g) { if (!hacheVole(P)) finir(P, b, g); } },

  // ---------- lasso ----------
  moulinet: {
    vitesse: g => g.lasso.vitesse, conduite: 'large',
    pas(P, b, g, p, dt, fini) {
      const c = g.lasso;
      if (b.tm <= c.verrou) b.vr = 1; else if (p) viser(b, p, c.trait.vitesse, 1, dt * 9);
      if (!fini) return;
      lancerTrait(P, 'lasso', b, b.vise, b.r, c.trait, b.mult, { effet: attraper });
      etat(b, 'jette', 0);
    },
  },
  jette: { vitesse: g => g.lasso.vitesse, conduite: 'large', pas(P, b, g) { if (b.corde) etat(b, 'traine', g.lasso.duree); else if (!P.traits.some(a => a.k === 'lasso')) finir(P, b, g); } },
  traine: {
    vitesse: g => g.lasso.allure, conduite: 'tour',
    pas(P, b, g, p, dt) {
      const c = b.corde, j = c && c.j;
      if (!c || c.hp <= 0 || P.joueurs.get(j.id) !== j || !j.prise || j.prise.o !== c) { b.corde = null; return finir(P, b, g); }      // libéré, ou tombé
      c.l = Math.max(g.lasso.longueur, c.l - g.lasso.tire * dt);      // il ramène d'abord sa prise vers lui
      const d = hyp(j.x - b.x, j.y - b.y);
      if (d <= c.l) return;
      const k = c.l / d;
      j.x = b.x + (j.x - b.x) * k; j.y = b.y + (j.y - b.y) * k; j.kx = j.ky = 0;
      collision(j, P.arene);
      if (hyp(j.x - b.x, j.y - b.y) > c.l + 60) couperCorde(P, 1e9);      // coincé derrière une colonne : la corde casse
    },
  },

  // ---------- accélérations ----------
  elan: {
    vitesse: g => g.ruee.appel, virage: 1.7, conduite: 'aligne', contact: true,
    pas(P, b, g, p, dt, fini) {
      const c = g.ruee;
      if (!b.vr) {
        const l = p ? viserRuee(P, b, c, p) : 0;
        if (b.tm > c.verrou) return;
        if (l < COURSE || ecart(b.face, vers(b, p)) > 0.3) {      // mal placé : il manœuvre encore un peu, ou renonce
          b.tm = c.verrou; b.attente += dt;
          if (p && b.attente <= 2.2) return;
          if (p && b.premiere) ATTAQUES.arc.debut(P, b, g, p); else finir(P, b, g);      // toujours pas de champ : il sort son arc
          return;
        }
        b.vr = 1;      // direction verrouillée : c'est le moment de s'écarter
      }
      if (!fini) return;
      const { tx, ty } = b;
      etat(b, 'ruee', hyp(tx - b.x, ty - b.y) / c.vitesse);
      b.vr = 1; b.touches = new Set(); b.v = Math.max(b.v, c.vitesse * 0.6);
      P.ev.push({ k: 'elance', x: r1(b.x), y: r1(b.y), ang: r2(b.face) });
    },
  },
  ruee: {
    vitesse: g => g.ruee.vitesse, conduite: 'couloir',
    pas(P, b, g, p) {
      P.percuter(b, g.ruee.degats * b.mult, g.degatsGladiateurs);
      if ((b.tx - b.x) * Math.cos(b.face) + (b.ty - b.y) * Math.sin(b.face) > 0) return;      // pas encore au bout du couloir
      b.v = Math.min(b.v, g.galop * 1.4);
      P.ev.push({ k: 'derape', x: r1(b.x), y: r1(b.y), ang: r2(b.face) });
      b.premiere = false;
      if (--b.ruees <= 0) return finir(P, b, g);
      if (!b.furie) return elancer(b, g.ruee.relance);
      b.fleches = g.furie.fleches; b.volee = 1; b.iCible = Math.max(0, P.joueursActifs().indexOf(p));      // phase 2 : quelques flèches avant de repartir
      etat(b, 'tir', g.furie.intervalle);
    },
  },
};

// La hache part jusqu'au mur, puis revient vers lui, où qu'il soit : elle peut toucher chacun une fois à l'aller et une fois au
// retour (sauf le joueur pris au lasso, qui ne peut pas l'éviter). À l'aller, le bouclier levé d'un paladin la renvoie, et une
// colonne aussi, mais elle n'y résiste pas. @returns vrai quand il l'a rattrapée
/** Ses coups touchent aussi ses gladiateurs, mais bien moins fort que les joueurs */
function bousculer(P, m) { m.hp -= conf(P).degatsGladiateurs; m.hurt = 0.15; }

function volerHache(P, a, dt) {
  const b = a.de, c = a.c, bx = a.retour ? b.x : a.bx, by = a.retour ? b.y : a.by, d = hyp(bx - a.x, by - a.y), l = (a.retour ? c.retour : c.vitesse) * dt;
  if (a.retour && d < b.r + l) { P.ev.push({ k: 'rattrape', x: r1(b.x), y: r1(b.y) }); return true; }
  a.ang = vers(a, { x: bx, y: by }); a.vx = Math.cos(a.ang) * l / dt; a.vy = Math.sin(a.ang) * l / dt;
  a.x += Math.cos(a.ang) * Math.min(l, d); a.y += Math.sin(a.ang) * Math.min(l, d);
  let pare = !a.retour && P.parer(a, a.r);
  const touche = o => hyp(o.x - a.x, o.y - a.y) < a.r + JOUEUR;
  // Miroir de poche : à l'aller, elle repart comme devant un bouclier
  if (!pare) for (const j of P.joueurs.values()) if (!a.touches.has(j) && !j.prise && touche(j) && refleter(P, j, a, b)) { a.touches.add(j); pare = !a.retour; break; }
  for (const j of P.joueurs.values()) if (!a.touches.has(j) && !j.prise && (P.parfaite(j, b, touche) || !pare && j.etat === 'ok' && touche(j) && P.blesserJoueur(j, a.degats, a.x, a.y))) a.touches.add(j);
  for (const m of P.mobs) if (!a.touches.has(m) && hyp(m.x - a.x, m.y - a.y) < a.r + m.r) { a.touches.add(m); bousculer(P, m); }
  if (a.retour || !pare && d > l) return false;
  if (!pare) { const q = P.arene.piliers.find(q => hyp(q.x - a.x, q.y - a.y) < q.r + a.r); if (q) briser(P, q, a.ang); }
  a.retour = 1; a.touches = new Set(pare ? P.joueurs.values() : []);      // parée, elle repart sans frapper de nouveau ceux qui l'entourent
  P.ev.push({ k: 'ricoche', x: r1(a.x), y: r1(a.y) });
  return false;
}

// ---------- colonnes ----------
// Renverse une colonne dans la direction ang : elle n'abrite plus personne jusqu'à la fin de l'épisode
function briser(P, q, ang) {
  const i = areneDe(P.arene.id).piliers.indexOf(q);
  P.brisees |= 1 << i;
  P.ev.push({ k: 'colonne', i, x: q.x, y: q.y, ang: r2(ang) });
}

// ---------- lasso ----------
// La corde a ses propres PV : les alliés du joueur traîné la coupent en la frappant ou en tirant dessus. Seul, il se libère en
// martelant la touche de roulade (voir seDegager dans crypte.js).
function attraper(P, j, a) {
  j.kx = j.ky = 0;
  const b = a.de, c = conf(P).lasso;
  if (j.etat !== 'ok' || j.prise || j.repit > 0 || b !== P.boss || b.st !== 'jette') return;      // une parade parfaite l'a surpris entre-temps : la corde lui échappe
  b.corde = { j, hp: c.corde, max: c.corde, l: hyp(j.x - b.x, j.y - b.y) };
  saisir(P, j, 'corde', b.corde, c, b.mult);
}
/** Point de la corde tendue le plus proche de (x, y), avec son rayon ; null s'il n'y en a pas, ou pour celui (de) qu'elle tient */
export function pointCorde(P, x, y, de) {
  const b = P.boss, c = b && b.corde;
  if (!c || b.dead > 0 || c.hp <= 0 || c.j.id === de) return null;
  const dx = c.j.x - b.x, dy = c.j.y - b.y, k = cl(((x - b.x) * dx + (y - b.y) * dy) / (dx * dx + dy * dy || 1), 0.3, 0.92);
  return { x: b.x + dx * k, y: b.y + dy * k, r: conf(P).lasso.epaisseur };
}
export function couperCorde(P, d) {
  const c = P.boss.corde;
  if (c.hp <= 0) return;
  c.hp -= d;
  if (c.hp <= 0) P.ev.push({ k: 'corde', x: r1((P.boss.x + c.j.x) / 2), y: r1((P.boss.y + c.j.y) / 2), id: c.j.id });
}

// ---------- nuage de sable ----------
// Une bouffée tous les quelques pas, un peu devant lui et une fois sur deux rabattue vers sa cible : il court dans le nuage, qui
// se referme autour d'elle. Elle ne gêne pas la marche : elle cache ce qu'il y a dedans (dessinée par le navigateur)
function soulever(P, b, g) {
  const c = g.sable, p = P.joueurs.get(b.cible);
  if (b.trace < c.ecart) return;
  b.trace = 0; b.bouffee = !b.bouffee;
  let x = b.x + Math.cos(b.face) * c.devant, y = b.y + Math.sin(b.face) * c.devant;
  if (p && b.bouffee) { const d = Math.min(c.rabat, hyp(p.x - x, p.y - y)), a = Math.atan2(p.y - y, p.x - x); x += Math.cos(a) * d; y += Math.sin(a) * d; }
  P.nuages.push({ id: P.nid++, x, y, r: c.rayon, t: c.tenue, duree: c.tenue });
}
export function stepNuages(P, dt) { if (P.nuages.length) { for (const n of P.nuages) n.t -= dt; P.nuages = P.nuages.filter(n => n.t > 0); } }

// ---------- ruade ----------
function ruer(P, b, g, dt) {
  const c = g.ruade, dos = b.face + Math.PI;
  const derriere = o => { const d = hyp(o.x - b.x, o.y - b.y); return d < c.rayon + JOUEUR && ecart(vers(b, o), dos) < c.angle / 2 + Math.asin(Math.min(1, JOUEUR / Math.max(d, 1))); };
  b.ruadeCd -= dt;
  if (!ETATS[b.st].arriere) { b.ruade = b.dos = 0; return; }
  if (!(b.ruade > 0)) {
    b.dos = b.ruadeCd <= 0 && P.joueursActifs().some(derriere) ? b.dos + dt : Math.max(0, b.dos - dt);
    if (b.dos >= c.patience) { b.dos = 0; b.ruade = c.preparation; }
    return;
  }
  b.ruade -= dt;
  if (b.ruade > 0) return;
  b.ruade = 0; b.ruadeCd = c.recharge;
  P.ev.push({ k: 'ruade', x: r1(b.x), y: r1(b.y), ang: r2(dos) });
  for (const j of P.joueurs.values()) {
    if (P.parfaite(j, b, derriere) || j.etat !== 'ok' || !derriere(j)) continue;
    const pv = j.hp, a = vers(b, j);
    if (P.blesserJoueur(j, c.degats * b.mult, b.x, b.y) && j.hp < pv && j.etat === 'ok') { j.kx = Math.cos(a) * c.recul; j.ky = Math.sin(a) * c.recul; }
  }
  for (const m of P.mobs) if (derriere(m)) bousculer(P, m);
}

// ---------- phase 2 ----------
function dechainer(P, b, g) {
  b.furie = 1; b.sac = []; b.suite = serie(P, b, g); b.garde = null; etat(b, 'cri', g.furie.cri);
  P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  // Toutes les grilles s'ouvrent, et des gladiateurs entrent par chacune à tour de rôle
  const c = P.confEpisode(), r = c.boss.renforts, portes = P.arene.portes, n = r.furie.entree + r.furie.parJoueurEnPlus * (Math.max(1, P.joueurs.size) - 1);
  for (let i = 0; i < Math.max(n, portes.length); i++) {
    const q = portes[i % portes.length];
    if (i < n) P.ajouterMob(P.variante(r.monstre), q.x + (i >= portes.length ? 26 : 0), q.y, c.mult);
    P.ev.push({ k: 'spawn', x: q.x, y: q.y });
  }
}

// Bout du couloir de la ruée : plus loin que sa cible, sans atteindre le mur derrière elle. Les colonnes ne l'arrêtent pas. @returns sa longueur
function viserRuee(P, b, c, p) {
  const libre = distanceLibre(b.x, b.y, b.face, b.r, murs(P)) - MARGE, l = Math.max(0, Math.min(libre, hyp(p.x - b.x, p.y - b.y) + c.elan));
  b.tx = b.x + Math.cos(b.face) * l; b.ty = b.y + Math.sin(b.face) * l;
  return l;
}

// La double hache tourne autour de lui : elle frappe ce que la lame vient de balayer, une fois par tour
function moudre(P, b, c, dt) {
  const w = TOUR * c.tours / c.duree * dt, a0 = b.lame, repos = c.duree / c.tours * 0.6;
  b.lame = norme(a0 + w); b.age += dt;
  const balaye = (o, r) => {
    const d = hyp(o.x - b.x, o.y - b.y);
    if (d >= c.rayon + r) return false;
    const m = Math.asin(Math.min(1, r / Math.max(d, r)));
    return (((vers(b, o) + m - a0) % TOUR) + TOUR) % TOUR <= w + 2 * m;
  };
  const pret = o => !(b.age < b.coupes.get(o)), note = o => b.coupes.set(o, b.age + repos);
  for (const j of P.joueurs.values()) {
    const touche = o => balaye(o, JOUEUR);
    if (pret(j) && (P.parfaite(j, b, touche) || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, c.degats * b.mult, b.x, b.y))) note(j);
  }
  for (const m of P.mobs) if (pret(m) && balaye(m, m.r)) { note(m); bousculer(P, m); }
}

// ---------- conduite ----------
// Direction que voudrait prendre le centaure, avant l'évitement des obstacles
const CONDUITES = {
  devant: (P, b) => b.face,
  couloir: (P, b) => b.face,      // sans évitement : seul le mur l'arrête, viserRuee en tient compte
  cible: (P, b, g, p) => (hyp(p.x - b.x, p.y - b.y) > 40 ? vers(b, p) : b.face),
  // Il lui faut du champ pour s'élancer : trop près de sa cible ou d'une colonne sur sa route, il s'éloigne d'abord
  aligne(P, b, g, p) {
    const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p), bute = distanceLibre(b.x, b.y, a, b.r + 5, P.arene), colonne = bute < d && bute < distanceLibre(b.x, b.y, a, b.r + 5, murs(P)) - 1 ? bute : 1e9;
    if (d < 100 || colonne < 80 || b.recule) { b.recule = d < 180 || colonne < 120; return a + Math.PI; }
    return a;
  },
  // Cercle autour de sa cible, à la distance de tir ; ou autour de l'arène
  large: (P, b, g, p) => autour(b, p, b.voile ? g.sable.tir.distance : g.arc.distance),
  tour: (P, b, g) => autour(b, P.arene.centre, g.arc.distance),
  // Passes de cavalier : il frôle sa cible par un côté, file derrière elle, puis fait demi-tour
  passe(P, b, g, p) {
    const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p);
    if (b.passe > 0) { if (b.passe < 1e-6 || d > 190) b.passe = 0; return b.face; }
    if (d < g.frole + 28) { b.passe = 0.8; b.sens = -b.sens; return b.face; }
    return a + b.sens * Math.asin(Math.min(1, g.frole / d));
  },
};

function autour(b, p, distance) {
  const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p), k = cl((d - distance) / 90, -1, 1);
  const s = Math.sin(b.face - a) >= 0 ? 1 : -1;      // il garde le sens dans lequel il court déjà
  return a + s * (Math.PI / 2) * (1 - k * 0.8);
}

// Tourne vers cap, ou vers la direction dégagée la plus proche si un mur ou une colonne est trop près
function diriger(P, b, cap, pas) {
  const ar = P.arene, voir = Math.max(75, b.v * 0.55), libre = a => distanceLibre(b.x, b.y, a, b.r + 5, ar);
  if (libre(cap) < voir) {
    let mieux = cap, l0 = -1;
    chercher: for (let k = 1; k <= 14; k++) for (const s of [b.cote, -b.cote]) {
      const a = cap + s * k * 0.22, l = libre(a);
      if (l > l0) { l0 = l; mieux = a; }
      if (l >= voir) { b.cote = s; break chercher; }
    }
    cap = mieux;
  }
  const devant = libre(b.face), urgence = devant < voir ? 1 + 2.5 * (1 - devant / voir) : 1;
  b.face = norme(tourner(b.face, norme(cap), pas * urgence));
}

function avancer(P, b, g, p, dt) {
  const e = ETATS[b.st], droit = e.conduite === 'couloir', voulue = e.vitesse(g);
  b.v = voulue > b.v ? Math.min(voulue, b.v + g.reprise * (droit ? 4 : 1) * dt) : Math.max(voulue, b.v - g.frein * dt);
  b.passe = Math.max(0, b.passe - dt);
  // Personne debout : il fait le tour de l'arène
  const but = p || P.arene.centre, conduite = CONDUITES[!p && e.conduite !== 'couloir' ? 'large' : e.conduite];
  if (!droit && !(b.st === 'elan' && b.vr)) diriger(P, b, conduite(P, b, g, but), dt * g.virage * (e.virage || 1));
  const l = b.v * (b.lent > 0 ? 0.6 : 1) * dt;
  const x0 = b.x, y0 = b.y, x = x0 + Math.cos(b.face) * l, y = y0 + Math.sin(b.face) * l;
  b.x = x; b.y = y;
  if (b.st === 'ruee') for (const q of P.arene.piliers) if (hyp(q.x - x, q.y - y) < q.r + b.r) briser(P, q, b.face);
  collision(b, P.arene);
  const nx = b.x - x, ny = b.y - y, n = hyp(nx, ny);
  if (n < l * 0.05) return;
  // Il a touché un mur ou une colonne : il file le long au lieu de buter dessus
  const s = -ny * Math.cos(b.face) + nx * Math.sin(b.face) >= 0 ? 1 : -1, ux = -ny / n * s, uy = nx / n * s;
  b.face = norme(tourner(b.face, Math.atan2(uy, ux), dt * 14));
  const reste = l - ((b.x - x0) * ux + (b.y - y0) * uy);
  if (reste > 0) { b.x += ux * reste; b.y += uy * reste; collision(b, P.arene); }
}

const VISEE = new Set(['arc', 'tir', 'poussiere', 'arme', 'moulinet', 'jette']);      // états où son buste vise ailleurs que sa course

export function stepCentaure(P, b, dt) {
  const g = conf(P);
  let p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  if (b.signal && (b.signal.t -= dt) <= 0) b.signal = null;
  // Une parade parfaite vient de le ralentir : il lâche tout et souffle
  if (b.fige > b.fige0 && b.st !== 'cri' && b.st !== 'entree') { b.corde = null; b.ruadeCd = Math.max(b.ruadeCd, g.ruade.recharge); souffler(P, b, g, true); P.ev.push({ k: 'essouffle', x: r1(b.x), y: r1(b.y) }); }
  b.fige0 = Math.max(0, b.fige);
  // Mi-vie : la phase 2 commence dès qu'il a fini son attaque en cours
  if (!b.furie && b.hp <= b.max * g.furie.seuil && (b.st === 'galop' || b.st === 'trot')) dechainer(P, b, g);
  const x = b.x, y = b.y;
  avancer(P, b, g, p, dt);
  b.trace += hyp(b.x - x, b.y - y);
  if (ETATS[b.st].contact) P.contactBoss(b, g.degatsContact * b.mult);
  ruer(P, b, g, dt);
  b.tm -= dt * (b.st === 'galop' && b.lent > 0 ? 0.6 : 1);
  ETATS[b.st].pas(P, b, g, p, dt, b.tm <= 0);
  if (!VISEE.has(b.st)) b.vise = b.face;
}

/** Zones annoncées au sol (format décrit dans gladiateurs.js, traitsVus) */
export function annoncesCentaure(P) {
  const b = P.boss;
  if (!b || b.k !== 'centaure' || b.dead > 0) return [];
  const g = conf(P), o = { id: 'b', x: r1(b.x), y: r1(b.y), a: r2(b.face), k: r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), v: b.vr }, l = [];
  const visee = (max, w, c) => l.push({ ...o, f: 'l', a: r2(b.vise), l: Math.round(Math.min(max, distanceLibre(b.x, b.y, b.vise, 0, P.arene))), w, c });
  switch (b.st) {
    case 'hache': l.push({ ...o, f: 'c', l: g.hache.rayon }); break;
    case 'tournoie': l.push({ ...o, f: 'c', l: g.hache.rayon, k: 1, v: 1 }); break;
    case 'elan': case 'ruee': l.push({ ...o, f: 'l', l: Math.round(hyp(b.tx - b.x, b.ty - b.y) + b.r), w: b.r * 2, k: b.st === 'ruee' ? 1 : o.k }); break;
    case 'arc': case 'tir': if (!b.voile) visee(1e9, 8, 1); break;      // dans son nuage, rien n'annonce ses flèches qu'un éclat
    case 'arme': visee(1e9, g.jet.trait.rayon * 2); break;
    case 'moulinet': visee(g.lasso.trait.portee, g.lasso.trait.rayon * 2); break;
  }
  // La hache en vol : ce qu'il lui reste à parcourir, jusqu'au mur puis jusqu'à lui
  for (const a of P.traits) if (a.k === 'hache') { const q = a.retour ? b : { x: a.bx, y: a.by }; l.push({ id: 'h' + a.retour, f: 'l', x: r1(a.x), y: r1(a.y), a: r2(vers(a, q)), l: Math.round(hyp(q.x - a.x, q.y - a.y)), w: a.r * 2, k: 1, v: 1 }); }
  if (b.ruade > 0) l.push({ id: 'br', f: 's', x: o.x, y: o.y, a: r2(norme(b.face + Math.PI)), l: g.ruade.rayon, o: g.ruade.angle, k: r2(1 - b.ruade / g.ruade.preparation), v: b.ruade < 0.16 ? 1 : 0 });
  return l;
}
