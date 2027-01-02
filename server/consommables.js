// Consommables dont l'effet ne se résume pas à un bonus de statistiques. Leurs valeurs sont dans data/levelup.json, champ « effet ».
// Chacun sert une fois par épisode ; un usage impossible (rien à viser, enchaîné…) est refusé et l'objet reste disponible.
//
//   renaissance  luciole : attend dans l'inventaire ; à terre, son porteur se relève tout seul. Sans effet sur une mort sur le coup
//   retour       sablier fêlé : ramène où l'on était quelques secondes plus tôt, avec les PV d'alors
//   miroir       miroir de poche : armé jusqu'au prochain projectile ennemi qui touche, et qui repart vers son tireur
//   grappin      flèche-grappin (archer) : tire vers le point visé, ou ramène vers soi un allié à terre
//   increvable   hydromel enragé (barbare) : les PV ne descendent pas sous 1, puis étourdissement
//   banniere     bannière sacrée (paladin) : zone au sol (Partie.zones, k 'd') qui réduit les dégâts reçus
//   diablotin    parchemin (mage) : voir diablotin.js
//
// Un nouveau projectile ennemi doit appeler refleter() juste avant de blesser un joueur, sinon le miroir ne le renvoie pas.

import { DT, hyp, distanceLibre, demarrerCharge, degager } from '../shared/arene.js';
import { lacher } from './crypte.js';
import { solSur } from './puits.js';
import { invoquer } from './diablotin.js';

const r1 = v => Math.round(v * 10) / 10;
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

/** Consommables d'un joueur, dans l'ordre de ses touches 1, 2, 3… */
export const inventaire = (P, j) => (j.profil.choix || []).filter(id => P.d.objetsParId[id]?.type === 'consommable');
/** Le premier objet pas encore servi qui a cet effet : { i, c (ses valeurs) }, ou null */
export function reserve(P, j, effet) {
  const l = inventaire(P, j), i = l.findIndex((id, i) => P.d.objetsParId[id].effet[effet] && !j.conso.has(i));
  return i < 0 ? null : { i, c: P.d.objetsParId[l[i]].effet[effet] };
}

/** Dépose un corps en (x, y), ou au plus près si l'endroit est pris : mur, colonne, trou, trou noir */
export function deposer(P, c, x, y) {
  c.x = x; c.y = y;
  for (let i = 0; i < 2; i++) {
    degager(c, P.arene);
    if (P.puits) { const q = solSur(P, c.x, c.y, 10); c.x = q.x; c.y = q.y; }
  }
  const T = P.boss?.trou, loin = T && T.r + c.r + 30;
  if (T && dist(c, T) < loin) {      // du côté du centre de la salle s'il est en plein milieu du trou noir
    const a = dist(c, T) > 4 ? vers(T, c) : vers(T, P.arene.centre);
    c.x = T.x + Math.cos(a) * loin; c.y = T.y + Math.sin(a) * loin;
    degager(c, P.arene);
    if (dist(c, T) < loin - 20) { const b = vers(T, P.arene.centre); c.x = T.x + Math.cos(b) * loin; c.y = T.y + Math.sin(b) * loin; }
  }
}
const praticable = (P, x, y, r) => { const q = { x, y, r }; deposer(P, q, x, y); return hyp(q.x - x, q.y - y) < 1; };

/** Effets particuliers d'un objet que l'on vient d'utiliser. e : entrée du joueur (point visé). @returns faux si l'usage est refusé */
export function employer(P, j, c, e, i) {
  if (c.renaissance) return false;      // elle se déclenche toute seule
  if (c.retour) return revenir(P, j);
  if (c.miroir) { if (j.miroir) return false; j.miroir = { i, ...c.miroir }; }
  if (c.grappin) return grappiner(P, j, c.grappin, e);
  if (c.increvable) j.increvable = { t: c.duree, etourdi: c.increvable.etourdi };
  if (c.banniere) P.zones.push({ id: P.nid++, k: 'd', x: j.x, y: j.y, r: c.banniere.rayon, delai: 0, tm: c.banniere.duree, reduction: c.banniere.reduction, own: j.id });
  if (c.diablotin) invoquer(P, j, c.diablotin);
  return true;
}

// ---------- luciole de résurrection ----------
/** Il vient de tomber : sa luciole s'allume s'il lui en reste une */
export function allumerLuciole(P, j) { const q = reserve(P, j, 'renaissance'); j.luciole = q && { i: q.i, t: q.c.delai, pv: q.c.pv }; }
/** À terre, mais sur le point de se relever seul : le groupe n'a pas encore perdu */
export const renaitra = j => j.etat === 'aterre' && !!j.luciole;
export function stepLuciole(P, j, dt) {
  if (!j.luciole || (j.luciole.t -= dt) > 0) return;
  j.conso.add(j.luciole.i);
  Object.assign(j, { etat: 'ok', hp: j.st.pvMax * j.luciole.pv, inv: 1.5, relev: 0, luciole: null, tracte: null });
  deposer(P, j, j.x, j.y);
  P.ev.push({ k: 'releve', id: j.id, x: r1(j.x), y: r1(j.y), lu: 1 });
}

// ---------- sablier fêlé ----------
/** Retient où il était et ses PV, tant qu'il a un sablier à utiliser */
export function memoriser(P, j) {
  const q = reserve(P, j, 'retour');
  if (!q) { if (j.memoire.length) j.memoire = []; return; }
  j.memoire.push({ t: P.temps, x: j.x, y: j.y, hp: j.hp });
  while (j.memoire.length > 1 && j.memoire[1].t <= P.temps - q.c.duree + 1e-6) j.memoire.shift();
}
function revenir(P, j) {
  const m = j.memoire[0];
  if (!m || j.lien || j.tombe) return false;      // enchaîné au billot, ou au fond d'un trou : rien ne l'en sort
  const x0 = j.x, y0 = j.y;
  lacher(P, j);
  P.interrompre(j);
  Object.assign(j, { roll: 0, kx: 0, ky: 0, imm: 0, trou: null, hp: Math.min(j.st.pvMax, m.hp), inv: Math.max(j.inv, 0.5), memoire: [] });
  deposer(P, j, m.x, m.y);
  j.sauts = (j.sauts || 0) + 1;      // à l'écran, il ne glisse pas d'un endroit à l'autre
  P.ev.push({ k: 'sablier', me: j.id, id: j.id, x0: r1(x0), y0: r1(y0), x: r1(j.x), y: r1(j.y) });
  return true;
}

// ---------- flèche-grappin ----------
function grappiner(P, j, c, e) {
  if (j.prise || j.lien || j.trou || j.tombe || j.imm > 0 || j.roll > 0 || j.charge > 0) return false;
  const v = P.pointVise(j, e, Infinity), portee = a => dist(a, j) <= c.portee + c.vise;
  const a = [...P.joueurs.values()].filter(a => a.etat === 'aterre' && dist(a, v) <= c.vise && portee(a)).sort((a, b) => dist(a, v) - dist(b, v))[0];
  if (a) {
    a.tracte = { de: j.id, v: c.vitesse * 0.6, t: 1.5 };
    P.ev.push({ k: 'grappin', me: j.id, id: j.id, x: r1(j.x), y: r1(j.y), x1: r1(a.x), y1: r1(a.y), a: a.id });
    return true;
  }
  // Tout droit vers le point visé, jusqu'au premier obstacle, et jamais au-dessus du vide à l'arrivée
  const ang = vers(j, v);
  let l = Math.min(c.portee, dist(j, v), distanceLibre(j.x, j.y, ang, j.r, P.arene) - 1);
  while (l > 50 && !praticable(P, j.x + Math.cos(ang) * l, j.y + Math.sin(ang) * l, j.r)) l -= 5;
  if (l <= 50) return false;
  const n = Math.max(1, Math.ceil(l / (c.vitesse * DT)));      // un nombre entier de pas : il s'arrête exactement au point prévu
  if (!demarrerCharge(j, ang, (n - 0.5) * DT, l / (n * DT))) return false;
  P.interrompre(j); j.charge = (n - 0.5) * DT; j.kx = j.ky = 0;
  j.inv = Math.max(j.inv, n * DT + 0.1);      // intouchable pendant le vol, comme le barbare qui charge
  P.ev.push({ k: 'grappin', me: j.id, id: j.id, x: r1(j.x), y: r1(j.y), x1: r1(j.x + Math.cos(ang) * l), y1: r1(j.y + Math.sin(ang) * l) });
  return true;
}
/** Blessé au bout d'un grappin : il glisse jusqu'à l'archer */
export function stepTracte(P, a, dt) {
  const q = a.tracte; if (!q) return;
  const j = P.joueurs.get(q.de), d = j ? dist(a, j) : 0;
  q.t -= dt;
  if (q.t <= 0 || j?.etat !== 'ok' || d <= 34) { a.tracte = null; deposer(P, a, a.x, a.y); return; }
  const l = Math.min(d - 32, q.v * dt), ang = vers(a, j);
  a.x += Math.cos(ang) * l; a.y += Math.sin(ang) * l;
  degager(a, { ...P.arene, fosses: null });
}

// ---------- hydromel enragé ----------
/** Il devrait tomber. @returns vrai si l'hydromel le tient debout */
export function tenirBon(P, j) {
  if (!(j.increvable?.t > 0)) return false;
  j.hp = 1;
  if (!(P.temps < j.increvable.signe)) { j.increvable.signe = P.temps + 0.5; P.ev.push({ k: 'tientbon', id: j.id, x: r1(j.x), y: r1(j.y) }); }
  return true;
}
export function stepIvresse(P, j, dt) {
  if (j.etourdi > 0) j.etourdi -= dt;
  const q = j.increvable;
  if (!q || (q.t -= dt) > 0) return;
  j.increvable = null;
  P.interrompre(j);
  j.etourdi = q.etourdi;
  P.ev.push({ k: 'etourdi', id: j.id, x: r1(j.x), y: r1(j.y) });
}

// ---------- bannière sacrée ----------
/** Part des dégâts qui passe pour qui se tient là (joueur ou diablotin) ; deux bannières ne s'ajoutent pas */
export const abri = (P, c) => 1 - P.zones.reduce((m, z) => (z.k === 'd' && z.tm > 0 && hyp(c.x - z.x, c.y - z.y) < z.r ? Math.max(m, z.reduction) : m), 0);

// ---------- miroir de poche ----------
/** Un projectile ennemi va toucher j. @returns vrai si son miroir le renvoie (il ne blesse plus personne, à l'appelant de le retirer) */
export function miroiter(P, j) {
  if (!j.miroir || j.etat !== 'ok' || P.esquive(j) || j.inv > 0 || j.cocon) return false;
  j.inv = 0.3;
  return true;
}
/** Dégâts d'un projectile renvoyé : tant de secondes des attaques de celui qui tient le miroir */
export const eclatMiroir = (j, c) => j.st.degats / j.st.cadence * c.secondes;
export function refleter(P, j, a, tireur) {
  if (!miroiter(P, j)) return false;
  P.renvoyes.push({ id: P.nid++, x: a.x, y: a.y, ang: Math.atan2(-a.vy, -a.vx), own: j.id, cible: tireur, dmg: eclatMiroir(j, j.miroir), t: 4 });
  j.miroir = null;
  P.ev.push({ k: 'renvoi', id: j.id, x: r1(a.x), y: r1(a.y) });
  return true;
}
/** Ils reviennent vers leur tireur sans que rien les arrête ; s'il est mort entre-temps, vers le boss */
export function stepRenvoyes(P, dt) {
  const V = 620;
  for (const a of [...P.renvoyes]) {
    const corps = P.corps().map(([b]) => b), boss = P.estBoss(a.cible);
    if (!(boss ? P.boss.dead <= 0 : P.mobs.includes(a.cible) && a.cible.hp > 0)) a.cible = corps[0] || null;
    else if (boss && !corps.includes(a.cible) && corps.length) a.cible = corps[0];      // l'un des jumeaux est hors d'atteinte : l'autre
    const c = a.cible, oter = () => { P.renvoyes = P.renvoyes.filter(o => o !== a); };
    if ((a.t -= dt) <= 0 || !c) { oter(); P.ev.push({ k: 'spark', x: r1(a.x), y: r1(a.y), de: a.own }); continue; }
    if (P.estBoss(c) && !corps.includes(c)) continue;      // au plafond ou sous l'eau : il attend sur place, sans trahir où le boss se trouve
    a.ang = vers(a, c);
    const l = Math.min(V * dt, dist(a, c));
    a.x += Math.cos(a.ang) * l; a.y += Math.sin(a.ang) * l;
    if (dist(a, c) > c.r + 5) continue;
    if (!P.estBoss(c)) { oter(); c.hp -= a.dmg; c.hurt = 0.2; P.ev.push({ k: 'hit', x: r1(a.x), y: r1(a.y), ang: r1(a.ang), de: a.own }); continue; }
    oter(); c.hurt = 0.1;
    P.toucherBoss(c, a.dmg, a.x - Math.cos(a.ang) * 40, a.y - Math.sin(a.ang) * 40, null, { x: a.x, y: a.y, ang: a.ang });
    if (P.phase === 'victoire') return;
  }
}
