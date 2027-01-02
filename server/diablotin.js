// Diablotin du mage (Parchemin de diablotin) : un petit allié volant, tenu par le serveur, qui tire sur l'ennemi le plus proche.
// Il reste près de son maître jusqu'à sa mort ou la fin de l'épisode. Il ne compte ni dans la difficulté, ni pour la défaite, et les
// monstres ne le visent pas : il est blessé quand il se trouve dans un coup. Ses valeurs sont dans data/levelup.json.
//
// Ce qui le blesse vient de dangers() (bots.js), qui dit où et quand frappe chaque attaque : une nouvelle attaque annoncée aux bots
// le concerne donc sans rien ajouter ici. Il vole : ce qui se passe au sol (toile, poison, trous, trappes, flammes) ne lui fait rien.

import { hyp, collision, vueLibre, TIRS } from '../shared/arene.js';
import { touchable, pointProche } from './pieuvre.js';
import { eclaire } from './puits.js';
import { TIR } from './astres.js';
import { menaces } from './bots.js';
import { abri } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const RAYON = 9, LAISSE = 150, RECUL = 95;      // taille, distance maximale à son maître, distance à laquelle il s'écarte d'un ennemi
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

export function invoquer(P, j, c) {
  const a = j.aim + 2.4, d = { id: 'd' + P.nid++, own: j.id, r: RAYON, x: j.x + Math.cos(a) * 30, y: j.y + Math.sin(a) * 30, vx: 0, vy: 0, face: j.aim, hp: c.pv, max: c.pv, c, cd: 0.5, inv: 0.8, hurt: 0, tir: 0, tour: P.alea() * 6.28, sens: P.alea() < 0.5 ? 1 : -1, suit: null };
  collision(d, P.arene);
  P.familiers.push(d);
  P.ev.push({ k: 'diablotin', x: r1(d.x), y: r1(d.y), id: j.id });
}

/** L'ennemi le plus proche qu'il voit : { o (ce qu'il suit), x, y, r, d (distance à son bord) } */
function cibler(P, d) {
  const l = [], voir = (o, x, y, r) => { const e = hyp(x - d.x, y - d.y) - r; if (vueLibre(d.x, d.y, x, y, P.arene) && (!P.puits || eclaire(P, x, y, r))) l.push({ o, x, y, r, d: e }); };
  for (const m of P.mobs) if (m.hp > 0 && !m.efface && !m.tapi && !(m.z > 30)) voir(m, m.x, m.y, m.r);
  for (const o of P.oeufs) if (o.vol <= 0 && o.hp > 0) voir(o, o.x, o.y, o.r);
  for (const T of P.tentacules) if (touchable(T)) { const c = pointProche(T, d.x, d.y); voir(T, c.x, c.y, c.r); }
  for (const c of P.liens(d.x, d.y, d.id)) if (c.cle !== 'cage' && c.q !== 'roc') voir(c.cle, c.x, c.y, c.r);      // la cage à feu, c'est aux joueurs de choisir quand la faire tomber
  for (const [b] of P.corps()) voir(b, b.x, b.y, b.r);
  return l.sort((a, b) => a.d - b.d)[0] || null;
}

/** Cet endroit sera-t-il frappé avant qu'il ait le temps d'en repartir ? */
const expose = (P, x, y) => menaces(P).some(q => { if (q.ami || q.sol || q.pour || q.tir) return false; const t = q.quand ? q.quand(x, y) : q.t0; return t < 0.9 && q.fond(x, y, Math.min(t, 0.5)) > -6; });

function tirer(P, d, q, ang) {
  const { c } = d, C = Math.cos(ang), S = Math.sin(ang), v = c.vitesseProjectile;
  d.cd = c.cadence; d.tir = 0.2; d.face = ang;
  P.fleches.push({ id: P.nid++, x: d.x + C * 10, y: d.y + S * 10, vx: C * v, vy: S * v, ang, life: (c.portee + 60) / v, dist: 0, r: 4, own: d.id, fam: true, soin: 0, dmg: c.degats, k: 'd', perce: null, lent: 0, loin: false, feu: null, boum: null });
}

/** Ce que lui font, pendant ce pas, les attaques ennemies. Il n'est touché qu'une fois de temps en temps, comme un joueur */
function encaisser(P, d, dt) {
  if (d.inv > 0) return;
  let pire = 0;
  for (const q of menaces(P)) {
    if (q.ami || q.sol || q.pour || q.poids <= pire) continue;
    const marge = 12 - RAYON;      // les dangers comptent le rayon d'un joueur
    if (q.tir ? hyp(q.tir.x - d.x, q.tir.y - d.y) < q.r - marge : (q.quand ? q.quand(d.x, d.y) : q.t0) <= dt && q.fond(d.x, d.y, 0) > marge) pire = q.poids;
  }
  if (P.astres) for (const s of P.astres.l) if (s.k !== TIR.rendu && hyp(s.x - d.x, s.y - d.y) < s.r + TIRS.coeur) pire = Math.max(pire, P.d.episodes.monstres.mangeur.tirs.degats[s.k]);
  if (!pire) return;
  d.hp -= pire * abri(P, d); d.inv = 0.7; d.hurt = 0.2;
}

export function stepFamiliers(P, dt) {
  if (!P.familiers.length) return;
  for (const d of P.familiers) {
    const j = P.joueurs.get(d.own), { c } = d;
    if (!j) { d.hp = 0; continue; }      // son maître a quitté la partie
    d.cd -= dt; d.inv -= dt; d.hurt -= dt; d.tir -= dt; d.tour += dt * 0.7 * d.sens;
    const q = P.phase === 'boss' || P.phase === 'entree' ? cibler(P, d) : null;
    // Il se place à bonne portée de sa cible en tournant autour d'elle, sans trop s'éloigner de son maître ; sans cible, il tourne autour de lui
    let x = j.x + Math.cos(d.tour) * 42, y = j.y + Math.sin(d.tour) * 42;
    if (q) {
      const l = q.r + Math.max(RECUL, c.portee * 0.65), a0 = Math.atan2(d.y - q.y, d.x - q.x);
      for (const e of [0.35, 0.9, -0.5, 1.5, -1.2]) {      // vif : il évite de se poser là où un coup va tomber
        const a = a0 + e * d.sens;
        x = q.x + Math.cos(a) * l; y = q.y + Math.sin(a) * l;
        const m = hyp(x - j.x, y - j.y); if (m > LAISSE) { x = j.x + (x - j.x) / m * LAISSE; y = j.y + (y - j.y) / m * LAISSE; }
        if (!expose(P, x, y)) break;
      }
    }
    const dx = x - d.x, dy = y - d.y, l = hyp(dx, dy) || 1, v = Math.min(c.vitesse * (dist(d, j) > LAISSE * 2 ? 2 : 1), l * 4), k = Math.min(1, dt * 7);
    d.vx += (dx / l * v - d.vx) * k; d.vy += (dy / l * v - d.vy) * k;
    const x0 = d.x, y0 = d.y;
    d.x += d.vx * dt; d.y += d.vy * dt;
    collision(d, P.arene);
    if (hyp(d.x - x0, d.y - y0) < c.vitesse * dt * 0.1 && l > 30) { d.bloque = (d.bloque || 0) + dt; if (d.bloque > 0.5) { d.bloque = 0; d.sens *= -1; } } else d.bloque = 0;      // arrêté par une colonne : il fait le tour dans l'autre sens
    if (q) {
      const s = d.suit?.o === q.o ? d.suit : null, vx = s ? (q.x - s.x) / dt : 0, vy = s ? (q.y - s.y) / dt : 0, t = hyp(q.x - d.x, q.y - d.y) / c.vitesseProjectile, vise = hyp(vx, vy) < 400 ? t : 0;
      const ang = Math.atan2(q.y + vy * vise - d.y, q.x + vx * vise - d.x);
      d.suit = { o: q.o, x: q.x, y: q.y };
      if (d.tir <= 0) d.face = ang;
      if (d.cd <= 0 && q.d < c.portee) tirer(P, d, q, ang);
    } else { d.suit = null; if (hyp(d.vx, d.vy) > 15) d.face = Math.atan2(d.vy, d.vx); }
    if (P.phase !== 'victoire') encaisser(P, d, dt);
  }
  for (const d of P.familiers) if (d.hp <= 0) P.ev.push({ k: 'diablotinmort', x: r1(d.x), y: r1(d.y) });
  P.familiers = P.familiers.filter(d => d.hp > 0);
}

/** di : diablotins (position, direction, vient d'être touché, vient de tirer) */
export const familiersVus = P => (P.familiers.length ? P.familiers.map(d => ({ id: d.id, x: r1(d.x), y: r1(d.y), a: r2(d.face), hu: d.hurt > 0 ? 1 : 0, ti: d.tir > 0 ? r2(d.tir) : 0, j: d.own })) : undefined);
