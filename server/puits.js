// Le puits sans lumière (niveau 7) : une seule torche pour tout le groupe, des braseros, et le noir. Le boss (le Rampant) est dans rampant.js.
//   torche    portée, son porteur ne peut plus attaquer (il marche et roule encore) ; un clic la pose devant lui. La prendre et la poser prennent un court
//             instant, pendant lequel il ne bouge plus. Un coup reçu interrompt le geste
//   lumière   une créature qui n'est pas éclairée ne craint presque pas les coups ; un joueur qui reste trop longtemps dans le noir est saisi par des mains
//   braseros  le porteur les allume en passant tout près. Pendant le combat ils s'éteignent avec le temps, sauf le dernier : il faut pouvoir rallumer la torche
//   trous     des pieux au fond : on s'y blesse, puis on remonte au bord
//   vide      le gouffre au milieu de la salle, et les petites dalles fragiles qui s'effondrent si l'on reste dessus : y tomber tue sur le coup, sans relève possible
//   colonnes  elles abritent la torche du souffle, et s'écroulent si le Rampant s'y jette (rampant.js)
//   ponts     les mains n'atteignent pas ceux qui s'y tiennent, même dans le noir. Et si le Rampant s'y fait assommer, il glisse (rampant.js)
//   cage      un brasier pend au-dessus de la salle, sa chaîne accrochée au mur est. Un coup sur la chaîne le lâche, une seule fois, sur le Rampant si possible
//   couloir   avant la grande salle, une leçon à l'écran : porter la torche entre les trous, la poser pour se battre, allumer deux braseros
// Les lieux sont dans shared/arene.js (« puits » ; P.brisees donne l'étape), les valeurs dans data/episodes.json (rampant, « puits »).

import { hyp, collision, surGouffre, surPont, surSol, surDalle, dallesDe } from '../shared/arene.js';
import { ecraseParCage } from './rampant.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.rampant.puits;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const TOUJOURS = 1e9;      // brasero qui ne s'éteint pas : ceux du couloir, et celui qui attend le groupe dans la salle

/** À appeler au début de l'épisode. Après un échec dans la grande salle, on ne refait pas les leçons : le groupe repart devant la porte ouverte */
export function debutPuits(P) {
  const appris = !!P.puits?.appris;
  P.puits = null;
  for (const j of P.joueurs.values()) { j.geste = null; j.noir = j.mains = j.renverse = 0; j.clic = false; j.retient = 0; j.solide = j.tombe = null; }
  if (!P.arene.etapes) return;
  P.brisees = appris ? 2 : 0;
  const ar = P.arene, but = appris ? { x: ar.socle.x, y: 835 } : ar.socle;
  const tirage = Math.floor(P.alea() * 1e9) + 1;
  P.puits = { tirage, dalles: dallesDe(tirage).map(z => ({ z, use: 0, chute: false })), cage: { st: 0, t: 0, feu: 0 }, appris, t: { x: but.x, y: but.y, par: null, feu: true, avale: false, souffle: 0 }, br: ar.braseros.map((_, i) => ({ feu: i < 2 && appris || i === 2 ? TOUJOURS : 0, souffle: 0, chauffe: 0 })), noir: 0, attente: 0 };
  let i = 0;
  if (appris) for (const j of P.joueurs.values()) Object.assign(j, ar.reprises[i++ % ar.reprises.length]);
  else { const m = P.ajouterMob('rejeton', ar.tapi.x, ar.tapi.y, P.confEpisode().mult); m.tapi = true; m.face = Math.PI / 2; }
  for (const j of P.joueurs.values()) j.aim = -Math.PI / 2;
}

// ---------- lumière ----------
/** Le Rampant a la main sur la torche */
export const couverte = P => !!P.boss?.main && !(P.boss.dead > 0);
/** Tout ce qui éclaire assez pour se battre : [{ x, y, r }] */
export function sources(P) {
  const q = P.puits, g = conf(P), l = [], b = P.boss, R = P.d.episodes.monstres.rampant;
  for (const z of P.nappes) if (z.k === 'braise' && z.vol <= 0) l.push({ x: z.x, y: z.y, r: R.braises.lumiere });
  if (b?.nu && !(b.dead > 0)) l.push({ x: b.x, y: b.y, r: R.envers.lumiere });
  if (couverte(P)) return l;      // sa main étouffe la torche, et les braseros se couchent
  if (q.cage.feu > 0) l.push({ x: P.arene.cage.x, y: P.arene.cage.y, r: g.cage.lumiere });
  if (q.t.feu && !q.t.avale) l.push({ x: q.t.x, y: q.t.y, r: g.torche.rayon });
  for (const [i, z] of P.arene.braseros.entries()) if (q.br[i].feu > 0) l.push({ x: z.x, y: z.y, r: g.brasero.rayon });
  if (b?.ventre && !(b.dead > 0)) l.push({ x: b.x, y: b.y, r: P.d.episodes.monstres.rampant.ventre.rayon });
  return l;
}
/** Vrai si une créature de rayon r est éclairée en ce point. Partout ailleurs que dans le puits, tout l'est */
export const eclaire = (P, x, y, r = 0) => !P.puits || sources(P).some(s => hyp(s.x - x, s.y - y) < s.r * 0.92 + r);
/** Part des coups qui passe : presque rien quand on frappe dans le noir */
export const partEclairee = (P, c) => (eclaire(P, c.x, c.y, c.r * 0.5) ? 1 : conf(P).noir);
/** Un monstre blessé dans le noir retrouve presque tout ce qu'il vient de perdre. À appeler à chaque pas, avant de regarder s'il est mort */
export function ombre(P, m) {
  if (m.vu !== undefined && m.hp < m.vu && P.phase !== 'victoire') m.hp = m.vu - (m.vu - m.hp) * partEclairee(P, m);
  m.vu = m.hp;
}
/** Il se tait et ne bouge pas tant qu'on ne le voit pas. Dès qu'une lumière l'atteint (torche, projectile de feu), qu'on le touche ou qu'on le frôle, il se rue */
export function tapi(P, m) {
  const p = m.tapi && P.plusProche(m.x, m.y);
  if (m.tapi && (p && dist(p, m) < conf(P).reveil || m.hp < m.max || eclaire(P, m.x, m.y, m.r) || P.fleches.some(a => a.feu && dist(a, m) < 60))) { m.tapi = false; m.rue = conf(P).ruee; P.ev.push({ k: 'rampe', x: r1(m.x), y: r1(m.y) }); }
  return !!m.tapi;
}

// ---------- torche ----------
export const porteur = P => P.joueurs.get(P.puits?.t.par);
/** Point le plus proche où l'on tient debout, dalles effondrées comprises */
export function solSur(P, x, y, marge = 6) {
  let q = surSol(x, y, P.arene, marge);
  for (const { z, chute } of P.puits.dalles) if (chute && surDalle(z, q.x, q.y, marge)) { const dx = q.x - z.x, dy = q.y - z.y, d = hyp(dx, dy), l = (z.l + marge) * 1.42; q = { x: z.x + (d ? dx / d : 1) * l, y: z.y + (d ? dy / d : 0) * l }; }
  return q;
}
/** Lâchée là où se trouve son porteur, ou au bord du vide : elle continue de brûler */
export function lacherTorche(P, j) {
  const t = P.puits?.t;
  if (!t || t.par !== j.id) return;
  const q = solSur(P, j.x, j.y);
  t.par = null; t.x = q.x; t.y = q.y;
  P.ev.push({ k: 'torche', q: 'tombe', id: j.id, x: r1(t.x), y: r1(t.y) });
}
/** Coup reçu, chute… : le geste en cours est perdu */
export function couperGeste(j) { if (j.geste) { j.geste = null; j.imm = 0; } }
function geste(P, j, q, t) { j.geste = { q, t, d: t }; j.imm = t; j.roll = 0; P.ev.push({ k: 'torche', q, id: j.id, x: r1(j.x), y: r1(j.y) }); }

/** Peut-il se baisser pour ramasser la torche ? */
export const aPortee = (P, j) => { const t = P.puits?.t; return !!t && t.par === null && !t.avale && !couverte(P) && j.etat === 'ok' && !j.geste && !j.prise && !j.cocon && !j.tourb && !j.fracas && !j.tombe && !(j.charge > 0) && dist(j, t) < conf(P).torche.portee + j.r; };
/** Entrée d'un joueur : prendre ou poser la torche. @returns vrai s'il ne peut ni attaquer ni lancer de pouvoir */
export function manierTorche(P, j, e) {
  const q = P.puits;
  if (!q) return false;
  const g = conf(P).torche, clic = e.fire && !j.clic;
  j.clic = e.fire;
  if (j.geste) return true;
  if (q.t.par === j.id) {
    if (clic && j.roll <= 0 && !j.prise) geste(P, j, 'pose', g.pose);
    return true;
  }
  if (e.fire && P.temps < j.retient) return true;      // le clic qui l'a posée n'enchaîne pas aussitôt sur une attaque
  const relever = [...P.joueurs.values()].some(a => a !== j && a.etat === 'aterre' && dist(a, j) < P.regles.porteeRelever + a.r);
  if (e.rel && !j.bras && j.roll <= 0 && !relever && aPortee(P, j)) geste(P, j, 'prend', g.prend);
  j.bras = e.rel;
  return !!j.geste;
}
function stepTorche(P, dt) {
  const { t } = P.puits, g = conf(P).torche, ar = P.arene;
  for (const j of P.joueurs.values()) {
    if (j.etat !== 'ok') { lacherTorche(P, j); j.geste = null; continue; }
    if (!j.geste || (j.geste.t -= dt) > 0) continue;
    const { q } = j.geste; j.geste = null;
    if (q === 'prend') { if (t.par === null && !t.avale && !couverte(P) && dist(j, t) < g.portee + j.r + 10) { t.par = j.id; j.coup = 0; P.ev.push({ k: 'torche', q: 'prise', id: j.id, x: r1(j.x), y: r1(j.y) }); } continue; }
    if (t.par !== j.id) continue;
    const p = { x: j.x + Math.cos(j.aim) * g.devant, y: j.y + Math.sin(j.aim) * g.devant, r: 8 };
    collision(p, ar);
    if (sousPied(P, p.x, p.y, -4)) { p.x = j.x; p.y = j.y; }
    const s = solSur(P, p.x, p.y); t.par = null; t.x = s.x; t.y = s.y; j.retient = P.temps + 0.25;
    P.ev.push({ k: 'torche', q: 'posee', id: j.id, x: r1(t.x), y: r1(t.y) });
  }
  const j = porteur(P);
  if (j) { t.x = j.x; t.y = j.y; } else if (t.par !== null) t.par = null;
}
/** Le souffle du Rampant sur un feu : il finit par l'éteindre. o : la torche ou l'état d'un brasero. @returns vrai quand il s'éteint */
export function souffler(P, o, x, y, dt) {
  if (!(o.feu === true || o.feu > 0)) return false;
  o.souffle += dt * 2;      // la flamme se redresse d'elle-même (voir stepBraseros) : il faut souffler plus vite qu'elle
  if (o.souffle < conf(P).tient) return false;
  o.feu = o.feu === true ? false : 0; o.souffle = 0;
  P.ev.push({ k: 'eteint', x: r1(x), y: r1(y), id: o.par || undefined });
  return true;
}

// ---------- braseros ----------
function stepBraseros(P, dt) {
  const q = P.puits, g = conf(P).brasero, { t } = q, porte = porteur(P), combat = P.phase === 'boss';
  t.souffle = Math.max(0, t.souffle - dt);
  for (const [i, z] of P.arene.braseros.entries()) {
    const o = q.br[i];
    o.souffle = Math.max(0, o.souffle - dt);
    if (combat && o.feu > g.duree) o.feu = g.duree;
    // Le dernier feu du puits ne meurt pas tout seul
    if (combat && o.feu > 0) { const seul = !q.br.some((a, k) => k > 1 && a !== o && a.feu > 0); o.feu = Math.max(seul ? 0.5 : 0, o.feu - dt); if (o.feu <= 0) P.ev.push({ k: 'eteint', x: z.x, y: z.y }); }
    if (!porte || dist(porte, z) > g.portee || !P.arene.piliers.includes(z)) { o.chauffe = 0; continue; }
    if (t.feu ? o.feu > g.duree * 0.85 : !(o.feu > 0)) { o.chauffe = 0; continue; }
    if ((o.chauffe += dt) < g.allume) continue;
    o.chauffe = 0;
    if (t.feu) { const neuf = !(o.feu > 0); o.feu = i < 2 ? TOUJOURS : g.duree; if (neuf) P.ev.push({ k: 'allume', q: 'brasero', x: z.x, y: z.y }); }
    else { t.feu = true; t.souffle = 0; P.ev.push({ k: 'allume', q: 'torche', id: porte.id, x: r1(t.x), y: r1(t.y) }); }
  }
  // Plus aucun feu : une braise finit par se raviver, loin du Rampant
  const rien = combat && !P.boss?.ventre && !t.feu && !(q.cage.feu > 0) && !q.br.some((o, i) => i > 1 && o.feu > 0);
  if (!rien) { q.noir = 0; return; }
  if ((q.noir += dt) < g.ravive) return;
  const b = P.boss, i = q.br.map((_, i) => i).slice(2).sort((a, c) => dist(P.arene.braseros[c], b) - dist(P.arene.braseros[a], b))[0];
  q.br[i].feu = g.duree; q.noir = 0; P.ev.push({ k: 'allume', q: 'brasero', x: P.arene.braseros[i].x, y: P.arene.braseros[i].y });
}

// ---------- trous, vide et mains ----------
export const dansTrou = (ar, x, y, marge = 4) => ar.trous.some(z => hyp(x - z.x, y - z.y) < z.r - marge);
/** Ce qui manque sous ce point : 'pieux', 'gouffre', 'dalle', ou rien */
export function sousPied(P, x, y, marge = 4) {
  if (dansTrou(P.arene, x, y, marge)) return 'pieux';
  if (surGouffre(P.arene, x, y, marge)) return 'gouffre';
  return P.puits.dalles.some(o => o.chute && surDalle(o.z, x, y, -marge)) ? 'dalle' : null;
}
function stepTrous(P, j, dt) {
  const g = conf(P).trous;
  if (j.tombe) {      // au fond, sur les pieux : il se blesse, puis il remonte
    const o = j.tombe; o.t -= dt; j.kx = j.ky = 0; j.imm = Math.max(j.imm, 0.2);
    if (!o.pique && o.t < g.duree - g.chute) { o.pique = true; j.inv = 0; P.ev.push({ k: 'empale', id: j.id, x: r1(j.x), y: r1(j.y) }); P.blesserJoueur(j, g.degats * P.confEpisode().mult, j.x, j.y); }
    j.inv = Math.max(j.inv, 0.3);
    if (o.t > 0 && j.etat === 'ok') return;
    j.tombe = null; Object.assign(j, { x: o.retour.x, y: o.retour.y, kx: 0, ky: 0, inv: 1.2 });
    return;
  }
  if (j.prise) { j.traine = true; return; }
  if (j.traine) { j.traine = false; const q = solSur(P, j.x, j.y, 12); j.x = q.x; j.y = q.y; }      // celui que le Rampant lâche ne tombe pas dans le trou qu'on lui faisait survoler
  if (j.roll > 0 && !j.st.teleport || j.charge > 0) return;      // une roulade passe par-dessus
  const quoi = sousPied(P, j.x, j.y);
  if (!quoi) { if (!sousPied(P, j.x, j.y, -12)) j.solide = { x: j.x, y: j.y }; return; }
  couperGeste(j); j.roll = 0;
  P.ev.push({ k: 'chute', q: quoi, id: j.id, x: r1(j.x), y: r1(j.y) });
  if (quoi !== 'pieux') { lacherTorche(P, j); P.perir(j); return; }
  j.tombe = { t: g.duree, retour: j.solide && !sousPied(P, j.solide.x, j.solide.y, -4) ? j.solide : solSur(P, j.x, j.y, 16) };
}

// ---------- dalles fragiles ----------
/** Elle cède, et ce qui était posé dessus roule au bord */
function effondrer(P, o) {
  const { t } = P.puits; o.chute = true; P.ev.push({ k: 'effondre', x: o.z.x, y: o.z.y });
  if (t.par === null && !t.avale) { const q = solSur(P, t.x, t.y); t.x = q.x; t.y = q.y; }
}
/** Le Rampant s'est abattu là : les dalles fragiles touchées cèdent d'un coup */
export function ebranler(P, x, y, r) { for (const o of P.puits.dalles) if (!o.chute && hyp(o.z.x - x, o.z.y - y) < r) effondrer(P, o); }
function stepDalles(P, dt) {
  const g = conf(P).dalles, l = P.joueursActifs().filter(j => !(j.roll > 0) && !(j.charge > 0));
  for (const o of P.puits.dalles) {
    if (o.chute) continue;
    if (!l.some(j => surDalle(o.z, j.x, j.y, 4))) { o.use = Math.max(0, o.use - dt * g.repos); continue; }
    if (!o.use) P.ev.push({ k: 'tremble', x: o.z.x, y: o.z.y });
    if ((o.use += dt) >= g.tient) effondrer(P, o);
  }
}

// ---------- cage à feu ----------
/** Ce qui la retient, à trancher d'un seul coup pendant le combat (format de P.liens) */
export function lienCage(P) {
  const o = P.puits?.cage, z = P.arene.chaine; if (!o || o.st > 0 || P.phase !== 'boss') return [];
  return [{ x: z.x, y: z.y, r: z.r, cle: 'cage', q: 'maillon', couper() { if (o.st > 0) return; o.st = 1; o.t = conf(P).cage.chute; P.ev.push({ k: 'decroche', x: z.x, y: z.y }); } }];
}
function stepCage(P, dt) {
  const o = P.puits.cage, g = conf(P).cage, z = P.arene.cage;
  if (o.st === 1 && (o.t -= dt) <= 0) {
    o.st = 2; o.feu = g.duree; P.ev.push({ k: 'cage', x: z.x, y: z.y, r: z.r });
    for (const m of P.mobs) if (dist(m, z) < z.r + m.r) m.hp = 0;
    for (const j of P.joueurs.values()) if (j.etat === 'ok' && dist(j, z) < z.r + 8) P.blesserJoueur(j, g.degats * P.confEpisode().mult, z.x, z.y);
    ebranler(P, z.x, z.y, z.r); ecraseParCage(P, z, g);
  } else if (o.st === 2 && (o.feu -= dt) <= 0) { o.st = 3; o.feu = 0; P.ev.push({ k: 'eteint', x: z.x, y: z.y }); }
}
/** Zone annoncée au sol pendant que la cage tombe */
export function annoncesPuits(P) {
  const o = P.puits?.cage, z = P.arene.cage;
  return o?.st === 1 ? [{ id: 'cage', x: z.x, y: z.y, a: 0, k: r2(1 - o.t / conf(P).cage.chute), v: 1, f: 'c', l: z.r }] : [];
}
function stepMains(P, j, dt) {
  const g = conf(P).mains;
  j.mains = Math.max(0, j.mains - dt); j.renverse = Math.max(0, (j.renverse || 0) - dt);
  if (P.phase !== 'boss' && P.phase !== 'entree' || j.prise || eclaire(P, j.x, j.y, j.r) || surPont(P.arene, j.x, j.y)) { j.noir = Math.max(0, j.noir - dt * 3); return; }      // rien ne sort de terre sur les ponts
  if ((j.noir += dt) < g.delai || j.roll > 0) return;
  j.noir = g.delai - g.intervalle;
  if (!P.blesserJoueur(j, g.degats * P.confEpisode().mult, j.x, j.y)) return;
  j.kx = j.ky = 0;
  if (j.etat === 'ok') { j.imm = Math.max(j.imm, g.tient); j.mains = g.tient; }
  P.ev.push({ k: 'mains', id: j.id, x: r1(j.x), y: r1(j.y) });
}

// ---------- couloir ----------
function stepCouloir(P, dt) {
  const q = P.puits, ar = P.arene, bruit = (k, x, y) => P.ev.push({ k, x, y });
  if (ar.etape === 0 && !P.mobs.length) { P.brisees = 1; bruit('grille', 480, ar.murs.y0); }
  else if (ar.etape === 1 && q.br[0].feu > 0 && q.br[1].feu > 0) { P.brisees = 2; bruit('porte', 480, ar.murs.y0); }
  else if (ar.etape === 2) {      // tout le groupe et la torche dans la salle : la porte retombe derrière eux
    const l = P.joueursActifs(), dedans = o => o.y < 592, entres = l.filter(dedans).length, tous = l.length && entres === l.length && ![...P.joueurs.values()].some(j => j.etat === 'aterre');
    if (entres) q.attente += dt;
    if (!(tous && dedans(q.t)) && q.attente < conf(P).retardataires) return;
    let i = 0;
    for (const j of P.joueurs.values()) if (j.etat !== 'mort' && !dedans(j)) { Object.assign(j, ar.seuil[i++ % ar.seuil.length]); j.kx = j.ky = 0; couperGeste(j); }
    if (!dedans(q.t)) Object.assign(q.t, { x: 480, y: 555 });
    P.brisees = 3; q.appris = true; P.attenteBoss = P.regles.delaiBoss; bruit('scelle', 480, 612);
  }
}

export function stepPuits(P, dt) {
  if (!P.puits) return;
  if (P.phase === 'victoire' && P.puits.t.avale) Object.assign(P.puits.t, { avale: false, feu: true, par: null });
  stepTorche(P, dt);
  for (const j of P.joueurs.values()) if (j.etat === 'ok') { stepTrous(P, j, dt); if (j.etat === 'ok' && !j.tombe) stepMains(P, j, dt); } else j.tombe = null;
  stepDalles(P, dt); stepCage(P, dt);
  stepBraseros(P, dt);
  if (P.phase === 'entree') stepCouloir(P, dt);
}

// ---------- vers le navigateur ----------
/** pu : t (torche : x, y, 0 éteinte, 1 allumée, 2 avalée ou 3 sous la main du Rampant, son porteur, force du souffle sur elle), b (feu de chaque brasero, de 0 à 1), r (rayons éclairés),
 *  d (tirage des dalles fragiles, puis ce que chacune a déjà supporté : 0 intacte, 1 à 8 elle tremble, 9 effondrée), c (cage à feu : 0 suspendue, 1 elle tombe, 2 à terre, 3 éteinte ; force de son feu) */
export function puitsVu(P) {
  const q = P.puits;
  if (!q) return undefined;
  const g = conf(P), R = P.d.episodes.monstres.rampant;
  return { t: [r1(q.t.x), r1(q.t.y), q.t.avale ? 2 : couverte(P) ? 3 : q.t.feu ? 1 : 0, q.t.par, r2(q.t.souffle / g.tient)], b: q.br.map(o => (o.feu > 0 && !couverte(P) ? r2(Math.min(1, o.feu / g.brasero.duree)) : 0)), r: [g.torche.rayon, g.brasero.rayon, R.ventre.rayon, R.braises.lumiere, R.envers.lumiere, g.cage.lumiere],
    d: [q.tirage, q.dalles.map(o => (o.chute ? 9 : o.use > 0 ? Math.min(8, 1 + Math.floor(o.use / g.dalles.tient * 8)) : 0)).join('')], c: [q.cage.st, r2(q.cage.st === 1 ? 1 - q.cage.t / g.cage.chute : couverte(P) ? 0 : Math.min(1, q.cage.feu / 3))] };
}
/** Champs ajoutés à chaque joueur : gt (geste en cours : 'prend' ou 'pose', et son avancement), px (tombé sur les pieux : avancement, de 0 à 1), mn (saisi par des mains), rn (renversé par l'onde : temps avant qu'il se relève), no (temps passé dans le noir, de 0 à 1) */
export const joueurVu = (P, j) => (P.puits ? { gt: j.geste ? [j.geste.q, r2(1 - j.geste.t / j.geste.d)] : undefined, px: j.tombe ? r2(1 - j.tombe.t / conf(P).trous.duree) : undefined, mn: j.mains > 0 ? 1 : undefined, rn: j.renverse > 0 ? r2(j.renverse) : undefined, no: j.noir > 0 ? r2(Math.min(1, j.noir / conf(P).mains.delai)) : undefined } : undefined);
