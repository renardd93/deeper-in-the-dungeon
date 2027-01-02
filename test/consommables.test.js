// Tests des consommables à effet particulier : luciole, hâte, sablier, miroir, grappin, hydromel, bannière et diablotin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { lancerTrait } from '../server/gladiateurs.js';
import { saisir } from '../server/crypte.js';
import { semer, TIR } from '../server/astres.js';
import { COPIES } from '../server/copies.js';
import { rattraper } from '../server/bots.js';
import { DT, hyp, horsMurs, dansPilier } from '../shared/arene.js';
import { sousPied } from '../server/puits.js';

const d = chargerDonnees(), M = d.episodes.monstres, numeroDe = arene => d.episodes.episodes.find(e => e.arene === arene).numero;
const E = Object.fromEntries(d.levelup.objets.filter(o => o.type === 'consommable').map(o => [o.id, o.effet]));
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pres = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

/** Un épisode commencé sans monstre, avec ces joueurs : [personnage, objets de l'inventaire] */
function partie(l, { arene = 'arene_ep1', boss = false } = {}) {
  const P = new Partie(d, { episode: numeroDe(arene), alea: hasard(3) });
  const js = l.map(([perso, ...choix], i) => P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix }));
  for (const j of js) { j.lv.fait = true; }
  P.step(DT); assert.equal(P.phase, 'entree');
  P.aSpawner = 0; P.attenteBoss = 1e9; P.spawnT = 1e9; if (P.eau) P.eau.t = 1e9;
  if (boss) { P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; P.stepBoss = () => {}; }      // il ne fait rien : chaque test lance ce dont il a besoin
  for (const j of js) { j.inv = 0; j.hp = j.st.pvMax; }
  P.ev.length = 0;
  return { P, js, j: js[0] };
}
let seq = 0;
const entree = o => ({ seq: ++seq, mx: 0, my: 0, aim: 0, fire: false, roll: false, pw: [], use: -1, rel: false, ax: 0, ay: 0, ...o });
const pas = (P, j, o = {}, n = 1) => { for (let i = 0; i < n; i++) { if (j) P.entree(j.id, entree(o)); P.step(DT); } };
const utiliser = (P, j, i = 0, o = {}) => pas(P, j, { use: i, ...o });
const evs = (P, k) => P.ev.filter(e => e.k === k);
const etatInv = (P, j, i = 0) => P.perso(j.id).inv[i][1];

// ---------- récompenses ----------
test('les objets réservés ne sont proposés qu\'à leur personnage', () => {
  const reserves = { parchemin_diablotin: 'mage', fleche_grappin: 'archer', hydromel_enrage: 'barbare', banniere_sacree: 'paladin' };
  for (const [id, perso] of Object.entries(reserves)) assert.equal(d.objetsParId[id].perso, perso);
  for (const perso of Object.keys(d.personnages)) {
    const P = new Partie(d, { alea: hasard(8) }), j = P.ajouterJoueur('a', 'A', { perso, niveau: 1, choix: [] }), vus = new Set();
    for (let i = 0; i < 400; i++) { P.genererNiveau(j); j.lv.choix.forEach(c => vus.add(c)); }
    for (const [id, p] of Object.entries(reserves)) assert.equal(vus.has(id), p === perso, `${id} pour ${perso}`);
    for (const id of ['luciole', 'potion_hate', 'sablier_fele', 'miroir_poche']) assert.ok(vus.has(id), id);
  }
});

// ---------- luciole ----------
test('luciole : seul et à terre, il renaît après son délai avec ses PV, une seule fois', () => {
  const { P, j } = partie([['archer', 'luciole']]), c = E.luciole.renaissance;
  utiliser(P, j);
  assert.equal(etatInv(P, j), 0, 'sa touche ne la gaspille pas'); assert.equal(evs(P, 'rate').length, 1);
  P.blesserJoueur(j, 1e4, 0, 0); assert.equal(j.etat, 'aterre');
  pas(P, null, {}, 1); assert.equal(P.phase, 'entree', 'le groupe n\'a pas perdu');
  const vu = P.instantane().j[0]; assert.ok(vu.lu > 0 && vu.lu <= c.delai);
  pas(P, null, {}, Math.round(c.delai * 30) - 3); assert.equal(j.etat, 'aterre');
  pas(P, null, {}, 3); assert.equal(j.etat, 'ok'); pres(j.hp, j.st.pvMax * c.pv); assert.ok(j.inv > 1);
  assert.equal(etatInv(P, j), 1); assert.equal(evs(P, 'releve').length, 1);
  j.inv = 0; P.blesserJoueur(j, 1e4, 0, 0); pas(P); assert.equal(P.phase, 'echec', 'elle n\'a servi qu\'une fois');
});
test('luciole : intacte si un allié le relève avant, sans effet sur une mort sur le coup', () => {
  const { P, js: [a, b] } = partie([['archer', 'luciole'], ['mage']]);
  Object.assign(b, { x: a.x + 20, y: a.y }); P.blesserJoueur(a, 1e4, 0, 0); a.relev = d.episodes.regles.tempsRelever;
  pas(P, b, { rel: true }, 2); assert.equal(a.etat, 'ok'); assert.equal(etatInv(P, a), 0);
  P.perir(a); pas(P, null, {}, 90); assert.equal(a.etat, 'mort'); assert.equal(etatInv(P, a), 0, 'pas dépensée');
  P.perir(b); pas(P); assert.equal(P.phase, 'echec');
});
test('luciole : au puits, il renaît sur un sol ferme', () => {
  const { P, j } = partie([['archer', 'luciole']], { arene: 'puits' });
  const z = P.arene.trous[0]; Object.assign(j, { x: z.x, y: z.y }); P.blesserJoueur(j, 1e4, 0, 0);
  pas(P, null, {}, E.luciole.renaissance.delai * 30 + 2); assert.equal(j.etat, 'ok'); assert.equal(sousPied(P, j.x, j.y), null);
});

// ---------- hâte ----------
test('potion de hâte : plus vite de la valeur annoncée, le temps annoncé', () => {
  const { P, j } = partie([['archer', 'potion_hate']]), c = E.potion_hate, v = j.st.vitesse;
  utiliser(P, j); assert.equal(j.st.vitesse, v + c.vitesseBoost); assert.equal(P.perso(j.id).st.v, v + c.vitesseBoost); assert.equal(P.instantane().j[0].ha, 1);
  const x = j.x; pas(P, j, { mx: 1 }, 15); pres(j.x - x, (v + c.vitesseBoost) / 2, 0.5);
  pas(P, null, {}, Math.round(c.duree * 30) - 17); assert.equal(j.st.vitesse, v + c.vitesseBoost);
  pas(P, null, {}, 3); assert.equal(j.st.vitesse, v);
});

// ---------- sablier ----------
test('sablier : il retrouve la place et les PV d\'il y a quelques secondes', () => {
  const { P, j } = partie([['archer', 'sablier_fele']]), c = E.sablier_fele.retour;
  const traces = [];
  for (let i = 0; i < (c.duree + 2) * 30; i++) { pas(P, j, { mx: i % 40 < 20 ? 1 : -1, my: i < 60 ? 1 : 0 }); traces.push([j.x, j.y, j.hp]); if (i % 30 === 10) { j.inv = 0; P.blesserJoueur(j, 9, j.x, j.y); } }
  const [x, y, hp] = traces.at(-c.duree * 30 - 1), avant = j.hp;
  utiliser(P, j); pres(j.x, x, 8); pres(j.y, y, 8); pres(j.hp, hp, 10); assert.ok(j.hp > avant);
  assert.equal(P.instantane().j[0].sa, 1); assert.ok(hyp(j.vx, j.vy) < 400, 'un retour n\'est pas de la vitesse'); assert.equal(etatInv(P, j), 1);
});
test('sablier : il libère d\'une prise, mais pas d\'une chaîne au billot', () => {
  const { P, j } = partie([['archer', 'sablier_fele']], { arene: 'crypte', boss: true });
  pas(P, j, {}, 30); saisir(P, j, 'test', {}, { duree: 9, debat: 9, degatsParSeconde: 0, repit: 1 }, 1); assert.ok(j.prise);
  j.lien = { x: j.x, y: j.y, l: 50, hp: 1, max: 1 }; P.utiliser(j, 0); assert.ok(j.prise); assert.equal(etatInv(P, j), 0);
  j.lien = null; P.utiliser(j, 0); assert.equal(j.prise, null); assert.equal(etatInv(P, j), 1);
});
test('sablier : jamais dans une colonne, un trou ou le trou noir', () => {
  const { P, j } = partie([['archer', 'sablier_fele']]); pas(P, j, {}, 5);
  const q = P.arene.piliers[0]; for (const m of j.memoire) { m.x = q.x + 2; m.y = q.y; }
  utiliser(P, j); assert.ok(!dansPilier(j.x, j.y, P.arene));
  const o = partie([['archer', 'sablier_fele']], { arene: 'observatoire', boss: true }), T = { a: 0, w: 0, x: 620, y: 280, r: 40, portee: 100, ouvert: true, t: 99, age: 0 };
  pas(o.P, o.j, {}, 5); o.P.boss.trou = T; for (const m of o.j.memoire) { m.x = T.x; m.y = T.y; }
  o.P.utiliser(o.j, 0, {}); assert.ok(hyp(o.j.x - T.x, o.j.y - T.y) > T.r + 20); assert.ok(!horsMurs(o.j.x, o.j.y, o.P.arene, 0));
});

// ---------- miroir ----------
const renvoi = (P, j, n = 90) => { const hp = P.boss.hp, v = j.hp; for (let i = 0; i < n && P.boss.hp === hp; i++) pas(P); return [hp - P.boss.hp, v - j.hp]; };
test('miroir : armé jusqu\'au premier projectile ennemi, qui repart vers son tireur sans blesser', () => {
  const { P, js: [j, a] } = partie([['archer', 'miroir_poche', 'miroir_poche'], ['mage']], { arene: 'amphitheatre', boss: true }), c = E.miroir_poche.miroir;
  Object.assign(P.boss, { x: 480, y: 120 }); Object.assign(j, { x: 480, y: 300 }); Object.assign(a, { x: 540, y: 300 });
  utiliser(P, j); assert.equal(etatInv(P, j), 2); utiliser(P, j, 1); assert.equal(etatInv(P, j, 1), 0, 'un seul miroir armé à la fois');
  P.tirer(a, Math.PI); pas(P, null, {}, 15); assert.ok(j.hp < j.st.pvMax, 'le tir ami le blesse'); assert.equal(etatInv(P, j), 2, 'et ne déclenche pas le miroir');
  j.hp = j.st.pvMax; j.inv = 0;
  lancerTrait(P, 'fleche', { x: j.x, y: j.y - 90 }, Math.PI / 2, 0, M.centaure.arc.trait, 1); P.traits.at(-1).de = P.boss; assert.ok(P.estBoss(P.traits[0].de));
  const [boss, moi] = renvoi(P, j); pres(boss, j.st.degats / j.st.cadence * c.secondes, 0.5); assert.equal(moi, 0); assert.equal(etatInv(P, j), 1); assert.equal(evs(P, 'renvoi').length, 1);
});
test('miroir : un filet revient sur son gladiateur', () => {
  const { P, j } = partie([['archer', 'miroir_poche']], { arene: 'amphitheatre', boss: true });
  Object.assign(P.boss, { x: 480, y: 120 }); Object.assign(j, { x: 480, y: 300 }); utiliser(P, j);
  P.ajouterMob('retiaire', 600, 300, 1); const m = P.mobs[0]; m.hp = 500; m.hurt = 1e9; const hp = m.hp;
  lancerTrait(P, 'filet', { x: j.x + 90, y: j.y }, Math.PI, 0, M.retiaire.gestes.filet.trait, 1); P.traits.at(-1).de = m;
  for (let i = 0; i < 60 && m.hp === hp; i++) { m.cd = 9; m.geste = 0; pas(P); } assert.ok(m.hp < hp); assert.ok(!(j.imm > 0), 'pas pris dans le filet');
});
test('miroir : toile, encre et tirs de l\'observatoire', () => {
  for (const arene of ['nid', 'crypte', 'observatoire']) {
    const { P, j } = partie([['archer', 'miroir_poche']], { arene, boss: true }), b = P.boss;
    b.z = 0; b.planetes?.splice(0); Object.assign(j, { x: b.x - 160, y: b.y + 30 }); j.inv = 0; utiliser(P, j); j.inv = 0;
    if (arene === 'nid') P.jets.push({ id: 99, x: j.x - 60, y: j.y, vx: 300, vy: 0, ang: 0, salve: 0, mult: 1 });
    else if (arene === 'crypte') P.encres.push({ id: 99, x: j.x - 60, y: j.y, vx: 300, vy: 0, t: 2, mult: 1 });
    else semer(P, j.x - 60, j.y, 0, 200, TIR.braise);
    const [boss, moi] = renvoi(P, j); assert.ok(boss > 0, `${arene} : le boss est touché`); assert.equal(moi, 0, arene); assert.equal(evs(P, 'renvoi').length, 1, arene); assert.equal(etatInv(P, j), 1);
    if (arene !== 'observatoire') pres(boss, j.st.degats / j.st.cadence * E.miroir_poche.miroir.secondes, 0.5);
    assert.equal(P.jets.length + P.encres.length, 0);
  }
});

test('miroir : la hache du centaure, lancée pour de vrai, repart aussitôt', () => {
  const { P, j } = partie([['archer', 'miroir_poche']], { arene: 'amphitheatre', boss: true }), b = P.boss; delete P.stepBoss;
  Object.assign(b, { x: 480, y: 150, st: 'arme', tm: 0.01, td: 0.5, vise: Math.PI / 2, cible: j.id }); Object.assign(j, { x: 480, y: 420 }); P.utiliser(j, 0);
  for (let i = 0; i < 90 && !evs(P, 'renvoi').length; i++) { j.inv = 0; pas(P, j); }
  assert.equal(evs(P, 'renvoi').length, 1); const h = P.traits.find(a => a.k === 'hache'); assert.ok(!h || h.retour); assert.equal(j.hp, j.st.pvMax); assert.ok(P.renvoyes.length === 1);
});
test('miroir : un pouvoir copié qui traverse tout s\'arrête aussi', () => {
  const { P, j } = partie([['archer', 'miroir_poche'], ['mage']], { arene: 'bibliotheque', boss: true }), b = P.boss, c = M.archiviste.pouvoirs.fleche_percante;
  Object.assign(b, { x: 480, y: 280, z: 0, face: Math.PI, st: 'flotte' }); Object.assign(j, { x: 330, y: 280 }); P.utiliser(j, 0);
  COPIES.fleche_percante.jeter(P, b, c, { p: 'fleche_percante', de: j.id, v: {} }); const hp = b.hp;
  for (let i = 0; i < 60 && b.hp === hp; i++) pas(P); assert.ok(b.hp < hp); assert.equal(j.hp, j.st.pvMax); assert.equal(P.traits.length, 0);
});

// ---------- grappin ----------
test('grappin : il file vers le point visé, intouchable, et s\'arrête avant les murs', () => {
  const { P, j } = partie([['archer', 'fleche_grappin', 'fleche_grappin', 'fleche_grappin']]), c = E.fleche_grappin.grappin;
  Object.assign(j, { x: 480, y: 280 }); utiliser(P, j, 0, { ax: 680, ay: 300 }); j.x = 480; j.y = 280;
  assert.ok(j.inv > 0); let n = 0; while (j.charge > 0 && n++ < 40) pas(P, j); pres(j.x, 680, 1.5); pres(j.y, 300, 1.5);
  Object.assign(j, { x: 860, y: 280 }); utiliser(P, j, 1, { ax: 900, ay: 280 }); assert.equal(etatInv(P, j, 1), 0, 'trop près du mur : il le garde');
  Object.assign(j, { x: 480, y: 280 }); utiliser(P, j, 2, { ax: 480, ay: -900 }); n = 0; while (j.charge > 0 && n++ < 40) pas(P, j);
  assert.ok(j.y >= P.arene.murs.y0 + j.r - 0.1 && 280 - j.y <= c.portee + 31);
});
test('grappin : il ramène l\'allié à terre qu\'on vise', () => {
  const { P, js: [j, a] } = partie([['archer', 'fleche_grappin'], ['mage']]);
  Object.assign(j, { x: 480, y: 280 }); Object.assign(a, { x: 700, y: 290 }); P.blesserJoueur(a, 1e4, 0, 0);
  utiliser(P, j, 0, { ax: 690, ay: 300 }); assert.equal(etatInv(P, j), 1); const x = j.x;
  pas(P, j, {}, 40); assert.ok(hyp(a.x - j.x, a.y - j.y) < d.episodes.regles.porteeRelever + a.r); assert.equal(j.x, x, 'lui ne bouge pas'); assert.equal(a.etat, 'aterre');
});
test('grappin : au puits, jamais au-dessus du vide', () => {
  const { P, j } = partie([['archer', 'fleche_grappin']], { arene: 'puits' });
  for (const z of P.arene.trous) for (let k = 0; k < 8; k++) {
    const ang = k * Math.PI / 4, x = z.x + Math.cos(ang) * (z.r + 130), y = z.y + Math.sin(ang) * (z.r + 130);
    if (horsMurs(x, y, P.arene, 14) || sousPied(P, x, y, -12)) continue;
    j.conso.clear(); Object.assign(j, { x, y, charge: 0, imm: 0, roll: 0, etat: 'ok', tombe: null, hp: j.st.pvMax }); P.utiliser(j, 0, { ax: z.x, ay: z.y });
    for (let i = 0; i < 20 && j.charge > 0; i++) pas(P, j); pas(P, j); assert.ok(!j.tombe && j.etat === 'ok', `trou ${z.x}, ${z.y}`);
  }
});

// ---------- hydromel ----------
test('hydromel : jamais sous 1 PV, puis étourdi sans pouvoir rien faire', () => {
  const { P, j } = partie([['barbare', 'hydromel_enrage', 'potion_soin']]), c = E.hydromel_enrage;
  utiliser(P, j); for (let i = 0; i < 3; i++) { j.inv = 0; P.blesserJoueur(j, 1e4, 0, 0); pas(P); assert.equal(j.etat, 'ok'); assert.ok(j.hp >= 1 && j.hp < 2); }
  assert.ok(evs(P, 'tientbon').length >= 1); assert.ok(P.instantane().j[0].ic > 0);
  pas(P, null, {}, Math.round(c.duree * 30) - 4); pas(P, null, {}, 2); assert.ok(j.etourdi > 0); assert.ok(P.instantane().j[0].et > 0);
  j.kx = j.ky = 0; const { x, y } = j; P.ev.length = 0;
  pas(P, j, { mx: 1, fire: true, roll: true, pw: [true], use: 1 }, 10); assert.deepEqual([j.x, j.y], [x, y]); assert.equal(etatInv(P, j, 1), 0); assert.equal(P.ev.filter(e => ['coup', 'roll', 'pouvoir', 'conso'].includes(e.k)).length, 0);
  pas(P, null, {}, Math.round(c.increvable.etourdi * 30)); pas(P, j, { mx: 1 }, 5); assert.ok(j.x > x);
  j.inv = 0; P.blesserJoueur(j, 1e4, 0, 0); assert.equal(j.etat, 'aterre');
});
test('hydromel : le trou noir et la lame tuent quand même', () => {
  const { P, j } = partie([['barbare', 'hydromel_enrage']]); utiliser(P, j); P.perir(j); assert.equal(j.etat, 'mort');
});

// ---------- bannière ----------
test('bannière : réduit les dégâts de tous ceux qui sont autour, le temps annoncé, sans se cumuler', () => {
  const { P, js: [j, a] } = partie([['paladin', 'banniere_sacree', 'banniere_sacree'], ['mage']]), c = E.banniere_sacree.banniere;
  Object.assign(a, { x: j.x + 60, y: j.y }); const mesure = o => { o.inv = 0; o.roll = 0; o.hp = o.st.pvMax; o.kx = o.ky = 0; P.blesserJoueur(o, 20, 0, 0); o.kx = o.ky = 0; return o.st.pvMax - o.hp; };
  P.stepAura(); const nu = mesure(a), moi = mesure(j);
  utiliser(P, j); utiliser(P, j, 1); pres(mesure(a), nu * (1 - c.reduction), 0.05); pres(mesure(j), moi * (1 - c.reduction), 0.05);
  const z = P.instantane().z.find(z => z.k === 'd'); assert.ok(z.t > c.duree - 0.2 && z.r === c.rayon);
  const loin = { ...a }; a.x = j.x + c.rayon + 10; P.stepAura(); const nu2 = mesure(a); assert.ok(nu2 >= nu * 0.99, 'dehors, rien'); a.x = loin.x;
  pas(P, null, {}, c.duree * 30 + 3); assert.equal(P.zones.length, 0); P.stepAura(); pres(mesure(a), nu, 0.05);
});

// ---------- diablotin ----------
test('diablotin : il tire sur l\'ennemi le plus proche, jamais sur les joueurs, et disparaît avec l\'épisode', () => {
  const { P, js: [j, a] } = partie([['mage', 'parchemin_diablotin'], ['archer']]), c = E.parchemin_diablotin.diablotin;
  Object.assign(j, { x: 480, y: 300 }); utiliser(P, j); const f = P.familiers[0]; assert.equal(f.hp, c.pv); assert.equal(P.instantane().di.length, 1);
  Object.assign(a, { x: 560, y: 300 });
  P.ajouterMob('squelette', 640, 300, 1); P.ajouterMob('squelette', 300, 460, 1); const [m, loin] = P.mobs; m.hp = loin.hp = 500;
  for (let i = 0; i < 90; i++) { m.x = 640; m.y = 300; loin.x = 300; loin.y = 460; m.cd = loin.cd = 9; pas(P); }
  const nb = (500 - m.hp) / c.degats; assert.ok(nb >= 3 && nb <= 3 / c.cadence + 1, `${nb} tirs au but`); assert.equal(a.hp, a.st.pvMax); assert.equal(loin.hp, 500); assert.ok(hyp(f.x - j.x, f.y - j.y) < 175);
  assert.ok(P.joueursActifs().length === 2 && !P.joueurs.has(f.id));
  P.blesserJoueur(j, 1e4, 0, 0); P.blesserJoueur(a, 1e4, 0, 0); pas(P); assert.equal(P.phase, 'echec', 'il ne fait pas durer la partie');
  P.debutEpisode(); assert.equal(P.familiers.length, 0);
});
test('diablotin : blessé par les coups ennemis, pas par ceux des joueurs ni par le sol', () => {
  const { P, js: [j, a] } = partie([['mage', 'parchemin_diablotin'], ['archer']]), c = E.parchemin_diablotin.diablotin;
  Object.assign(j, { x: 480, y: 300 }); utiliser(P, j); const f = P.familiers[0], la = () => { f.inv = 0; f.x = j.x; f.y = j.y - 40; f.vx = f.vy = 0; };
  la(); P.zones.push({ id: 900, x: f.x, y: f.y, r: 60, delai: 0, tm: 0.3, dps: 50, own: a.id }); P.nappes.push({ id: 901, k: 'poison', x: f.x, y: f.y, sx: 0, sy: 0, r: 60, vol: 0, t: 3, duree: 3, dps: 20 });
  P.tirer(a, 0); Object.assign(P.fleches[0], { x: f.x - 10, y: f.y }); pas(P, null, {}, 6); assert.equal(f.hp, c.pv);
  P.zones = []; P.nappes = []; P.fleches = []; la();
  P.bombes.push({ id: 902, x: f.x, y: f.y, r: 50, t: 0.01, duree: 1, degats: 8, m: null, mult: 1 }); pas(P); pres(f.hp, c.pv - 8);
  la(); P.zones.push({ id: 903, k: 'd', x: f.x, y: f.y, r: 130, delai: 0, tm: 5, reduction: 0.5, own: a.id }); P.bombes.push({ id: 904, x: f.x, y: f.y, r: 50, t: 0.01, duree: 1, degats: 8, m: null, mult: 1 }); pas(P); pres(f.hp, c.pv - 12);
  la(); P.bombes.push({ id: 905, x: f.x, y: f.y, r: 50, t: 0.01, duree: 1, degats: 30, m: null, mult: 1 }); pas(P); assert.equal(P.familiers.length, 0); assert.equal(evs(P, 'diablotinmort').length, 1);
  j.conso.clear(); utiliser(P, j); assert.equal(P.familiers.length, 1); P.retirerJoueur(j.id); pas(P); assert.equal(P.familiers.length, 0, 'il part avec son mage');
});

// ---------- tout ensemble ----------
const TOUS = { archer: ['fleche_grappin'], barbare: ['hydromel_enrage'], mage: ['parchemin_diablotin'], paladin: ['banniere_sacree'] };
for (const { numero } of d.episodes.episodes) test(`niveau ${numero} : quatre bots avec tous les consommables vont au bout du combat`, t => {
  const P = new Partie(d, { episode: numero, alea: hasard(numero * 7) });
  for (const [perso, l] of Object.entries(TOUS)) rattraper(P, P.ajouterJoueur(perso, perso, { perso, niveau: 1, choix: [...l, 'luciole', 'potion_hate', 'sablier_fele', 'miroir_poche'] }, true), numero + 4);
  const servis = new Set(); let vie = 0, fin = null;
  for (let i = 0; i < 420 * 30 && !fin; i++) {
    P.step(DT); P.instantane();
    for (const e of P.ev) if (e.k === 'conso') servis.add(e.o);
    P.ev.length = 0;
    if (P.familiers.length) vie += DT;
    for (const j of P.joueurs.values()) assert.ok([j.x, j.y, j.hp].every(Number.isFinite));
    for (const f of P.familiers) assert.ok([f.x, f.y, f.hp].every(Number.isFinite));
    if (P.phase === 'victoire' || P.phase === 'echec') fin = P.phase;
  }
  assert.ok(fin, 'le combat se termine'); assert.ok(servis.has('parchemin_diablotin'));
  t.diagnostic(`${fin} en ${Math.round(P.temps)} s, diablotin ${Math.round(vie)} s, servis : ${[...servis].join(' ')}`);
});
