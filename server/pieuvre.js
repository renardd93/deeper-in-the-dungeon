// Boss du niveau 2 : l'Engloutisseuse, une pieuvre géante. Toutes les valeurs sont dans data/episodes.json.
//
// Elle reste dans une des trois fosses de la crypte et change de fosse en plongeant. b.z est sa profondeur : 0 à la surface,
// FOND quand elle a disparu ; comme pour les autres boss, on ne peut la toucher qu'en dessous de 30.
//
// États : entree → guette → préparation d'une attaque → effet → rec (récupération, vulnérable) → guette
//   frappe    une tentacule par joueur se dresse, vise, puis s'abat en ligne droite et reste un moment au sol
//   balaye    une tentacule fait un tour complet autour de la fosse
//   etreinte  une tentacule jaillit sous un joueur et le serre (prise, voir crypte.js)
//   encre     préparation, puis « crache » : éventails de boules d'encre qui aveuglent
//   plonge → sous (bouillonnement annoncé dans une autre fosse) → surgit, avec une gerbe qui frappe tout autour
//   cri       furie à mi-vie : l'eau remonte aussitôt, plus haut et plus longtemps, et les attaques s'enchaînent deux par deux
//
// À marée basse, les tentacules ne sortent que de sa fosse ; à marée haute, partout où il y a assez d'eau.
// Les coups portés à une tentacule blessent aussi le boss, et la trancher lui coûte une part de sa vie en plus.

import { GUE, cl, hyp, dansPilier, distanceLibre } from '../shared/arene.js';
import { tourner } from './partie.js';
import { noye, saisir, lacher, monter } from './crypte.js';
import { refleter } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const TOUR = Math.PI * 2;
const FOND = 100;
const AUTRES = 0.5;      // chance de changer de cible après une attaque (coop)
const ATTAQUES = ['frappe', 'balaye', 'etreinte', 'encre', 'plonge'];
const conf = P => P.d.episodes.monstres.pieuvre;

function etat(b, st, duree) { b.st = st; b.tm = b.td = duree; }

export function creerPieuvre(P, c, pv) {
  const g = conf(P), f = P.arene.fosses[0];
  P.boss = { k: 'pieuvre', x: f.x, y: f.y, z: FOND, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: f.x, ty: f.y, sx: f.x, sy: f.y, ar: 0, face: Math.PI / 2,
    hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult, sac: [], derniere: '', suite: 0, furie: 0, reste: 0, fosse: 0 };
  P.phase = 'boss'; P.phaseT = 0; P.spawnT = c.boss.renforts ? c.boss.renforts.intervalle : 0;
  P.ev.push({ k: 'phase', phase: 'boss' });
}

// ---------- choix de l'attaque ----------
// Endroit où une tentacule peut sortir : près de sa fosse, ou partout où l'eau est assez haute
const atteignable = (P, b, g, x, y) => hyp(x - b.x, y - b.y) < g.bassin || noye(P, x, y);

// Tirage « au sac », comme la Matriarche : chaque attaque passe avant qu'une revienne, jamais deux fois la même de suite
function choisirAttaque(P, b, g) {
  const actifs = P.joueursActifs(), proche = Math.min(...actifs.map(j => hyp(j.x - b.x, j.y - b.y)));
  const possible = {
    frappe: P.eau.n > GUE || proche < P.arene.fosses[b.fosse].r + g.frappe.longueur,
    balaye: proche < g.balaye.portee + 20,
    etreinte: actifs.some(j => !j.prise && atteignable(P, b, g, j.x, j.y)),
    encre: true, plonge: true,
  };
  for (let essai = 0; essai < 2; essai++) {
    const ok = b.sac.filter(a => possible[a] && a !== b.derniere);
    if (ok.length) {
      const a = ok[Math.floor(P.alea() * ok.length)];
      b.sac.splice(b.sac.indexOf(a), 1);
      return a;
    }
    b.sac = ATTAQUES.flatMap(a => Array(g[a].poids).fill(a));
  }
  return b.derniere === 'encre' ? 'plonge' : 'encre';
}

// Joueurs à viser, celui que le boss poursuit d'abord
function cibles(P, p, filtre = () => true) {
  const l = P.joueursActifs().filter(filtre), i = l.indexOf(p);
  if (i > 0) l.unshift(l.splice(i, 1)[0]);
  return l;
}

function lancer(P, b, g, p) {
  const a = b.derniere = choisirAttaque(P, b, g), c = g[a], n = Math.max(1, P.joueurs.size);
  etat(b, a, c.preparation);
  if (a === 'frappe') {
    const l = cibles(P, p), total = c.nombre + c.parJoueurEnPlus * (n - 1) + (b.furie ? c.furie : 0);
    for (let i = 0; i < total && l.length; i++) dresser(P, b, g, l[i % l.length], i * c.intervalle);
    b.tm = b.td = c.preparation + c.chute + (total - 1) * c.intervalle;
  } else if (a === 'balaye') {
    // Elle part du côté opposé à sa cible, pour laisser le temps de la voir venir ; en furie, une seconde lui fait face
    const sens = P.alea() < 0.5 ? 1 : -1, a0 = Math.atan2(p.y - b.y, p.x - b.x) + Math.PI - sens * 0.6;
    for (let i = 0; i < (b.furie ? 2 : 1); i++) sortir(P, b, g, { k: 'balaye', st: 'leve', t: c.preparation, x: b.x, y: b.y, a: a0 + i * Math.PI, l: c.portee, la: c.largeur / 2, sens, touches: new Set() });
    b.tm = b.td = c.preparation + c.duree / (b.furie ? 2 : 1);
  } else if (a === 'etreinte') {
    const l = cibles(P, p, j => !j.prise && atteignable(P, b, g, j.x, j.y)), total = Math.min(l.length, Math.ceil(n / 2) + (b.furie ? 1 : 0));
    for (let i = 0; i < total; i++) sortir(P, b, g, { k: 'etreinte', st: 'remous', t: c.preparation, x: l[i].x, y: l[i].y, l: 0, la: c.rayon, vise: l[i].id });
  } else if (a === 'encre') b.reste = b.furie ? c.salvesFurie : c.salves;
}

function recuperer(b, g, duree) { etat(b, 'rec', b.suite > 0 ? Math.min(duree, g.furie.entre) : duree); }

// ---------- boss ----------
export function stepPieuvre(P, b, dt) {
  const g = conf(P);
  let p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  const versCible = p ? Math.atan2(p.y - b.y, p.x - b.x) : b.face;
  stepTentacules(P, b, g, dt);
  if (P.boss !== b || b.dead > 0) return;
  b.tm -= b.st === 'guette' && b.lent > 0 ? dt * 0.6 : dt;
  if (!b.furie && b.hp <= b.max * g.furie.seuil && (b.st === 'guette' || b.st === 'rec')) {
    b.furie = 1; b.suite = 0; etat(b, 'cri', g.furie.cri);
    P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
    monter(P);
  }
  const fini = b.tm <= 0, k = b.td > 0 ? cl(1 - b.tm / b.td, 0, 1) : 1;
  if (b.z < 30) b.face = tourner(b.face, versCible, dt * 3);

  switch (b.st) {
    case 'entree':
      b.z = FOND * (1 - k);
      if (fini) { b.z = 0; gerbe(P, b, g.plonge.rayon, 0); etat(b, 'guette', 0.8); }
      break;
    case 'guette':
      if (!p) { b.tm = Math.max(b.tm, 0.3); break; }
      if (!fini) break;
      b.suite = b.furie ? g.furie.attaques - 1 : 0;
      lancer(P, b, g, p);
      break;
    case 'cri':
      if (fini) etat(b, 'guette', 0.4);
      break;
    case 'frappe': case 'balaye': case 'etreinte':      // les tentacules font le travail
      if (fini) recuperer(b, g, g[b.st].recuperation);
      break;
    case 'encre':
      if (fini) etat(b, 'crache', 0);
      break;
    case 'crache':
      if (!fini) break;
      if (b.reste <= 0 || !p) { recuperer(b, g, g.encre.recuperation); break; }
      cracher(P, b, g.encre, p, b.reste--);
      etat(b, 'crache', g.encre.intervalle);
      break;
    case 'plonge':
      b.z = FOND * k;
      if (fini) {
        // Elle ressort dans la fosse la plus proche d'un joueur au hasard, jamais la même
        const l = P.joueursActifs(), q = l[Math.floor(P.alea() * l.length)] || b;
        b.fosse = P.arene.fosses.map((f, i) => i).filter(i => i !== b.fosse).sort((i, h) => { const F = P.arene.fosses; return hyp(F[i].x - q.x, F[i].y - q.y) - hyp(F[h].x - q.x, F[h].y - q.y); })[0];
        const f = P.arene.fosses[b.fosse];
        b.x = b.tx = f.x; b.y = b.ty = f.y; b.z = FOND; b.ar = g.plonge.rayon; b.face = Math.atan2(q.y - f.y, q.x - f.x);
        etat(b, 'sous', g.plonge.attente);
      }
      break;
    case 'sous':
      b.z = FOND * (1 - cl((k - 0.85) / 0.15, 0, 1));      // elle remonte d'un coup à la fin
      if (fini) { b.z = 0; gerbe(P, b, g.plonge.rayon, g.plonge.degats * b.mult); recuperer(b, g, g.plonge.recuperation); }
      break;
    case 'rec':
      if (!fini) break;
      if (b.suite > 0 && p) { b.suite--; lancer(P, b, g, p); break; }
      etat(b, 'guette', P.rnd(...(b.furie ? g.furie.pause : g.pause)));
      { const actifs = P.joueursActifs(); if (actifs.length > 1 && P.alea() < AUTRES) b.cible = actifs[Math.floor(P.alea() * actifs.length)].id; }
      break;
  }
}

// Gerbe d'eau quand elle surgit : frappe tout autour de la fosse
function gerbe(P, b, rayon, degats) {
  P.ev.push({ k: 'gerbe', x: r1(b.x), y: r1(b.y), r: rayon });
  if (!degats) return;
  const dedans = o => hyp(o.x - b.x, o.y - b.y) < rayon + 12;
  for (const j of P.joueurs.values()) if (!P.parfaite(j, b, dedans) && dedans(j)) P.blesserJoueur(j, degats, b.x, b.y);
}

// ---------- tentacules ----------
function sortir(P, b, g, o) {
  const pv = Math.round(g.tentacule.pv * (1 + g.tentacule.pvParJoueurEnPlus * (Math.max(1, P.joueurs.size) - 1)) * b.mult);
  const T = { id: P.nid++, a: 0, sens: 1, hurt: 0, verrou: 0, tenu: null, ...o, td: o.t, hp: pv, max: pv };
  P.tentacules.push(T);
  P.ev.push({ k: 'sort', x: r1(T.x), y: r1(T.y) });
  return T;
}

// Tentacule qui va s'abattre sur q. À marée haute elle sort de l'eau près de lui, sinon du bord de la fosse du boss
function dresser(P, b, g, q, retard) {
  const c = g.frappe, M = P.arene.murs, libre = (x, y) => x > M.x0 + 20 && x < M.x1 - 20 && y > M.y0 + 20 && y < M.y1 - 20 && noye(P, x, y) && !dansPilier(x, y, P.arene);
  const a = Math.atan2(q.y - b.y, q.x - b.x), bord = P.arene.fosses[b.fosse].r;
  let x = b.x + Math.cos(a) * bord, y = b.y + Math.sin(a) * bord;
  for (let i = 0; i < 12; i++) {
    const e = P.alea() * TOUR, d = P.rnd(...c.ecart), u = q.x + Math.cos(e) * d, v = q.y + Math.sin(e) * d;
    if (libre(u, v)) { x = u; y = v; break; }
  }
  const T = sortir(P, b, g, { k: 'frappe', st: 'leve', t: c.preparation + retard, x, y, a: Math.atan2(q.y - y, q.x - x), l: c.longueur, la: c.largeur / 2, vise: q.id });
  T.l = portee(P, T, c);
}
// Une colonne ou un mur arrête la tentacule
const portee = (P, T, c) => Math.max(40, Math.min(c.longueur, distanceLibre(T.x, T.y, T.a, 6, P.arene) + 6));

// Points d'une tentacule qu'on peut toucher : tout son long quand elle est à plat, sa base sinon
export const touchable = T => T.hp > 0 && T.st !== 'remous' && T.st !== 'rentre';
export function pointProche(T, x, y) {
  if (T.st !== 'pose' && T.st !== 'tourne') return { x: T.x, y: T.y, r: T.k === 'etreinte' ? 22 : 18 };
  const c = Math.cos(T.a), s = Math.sin(T.a), k = cl((x - T.x) * c + (y - T.y) * s, 0, T.l);
  return { x: T.x + c * k, y: T.y + s * k, r: T.la * 0.8 };
}

/** Les coups sur une tentacule passent en partie au boss. @returns vrai si le boss en est mort */
export function blesserTentacule(P, T, d) {
  const b = P.boss, g = conf(P).tentacule;
  if (!b || b.dead > 0 || !touchable(T)) return false;
  T.hp -= d; T.hurt = 0.1;
  b.hp -= d * g.partage;
  if (T.hp <= 0) {
    b.hp -= b.max * g.tranchee; b.hurt = 0.1;
    const q = T.st === 'pose' || T.st === 'tourne' ? T.l / 2 : 0;
    P.ev.push({ k: 'tranche', x: r1(T.x + Math.cos(T.a) * q), y: r1(T.y + Math.sin(T.a) * q) });
    rentrer(P, T);
  }
  if (b.hp <= 0) { P.tuerBoss(); return true; }
  return false;
}

function rentrer(P, T) {
  if (T.tenu && T.tenu.prise && T.tenu.prise.o === T) lacher(P, T.tenu);
  T.tenu = null; T.st = 'rentre'; T.t = T.td = 0.45;
}

function stepTentacules(P, b, g, dt) {
  for (const T of [...P.tentacules]) {
    T.t -= dt; T.hurt -= dt;
    const fini = T.t <= 0, q = P.joueurs.get(T.vise), vise = q && q.etat === 'ok' ? q : null;
    if (T.st === 'rentre') { if (fini) P.tentacules = P.tentacules.filter(o => o !== T); continue; }
    if (T.k === 'frappe') frappe(P, b, g.frappe, T, vise, fini, dt);
    else if (T.k === 'balaye') balaye(P, b, g.balaye, T, fini, dt);
    else etreinte(P, b, g, T, vise, fini);
  }
}

function suivant(T, st, t) { T.st = st; T.t = T.td = t; }

function frappe(P, b, c, T, vise, fini, dt) {
  if (T.st === 'leve') {
    // Elle suit sa cible, puis sa direction se verrouille
    if (T.t > c.verrou) { if (vise) T.a = tourner(T.a, Math.atan2(vise.y - T.y, vise.x - T.x), dt * c.suivi); T.l = portee(P, T, c); }
    else T.verrou = 1;
    if (fini) suivant(T, 'abat', c.chute);
  } else if (T.st === 'abat' && fini) {
    suivant(T, 'pose', c.pose);
    const x2 = T.x + Math.cos(T.a) * T.l, y2 = T.y + Math.sin(T.a) * T.l;
    P.ev.push({ k: 'claque', x: r1(T.x), y: r1(T.y), x2: r1(x2), y2: r1(y2) });
    const dessous = o => { const m = pointProche(T, o.x, o.y); return hyp(o.x - m.x, o.y - m.y) < T.la + 12; };
    for (const j of P.joueurs.values()) {
      if (P.parfaite(j, b, dessous) || !dessous(j)) continue;
      const m = pointProche(T, j.x, j.y);
      P.blesserJoueur(j, c.degats * b.mult, m.x, m.y);
    }
    for (const m of P.mobs) if (dessous(m)) { m.hp -= 40; m.hurt = 0.15; }
  } else if (T.st === 'pose' && fini) rentrer(P, T);
}

function balaye(P, b, c, T, fini, dt) {
  if (T.st === 'leve') { if (fini) suivant(T, 'tourne', c.duree / (b.furie ? 2 : 1)); return; }
  if (T.st !== 'tourne') return;
  // Un tour complet, ou un demi-tour chacune quand elles sont deux
  T.a += T.sens * TOUR / c.duree * dt;
  const touche = o => {
    const m = pointProche(T, o.x, o.y);
    return hyp(o.x - m.x, o.y - m.y) < T.la + 12;
  };
  for (const j of P.joueurs.values()) {
    if (T.touches.has(j)) continue;
    if (P.parfaite(j, b, touche) || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, c.degats * b.mult, b.x, b.y)) T.touches.add(j);
  }
  if (fini) rentrer(P, T);
}

function etreinte(P, b, g, T, vise, fini) {
  const c = g.etreinte;
  if (T.st === 'remous') {
    // Le remous suit sa cible tant qu'elle reste dans l'eau, puis se fixe juste avant de jaillir
    if (T.t > c.verrou) { if (vise && atteignable(P, b, g, vise.x, vise.y)) { T.x = vise.x; T.y = vise.y; } }
    else T.verrou = 1;
    if (!fini) return;
    P.ev.push({ k: 'jaillit', x: r1(T.x), y: r1(T.y) });
    const dedans = o => hyp(o.x - T.x, o.y - T.y) < c.rayon + 12;
    let pris = null, pare = false;
    for (const j of P.joueurs.values()) {
      if (P.parfaite(j, b, dedans)) { pare = true; continue; }
      if (!dedans(j) || j.etat !== 'ok') continue;
      if (!pris && !j.prise && !j.cocon && j.repit <= 0 && j.inv <= 0 && j.roll <= 0 && j.charge <= 0) pris = j;
      else P.blesserJoueur(j, c.degats * b.mult, T.x, T.y);
    }
    if (pris && !pare) {
      // Elle sort juste à côté de sa proie, du côté du boss : on peut la viser
      const a = Math.atan2(b.y - pris.y, b.x - pris.x);
      T.x = pris.x + Math.cos(a) * 22; T.y = pris.y + Math.sin(a) * 22; T.a = a + Math.PI;
      T.tenu = pris;
      saisir(P, pris, 'tentacule', T, c, b.mult);
      suivant(T, 'serre', c.duree);
    } else suivant(T, 'rate', c.rate);
  } else if (T.st === 'serre') { if (!T.tenu || !T.tenu.prise || T.tenu.prise.o !== T) rentrer(P, T); }
  else if (T.st === 'rate' && fini) rentrer(P, T);
}

// ---------- encre ----------
function cracher(P, b, c, p, salve) {
  const n = c.nombre + c.parJoueurEnPlus * (Math.max(1, P.joueurs.size) - 1), a0 = Math.atan2(p.y - b.y, p.x - b.x) + (salve % 2 ? 0 : c.eventail / n / 2);
  for (let i = 0; i < n; i++) {
    const a = a0 + (n > 1 ? i / (n - 1) - 0.5 : 0) * c.eventail, C = Math.cos(a), S = Math.sin(a);
    P.encres.push({ id: P.nid++, x: b.x + C * b.r, y: b.y + S * b.r, vx: C * c.vitesse, vy: S * c.vitesse, ang: a, t: c.duree, mult: b.mult });
  }
  P.ev.push({ k: 'encre', x: r1(b.x + Math.cos(a0) * b.r), y: r1(b.y + Math.sin(a0) * b.r), ang: r2(a0) });
}

export function stepEncres(P, dt) {
  if (!P.encres.length) return;
  const c = conf(P).encre, ar = P.arene, M = ar.murs;
  for (let i = P.encres.length - 1; i >= 0; i--) {
    const e = P.encres[i];
    e.x += e.vx * dt; e.y += e.vy * dt; e.t -= dt;
    let fin = e.t <= 0 || e.x < M.x0 || e.x > M.x1 || e.y < M.y0 || e.y > M.y1 || dansPilier(e.x, e.y, ar);
    const touche = o => hyp(e.x - o.x, e.y - o.y) < c.rayon + 12;
    if (!fin) for (const j of P.joueurs.values()) fin = P.parfaite(j, P.boss, touche) || fin;
    fin = fin || P.parer(e, c.rayon);
    if (!fin) for (const j of P.joueurs.values()) {
      if (touche(j) && refleter(P, j, e, P.boss)) { fin = true; break; }
      if (j.etat !== 'ok' || !touche(j) || !P.blesserJoueur(j, c.degats * e.mult, e.x - e.vx * 0.05, e.y - e.vy * 0.05)) continue;
      j.encre = c.aveugle;
      fin = true;
      break;
    }
    if (fin) { P.ev.push({ k: 'tache', x: r1(cl(e.x, M.x0, M.x1)), y: r1(cl(e.y, M.y0, M.y1)) }); P.encres.splice(i, 1); }
  }
}

/** Tentacules et boules d'encre, pour l'état envoyé aux joueurs */
export const tentaculesVues = P => P.tentacules.map(T => ({ id: T.id, k: T.k, st: T.st, x: r1(T.x), y: r1(T.y), a: r2(T.a), l: Math.round(T.l), la: T.la, s: T.sens, t: r2(Math.max(0, T.t)), td: r2(T.td), v: T.verrou,
  hp: r2(cl(T.hp / T.max, 0, 1)), hu: T.hurt > 0 ? 1 : 0, j: T.tenu ? T.tenu.id : undefined }));
export const encresVues = P => P.encres.map(e => ({ id: e.id, x: r1(e.x), y: r1(e.y), a: r2(e.ang) }));
