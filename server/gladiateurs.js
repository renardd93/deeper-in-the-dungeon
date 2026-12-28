// Niveau 4 : les gladiateurs de l'arène et tout ce qui y vole. Toutes les valeurs sont dans data/episodes.json.
// Le boss, le centaure, est dans centaure.js.
//
//   retiaire    filet et trident : tourne à distance et lance son filet, qui immobilise ; il vient alors au contact
//   hoplomaque  lance : tient ses adversaires à distance et frappe loin, tout droit
//   mirmillon   épée et bouclier : le bouclier arrête presque tout de face, sauf pendant qu'il frappe
//
// Un gladiateur fait un « geste » à la fois : préparation annoncée au sol (il suit sa cible, puis sa direction se verrouille),
// effet, courte récupération. Pour en ajouter un : une entrée dans GESTES et ses valeurs sous « gestes » du monstre.

import { hyp, vueLibre, dansPilier, horsMurs, borner } from '../shared/arene.js';
import { tourner } from './partie.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const JOUEUR = 12;      // rayon d'un joueur
/** Angle ramené entre -π et π */
export const norme = a => Math.atan2(Math.sin(a), Math.cos(a));
const ecart = (a, b) => Math.abs(norme(a - b));

// ---------- gestes ----------
// possible(P, m, c, p, d) : peut-il commencer ce geste contre le joueur p, à la distance d ? effet(P, m, c, mult) : quand la préparation est finie
const GESTES = {
  filet: {
    possible: (P, m, c, p, d) => m.g.filet <= 0 && d > 60 && d < c.trait.portee * 0.85 && p.imm <= 0 && p.repit <= 0 && vueLibre(m.x, m.y, p.x, p.y, P.arene),
    effet(P, m, c, mult) { m.g.filet = c.recharge; lancerTrait(P, 'filet', m, m.face, m.r + 6, c.trait, mult); },
  },
  coup: {
    possible: (P, m, c, p, d) => d < (c.rayon || c.longueur) * 0.85 + JOUEUR,
    effet(P, m, c, mult) {
      const touche = o => dansCoup(m, c, o);
      P.ev.push({ k: 'estoc', x: r1(m.x), y: r1(m.y), ang: r2(m.face), l: c.rayon || c.longueur });
      for (const j of P.joueurs.values()) if (!P.parfaite(j, m, touche, false) && j.etat === 'ok' && touche(j)) P.blesserJoueur(j, c.degats * mult, m.x, m.y);
    },
  },
};

// Zone d'un coup : un secteur devant lui (rayon, angle) ou un couloir (longueur, largeur)
function dansCoup(m, c, o) {
  const dx = o.x - m.x, dy = o.y - m.y, d = hyp(dx, dy);
  if (c.rayon) return d < c.rayon + JOUEUR && (d < JOUEUR || ecart(Math.atan2(dy, dx), m.face) < c.angle / 2 + Math.asin(JOUEUR / d));
  const C = Math.cos(m.face), S = Math.sin(m.face), l = dx * C + dy * S;
  return l > -JOUEUR && l < c.longueur + JOUEUR * 0.5 && Math.abs(dx * S - dy * C) < c.largeur / 2 + JOUEUR * 0.8;
}

// ---------- gladiateur ----------
/** pas : temps écoulé pour lui (ralenti par une parade parfaite) ; defi : le paladin qui l'a défié, ou null */
export function stepGladiateur(P, m, s, pas, mult, defi) {
  const g = m.g || (m.g = { nom: '', duree: 1, repos: 0, filet: P.rnd(0.4, 1.6), sens: P.alea() < 0.5 ? -1 : 1 });
  const p = defi || P.plusProche(m.x, m.y);
  g.repos -= pas; g.filet -= pas;
  if (!p) { m.geste = 0; return; }
  const dx = p.x - m.x, dy = p.y - m.y, d = hyp(dx, dy) || 1, vers = Math.atan2(dy, dx);
  const c = m.geste > 0 ? s.gestes[g.nom] : null;
  if (!c || m.geste > c.verrou) m.face = norme(tourner(m.face, vers, pas * s.virage * (g.repos > 0 ? 0.3 : 1)));

  if (m.hurt <= 0 && !(g.repos > 0)) {
    // Il garde la distance de son arme. Le rétiaire reste loin, sauf si sa cible est prise dans un filet ou vient le chercher
    const voulue = s.engage && (p.imm > 0.1 || d < s.engage * 1.7) ? s.engage : s.distance;
    const avance = d > voulue + 8 ? 1 : d < voulue - 22 ? -0.6 : 0, cote = avance === 1 ? 0 : s.tourne || 0;
    if (cote && horsMurs(m.x, m.y, P.arene, m.r + 14)) g.sens = dx * (P.arene.centre.y - m.y) - dy * (P.arene.centre.x - m.x) > 0 ? 1 : -1;      // dos au mur, il tourne vers le milieu
    const v = s.vitesse * (m.lent > 0 ? 0.45 : 1) * (c ? 0.2 : 1) * pas;
    m.x += (dx / d * avance - dy / d * cote * g.sens) * v; m.y += (dy / d * avance + dx / d * cote * g.sens) * v;
  }
  P.ecarter(m, s);

  if (c) {
    m.geste -= pas;
    if (m.geste > 0) return;
    m.geste = 0; m.cd = s.cadence; m.atk = 0.3; g.repos = c.recuperation;
    GESTES[g.nom].effet(P, m, c, mult);
    return;
  }
  if (m.cd > 0 || g.repos > 0 || ecart(vers, m.face) > 0.4) return;
  for (const nom in s.gestes) {
    if (!GESTES[nom].possible(P, m, s.gestes[nom], p, d)) continue;
    g.nom = nom; m.geste = g.duree = s.gestes[nom].preparation;
    return;
  }
}

// ---------- bouclier du mirmillon ----------
// Baissé pendant qu'il frappe et qu'il récupère, et tant qu'une parade parfaite le ralentit
const leve = m => !(m.geste > 0) && !(m.g && m.g.repos > 0) && !(m.fige > 0);

/** Part des dégâts qui passe, pour un coup venu du point (x, y) : 1 sans bouclier */
export function passeBouclier(P, m, x, y) {
  const b = P.d.episodes.monstres[m.k].bouclier;
  return b && leve(m) && ecart(Math.atan2(y - m.y, x - m.x), m.face) < b.angle / 2 ? b.recu : 1;
}

// ---------- projectiles ----------
// Effet particulier de chaque type sur le joueur qu'il vient de toucher (en plus de ses dégâts)
const EFFETS = {
  filet(P, j, a) {
    j.kx = j.ky = 0;
    if (j.etat !== 'ok' || j.repit > 0) return;      // un court répit évite d'être pris en boucle
    j.imm = a.c.immobilise; j.repit = a.c.immobilise + a.c.repit;
    P.ev.push({ k: 'filet', id: j.id, x: r1(j.x), y: r1(j.y) });
  },
};

/**
 * de : celui qui tire (monstre ou boss) ; c : { vitesse, portee, rayon, degats… } ; avant : distance entre lui et le départ du tir.
 * plus : effet(P, j, a), sur le joueur touché, s'il n'est pas dans EFFETS ; pas(P, a, dt), pour un vol qui n'est pas droit : il fait tout, et rend vrai à la fin
 */
export function lancerTrait(P, k, de, ang, avant, c, mult, plus) {
  const C = Math.cos(ang), S = Math.sin(ang);
  P.traits.push({ id: P.nid++, k, x: de.x + C * avant, y: de.y + S * avant, vx: C * c.vitesse, vy: S * c.vitesse, ang, t: c.portee / c.vitesse, r: c.rayon, degats: c.degats * mult, c, de, ...plus });
  P.ev.push({ k: 'lance', q: k, x: r1(de.x + C * avant), y: r1(de.y + S * avant), ang: r2(ang) });
}

export function stepTraits(P, dt) {
  const ar = P.arene;
  for (let i = P.traits.length - 1; i >= 0; i--) {
    const a = P.traits[i];
    if (a.pas) { if (a.pas(P, a, dt)) P.traits.splice(i, 1); continue; }
    a.x += a.vx * dt; a.y += a.vy * dt; a.t -= dt;
    let fin = a.t <= 0 || horsMurs(a.x, a.y, ar) || dansPilier(a.x, a.y, ar);
    const de = a.de === P.boss || P.mobs.includes(a.de) ? a.de : null;      // tireur mort entre-temps : plus personne à ralentir
    // Un projectile paré se défait sur place, comme les jets de la Matriarche
    if (!fin) for (const j of P.joueurs.values()) fin = P.parfaite(j, de, o => hyp(a.x - o.x, a.y - o.y) < a.r + j.r + (j.st.garde ? j.st.garde.largeur : 0)) || fin;
    fin = fin || P.parer(a, a.r);
    if (!fin) for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || hyp(a.x - j.x, a.y - j.y) >= a.r + j.r || !P.blesserJoueur(j, a.degats, a.x - a.vx * 0.05, a.y - a.vy * 0.05)) continue;
      (a.effet || EFFETS[a.k])?.(P, j, a);
      fin = true;
      break;
    }
    if (!fin) continue;
    const q = borner(a.x, a.y, ar);
    P.ev.push({ k: 'tombe', q: a.k, x: r1(q.x), y: r1(q.y), ang: r2(a.ang) });
    P.traits.splice(i, 1);
  }
}

// ---------- état envoyé aux joueurs ----------
/** Ce que montre un gladiateur : geste en cours (gk) et son avancement (gt), bouclier levé (ga), filet en main (fi) */
export function gestesVus(P, m) {
  if (!m.g) return undefined;
  const s = P.d.episodes.monstres[m.k], prepare = m.geste > 0;
  return { gk: prepare ? m.g.nom : undefined, gt: prepare ? r2(1 - m.geste / m.g.duree) : undefined, ga: s.bouclier && leve(m) ? 1 : undefined, fi: s.gestes.filet && m.g.filet < 1 ? 1 : undefined };
}

/**
 * Zones annoncées au sol, dessinées telles quelles par le navigateur : f 'l' couloir (a direction, l longueur, w largeur),
 * 's' secteur (l rayon, o ouverture), 'c' cercle (l rayon). k : avancement de 0 à 1, v : direction verrouillée, c : simple ligne de visée.
 */
export function traitsVus(P, annonces) {
  for (const m of P.mobs) {
    if (!(m.geste > 0) || !m.g) continue;
    const c = P.d.episodes.monstres[m.k].gestes[m.g.nom], o = { id: 'm' + m.id, x: r1(m.x), y: r1(m.y), a: r2(m.face), k: r2(1 - m.geste / m.g.duree), v: m.geste <= c.verrou ? 1 : 0 };
    annonces.push(c.trait ? { ...o, f: 'l', l: c.trait.portee, w: c.trait.rayon * 2, c: 1 } : c.rayon ? { ...o, f: 's', l: c.rayon, o: c.angle } : { ...o, f: 'l', l: c.longueur, w: c.largeur });
  }
  return {
    tr: P.traits.length ? P.traits.map(a => ({ id: a.id, k: a.k, x: r1(a.x), y: r1(a.y), a: r2(a.ang) })) : undefined,
    an: annonces.length ? annonces : undefined,
    nu: P.nuages.length ? P.nuages.map(n => ({ id: n.id, x: r1(n.x), y: r1(n.y), r: n.r, t: r2(n.t), tt: n.duree })) : undefined,
  };
}
