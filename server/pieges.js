// Pièges de la place d'exécution (niveau 6). Ils ne gênent que les joueurs : les jumeaux et les condamnés les connaissent.
//   trappes  tout le combat : fermee → grince → ouverte → repos. On marche dessus, elle grince, puis s'ouvre ; qui s'y trouve tombe et reste coincé
//            un moment. Une roulade passe par-dessus sans rien déclencher
//   rigoles  phase 2 : repos → couve → brule. Quelques-unes, tirées au sort, brûlent des murs jusqu'au billot et coupent la salle. On les
//            franchit en roulant, ou en passant par le billot
// Pendant l'exécution, les rigoles s'éteignent : il faut pouvoir rejoindre la chaîne.
// Leurs emplacements sont dans shared/arene.js, leurs valeurs dans data/episodes.json (jumeaux, « pieges ») : sans l'une d'elles, le piège n'existe pas.

import { cl } from '../shared/arene.js';

const JOUEUR = 12;      // rayon d'un joueur
const r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.jumeaux.pieges;
const enJeu = P => P.phase === 'boss' && P.boss?.k === 'jumeaux' && !(P.boss.dead > 0) && !!P.arene.trappes;
const execution = P => P.boss.scene?.nom === 'execution';

export function stepPieges(P, dt) {
  const g = conf(P), ici = !!g && enJeu(P);
  for (const j of P.joueurs.values()) if (j.trou) retenir(P, j, ici, dt);
  if (!ici) { P.pieges = null; return; }
  const e = P.pieges ||= { trappes: P.arene.trappes.map(() => ({ st: 'fermee', t: 0 })), rigoles: { st: 'repos', t: g.rigoles?.premiere, l: [] } };
  if (g.trappes) stepTrappes(P, g.trappes, e.trappes, dt);
  if (g.rigoles && P.boss.furie) stepRigoles(P, g.rigoles, e.rigoles, dt);
}

// ---------- trappes ----------
const surTrappe = (z, j) => j.etat === 'ok' && !(j.roll > 0) && !j.prise && Math.abs(j.x - z.x) < z.l && Math.abs(j.y - z.y) < z.l;
function stepTrappes(P, c, l, dt) {
  for (const [i, z] of P.arene.trappes.entries()) {
    const q = l[i], dessus = [...P.joueurs.values()].filter(j => surTrappe(z, j));
    q.t -= dt;
    if (q.st === 'fermee') { if (dessus.length) { q.st = 'grince'; q.t = c.delai; P.ev.push({ k: 'grince', x: z.x, y: z.y }); } }
    else if (q.st === 'grince') { if (q.t <= 0) { q.st = 'ouverte'; q.t = c.ouverte; P.ev.push({ k: 'trappe', x: z.x, y: z.y, i }); } }
    else if (q.st === 'ouverte') {
      for (const j of dessus) if (!j.trou && !j.lien && P.blesserJoueur(j, c.degats * P.boss.mult, z.x, z.y)) {
        P.interrompre(j);
        Object.assign(j, { x: z.x, y: z.y, kx: 0, ky: 0, roll: 0, charge: 0 });
        if (j.etat === 'ok') j.trou = { t: c.coince };
        P.ev.push({ k: 'fosse', id: j.id, x: z.x, y: z.y });
      }
      if (q.t <= 0 && !dessus.some(j => j.trou)) { q.st = 'repos'; q.t = c.repos; }
    } else if (q.t <= 0) q.st = 'fermee';
  }
}
/** Tombé dans une trappe : il ne peut plus bouger, mais il vise et attaque encore. Un harpon l'en arrache */
function retenir(P, j, ici, dt) {
  j.trou.t -= dt;
  if (j.etat !== 'ok' || j.prise || j.lien || j.cocon) { j.trou = null; return; }
  j.imm = 0.5;
  if (ici && j.trou.t > 0) return;
  j.trou = null; j.imm = 0; j.inv = Math.max(j.inv, 0.8);
}

// ---------- rigoles en feu ----------
/** Où se trouve ce point le long de la rigole (u) et de part et d'autre (v) */
const reperer = (z, x, y) => { const dx = x - z.x, dy = y - z.y, C = Math.cos(z.a), S = Math.sin(z.a); return { u: dx * C + dy * S, v: dy * C - dx * S }; };
function stepRigoles(P, c, q, dt) {
  q.t -= dt;
  if (execution(P)) { q.st = 'repos'; q.l = []; q.t = Math.max(q.t, c.premiere); return; }
  if (q.st === 'repos') {
    if (q.t > 0 || !(c.nombre > 0)) return;
    const l = P.arene.rigoles.map((_, i) => i);
    q.l = Array.from({ length: Math.min(c.nombre, l.length) }, () => l.splice(Math.floor(P.alea() * l.length), 1)[0]);
    q.st = 'couve'; q.t = c.annonce; P.ev.push({ k: 'couve', x: P.arene.billot.x, y: P.arene.billot.y });
  } else if (q.st === 'couve') { if (q.t <= 0) { q.st = 'brule'; q.t = c.duree; P.ev.push({ k: 'flambe', x: P.arene.billot.x, y: P.arene.billot.y, l: q.l }); } }
  else {
    for (const j of P.joueurs.values()) if (j.etat === 'ok') for (const i of q.l) {
      const z = P.arene.rigoles[i], { u, v } = reperer(z, j.x, j.y);
      if (u < 0 || u > z.l || Math.abs(v) > c.largeur / 2 + JOUEUR * 0.6) continue;
      const s = v < 0 ? 1 : -1;      // repoussé du côté d'où il vient
      if (P.blesserJoueur(j, c.degats * P.boss.mult, j.x - Math.sin(z.a) * s * 10, j.y + Math.cos(z.a) * s * 10)) break;
    }
    if (q.t <= 0) { q.st = 'repos'; q.t = c.repos; q.l = []; }
  }
}

// ---------- vers le navigateur ----------
/** pg : tr, chaque trappe (0 fermée, de 0 à 1 elle grince, 1 ouverte) ; ri, les rigoles tirées au sort, et rk (moins de 1 : elles couvent, 1 : elles brûlent) */
export function piegesVus(P) {
  const e = P.pieges, g = conf(P);
  if (!e) return undefined;
  const { rigoles: q } = e;
  return {
    tr: e.trappes.map(q => (q.st === 'ouverte' ? 1 : q.st === 'grince' ? r2(cl(1 - q.t / g.trappes.delai, 0.01, 0.99)) : 0)),
    ri: q.l.length ? q.l : undefined, rk: q.l.length ? (q.st === 'brule' ? 1 : r2(cl(1 - q.t / g.rigoles.annonce, 0.01, 0.99))) : undefined,
  };
}
/** Ce qui s'annonce au sol, au format de traitsVus : trappe qui va s'ouvrir, rigoles qui couvent */
export function annoncesPieges(P) {
  const e = P.pieges, g = conf(P), l = [];
  if (!e) return l;
  for (const [i, z] of P.arene.trappes.entries()) { const q = e.trappes[i], k = r2(cl(1 - q.t / (g.trappes?.delai || 1), 0, 1)); if (q.st === 'grince') l.push({ id: 'tr' + i, x: z.x - z.l, y: z.y, a: 0, f: 'l', l: z.l * 2, w: z.l * 2, k, v: k > 0.6 ? 1 : 0, h: 0.07 }); }      // h : au-dessus de ses planches
  if (!P.boss.furie) return l;
  if (e.rigoles.st === 'couve') for (const i of e.rigoles.l) { const z = P.arene.rigoles[i], k = r2(cl(1 - e.rigoles.t / g.rigoles.annonce, 0, 1)); l.push({ id: 'rg' + i, x: z.x, y: z.y, a: r2(z.a), f: 'l', l: z.l, w: g.rigoles.largeur, k, v: k > 0.75 ? 1 : 0 }); }
  return l;
}
