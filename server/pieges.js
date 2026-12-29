// Pièges de la place d'exécution (niveau 6). Ils ne gênent que les joueurs : les jumeaux et les condamnés les connaissent.
//   trappes  tout le combat : fermee → grince → ouverte → repos. On marche dessus, elle grince, puis s'ouvre ; qui s'y trouve tombe et reste coincé
//            un moment. Une roulade passe par-dessus sans rien déclencher
//   rigoles  phase 2 : repos → couve → brule. Quelques-unes, tirées au sort, brûlent des murs jusqu'au billot et coupent la salle. On les
//            franchit en roulant, ou en passant par le billot
//   corde    phase 2 : le nœud du gibet se jette sur qui reste trop longtemps dans son cercle et le pend. Ses alliés coupent la corde, tendue entre le
//            poteau et lui ; un joueur sans allié debout se débat (seDegager). Au bout d'un moment, elle cède seule
// Pendant l'exécution, les rigoles s'éteignent et la corde ne prend personne : il faut pouvoir rejoindre la chaîne.
// Leurs emplacements sont dans shared/arene.js, leurs valeurs dans data/episodes.json (jumeaux, « pieges ») : sans l'une d'elles, le piège n'existe pas.

import { hyp, cl } from '../shared/arene.js';
import { saisir, lacher } from './crypte.js';

const JOUEUR = 12, HISSE = 240;      // rayon d'un joueur ; vitesse à laquelle la corde tire sa victime sous la potence
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.jumeaux.pieges;
const enJeu = P => P.phase === 'boss' && P.boss?.k === 'jumeaux' && !(P.boss.dead > 0) && !!P.arene.trappes;
const execution = P => P.boss.scene?.nom === 'execution';

export function stepPieges(P, dt) {
  const g = conf(P), ici = !!g && enJeu(P);
  for (const j of P.joueurs.values()) if (j.trou) retenir(P, j, ici, dt);
  if (!ici) { if (P.pieges?.noeud.o) detacher(P); P.pieges = null; return; }
  const e = P.pieges ||= { trappes: P.arene.trappes.map(() => ({ st: 'fermee', t: 0 })), rigoles: { st: 'repos', t: g.rigoles?.premiere, l: [] }, noeud: { o: null, repos: 0, temps: new Map() } };
  if (g.trappes) stepTrappes(P, g.trappes, e.trappes, dt);
  if (!P.boss.furie) return;
  if (g.rigoles) stepRigoles(P, g.rigoles, e.rigoles, dt);
  if (g.corde) stepCorde(P, g.corde, e.noeud, dt);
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

// ---------- corde du gibet ----------
const frappe = j => j.st.degats / j.st.cadence;
function detacher(P) { const o = P.pieges.noeud.o; for (const j of P.joueurs.values()) if (j.prise && j.prise.o === o) lacher(P, j); }
function stepCorde(P, c, q, dt) {
  const z = P.arene.noeud;
  if (execution(P)) { if (q.o) detacher(P); q.o = null; q.repos = Math.max(q.repos, 2); q.temps.clear(); return; }
  if (q.o) {
    const j = [...P.joueurs.values()].find(j => j.prise && j.prise.o === q.o);
    if (!j) { q.o = null; q.repos = c.repos; return; }
    const dx = z.x - j.x, dy = z.y - j.y, d = hyp(dx, dy), pas = Math.min(d, HISSE * dt);
    if (d > 0) { j.x += dx / d * pas; j.y += dy / d * pas; }
    return;
  }
  q.repos -= dt;
  for (const j of P.joueurs.values()) {
    const dedans = q.repos <= 0 && j.etat === 'ok' && !j.prise && !j.lien && !j.trou && !j.cocon && !(j.repit > 0) && hyp(j.x - z.x, j.y - z.y) < c.rayon;
    const t = dedans ? (q.temps.get(j.id) || 0) + dt : Math.max(0, (q.temps.get(j.id) || 0) - dt * 2);
    q.temps.set(j.id, t);
    if (t < c.delai || P.esquive(j)) continue;
    // Sa solidité se règle en secondes de coups de ses alliés debout, comme la chaîne du billot
    const allies = P.joueursActifs().filter(a => a !== j && !a.prise), hp = c.resistance * (allies.length ? allies : [j]).reduce((s, a) => s + frappe(a), 0);
    q.o = { hp, max: hp }; q.temps.clear();
    saisir(P, j, 'noeud', q.o, c, P.boss.mult);
    return;
  }
}
/** Corde qui tient un pendu : on la coupe n'importe où, du poteau à lui. Lui-même ne peut la couper que s'il n'a plus d'allié debout */
export function liensPieges(P, x, y, de) {
  const o = P.pieges?.noeud.o, j = o && o.hp > 0 && [...P.joueurs.values()].find(j => j.prise && j.prise.o === o);
  if (!j || j.id === de && P.joueursActifs().some(a => a !== j && !a.prise)) return [];
  const a = P.arene.gibet, dx = j.x - a.x, dy = j.y - a.y, k = cl(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [{ x: a.x + dx * k, y: a.y + dy * k, r: a.r + 4, cle: 'noeud', q: 'corde', pendu: j.id, couper(d) {
    if (o.hp <= 0) return;
    o.hp -= d;
    if (o.hp <= 0) P.ev.push({ k: 'coupenoeud', x: r1(j.x), y: r1(j.y) });
  } }];
}
/** Pendu : les coups de ses alliés vont à la corde, pas à lui */
export const pendu = j => !!j.prise && j.prise.par === 'noeud';
/** Ce qui tient encore un pendu, de 1 à 0 : la corde, ou ses forces s'il se débat seul */
export const tientEncore = j => cl(Math.min(j.prise.o.hp / j.prise.o.max, j.prise.force / j.prise.max), 0.01, 1);

// ---------- vers le navigateur ----------
/** pg : tr, chaque trappe (0 fermée, de 0 à 1 elle grince, 1 ouverte) ; ri, les rigoles tirées au sort, et rk (moins de 1 : elles couvent, 1 : elles brûlent) ; co, le cercle de la corde (0 : il ne prend personne, sinon son rayon) */
export function piegesVus(P) {
  const e = P.pieges, g = conf(P);
  if (!e) return undefined;
  const { rigoles: q, noeud: n } = e;
  return {
    tr: e.trappes.map(q => (q.st === 'ouverte' ? 1 : q.st === 'grince' ? r2(cl(1 - q.t / g.trappes.delai, 0.01, 0.99)) : 0)),
    ri: q.l.length ? q.l : undefined, rk: q.l.length ? (q.st === 'brule' ? 1 : r2(cl(1 - q.t / g.rigoles.annonce, 0.01, 0.99))) : undefined,
    co: P.boss.furie && g.corde && !execution(P) ? (n.o || n.repos <= 0 ? g.corde.rayon : 0) : undefined,
  };
}
/** Ce qui s'annonce au sol, au format de traitsVus : trappe qui va s'ouvrir, rigoles qui couvent, joueur que la corde va prendre */
export function annoncesPieges(P) {
  const e = P.pieges, g = conf(P), l = [];
  if (!e) return l;
  for (const [i, z] of P.arene.trappes.entries()) { const q = e.trappes[i], k = r2(cl(1 - q.t / (g.trappes?.delai || 1), 0, 1)); if (q.st === 'grince') l.push({ id: 'tr' + i, x: z.x - z.l, y: z.y, a: 0, f: 'l', l: z.l * 2, w: z.l * 2, k, v: k > 0.6 ? 1 : 0, h: 0.07 }); }      // h : au-dessus de ses planches
  if (!P.boss.furie) return l;
  if (e.rigoles.st === 'couve') for (const i of e.rigoles.l) { const z = P.arene.rigoles[i], k = r2(cl(1 - e.rigoles.t / g.rigoles.annonce, 0, 1)); l.push({ id: 'rg' + i, x: z.x, y: z.y, a: r2(z.a), f: 'l', l: z.l, w: g.rigoles.largeur, k, v: k > 0.75 ? 1 : 0 }); }
  const t = Math.max(0, ...e.noeud.temps.values());
  if (t > 0 && !e.noeud.o) l.push({ id: 'noeud', x: P.arene.noeud.x, y: P.arene.noeud.y, a: 0, f: 'c', l: g.corde.rayon, k: r2(cl(t / g.corde.delai, 0, 1)), v: t > g.corde.delai * 0.6 ? 1 : 0 });
  return l;
}
