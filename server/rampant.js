// Boss du niveau 7 : le Rampant. Une peau lisse a repoussé sur ses yeux : il tourne dans le noir autour de la lumière, et n'en sort que pour frapper.
//   tourne    il rôde au bord de la lumière, puis fond sur sa cible (le porteur de la torche d'abord)
//   revers    grand coup de bras : les joueurs touchés sont projetés hors de la lumière, et le porteur lâche la torche
//   souffle   il gonfle la poitrine puis souffle droit devant lui : le vent repousse les joueurs et éteint torche et braseros. Une roulade protège la flamme
//   gobe      phase 2 : il avale la torche. Il se retourne alors, court le ventre vers le ciel, et son ventre luit. Il faut le frapper pour qu'il la rende.
//             Ensuite, il recommence de temps en temps : on l'évite en emportant la torche
// Dans le noir, il ne craint presque pas les coups (puits.js). Valeurs dans data/episodes.json (rampant). Chaque attaque annoncée au sol passe par annoncesRampant.
// Pour une nouvelle attaque : une entrée dans ATTAQUES, ses états dans ETATS, son annonce plus bas, et le danger pour les bots dans bots.js.

import { cl, hyp, collision, borner } from '../shared/arene.js';
import { tourner } from './partie.js';
import { eclaire, partEclairee, porteur, lacherTorche, souffler, couperGeste } from './puits.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.rampant;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y), vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const etat = (b, st, t) => { b.st = st; b.tm = b.td = t; b.vr = 0; };

export function creerRampant(P, c, pv) {
  const g = conf(P), q = P.arene.portes[0];
  P.boss = { k: 'rampant', x: q.x, y: q.y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: q.x, ty: q.y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, sacre: 0, cible: null, mult: c.mult, furie: 0, vr: 0, sens: 1, sac: [], derniere: '', suite: '', cote: 1, touches: new Set(),
    ventre: null, gobeCd: 0, aFaim: false };      // ventre : { reste : dégâts avant qu'il rende la torche } ; aFaim : il va l'avaler, quoi qu'il arrive
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(q.x), y: r1(q.y), big: 1 }, { k: 'phase', phase: 'boss' });
}

// ---------- blessures ----------
export function partRampant(P, b) { return b.ventre ? 1 : partEclairee(P, b); }
/** Dégâts reçus : le ventre plein, ils comptent aussi pour lui faire rendre la torche */
export function ressentir(P, b, d) { if (b.ventre) b.ventre.reste -= d; }

// ---------- cibles et marche ----------
function cibler(P, b) {
  let p = b.defi && P.joueurs.get(b.defi.id) || porteur(P);
  if (!p || p.etat !== 'ok') p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') p = P.plusProche(b.x, b.y);
  b.cible = p ? p.id : null;
  return p;
}
function changer(P, b) { const l = P.joueursActifs(); b.cible = l.length ? l[Math.floor(P.alea() * l.length)].id : null; }
function avancer(P, b, a, v, dt) {
  b.face = tourner(b.face, a, dt * conf(P).virage);
  const k = v * (b.lent > 0 ? 0.6 : 1) * dt; b.x += Math.cos(b.face) * k; b.y += Math.sin(b.face) * k;
}
/** Le cœur de la lumière : la torche si elle brûle, sinon le brasero allumé le plus proche de sa proie */
function foyer(P, p) {
  const q = P.puits; if (q.t.feu && !q.t.avale) return q.t;
  return P.arene.braseros.filter((_, i) => i > 1 && q.br[i].feu > 0).sort((a, b) => dist(a, p) - dist(b, p))[0] || p;
}

// ---------- attaques ----------
const ATTAQUES = {
  revers: { portee: g => g.revers.portee, debut: (P, b, g) => { b.cote = P.alea() < 0.5 ? -1 : 1; etat(b, 'arme', b.ventre ? g.revers.preparationVentre : g.revers.preparation); } },
  souffle: { portee: g => g.souffle.portee, possible: (P, b) => !b.ventre && (P.puits.t.feu || P.puits.br.some((o, i) => i > 1 && o.feu > 0)), but: P => (P.puits.t.feu ? P.puits.t : null), debut: (P, b, g) => { b.touches = new Set(); etat(b, 'inspire', g.souffle.preparation); P.ev.push({ k: 'inspire', x: r1(b.x), y: r1(b.y) }); } },
  gobe: { portee: g => g.gobe.portee, possible: (P, b) => b.furie && !b.ventre && b.gobeCd <= 0 && P.puits.t.feu, but: P => P.puits.t, debut: (P, b, g) => { b.gobeCd = g.gobe.recharge; Object.assign(b, { tx: P.puits.t.x, ty: P.puits.t.y, ar: g.gobe.rayon }); etat(b, 'guette', g.gobe.preparation); P.ev.push({ k: 'guette', x: r1(b.x), y: r1(b.y) }); } },
};
const peut = (P, b, nom) => !ATTAQUES[nom].possible || ATTAQUES[nom].possible(P, b);
/** Tirage au sac : toutes ses attaques passent avant qu'une revienne. Avaler la torche passe devant dès que c'est possible */
function choisir(P, b, g) {
  if (peut(P, b, 'gobe')) return 'gobe';
  if (!b.sac.length) b.sac = g.attaques.slice();
  const l = b.sac.filter(n => peut(P, b, n)), nom = l.length ? l[Math.floor(P.alea() * l.length)] : 'revers', i = b.sac.indexOf(nom);
  if (i >= 0) b.sac.splice(i, 1);
  return nom;
}
const roder = (P, b, g) => { const p = b.ventre ? g.ventre.pause : b.furie ? g.furie.pause : g.pause; etat(b, 'tourne', P.rnd(...p)); if (P.alea() < 0.45) changer(P, b); if (P.alea() < 0.5) b.sens = -b.sens; };

/** Projeté hors de la lumière : droit devant le bras, assez loin pour finir dans le noir */
function projeter(P, b, j, g) {
  const l = foyer(P, j), a = l !== j && dist(l, j) > 24 ? vers(l, j) : vers(b, j), R = eclaire(P, j.x, j.y) && l !== j ? P.d.episodes.monstres.rampant.puits.torche.rayon + 55 - dist(l, j) : 0;
  const d = cl(R, ...g.revers.projette), v = d * Math.log(500);      // le recul s'amortit de 99,8 % par seconde (voir bougerJoueur)
  j.kx = Math.cos(a) * v; j.ky = Math.sin(a) * v; j.charge = 0;
}
export const secteurRevers = (b, g) => (b.ventre ? g.revers.angleVentre : g.revers.angle);
function frapperRevers(P, b, g) {
  const c = g.revers, o = secteurRevers(b, g) / 2, dedans = q => { const d = dist(b, q); return d < c.rayon + 12 && (d < b.r || ecart(vers(b, q), b.face) < o + Math.asin(Math.min(1, 12 / d))); };
  P.ev.push({ k: 'revers', x: r1(b.x), y: r1(b.y), a: r2(b.face), r: c.rayon, o: r2(o * 2), s: b.cote });
  for (const j of P.joueurs.values()) {
    if (j.etat !== 'ok' || P.parfaite(j, b, dedans) || !dedans(j)) continue;
    const garde = j.st.garde && j.roll > 0;
    if (!P.blesserJoueur(j, c.degats * b.mult, b.x, b.y) || garde || j.etat !== 'ok') continue;
    lacherTorche(P, j); projeter(P, b, j, g);
    P.ev.push({ k: 'projete', id: j.id, x: r1(j.x), y: r1(j.y) });
  }
}
/** Le vent : il pousse les joueurs du cône et couche les flammes */
function venter(P, b, g, dt) {
  const c = g.souffle, dedans = q => dist(b, q) < c.longueur && ecart(vers(b, q), b.face) < c.angle / 2;
  for (const j of P.joueurs.values()) {
    if (j.etat !== 'ok') continue;
    if (!b.touches.has(j)) { if (P.parfaite(j, b, dedans)) { b.touches.add(j); continue; } }
    if (!dedans(j) || P.esquive(j) || b.touches.has(j) || j.st.garde && j.roll > 0) continue;
    const f = c.force * dt * (1.15 - 0.6 * dist(b, j) / c.longueur); j.kx += Math.cos(b.face) * f; j.ky += Math.sin(b.face) * f;
  }
  const { t, br } = P.puits, p = porteur(P);
  if (!t.avale && dedans(t) && !(p && p.roll > 0)) souffler(P, t, t.x, t.y, dt); else if (p?.roll > 0) t.souffle = 0;
  P.arene.braseros.forEach((z, i) => { if (i > 1 && dedans(z)) souffler(P, br[i], z.x, z.y, dt); });
}

// ---------- la torche avalée ----------
function avaler(P, b, g) {
  const q = P.puits, p = porteur(P);
  if (p) { couperGeste(p); q.t.par = null; if (b.aFaim && p.roll <= 0 || P.blesserJoueur(p, g.gobe.degats * b.mult, b.x, b.y)) projeter(P, b, p, { revers: { projette: [90, 150] } }); }      // la première fois, il l'arrache sans blesser : on ne pouvait pas l'éviter
  Object.assign(q.t, { par: null, avale: true, feu: true, souffle: 0, x: b.x, y: b.y });
  for (const j of P.joueurs.values()) if (j.geste) couperGeste(j);
  b.ventre = { reste: b.max * g.ventre.rend, max: b.max * g.ventre.rend }; b.aFaim = false; b.sac = [];
  etat(b, 'avale', g.gobe.avale); P.ev.push({ k: 'avale', x: r1(b.x), y: r1(b.y) });
}
/** Il la recrache allumée, au pied du joueur le plus proche */
function rendre(P, b, g) {
  const p = P.plusProche(b.x, b.y), a = p ? vers(b, p) : b.face, l = p ? cl(dist(b, p) - 30, b.r + 25, 150) : 90, t = P.puits.t, q = borner(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l, P.arene, 20);
  Object.assign(t, { x: q.x, y: q.y, avale: false, feu: true, par: null, souffle: 0 });
  b.ventre = null; b.gobeCd = g.gobe.recharge; etat(b, 'vide', g.ventre.sonne);
  P.ev.push({ k: 'recrache', x: r1(b.x), y: r1(b.y), x2: r1(t.x), y2: r1(t.y) });
}

// ---------- états ----------
const ETATS = {
  entree(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  // Il longe le bord de la lumière, dans le noir ; le ventre plein, il éclaire lui-même et court droit sur sa proie
  tourne(P, b, g, dt, p) {
    if (!p) return;
    const f = foyer(P, p), a = vers(f, b), R = P.d.episodes.monstres.rampant.puits.torche.rayon + g.marge;
    if (b.ventre) avancer(P, b, vers(b, p), dist(b, p) > b.r + 30 ? g.ventre.vitesse : 0, dt);
    else {
      const but = borner(f.x + Math.cos(a + b.sens * 0.5) * R, f.y + Math.sin(a + b.sens * 0.5) * R, P.arene, b.r + 6);
      if (dist(but, b) < 40 && hyp(but.x - f.x, but.y - f.y) < R * 0.75) b.sens = -b.sens;      // coincé contre un mur : il repart dans l'autre sens
      avancer(P, b, vers(b, but), eclaire(P, b.x, b.y) ? g.fuite : g.vitesse, dt);
    }
    if (b.tm <= 0) { b.suite = choisir(P, b, g); etat(b, 'fond', g.approche); }
  },
  // Il fond sur sa cible jusqu'à portée de l'attaque choisie
  fond(P, b, g, dt, p) {
    const A = ATTAQUES[b.suite], but = A.but?.(P) || p;
    if (!peut(P, b, b.suite) || !but) return roder(P, b, g);
    const d = dist(b, but);
    avancer(P, b, vers(b, but), d > b.r + 20 ? (b.ventre ? g.ventre.vitesse : g.accourt) : 0, dt);
    P.contactBoss(b, g.degatsContact * b.mult);
    if (d < A.portee(g) && ecart(b.face, vers(b, but)) < 0.6) A.debut(P, b, g);
    else if (b.tm <= 0) roder(P, b, g);
  },
  arme(P, b, g, dt, p) {
    if (b.tm > g.revers.verrou) { if (p) b.face = tourner(b.face, vers(b, p), dt * 4); } else b.vr = 1;
    if (b.tm <= 0) { frapperRevers(P, b, g); etat(b, 'rec', b.ventre ? g.revers.recuperationVentre : g.revers.recuperation); }
  },
  inspire(P, b, g, dt, p) {
    const but = P.puits.t.feu ? P.puits.t : p;
    if (b.tm > g.souffle.verrou) { if (but) b.face = tourner(b.face, vers(b, but), dt * 3); } else b.vr = 1;
    if (b.tm <= 0) { etat(b, 'souffle', g.souffle.duree); P.ev.push({ k: 'souffle', x: r1(b.x), y: r1(b.y), a: r2(b.face) }); }
  },
  souffle(P, b, g, dt) { b.vr = 1; venter(P, b, g, dt); if (b.tm <= 0) etat(b, 'rec', g.souffle.recuperation); },
  rec(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  // La gueule ouverte, il suit la torche des yeux qu'il n'a plus, puis se jette dessus
  guette(P, b, g, dt) {
    const t = P.puits.t;
    if (b.tm > g.gobe.verrou) { b.tx = t.x; b.ty = t.y; } else b.vr = 1;
    b.face = tourner(b.face, Math.atan2(b.ty - b.y, b.tx - b.x), dt * 6);
    if (b.tm <= 0) { b.sx = b.x; b.sy = b.y; etat(b, 'bond', g.gobe.bond); }
  },
  bond(P, b, g) {
    const k = cl(1 - b.tm / b.td, 0, 1), t = P.puits.t;
    if (b.aFaim) { b.tx = t.x; b.ty = t.y; }
    b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.z = Math.sin(k * Math.PI) * 26;
    if (b.tm > 0) return;
    b.z = 0;
    if (b.aFaim || t.feu && hyp(t.x - b.tx, t.y - b.ty) < g.gobe.rayon) return avaler(P, b, g);
    P.ev.push({ k: 'manque', x: r1(b.x), y: r1(b.y) }); etat(b, 'sonne', g.gobe.manque);
  },
  avale(P, b, g) { P.puits.t.x = b.x; P.puits.t.y = b.y; if (b.tm <= 0) roder(P, b, g); },
  sonne(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  vide(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  cri(P, b, g) { if (b.tm <= 0) { b.aFaim = true; b.sx = b.x; b.sy = b.y; b.tx = P.puits.t.x; b.ty = P.puits.t.y; etat(b, 'bond', g.gobe.bond); } },
};

export function stepRampant(P, b, dt) {
  const g = conf(P), p = cibler(P, b), t = P.puits.t;
  b.gobeCd -= dt;
  if (!b.furie && b.hp <= b.max * g.furie.seuil && b.st !== 'souffle') {      // il a faim de lumière
    b.furie = 1; b.sac = []; etat(b, 'cri', g.furie.cri); P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  }
  if (b.ventre && b.ventre.reste <= 0 && b.st !== 'avale') rendre(P, b, g);
  b.tm -= dt;
  ETATS[b.st](P, b, g, dt, p);
  if (b.ventre) { t.x = b.x; t.y = b.y; }
  if (b.z <= 0) collision(b, P.arene);
}

// ---------- vers le navigateur ----------
/** Zones annoncées au sol, au format de traitsVus */
export function annoncesRampant(P) {
  const b = P.boss, l = [];
  if (b?.k !== 'rampant' || b.dead > 0) return l;
  const g = conf(P), o = { id: 'b', x: r1(b.x), y: r1(b.y), a: r2(b.face), k: r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), v: b.vr };
  if (b.st === 'arme') l.push({ ...o, f: 's', l: g.revers.rayon, o: secteurRevers(b, g) });
  else if (b.st === 'inspire' || b.st === 'souffle') l.push({ ...o, f: 's', l: g.souffle.longueur, o: g.souffle.angle, k: b.st === 'inspire' ? o.k : 1 });
  else if (b.st === 'guette' || b.st === 'bond') l.push({ ...o, f: 'c', x: r1(b.tx), y: r1(b.ty), l: g.gobe.rayon, k: b.st === 'guette' ? o.k : 1 });
  return l;
}
/** Champs ajoutés au boss : ve (ventre plein : ce qu'il reste à frapper, de 1 à 0), co (bras qui frappe) */
export const rampantVu = b => (b.k === 'rampant' ? { ve: b.ventre ? r2(cl(b.ventre.reste / b.ventre.max, 0.01, 1)) : undefined, co: b.cote, vr: b.vr || undefined } : undefined);
