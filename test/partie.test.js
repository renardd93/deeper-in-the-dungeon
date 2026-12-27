// Tests de la simulation (sans réseau)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { DT, CENTRE, ARENES } from '../shared/arene.js';

const d = chargerDonnees();
const profil = () => ({ perso: 'archer', niveau: 1, choix: [] });

function partieA(n, opts = {}) {
  const P = new Partie(d, opts);
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, profil());
  for (const j of P.joueurs.values()) P.choisir(j.id, j.lv.choix[0]);
  P.step(DT);
  return P;
}

test('level up : 4 choix, une relance, puis début de l\'épisode quand tout le monde a choisi', () => {
  const P = new Partie(d);
  P.ajouterJoueur('a', 'A', profil()); P.ajouterJoueur('b', 'B', profil());
  const a = P.joueurs.get('a');
  assert.equal(a.lv.choix.length, 4);
  const avant = a.lv.choix.slice();
  assert.ok(P.relancer('a'));
  assert.ok(!P.relancer('a'), 'une seule relance par niveau');
  assert.ok(a.lv.choix.every(c => !avant.includes(c)), 'la relance propose d\'autres choix');
  assert.ok(P.choisir('a', a.lv.choix[0]));
  P.step(DT);
  assert.equal(P.phase, 'niveau', 'on attend le 2e joueur');
  P.choisir('b', P.joueurs.get('b').lv.choix[0]);
  P.step(DT);
  assert.equal(P.phase, 'vague');
  assert.equal(a.profil.niveau, 2);
});

test('les entrées déplacent le joueur, la roulade coûte de l\'endurance', () => {
  const P = partieA(1);
  const j = P.joueurs.get('j0'), x0 = j.x;
  for (let i = 1; i <= 30; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0 }); P.step(DT); }
  assert.ok(Math.abs(j.x - x0 - j.st.vitesse) < 2, `déplacement ~${j.st.vitesse} px/s (obtenu ${j.x - x0})`);
  assert.equal(j.ack, 30);
  const res = j.res;
  P.entree('j0', { seq: 31, mx: 0, my: 1, aim: 0, roll: true }); P.step(DT);
  assert.ok(j.roll > 0 && j.res < res);
});

test('l\'endurance remonte plus vite à l\'arrêt qu\'en marchant', () => {
  const gain = mx => {
    const P = partieA(1), j = P.joueurs.get('j0');
    P.aSpawner = 99; P.spawnT = 99;
    j.res = 0; j.resD = 0;
    for (let i = 1; i <= 30; i++) { P.entree('j0', { seq: i, mx, my: 0, aim: 0 }); P.step(DT); }
    return j.res / j.st.regenRessource;
  };
  assert.ok(Math.abs(gain(1) - 1) < 0.01, 'récupération normale en marchant');
  assert.ok(Math.abs(gain(0) - d.personnages.archer.stats.regenImmobile) < 0.01, 'récupération accélérée à l\'arrêt');
});

test('tir ami : une flèche blesse un allié (dégâts réduits)', () => {
  const P = partieA(2);
  const a = P.joueurs.get('j0'), b = P.joueurs.get('j1');
  a.x = 300; a.y = 300; b.x = 400; b.y = 300; b.inv = 0; a.inv = 0;
  b.st.regenPV = 0;   // l'anneau de sang, tiré au hasard au level up, fausserait le compte
  P.mobs = []; P.aSpawner = 99; P.spawnT = 99;
  P.entree('j0', { seq: 1, aim: 0, fire: true });
  for (let i = 0; i < 15; i++) P.step(DT);
  assert.ok(b.hp < b.st.pvMax, 'l\'allié a perdu des PV');
  assert.equal(Math.round(b.st.pvMax - b.hp), Math.round(a.st.degats * d.episodes.regles.tirAmi * 100 / (100 + b.st.armure)));   // le choix de level up est aléatoire : armure possible
});

test('joueur à terre relevé par un allié qui maintient la touche', () => {
  const P = partieA(2);
  const a = P.joueurs.get('j0'), b = P.joueurs.get('j1');
  P.aSpawner = 99; P.spawnT = 99;
  b.inv = 0; P.blesserJoueur(b, 1000, 0, 0);
  assert.equal(b.etat, 'aterre');
  a.x = b.x + 20; a.y = b.y;
  for (let i = 1; i <= 30 * 3; i++) { P.entree('j0', { seq: i, rel: true, aim: 0 }); P.step(DT); }
  assert.equal(b.etat, 'ok');
  assert.ok(b.hp > 0);
});

test('mort du groupe : échec puis l\'épisode recommence au même niveau', () => {
  const P = partieA(2);
  for (const j of P.joueurs.values()) { j.inv = 0; P.blesserJoueur(j, 1000, 0, 0); }
  P.step(DT);
  assert.equal(P.phase, 'echec');
  for (let i = 0; i < 30 * (d.episodes.regles.delaiEchec + 0.5); i++) P.step(DT);
  assert.equal(P.phase, 'vague');
  assert.equal(P.episode, 1);
  assert.ok([...P.joueurs.values()].every(j => j.etat === 'ok' && j.hp === j.st.pvMax));
});

test('boss scalé au nombre de joueurs, victoire puis level up de l\'épisode suivant', () => {
  const profils = [];
  const P1 = partieA(1), P3 = partieA(3, { surProfil: (id, p) => profils.push([id, p.episode]) });
  for (const P of [P1, P3]) { P.aSpawner = 0; P.mobs = []; for (let i = 0; i < 30 * 3; i++) P.step(DT); }
  assert.equal(P1.phase, 'boss');
  assert.ok(P3.boss.max > P1.boss.max * 2, `PV boss 3 joueurs (${P3.boss.max}) > 2 × 1 joueur (${P1.boss.max})`);
  P3.boss.hp = 1; P3.fleches = [];
  const j = P3.joueurs.get('j0'); j.x = P3.boss.x - 120; j.y = P3.boss.y; j.inv = 5;
  P3.entree('j0', { seq: 1, aim: 0, fire: true });
  for (let i = 0; i < 20 && P3.phase === 'boss'; i++) P3.step(DT);
  assert.equal(P3.phase, 'victoire');
  assert.ok(profils.some(([, ep]) => ep === 2), 'progression sauvegardée (épisode 2)');
  for (let i = 0; i < 30 * (d.episodes.regles.delaiVictoire + 0.5); i++) P3.step(DT);
  assert.equal(P3.phase, 'niveau');
  assert.equal(P3.episode, 2);
});

test('le Gardien apparaît au centre du pentagramme sans blesser aussitôt un joueur qui s\'y trouve', () => {
  const P = partieA(1), j = P.joueurs.get('j0');
  j.x = CENTRE.x + 5; j.y = CENTRE.y; j.inv = 0;
  P.mobs = []; P.creerBoss(P.confEpisode(), 1);
  assert.deepEqual([P.boss.x, P.boss.y], [CENTRE.x, CENTRE.y]);
  const hp = j.hp;
  for (let i = 0; i < 30; i++) P.step(DT);
  assert.equal(j.hp, hp);
});

test('pouvoirs : la volée tire plusieurs flèches et part en recharge', () => {
  const P = partieA(1);
  P.aSpawner = 99; P.spawnT = 99;
  const j = P.joueurs.get('j0');
  P.entree('j0', { seq: 1, aim: 0, pw: [true] }); P.step(DT);
  assert.equal(P.fleches.length, j.pv[0].fleches);
  assert.ok(j.cds[0] > 0);
});

// ---------- niveau 2 : le nid de la Matriarche ----------
function nid(n = 1) {
  const P = partieA(n, { episode: 2 });
  P.aSpawner = 99; P.spawnT = 1e9;
  return P;
}
function avecMatriarche(n = 1) {
  const P = nid(n);
  P.creerBoss(P.confEpisode(), n);
  const g = d.episodes.monstres.matriarche;
  P.boss.st = 'rec'; P.boss.z = 0; P.boss.tm = P.boss.td = 1e9;
  for (const j of P.joueurs.values()) { j.inv = 0; j.st.armure = 0; j.st.regenPV = 0; }
  return { P, b: P.boss, g };
}
const attaquer = (b, st) => { b.st = st; b.tm = b.td = 0.01; };

test('niveau 2 : l\'arène du nid et ses petites araignées rapides', () => {
  const P = partieA(1, { episode: 2 });
  assert.equal(P.instantane().ar, 'nid');
  for (let i = 0; i < 60; i++) P.step(DT);
  assert.ok(P.mobs.length > 0 && P.mobs.every(m => m.k === 'araignee'));
  const s = d.episodes.monstres;
  assert.ok(s.araignee.vitesse > 2 * s.squelette.vitesse && s.araignee.pv < s.squelette.pv);
  assert.equal(new Partie(d).instantane().ar, 'arene_ep1', 'le niveau 1 garde sa salle');
});

test('nid : aucun obstacle ne bloque les départs, les terriers ni le centre', () => {
  const ar = ARENES.nid;
  for (const q of [...ar.departs, ...ar.portes, ar.centre]) for (const p of ar.piliers) assert.ok(Math.hypot(q.x - p.x, q.y - p.y) > p.r + 12, JSON.stringify([q, p]));
});

test('Matriarche : elle descend du plafond, puis toutes ses attaques passent', () => {
  const P = nid(2);
  P.creerBoss(P.confEpisode(), 2);
  assert.ok(P.boss.z > 300);
  const vus = new Set();
  for (let i = 0; i < 30 * 60; i++) {
    for (const j of P.joueurs.values()) { j.hp = j.st.pvMax; j.etat = 'ok'; }
    if (P.mobs.length > 4) P.mobs.length = 4;
    P.step(DT); vus.add(P.boss.st);
    assert.ok(Number.isFinite(P.boss.x + P.boss.y + P.boss.z));
  }
  for (const st of ['entree', 'walk', 'oeufs', 'jets', 'tir', 'accroupi', 'monte', 'plafond', 'chute', 'toile', 'poison', 'rec']) assert.ok(vus.has(st), `état ${st} jamais vu`);
});

test('œufs : 2 s après être tombés, ceux qui restent libèrent une araignée ; ceux détruits non', () => {
  const { P, b, g } = avecMatriarche(1);
  attaquer(b, 'oeufs'); P.step(DT); b.tm = 1e9;
  assert.equal(P.oeufs.length, g.oeufs.nombre);
  const vol = Math.ceil(g.oeufs.vol * 1.2 * 30) + 1;
  for (let i = 0; i < vol; i++) P.step(DT);
  assert.ok(P.oeufs.every(o => o.vol <= 0));
  assert.equal(P.mobs.length, 0);
  // Une flèche suffit pour un œuf
  const o = P.oeufs[0], j = P.joueurs.get('j0');
  P.fleches.push({ id: 9999, x: o.x - 5, y: o.y, vx: 60, vy: 0, ang: 0, life: 1, dist: 0, own: 'j0', dmg: d.personnages.archer.stats.degats, k: 'n', perce: null, lent: 0 });
  P.step(DT); P.step(DT);
  assert.equal(P.oeufs.length, g.oeufs.nombre - 1);
  j.inv = 1e9;
  for (let i = 0; i < 30 * g.oeufs.eclosion; i++) P.step(DT);
  assert.equal(P.oeufs.length, 0);
  assert.equal(P.mobs.length, g.oeufs.nombre - 1);
});

test('jet de toile : le joueur touché ne peut ni marcher ni rouler, mais peut tirer ; la roulade l\'évite', () => {
  const { P, b, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  Object.assign(b, { x: 480, y: 280 }); Object.assign(j, { x: 200, y: 280 });
  attaquer(b, 'jets');
  let seq = 0;
  for (let i = 0; i < 30 && j.imm <= 0; i++) P.step(DT);
  assert.ok(j.imm > 0, 'englué');
  b.reste = 0; P.jets = [];
  const x = j.x, y = j.y, res = j.res;
  P.fleches = [];
  for (let i = 0; i < 20; i++) { P.entree('j0', { seq: ++seq, mx: 1, my: 1, aim: 0, roll: true, fire: i === 10 }); P.step(DT); P.jets = []; }
  assert.deepEqual([j.x, j.y], [x, y]);
  assert.ok(j.roll <= 0 && P.fleches.length === 1, 'pas de roulade, mais un tir');
  for (let i = 0; i < 30 * g.jets.immobilise; i++) { P.entree('j0', { seq: ++seq, mx: 1, my: 0, aim: 0 }); P.step(DT); P.jets = []; }
  assert.ok(j.x > x + 10, 'il repart ensuite');
  // Roulade au bon moment
  j.imm = 0; j.repit = 0; j.inv = 0; j.roll = 0.3; const hp = j.hp;
  P.jets = [{ id: 1, x: j.x + 20, y: j.y, vx: -560, vy: 0, ang: Math.PI, mult: 1 }];
  P.step(DT); P.step(DT);
  assert.equal(j.hp, hp); assert.ok(j.imm <= 0);
});

test('saut au plafond : intouchable en haut, aucune annonce dans l\'état envoyé, chute sur le joueur', () => {
  const { P, b, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  Object.assign(b, { x: 700, y: 400 }); Object.assign(j, { x: 200, y: 280 });
  attaquer(b, 'accroupi');
  let annonce = false;
  for (let i = 0; i < 30 * 4 && b.st !== 'chute'; i++) {
    P.step(DT);
    if (b.st === 'plafond') { const s = P.instantane(); annonce ||= Math.hypot(s.b.x - j.x, s.b.y - j.y) < 100 || Math.hypot(s.b.tx - j.x, s.b.ty - j.y) < 100 || s.n.length > 0; assert.ok(b.z > 30); }
  }
  assert.ok(!annonce, 'rien ne trahit la cible avant la chute');
  assert.deepEqual([b.x, b.y], [200, 280]);
  for (let i = 0; i < 12 && b.st === 'chute'; i++) P.step(DT);
  assert.equal(Math.round(j.st.pvMax - j.hp), g.plafond.degats);
});

test('saut au plafond : un joueur qui court en ligne droite y échappe', () => {
  const { P, b } = avecMatriarche(1), j = P.joueurs.get('j0');
  j.st.vitesse = d.personnages.archer.stats.vitesse;
  Object.assign(j, { x: 420, y: 460 });                    // hors des toiles tendues au sol
  b.x = 800; b.y = 420; b.z = 420; attaquer(b, 'plafond');
  const hp = j.hp;
  for (let i = 1; i < 12; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0 }); P.step(DT); }
  assert.equal(b.st, 'rec'); assert.equal(j.hp, hp);
});

test('saut au plafond : dans une toile au sol, une roulade permet encore d\'y échapper', () => {
  const { P, b } = avecMatriarche(1), j = P.joueurs.get('j0'), z = ARENES.nid.toiles[0];
  j.st.vitesse = d.personnages.archer.stats.vitesse;
  Object.assign(j, { x: z.x, y: z.y });
  b.x = 800; b.y = 420; b.z = 420; attaquer(b, 'plafond');
  const hp = j.hp;
  for (let i = 1; i < 12; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0, roll: b.st === 'chute' }); P.step(DT); }
  assert.equal(b.st, 'rec'); assert.equal(j.hp, hp);
});

test('grande toile : ralentit tant qu\'on est dedans ; poison : dégâts continus qui peuvent mettre à terre', () => {
  const { P, b, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  j.st.vitesse = 175;
  Object.assign(b, { x: 700, y: 280, tx: 450, ty: 280 }); Object.assign(j, { x: 450, y: 280 });
  attaquer(b, 'toile'); P.step(DT); b.tm = 1e9;
  assert.equal(P.nappes[0].k, 'toile');
  for (let i = 0; i < 30 * g.toile.vol + 2; i++) P.step(DT);
  let x = j.x;
  for (let i = 1; i <= 15; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0 }); P.step(DT); }
  assert.ok(Math.abs(j.x - x - 175 * g.toile.ralenti / 2) < 3, `ralenti (${j.x - x} px en 0,5 s)`);
  P.nappes = []; Object.assign(b, { tx: 450, ty: 280 }); Object.assign(j, { x: 450, y: 280, hp: 100 });
  attaquer(b, 'poison'); P.step(DT); b.tm = 1e9;
  for (let i = 0; i < 30 * g.poison.vol + 1; i++) P.step(DT);
  const hp = j.hp;
  for (let i = 0; i < 30; i++) P.step(DT);
  assert.ok(Math.abs(hp - j.hp - g.poison.degatsParSeconde) < 1);
  j.hp = 5;
  for (let i = 0; i < 30; i++) P.step(DT);
  assert.notEqual(j.etat, 'ok');
});

test('victoire sur la Matriarche : œufs, toiles, poison et araignées disparaissent', () => {
  const { P, b } = avecMatriarche(1);
  attaquer(b, 'oeufs'); P.step(DT); attaquer(b, 'poison'); P.step(DT);
  P.ajouterMob('araignee', 300, 300);
  P.tuerBoss(); P.step(DT);
  assert.equal(P.phase, 'victoire');
  assert.deepEqual([P.mobs.length, P.oeufs.length, P.jets.length, P.nappes.length], [0, 0, 0, 0]);
  assert.equal(P.joueurs.get('j0').profil.episode, 3);
});

test('nid : les trois toiles au sol ralentissent les joueurs, pas les araignées, dès la vague', () => {
  const vitesse = (episode, x, y, roll) => {
    const P = partieA(1, { episode }), j = P.joueurs.get('j0');
    P.aSpawner = 99; P.spawnT = 1e9; j.st.vitesse = 175;
    Object.assign(j, { x, y }); P.step(DT);
    const x0 = j.x;
    for (let i = 1; i <= 6; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0, roll }); P.step(DT); }
    return Math.round((j.x - x0) / 0.2);
  };
  const lent = Math.round(175 * d.episodes.monstres.matriarche.toile.ralenti);
  assert.equal(ARENES.nid.toiles.length, 3);
  for (const z of ARENES.nid.toiles) {
    assert.ok(Math.abs(vitesse(2, z.x, z.y) - lent) <= 1, `ralenti en ${z.x},${z.y}`);
    assert.ok(vitesse(2, z.x, z.y, true) > 300, 'la roulade en sort à pleine vitesse');
    for (const p of ARENES.nid.departs) assert.ok(Math.hypot(p.x - z.x, p.y - z.y) > z.r, 'personne ne démarre dans une toile');
  }
  assert.equal(vitesse(2, 480, 450), 175, 'sol nu');
  assert.equal(vitesse(1, 480, 280), 175, 'niveau 1 inchangé');
  const P = nid(1), z = ARENES.nid.toiles[0], m = P.ajouterMob('araignee', z.x, z.y);
  Object.assign(P.joueurs.get('j0'), { x: 200, y: 280, inv: 1e9 });
  P.step(DT);
  assert.ok(Math.hypot(m.x - z.x, m.y - z.y) * 30 > 0.95 * d.episodes.monstres.araignee.vitesse);
});
