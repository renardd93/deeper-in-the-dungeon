// Tests du niveau 8 : les tirs de l'observatoire, les comètes et le Mangeur d'astres (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { TIR, semer, eventail } from '../server/astres.js';
import { aLombre, annoncesMangeur, avantLeBord, liensMangeur, protege, traitFigure } from '../server/mangeur.js';
import { ARENES, DT, TIRS, hyp } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.observatoire, EP = d.episodes.episodes.find(e => e.arene === 'observatoire');
const G = d.episodes.monstres.mangeur, COMETE = d.episodes.monstres.comete, PERSOS = Object.keys(d.personnages), C = AR.centre, S = Math.PI / 2;
const evs = (P, k) => P.ev.filter(e => e.k === k);
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: -S, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 400) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const secondes = s => Math.ceil(s / DT) + 1;

/** Face au Mangeur d'astres, sans planète ni attaque prévue. Le joueur est au sud du centre */
function combat({ perso = 'archer', n = 1, x = C.x, y = C.y + 160, alea = () => 0.5, furie = false } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.mobs = [];
  if (!P.boss) { P.attenteBoss = 0; P.creerBoss(P.confEpisode(), n); }
  P.spawnT = 1e9; P.aSpawner = 0;
  const b = P.boss; Object.assign(b, { x: C.x, y: C.y, furie: furie ? 1 : 0 }); figer(b);
  for (const a of P.joueurs.values()) Object.assign(a, { x, y, inv: 0, hp: a.st.pvMax, res: a.st.ressourceMax });
  P.ev.length = 0;
  return { P, b, j: P.joueurs.get('j0'), k: P.joueurs.get('j1') };
}
const figer = b => Object.assign(b, { st: 'rec', tm: 1e9, td: 1e9 });
/** Pose une planète à cet angle, sur ce rail, qui ne tire pas */
function planete(P, b, k = 'givre', a = 0, rail = 1, plus = {}) {
  const R = AR.rails[rail], q = { id: P.nid++, k, rail, R, a, w: 0, r: G.planetes.rayon, hp: 100, max: 100, st: 'tourne', t: 0, x: C.x + Math.cos(a) * R, y: C.y + Math.sin(a) * R, tir: 1e9, ph: 0, hurt: 0, ...plus };
  b.planetes.push(q); return q;
}
/** Lance cette attaque tout de suite */
const lancer = (P, b, nom) => { b.sac = [nom]; b.derniere = ''; Object.assign(b, { st: 'veille', tm: 0, td: 1 }); agir(P, 1); };
const tirs = P => P.astres.l;

test('épisode 8 : la comète attend dehors, le boss entre dès le début et pose ses planètes', () => {
  assert.equal(EP.numero, 8); assert.equal(EP.boss.id, 'mangeur');
  const P = new Partie(d, { episode: 8, alea: hasard(3) }), j = P.ajouterJoueur('j0', 'J', { perso: 'archer', niveau: 1, choix: [] }); j.lv.fait = true;
  for (let i = 0; i < 300 && !P.boss; i++) P.step(DT);
  const b = P.boss; assert.equal(b.k, 'mangeur');
  for (let i = 0; i < 300 && b.planetes.length < G.planetes.premieres; i++) P.step(DT);
  assert.equal(b.planetes.length, G.planetes.premieres); assert.ok(!b.planetes.some(q => q.k === 'lune'));      // la Lune noire attend la phase 2
  for (let i = 0; i < 60; i++) P.step(DT);
  assert.ok(tirs(P).length > 10); assert.ok(b.planetes.every(q => q.st !== 'vole'));
  for (const q of b.planetes) if (q.st === 'tourne') assert.ok(Math.abs(hyp(q.x - C.x, q.y - C.y) - AR.rails[q.rail]) < 0.1);
});

test('règle C : seul le petit cœur du joueur est touché, et un coup laisse un répit', () => {
  for (const perso of PERSOS) {
    const { P, j } = combat({ perso });
    // Il passe à côté du cœur, mais traverse le corps
    semer(P, j.x - 60, j.y + TIRS.coeur + TIRS.rayon[0] + 1, 0, 300, TIR.braise); agir(P, 15); assert.equal(j.hp, j.st.pvMax, perso); assert.ok(TIRS.coeur + TIRS.rayon[0] + 1 < j.r + TIRS.rayon[0]);
    semer(P, j.x - 60, j.y, 0, 300, TIR.braise); semer(P, j.x - 70, j.y, 0, 300, TIR.braise); semer(P, j.x - 80, j.y, 0, 300, TIR.braise);
    agir(P, 20); assert.ok(j.hp < j.st.pvMax, perso); assert.equal(evs(P, 'phit').length + evs(P, 'absorbe').length, 1, perso);      // une gerbe ne fait mal qu'une fois
  }
});

test('règle A : une esquive au dernier moment renvoie les tirs violets au boss, même protégé ; les autres couleurs passent', () => {
  for (const perso of PERSOS) for (const [couleur, rend] of [[TIR.violet, true], [TIR.givre, false]]) {
    const { P, b, j } = combat({ perso }); planete(P, b, 'givre', Math.PI); const pv = b.hp; assert.ok(protege(b));
    semer(P, j.x - 62, j.y, 0, 300, couleur); let fait = false;
    for (let i = 0; i < 90; i++) { const s = tirs(P).find(q => q.k === couleur), pres = s && hyp(s.x - j.x, s.y - j.y) < 30; agir(P, 1, { mx: 1, roll: !fait && !!pres }); fait ||= pres; }
    assert.ok(fait); assert.equal(evs(P, 'renvoi').length, rend ? 1 : 0, perso);
    if (rend) { assert.equal(evs(P, 'renvoi')[0].id, 'j0'); assert.ok(evs(P, 'bhit').some(e => e.rd), perso); assert.ok(Math.abs(pv - b.hp - j.st.degats / j.st.cadence * G.renvoi.secondes) < 0.5, `${perso} ${pv - b.hp}`); assert.equal(j.hp, j.st.pvMax); }
    else assert.equal(b.hp, pv);
  }
});

test('règle D : la charge du paladin efface les tirs devant elle, pas ceux de derrière', () => {
  const { P, j } = combat({ perso: 'paladin' }); Object.assign(j, { x: C.x - 100, y: C.y + 180 });
  for (let i = -2; i <= 2; i++) semer(P, j.x + 90, j.y + i * 9, Math.PI, 60, TIR.or);
  const derriere = semer(P, j.x - 40, j.y, Math.PI, 20, TIR.or);
  agir(P, 1, { mx: 1, roll: true, aim: 0 }); agir(P, 10, { mx: 1, aim: 0 });
  assert.deepEqual(tirs(P), [derriere]); assert.equal(j.hp, j.st.pvMax); assert.ok(evs(P, 'pare').length); assert.ok(evs(P, 'pare').every(e => e.id === 'j0'));
  // Une roulade, elle, passe au travers sans rien effacer
  const A = combat({ perso: 'archer' }), t = semer(A.P, A.j.x + 20, A.j.y, 0, 1, TIR.or); agir(A.P, 1, { mx: 1, roll: true }); agir(A.P, 4, { mx: 1 }); assert.ok(tirs(A.P).includes(t)); assert.equal(A.j.hp, A.j.st.pvMax);
});

test('ses planètes le protègent ; en briser une le découvre, accélère les autres et sème des tirs', () => {
  const { P, b } = combat(), q = planete(P, b), autre = planete(P, b, 'braise', 2);
  let pv = b.hp; P.entamer(b, 100); const protegees = pv - b.hp; assert.ok(Math.abs(protegees - 100 * G.protege) < 0.01);
  const l = liensMangeur(P); assert.equal(l.length, 2); l[0].couper(q.hp + 1); agir(P, 1);
  assert.deepEqual(b.planetes, [autre]); assert.equal(evs(P, 'astrebrise').length, 1); assert.equal(tirs(P).length, G.planetes.eclats); assert.equal(b.presse, G.planetes.presse);
  assert.ok(!protege(b)); pv = b.hp; P.entamer(b, 100); assert.ok(Math.abs(pv - b.hp - 100) < 0.01);
  agir(P, secondes(G.planetes.decouvert)); assert.ok(protege(b));      // il se recouvre tant qu'il lui en reste une
  autre.hp = 0; agir(P, 1); assert.equal(b.st, 'affame'); agir(P, secondes(G.planetes.faim)); assert.equal(b.st, 'pose');      // il a faim, puis il en repose
});

test('ce que tirent les planètes : éventail vers le joueur, anneau troué, spirale', () => {
  for (const [k, verifie] of [
    ['braise', (l, q, j) => { assert.equal(l.length, G.braise.nombre); const a = Math.atan2(j.y - q.y, j.x - q.x); assert.ok(l.every(s => Math.abs(Math.atan2(s.vy, s.vx) - a) <= G.braise.ouvert / 2 + 0.06)); }],
    ['givre', l => assert.equal(l.length, G.givre.nombre - G.givre.trou)],
    ['or', l => assert.equal(l.length, G.or.bras)],
    ['lune', l => assert.equal(l.length, 0)]]) {
    const { P, b, j } = combat(), q = planete(P, b, k, -2.4, 1, { tir: 0 }); P.step(DT); verifie(tirs(P), q, j);
  }
});

test('la Lune noire dévie les tirs sans les ralentir, et les teint en violet', () => {
  const { P, b, j } = combat({ furie: true }), q = planete(P, b, 'lune', 0, 1); Object.assign(j, { x: C.x - 200, y: C.y });
  const s = semer(P, q.x - 60, q.y - 150, Math.PI / 2, 130, TIR.givre), a0 = Math.atan2(s.vy, s.vx); for (let i = 0; i < 60; i++) P.step(DT);
  assert.equal(s.k, TIR.violet); assert.ok(Math.abs(hyp(s.vx, s.vy) - 130) < 2); assert.ok(Math.abs(Math.atan2(s.vy, s.vx) - a0) > 0.3);
});

test('lancer d\'astre : elle suit le trait annoncé, rebondit, et finit fêlée', () => {
  const { P, b, j } = combat(), q = planete(P, b, 'braise', Math.PI, 1); lancer(P, b, 'lancer'); assert.equal(b.st, 'vise');
  jusqua(P, () => b.vr); const [trait] = annoncesMangeur(P); assert.equal(trait.f, 'l'); const a = b.ja; j.x += 60;      // visée verrouillée : bouger sert à quelque chose
  jusqua(P, () => q.st === 'lance'); assert.ok(Math.abs(Math.atan2(q.vy, q.vx) - a) < 0.02); assert.ok(avantLeBord(P, q, a) > 50); j.inv = 1e9;
  jusqua(P, () => q.st === 'felee', {}, 600); assert.equal(evs(P, 'rebond').length, G.lancer.rebonds); assert.ok(q.hp <= q.max * G.lancer.reste + 0.01);
  assert.ok(hyp(q.x - C.x, q.y - C.y) < AR.ovale.a); j.inv = 0; jusqua(P, () => q.st === 'tourne', {}, secondes(G.lancer.felee + G.planetes.rentre) + 5);
});

test('la constellation : rien avant l\'embrasement, puis seuls les traits brûlent', () => {
  const { P, b, j } = combat({ alea: hasard(4) }); b.furie = 0; lancer(P, b, 'figure'); figer(b); const F = b.figure;
  const t = traitFigure(F, F.l[0]), sur = [t.x + Math.cos(t.a) * t.l / 2, t.y + Math.sin(t.a) * t.l / 2];
  const poser = () => Object.assign(j, { x: sur[0], y: sur[1], kx: 0, ky: 0 }); poser();
  jusqua(P, () => { poser(); return F.st === 'trace'; }); assert.equal(evs(P, 'piquee').length, F.pts.length); assert.equal(annoncesMangeur(P).length, F.l.length);
  const pv = j.hp; while (F.st === 'trace') { assert.equal(j.hp, pv); poser(); agir(P, 1); } poser(); agir(P, 2); assert.ok(j.hp < pv);
  jusqua(P, () => !b.figure);
  // Chaque dessin laisse de la place où se tenir
  for (let g = 1; g < 30; g++) {
    const A = combat({ alea: hasard(g) }); lancer(A.P, A.b, 'figure'); const L = A.b.figure.l.map(l => traitFigure(A.b.figure, l)); let libre = 0, total = 0;
    for (let x = -280; x <= 280; x += 14) for (let y = -280; y <= 280; y += 14) { if (hyp(x, y) > 280) continue; total++; if (!L.some(l => { const dx = C.x + x - l.x, dy = C.y + y - l.y, f = dx * Math.cos(l.a) + dy * Math.sin(l.a); return f > -20 && f < l.l + 20 && Math.abs(dx * Math.sin(l.a) - dy * Math.cos(l.a)) < 20; })) libre++; }
    assert.ok(libre / total > 0.35, `graine ${g} : ${libre / total}`);
  }
});

test('la marée : tout s\'arrête, puis tout revient vers lui et disparaît', () => {
  const { P, b, j } = combat(); j.inv = 1e9; lancer(P, b, 'maree'); jusqua(P, () => b.st === 'retient'); assert.equal(evs(P, 'vague').length, G.maree.vagues);
  const l = [...tirs(P)], p = l.map(s => [s.x, s.y]); assert.ok(l.length > 40); agir(P, 5); l.forEach((s, i) => assert.deepEqual([s.x, s.y], p[i]));
  jusqua(P, () => b.st === 'reflue'); assert.ok(l.every(s => (s.x - b.x) * s.vx + (s.y - b.y) * s.vy < 0)); figer(b); agir(P, secondes(4)); assert.equal(tirs(P).length, 0);
});
test('la marée : briser sa dernière planète pendant que tout est arrêté ne fige pas les tirs', () => {
  const { P, b, j } = combat(), q = planete(P, b); j.inv = 1e9; lancer(P, b, 'maree'); jusqua(P, () => b.st === 'retient'); q.hp = 0; agir(P, 2);
  assert.equal(P.astres.gel, false); assert.equal(b.st, 'affame'); assert.ok(tirs(P).some(s => s.vx || s.vy));
});

test('quatre mains : les jets visent où le joueur était, courir les évite', () => {
  const touche = bouge => {
    const { P, b, j } = combat({ n: 2 }); P.joueurs.get('j1').etat = 'mort'; lancer(P, b, 'mains'); jusqua(P, () => b.st === 'mains');
    for (let i = 0; i < 100; i++) { const a = Math.atan2(j.y - b.y, j.x - b.x) + Math.PI / 2; agir(P, 1, bouge ? { mx: Math.cos(a), my: Math.sin(a) } : {}); }
    return evs(P, 'phit').length;
  };
  assert.ok(touche(false) >= 2); assert.ok(touche(true) < touche(false));
});

test('pluie d\'étoiles : des cercles annoncés, puis des éclats', () => {
  const { P, b, j } = combat({ alea: hasard(8) }); lancer(P, b, 'pluie'); jusqua(P, () => b.chutes.length); const q = b.chutes[0], n = tirs(P).length;
  assert.ok(annoncesMangeur(P).some(a => a.f === 'c' && a.l === G.pluie.rayon)); assert.ok(q.t > 0.9); Object.assign(j, { x: q.x, y: q.y });
  jusqua(P, () => evs(P, 'etoile').length); assert.ok(j.hp < j.st.pvMax); assert.ok(tirs(P).length >= n + G.pluie.eclats - 1); assert.ok(tirs(P).some(s => s.k === TIR.violet));
});

test('la gueule : il aspire joueurs et tirs, son ventre est fragile, puis il mord', () => {
  const { P, b, j } = combat(); planete(P, b, 'givre', Math.PI); lancer(P, b, 'gueule'); jusqua(P, () => b.st === 'gueule');
  let pv = b.hp; P.entamer(b, 100); assert.ok(Math.abs(pv - b.hp - 100 * G.gueule.ventre) < 0.01);      // malgré ses planètes
  const d0 = hyp(j.x - b.x, j.y - b.y), s = semer(P, C.x + 200, C.y, -Math.PI / 2, 40, TIR.givre); agir(P, 30); assert.ok(hyp(j.x - b.x, j.y - b.y) < d0 - 20); assert.ok(s.vx < 0);
  // On peut lui échapper en courant
  const avant = hyp(j.x - b.x, j.y - b.y); agir(P, 20, { my: 1 }); assert.ok(hyp(j.x - b.x, j.y - b.y) > avant);
  jusqua(P, () => b.st === 'mord'); Object.assign(j, { x: b.x, y: b.y + G.gueule.rayon - 20, inv: 0, hp: j.st.pvMax }); const [a] = annoncesMangeur(P); assert.equal(a.l, G.gueule.rayon);
  jusqua(P, () => evs(P, 'mord').length); assert.ok(j.hp < j.st.pvMax); pv = b.hp; P.entamer(b, 100); assert.ok(pv - b.hp < 20);
});

test('la ceinture : toujours un passage, et chaque rocher se casse', () => {
  for (let g = 1; g < 20; g++) {
    const { P, b } = combat({ alea: hasard(g) }); lancer(P, b, 'ceinture'); const n = [0, 1].map(i => b.ceinture.l.filter(o => o.n === i).length);
    n.forEach((v, i) => assert.ok(v <= G.ceinture.anneaux[i].nombre - G.ceinture.anneaux[i].trou && v > 0, `graine ${g}`));
  }
  const { P, b, j } = combat(); lancer(P, b, 'ceinture'); assert.equal(liensMangeur(P).length, 0); jusqua(P, () => b.ceinture.t <= 0); figer(b);
  const n = b.ceinture.l.length, o = b.ceinture.l[0]; Object.assign(j, { x: o.x, y: o.y, inv: 0 }); agir(P, 1); assert.ok(j.hp < j.st.pvMax);
  liensMangeur(P).find(l => l.cle === 'roc' + o.i).couper(1e6); agir(P, 1); assert.equal(b.ceinture.l.length, n - 1); assert.ok(evs(P, 'eclate').some(e => e.q === 'roc'));
  j.inv = 1e9; jusqua(P, () => !b.ceinture, {}, secondes(G.ceinture.duree + 2));
});

/** Un trou noir ouvert à cet angle, qui ne se refermera pas tout seul */
const trouNoir = (P, b, a = S, plus = {}) => b.trou = { a, x: C.x + Math.cos(a) * G.trou.orbite, y: C.y + Math.sin(a) * G.trou.orbite, w: 0, r: G.trou.rayon, portee: G.trou.portee, ouvert: true, t: 1e9, age: 9, ...plus };
test('le trou noir : il s\'ouvre loin des joueurs, sans danger pendant l\'annonce, tourne, puis se referme', () => {
  for (const furie of [false, true]) assert.ok((furie ? G.furie.attaques : G.attaques).includes('trou'));
  const { P, b, j } = combat({ alea: hasard(4) }); j.inv = 1e9; lancer(P, b, 'trou'); const T = b.trou; assert.ok(T && !T.ouvert); assert.equal(evs(P, 'trou').length, 1);
  assert.ok(hyp(T.x - j.x, T.y - j.y) > G.trou.orbite); assert.ok(annoncesMangeur(P).some(z => z.id === 'trou' && z.f === 'c'));
  // Rien tant qu'il n'est pas ouvert
  Object.assign(j, { x: T.x + 30, y: T.y, kx: 0, ky: 0 }); agir(P, 10); assert.equal(j.etat, 'ok'); assert.equal(j.kx, 0); Object.assign(j, { x: C.x, y: C.y + 60 });
  jusqua(P, () => T.ouvert); assert.equal(evs(P, 'trououvert').length, 1); figer(b); const a = T.a;
  agir(P, 30); assert.ok(Math.abs(Math.abs(T.a - a) - G.trou.vitesse / G.trou.orbite) < 0.01); assert.ok(Math.abs(hyp(T.x - C.x, T.y - C.y) - G.trou.orbite) < 0.1);
  // On ne peut ni le viser ni le briser ; un seul à la fois ; c'est lui qui le referme
  assert.equal(liensMangeur(P).length, 0); b.sac = ['trou', 'pluie']; b.derniere = ''; Object.assign(b, { st: 'veille', tm: 0, td: 1 }); agir(P, 1); assert.equal(b.st, 'pluie'); figer(b);
  T.t = 0.1; agir(P, 5); assert.equal(b.trou, null); assert.equal(evs(P, 'trouferme').length, 1);
});
test('le trou noir : il attire un peu, et absorbe ceux qui le touchent, sans relève possible', () => {
  for (const perso of PERSOS) {
    const { P, b, j, k } = combat({ perso, n: 2 }), T = trouNoir(P, b); k.x = C.x; k.y = C.y - 100;
    Object.assign(j, { x: T.x + T.r + G.trou.portee + 20, y: T.y }); agir(P, 20); assert.equal(j.kx, 0, perso);
    // Tout près, il dérive lentement, et marcher suffit pour s'en éloigner
    Object.assign(j, { x: T.x + T.r + 45, y: T.y, kx: 0, ky: 0 }); const x = j.x; agir(P, 20); assert.ok(j.x < x - 3 && j.x > x - 30, perso + ' ' + (x - j.x)); assert.equal(j.etat, 'ok');
    agir(P, 20, { mx: 1 }); assert.ok(j.x > x + 20, perso);
    // Ni la vie, ni la protection d'un coup précédent, ni la roulade ne le sauvent
    Object.assign(j, { x: T.x + T.r + TIRS.coeur - 1, y: T.y, kx: 0, ky: 0, inv: 5 }); agir(P, 1); assert.equal(j.etat, 'mort', perso); assert.equal(evs(P, 'trouavale').length, 1); assert.equal(evs(P, 'pdown').length, 0);
    Object.assign(k, { x: j.x + 60, y: j.y }); T.portee = 0; for (let i = 0; i < 120; i++) agir(P, 1, { rel: true }, 'j1'); assert.equal(j.etat, 'mort', perso);
  }
  const { P, b, j } = combat(), T = trouNoir(P, b); Object.assign(j, { x: T.x + T.r + 40, y: T.y }); agir(P, 8, { roll: true, mx: -1, aim: Math.PI }); assert.equal(j.etat, 'mort');
});
test('le trou noir : il avale tous les projectiles et grossit ; on peut s\'abriter derrière', () => {
  const { P, b, j } = combat(), T = trouNoir(P, b, S, { portee: 0 }); Object.assign(j, { x: T.x, y: T.y + 60 });
  for (const k of [TIR.braise, TIR.givre, TIR.violet, TIR.rendu]) { const n = T.r; semer(P, T.x, T.y - 120, S, 300, k).own = 'j0'; if (k === TIR.rendu) { tirs(P)[0].y = T.y + 50; } agir(P, 20); assert.equal(tirs(P).length, 0, 'couleur ' + k); assert.ok(T.r > n); }
  assert.equal(j.hp, j.st.pvMax);
  // Sans lui, le même tir touche
  b.trou = null; semer(P, T.x, T.y - 120, S, 300, TIR.braise); agir(P, 25); assert.ok(j.hp < j.st.pvMax);
  // Les flèches des joueurs aussi, et il ne dépasse jamais sa taille maximale
  const A = combat({ perso: 'archer' }), U = trouNoir(A.P, A.b, S, { portee: 0 }); Object.assign(A.j, { x: U.x, y: U.y + 70 }); const hp = A.b.hp;
  for (let i = 0; i < 40; i++) agir(A.P, 1, { fire: true, aim: -S }); assert.equal(A.b.hp, hp); assert.ok(U.r > G.trou.rayon);
  for (let i = 0; i < 200; i++) semer(A.P, U.x, U.y, 0, 1, TIR.braise); agir(A.P, 2); assert.equal(U.r, G.trou.rayonMax);
  // Son ombre arrête aussi le rayon de l'alignement, pendant lequel il ne bouge ni ne se referme
  const B = combat({ furie: true }), V = trouNoir(B.P, B.b, 0, { w: 0.2 }); assert.ok(aLombre(B.b, V.x + V.r + 20, V.y)); assert.ok(!aLombre(B.b, V.x - V.r - 20, V.y));
  planete(B.P, B.b, 'givre', S, 1); lancer(B.P, B.b, 'aligne'); V.t = 0.1; const a = V.a; B.j.inv = 1e9; agir(B.P, 20); assert.equal(B.b.trou, V); assert.equal(V.a, a);
});
test('le trou noir se referme quand il change de phase, et devient une supernova', () => {
  for (const [seuil, st] of [[G.furie.seuil, 'cri'], [G.nova.seuil, 'avaleTout']]) { const { P, b, j } = combat({ furie: st !== 'cri' }); j.inv = 1e9; trouNoir(P, b); b.nu = 1e9; b.hp = b.max * seuil - 1; agir(P, 1); assert.equal(b.st, st); assert.equal(b.trou, null); }
});

test('l\'alignement : un tour complet, seule l\'ombre d\'une planète protège', () => {
  for (const cache of [true, false]) {
    const { P, b, j } = combat({ furie: true }), q = planete(P, b, 'givre', S, 1); Object.assign(j, { x: C.x + (cache ? 0 : 150), y: C.y + (cache ? q.R + 60 : 150) }); lancer(P, b, 'aligne'); assert.equal(b.st, 'aligne'); assert.equal(annoncesMangeur(P)[0].f, 's'); agir(P, 30); assert.equal(aLombre(b, j.x, j.y), cache);
    jusqua(P, () => b.st === 'rayon'); agir(P, secondes(G.aligne.duree)); assert.equal(j.hp < j.st.pvMax, !cache); assert.equal(b.rayon, null); assert.equal(b.calme, false);
  }
  const { P, b } = combat(); planete(P, b); for (let i = 0; i < 40; i++) { lancer(P, b, 'aligne'); assert.notEqual(b.st, 'aligne'); }      // jamais avant la phase 2
  // Il perd sa dernière planète pendant le rayon : plus de rayon, et il a faim
  const A = combat({ furie: true }), q = planete(A.P, A.b, 'givre', S, 1); lancer(A.P, A.b, 'aligne'); jusqua(A.P, () => A.b.st === 'rayon'); q.hp = 0; agir(A.P, 3); assert.equal(A.b.st, 'affame'); assert.equal(A.b.rayon, null);
});

test('phase 2 puis supernova : rien ne l\'achève avant, puis il s\'effondre', () => {
  const { P, b, j } = combat(); j.inv = 1e9; b.hp = b.max * G.furie.seuil - 1; agir(P, 1); assert.equal(b.st, 'cri'); assert.equal(evs(P, 'furie').length, 1);
  jusqua(P, () => b.planetes.length === G.planetes.nombre, {}, 300); assert.equal(b.planetes.filter(q => q.k === 'lune').length, 1);
  figer(b); b.nu = 1e9; P.entamer(b, 1e6); assert.equal(b.hp, b.max * G.nova.seuil); assert.notEqual(P.phase, 'victoire');
  agir(P, 1); assert.equal(b.st, 'avaleTout'); jusqua(P, () => b.st === 'nova'); assert.equal(b.planetes.length, 0);
  const pv = b.hp; P.entamer(b, 500); assert.equal(b.hp, pv); agir(P, 60); assert.ok(tirs(P).length > 40);
  // Un violet renvoyé l'épuise plus vite
  const t = b.nova.t; Object.assign(semer(P, b.x + 60, b.y, Math.PI, 500, TIR.rendu) || {}, { own: 'j0' }); agir(P, 6); assert.ok(t - b.nova.t > 6 * DT + G.renvoi.nova * 0.9);
  jusqua(P, () => b.st === 'effondre', {}, secondes(G.nova.duree)); assert.equal(tirs(P).length, 0); P.entamer(b, 1e6); assert.ok(b.hp <= 0);
});
test('épuisé trop longtemps, il se rallume', () => {
  const { P, b, j } = combat(); j.inv = 1e9; b.novaFaite = true; b.hp = b.max * 0.1; b.furie = 1; Object.assign(b, { st: 'epuise', tm: 0.2, td: 1 }); agir(P, 10); assert.equal(b.st, 'nova'); jusqua(P, () => b.st === 'effondre', {}, secondes(G.nova.duree));
});

test('les comètes tournent hors de la salle, tirent des violets, et se tuent', () => {
  const { P, j } = combat({ alea: hasard(2) }); P.spawn?.('comete'); let m = P.mobs[0];
  if (!m) { P.spawnT = 0; jusqua(P, () => P.mobs.length); m = P.mobs[0]; } P.spawnT = 1e9;
  j.inv = 1e9; jusqua(P, () => evs(P, 'cometetir').length, {}, 600); assert.ok(Math.abs(hyp(m.x - C.x, m.y - C.y) - AR.ovale.a - COMETE.orbite) < 5); assert.ok(tirs(P).some(s => s.k === TIR.violet));
  const a = Math.atan2(m.y - C.y, m.x - C.x); agir(P, 60); assert.ok(Math.abs(Math.atan2(m.y - C.y, m.x - C.x) - a) > 0.1);
  // Une flèche la touche par-dessus le vide
  const A = combat({ perso: 'archer' }); A.P.mobs = [m]; m.orb = null; m.fige = 0; Object.assign(m, { x: C.x, y: C.y + AR.ovale.a + COMETE.orbite, hp: 1, cd: 99 }); Object.assign(A.j, { x: C.x, y: C.y + AR.ovale.a - 130 }); A.b.x = C.x;
  for (let i = 0; i < 60 && A.P.mobs.length; i++) agir(A.P, 1, { fire: true, aim: Math.atan2(m.y - A.j.y, m.x - A.j.x) }); assert.equal(A.P.mobs.length, 0);
});

test('le navigateur suit les mêmes tirs que le serveur', async () => {
  const source = readFileSync(new URL('../client/js/tirs.js', import.meta.url), 'utf8').replace("'/shared/arene.js'", JSON.stringify(new URL('../shared/arene.js', import.meta.url).href));
  const { Tirs } = await import('data:text/javascript,' + encodeURIComponent(source)), vus = new Tirs();
  const P = new Partie(d, { episode: 8, alea: hasard(11) }); for (const [i, p] of ['archer', 'paladin'].entries()) { const j = P.ajouterJoueur('j' + i, 'J', { perso: p, niveau: 1, choix: [] }); j.lv.fait = true; j.st.pvMax = j.hp = 1e7; }
  let pire = 0, compares = 0, max = 0;
  for (let i = 0; i < 90 * 30; i++) {
    if (P.boss && !P.boss.furie && i > 40 * 30) P.boss.hp = P.boss.max * G.furie.seuil - 1;
    P.step(DT); P.ev.length = 0; for (const j of P.joueurs.values()) j.hp = j.st.pvMax;
    const e = JSON.parse(JSON.stringify(P.instantane())); vus.recevoir(e.ax, e.h); const l = vus.avancer(e.h, DT); max = Math.max(max, tirs(P).length);
    for (const s of tirs(P)) { const q = vus.l.get(s.id); if (!q && hyp(s.x - C.x, s.y - C.y) > AR.ovale.a + AR.ciel - 3) continue; assert.ok(q, `tir ${s.id} inconnu`); if (s.courbe || s.tire) continue; pire = Math.max(pire, hyp(q.px - q.ex - s.x, q.py - q.ey - s.y)); compares++; }
    assert.ok(l.length <= tirs(P).length + 8, `${l.length} affichés pour ${tirs(P).length}`);
  }
  assert.ok(compares > 20000 && max > 80, `${compares} ${max}`); assert.ok(pire < 3, `écart de ${pire} px`);
});

test('l\'état envoyé reste léger', () => {
  const P = new Partie(d, { episode: 8, alea: hasard(6) }); for (let i = 0; i < 4; i++) { const j = P.ajouterJoueur('j' + i, 'J', { perso: PERSOS[i], niveau: 1, choix: [] }); j.lv.fait = true; }
  let n = 0, total = 0; for (let i = 0; i < 40 * 30; i++) { P.step(DT); P.ev.length = 0; for (const j of P.joueurs.values()) j.hp = j.st.pvMax; total += JSON.stringify(P.instantane()).length; n++; }
  assert.ok(total / n < 4200, `${total / n} octets`);
});
