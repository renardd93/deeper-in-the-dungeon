// Niveau 3 : la crypte inondée. Marée, noyés et prises (joueur agrippé). Toutes les valeurs sont dans data/episodes.json.
// Le boss, l'Engloutisseuse, est dans pieuvre.js ; la hauteur du sol et l'effet de l'eau sur la marche sont dans shared/arene.js.
//
// Marée : bas (à sec) → monte → haut → descend → bas… L'eau ralentit les joueurs, pas les noyés, qui y nagent.
//   Seuls les îlots dépassent à marée haute.
// Prise : un noyé ou une tentacule tient un joueur, qui perd des PV et ne peut plus marcher ni esquiver, mais peut encore
//   viser et attaquer. Il se libère en tuant ce qui le tient (ses alliés aussi) ou en martelant la touche de roulade.

import { hyp, cl, dansEau } from '../shared/arene.js';
import { tenuPar } from './jumeaux.js';

const r1 = v => Math.round(v * 10) / 10;
const LACHE = 30;      // un noyé repoussé plus loin que cela de sa victime lâche prise

// ---------- marée ----------
// Réglages en cours : ceux de l'épisode, remplacés en partie pendant la furie du boss
function confMaree(P) {
  const m = P.confEpisode().maree;
  return P.boss && P.boss.furie ? { ...m, ...m.furie } : m;
}

/** À appeler au début d'un épisode : remet l'eau au plus bas, ou l'enlève si l'épisode n'en a pas. */
export function debutMaree(P) {
  const m = P.confEpisode().maree;
  P.eau = m ? { n: 0, st: 'bas', t: m.bas } : null;
}

function passer(P, st, t) {
  P.eau.st = st; P.eau.t = t;
  P.ev.push({ k: 'maree', st });
}

/** Fait monter l'eau tout de suite (début de la furie), même si elle est déjà haute. */
export function monter(P) { if (P.eau) passer(P, 'monte', confMaree(P).montee); }

export function stepMaree(P, dt) {
  const e = P.eau;
  if (!e) return;
  const m = confMaree(P), haut = m.niveau || 1;
  // Fin du combat : l'eau se retire et ne remonte plus
  if (P.phase === 'victoire' && e.st !== 'descend' && e.n > 0) passer(P, 'descend', m.descente);
  e.t -= dt;
  switch (e.st) {
    case 'bas': if (e.t <= 0 && P.phase !== 'victoire') passer(P, 'monte', m.montee); break;
    case 'monte': e.n = Math.min(haut, e.n + haut / m.montee * dt); if (e.n >= haut) passer(P, 'haut', m.haut); break;
    case 'haut': if (e.t <= 0) passer(P, 'descend', m.descente); break;
    case 'descend': e.n = Math.max(0, e.n - haut / m.descente * dt); if (e.n <= 0) passer(P, 'bas', m.bas); break;
  }
}

/** Vrai si l'eau est assez profonde à cet endroit pour ralentir un joueur ou laisser passer une tentacule. */
export const noye = (P, x, y) => !!P.eau && dansEau(x, y, P.eau.n, P.arene);

// ---------- prises ----------
/** @param par 'noye', 'tentacule', 'corde' (lasso du centaure), 'croc' (harpon d'un jumeau : voir sArracher) ou 'noeud' (gibet : voir pieges.js) ; o : le monstre, la tentacule ou la corde qui tient ; g : { dps, duree, debat } */
export function saisir(P, j, par, o, g, mult) {
  j.prise = { par, o, t: g.duree, force: g.debat, max: g.debat, dps: g.degatsParSeconde * mult, repit: g.repit };
  j.roll = j.charge = j.kx = j.ky = 0;
  P.interrompre(j);
  P.ev.push({ k: 'agrippe', id: j.id, x: r1(j.x), y: r1(j.y), q: par === 'noeud' ? 'noeud' : undefined });
}

export function lacher(P, j) {
  if (!j.prise) return;
  const { repit } = j.prise;
  j.prise = null; j.imm = 0;
  j.repit = Math.max(j.repit, repit); j.inv = Math.max(j.inv, 0.5);
  P.ev.push({ k: 'lache', id: j.id, x: r1(j.x), y: r1(j.y) });
}

// Appui sur la touche de roulade. Contre le lasso du centaure ou la corde du gibet, sans effet tant qu'un allié libre peut venir couper la corde
export function seDegager(P, j) {
  if (!j.prise || (j.prise.par === 'corde' || j.prise.par === 'noeud') && P.joueursActifs().some(a => a !== j && !a.prise)) return;
  P.ev.push({ k: 'degage', id: j.id, x: r1(j.x), y: r1(j.y) });
  if (--j.prise.force <= 0) lacher(P, j);
}

export function stepPrises(P, dt) {
  for (const j of P.joueurs.values()) {
    const q = j.prise;
    if (!q) continue;
    const o = q.o;
    const tenu = q.par === 'noye' ? P.mobs.includes(o) && o.hp > 0 && hyp(o.x - j.x, o.y - j.y) < o.r + j.r + LACHE : q.par === 'corde' ? !!P.boss && P.boss.corde === o && o.hp > 0 : q.par === 'croc' ? tenuPar(P, o) : q.par === 'noeud' ? o.hp > 0 : P.tentacules.includes(o) && o.hp > 0;
    q.t -= dt;
    if (!tenu || q.t <= 0) { lacher(P, j); continue; }
    j.imm = 0.5;      // tenu : ni marche ni esquive, côté navigateur aussi
    P.drainer(j, q.dps * dt, false);
  }
}

// ---------- noyés ----------
// Lents à pied, plus rapides dans l'eau. Ils tendent les bras un court instant avant de saisir : c'est le moment d'esquiver.
export function stepNoye(P, m, s, pas, mult, defi) {
  if (m.tient) {
    const j = m.tient;
    if (j.prise && j.prise.o === m) {
      // Un petit recul ne suffit pas à le décrocher : il se colle de nouveau à sa victime
      m.face = Math.atan2(j.y - m.y, j.x - m.x);
      if (hyp(j.x - m.x, j.y - m.y) > m.r + j.r + 4) { m.x += Math.cos(m.face) * s.nage * pas; m.y += Math.sin(m.face) * s.nage * pas; }
      return;
    }
    m.tient = null; m.cd = s.cadence;
  }
  const p = defi || P.plusProche(m.x, m.y);
  if (!p) { m.geste = 0; return; }
  const dx = p.x - m.x, dy = p.y - m.y, d = hyp(dx, dy) || 1;
  m.face = Math.atan2(dy, dx);
  const v = (noye(P, m.x, m.y) ? s.nage : s.vitesse) * (m.lent > 0 ? 0.45 : 1) * (m.geste > 0 ? 0.6 : 1);
  if (d > m.r + p.r + 4 && m.hurt <= 0) { m.x += dx / d * v * pas; m.y += dy / d * v * pas; }
  P.ecarter(m, s);
  if (m.geste > 0) {
    m.geste -= pas;
    if (m.geste > 0) return;
    m.geste = 0; m.cd = s.cadence; m.atk = 0.3;
    attraper(P, m, s, mult);
  } else if (m.cd <= 0 && d < m.r + p.r + s.portee * 0.7) m.geste = s.preparation;
}

// Ses bras se referment sur le joueur le plus proche encore à portée. Déjà tenu, tout juste libéré ou couvert par un bouclier
// levé, celui-ci reçoit un coup de griffe à la place.
function attraper(P, m, s, mult) {
  const touche = o => hyp(o.x - m.x, o.y - m.y) < m.r + 12 + s.portee;
  let pare = false;
  for (const j of P.joueurs.values()) pare = P.parfaite(j, m, touche, false) || pare;
  if (pare) return;
  const j = P.joueursActifs().filter(touche).sort((a, b) => hyp(a.x - m.x, a.y - m.y) - hyp(b.x - m.x, b.y - m.y))[0];
  if (!j) return;
  if (j.prise || j.repit > 0 || j.roll > 0 || j.charge > 0) { P.blesserJoueur(j, s.degats * mult, m.x, m.y); return; }
  if (j.inv > 0) return;
  saisir(P, j, 'noye', m, s.prise, mult);
  m.tient = j;
}

/** Part de force qu'il reste à celui qui tient le joueur, de 1 à 0 (affichage) */
export const etreinte = j => (j.prise ? cl(j.prise.force / j.prise.max, 0.01, 1) : 0);
