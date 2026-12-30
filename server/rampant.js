// Boss du niveau 7 : le Rampant. Une peau lisse a repoussé sur ses yeux : il tourne dans le noir autour de la lumière, et n'en sort que pour frapper.
//   tourne    il rôde au bord de la lumière, puis fond sur sa cible (le porteur de la torche d'abord)
//   revers    grand coup de bras : les joueurs touchés sont projetés hors de la lumière, et le porteur lâche la torche
//   souffle   il gonfle la poitrine puis souffle droit devant lui : le vent repousse les joueurs et éteint torche et braseros. Une roulade protège la flamme
//   gobe      phase 2 : il avale la torche. Il se retourne alors, court le ventre vers le ciel, et son ventre luit. Il faut le frapper pour qu'il la rende.
//             Ensuite, il recommence de temps en temps : on l'évite en emportant la torche
//   couvre    il abat sa main sur la torche posée : noir complet, jusqu'à ce qu'on ait assez frappé cette main. Au bout d'un moment, il écrase la flamme
//   traine    il attrape un joueur par la jambe et l'emporte dans le noir ; il le lâche dès que la lumière l'atteint assez longtemps
//   retombe   il grimpe au mur, disparaît, et se laisse tomber sur la lumière. De la poussière tombe juste avant
//   paumes    il frappe le sol des deux mains : l'onde éteint les braseros proches et renverse ceux qui n'ont pas roulé
//   braises   phase 2 : il crache du feu ; les flaques brûlent, mais elles éclairent
//   envers    phase 2 : il traverse la salle ventre en l'air. S'il heurte un mur, il reste sonné, le ventre à découvert ; une colonne s'écroule sur lui, et c'est pire
//   pend      assommé sur un pont, il glisse et se retient par les mains. Si on les frappe assez, il tombe dans le gouffre, et n'en remonte que très blessé
// Il longe le gouffre et passe par les ponts (aller), mais il enjambe les trous à pieux. Le vent de son souffle ne franchit pas les colonnes.
// Dans le noir, il ne craint presque pas les coups (puits.js). Valeurs dans data/episodes.json (rampant). Chaque attaque annoncée au sol passe par annoncesRampant.
// Pour une nouvelle attaque : une entrée dans ATTAQUES, ses états dans ETATS, son annonce plus bas, et le danger pour les bots dans bots.js.

import { cl, hyp, collision, borner, distanceLibre, surGouffre, surPont, surSol, longer, vueLibre } from '../shared/arene.js';
import { tourner } from './partie.js';
import { saisir, lacher } from './crypte.js';
import { eclaire, sources, partEclairee, porteur, lacherTorche, souffler, couperGeste, solSur, ebranler } from './puits.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.rampant;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y), vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const etat = (b, st, t) => { b.st = st; b.tm = b.td = t; b.vr = 0; };

export function creerRampant(P, c, pv) {
  const g = conf(P), q = P.arene.portes[0];
  P.boss = { k: 'rampant', x: q.x, y: q.y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: q.x, ty: q.y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, sacre: 0, cible: null, mult: c.mult, furie: 0, vr: 0, sens: 1, volte: 0, sac: [], derniere: '', suite: '', cote: 1, touches: new Set(),
    prises: null, vertige: 0,      // ses mains au bord du pont { x, y, r, hp, max } ; temps pendant lequel il ne glissera plus
    main: null, tire: null, onde: null, nu: 0,      // main sur la torche { x, y, r, hp, max } ; joueur qu'il traîne { j, reste, max } ; onde de ses paumes { x, y, r, touches } ; ventre à découvert
    ventre: null, gobeCd: 0, aFaim: false };      // ventre : { reste : dégâts avant qu'il rende la torche } ; aFaim : il va l'avaler, quoi qu'il arrive
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'spawn', x: r1(q.x), y: r1(q.y), big: 1 }, { k: 'phase', phase: 'boss' });
}

// ---------- blessures ----------
export function partRampant(P, b) { return b.nu ? conf(P).envers.ventre : b.ventre ? 1 : partEclairee(P, b); }
/** Dégâts reçus : le ventre plein, ils comptent aussi pour lui faire rendre la torche ; quand il traîne quelqu'un, pour qu'il le lâche */
export function ressentir(P, b, d) { if (b.ventre) b.ventre.reste -= d; if (b.tire) b.tire.reste -= d / force(P); }
/** Ce que le groupe inflige en une seconde, à peu près : ce qu'il faut frapper dure ainsi autant à un qu'à quatre */
const force = P => P.joueursActifs().filter(j => !j.prise).reduce((n, j) => n + j.st.degats / j.st.cadence, 0) || 20;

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
/** Il marche vers ce point en contournant le gouffre */
const aller = (P, b, but, v, dt) => avancer(P, b, vers(b, longer(P.arene, b, but, b.r + 8)), v, dt);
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
  couvre: { portee: g => g.couvre.portee, possible: (P, b) => !b.ventre && P.puits.t.feu && P.puits.t.par === null, but: P => P.puits.t,
    debut: (P, b, g) => { const { t } = P.puits; Object.assign(b, { tx: t.x, ty: t.y, ar: g.couvre.rayon, cote: P.alea() < 0.5 ? -1 : 1 }); etat(b, 'tend', g.couvre.preparation); P.ev.push({ k: 'tend', x: r1(b.x), y: r1(b.y) }); } },
  traine: { portee: g => g.traine.longueur * 0.75, possible: (P, b) => !b.ventre && sources(P).length > 0, debut: (P, b, g) => { b.cote = P.alea() < 0.5 ? -1 : 1; etat(b, 'tapit', g.traine.preparation); P.ev.push({ k: 'tapit', x: r1(b.x), y: r1(b.y) }); } },
  retombe: { portee: () => 1e9, possible: (P, b) => !b.ventre, debut: (P, b, g) => { const q = pied(P, b); Object.assign(b, { tx: q.x, ty: q.y, ar: g.retombe.rayon }); etat(b, 'grimpe', g.retombe.course); } },
  paumes: { portee: g => g.paumes.portee, possible: (P, b) => !b.ventre, debut: (P, b, g) => { b.ar = g.paumes.rayon; etat(b, 'dresse', g.paumes.preparation); P.ev.push({ k: 'dresse', x: r1(b.x), y: r1(b.y) }); } },
  braises: { portee: g => g.braises.portee, possible: (P, b) => !!b.furie, debut: (P, b, g) => { etat(b, 'contracte', g.braises.preparation); P.ev.push({ k: 'contracte', x: r1(b.x), y: r1(b.y) }); } },
  envers: { portee: g => g.envers.portee, possible: (P, b) => !!b.furie, debut: (P, b, g) => { b.touches = new Set(); etat(b, 'retourne', g.envers.preparation); P.ev.push({ k: 'retourne', x: r1(b.x), y: r1(b.y) }); } },
};
const peut = (P, b, nom) => !ATTAQUES[nom].possible || ATTAQUES[nom].possible(P, b);
/** Tirage au sac : toutes ses attaques passent avant qu'une revienne. Avaler la torche passe devant dès que c'est possible */
function choisir(P, b, g) {
  if (peut(P, b, 'gobe')) return 'gobe';
  const tirer = () => b.sac.filter(n => peut(P, b, n) && n !== b.derniere), neuf = () => (b.furie ? g.furie.attaques : g.attaques).slice();
  let l = tirer(); if (!l.length) { b.sac = neuf(); l = tirer(); }
  const nom = l.length ? l[Math.floor(P.alea() * l.length)] : 'revers', i = b.sac.indexOf(nom);
  if (i >= 0) b.sac.splice(i, 1);
  return b.derniere = nom;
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
  const c = g.souffle, abri = { piliers: P.arene.colonnes }, dedans = q => dist(b, q) < c.longueur && ecart(vers(b, q), b.face) < c.angle / 2 && vueLibre(b.x, b.y, q.x, q.y, abri);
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
  Object.assign(t, { ...solSur(P, q.x, q.y, 14), avale: false, feu: true, par: null, souffle: 0 });
  b.ventre = null; b.gobeCd = g.gobe.recharge; sonner(P, b, g, g.ventre.sonne, 'vide');
  P.ev.push({ k: 'recrache', x: r1(b.x), y: r1(b.y), x2: r1(t.x), y2: r1(t.y) });
}

// ---------- la main sur la flamme ----------
/** La main se referme : plus aucune lumière, sauf ce qui filtre entre ses doigts */
function couvrir(P, b, g) {
  const c = g.couvre, { t } = P.puits, dedans = q => hyp(q.x - b.tx, q.y - b.ty) < c.rayon + 12;
  for (const j of P.joueurs.values()) if (!P.parfaite(j, b, dedans) && j.etat === 'ok' && dedans(j)) P.blesserJoueur(j, c.degats * b.mult, b.x, b.y);
  if (!t.feu || t.par !== null || !dedans(t)) { P.ev.push({ k: 'manque', x: r1(b.tx), y: r1(b.ty) }); sonner(P, b, g, c.manque); return; }
  const hp = c.frappes * force(P);
  b.main = { x: t.x, y: t.y, r: c.main, hp, max: hp }; for (const j of P.joueurs.values()) if (j.geste) couperGeste(j);
  etat(b, 'couvre', c.duree); P.ev.push({ k: 'etouffe', x: r1(t.x), y: r1(t.y) });
}
/** Sa main sur la torche, que l'on frappe pour qu'il la retire, ou ses mains accrochées au pont (format de P.liens) */
export function lienMain(P) {
  const b = P.boss, m = b?.k === 'rampant' && !(b.dead > 0) && (b.main || b.prises);
  return m ? [{ x: m.x, y: m.y, r: m.r, cle: b.main ? 'main' : 'prises', q: 'main', couper: d => { m.hp -= d; b.hurt = 0.1; } }] : [];
}

// ---------- suspendu au-dessus du gouffre ----------
const SOUS = 34, FOND = 900, VIDE = new Set(['pend', 'hisse', 'tombe', 'abime', 'remonte']);      // hauteurs : pendu sous le pont, tout au fond ; états où il n'a plus rien sous lui
/** Il est assommé. Sur un pont, il glisse : une main de chaque côté, il se retient au bord */
function sonner(P, b, g, t, st = 'sonne') {
  const G = P.arene.gouffre, x = b.x - G.x, y = b.y - G.y, d = hyp(x, y), c = g.pend;
  if (b.vertige > 0 || !surPont(P.arene, b.x, b.y, 12)) { etat(b, st, t); return; }
  let q, n;      // le bord où il s'accroche, et le côté du vide
  if (d < G.coeur) { const a = Math.PI / 4 + Math.round((Math.atan2(y, x) - Math.PI / 4) / (Math.PI / 2)) * Math.PI / 2; n = [Math.cos(a), Math.sin(a)]; q = [n[0] * G.coeur, n[1] * G.coeur]; }
  else {
    const v = Math.abs(x) < Math.abs(y), l = v ? y : x, k = Math.sign(l) * cl(Math.abs(l), G.coeur + 34, G.r - 36), s = (v ? x : y) < 0 ? -1 : 1;
    n = v ? [s, 0] : [0, s]; q = v ? [s * G.pont, k] : [k, s * G.pont];
  }
  const hp = c.frappes * force(P);
  Object.assign(b, { prises: { x: G.x + q[0], y: G.y + q[1], r: c.main, hp, max: hp }, sx: b.x, sy: b.y, tx: G.x + q[0] + n[0] * 30, ty: G.y + q[1] + n[1] * 30, face: Math.atan2(-n[1], -n[0]), onde: null });
  etat(b, 'pend', c.duree); P.ev.push({ k: 'glisse', x: r1(b.prises.x), y: r1(b.prises.y) });
}

// ---------- traîné dans le noir ----------
/** Il emporte sa prise vers le coin le plus sombre à sa portée */
function emporter(P, b, j, g) {
  const c = g.traine, l = sources(P), sombre = q => Math.min(320, ...l.map(s => dist(s, q) - s.r)); let but = null, note = -1e9;
  for (let i = 0; i < 16; i++) for (const d of [170, 260, 340]) { const a = i / 16 * Math.PI * 2, q = borner(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.arene, b.r + 30), n = surGouffre(P.arene, q.x, q.y, -b.r) ? -1e9 : sombre(q) - dist(q, b) * 0.15; if (n > note || !but) { note = n; but = q; } }
  lacherTorche(P, j); couperGeste(j);
  const o = { j, reste: c.lumiere, max: c.lumiere };
  saisir(P, j, 'traine', o, { ...c, duree: c.duree + 4 }, b.mult);
  Object.assign(b, { tire: o, tx: but.x, ty: but.y }); etat(b, 'traine', 2.4);
  P.ev.push({ k: 'happe', id: j.id, x: r1(j.x), y: r1(j.y) });
}
/** Le joueur glisse derrière lui, au bout de son bras */
function remorquer(P, b, dt) {
  const j = b.tire.j, a = vers(b, j), l = b.r + 26, k = Math.min(1, dt * 14);
  j.x += (b.x + Math.cos(a) * l - j.x) * k; j.y += (b.y + Math.sin(a) * l - j.y) * k; j.kx = j.ky = 0; collision(j, P.arene);
}
function relacher(P, b) { const o = b.tire; b.tire = null; if (o && o.j.prise?.o === o) lacher(P, o.j); return o; }
/** La lumière sur lui, ou assez de coups : il lâche prise. @returns vrai s'il ne tient plus personne */
function delivre(P, b, g, dt) {
  const o = b.tire, j = o?.j;
  if (!j || j.etat !== 'ok' || j.prise?.o !== o) { b.tire = null; etat(b, 'rec', g.traine.recuperation); return true; }
  if (eclaire(P, b.x, b.y, b.r * 0.5) && (b.st === 'serre' || b.td - b.tm > 0.9)) o.reste -= dt;
  if (o.reste > 0) return false;
  relacher(P, b); P.ev.push({ k: 'delivre', id: j.id, x: r1(b.x), y: r1(b.y) }); sonner(P, b, g, g.traine.sonne);
  return true;
}

// ---------- grimper, et retomber ----------
/** Au pied du mur le plus proche */
function pied(P, b) {
  let m = null, d = 1e9;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, q = borner(b.x + Math.cos(a) * 900, b.y + Math.sin(a) * 900, P.arene, b.r + 2), e = dist(b, q); if (e < d && !P.arene.piliers.some(o => dist(o, q) < o.r + b.r + 4)) { d = e; m = q; } }
  return m || { x: b.x, y: b.y };
}
function ecraser(P, b, g) {
  const c = g.retombe, dedans = q => hyp(q.x - b.x, q.y - b.y) < c.rayon + 12;
  P.ev.push({ k: 'retombe', x: r1(b.x), y: r1(b.y), r: c.rayon }); ebranler(P, b.x, b.y, c.rayon);
  for (const j of P.joueurs.values()) {
    if (j.etat !== 'ok' || P.parfaite(j, b, dedans) || !dedans(j) || !P.blesserJoueur(j, c.degats * b.mult, b.x, b.y)) continue;
    lacherTorche(P, j); if (j.etat === 'ok') projeter(P, b, j, { revers: { projette: [90, 160] } });
  }
}

// ---------- l'onde de ses paumes ----------
function stepOnde(P, b, g, dt) {
  const o = b.onde, c = g.paumes; if (!o) return;
  const avant = o.r; o.r += c.vitesse * dt;
  const passe = q => { const d = hyp(q.x - o.x, q.y - o.y); return d < c.rayon + 6 && d < o.r + 12 && d > avant - 12; };
  P.arene.braseros.forEach((z, i) => { const q = P.puits.br[i]; if (i > 1 && q.feu > 0 && passe(z)) { q.feu = 0; q.souffle = 0; P.ev.push({ k: 'eteint', x: z.x, y: z.y }); } });
  for (const j of P.joueurs.values()) {
    if (o.touches.has(j) || j.etat !== 'ok') continue;
    if (P.parfaite(j, b, passe)) { o.touches.add(j); continue; }
    if (!passe(j) || j.roll > 0 || j.charge > 0) continue;
    o.touches.add(j);
    if (!P.blesserJoueur(j, c.degats * b.mult, o.x, o.y) || j.etat !== 'ok' || j.cocon) continue;
    lacherTorche(P, j); j.renverse = c.renverse; j.imm = Math.max(j.imm, c.renverse); P.interrompre(j);
    P.ev.push({ k: 'renverse', id: j.id, x: r1(j.x), y: r1(j.y) });
  }
  if (o.r > c.rayon) b.onde = null;
}

// ---------- le crachat de braises ----------
function cracher(P, b, g) {
  const c = g.braises, l = P.joueursActifs(), n = c.nombre + (l.length - 1) * c.parJoueurEnPlus, bout = { x: b.x + Math.cos(b.face) * b.r, y: b.y + Math.sin(b.face) * b.r };
  for (let i = 0; i < n; i++) {      // une sur chacun, les autres autour d'eux
    const j = l[i % (l.length || 1)] || b, a = P.alea() * Math.PI * 2, e = i < l.length ? 0 : P.rnd(...c.ecart), q0 = borner(j.x + Math.cos(a) * e, j.y + Math.sin(a) * e, P.arene, 26), q = solSur(P, q0.x, q0.y, 10), vol = c.vol + i * 0.09;
    P.nappes.push({ id: P.nid++, k: 'braise', x: q.x, y: q.y, sx: bout.x, sy: bout.y, r: c.rayon, vol, volT: vol, t: c.duree, duree: c.duree, ralenti: 0, dps: c.degatsParSeconde * b.mult });
  }
  P.ev.push({ k: 'crachebraise', x: r1(bout.x), y: r1(bout.y), a: r2(b.face) });
}

/** Plus rien dans les mains : à appeler quand quelque chose l'interrompt (sa faim, sa mort) */
export function toutLacher(P, b) { if (b.k !== 'rampant') return; b.main = b.prises = null; b.nu = 0; relacher(P, b); }

// ---------- la cage à feu ----------
/** Elle vient de tomber en z : s'il est dessous, il reste cloué au sol */
export function ecraseParCage(P, z, g) {
  const b = P.boss; if (b?.k !== 'rampant' || b.dead > 0 || b.z > 30 || VIDE.has(b.st) || dist(b, z) > z.r + b.r * 0.6) return;
  toutLacher(P, b); b.onde = null; b.hurt = 0.3; P.ev.push({ k: 'ecrase', x: r1(b.x), y: r1(b.y) });
  if (P.entamer(b, b.max * g.part, z.x, z.y)) etat(b, 'sonne', g.sonne);
}

// ---------- états ----------
const ETATS = {
  entree(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  // Il longe le bord de la lumière, dans le noir ; le ventre plein, il éclaire lui-même et court droit sur sa proie
  tourne(P, b, g, dt, p) {
    if (!p) return;
    const f = foyer(P, p), a = vers(f, b), R = P.d.episodes.monstres.rampant.puits.torche.rayon + g.marge;
    if (b.ventre) aller(P, b, p, dist(b, p) > b.r + 30 ? g.ventre.vitesse : 0, dt);
    else {
      const but = borner(f.x + Math.cos(a + b.sens * 0.5) * R, f.y + Math.sin(a + b.sens * 0.5) * R, P.arene, b.r + 6);
      if (dist(but, b) < 40 && hyp(but.x - f.x, but.y - f.y) < R * 0.75) b.sens = -b.sens;      // coincé contre un mur : il repart dans l'autre sens
      if ((b.volte -= dt) <= 0 && surGouffre(P.arene, but.x, but.y, -10)) { b.sens = -b.sens; b.volte = 0.9; }      // le gouffre lui barre la route
      aller(P, b, but, eclaire(P, b.x, b.y) ? g.fuite : g.vitesse, dt);
    }
    if (b.tm <= 0) { b.suite = choisir(P, b, g); etat(b, 'fond', g.approche); }
  },
  // Il fond sur sa cible jusqu'à portée de l'attaque choisie
  fond(P, b, g, dt, p) {
    const A = ATTAQUES[b.suite], but = A.but?.(P) || p;
    if (!peut(P, b, b.suite) || !but) return roder(P, b, g);
    const d = dist(b, but);
    aller(P, b, but, d > b.r + 20 ? (b.ventre ? g.ventre.vitesse : g.accourt) : 0, dt);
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
    P.ev.push({ k: 'manque', x: r1(b.x), y: r1(b.y) }); sonner(P, b, g, g.gobe.manque);
  },
  // La main levée au-dessus de la torche : le temps de l'emporter
  tend(P, b, g) { if (b.tm <= g.couvre.verrou) b.vr = 1; b.face = tourner(b.face, Math.atan2(b.ty - b.y, b.tx - b.x), 0.2); if (b.tm <= 0) couvrir(P, b, g); },
  couvre(P, b, g) {
    const m = b.main, { t } = P.puits; if (!m) { roder(P, b, g); return; }
    if (m.hp <= 0) { b.main = null; P.ev.push({ k: 'decouvre', x: r1(m.x), y: r1(m.y) }); sonner(P, b, g, g.couvre.sonne); }
    else if (b.tm <= 0) { b.main = null; t.feu = false; t.souffle = 0; P.ev.push({ k: 'eteint', x: r1(m.x), y: r1(m.y) }); etat(b, 'rec', g.couvre.recuperation); }
  },
  // Ramassé sur lui-même, il vise une jambe
  tapit(P, b, g, dt, p) {
    const c = g.traine;
    if (b.tm > c.verrou) { if (p) b.face = tourner(b.face, vers(b, p), dt * 5); } else b.vr = 1;
    if (b.tm > 0) return;
    const C = Math.cos(b.face), D = Math.sin(b.face), dedans = q => { const x = q.x - b.x, y = q.y - b.y, f = x * C + y * D; return f > 0 && f < c.longueur + 12 && Math.abs(x * D - y * C) < c.largeur / 2 + 10; };
    P.ev.push({ k: 'griffe', x: r1(b.x), y: r1(b.y), a: r2(b.face), l: c.longueur });
    let pare = false; for (const j of P.joueurs.values()) pare = P.parfaite(j, b, dedans) || pare;
    const j = !pare && P.joueursActifs().filter(j => dedans(j) && !(j.roll > 0) && !(j.inv > 0) && !j.prise && !j.cocon && !(j.repit > 0)).sort((a, q) => dist(a, b) - dist(q, b))[0];
    if (j && P.blesserJoueur(j, c.degats * b.mult, b.x, b.y) && j.etat === 'ok') emporter(P, b, j, g); else etat(b, 'rec', c.recuperation);
  },
  traine(P, b, g, dt) {
    if (delivre(P, b, g, dt)) return;
    const d = hyp(b.tx - b.x, b.ty - b.y);
    if (d > 14 && b.tm > 0) aller(P, b, { x: b.tx, y: b.ty }, g.traine.vitesse, dt); else etat(b, 'serre', g.traine.duree);
    remorquer(P, b, dt);
  },
  serre(P, b, g, dt) {
    if (delivre(P, b, g, dt)) return;
    const { j } = b.tire; b.face = tourner(b.face, vers(b, j), dt * 5); remorquer(P, b, dt);
    if (b.tm > 0) return;      // personne n'est venu : il le jette
    relacher(P, b); j.inv = 0; if (P.blesserJoueur(j, g.traine.jette * b.mult, b.x, b.y) && j.etat === 'ok') { projeter(P, b, j, { revers: { projette: [90, 140] } }); P.ev.push({ k: 'projete', id: j.id, x: r1(j.x), y: r1(j.y) }); }
    etat(b, 'rec', g.traine.recuperation);
  },
  grimpe(P, b, g, dt) {
    const d = hyp(b.tx - b.x, b.ty - b.y);
    if (d > 12 && b.tm > 0) { aller(P, b, { x: b.tx, y: b.ty }, g.accourt * 1.25, dt); return; }
    etat(b, 'monte', g.retombe.montee); P.ev.push({ k: 'grimpe', x: r1(b.x), y: r1(b.y) });
  },
  monte(P, b, g) { b.z = HAUT * cl(1 - b.tm / b.td, 0, 1) ** 1.5; if (b.tm <= 0) { b.poussiere = 0; b.z = HAUT; etat(b, 'plafond', P.rnd(...g.retombe.attente) + g.retombe.annonce); } },
  // Là-haut, on ne le voit plus. La poussière qui tombe dit où il va s'abattre
  plafond(P, b, g, dt, p) {
    const c = g.retombe;
    if (b.tm > c.annonce) { b.vr = 0; return; }
    if (!b.poussiere || b.tm > c.verrou) { const f = p ? foyer(P, p) : P.arene.centre, q0 = borner(f.x, f.y, P.arene, b.r), q = surSol(q0.x, q0.y, P.arene, 14, 0.5, []); b.tx = q.x; b.ty = q.y; b.x = q.x; b.y = q.y; } else b.vr = 1;
    if (!b.poussiere) { b.poussiere = 1; P.ev.push({ k: 'poussiere', x: r1(b.tx), y: r1(b.ty) }); }
    if (b.tm <= 0) { b.vr = 1; etat(b, 'chute', c.chute); b.vr = 1; }
  },
  chute(P, b, g) { b.vr = 1; b.z = HAUT * cl(b.tm / b.td, 0, 1); if (b.tm <= 0) { b.z = 0; ecraser(P, b, g); etat(b, 'rec', g.retombe.recuperation); } },
  // Dressé, les deux mains en l'air
  dresse(P, b, g, dt, p) {
    if (p) b.face = tourner(b.face, vers(b, p), dt * 2);
    if (b.tm > 0) return;
    b.onde = { x: b.x, y: b.y, r: b.r, touches: new Set() }; P.ev.push({ k: 'paumes', x: r1(b.x), y: r1(b.y), r: g.paumes.rayon }); etat(b, 'rec', g.paumes.recuperation);
  },
  contracte(P, b, g, dt, p) { if (p) b.face = tourner(b.face, vers(b, p), dt * 3); if (b.tm <= 0) { cracher(P, b, g); etat(b, 'rec', g.braises.recuperation); } },
  retourne(P, b, g, dt, p) {
    const c = g.envers;
    if (b.tm > c.verrou) { if (p) { b.face = tourner(b.face, vers(b, p), dt * 4); b.tx = p.x; b.ty = p.y; } } else b.vr = 1;
    if (b.tm <= 0) { b.reste = Math.max(c.longueur, hyp(b.tx - b.x, b.ty - b.y) + c.elan); etat(b, 'envers', 3); P.ev.push({ k: 'fonce', x: r1(b.x), y: r1(b.y) }); }
  },
  envers(P, b, g, dt) {
    const c = g.envers, v = c.vitesse * (b.lent > 0 ? 0.6 : 1) * dt, x = b.x + Math.cos(b.face) * v, y = b.y + Math.sin(b.face) * v; b.vr = 1;
    if (surGouffre(P.arene, x, y, 6)) { etat(b, 'rec', c.recuperation); return; }      // il freine au bord du gouffre
    b.x = x; b.y = y; collision(b, P.arene); P.percuter(b, c.degats * b.mult);
    const bloque = hyp(b.x - x, b.y - y) > v * 0.6, o = bloque && P.arene.colonnes.find(o => dist(o, b) < o.r + b.r + 6); b.reste -= v;
    if (o) { P.brisees += 4 << o.i; b.nu = 1; P.ev.push({ k: 'percute', x: r1(b.x), y: r1(b.y), a: r2(b.face) }, { k: 'colonne', x: o.x, y: o.y, ang: r2(b.face), i: o.i }); etat(b, 'etourdi', c.colonne); }
    else if (bloque) { b.nu = 1; P.ev.push({ k: 'percute', x: r1(b.x), y: r1(b.y), a: r2(b.face) }); etat(b, 'etourdi', c.sonne); }
    else if (b.reste <= 0 || b.tm <= 0) etat(b, 'rec', c.recuperation);
  },
  // Pendu au bord du pont. Au bout d'un moment, il se hisse
  pend(P, b, g) {
    const m = b.prises, k = cl((b.td - b.tm) / 0.4, 0, 1); if (!m) { roder(P, b, g); return; }
    b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.z = -SOUS * k * k;
    if (m.hp <= 0) { b.prises = null; etat(b, 'tombe', g.pend.chute); P.ev.push({ k: 'precipite', x: r1(m.x), y: r1(m.y) }); }
    else if (b.tm <= 0) { b.sx = m.x; b.sy = m.y; b.prises = null; etat(b, 'hisse', g.pend.hisse); P.ev.push({ k: 'hisse', x: r1(m.x), y: r1(m.y) }); }
  },
  hisse(P, b, g) {
    const k = cl(1 - b.tm / b.td, 0, 1), q = surSol(b.sx, b.sy, P.arene, 14, 0.5, []);
    b.x = b.tx + (q.x - b.tx) * k; b.y = b.ty + (q.y - b.ty) * k; b.z = -SOUS * (1 - k);
    if (b.tm <= 0) { b.z = 0; b.vertige = g.pend.recharge / 2; roder(P, b, g); }
  },
  tombe(P, b, g) {
    b.z = -SOUS - (FOND - SOUS) * cl(1 - b.tm / b.td, 0, 1) ** 2;
    if (b.tm > 0) return;
    b.hp = Math.max(b.max * 0.03, b.hp - b.max * g.pend.part); b.hurt = 0.3;      // le vide ne l'achève pas : il faut le finir là-haut
    etat(b, 'abime', g.pend.absent); P.ev.push({ k: 'abime', x: r1(b.x), y: r1(b.y) });
  },
  // Il regrimpe la paroi, et sort loin de la lumière
  abime(P, b, g) {
    b.z = -FOND; if (b.tm > 0) return;
    const G = P.arene.gouffre, o = P.arene.portes.filter(q => q.t === undefined).sort((p, q) => dist(q, P.puits.t) - dist(p, P.puits.t))[0], a = vers(G, o);
    Object.assign(b, { sx: G.x + Math.cos(a) * (G.r - 24), sy: G.y + Math.sin(a) * (G.r - 24), tx: G.x + Math.cos(a) * (G.r + b.r + 6), ty: G.y + Math.sin(a) * (G.r + b.r + 6), face: a });
    b.x = b.sx; b.y = b.sy; b.z = -SOUS * 3; etat(b, 'remonte', g.pend.remonte); P.ev.push({ k: 'remonte', x: r1(b.x), y: r1(b.y) });
  },
  remonte(P, b, g) {
    const k = cl(1 - b.tm / b.td, 0, 1), l = cl((k - 0.55) / 0.45, 0, 1);
    b.x = b.sx + (b.tx - b.sx) * l; b.y = b.sy + (b.ty - b.sy) * l; b.z = -SOUS * 3 * (1 - cl(k / 0.7, 0, 1));
    if (b.tm <= 0) { b.z = 0; b.vertige = g.pend.recharge; roder(P, b, g); }
  },
  etourdi(P, b, g) { if (b.tm <= 0) { b.nu = 0; roder(P, b, g); } },
  avale(P, b, g) { P.puits.t.x = b.x; P.puits.t.y = b.y; if (b.tm <= 0) roder(P, b, g); },
  sonne(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  vide(P, b, g) { if (b.tm <= 0) roder(P, b, g); },
  cri(P, b, g) { if (b.tm <= 0) { b.aFaim = true; b.sx = b.x; b.sy = b.y; b.tx = P.puits.t.x; b.ty = P.puits.t.y; etat(b, 'bond', g.gobe.bond); } },
};

const HAUT = 190, PATIENTE = new Set(['souffle', 'monte', 'plafond', 'chute', 'envers', 'bond', ...VIDE]);      // hauteur du plafond ; états qu'il finit avant de crier sa faim
export function stepRampant(P, b, dt) {
  const g = conf(P), p = cibler(P, b), t = P.puits.t;
  b.gobeCd -= dt; b.vertige -= dt;
  if (!b.furie && b.hp <= b.max * g.furie.seuil && !PATIENTE.has(b.st)) {      // il a faim de lumière
    toutLacher(P, b); b.furie = 1; b.sac = []; etat(b, 'cri', g.furie.cri); P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  }
  if (b.ventre && b.ventre.reste <= 0 && !['avale', 'envers'].includes(b.st)) { b.nu = 0; rendre(P, b, g); }
  stepOnde(P, b, g, dt);
  b.tm -= dt;
  ETATS[b.st](P, b, g, dt, p);
  if (P.phase === 'victoire') return;
  if (b.ventre) { t.x = b.x; t.y = b.y; }
  if (b.z <= 0 && !VIDE.has(b.st)) { collision(b, P.arene); const q = surSol(b.x, b.y, P.arene, 14, 0.5, []); b.x = q.x; b.y = q.y; }
}
/** Longueur de sa course avant le bord du gouffre */
function avantLeVide(ar, b) { for (let l = 0; l < 900; l += 10) if (surGouffre(ar, b.x + Math.cos(b.face) * l, b.y + Math.sin(b.face) * l, 6)) return l; return 1e9; }

// ---------- vers le navigateur ----------
/** Zones annoncées au sol, au format de traitsVus */
export function annoncesRampant(P) {
  const b = P.boss, l = [];
  if (b?.k !== 'rampant' || b.dead > 0) return l;
  const g = conf(P), o = { id: 'b', x: r1(b.x), y: r1(b.y), a: r2(b.face), k: r2(b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1), v: b.vr };
  if (b.st === 'arme') l.push({ ...o, f: 's', l: g.revers.rayon, o: secteurRevers(b, g) });
  else if (b.st === 'inspire' || b.st === 'souffle') l.push({ ...o, f: 's', l: g.souffle.longueur, o: g.souffle.angle, k: b.st === 'inspire' ? o.k : 1 });
  else if (b.st === 'guette' || b.st === 'bond') l.push({ ...o, f: 'c', x: r1(b.tx), y: r1(b.ty), l: g.gobe.rayon, k: b.st === 'guette' ? o.k : 1 });
  else if (b.st === 'tend') l.push({ ...o, f: 'c', x: r1(b.tx), y: r1(b.ty), l: g.couvre.rayon });
  else if (b.st === 'tapit') l.push({ ...o, f: 'l', l: g.traine.longueur, w: g.traine.largeur });
  else if (b.st === 'plafond' && b.tm <= g.retombe.annonce || b.st === 'chute') l.push({ ...o, f: 'c', x: r1(b.tx), y: r1(b.ty), l: g.retombe.rayon, k: b.st === 'chute' ? 1 : r2(cl(1 - b.tm / g.retombe.annonce, 0, 1)) });
  else if (b.st === 'dresse') l.push({ ...o, f: 'c', l: g.paumes.rayon });
  else if (b.st === 'retourne') l.push({ ...o, f: 'l', l: r1(Math.min(avantLeVide(P.arene, b) + b.r, distanceLibre(b.x, b.y, b.face, b.r, P.arene) + b.r, Math.max(g.envers.longueur, hyp(b.tx - b.x, b.ty - b.y) + g.envers.elan))), w: b.r * 2 });
  if (b.onde) l.push({ ...o, id: 'onde', f: 'a', x: r1(b.onde.x), y: r1(b.onde.y), a: 0, l: r1(b.onde.r + 12), w: 30, k: 1, v: 1 });
  return l;
}
/** Champs ajoutés au boss : ve (ventre plein : ce qu'il reste à frapper, de 1 à 0), co (bras qui frappe), ma (main sur la torche : x, y, ce qu'il reste à frapper), ti (joueur traîné, et ce qu'il reste avant qu'il lâche), nu (ventre à découvert), pr (mains accrochées au pont : x, y, ce qu'il reste à frapper) */
export const rampantVu = b => (b.k === 'rampant' ? { ve: b.ventre ? r2(cl(b.ventre.reste / b.ventre.max, 0.01, 1)) : undefined, co: b.cote, vr: b.vr || undefined, nu: b.nu || undefined,
  pr: b.prises ? [r1(b.prises.x), r1(b.prises.y), r2(cl(b.prises.hp / b.prises.max, 0.01, 1))] : undefined,
  ma: b.main ? [r1(b.main.x), r1(b.main.y), r2(cl(b.main.hp / b.main.max, 0.01, 1))] : undefined, ti: b.tire ? [b.tire.j.id, r2(cl(b.tire.reste / b.tire.max, 0.01, 1))] : undefined } : undefined);
