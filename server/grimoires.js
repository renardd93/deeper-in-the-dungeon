// Monstres du niveau 5 : des livres qui volent. Fragiles, ils tirent de loin des mots d'encre et passent par-dessus les rayonnages,
// mais ne tirent qu'à découvert. Le grimoire scellé, plus rare, en tire plusieurs ; à sa mort, sa malédiction s'échappe : un petit cercle
// qui réduit au silence ceux qui y restent. Toutes les valeurs sont dans data/episodes.json.

import { hyp, cl, borner, vueLibre } from '../shared/arene.js';
import { tourner } from './partie.js';
import { lancerTrait, norme } from './gladiateurs.js';
import { poser, faireTaire } from './copies.js';

/** pas : temps écoulé pour lui (ralenti par une parade parfaite) ; defi : le paladin qui l'a défié, ou null */
export function stepGrimoire(P, m, s, pas, mult, defi) {
  const v = m.vol || (m.vol = { sens: P.alea() < 0.5 ? -1 : 1, cible: null, attente: P.rnd(...s.cadence) * 0.5 }), c = s.tir;
  if (P.boss?.cri > 0) pas *= P.boss.hate;      // le cri de guerre copié les excite
  let p = defi || P.joueurs.get(v.cible);
  if (!p || p.etat !== 'ok') { p = P.alea() < 0.6 ? P.plusProche(m.x, m.y) : P.joueursActifs()[Math.floor(P.alea() * P.joueursActifs().length)]; v.cible = p ? p.id : null; }
  if (!p) { m.geste = 0; return; }
  const dx = p.x - m.x, dy = p.y - m.y, d = hyp(dx, dy) || 1, a = Math.atan2(dy, dx), voit = vueLibre(m.x, m.y, p.x, p.y, P.arene);
  if (!(m.geste > 0) || m.geste > c.verrou) m.face = norme(tourner(m.face, a, pas * s.virage));

  // Il tourne à distance ; au-dessus d'un rayonnage, ou sans voir sa cible, il se dégage
  if (m.hurt <= 0) {
    const f = voit ? cl((d - s.distance) / 50, -1, 1) : 0.7, l = s.vitesse * (m.lent > 0 ? 0.45 : 1) * (m.geste > 0 ? 0.25 : 1) * pas;
    m.x += (dx / d * f - dy / d * v.sens * 0.7) * l; m.y += (dy / d * f + dx / d * v.sens * 0.7) * l;
  }
  for (const o of P.mobs) if (o !== m) { const ex = m.x - o.x, ey = m.y - o.y, e = hyp(ex, ey), l = s.rayon * 2 + 10; if (e < l && e > 0) { m.x += ex / e * (l - e) * 0.3; m.y += ey / e * (l - e) * 0.3; } }
  const q = borner(m.x, m.y, P.arene, m.r);
  if (q.x !== m.x || q.y !== m.y) { m.x = q.x; m.y = q.y; if (P.alea() < pas * 4) v.sens = -v.sens; }
  const dessus = P.arene.piliers.find(o => hyp(o.x - m.x, o.y - m.y) < o.r + m.r);

  if (m.geste > 0) {
    m.geste -= pas;
    if (m.geste > 0) return;
    m.geste = 0; m.atk = 0.3; v.attente = P.rnd(...s.cadence); v.cible = null;
    for (let i = 0; i < c.nombre; i++) lancerTrait(P, 'mot', m, m.face + (i - (c.nombre - 1) / 2) * c.ecart, m.r, c.trait, mult);
    return;
  }
  v.attente -= pas;
  if (v.attente <= 0 && voit && !dessus && d < c.trait.portee * 0.8) m.geste = c.preparation;
}

/** Malédiction d'un grimoire scellé, à l'endroit où il est tombé */
export function maudire(P, x, y, c) {
  poser(P, { q: 'malediction', x, y, l: c.rayon, t: c.delai, effet: (P2, j) => faireTaire(P2, j, c.silence) });
}
