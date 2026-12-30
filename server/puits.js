// Le puits sans lumière (niveau 7) : une seule torche pour tout le groupe, des braseros, et le noir. Le boss (le Rampant) est dans rampant.js.
//   torche    portée, son porteur ne peut plus attaquer (il marche et roule encore) ; un clic la pose devant lui. La prendre et la poser prennent un court
//             instant, pendant lequel il ne bouge plus. Un coup reçu interrompt le geste
//   lumière   une créature qui n'est pas éclairée ne craint presque pas les coups ; un joueur qui reste trop longtemps dans le noir est saisi par des mains
//   braseros  le porteur les allume en passant tout près. Pendant le combat ils s'éteignent avec le temps, sauf le dernier : il faut pouvoir rallumer la torche
//   couloir   avant la grande salle, une leçon à l'écran : porter la torche entre les trous, la poser pour se battre, allumer deux braseros
// Les lieux sont dans shared/arene.js (« puits » ; P.brisees donne l'étape), les valeurs dans data/episodes.json (rampant, « puits »).

import { hyp, collision } from '../shared/arene.js';

const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const conf = P => P.d.episodes.monstres.rampant.puits;
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const TOUJOURS = 1e9;      // brasero qui ne s'éteint pas : ceux du couloir, et celui qui attend le groupe dans la salle

/** À appeler au début de l'épisode. Après un échec dans la grande salle, on ne refait pas les leçons : le groupe repart devant la porte ouverte */
export function debutPuits(P) {
  const appris = !!P.puits?.appris;
  P.puits = null;
  for (const j of P.joueurs.values()) { j.geste = null; j.noir = j.mains = j.renverse = 0; j.clic = false; j.retient = 0; j.solide = null; }
  if (!P.arene.etapes) return;
  P.brisees = appris ? 2 : 0;
  const ar = P.arene, but = appris ? { x: ar.socle.x, y: 835 } : ar.socle;
  P.puits = { appris, t: { x: but.x, y: but.y, par: null, feu: true, avale: false, souffle: 0 }, br: ar.braseros.map((_, i) => ({ feu: i < 2 && appris || i === 2 ? TOUJOURS : 0, souffle: 0, chauffe: 0 })), noir: 0, attente: 0 };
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
/** Lâchée là où se trouve son porteur : elle continue de brûler */
export function lacherTorche(P, j) {
  const t = P.puits?.t;
  if (!t || t.par !== j.id) return;
  t.par = null; t.x = j.x; t.y = j.y;
  P.ev.push({ k: 'torche', q: 'tombe', id: j.id, x: r1(t.x), y: r1(t.y) });
}
/** Coup reçu, chute… : le geste en cours est perdu */
export function couperGeste(j) { if (j.geste) { j.geste = null; j.imm = 0; } }
function geste(P, j, q, t) { j.geste = { q, t, d: t }; j.imm = t; j.roll = 0; P.ev.push({ k: 'torche', q, id: j.id, x: r1(j.x), y: r1(j.y) }); }

/** Peut-il se baisser pour ramasser la torche ? */
export const aPortee = (P, j) => { const t = P.puits?.t; return !!t && t.par === null && !t.avale && !couverte(P) && j.etat === 'ok' && !j.geste && !j.prise && !j.cocon && !j.tourb && !j.fracas && !(j.charge > 0) && dist(j, t) < conf(P).torche.portee + j.r; };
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
    if (dansTrou(ar, p.x, p.y, -4)) { p.x = j.x; p.y = j.y; }
    t.par = null; t.x = p.x; t.y = p.y; j.retient = P.temps + 0.25;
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
  const rien = combat && !P.boss?.ventre && !t.feu && !q.br.some((o, i) => i > 1 && o.feu > 0);
  if (!rien) { q.noir = 0; return; }
  if ((q.noir += dt) < g.ravive) return;
  const b = P.boss, i = [2, 3, 4, 5].sort((a, c) => dist(P.arene.braseros[c], b) - dist(P.arene.braseros[a], b))[0];
  q.br[i].feu = g.duree; q.noir = 0; P.ev.push({ k: 'allume', q: 'brasero', x: P.arene.braseros[i].x, y: P.arene.braseros[i].y });
}

// ---------- trous et mains ----------
export const dansTrou = (ar, x, y, marge = 4) => ar.etape < 3 && ar.trous.some(z => hyp(x - z.x, y - z.y) < z.r - marge);
function stepTrous(P, j) {
  const ar = P.arene, g = conf(P).trous;
  if (ar.etape > 2 || j.roll > 0 && !j.st.teleport || j.charge > 0) return;      // une roulade passe par-dessus
  if (!dansTrou(ar, j.x, j.y)) { if (!dansTrou(ar, j.x, j.y, -14)) j.solide = { x: j.x, y: j.y }; return; }
  P.ev.push({ k: 'chute', id: j.id, x: r1(j.x), y: r1(j.y) });
  const retour = j.solide || ar.departs[0]; j.inv = 0; j.roll = 0;
  P.blesserJoueur(j, g.degats * P.confEpisode().mult, j.x, j.y);
  Object.assign(j, { x: retour.x, y: retour.y, kx: 0, ky: 0, inv: 1.2 });
  if (j.etat === 'ok') j.imm = 0.35;
}
function stepMains(P, j, dt) {
  const g = conf(P).mains;
  j.mains = Math.max(0, j.mains - dt); j.renverse = Math.max(0, (j.renverse || 0) - dt);
  if (P.phase !== 'boss' && P.phase !== 'entree' || j.prise || eclaire(P, j.x, j.y, j.r)) { j.noir = Math.max(0, j.noir - dt * 3); return; }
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
  for (const j of P.joueurs.values()) if (j.etat === 'ok') { stepTrous(P, j); if (j.etat === 'ok') stepMains(P, j, dt); }
  stepBraseros(P, dt);
  if (P.phase === 'entree') stepCouloir(P, dt);
}

// ---------- vers le navigateur ----------
/** pu : t (torche : x, y, 0 éteinte, 1 allumée, 2 avalée ou 3 sous la main du Rampant, son porteur, force du souffle sur elle), b (feu de chaque brasero, de 0 à 1), r (rayons éclairés) */
export function puitsVu(P) {
  const q = P.puits;
  if (!q) return undefined;
  const g = conf(P), R = P.d.episodes.monstres.rampant;
  return { t: [r1(q.t.x), r1(q.t.y), q.t.avale ? 2 : couverte(P) ? 3 : q.t.feu ? 1 : 0, q.t.par, r2(q.t.souffle / g.tient)], b: q.br.map(o => (o.feu > 0 && !couverte(P) ? r2(Math.min(1, o.feu / g.brasero.duree)) : 0)), r: [g.torche.rayon, g.brasero.rayon, R.ventre.rayon, R.braises.lumiere, R.envers.lumiere] };
}
/** Champs ajoutés à chaque joueur : gt (geste en cours : 'prend' ou 'pose', et son avancement), mn (saisi par des mains), rn (renversé par l'onde : temps avant qu'il se relève), no (temps passé dans le noir, de 0 à 1) */
export const joueurVu = (P, j) => (P.puits ? { gt: j.geste ? [j.geste.q, r2(1 - j.geste.t / j.geste.d)] : undefined, mn: j.mains > 0 ? 1 : undefined, rn: j.renverse > 0 ? r2(j.renverse) : undefined, no: j.noir > 0 ? r2(Math.min(1, j.noir / conf(P).mains.delai)) : undefined } : undefined);
