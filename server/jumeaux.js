// Boss du niveau 6 : les jumeaux du bourreau, Couperet et Croc. Deux frères siamois arrachés l'un à l'autre, avec chacun sa barre de vie.
// Toutes les valeurs sont dans data/episodes.json, sous « jumeaux ».
//
// P.boss est leur chef d'orchestre (k 'jumeaux') ; ses « freres » sont les deux corps que l'on frappe. Partie.corps() les donne au reste
// du moteur, et Partie.entamer() leur retire des PV en passant par partRecue :
//   flanc ouvert   chacun a une plaie du côté où il était cousu à l'autre (gauche de Couperet, droite de Croc) : plein tarif de ce côté,
//                  dégâts réduits partout ailleurs. Quand ils visent le même joueur, ils se placent pour que leurs plaies se regardent
//   couvert        trop frappé d'affilée dans sa plaie, il la referme quelques secondes : il faut passer à son frère. Jamais les deux à la fois
//
// Comment ça finit :
//   le premier à zéro tombe à genoux ; il reste « sursis » secondes pour mettre l'autre à zéro aussi, et c'est gagné
//   sinon le survivant va le recoudre contre lui : il se soigne, grandit, frappe trois fois plus fort, et gagne le fléau fraternel
//   pour l'éviter, quand leurs vies sont trop proches, l'un recoud l'autre (couture), tant que le groupe n'a pas coupé le fil
//
// Chacun a son état (ETATS) tant qu'il agit seul : marche → attaque → rec → marche…
//   Couperet  taille (arme → fauche) ; billot (leve → plante, la lame coincée dans le sol)
//   Croc      harpon (vise → lance → hisse, ou coince dans un mur) ; moulinet (amorce → moulinet)
//   harpon servi : Couperet accourt (sert → leve, f.plat) et abat son billot là où Croc tient sa prise (hisse → tient). Le harponné se libère
//             avant d'arriver ; ensuite, seuls ses alliés peuvent encore faire lâcher Croc en le frappant
//   survivant les quatre, et le fléau (arrache → fleau → epuise), plaie à découvert
// Après quelques attaques, ils en font une à deux : une « scène » (SCENES) prend les deux corps en main, phase après phase :
//   chaine    place → tend → court       la chaîne tendue entre eux balaie la salle ; prise dans une potence, ils se cognent
//   fronde    place → tourne → vol → (ramene → tourne…)      Croc fait tournoyer son frère et le lance
//   tenaille  place → vise → ruent       des deux côtés à la fois ; si personne n'est resté entre eux, ils se rentrent dedans
//   recolles  place → toupie → gronde    flanc contre flanc ; des coups venus de deux côtés opposés les séparent
//   couture   place → coud               le soin
//   execution place → tire               l'attaque ultime : un joueur est enchaîné au billot, et tout le groupe doit frapper sa chaîne pour la briser avant
//                                        la lame, pendant que des condamnés les gênent
//   union     va → recoud                le survivant
//
// Pour ajouter une attaque à deux : ses valeurs avec un « poids », une entrée dans SCENES, au besoin sa zone au sol dans annoncesJumeaux,
// ses postures dans client/js/jumeaux.js et le danger pour les bots dans server/bots.js.

import { hyp, cl, collision, distanceLibre, borner } from '../shared/arene.js';
import { tourner } from './partie.js';
import { lancerTrait, norme } from './gladiateurs.js';
import { saisir, lacher } from './crypte.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const TOUR = Math.PI * 2, QUART = Math.PI / 2;
const JOUEUR = 12;      // rayon d'un joueur
const MONSTRES = 40;    // dégâts de leurs grands coups sur les condamnés qui se trouvent là
const NOMS = ['couperet', 'croc'];
const conf = P => P.d.episodes.monstres.jumeaux;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(norme(a - b));
const debout = f => !f.genoux && !f.mort;
const autreDe = (b, f) => b.freres[1 - f.frere];
const jumeaux = P => (P.boss && P.boss.k === 'jumeaux' && P.boss.dead <= 0 ? P.boss : null);
const milieu = b => ({ x: (b.freres[0].x + b.freres[1].x) / 2, y: (b.freres[0].y + b.freres[1].y) / 2 });
const segment = (o, a, c) => { const dx = c.x - a.x, dy = c.y - a.y, k = cl(((o.x - a.x) * dx + (o.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); return hyp(a.x + dx * k - o.x, a.y + dy * k - o.y); };
function etat(f, st, duree) { f.st = st; f.tm = f.td = duree; f.vr = 0; }
function phase(s, ph, duree) { s.ph = ph; s.tm = s.td = duree; s.vr = 0; }

export function creerJumeaux(P, c, pv) {
  const g = conf(P), { x } = P.arene.centre, y = P.arene.murs.y0 + g.rayon + 6;
  // Ils entrent par le nord : la droite de Couperet est alors à l'ouest, et leurs plaies se font face
  const frere = i => ({
    frere: i, nom: NOMS[i], cote: i ? -1 : 1, x: x + (i ? 46 : -46), y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, vr: 0, face: QUART, mult: c.mult,
    hurt: 0, lent: 0, fige: 0, sacre: 0, feu: null, defi: null, cible: null, cibleT: 0, cd: 0.5 + i * 1.1, sac: [], derniere: '',
    genoux: false, mort: false, grand: false, ouvert: false,      // ouvert : le survivant sans son frère sur la poitrine
    usure: 0, couvert: 0, plat: null,      // coups reçus dans la plaie, temps pendant lequel elle reste couverte, harpon servi : où abattre le billot
    croc: null, tire: null, lame: 0, px: 0, py: 0, gx: 0, gy: 0,      // croc en vol, joueur harponné, angle du moulinet, croc planté, élan après un choc
    fl: null, but: null, coups: 0,      // fléau : où gît le frère, où il va s'abattre, coups restants
  });
  P.boss = { k: 'jumeaux', x, y, z: 0, r: g.rayon, hp: pv * 2, max: pv * 2, st: 'entree', tm: g.entree, td: g.entree, tx: x, ty: y, ar: 0, face: QUART, hurt: 0, dead: 0, lent: 0, fige: 0, sacre: 0, cible: null, mult: c.mult,
    furie: 0, freres: [frere(0), frere(1)], scene: null, sac: [], derniere: '', avant: g.seuls, soinCd: g.couture.premiere, execCd: 0, sursis: 0, survivant: null };
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(x), y: r1(y), big: 1 }, { k: 'phase', phase: 'boss' });
}

// ---------- recevoir un coup ----------
/** Direction du flanc ouvert */
export const flanc = f => norme(f.face - f.cote * QUART);

/** Part des dégâts qui passe, pour un coup venu du point (x, y) (absent : on ne sait pas d'où) */
export function partRecue(P, f, x, y) {
  const g = conf(P), s = P.boss.scene;
  if (!debout(f)) return 0;
  if (f.grand) return f.ouvert ? g.survivant.plaie : g.survivant.recu;
  if (s && s.ph === 'toupie') return g.recolles.recu;
  if (f.couvert > 0) return g.flanc.ailleurs;
  return x !== undefined && ecart(vers(f, { x, y }), flanc(f)) < g.flanc.angle / 2 ? 1 : g.flanc.ailleurs;
}

/** Ce qu'un coup leur fait en plus de blesser (d : ses dégâts, avant réduction ; part : ce qui en est passé) */
export function sentir(P, f, x, y, d, part) {
  const s = P.boss.scene;
  if (s && s.ph === 'toupie' && x !== undefined) s.recus.push({ a: vers(s, { x, y }), d, t: P.temps });      // recollés : de quel côté il vient
  if (part === 1) f.usure += d;
  if (f.tire && f.tire.servi) f.tire.tient -= d;
}
// Ce qu'une plaie supporte : tant de secondes de coups de tout le groupe
const seuilPlaie = (P, c) => Math.max(1, c.seuil * P.joueursActifs().reduce((n, j) => n + frappe(j), 0));
// Trop frappé dans sa plaie, il la couvre ; son frère découvre alors la sienne. Pas quand il est à punir, ni quand le temps est compté
const DECOUVERT = new Set(['sonne', 'coince', 'plante', 'tient']);
function couvrir(P, b, f, g, dt) {
  const c = g.flanc.couvre, autre = autreDe(b, f), assez = seuilPlaie(P, c);
  f.couvert = DECOUVERT.has(f.st) ? 0 : Math.max(0, f.couvert - dt);
  f.usure = Math.max(0, f.usure - assez / c.oubli * dt);
  if (f.usure < assez || f.couvert > 0 || f.grand || b.sursis > 0 || b.scene || DECOUVERT.has(f.st) || !debout(autre)) return;
  f.usure = 0; f.couvert = c.duree; autre.couvert = autre.usure = 0;
  P.ev.push({ k: 'couvre', x: r1(f.x), y: r1(f.y), n: f.frere });
}

/** Un jumeau vient d'arriver à zéro. @returns vrai si le combat est gagné */
export function abattre(P, f) {
  const b = P.boss, g = conf(P), autre = autreDe(b, f);
  f.hp = 0; f.feu = null; f.defi = null; f.plat = null;
  if (f.grand || !debout(autre)) { b.x = f.x; b.y = f.y; P.tuerBoss(); return true; }
  relacher(P, f); autre.couvert = 0;
  if (b.scene) finScene(P, b, g);
  f.genoux = true; f.z = 0; etat(f, 'genoux', g.sursis); b.sursis = g.sursis;
  P.ev.push({ k: 'genoux', x: r1(f.x), y: r1(f.y), n: f.frere });
  return false;
}

// Le joueur qu'il tenait au bout de sa chaîne est libre
function relacher(P, f) {
  if (f.tire) for (const j of P.joueurs.values()) if (j.prise && j.prise.o === f.tire) lacher(P, j);
  f.tire = null;
}
/** Un joueur harponné appuie sur l'esquive : trop tôt, il s'épuise ; au dernier moment, il se libère et Croc bascule en arrière */
export function sArracher(P, j) {
  const b = jumeaux(P), f = b && b.freres.find(f => f.tire === j.prise.o), c = conf(P).harpon;
  if (!f || f.tire.trop > 0 || f.st === 'tient') return;      // une fois à ses pieds, il est trop tard
  P.ev.push({ k: 'degage', id: j.id, x: r1(j.x), y: r1(j.y) });
  if (dist(f, j) - f.r - j.r > c.fenetre) { f.tire.trop = c.trop; return; }
  const a = vers(f, j) + (P.alea() < 0.5 ? 1 : -1) * 0.9;
  relacher(P, f);
  j.kx = Math.cos(a) * 420; j.ky = Math.sin(a) * 420;
  P.ev.push({ k: 'echappe', id: j.id, x: r1(j.x), y: r1(j.y) });
  etat(f, 'sonne', c.trebuche); offrir(P, f);
}
export const tenuPar = (P, o) => { const b = jumeaux(P); return !!b && b.freres.some(f => f.tire === o); };

// ---------- liens que l'on coupe : fil de la couture, chaînes de l'exécution ----------
// Leur résistance se règle en secondes de coups sans arrêt de tout le groupe. Et dans la chaîne, chacun ne peut prendre que sa part
// (« part », partagée entre ceux qui sont debout) : personne ne la brise seul, si fort soit-il, tant qu'il a des alliés debout.
// Ainsi un paladin et un barbare mettent le même temps, et les améliorations gagnées en route n'y changent rien
const frappe = j => j.st.degats / j.st.cadence;
const partMax = (P, q) => q.max * conf(P).execution.part / Math.max(1, P.joueursActifs().length);
/** Ce joueur a-t-il déjà fait tout ce qu'il pouvait contre cette chaîne ? */
export const partFaite = (P, q, id) => (q.faits.get(id) || 0) >= partMax(P, q) - 1e-6;
/** Les liens à portée d'un coup : pour chacun, le point le plus proche de (x, y), sa clé et de quoi l'abîmer */
export function liensJumeaux(P, x, y, de) {
  const b = jumeaux(P), s = b && b.scene, l = [];
  if (!s) return l;
  const g = conf(P), point = (a, c, k0, k1, r) => { const dx = c.x - a.x, dy = c.y - a.y, k = cl(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), k0, k1); return { x: a.x + dx * k, y: a.y + dy * k, r }; };
  if (s.fil && s.fil.hp > 0) l.push({ ...point(b.freres[0], b.freres[1], 0.2, 0.8, g.couture.epaisseur), cle: 'fil', q: 'fil', couper(d) {
    if (s.fil.hp <= 0) return;
    s.fil.hp -= d;
    if (s.fil.hp <= 0) { const m = milieu(b); P.ev.push({ k: 'coupefil', x: r1(m.x), y: r1(m.y) }); }
  } });
  if (s.nom === 'execution') for (const j of P.joueurs.values()) if (j.lien) l.push({ ...point(j.lien, j, 0.05, 0.85, g.execution.epaisseur), cle: 'chaine' + j.id, q: 'chaine', fini: partFaite(P, j.lien, de), couper(d) {
    const q = j.lien; if (!q) return;
    const fait = q.faits.get(de) || 0, passe = Math.min(d, Math.max(0, partMax(P, q) - fait));
    q.faits.set(de, fait + passe); q.hp -= passe;
    if (q.hp <= 1e-6) { j.lien = null; P.ev.push({ k: 'brisee', id: j.id, x: r1(j.x), y: r1(j.y) }); }
  } });
  return l;
}

// ---------- gestes communs ----------
/** Un coup sur tout ce qui se trouve là. touche(o) : atteint-il ce point ? deja : une seule fois chacun ; null : un coup qui dure, il épargne les condamnés. @returns les joueurs blessés */
function toucher(P, f, touche, d, sx, sy, deja) {
  const l = [];
  for (const j of P.joueurs.values()) {
    if (deja && deja.has(j)) continue;
    const pare = P.parfaite(j, f, touche);
    if (pare || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, d * f.mult, sx, sy)) { deja?.add(j); if (!pare) l.push(j); }
  }
  if (deja !== null) for (const m of P.mobs) if (m.hp > 0 && !(deja && deja.has(m)) && touche(m)) { deja?.add(m); m.hp -= MONSTRES; m.hurt = 0.15; m.melee = null; }
  return l;
}
function ecraser(P, f, x, y, r, d) {
  P.ev.push({ k: 'slam', x: r1(x), y: r1(y), r });
  return toucher(P, f, o => hyp(o.x - x, o.y - y) < r + JOUEUR, d, x, y);
}
const dansSecteur = (f, a, r, ouverture) => o => { const d = dist(f, o); return d < r + JOUEUR && (d < JOUEUR || ecart(vers(f, o), a) < ouverture / 2); };
const dansCouloir = (x, y, a, l, demi) => o => { const dx = o.x - x, dy = o.y - y, u = dx * Math.cos(a) + dy * Math.sin(a); return u > -JOUEUR && u < l + JOUEUR && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < demi + JOUEUR; };

/** Avance vers un point. @returns la distance qui reste */
function aller(P, f, x, y, v, dt) {
  const dx = x - f.x, dy = y - f.y, d = hyp(dx, dy), pas = Math.min(d, v * (f.lent > 0 ? 0.6 : 1) * dt);
  if (d > 0) { f.x += dx / d * pas; f.y += dy / d * pas; }
  collision(f, P.arene);
  return d - pas;
}
/** Tourne sa plaie vers le joueur le plus proche : on l'a surpris */
function offrir(P, f) { const p = P.plusProche(f.x, f.y); if (p) f.face = norme(vers(f, p) + f.cote * QUART); }
/** Sonné, et projeté dans la direction a */
function sonner(P, f, duree, a, force = 420) { etat(f, 'sonne', duree); f.plat = null; f.gx = Math.cos(a) * force; f.gy = Math.sin(a) * force; f.z = 0; offrir(P, f); }

// Joueur visé : chacun le sien si possible ; il en change de temps en temps
function cibler(P, b, f, g, dt) {
  const defi = P.defiePar(f, dt), l = P.joueursActifs();
  if (defi) { f.cible = defi.id; return defi; }
  let p = P.joueurs.get(f.cible);
  f.cibleT -= dt;
  if (!p || p.etat !== 'ok' || f.cibleT <= 0) {
    if (!l.length) return null;
    const seuls = l.filter(j => j.id !== autreDe(b, f).cible), choix = seuls.length && P.alea() < 0.75 ? seuls : l;
    p = choix[Math.floor(P.alea() * choix.length)];
    f.cible = p.id; f.cibleT = P.rnd(...g.cible);
  }
  return p;
}
// Cible d'une attaque à deux : un joueur debout au hasard, celui qu'un paladin impose d'abord
function cibleCommune(P, b) {
  const l = P.joueursActifs(), defi = b.freres.map(f => f.defi && P.joueurs.get(f.defi.id)).find(j => j && j.etat === 'ok');
  return defi || l[Math.floor(P.alea() * l.length)] || null;
}
const suivi = (P, s) => { const p = P.joueurs.get(s.p); if (p && p.etat === 'ok') return p; const q = P.plusProche(s.x ?? P.boss.x, s.y ?? P.boss.y); if (q) s.p = q.id; return q; };
const pause = (P, b, g, f) => P.rnd(...(f.grand ? g.survivant.pause : b.furie ? g.furie.pause : g.pause));
function reprendre(P, b, g, f) { etat(f, 'marche', 1); f.cd = pause(P, b, g, f); }

// ---------- attaques de chacun ----------
// qui : celui qui la connaît (le survivant les connaît toutes) ; possible(P, b, g, f, p, d) ; debut(P, b, g, f, p)
const ATTAQUES = {
  taille: { qui: 0, possible: (P, b, g, f, p, d) => d < g.taille.portee, debut: (P, b, g, f) => etat(f, 'arme', g.taille.preparation) },
  billot: { qui: 0, possible: (P, b, g, f, p, d) => d < g.billot.portee, debut: (P, b, g, f) => etat(f, 'leve', g.billot.preparation) },
  harpon: {
    qui: 1, possible: (P, b, g, f, p, d) => d > g.harpon.portee[0] && d < g.harpon.portee[1] && !p.prise && p.repit <= 0 && distanceLibre(f.x, f.y, vers(f, p), g.harpon.trait.rayon, P.arene) > d - JOUEUR,
    debut: (P, b, g, f) => etat(f, 'vise', g.harpon.preparation),
  },
  moulinet: { qui: 1, possible: (P, b, g, f, p, d) => d < g.moulinet.portee, debut(P, b, g, f) { f.lame = f.face + Math.PI; etat(f, 'amorce', g.moulinet.preparation); } },
  fleau: { qui: 2, possible: (P, b, g, f, p, d) => d < g.survivant.fleau.portee, debut(P, b, g, f) { f.ouvert = true; f.fl = { x: f.x, y: f.y }; P.ev.push({ k: 'arrache', x: r1(f.x), y: r1(f.y) }); etat(f, 'arrache', g.survivant.fleau.preparation); } },
};
const connues = f => Object.keys(ATTAQUES).filter(n => f.grand || ATTAQUES[n].qui === f.frere);

// Attaque suivante, tirée « au sac » : toutes passent avant qu'une revienne. Aucune n'est possible d'ici : il attend d'être mieux placé
function attaquer(P, b, g, f, p) {
  const d = dist(f, p), ok = n => ATTAQUES[n].possible(P, b, g, f, p, d);
  if (!f.sac.some(n => n !== f.derniere && ok(n))) {
    if (!connues(f).some(ok)) return false;
    f.sac = connues(f).flatMap(n => (n === 'fleau' ? Array(g.survivant.fleau.poids).fill(n) : [n]));
  }
  const l = f.sac.filter(ok), choix = l.filter(n => n !== f.derniere), n = (choix.length ? choix : l)[Math.floor(P.alea() * (choix.length || l.length))];
  if (!n) return false;
  f.sac.splice(f.sac.indexOf(n), 1); f.derniere = n; b.avant--;
  ATTAQUES[n].debut(P, b, g, f, p);
  return true;
}
const OCCUPE = new Set(['arme', 'leve', 'vise', 'lance', 'hisse', 'amorce', 'moulinet']);

// ---------- états de celui qui agit seul ----------
// (P, b, g, f, p (sa cible, ou null), dt, fini)
const ETATS = {
  entree(P, b, g, f, p, dt, fini) { aller(P, f, f.x, f.y + 60, 55, dt); if (fini) { etat(f, 'marche', 1); } },
  marche(P, b, g, f, p, dt) {
    if (!p) return;
    const c = f.grand ? g.survivant : g[f.nom], autre = autreDe(b, f), d = dist(f, p);
    f.face = norme(tourner(f.face, vers(f, p), g.virage * dt));
    const v = d > 280 ? c.accourt : c.vitesse;
    if (c.distance) {      // Croc tient sa distance, et se place pour que sa plaie regarde celle de son frère
      const t = debout(autre) ? vers(p, autre) + 0.9 : vers(p, f), q = borner(p.x + Math.cos(t) * c.distance, p.y + Math.sin(t) * c.distance, P.arene, f.r + 4);
      if (hyp(q.x - f.x, q.y - f.y) > 12) aller(P, f, q.x, q.y, v, dt);
    } else if (d > f.r + p.r + 22) aller(P, f, p.x, p.y, v, dt);
    P.contactBoss(f, g.degatsContact * f.mult);
    f.cd -= dt;
    if (f.cd > 0 || ecart(f.face, vers(f, p)) > 0.6 || !b.sursis && attendDuo(P, b, g)) return;
    if (P.joueurs.size === 1 && !b.furie && debout(autre) && OCCUPE.has(autre.st)) return;      // contre un joueur seul, ils n'attaquent pas en même temps avant la phase 2
    if (!f.frere && (autre.st === 'vise' || autre.st === 'lance') && peutServir(P, b, g, autre, f)) return;      // il attend de voir si le croc mord
    attaquer(P, b, g, f, p);
  },
  // Couperet : la taille
  arme(P, b, g, f, p, dt, fini) {
    const c = g.taille;
    if (f.tm > c.verrou) { if (p) f.face = norme(tourner(f.face, vers(f, p), g.virage * dt)); } else f.vr = 1;
    if (!fini) return;
    const a = f.face + f.cote * c.decale;
    P.ev.push({ k: 'fauche', x: r1(f.x), y: r1(f.y), a: r2(norme(a)), r: c.rayon, o: c.angle });
    toucher(P, f, dansSecteur(f, a, c.rayon, c.angle), c.degats, f.x, f.y);
    etat(f, 'fauche', c.recuperation);
  },
  fauche(P, b, g, f, p, dt, fini) { if (fini) reprendre(P, b, g, f); },
  // Couperet : le billot. Sa lame reste coincée dans le sol
  leve(P, b, g, f, p, dt, fini) {
    const c = g.billot, plat = f.plat;
    if (plat) { f.vr = 1; f.face = norme(tourner(f.face, vers(f, plat), 9 * dt)); } else if (f.tm > c.verrou) { if (p) f.face = norme(tourner(f.face, vers(f, p), g.virage * 1.3 * dt)); } else f.vr = 1;
    if (!fini) return;
    if (plat) { f.plat = null; const croc = autreDe(b, f); if (croc.st === 'tient') { for (const j of P.joueurs.values()) if (j.prise && j.prise.o === croc.tire) { lacher(P, j); j.inv = 0; } croc.tire = null; etat(croc, 'rec', g.harpon.recuperation); } }
    P.ev.push({ k: 'billot', x: r1(f.x + Math.cos(f.face) * c.longueur * 0.55), y: r1(f.y + Math.sin(f.face) * c.longueur * 0.55), a: r2(f.face), l: c.longueur, w: c.largeur });
    toucher(P, f, dansCouloir(f.x, f.y, f.face, c.longueur, c.largeur / 2), plat ? g.harpon.servi.degats : c.degats, f.x, f.y);
    etat(f, 'plante', f.grand ? g.survivant.coince : c.coince);
  },
  plante(P, b, g, f, p, dt, fini) { if (fini) etat(f, 'rec', 0.45); },
  // Couperet, harpon servi : il court se placer à côté de Croc, puis lève sa lame
  sert(P, b, g, f, p, dt, fini) {
    const c = g.harpon.servi, croc = autreDe(b, f), q = f.plat;
    if (!croc.tire || croc.tire.servi !== f) { f.plat = null; reprendre(P, b, g, f); return; }      // la prise s'est échappée avant qu'il arrive
    f.face = norme(tourner(f.face, vers(f, q.place), 9 * dt));
    const proie = [...P.joueurs.values()].find(j => j.prise && j.prise.o === croc.tire), attente = croc.st === 'hisse' && proie ? (dist(croc, proie) - croc.r - proie.r) / c.tire : 0;
    if ((aller(P, f, q.place.x, q.place.y, c.vitesse, dt) > 6 || attente > c.preparation - c.tenu) && !fini) return;      // la lame ne tombe qu'une fois la prise à leurs pieds depuis un moment
    f.face = vers(f, q); etat(f, 'leve', c.preparation); f.vr = 1;
  },
  // Croc : le harpon
  vise(P, b, g, f, p, dt, fini) {
    const c = g.harpon;
    if (f.tm > c.verrou) { if (p) f.face = norme(tourner(f.face, vers(f, p), g.virage * 2 * dt)); } else f.vr = 1;
    if (!fini) return;
    f.croc = null;
    lancerTrait(P, 'croc', f, f.face, f.r + 6, c.trait, f.mult, { effet: (P, j, a) => harponner(P, f, c, j, a), fin: (P, a) => planter(P, f, c, a) });
    f.croc = P.traits.at(-1);
    etat(f, 'lance', 4);
  },
  lance(P, b, g, f) { if (!P.traits.includes(f.croc)) { f.croc = null; etat(f, 'rec', g.harpon.trebuche); } },      // paré au vol : il doit ramener sa chaîne
  hisse(P, b, g, f, p, dt, fini) {
    const c = g.harpon, t = f.tire, j = t && [...P.joueurs.values()].find(j => j.prise && j.prise.o === t);
    if (!j || fini) { relacher(P, f); etat(f, 'rec', c.recuperation); return; }
    if (delivre(P, f, c, j)) return;
    t.trop -= dt;
    const a = vers(j, f), reste = dist(f, j) - f.r - j.r - 4, pas = Math.min(Math.max(0, reste), (t.servi ? c.servi.tire : c.tire) * dt);
    f.face = norme(a + Math.PI);
    j.x += Math.cos(a) * pas; j.y += Math.sin(a) * pas; j.kx = j.ky = 0; collision(j, P.arene);
    if (reste - pas > 2 && dist(f, j) - f.r - j.r - 4 > 2) return;
    if (servant(b, f)) { P.ev.push({ k: 'croche', id: j.id, x: r1(j.x), y: r1(j.y) }); etat(f, 'tient', 3); return; }
    relacher(P, f);
    j.inv = 0;      // la prise ne le protège pas du coup qu'elle prépare
    P.ev.push({ k: 'croche', id: j.id, x: r1(j.x), y: r1(j.y) });
    P.blesserJoueur(j, c.coup * f.mult, f.x, f.y);
    etat(f, 'rec', c.recuperation);
  },
  coince(P, b, g, f, p, dt, fini) { if (fini) etat(f, 'rec', 0.45); },
  // Croc tient sa prise à ses pieds, sous la lame de son frère (qui la relâche en frappant, voir leve)
  tient(P, b, g, f, p, dt, fini) {
    const c = g.harpon, j = f.tire && [...P.joueurs.values()].find(j => j.prise && j.prise.o === f.tire);
    if (!j) { f.tire = null; etat(f, 'rec', c.recuperation); return; }
    if (delivre(P, f, c, j)) return;
    j.kx = j.ky = 0;
    if (servant(b, f) && !fini) return;
    relacher(P, f); j.inv = 0;      // personne n'est venu : il frappe lui-même
    P.blesserJoueur(j, c.coup * f.mult, f.x, f.y);
    etat(f, 'rec', c.recuperation);
  },
  // Croc : le moulinet. Seul le bout de la chaîne blesse
  amorce(P, b, g, f, p, dt, fini) {
    f.lame += TOUR * g.moulinet.tours * 0.5 * dt;
    if (p) f.face = norme(tourner(f.face, vers(f, p), g.virage * dt));
    if (fini) etat(f, 'moulinet', g.moulinet.duree);
  },
  moulinet(P, b, g, f, p, dt, fini) {
    const c = g.moulinet, a0 = f.lame, da = TOUR * c.tours * dt;
    f.lame += da;
    if (p) { f.face = norme(tourner(f.face, vers(f, p), g.virage * 0.5 * dt)); if (dist(f, p) > c.rayon * 0.8) aller(P, f, p.x, p.y, c.vitesse, dt); }
    toucher(P, f, o => [0.5, 1].some(k => hyp(f.x + Math.cos(a0 + da * k) * c.rayon - o.x, f.y + Math.sin(a0 + da * k) * c.rayon - o.y) < c.bout + JOUEUR), c.degats, f.x, f.y, null);
    if (fini) etat(f, 'rec', c.recuperation);
  },
  // Survivant : le fléau fraternel. Sa plaie est à nu du moment où il arrache son frère à celui où il le raccroche
  arrache(P, b, g, f, p, dt, fini) { if (p) f.face = norme(tourner(f.face, vers(f, p), g.virage * dt)); if (fini) { f.coups = g.survivant.fleau.coups; abattreFrere(P, g, f, p); } },
  fleau(P, b, g, f, p, dt, fini) {
    const c = g.survivant.fleau;
    f.face = norme(tourner(f.face, vers(f, f.but), g.virage * 2 * dt));
    if (!fini) return;
    ecraser(P, f, f.but.x, f.but.y, c.rayon, c.degats); f.fl = { ...f.but };
    if (--f.coups > 0) abattreFrere(P, g, f, p); else etat(f, 'epuise', c.epuise);
  },
  epuise(P, b, g, f, p, dt, fini) { if (fini) { f.ouvert = false; f.fl = f.but = null; P.ev.push({ k: 'raccroche', x: r1(f.x), y: r1(f.y) }); reprendre(P, b, g, f); } },
  rec(P, b, g, f, p, dt, fini) { if (fini) reprendre(P, b, g, f); },
  sonne(P, b, g, f, p, dt, fini) {
    f.x += f.gx * dt; f.y += f.gy * dt; const k = Math.pow(0.0008, dt); f.gx *= k; f.gy *= k; collision(f, P.arene);
    if (fini) reprendre(P, b, g, f);
  },
};
// Où le frère mort va retomber : là où sa cible sera, à portée de chaîne
function abattreFrere(P, g, f, p) {
  const c = g.survivant.fleau, q = p || f, x = q.x + (q.vx || 0) * 0.3, y = q.y + (q.vy || 0) * 0.3, a = Math.atan2(y - f.y, x - f.x), l = Math.min(c.portee, hyp(x - f.x, y - f.y));
  f.but = borner(f.x + Math.cos(a) * l, f.y + Math.sin(a) * l, P.arene, 14); f.vr = 0;
  etat(f, 'fleau', c.delai);
}
// Le croc a mordu un joueur : il le hisse jusqu'à lui
function harponner(P, f, c, j, a) {
  if (j.etat !== 'ok' || j.prise || j.repit > 0 || j.cocon || f.croc !== a) return;
  a.pris = true;
  f.tire = { trop: 0 }; f.croc = null;
  saisir(P, j, 'croc', f.tire, { duree: 6, debat: 1, degatsParSeconde: 0, repit: c.repit }, 1);
  etat(f, 'hisse', 3);
  servir(P, P.boss, conf(P), f, j);
}
// Harpon servi : Couperet peut-il venir ? Contre un joueur seul, pas avant la phase 2, comme leurs autres attaques simultanées
const peutServir = (P, b, g, croc, f) => !croc.grand && debout(f) && !b.scene && !(b.sursis > 0) && (P.joueurs.size > 1 || b.furie) && dist(f, croc) < g.harpon.servi.portee;
const servant = (b, croc) => { const f = autreDe(b, croc); return croc.tire && croc.tire.servi === f && debout(f) && f.plat ? f : null; };
function servir(P, b, g, croc, j) {
  const f = autreDe(b, croc), c = g.harpon.servi;
  if (croc.frere !== 1 || !peutServir(P, b, g, croc, f) || !['marche', 'rec', 'fauche'].includes(f.st)) return;
  const a = vers(croc, j), l = croc.r + j.r + 4, q = { x: croc.x + Math.cos(a) * l, y: croc.y + Math.sin(a) * l };
  q.place = [1, -1].map(e => borner(q.x + Math.cos(a + e * 1.25) * c.recul, q.y + Math.sin(a + e * 1.25) * c.recul, P.arene, f.r + 2)).sort((u, v) => dist(u, f) - dist(v, f) + (dist(v, q) - dist(u, q)) * 4)[0];
  f.plat = q; croc.tire.servi = f; croc.tire.tient = c.lache * moyenne(P.joueursActifs().filter(k => k !== j).map(frappe));
  etat(f, 'sert', 2);
  P.ev.push({ k: 'sert', id: j.id, x: r1(f.x), y: r1(f.y) });
}
// Assez frappé par les autres, Croc lâche sa prise
function delivre(P, f, c, j) {
  const t = f.tire;
  if (!t.servi || t.tient > 0 || P.joueursActifs().length < 2) return false;
  relacher(P, f);
  P.ev.push({ k: 'echappe', id: j.id, x: r1(j.x), y: r1(j.y) });
  etat(f, 'sonne', c.trebuche); f.gx = f.gy = 0; offrir(P, f);
  return true;
}
const moyenne = l => l.reduce((n, v) => n + v, 0) / (l.length || 1);
// Raté : le croc reste planté dans le mur, et Croc au bout
function planter(P, f, c, a) {
  if (f.croc !== a || a.pris) return;
  const q = borner(a.x, a.y, P.arene);
  f.croc = null; f.px = q.x; f.py = q.y;
  P.ev.push({ k: 'plante', x: r1(q.x), y: r1(q.y), ang: r2(a.ang) });
  etat(f, 'coince', c.coince);
}

// ---------- à deux ----------
const soinPossible = (P, b, g) => { const c = g.couture, [x, y] = b.freres.map(f => f.hp / f.max); return b.soinCd <= 0 && Math.max(x, y) < c.sous && Math.abs(x - y) < c.ecart; };
const executionDue = b => b.furie && b.execCd <= 0;
// Ils laissent tomber leurs attaques : une action à deux les attend dès qu'ils seront libres
const attendDuo = (P, b, g) => b.freres.every(debout) && (b.avant <= 0 || executionDue(b) || soinPossible(P, b, g));

function commencer(P, b, g, nom) {
  const s = b.scene = { nom, ph: '', tm: 0, td: 1, vr: 0, touches: new Set(), p: null, a: 0, x: b.x, y: b.y }, p = cibleCommune(P, b);
  s.p = p && p.id; b.derniere = nom;
  for (const f of b.freres) f.couvert = 0;
  P.ev.push({ k: 'duo', q: nom, x: r1(b.x), y: r1(b.y) });
  SCENES[nom].debut(P, b, g, g[nom], s, p);
}
/** Fin d'une scène : chacun reprend de son côté, sauf ceux qu'elle a laissés dans un état à eux (sonné, essoufflé) */
function finScene(P, b, g) {
  b.scene = null; b.avant = b.furie ? g.furie.seuls : g.seuls;
  for (const j of P.joueurs.values()) j.lien = null;
  for (const m of P.mobs) m.hargne = 0;
  for (const f of b.freres) if (debout(f)) { f.z = 0; collision(f, P.arene); if (!ETATS[f.st] || f.st === 'marche') reprendre(P, b, g, f); }
}
function reposer(P, b, g, duree) { for (const f of b.freres) etat(f, 'rec', duree); finScene(P, b, g); }
/** Ils courent se mettre en place (buts : un point chacun). @returns vrai quand ils y sont, ou qu'ils ont assez couru */
function placer(P, b, s, buts, v, dt, visages) {
  let reste = 0;
  b.freres.forEach((f, i) => {
    f.st = 'court'; const q = borner(buts[i].x, buts[i].y, P.arene, f.r + 2), x = f.x, y = f.y, l = aller(P, f, q.x, q.y, v, dt); reste = Math.max(reste, l);
    const a = l < 26 && visages ? visages[i] : hyp(f.x - x, f.y - y) > 0.3 ? Math.atan2(f.y - y, f.x - x) : f.face; f.face = norme(tourner(f.face, a, 9 * dt));
  });
  return reste < 8 || s.tm <= 0;
}
const cotes = (m, a, l) => [1, -1].map(c => ({ x: m.x + Math.cos(a + c * QUART) * l, y: m.y + Math.sin(a + c * QUART) * l }));      // Couperet à droite, Croc à gauche : plaies au milieu

const SCENES = {
  // Ils courent côte à côte, la chaîne tendue entre eux
  chaine: {
    debut(P, b, g, c, s, p) { s.reste = b.furie ? c.furie : c.passages; this.reculer(P, b, c, s, p); },
    // Le point d'où ils partent : le plus de recul possible, sans traverser toute la salle, ni de potence entre eux et leur cible
    reculer(P, b, c, s, p) {
      const m = milieu(b), o = p || m, a0 = vers(m, o); let mieux = -1e9;
      for (let k = 0; k < 16; k++) {
        const t = a0 + k * TOUR / 16, q = borner(o.x - Math.cos(t) * c.recul, o.y - Math.sin(t) * c.recul, P.arene, c.portee / 2 + 24), l = dist(q, o), a = vers(q, o);
        const barre = P.arene.piliers.some(i => { const dx = i.x - q.x, dy = i.y - q.y, u = dx * Math.cos(a) + dy * Math.sin(a); return u > -i.r - 30 && u < l + 60 && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < c.portee / 2 + i.r + 26; });
        const n = Math.min(c.recul, l) - dist(q, m) * 0.45 - (barre ? 400 : 0);
        if (n > mieux) { mieux = n; s.x = q.x; s.y = q.y; s.a = vers(q, p || m); }
      }
      s.touches = new Set(); phase(s, 'place', c.place);
    },
    pas(P, b, g, c, s, dt, fini) {
      const p = suivi(P, s), [A, B] = b.freres;
      if (s.ph === 'place') {
        if (p) s.a = norme(tourner(s.a, vers(s, p), c.virage * dt));
        if (!placer(P, b, s, cotes(s, s.a, c.portee / 2), c.approche, dt, [s.a, s.a])) return;
        phase(s, 'tend', s.lance ? c.relance : c.preparation); s.lance = true; for (const f of b.freres) f.st = 'tend';
      } else if (s.ph === 'tend') {
        if (s.tm > c.verrou) { if (p) s.a = norme(tourner(s.a, vers(s, p), c.virage * dt)); } else s.vr = 1;
        cotes(s, s.a, c.portee / 2).forEach((q, i) => { const f = b.freres[i], k = Math.min(1, dt * 9); f.x += (q.x - f.x) * k; f.y += (q.y - f.y) * k; f.face = norme(tourner(f.face, s.a, 9 * dt)); collision(f, P.arene); });
        if (!fini) return;
        s.l = (p ? dist(s, p) : 200) + c.elan; s.fait = 0; phase(s, 'court', 9); for (const f of b.freres) f.st = 'fonce';
        P.ev.push({ k: 'elance', x: r1(b.x), y: r1(b.y), id: 'b' });
      } else {
        const C = Math.cos(s.a), S = Math.sin(s.a), pas = c.vitesse * (A.lent > 0 || B.lent > 0 ? 0.7 : 1) * dt;
        for (const f of b.freres) { f.x += C * pas; f.y += S * pas; f.face = s.a; }
        s.fait += pas;
        const mur = b.freres.some(f => { const x = f.x, y = f.y; collision(f, { ...P.arene, piliers: [] }); return (x - f.x) * C + (y - f.y) * S > pas * 0.6; });      // l'un d'eux bute contre un mur
        toucher(P, A, o => segment(o, A, B) < c.epaisseur + JOUEUR || b.freres.some(f => dist(f, o) < f.r + JOUEUR), c.degats, b.x - C * 60, b.y - S * 60, s.touches);
        // Une potence sur le passage : la chaîne s'y enroule et les ramène l'un contre l'autre
        const q = P.arene.piliers.find(q => (q.x - A.x) * C + (q.y - A.y) * S > -q.r && (segment(q, A, B) < q.r + 2 || b.freres.some(f => dist(f, q) < q.r + f.r)));
        if (q) return cogner(P, b, g, c.sonne, { x: q.x + C * (q.r + 26), y: q.y + S * (q.r + 26) });
        if (s.fait < s.l && !mur) return;
        if (--s.reste > 0) this.reculer(P, b, c, s, p); else reposer(P, b, g, c.recuperation);
      }
    },
  },
  // Croc fait tournoyer son frère au bout de la chaîne, et le lance
  fronde: {
    debut(P, b, g, c, s) { s.reste = b.furie ? c.furie : c.lancers; s.ang = vers(b.freres[1], b.freres[0]); s.duree = c.preparation; phase(s, 'place', c.place); },
    pas(P, b, g, c, s, dt, fini) {
      const p = suivi(P, s), [A, B] = b.freres;
      if (s.ph === 'place' || s.ph === 'ramene') {
        s.ang = vers(B, A); B.st = 'lanceur'; A.st = s.ph === 'place' ? 'court' : 'traine'; B.face = norme(tourner(B.face, s.ang, 6 * dt));
        const l = dist(A, B) - c.rayon, v = s.ph === 'place' ? c.approche : c.vitesse;
        A.x -= Math.cos(s.ang) * Math.sign(l) * Math.min(Math.abs(l), v * dt); A.y -= Math.sin(s.ang) * Math.sign(l) * Math.min(Math.abs(l), v * dt); collision(A, P.arene);
        A.face = s.ph === 'place' ? norme(s.ang + Math.PI) : A.face;
        if (s.ph === 'ramene') toucher(P, B, o => dist(o, A) < A.r + JOUEUR, c.degatsTour, B.x, B.y, s.touches);
        if (Math.abs(l) > 6 && !fini) return;
        s.touches = new Set(); this.viser(P, c, s, B, p); phase(s, 'tourne', s.duree);
      } else if (s.ph === 'tourne') {
        const w = 5 + 9 * (1 - s.tm / s.td); s.ang += w * dt;
        const q = borner(B.x + Math.cos(s.ang) * c.rayon, B.y + Math.sin(s.ang) * c.rayon, P.arene, A.r); A.x = q.x; A.y = q.y; A.z = 12; A.st = 'tournoie'; A.face = norme(s.ang + QUART); B.face = norme(s.ang);
        toucher(P, B, o => dist(o, A) < A.r + JOUEUR, c.degatsTour, B.x, B.y, null);
        if (s.tm > c.verrou) this.viser(P, c, s, B, p); else s.vr = 1;
        if (!fini) return;
        s.sx = A.x; s.sy = A.y; phase(s, 'vol', Math.max(0.3, hyp(s.bx - A.x, s.by - A.y) / c.vitesse)); A.st = 'vol'; A.face = Math.atan2(s.by - A.y, s.bx - A.x); etat(B, 'rec', c.recuperation); B.st = 'lache';
        P.ev.push({ k: 'fronde', x: r1(A.x), y: r1(A.y), ang: r2(A.face) });
      } else {
        const k = cl(1 - s.tm / s.td, 0, 1);
        A.x = s.sx + (s.bx - s.sx) * k; A.y = s.sy + (s.by - s.sy) * k; A.z = 12 * (1 - k) + Math.sin(k * Math.PI) * 60;
        if (!fini) return;
        A.z = 0; A.x = s.bx; A.y = s.by; ecraser(P, A, s.bx, s.by, c.impact, c.degats); collision(A, P.arene);
        if (--s.reste > 0) { s.duree = c.relance; s.touches = new Set(); phase(s, 'ramene', 1.2); return; }
        sonner(P, A, c.assomme, 0, 0); etat(B, 'rec', c.recuperation); finScene(P, b, g);
      }
    },
    viser(P, c, s, B, p) {
      if (!p) { s.bx ??= P.arene.centre.x; s.by ??= P.arene.centre.y; return; }
      const x = p.x + p.vx * 0.25, y = p.y + p.vy * 0.25, a = Math.atan2(y - B.y, x - B.x), l = Math.min(c.portee, hyp(x - B.x, y - B.y)), q = borner(B.x + Math.cos(a) * l, B.y + Math.sin(a) * l, P.arene, 30);
      s.bx = q.x; s.by = q.y;
    },
  },
  // Des deux côtés du même joueur
  tenaille: {
    debut(P, b, g, c, s, p) {
      let mieux = -1e9; const [A, B] = b.freres, o = p || b;
      for (let k = 0; k < 12; k++) {      // l'axe le plus dégagé, en évitant qu'ils se croisent
        const a = k * TOUR / 12, l = [0, Math.PI].map(e => Math.min(c.ecart, distanceLibre(o.x, o.y, a + e, A.r, P.arene)));
        const n = Math.min(...l) * 2 - (hyp(o.x + Math.cos(a) * l[0] - A.x, o.y + Math.sin(a) * l[0] - A.y) + hyp(o.x - Math.cos(a) * l[1] - B.x, o.y - Math.sin(a) * l[1] - B.y)) * 0.35;
        if (n > mieux) { mieux = n; s.a = a; }
      }
      phase(s, 'place', c.place);
    },
    pas(P, b, g, c, s, dt, fini) {
      const p = suivi(P, s), [A, B] = b.freres;
      if (!p) return reposer(P, b, g, c.recuperation);
      s.x = p.x; s.y = p.y;
      if (s.ph === 'place') {
        const buts = [0, Math.PI].map(e => { const l = Math.max(60, Math.min(c.ecart, distanceLibre(p.x, p.y, s.a + e, A.r, P.arene))); return { x: p.x + Math.cos(s.a + e) * l, y: p.y + Math.sin(s.a + e) * l }; });
        if (!placer(P, b, s, buts, c.approche, dt, b.freres.map(f => vers(f, p)))) return;
        phase(s, 'vise', c.preparation);
      } else if (s.ph === 'vise') {
        for (const f of b.freres) { f.st = 'tend'; f.face = norme(tourner(f.face, vers(f, p), 8 * dt)); }
        if (!fini) return;
        s.touches = new Set(); s.pris = false; for (const f of b.freres) { f.st = 'fonce'; f.face = vers(f, p); } phase(s, 'ruent', 1.5);
        P.ev.push({ k: 'elance', x: r1(b.x), y: r1(b.y), id: 'b' });
      } else {
        for (const f of b.freres) {
          const autre = autreDe(b, f), loin = dist(f, p) > 95 && dist(f, autre) > 150;      // de près, ils ne corrigent plus : c'est là qu'on esquive
          f.face = norme(tourner(f.face, vers(f, loin ? p : autre), (loin ? c.virage : c.virage * 3) * dt));
          f.x += Math.cos(f.face) * c.vitesse * dt; f.y += Math.sin(f.face) * c.vitesse * dt; collision(f, P.arene);
          if (toucher(P, f, o => dist(f, o) < f.r + JOUEUR, c.degats, f.x, f.y, s.touches).length) s.pris = true;
        }
        if (dist(A, B) < A.r + B.r + 8) {
          if (s.pris) return reposer(P, b, g, c.recuperation);
          // Personne entre eux : ils se rentrent dedans, et c'est le mieux portant qui prend le plus
          const forts = A.hp >= B.hp ? [1, 0] : [0, 1], m = milieu(b);
          cogner(P, b, g, c.sonne, m);
          for (const f of b.freres) if (P.boss === b && b.dead <= 0 && debout(f)) { f.hp -= f.max * c.choc[forts[f.frere]]; f.hurt = 0.3; if (f.hp <= 0) abattre(P, f); }
          return;
        }
        if (fini) reposer(P, b, g, c.recuperation);
      }
    },
  },
  // Flanc contre flanc, comme une toupie
  recolles: {
    debut(P, b, g, c, s) { Object.assign(s, milieu(b)); s.a = b.freres[0].face; s.recus = []; phase(s, 'place', c.place); },
    pas(P, b, g, c, s, dt, fini) {
      const p = suivi(P, s), demi = b.freres[0].r - 5;
      if (s.ph === 'place') {
        const [A, B] = b.freres; s.a = norme(vers(B, A) - QUART); Object.assign(s, milieu(b));
        if (!placer(P, b, s, cotes(s, s.a, demi), c.approche, dt, [s.a, s.a])) return;
        phase(s, 'toupie', c.duree); s.vx = s.vy = 0; s.recus = [];
        P.ev.push({ k: 'recolle', x: r1(s.x), y: r1(s.y) });
        return;
      }
      s.a = norme(s.a + TOUR * c.tours * dt * (s.ph === 'gronde' ? 1.6 : 1));
      if (s.ph === 'toupie' && p) {
        const a = vers(s, p), v = b.furie ? c.furie : c.vitesse, k = Math.min(1, dt * 2.6);
        s.vx += (Math.cos(a) * v - s.vx) * k; s.vy += (Math.sin(a) * v - s.vy) * k;
        const e = { x: s.x + s.vx * dt, y: s.y + s.vy * dt, r: c.rayon - 8 }; collision(e, P.arene); s.x = e.x; s.y = e.y;
      }
      cotes(s, s.a, demi).forEach((q, i) => Object.assign(b.freres[i], { x: q.x, y: q.y, face: s.a, st: 'toupie' }));
      toucher(P, b.freres[0], o => dist(o, s) < c.rayon + JOUEUR, c.degats, s.x, s.y, null);
      if (s.ph === 'toupie') {
        if (separes(P, c, s)) { P.ev.push({ k: 'separe', x: r1(s.x), y: r1(s.y) }); return cogner(P, b, g, c.sonne, s, 620); }
        if (fini) phase(s, 'gronde', c.eclat.delai);
      } else if (fini) { ecraser(P, b.freres[0], s.x, s.y, c.eclat.rayon, c.eclat.degats); reposer(P, b, g, c.recuperation); cotes(s, s.a, 60).forEach((q, i) => { Object.assign(b.freres[i], q); collision(b.freres[i], P.arene); }); }
    },
  },
  // Leurs vies sont trop proches : le plus faible recoud le mieux portant
  couture: {
    debut(P, b, g, c, s) { s.soigne = b.freres[0].hp >= b.freres[1].hp ? 0 : 1; s.a = 0; phase(s, 'place', c.place); },
    pas(P, b, g, c, s, dt, fini) {
      const f = b.freres[s.soigne], autre = autreDe(b, f);
      if (s.ph === 'place') {
        const a = vers(b.freres[1], b.freres[0]), m = borner(milieu(b).x, milieu(b).y, P.arene, c.distance / 2 + 30), buts = [0, Math.PI].map(e => ({ x: m.x + Math.cos(a + e) * c.distance / 2, y: m.y + Math.sin(a + e) * c.distance / 2 }));
        if (!placer(P, b, s, buts, c.approche, dt)) return;
        const pv = Math.max(1, c.fil * P.joueursActifs().reduce((n, j) => n + frappe(j), 0));      // ceux qui sont à terre ne comptent pas
        s.fil = { hp: pv, max: pv }; phase(s, 'coud', c.duree);
        P.ev.push({ k: 'coud', x: r1(f.x), y: r1(f.y), n: s.soigne });
        return;
      }
      for (const q of b.freres) { q.st = q === f ? 'cousu' : 'coud'; q.face = norme(tourner(q.face, vers(q, autreDe(b, q)) + q.cote * QUART, 7 * dt)); }      // plaie contre plaie, le fil passe de l'une à l'autre
      f.hp = Math.min(f.max, f.hp + f.max * c.soin * dt);
      if (s.fil.hp > 0 && !fini && f.hp < f.max) return;
      const coupe = s.fil.hp <= 0;
      b.soinCd = c.recharge; const avant = b.avant;
      if (coupe) { sonner(P, autre, c.coupe, 0, 0); etat(f, 'rec', c.coupe * 0.5); }
      finScene(P, b, g); b.avant = Math.max(1, avant);
    },
  },
  // L'attaque ultime : tout le monde au billot
  execution: {
    debut(P, b, g, c, s) { const q = P.arene.billot || P.arene.centre; s.x = q.x; s.y = q.y; s.r = q.r || 100; phase(s, 'place', c.place);
      // Un seul condamné au billot : celui qu'un paladin désigne en les défiant, sinon jamais deux fois de suite le même
      const l = P.joueursActifs(), autres = l.filter(j => j.id !== b.lie);
      if (!b.freres.some(f => f.defi) && autres.length) s.p = autres[Math.floor(P.alea() * autres.length)].id;
      b.lie = s.p; const j = P.joueurs.get(s.p);
      if (j) P.ev.push({ k: 'designe', id: j.id, x: r1(j.x), y: r1(j.y) });
      ameuter(P, b, c.condamnes);
    },
    pas(P, b, g, c, s, dt, fini) {
      const buts = [-1, 1].map(e => ({ x: s.x + e * 150, y: s.y - 105 }));      // Couperet à l'ouest, Croc à l'est, tournés vers le sud : les plaies au milieu
      if (s.ph === 'place') {
        const pret = placer(P, b, s, buts, c.approche, dt, [QUART, QUART]);
        if (!pret || s.tm > c.place - 0.9) return;
        phase(s, 'tire', c.duree); b.freres[0].st = 'brandit'; b.freres[1].st = 'enroule';
        const j = suivi(P, s), groupe = P.joueursActifs();
        for (const k of groupe) k.res = k.st.ressourceMax;      // de quoi frapper : sans cela, un archer essoufflé condamnerait tout le monde
        if (j) {
          b.lie = j.id; if (j.prise) lacher(P, j);
          const pv = c.chaine * groupe.reduce((n, k) => n + frappe(k), 0);
          j.lien = { x: s.x, y: s.y, l: dist(j, s) + 1, l0: dist(j, s) + 1, hp: pv, max: pv, faits: new Map() };
          P.ev.push({ k: 'enchaine', id: j.id, x: r1(j.x), y: r1(j.y) });
        }
        return;
      }
      for (const f of b.freres) f.face = norme(tourner(f.face, QUART, 6 * dt));
      const k = cl((s.td - s.tm) / c.tire, 0, 1); s.vr = s.tm < 1 ? 1 : 0;
      for (const j of P.joueurs.values()) {
        const q = j.lien; if (!q) continue;
        if (j.etat !== 'ok') { j.lien = null; continue; }
        q.l = Math.min(q.l, Math.max(c.court, q.l0 + (c.court - q.l0) * k * k * (3 - 2 * k)));
        const d = dist(j, q); if (d > q.l) { j.x = q.x + (j.x - q.x) / d * q.l; j.y = q.y + (j.y - q.y) / d * q.l; }
      }
      if (!fini) return;
      P.ev.push({ k: 'lame', x: r1(s.x), y: r1(s.y), r: s.r });
      for (const j of P.joueurs.values()) if (j.lien && j.etat === 'ok') executer(P, j);
      toucher(P, b.freres[0], o => dist(o, s) < s.r + JOUEUR, c.degats, s.x, s.y);
      b.execCd = c.recharge;
      reposer(P, b, g, c.recuperation);
    },
  },
  // Le survivant va chercher son frère et l'enchaîne contre lui
  union: {
    debut(P, b, g, c, s) { phase(s, 'va', g.survivant.place); },
    pas(P, b, g, c, s, dt, fini) {
      const f = b.freres[b.survivant], m = autreDe(b, f), v = g.survivant;
      if (s.ph === 'va') {
        f.st = 'court'; f.face = norme(tourner(f.face, vers(f, m), 8 * dt));
        if (aller(P, f, m.x, m.y, 330, dt) > f.r + m.r && !fini) return;
        s.gain = f.max * v.soin / v.recoud; f.st = 'recoud'; phase(s, 'recoud', v.recoud);
        P.ev.push({ k: 'survivant', x: r1(f.x), y: r1(f.y), n: f.frere });
        return;
      }
      f.hp = Math.min(f.max, f.hp + s.gain * dt); f.r += (v.rayon - f.r) * Math.min(1, dt * 2);
      if (!fini) return;
      Object.assign(f, { grand: true, r: v.rayon, mult: b.mult * v.degats, sac: [], derniere: '', cote: 1 });
      P.ev.push({ k: 'grandit', x: r1(f.x), y: r1(f.y) });
      finScene(P, b, g); f.cd = 0.8;
    },
  },
};
// Exécution : les cachots s'ouvrent. Un condamné sur deux court sur le joueur enchaîné, les autres gênent ceux qui viennent l'aider (voir proieDe)
function ameuter(P, b, c) {
  const type = P.confEpisode().boss.renforts?.monstre;
  if (type) for (let i = 0; i < c.nombre + c.parJoueurEnPlus * (P.joueurs.size - 1); i++) P.apparaitre(type, b.mult);
  for (const m of P.mobs) m.hargne = c.vitesse;
}
// Recollés : assez de coups venus de deux côtés opposés, dans un court laps de temps
function cotesFrappes(P, c, s) {
  const seuls = P.joueurs.size === 1, t = P.temps - (seuls ? c.fenetreSeul : c.fenetre), assez = c.cote + c.coteParJoueurEnPlus * (P.joueurs.size - 1);
  s.recus = s.recus.filter(h => h.t > t);
  let mieux = { a: 0, x: 0, y: 0, n: -1 };
  for (const h of s.recus) {
    const somme = a => Math.min(1, s.recus.reduce((n, o) => n + (ecart(o.a, a) < 1.05 ? o.d : 0), 0) / assez), x = somme(h.a), y = somme(h.a + Math.PI), n = Math.min(x, y) * 2 + x + y;
    if (n > mieux.n) mieux = { a: h.a, x, y, n };
  }
  return mieux;
}
function separes(P, c, s) { s.vu = cotesFrappes(P, c, s); return s.vu.x >= 1 && s.vu.y >= 1; }

/** Ils se heurtent en m et repartent chacun de son côté, sonnés */
function cogner(P, b, g, duree, m, force = 470) {
  const [A, B] = b.freres, a = vers(B, A), l = A.r + 4;
  P.ev.push({ k: 'cogne', x: r1(m.x), y: r1(m.y) });
  A.x = m.x + Math.cos(a) * l; A.y = m.y + Math.sin(a) * l; B.x = m.x - Math.cos(a) * l; B.y = m.y - Math.sin(a) * l;
  for (const f of b.freres) collision(f, P.arene);
  sonner(P, A, duree, a, force); sonner(P, B, duree, a + Math.PI, force);
  finScene(P, b, g);
}
/** La lame est tombée sur un joueur encore enchaîné : mort sur le coup, rien ne l'en protège */
function executer(P, j) {
  j.bouclier = null; j.inv = 0;
  P.tomber(j); j.etat = 'mort'; j.saigne = 0;
  P.ev.push({ k: 'pdie', id: j.id, x: r1(j.x), y: r1(j.y) });
}

// ---------- pas de simulation ----------
export function stepJumeaux(P, b, dt) {
  const g = conf(P);
  for (const f of b.freres) {
    f.hurt -= dt; f.lent -= dt; f.fige -= dt; f.sacre -= dt;
    if (!debout(f)) continue;
    if (f.z < 30) P.bruler(f, dt);
    if (f.hp <= 0 && abattre(P, f)) return;
    if (debout(f)) couvrir(P, b, f, g, dt);
  }
  b.soinCd -= dt; b.execCd -= dt;
  if (b.sursis > 0) {      // l'autre avait quelques secondes de plus à vivre
    b.sursis -= dt;
    if (b.sursis <= 0) {
      const m = b.freres.find(f => f.genoux), s = autreDe(b, m);
      b.sursis = 0; m.genoux = false; m.mort = true; m.st = 'mort'; relacher(P, s); s.croc = null; s.z = 0;
      b.survivant = s.frere; b.furie = 1; b.scene = null; b.execCd = 1e9; s.plat = null;
      commencer(P, b, g, 'union');
    }
  }
  const [A, B] = b.freres;
  if (!b.furie && A.hp + B.hp < g.furie.seuil * (A.max + B.max)) {
    b.furie = 1; const r = P.confEpisode().boss.renforts;
    P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
    if (r?.furie) for (let i = 0; i < r.furie.entree + r.furie.parJoueurEnPlus * (P.joueurs.size - 1); i++) P.apparaitre(r.monstre, b.mult);
  }
  // Ils sont libres tous les deux : une action à deux, si le moment est venu
  if (!b.scene && b.freres.every(f => debout(f) && f.st === 'marche') && P.joueursActifs().length && attendDuo(P, b, g)) {
    if (executionDue(b)) commencer(P, b, g, 'execution');
    else if (soinPossible(P, b, g)) commencer(P, b, g, 'couture');
    else {
      const l = ['chaine', 'fronde', 'tenaille', 'recolles'];
      if (!b.sac.some(n => n !== b.derniere)) b.sac = l.flatMap(n => Array(g[n].poids).fill(n));
      const choix = b.sac.filter(n => n !== b.derniere), n = choix[Math.floor(P.alea() * choix.length)];
      b.sac.splice(b.sac.indexOf(n), 1);
      commencer(P, b, g, n);
    }
  }
  if (b.scene) {
    const s = b.scene, d = dt * Math.min(...b.freres.map(f => (debout(f) ? P.rythme(f) : 1)));      // l'un ralenti, l'autre l'attend
    s.tm -= d;
    SCENES[s.nom].pas(P, b, g, g[s.nom], s, d, s.tm <= 0);
  }
  if (P.boss !== b || b.dead > 0) return;
  if (!b.scene) for (const f of b.freres) {
    if (!debout(f)) { if (f.genoux) f.tm = b.sursis; continue; }
    const d = dt * P.rythme(f), p = cibler(P, b, f, g, dt);
    f.tm -= d;
    ETATS[f.st](P, b, g, f, p, d, f.tm <= 0);
    if (P.boss !== b || b.dead > 0 || b.scene) return;
  }
  // Ils ne se marchent pas dessus
  if (!b.scene && b.freres.every(debout)) { const d = dist(A, B), m = A.r + B.r + 6; if (d < m) { const a = d > 0.01 ? vers(B, A) : 0, k = (m - d) / 2; for (const [f, e] of [[A, 1], [B, -1]]) { f.x += Math.cos(a) * k * e; f.y += Math.sin(a) * k * e; collision(f, P.arene); } } }
  // Le chef d'orchestre suit : milieu des deux corps, ou le survivant
  const v = b.freres.filter(debout), n = v.length || 1;
  b.x = v.reduce((x, f) => x + f.x, 0) / n; b.y = v.reduce((y, f) => y + f.y, 0) / n;
  b.hp = Math.max(1, A.hp + B.hp); b.cible = v[0]?.cible ?? null; b.r = v[0]?.r ?? b.r; b.hurt = Math.max(A.hurt, B.hurt);
  b.st = b.scene ? b.scene.nom : b.survivant !== null ? v[0]?.st : 'combat'; b.tm = b.scene ? b.scene.tm : 0; b.td = b.scene ? b.scene.td : 1;
}

// ---------- ce que voient les joueurs ----------
/** Zones annoncées au sol (voir traitsVus) ; f 'a' : anneau, w sa largeur */
export function annoncesJumeaux(P) {
  const b = jumeaux(P), l = [];
  if (!b) return l;
  const g = conf(P), k = o => r2(o.td > 0 ? cl(1 - o.tm / o.td, 0, 1) : 1), s = b.scene;
  if (!s) for (const f of b.freres) {
    const o = { id: 'b' + f.frere, x: r1(f.x), y: r1(f.y), a: r2(f.face), k: k(f), v: f.vr };
    if (f.st === 'arme') l.push({ ...o, f: 's', a: r2(norme(f.face + f.cote * g.taille.decale)), l: g.taille.rayon, o: g.taille.angle });
    else if (f.st === 'leve') l.push({ ...o, f: 'l', l: g.billot.longueur, w: g.billot.largeur });
    else if (f.st === 'vise') l.push({ ...o, f: 'l', l: Math.round(distanceLibre(f.x, f.y, f.face, 0, P.arene)), w: g.harpon.trait.rayon * 2 });
    else if (f.st === 'amorce' || f.st === 'moulinet') l.push({ ...o, f: 'a', l: g.moulinet.rayon + g.moulinet.bout, w: g.moulinet.bout * 2, k: f.st === 'amorce' ? o.k : 1, v: f.st === 'amorce' ? 0 : 1 });
    else if (f.st === 'fleau') l.push({ ...o, f: 'c', x: r1(f.but.x), y: r1(f.but.y), l: g.survivant.fleau.rayon, v: f.tm < 0.25 ? 1 : 0 });
  }
  else {
    const c = g[s.nom], [A, B] = b.freres, o = { id: 'd', k: k(s), v: s.vr };
    if (s.nom === 'chaine' && (s.ph === 'tend' || s.ph === 'court')) { const m = milieu(b), p = P.joueurs.get(s.p), reste = s.ph === 'court' ? s.l - s.fait : (p ? dist(s, p) : 200) + c.elan; l.push({ ...o, f: 'l', x: r1(m.x), y: r1(m.y), a: r2(s.a), l: Math.round(Math.max(20, Math.min(reste, jusquauMur(P, m, s.a)))), w: Math.round(dist(A, B) + A.r * 2), k: s.ph === 'court' ? 1 : o.k, v: s.ph === 'court' ? 1 : o.v }); }
    if (s.nom === 'fronde' && s.ph === 'tourne') { l.push({ ...o, id: 'd0', f: 'c', x: r1(B.x), y: r1(B.y), l: c.rayon + A.r, k: 1, v: 1 }, { ...o, id: 'd1', f: 'c', x: r1(s.bx), y: r1(s.by), l: c.impact }); }
    if (s.nom === 'fronde' && s.ph === 'vol') l.push({ ...o, id: 'd1', f: 'c', x: r1(s.bx), y: r1(s.by), l: c.impact, k: 1, v: 1 });
    if (s.nom === 'tenaille' && s.ph !== 'place') for (const f of b.freres) l.push({ ...o, id: 'd' + f.frere, f: 'l', x: r1(f.x), y: r1(f.y), a: r2(s.ph === 'vise' ? vers(f, s) : f.face), l: Math.round(s.ph === 'vise' ? dist(f, s) + 20 : Math.max(20, dist(A, B) / 2)), w: f.r * 2, k: s.ph === 'vise' ? o.k : 1, v: s.ph === 'vise' ? 0 : 1 });
    if (s.ph === 'gronde') l.push({ ...o, f: 'c', x: r1(s.x), y: r1(s.y), l: c.eclat.rayon, v: s.tm < 0.25 ? 1 : 0 });
    if (s.nom === 'execution') l.push({ ...o, f: 'c', x: r1(s.x), y: r1(s.y), l: s.r, k: s.ph === 'tire' ? o.k : 0 });
  }
  return l;
}
const jusquauMur = (P, m, a) => distanceLibre(m.x, m.y, a, 25, { ...P.arene, piliers: [] });

/** Champs ajoutés au boss envoyé aux joueurs */
export function jumeauxVus(P, b) {
  if (b.k !== 'jumeaux') return undefined;
  const s = b.scene, g = conf(P), fini = b.dead > 0;
  return {
    fr: b.freres.map(f => ({
      x: r1(f.x), y: r1(f.y), z: r1(f.z), f: r2(f.face), hp: Math.ceil(Math.max(0, f.hp)), hm: f.max, st: fini && !f.mort ? 'meurt' : f.st, tm: r2(f.tm), td: f.td, vr: f.vr || undefined, r: Math.round(f.r),
      ha: f.st === 'amorce' || f.st === 'moulinet' ? r2(norme(f.lame)) : undefined, px: f.st === 'coince' ? r1(f.px) : undefined, py: f.st === 'coince' ? r1(f.py) : undefined,      // angle du moulinet, croc planté dans un mur
      hi: f.tire ? [...P.joueurs.values()].find(j => j.prise?.o === f.tire)?.id : undefined, gr: f.grand ? 1 : undefined, ou: f.ouvert ? 1 : undefined,      // joueur harponné, survivant grandi, plaie à nu
      cv: f.couvert > 0 ? r2(f.couvert) : undefined, us: f.usure > 0 && !f.grand ? r2(Math.min(1, f.usure / seuilPlaie(P, g.flanc.couvre))) : undefined, se: f.tire?.servi ? 1 : undefined,      // plaie couverte, bientôt couverte (0 à 1), harpon servi à son frère
      fl: f.fl ? [r1(f.fl.x), r1(f.fl.y)] : undefined, fb: f.st === 'fleau' ? [r1(f.but.x), r1(f.but.y)] : undefined,
      hu: f.hurt > 0 ? 1 : 0, le: f.lent > 0 ? 1 : 0, fe: f.feu ? 1 : 0, sa: f.sacre > 0 ? 1 : 0, df: f.defi ? 1 : 0, ra: f.fige > 0 ? P.rythme(f) : undefined,
    })),
    sc: s ? s.ph : undefined, sx: s && s.ph === 'toupie' ? r1(s.x) : undefined, sy: s && s.ph === 'toupie' ? r1(s.y) : undefined,
    su: b.sursis > 0 ? r2(b.sursis) : undefined, sv: b.survivant ?? undefined,      // temps qu'il reste pour achever l'autre ; numéro du survivant
    fi: s?.fil ? r2(Math.max(0, s.fil.hp / s.fil.max)) : undefined, so: s?.fil ? s.soigne : undefined,      // fil de la couture, et celui qu'il soigne
    co: s && s.vu && s.ph === 'toupie' ? [r2(s.vu.a), r2(s.vu.x), r2(s.vu.y)] : undefined,      // recollés : direction des coups reçus, et où en est chaque côté
    ma: g.sursis, ci: s && s.nom === 'execution' ? s.p : undefined,      // celui qui est désigné pour le billot
  };
}
