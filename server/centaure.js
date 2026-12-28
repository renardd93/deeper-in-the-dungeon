// Boss du niveau 4 : Nessos, un centaure qui ne s'arrête jamais. Toutes les valeurs sont dans data/episodes.json.
//
// Quoi qu'il fasse, il avance : chaque état donne une allure (vitesse) et une conduite (où aller), et « avancer » le fait
// tourner avant les murs et les colonnes. Une parade parfaite ou le givre le ralentissent sans jamais l'immobiliser.
//
// États : entree → galop (il frôle sa cible, s'éloigne, revient) → attaque → trot (il souffle : plus lent qu'un joueur, sans
// danger au contact, c'est le moment de le frapper) → galop
//   hache → tournoie   il dégaine sa double hache, qui fait ensuite plusieurs tours autour de lui pendant qu'il poursuit sa cible
//   arc → tir          il tourne à distance en tirant des flèches, une sur deux anticipe la course de sa cible
//   elan → ruee        accélérations : couloir annoncé, direction verrouillée, puis il fonce ; plusieurs de suite
//
// Pour ajouter une attaque :
//   1. ses valeurs dans data/episodes.json, sous « centaure », avec un « poids » (nombre d'exemplaires dans le sac) ;
//   2. une entrée dans ATTAQUES (debut) et ses états dans ETATS ; la finir par souffler() ;
//   3. au besoin, sa zone au sol dans annoncesCentaure et sa posture dans client/js/centaure.js (POSTURES).

import { hyp, cl, collision, distanceLibre } from '../shared/arene.js';
import { tourner } from './partie.js';
import { lancerTrait, norme } from './gladiateurs.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const TOUR = Math.PI * 2;
const JOUEUR = 12;      // rayon d'un joueur
const AUTRES = 0.5;     // chance de changer de cible après une attaque (coop)
const COURSE = 120;     // course minimale d'une ruée
const MARGE = 14;       // il s'arrête de foncer juste avant le mur : s'y coller ne protège pas
const conf = P => P.d.episodes.monstres.centaure;
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(norme(a - b));

function etat(b, st, duree) { b.st = st; b.tm = b.td = duree; b.vr = 0; }

export function creerCentaure(P, c, pv) {
  const g = conf(P), x = P.arene.centre.x, y = P.arene.murs.y0 + g.rayon + 2;      // sous la grande porte
  P.boss = { k: 'centaure', x, y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: x, ty: y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult, sac: [], derniere: '', reste: 0, iCible: 0, vr: 0,
    v: g.galop, vise: Math.PI / 2, lame: 0, sens: 1, cote: 1, passe: 0, attente: 0, age: 0, touches: new Set(), coupes: new Map() };
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(x), y: r1(y), big: 1 }, { k: 'phase', phase: 'boss' });
}

// ---------- attaques ----------
// debut(P, b, g, p) : passe dans le premier état de l'attaque
const ATTAQUES = {
  hache: { debut: (P, b, g) => etat(b, 'hache', g.hache.preparation) },
  arc: {
    debut(P, b, g, p) {
      b.reste = g.arc.nombre + g.arc.parJoueurEnPlus * (Math.max(1, P.joueurs.size) - 1);
      b.iCible = Math.max(0, P.joueursActifs().indexOf(p));
      etat(b, 'arc', g.arc.preparation);
    },
  },
  ruee: { debut(P, b, g) { b.reste = g.ruee.nombre; b.attente = 0; b.recule = false; etat(b, 'elan', g.ruee.preparation); } },
};

// Tirage « au sac », comme les autres boss : chaque attaque passe avant qu'une revienne, jamais deux fois la même de suite
function choisirAttaque(P, b, g) {
  for (let essai = 0; essai < 2; essai++) {
    const ok = b.sac.filter(a => a !== b.derniere);
    if (ok.length) {
      const a = ok[Math.floor(P.alea() * ok.length)];
      b.sac.splice(b.sac.indexOf(a), 1);
      return a;
    }
    b.sac = Object.keys(ATTAQUES).flatMap(a => Array(g[a].poids).fill(a));
  }
  return Object.keys(ATTAQUES).find(a => a !== b.derniere);
}

// Fin d'une attaque : il repasse au trot et reprend son souffle
function souffler(P, b, g) {
  etat(b, 'trot', g.souffle);
  const actifs = P.joueursActifs();
  if (actifs.length > 1 && P.alea() < AUTRES) b.cible = actifs[Math.floor(P.alea() * actifs.length)].id;
}

// ---------- états ----------
// vitesse : allure visée ; virage : multiplie sa vitesse de rotation ; conduite : voir CONDUITES ; contact : il piétine ceux qu'il touche
// pas(P, b, g, p, dt, fini) : p, sa cible, peut manquer (tout le monde à terre) ; fini : la durée de l'état est écoulée
const ETATS = {
  entree: { vitesse: g => g.galop, conduite: 'devant', pas(P, b, g, p, dt, fini) { if (fini) etat(b, 'galop', 0.8); } },
  galop: {
    vitesse: g => g.galop, conduite: 'passe', contact: true,
    pas(P, b, g, p, dt, fini) {
      if (!p) { b.tm = Math.max(b.tm, 0.3); return; }
      if (!fini) return;
      const a = b.derniere = choisirAttaque(P, b, g);
      ATTAQUES[a].debut(P, b, g, p);
    },
  },
  trot: { vitesse: g => g.trot, conduite: 'large', pas(P, b, g, p, dt, fini) { if (fini) etat(b, 'galop', P.rnd(...g.pause)); } },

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
    pas(P, b, g, p, dt, fini) { moudre(P, b, g.hache, dt); if (fini) souffler(P, b, g); },
  },

  // ---------- arc ----------
  arc: {
    vitesse: g => g.arc.vitesse, conduite: 'large', contact: true,
    pas(P, b, g, p, dt, fini) {
      if (p) b.vise = norme(tourner(b.vise, vers(b, p), dt * 7));
      if (fini) etat(b, 'tir', g.arc.intervalle * 0.6);
    },
  },
  tir: {
    vitesse: g => g.arc.vitesse, conduite: 'large', contact: true,
    pas(P, b, g, p, dt, fini) {
      const c = g.arc, actifs = P.joueursActifs(), q = actifs[b.iCible % actifs.length];
      if (!q) return souffler(P, b, g);
      // Il vise jusqu'au dernier moment, puis sa flèche part tout droit. Lancé au galop, il vise depuis l'endroit d'où elle partira
      if (b.tm > c.verrou) {
        const avance = b.reste % 2 ? 0 : hyp(q.x - b.x, q.y - b.y) / c.trait.vitesse, l = b.v * b.tm, depart = { x: b.x + Math.cos(b.face) * l, y: b.y + Math.sin(b.face) * l };
        b.vise = norme(tourner(b.vise, vers(depart, { x: q.x + q.vx * avance, y: q.y + q.vy * avance }), dt * 14));
      } else b.vr = 1;
      if (!fini) return;
      lancerTrait(P, 'fleche', b, b.vise, b.r, c.trait, b.mult);
      b.iCible++;
      if (--b.reste > 0) etat(b, 'tir', c.intervalle); else souffler(P, b, g);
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
          if (p && b.reste === c.nombre) ATTAQUES.arc.debut(P, b, g, p); else souffler(P, b, g);      // cible à l'abri derrière une colonne : il sort son arc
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
    pas(P, b, g) {
      P.percuter(b, g.ruee.degats * b.mult);
      if ((b.tx - b.x) * Math.cos(b.face) + (b.ty - b.y) * Math.sin(b.face) > 0) return;      // pas encore au bout du couloir
      b.v = Math.min(b.v, g.galop * 1.4);
      P.ev.push({ k: 'derape', x: r1(b.x), y: r1(b.y), ang: r2(b.face) });
      b.attente = 0;
      if (--b.reste > 0) etat(b, 'elan', g.ruee.relance); else souffler(P, b, g);
    },
  },
};

// Bout du couloir de la ruée : plus loin que sa cible, sans atteindre l'obstacle derrière elle. @returns sa longueur
function viserRuee(P, b, c, p) {
  const libre = distanceLibre(b.x, b.y, b.face, b.r, P.arene) - MARGE, l = Math.max(0, Math.min(libre, hyp(p.x - b.x, p.y - b.y) + c.elan));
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
  for (const m of P.mobs) if (pret(m) && balaye(m, m.r)) { note(m); m.hp -= 40; m.hurt = 0.15; }
}

// ---------- conduite ----------
// Direction que voudrait prendre le centaure, avant l'évitement des obstacles
const CONDUITES = {
  devant: (P, b) => b.face,
  couloir: (P, b) => b.face,      // sans évitement : le couloir est dégagé, viserRuee l'a vérifié
  cible: (P, b, g, p) => (hyp(p.x - b.x, p.y - b.y) > 40 ? vers(b, p) : b.face),
  // Il lui faut du champ pour s'élancer : trop près, il s'éloigne d'abord ; une colonne entre eux, il tourne autour de sa cible
  aligne(P, b, g, p) {
    const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p);
    if (d < 100 || b.recule) { b.recule = d < 180; return a + Math.PI; }
    return distanceLibre(b.x, b.y, a, b.r, P.arene) < Math.min(d - 45, COURSE + MARGE) ? CONDUITES.large(P, b, g, p) : a;
  },
  // Cercle autour de sa cible, à la distance de tir
  large(P, b, g, p) {
    const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p), k = cl((d - g.arc.distance) / 90, -1, 1);
    const s = Math.sin(b.face - a) >= 0 ? 1 : -1;      // il garde le sens dans lequel il court déjà
    return a + s * (Math.PI / 2) * (1 - k * 0.8);
  },
  // Passes de cavalier : il frôle sa cible par un côté, file derrière elle, puis fait demi-tour
  passe(P, b, g, p) {
    const d = hyp(p.x - b.x, p.y - b.y), a = vers(b, p);
    if (b.passe > 0) { if (b.passe < 1e-6 || d > 190) b.passe = 0; return b.face; }
    if (d < g.frole + 28) { b.passe = 0.8; b.sens = -b.sens; return b.face; }
    return a + b.sens * Math.asin(Math.min(1, g.frole / d));
  },
};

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
  collision(b, P.arene);
  const nx = b.x - x, ny = b.y - y, n = hyp(nx, ny);
  if (n < l * 0.05) return;
  // Il a touché un mur ou une colonne : il file le long au lieu de buter dessus
  const s = -ny * Math.cos(b.face) + nx * Math.sin(b.face) >= 0 ? 1 : -1, ux = -ny / n * s, uy = nx / n * s;
  b.face = norme(tourner(b.face, Math.atan2(uy, ux), dt * 14));
  const reste = l - ((b.x - x0) * ux + (b.y - y0) * uy);
  if (reste > 0) { b.x += ux * reste; b.y += uy * reste; collision(b, P.arene); }
}

export function stepCentaure(P, b, dt) {
  const g = conf(P);
  let p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  avancer(P, b, g, p, dt);
  if (ETATS[b.st].contact) P.contactBoss(b, g.degatsContact * b.mult);
  b.tm -= dt * (b.st === 'galop' && b.lent > 0 ? 0.6 : 1);
  ETATS[b.st].pas(P, b, g, p, dt, b.tm <= 0);
  if (b.st !== 'arc' && b.st !== 'tir') b.vise = b.face;
}

/** Zones annoncées au sol (format décrit dans gladiateurs.js, traitsVus) */
export function annoncesCentaure(P) {
  const b = P.boss;
  if (!b || b.k !== 'centaure' || b.dead > 0) return [];
  const g = conf(P), o = { id: 'b', x: r1(b.x), y: r1(b.y), a: r2(b.face), k: r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), v: b.vr };
  switch (b.st) {
    case 'hache': return [{ ...o, f: 'c', l: g.hache.rayon }];
    case 'tournoie': return [{ ...o, f: 'c', l: g.hache.rayon, k: 1, v: 1 }];
    case 'elan': case 'ruee': return [{ ...o, f: 'l', l: Math.round(hyp(b.tx - b.x, b.ty - b.y) + b.r), w: b.r * 2, k: b.st === 'ruee' ? 1 : o.k }];
    case 'arc': case 'tir': return [{ ...o, f: 'l', a: r2(b.vise), l: Math.round(distanceLibre(b.x, b.y, b.vise, 0, P.arene)), w: 8, c: 1 }];
  }
  return [];
}
