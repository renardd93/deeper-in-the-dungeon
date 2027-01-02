// Tests de la simulation (sans réseau)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { emballer } from '../server/matriarche.js';
import { A, DT, CENTRE, ARENES, PILIERS, bougerJoueur, distanceLibre, horsMurs } from '../shared/arene.js';

const d = chargerDonnees(), NID = d.episodes.episodes.find(e => e.arene === 'nid').numero;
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
  assert.equal(P.phase, 'entree');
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
    P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 99;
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
  P.mobs = []; P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 99;
  P.entree('j0', { seq: 1, aim: 0, fire: true });
  for (let i = 0; i < 15; i++) P.step(DT);
  assert.ok(b.hp < b.st.pvMax, 'l\'allié a perdu des PV');
  assert.equal(Math.round(b.st.pvMax - b.hp), Math.round(a.st.degats * d.episodes.regles.tirAmi * 100 / (100 + b.st.armure)));   // le choix de level up est aléatoire : armure possible
});

test('joueur à terre relevé par un allié qui maintient la touche', () => {
  const P = partieA(2);
  const a = P.joueurs.get('j0'), b = P.joueurs.get('j1');
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 99;
  b.inv = 0; P.blesserJoueur(b, 1000, 0, 0);
  assert.equal(b.etat, 'aterre');
  a.x = b.x + 20; a.y = b.y;
  for (let i = 1; i <= 30 * (d.episodes.regles.tempsRelever + 0.5); i++) { P.entree('j0', { seq: i, rel: true, aim: 0 }); P.step(DT); }
  assert.equal(b.etat, 'ok');
  assert.ok(b.hp > 0);
});

test('mort du groupe : échec puis l\'épisode recommence au même niveau', () => {
  const P = partieA(2);
  for (const j of P.joueurs.values()) { j.inv = 0; P.blesserJoueur(j, 1000, 0, 0); }
  P.step(DT);
  assert.equal(P.phase, 'echec');
  for (let i = 0; i < 30 * (d.episodes.regles.delaiEchec + 0.5); i++) P.step(DT);
  assert.equal(P.phase, 'entree');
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
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 99;
  const j = P.joueurs.get('j0');
  P.entree('j0', { seq: 1, aim: 0, pw: [true] }); P.step(DT);
  assert.equal(P.fleches.length, j.pv[0].fleches);
  assert.ok(j.cds[0] > 0);
});

// ---------- niveau 4 : le nid de la Matriarche ----------
function nid(n = 1) {
  const P = partieA(n, { episode: NID });
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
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

test('à chaque niveau, le boss entre dès le début ; la vague arrive peu à peu pendant le combat, puis les renforts prennent le relais', () => {
  // Le niveau 7 commence par un couloir et n'a que des renforts : voir puits.test.js
  for (const c of d.episodes.episodes) for (const n of c.vague.nombre ? [1, 3] : []) {
    const P = partieA(n, { episode: c.numero }), total = c.vague.nombre + c.vague.parJoueurEnPlus * (n - 1), max = Math.max(c.vague.maxEnVie, c.boss.renforts?.maxEnVie || 0) + n - 1;
    assert.equal(P.phase, 'entree'); assert.equal(P.boss, null); assert.equal(P.aSpawner, total);
    const pas = () => { for (const j of P.joueurs.values()) { j.hp = j.st.pvMax; j.inv = 9; } P.boss && (P.boss.hp = P.boss.max); P.step(DT); };
    for (let i = 0; i < d.episodes.regles.delaiBoss / DT + 2; i++) pas();
    assert.equal(P.phase, 'boss'); assert.equal(P.boss.k, c.boss.id); assert.equal(P.mobs.length, 0);
    for (let i = 0; i < (c.vague.intervalle + 0.1) / DT; i++) pas(); assert.equal(total - P.aSpawner, 1, `niveau ${c.numero} : un seul à la fois`);
    // Monstres tués à mesure : la vague s'épuise, sans dépasser son maximum
    let i = 0; while (P.aSpawner > 0 && i++ < 9000) { P.oeufs = []; pas(); assert.ok(P.mobs.length <= max); if (i % 45 === 0) P.mobs = []; } assert.equal(P.aSpawner, 0);
    // Sur toute la durée, et pas seulement à la fin : le Gardien tue parfois les renforts en chargeant
    let vus = 0; P.mobs = []; for (i = 0; i < 300; i++) { P.oeufs = []; if (P.boss.k === 'matriarche') P.boss.sac = ['jets', 'plafond']; pas(); vus = Math.max(vus, P.mobs.length); } assert.equal(vus > 0, !!c.boss.renforts, `renforts, niveau ${c.numero}`);
  }
});

test('niveau 4 : l\'arène du nid et ses petites araignées rapides', () => {
  const P = partieA(1, { episode: NID });
  assert.equal(P.instantane().ar, 'nid');
  for (let i = 0; i < 150; i++) P.step(DT);
  assert.ok(P.mobs.length > 0 && P.mobs.every(m => ['araignee', 'venimeuse'].includes(m.k)));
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
  assert.equal(P.joueurs.get('j0').profil.episode, NID + 1);
});

test('nid : les trois toiles au sol ralentissent les joueurs, pas les araignées, dès la vague', () => {
  const vitesse = (episode, x, y, roll) => {
    const P = partieA(1, { episode }), j = P.joueurs.get('j0');
    P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9; j.st.vitesse = 175;
    Object.assign(j, { x, y }); P.step(DT);
    const x0 = j.x;
    for (let i = 1; i <= 6; i++) { P.entree('j0', { seq: i, mx: 1, my: 0, aim: 0, roll }); P.step(DT); }
    return Math.round((j.x - x0) / 0.2);
  };
  const lent = Math.round(175 * d.episodes.monstres.matriarche.toile.ralenti);
  assert.equal(ARENES.nid.toiles.length, 3);
  for (const z of ARENES.nid.toiles) {
    assert.ok(Math.abs(vitesse(NID, z.x, z.y) - lent) <= 1, `ralenti en ${z.x},${z.y}`);
    assert.ok(vitesse(NID, z.x, z.y, true) > 300, 'la roulade en sort à pleine vitesse');
    for (const p of ARENES.nid.departs) assert.ok(Math.hypot(p.x - z.x, p.y - z.y) > z.r, 'personne ne démarre dans une toile');
  }
  assert.equal(vitesse(NID, 480, 450), 175, 'sol nu');
  assert.equal(vitesse(1, 480, 280), 175, 'niveau 1 inchangé');
  const P = nid(1), z = ARENES.nid.toiles[0], m = P.ajouterMob('araignee', z.x, z.y);
  Object.assign(P.joueurs.get('j0'), { x: 200, y: 280, inv: 1e9 });
  P.step(DT);
  assert.ok(Math.hypot(m.x - z.x, m.y - z.y) * 30 > 0.95 * d.episodes.monstres.araignee.vitesse);
});

// ---------- furie, cocon et araignée venimeuse ----------
test('furie : à mi-vie elle crie une fois, puis enchaîne ses attaques deux par deux avec des pauses courtes', () => {
  const { P, b, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  const suites = () => {      // nombre d'attaques entre deux marches, et durée des marches
    const l = [], pauses = []; let n = 0, av = b.st;
    for (let i = 0; i < 30 * 60; i++) {
      j.hp = j.st.pvMax; j.etat = 'ok'; j.cocon = null; P.mobs = []; P.oeufs = [];
      P.step(DT);
      if (b.st === av) continue;
      if (['oeufs', 'jets', 'accroupi', 'toile', 'poison'].includes(b.st)) n++;
      if (b.st === 'walk') { if (n) l.push(n); n = 0; pauses.push(b.td); }
      av = b.st;
    }
    return { l, pauses };
  };
  b.tm = 0.01;
  const avant = suites();
  assert.ok(avant.l.length > 5 && avant.l.every(n => n === 1), 'une seule attaque à la fois au début');
  assert.equal(P.instantane().b.fu, 0);
  b.hp = b.max * g.furie.seuil; b.st = 'rec'; b.tm = b.td = 5; P.step(DT);
  assert.equal(b.st, 'cri'); assert.equal(P.instantane().b.fu, 1);
  const apres = suites();
  assert.ok(apres.l.length > 5 && apres.l.every(n => n === g.furie.attaques), 'attaques enchaînées : ' + apres.l);
  assert.ok(apres.pauses.slice(1).every(p => p <= g.furie.pause[1]));
});

test('furie : le cri attend la fin de l\'attaque en cours (pas au plafond, pas en pleine salve)', () => {
  for (const st of ['plafond', 'chute', 'tir', 'oeufs']) {
    const { P, b } = avecMatriarche(1);
    b.hp = 1; b.st = st; b.tm = b.td = 0.5; b.reste = 1; if (st === 'plafond' || st === 'chute') b.z = 300;
    P.step(DT);
    assert.equal(b.st, st);
  }
});

const toucher = (P, j, salve) => {      // un jet de cette salve touche le joueur
  j.inv = 0; j.roll = 0;
  P.jets = [{ id: 1, x: j.x + 15, y: j.y, vx: -100, vy: 0, ang: Math.PI, mult: 1, salve }]; P.step(DT);
};

test('cocon : deux salves de suite emballent le joueur ; une salve évitée entre les deux remet à zéro', () => {
  const { P } = avecMatriarche(1), j = P.joueurs.get('j0');
  toucher(P, j, 1); assert.ok(j.imm > 0 && !j.cocon, 'première salve : seulement englué');
  j.repit = 0; toucher(P, j, 3); assert.ok(!j.cocon, 'la salve 2 a été évitée');
  j.repit = 0; toucher(P, j, 4); assert.ok(j.cocon, 'touché par 3 puis 4');
  const hp = j.hp; j.inv = 0;
  toucher(P, j, 5); assert.equal(j.hp, hp, 'le cocon arrête les jets'); assert.equal(P.jets.length, 0);
});

test('cocon en solo : ni marche ni tir, la roulade martelée l\'ouvre, la garder enfoncée ne compte qu\'une fois', () => {
  const { P, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  emballer(P, j);
  const x = j.x, n = Math.ceil(g.cocon.pv / g.cocon.debat); let seq = 0;
  for (let i = 0; i < 30; i++) { P.entree('j0', { seq: ++seq, mx: 1, aim: 0, fire: true, roll: true, pw: [true] }); P.step(DT); }
  assert.deepEqual([j.x, P.fleches.length], [x, 0]);
  assert.equal(j.cocon.pv, g.cocon.pv - g.cocon.debat);
  for (let i = 1; i < n; i++) { assert.ok(j.cocon, 'appui ' + i); for (const roll of [false, true]) { P.entree('j0', { seq: ++seq, aim: 0, roll }); P.step(DT); } }
  assert.equal(j.cocon, null);
  for (let i = 0; i < 5; i++) { P.entree('j0', { seq: ++seq, mx: 1, aim: 0 }); P.step(DT); }
  assert.ok(j.x > x, 'il repart aussitôt');
});

test('cocon en coop : seuls les alliés l\'ouvrent, à la flèche et sans blesser ; sans allié valide on se débat', () => {
  const { P, g } = avecMatriarche(2), a = P.joueurs.get('j0'), c = P.joueurs.get('j1');
  Object.assign(P.boss, { x: 800, y: 300 }); Object.assign(a, { x: 420, y: 460 }); Object.assign(c, { x: 500, y: 460 });
  a.st.degats = 12; emballer(P, c);
  let seq = 0;
  for (let i = 0; i < 20; i++) { P.entree('j1', { seq: ++seq, aim: 0, roll: i % 2 === 0 }); P.step(DT); }
  assert.equal(c.cocon.pv, g.cocon.pv, 'se débattre ne sert à rien tant qu\'un allié est libre');
  const hp = c.hp; let tirs = 0;
  for (let i = 1; i < 90 && c.cocon; i++) { a.res = 100; const n = P.nid; P.entree('j0', { seq: i, aim: 0, fire: true }); P.step(DT); tirs += P.nid > n ? 1 : 0; }
  assert.equal(c.cocon, null); assert.equal(c.hp, hp);
  assert.ok(tirs <= Math.ceil(g.cocon.pv / 12) + 1, `${tirs} flèches`);
  emballer(P, c); a.inv = 0; P.blesserJoueur(a, 1000, 0, 0); assert.equal(a.etat, 'aterre');
  P.entree('j1', { seq: ++seq, aim: 0 }); P.step(DT); P.entree('j1', { seq: ++seq, aim: 0, roll: true }); P.step(DT);
  assert.equal(c.cocon.pv, g.cocon.pv - g.cocon.debat, 'allié à terre : on peut se débattre');
});

test('cocon : protège du poison, amortit les coups, cède au bout d\'un moment et sous la chute de la Matriarche', () => {
  const { P, b, g } = avecMatriarche(1), j = P.joueurs.get('j0');
  emballer(P, j); const hp = j.hp;
  P.nuage(j.x, j.y, { rayon: 80, duree: 1, degatsParSeconde: 50 }, 1);
  for (let i = 0; i < 20; i++) P.step(DT);
  assert.equal(j.hp, hp);
  const x = j.x; j.inv = 0; P.blesserJoueur(j, 20, j.x - 10, j.y); P.step(DT);
  assert.equal(j.hp, hp - 20 * g.cocon.degatsRecus); assert.equal(j.x, x, 'pas de recul');
  P.nappes = [];
  for (let i = 0; i < 30 * g.cocon.dureeMax; i++) P.step(DT);
  assert.equal(j.cocon, null, 'il finit par céder');
  emballer(P, j); j.inv = 0; j.hp = 100; P.impact(j.x, j.y, g.plafond.rayon, g.plafond.degats);
  assert.equal(j.cocon, null); assert.equal(j.hp, 100 - g.plafond.degats * g.cocon.degatsRecus);
  emballer(P, j); P.tuerBoss(); assert.equal(j.cocon, null);
  assert.equal(b.dead > 0, true);
});

test('araignée venimeuse : variante rare du nid, laisse un nuage à sa mort, mais pas à la victoire', () => {
  let n = 0; const P = nid(1), P1 = partieA(1);
  for (let i = 0; i < 4000; i++) n += P.variante('araignee') === 'venimeuse' ? 1 : 0;
  assert.ok(Math.abs(n / 4000 - d.episodes.episodes[NID - 1].variante.chance) < 0.04);
  assert.ok(P1.variante('squelette') !== 'venimeuse', 'pas de venimeuse au niveau 1');
  const j = P.joueurs.get('j0'), g = d.episodes.monstres.venimeuse.nuage; j.st.armure = 0; j.st.regenPV = 0;
  const m = P.ajouterMob('venimeuse', j.x + 30, j.y); m.hp = 0; P.step(DT);
  assert.equal(P.nappes.length, 1);
  const hp = j.hp; for (let i = 0; i < 30; i++) P.step(DT);
  assert.ok(Math.abs(hp - j.hp - g.degatsParSeconde) < 1, `${hp - j.hp}`);
  for (let i = 0; i < 30 * g.duree; i++) P.step(DT);
  assert.equal(P.nappes.length, 0);
  // Ces petits nuages n'empêchent pas la Matriarche de cracher les siens, et rien ne reste après sa mort
  const M = avecMatriarche(1); M.P.ajouterMob('venimeuse', 300, 300); M.P.tuerBoss(); M.P.step(DT);
  assert.deepEqual([M.P.mobs.length, M.P.nappes.length], [0, 0]);
});

// ---------- le barbare ----------
function barbares(n = 1, choix = [], opts = {}) {
  const P = new Partie(d, opts);
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : 'barbare', niveau: 1, choix: i ? [] : [...choix] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT);
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) j.inv = 0;
  return { P, j: P.joueurs.get('j0') };
}
const agir = (P, n, e = {}) => { for (let i = 0; i < n; i++) { const j = P.joueurs.get('j0'); P.entree('j0', { seq: j.ack + 1, aim: 0, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };

test('barbare : plus de PV que l\'archer, et un seul coup touche tout ce qui est dans l\'arc devant lui', () => {
  const { P, j } = barbares();
  assert.ok(j.st.pvMax > d.personnages.archer.stats.pvMax);
  Object.assign(j, { x: 400, y: 300 });
  const pose = (x, y) => { const m = P.ajouterMob('squelette', x, y); m.hp = 1000; return m; };
  const devant = [pose(450, 300), pose(430, 260), pose(430, 340)], derriere = pose(350, 300), loin = pose(400 + j.st.portee + 60, 300);
  agir(P, 1, { fire: true });
  assert.ok(devant.every(m => m.hp === 1000), 'la hache met un court instant à toucher');
  agir(P, 4);
  assert.ok(devant.every(m => Math.abs(m.hp - (1000 - j.st.degats)) < 0.01), 'les trois de devant sont touchés une fois');
  assert.deepEqual([derriere.hp, loin.hp, P.fleches.length], [1000, 1000, 0]);
});

test('barbare : roulade gratuite, avec une recharge ; celle de l\'archer ne change pas', () => {
  const { P, j } = barbares(), c = d.personnages.barbare.roulade;
  Object.assign(j, { x: 200, y: 440 });
  agir(P, 1, { roll: true, mx: 1 });
  assert.ok(j.roll > 0); assert.equal(j.res, j.st.ressourceMax);
  agir(P, 30); agir(P, 1, { roll: true });
  assert.ok(j.roll <= 0, 'pas encore rechargée');
  agir(P, Math.ceil((c.recharge - 1) * 30)); agir(P, 1, { roll: true });
  assert.ok(j.roll > 0, 'rechargée');
  const A = partieA(1), a = A.joueurs.get('j0'); a.st.rouladeCout = 25; a.res = 100;
  for (let k = 0; k < 2; k++) { A.entree('j0', { seq: k * 100 + 1, aim: 0, roll: true }); A.step(DT); assert.ok(a.roll > 0); for (let i = 2; i < 14; i++) { A.entree('j0', { seq: k * 100 + i, aim: 0 }); A.step(DT); } }
  assert.ok(a.res < 60);
});

test('barbare : la rage augmente les dégâts quand les PV baissent', () => {
  const { P, j } = barbares();
  assert.equal(P.degatsMelee(j), j.st.degats);
  j.hp = j.st.pvMax / 2;
  assert.ok(Math.abs(P.degatsMelee(j) - j.st.degats * (1 + d.pouvoirs.passifs.rage.bonus / 2)) < 0.01);
});

test('barbare : tourbillon tout autour, charge invincible, fracas qui ralentit, cri pour le groupe', () => {
  const { P, j } = barbares(2, ['p_fracas', 'p_cri']), a = P.joueurs.get('j1'), pw = i => [0, 1, 2, 3].map(k => k === i);
  assert.deepEqual(j.pv.map(p => p.id), d.personnages.barbare.pouvoirs, 'les pouvoirs du profil viennent du salon');
  j.profil.pouvoirs = ['tourbillon', 'charge', 'fracas', 'cri_de_guerre']; P.recalculer(j);
  const [T, C, F, G] = j.pv, pose = (x, y) => { const m = P.ajouterMob('squelette', x, y); m.hp = m.max = 1e5; return m; };
  Object.assign(j, { x: 400, y: 300 }); Object.assign(a, { x: 800, y: 450 });
  let l = [pose(440, 300), pose(360, 300)]; j.inv = 1e9;
  agir(P, 45, { pw: pw(0) });
  const coups = Math.round(T.duree / T.intervalle);
  for (const m of l) assert.ok(Math.abs((1e5 - m.hp) / (j.st.degats * T.degats) - coups) < 0.01, 'touché ' + coups + ' fois');
  P.mobs = []; j.inv = 0; j.res = 100; l = [pose(480, 300)]; const x = j.x, hp = j.hp;
  agir(P, 1, { pw: pw(1) }); P.blesserJoueur(j, 50, 0, 0); assert.equal(j.hp, hp, 'invincible pendant la charge');
  agir(P, 12); assert.ok(j.x - x > 150); assert.ok(Math.abs(1e5 - l[0].hp - j.st.degats * C.degats) < 0.01, 'touché une seule fois');
  P.mobs = []; j.res = 100; j.inv = 1e9; Object.assign(j, { x: 400, y: 300 }); l = [pose(460, 300)];
  agir(P, 11, { pw: pw(2) }); assert.ok(Math.abs(1e5 - l[0].hp - j.st.degats * F.degats) < 0.01); assert.ok(l[0].lent > 1);
  Object.assign(a, { x: 450, y: 420 }); const da = a.st.degats, ar = a.st.armure; j.res = 100;
  agir(P, 1, { pw: pw(3) }); assert.ok(Math.abs(a.st.degats / da - 1 - G.degatsBoost) < 1e-6); assert.equal(a.st.armure, ar + G.armureBoost);
  agir(P, 30 * G.duree + 2); assert.equal(a.st.degats, da, 'le cri se dissipe');
});

test('barbare au nid : la hache casse les œufs et ouvre les cocons sans blesser ; tir ami sinon', () => {
  const { P, j } = barbares(2, [], { episode: NID }), a = P.joueurs.get('j1');
  Object.assign(j, { x: 420, y: 460 }); Object.assign(a, { x: 470, y: 460 });
  P.creerBoss(P.confEpisode(), 2); Object.assign(P.boss, { x: 800, y: 200, z: 0, st: 'rec', tm: 1e9 });
  P.oeufs = [440, 480].map((x, i) => ({ id: 900 + i, x, y: 430, sx: 0, sy: 0, r: 13, hp: 10, vol: 0, volT: 1, t: 99, mult: 1 }));
  emballer(P, a); const hp = a.hp; agir(P, 40, { fire: true });
  assert.equal(P.oeufs.length, 0); assert.equal(a.cocon, null); assert.equal(a.hp, hp);
  a.inv = 0; j.cd = 0; agir(P, 5, { fire: true });
  assert.ok(Math.abs(hp - a.hp - j.st.degats * d.episodes.regles.tirAmi) < 0.01, 'tir ami réduit');
  emballer(P, j); const n = P.boss.hp; agir(P, 10, { fire: true, pw: [true, true] });
  assert.ok(!j.tourb && !(j.charge > 0) && P.boss.hp === n, 'aucune attaque dans un cocon');
});

// ---------- le mage ----------
function mages(n = 1, opts = {}, pouvoirs = []) {
  const P = new Partie(d, opts);
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : 'mage', niveau: 1, choix: [], pouvoirs: i ? [] : pouvoirs });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT);
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) j.inv = 0;
  return { P, j: P.joueurs.get('j0'), cible: (x, y, k = 'squelette') => { const m = P.ajouterMob(k, x, y); m.hp = m.max = 1e5; m.cd = 1e9; return m; } };
}
const TOUS = ['boule_de_feu', 'nova_de_givre', 'chaine_eclairs', 'meteore'];
const pouvoir = i => [0, 1, 2, 3].map(k => k === i);

test('mage : le moins de PV, un projectile enflammé payé en mana, et la cible brûle sans être arrêtée', () => {
  const { P, j, cible } = mages(), M = d.personnages.mage, pa = d.pouvoirs.passifs.embrasement;
  for (const [id, p] of Object.entries(d.personnages)) if (id !== 'mage') assert.ok(M.stats.pvMax < p.stats.pvMax);
  Object.assign(j, { x: 300, y: 300 }); const m = cible(500, 300);
  agir(P, 1, { fire: true });
  assert.equal(P.fleches[0].k, 'f'); assert.equal(j.res, j.st.ressourceMax - M.attaque.cout);
  while (P.fleches.length) agir(P, 1);
  assert.ok(m.feu && 1e5 - m.hp >= j.st.degats);
  agir(P, 5); assert.ok(m.hurt <= 0, 'la brûlure ne l\'interrompt pas');
  agir(P, 30 * pa.duree + 2);
  assert.ok(Math.abs(1e5 - m.hp - j.st.degats * (1 + pa.degats * pa.duree)) < 0.01, 'coup + brûlure entière');
  assert.equal(m.feu, null);
  // Une brûlure peut achever, et le bonus de distance de l'archer ne profite pas au mage
  m.hp = 0.1; m.feu = { t: 1, dps: 30 }; agir(P, 2); assert.equal(P.mobs.length, 0);
  assert.equal(P.degatsFleche({ dmg: 10, dist: 500, loin: false }), 10);
});

test('mage : téléportation instantanée, payée en mana, avec un court instant d\'invincibilité', () => {
  const { P, j } = mages(), c = d.personnages.mage.roulade;
  Object.assign(j, { x: 300, y: 300 });
  agir(P, 1, { roll: true, mx: 1 });
  assert.equal(j.x, 300 + c.distance); assert.equal(j.y, 300); assert.equal(j.res, j.st.ressourceMax - c.cout);
  assert.ok(P.ev.some(e => e.k === 'tp' && e.x0 === 300) && !P.ev.some(e => e.k === 'roll'));
  assert.ok(Math.abs(j.vx) < 200, 'la Matriarche ne prend pas le saut pour une course');
  const hp = j.hp; P.blesserJoueur(j, 20, 0, 0); assert.equal(j.hp, hp);
  agir(P, Math.ceil(c.duree * 30) + 1); P.blesserJoueur(j, 20, 0, 0); assert.ok(j.hp < hp);
  // Sans direction : vers le curseur. Sans assez de mana ou englué : rien
  Object.assign(j, { x: 480, y: 300, kx: 0, ky: 0, res: 100 }); agir(P, 1, { roll: true, aim: Math.PI / 2 }); assert.ok(j.y > 300 + c.distance - 1 && Math.abs(j.x - 480) < 0.01);
  for (const o of [{ res: c.cout - 1, imm: 0 }, { res: 100, imm: 9 }]) { Object.assign(j, { x: 480, y: 300, roll: 0, ...o }); agir(P, 1, { roll: true, aim: 0 }); assert.equal(j.x, 480); assert.ok(j.roll <= 0); }
  // Dans une toile, elle garde toute sa portée
  const N = mages(1, { episode: NID }), z = ARENES.nid.toiles[0]; Object.assign(N.j, { x: z.x, y: z.y }); agir(N.P, 1); const y = N.j.y; agir(N.P, 1, { roll: true, my: 1 }); assert.ok(N.j.y - y > c.distance - 1);
});

test('mage : la téléportation franchit les piliers et arrive toujours sur un sol libre, dans la salle', () => {
  const D = d.personnages.mage.roulade.distance, s = mages().j.st;
  for (const base of Object.values(ARENES)) {
    const ar = base.etapes ? { ...base, ...base.etapes.at(-1) } : base, A = ar.murs;      // niveau 7 : la grande salle
    const libre = (x, y) => !horsMurs(x, y, ar, 12 - 1e-6) && ar.piliers.every(q => Math.hypot(x - q.x, y - q.y) >= q.r + 12 - 1e-6);
    let n = 0, traverses = 0;
    for (let x = A.x0 + 12; x <= A.x1 - 12; x += 17) for (let y = A.y0 + 12; y <= A.y1 - 12; y += 17) {
      if (!libre(x, y)) continue;
      for (let k = 0; k < 16; k++) {
        const p = { x, y, r: 12, roll: 0, rollCd: 0, charge: 0, kx: 0, ky: 0, res: 100, resD: 0, lent: 0, imm: 0 }, aim = k / 16 * Math.PI * 2;
        bougerJoueur(p, { mx: 0, my: 0, aim, roll: true }, DT, s, ar);
        assert.ok(libre(p.x, p.y), `${ar.id} ${x},${y} → ${p.x},${p.y}`);
        assert.ok(Math.hypot(p.x - x, p.y - y) <= D + 0.01); n++;
        if (ar.piliers.some(q => Math.hypot((x + p.x) / 2 - q.x, (y + p.y) / 2 - q.y) < q.r)) traverses++;
      }
    }
    assert.ok(n > 5000 && (traverses > 20 || !ar.piliers.length), ar.id + ' ' + n + ' ' + traverses);
  }
});

test('mage : boule de feu qui explose, nova qui repousse et ralentit, météore sous le curseur', () => {
  const { P, j, cible } = mages(2, {}, TOUS), a = P.joueurs.get('j1'), [B, N, , M] = j.pv;
  assert.deepEqual(j.pv.map(p => p.id), TOUS);
  Object.assign(j, { x: 300, y: 300 }); Object.assign(a, { x: 850, y: 450 });
  let l = [cible(450, 300), cible(480, 330)]; const loin = cible(450, 300 + B.rayon + 60);
  agir(P, 1, { pw: pouvoir(0) }); while (P.fleches.length) agir(P, 1);
  for (const m of l) { assert.ok(1e5 - m.hp >= j.st.degats * B.degats && 1e5 - m.hp < j.st.degats * B.degats + 1, 'une seule fois chacun'); assert.ok(m.feu); }
  assert.equal(loin.hp, 1e5); assert.ok(P.ev.some(e => e.k === 'boum'));
  P.mobs = []; j.res = 100; l = [cible(340, 300), cible(300, 240)]; const hors = cible(300 + N.rayon + 60, 300);
  const x = l[0].x; agir(P, 1, { pw: pouvoir(1) });
  for (const m of l) assert.ok(Math.abs(1e5 - m.hp - j.st.degats * N.degats) < 0.01 && m.lent > 2);
  assert.ok(l[0].x > x + 30, 'repoussé'); assert.equal(hors.hp, 1e5);
  P.mobs = []; j.res = 100; l = [cible(600, 200)]; agir(P, 1, { pw: pouvoir(3), ax: 600, ay: 200 });
  assert.equal(P.instantane().z[0].k, 'm'); l[0].hp = 1e5; Object.assign(l[0], { x: 600, y: 200 });
  for (let i = 0; i < 30 * M.delai - 3; i++) { agir(P, 1); Object.assign(l[0], { x: 600, y: 200 }); } assert.equal(l[0].hp, 1e5, 'pas avant l\'impact');
  agir(P, 4); assert.ok(1e5 - l[0].hp >= j.st.degats * M.degats); assert.equal(P.zones.length, 0);
  // Tir ami : l'explosion blesse l'allié (réduit), jamais le mage lui-même
  P.mobs = []; j.res = 100; j.cds.fill(0); Object.assign(a, { x: 400, y: 300, inv: 0, kx: 0, ky: 0 }); const hp = a.hp, moi = j.hp; agir(P, 1, { pw: pouvoir(0) }); for (let i = 0; i < 40 && P.fleches.length; i++) agir(P, 1);
  assert.ok(Math.abs(hp - a.hp - j.st.degats * B.degats * d.episodes.regles.tirAmi) < 0.01); assert.equal(j.hp, moi);
});

test('mage : la chaîne d\'éclairs saute de cible en cible, s\'arrête aux piliers et reste prête s\'il n\'y a rien', () => {
  const { P, j, cible } = mages(2, {}, TOUS), a = P.joueurs.get('j1'), F = j.pv[2];
  Object.assign(j, { x: 100, y: 280 }); Object.assign(a, { x: 260, y: 290 });
  const res = j.res; agir(P, 1, { pw: pouvoir(2) }); assert.deepEqual([j.cds[2], j.res], [0, res], 'rien à portée : pas dépensée');
  const l = [0, 1, 2, 3, 4, 5].map(i => cible(200 + i * 100, 280)), derriere = cible(60, 280), hp = a.hp;
  agir(P, 1, { pw: pouvoir(2) });
  assert.deepEqual(l.map(m => m.hp < 1e5), l.map((_, i) => i <= F.rebonds)); assert.equal(derriere.hp, 1e5); assert.equal(a.hp, hp, 'un allié ne risque rien');
  assert.equal(P.ev.find(e => e.k === 'foudre').pts.length, F.rebonds + 2);
  const p = ARENES.arene_ep1.piliers[0]; P.mobs = []; j.cds.fill(0); j.res = 100; Object.assign(j, { x: p.x - 80, y: p.y }); const cache = cible(p.x + 80, p.y);
  agir(P, 1, { pw: pouvoir(2) }); assert.equal(cache.hp, 1e5);
});

test('mage au nid : chaque attaque casse les œufs et ouvre les cocons sans blesser celui qui est dedans', () => {
  for (const i of [-1, 0, 1, 2, 3]) {
    const { P, j } = mages(2, { episode: NID }, TOUS), a = P.joueurs.get('j1');
    P.creerBoss(P.confEpisode(), 2); Object.assign(P.boss, { x: 800, y: 200, z: 0, st: 'rec', tm: 1e9 });
    const viser = { aim: 0, ax: 520, ay: 460 }, tirer = i < 0 ? { ...viser, fire: true } : { ...viser, pw: pouvoir(i) };
    Object.assign(j, { x: 420, y: 460 }); Object.assign(a, { x: 850, y: 420 });
    P.oeufs = [{ id: 900, x: 500, y: 460, sx: 0, sy: 0, r: 13, hp: 10, vol: 0, volT: 1, t: 99, mult: 1 }];
    agir(P, 40, tirer); assert.equal(P.oeufs.length, 0, 'œuf, attaque ' + i);
    Object.assign(a, { x: 500, y: 460 }); emballer(P, a); a.cocon.pv = 5; const hp = a.hp; j.cds.fill(0); j.res = 100; Object.assign(j, { x: 420, y: 460 });
    for (let n = 0; n < 40 && a.cocon; n++) agir(P, 1, n && i >= 0 ? viser : tirer);
    assert.equal(a.cocon, null, 'cocon, attaque ' + i); assert.equal(a.hp, hp);
  }
});

test('mage : l\'égide paie 30 % des coups en mana ; la brûlure peut achever un boss, qui le reste', () => {
  const { P, j } = mages(); j.st.talents.add('egide'); const hp = j.hp, res = j.res;
  P.blesserJoueur(j, 20, 0, 0); assert.ok(Math.abs(hp - j.hp - 14) < 1e-6 && Math.abs(res - j.res - 6) < 1e-6);
  j.res = 0; j.inv = 0; P.blesserJoueur(j, 20, 0, 0); assert.ok(Math.abs(hp - j.hp - 34) < 1e-6, 'sans mana, plus de protection');
  P.creerBoss(P.confEpisode(), 1); const b = P.boss; Object.assign(b, { hp: 0.1, feu: { t: 3, dps: 30 } }); Object.assign(j, { x: 200, y: 280, hp: 50 });
  P.step(DT); assert.equal(P.phase, 'victoire');
  for (let i = 0; i < 30 * 5.5; i++) { P.step(DT); assert.ok(b.dead > 0); }
  assert.equal(j.hp, 50);
});

// ---------- le paladin ----------
const PALADIN = ['sol_consacre', 'bouclier_sacre', 'marteau_de_lumiere', 'defi'];
function paladins(n = 1, opts = {}, choix = [], autre = 'archer') {
  const P = new Partie(d, opts);
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? autre : 'paladin', niveau: 1, choix: i ? [] : [...choix], pouvoirs: i ? [] : [...PALADIN] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT);
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) j.inv = 0;
  return { P, j: P.joueurs.get('j0'), a: P.joueurs.get('j1'), b: P.joueurs.get('j2'), cible: (x, y, k = 'squelette') => { const m = P.ajouterMob(k, x, y); m.hp = m.max = 1e5; m.cd = 1e9; return m; } };
}
const presque = (x, y, m) => assert.ok(Math.abs(x - y) < 0.01, `${m || ''} ${x} ≠ ${y}`);

test('paladin : le marteau qui touche soigne l\'allié blessé le plus proche, ou lui-même s\'il est seul', () => {
  const at = d.personnages.paladin.attaque, { P, j, a, b, cible } = paladins(3);
  Object.assign(j, { x: 400, y: 300, hp: 50 }); Object.assign(a, { x: 350, y: 300, hp: 50 }); Object.assign(b, { x: 300, y: 300, hp: 50 });
  agir(P, 10, { fire: true }); assert.equal(a.hp, 50, 'dans le vide : aucun soin');
  j.cd = 0; j.res = 100; const m = cible(440, 300), loin = cible(440 + j.st.portee + 40, 300);
  agir(P, 1, { fire: true }); assert.equal(j.res, 100 - at.cout); assert.equal(m.hp, 1e5, 'le coup est lent'); agir(P, 6);
  presque(1e5 - m.hp, j.st.degats); assert.equal(loin.hp, 1e5);
  assert.deepEqual([j.hp, a.hp, b.hp], [50, 50 + at.soin, 50]);
  // Le plus proche est indemne : c'est le suivant qui est soigné. Tous indemnes : rien, même si le paladin est blessé
  const coup = () => { j.cd = 0; j.res = 100; Object.assign(m, { x: 440, y: 300 }); agir(P, 7, { fire: true }); };
  a.hp = a.st.pvMax; coup(); assert.equal(b.hp, 50 + at.soin); b.hp = b.st.pvMax; coup(); assert.equal(j.hp, 50); assert.equal(a.hp, a.st.pvMax);
  // Personne à portée : il se soigne
  Object.assign(a, { x: 850, y: 100 }); Object.assign(b, { x: 850, y: 450 }); coup(); assert.equal(j.hp, 50 + at.soin);
  const s = paladins(1, {}, ['t_benediction']); Object.assign(s.j, { x: 400, y: 300, hp: 50 }); s.cible(440, 300); agir(s.P, 7, { fire: true }); assert.equal(s.j.hp, 52 + at.soin);
});

test('attaque de base : chaque coup affiché par le navigateur compte, même si le serveur a du retard ou que les entrées arrivent groupées', () => {
  for (const perso of Object.keys(d.personnages)) for (const parTick of [1, 26 / 30, 1.2]) {
    const P = new Partie(d); P.ajouterJoueur('j0', 'J', { perso, niveau: 1, choix: [] }).lv.fait = true; P.step(DT);
    P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9; const j = P.joueurs.get('j0');
    // Le navigateur : une entrée par période, un clic d'une seule période dès que sa propre recharge est finie
    let cd = 0, gestes = 0, coups = 0, seq = 0, du = 0;
    while (gestes < 12) {
      for (du += 1 / parTick; du >= 1; du--) { cd -= DT; const fire = cd <= 0; if (fire) { cd = j.st.cadence; gestes++; } P.entree('j0', { seq: ++seq, aim: 0, fire }); }
      j.res = j.st.ressourceMax; const n = P.ev.length; P.step(DT); coups += P.ev.slice(n).filter(e => e.k === 'coup' || e.k === 'shoot').length;
    }
    for (let i = 0; i < 10; i++) { const n = P.ev.length; P.step(DT); coups += P.ev.slice(n).filter(e => e.k === 'coup' || e.k === 'shoot').length; }
    assert.equal(coups, gestes, `${perso}, ${parTick.toFixed(2)} tick par entrée`);
  }
});

test('paladin : la charge arrête de face jets, flèches et boules de feu ; ailleurs les coups passent, réduits', () => {
  const c = d.personnages.paladin.roulade;
  const essai = (ang, quoi) => {
    const { P, j, a } = paladins(2); Object.assign(j, { x: 480, y: 280 }); Object.assign(a, { x: 850, y: 450 });
    agir(P, 1, { roll: true, mx: 1 }); assert.ok(j.roll > 0 && j.res <= 100 - c.cout); j.parade = null;      // hors parade parfaite, testée à part
    const x = j.x + Math.cos(ang) * 60, y = j.y + Math.sin(ang) * 60, cote = Math.abs(ang) > 1 ? c.vitesse : 0, v = { x, y, vx: cote - Math.cos(ang) * 580, vy: -Math.sin(ang) * 580, ang: ang + Math.PI };      // de côté : le tir suit sa course
    if (quoi === 'jet') P.jets.push({ id: 1, ...v, mult: 1, salve: 1 });
    else P.fleches.push({ id: 1, ...v, life: 1, dist: 0, r: 4, own: 'j1', dmg: 12, k: 'n', perce: null, boum: quoi === 'boum' ? { rayon: 65, degats: 2, recul: 10 } : null });
    const hp = j.hp; for (let i = 0; i < 5; i++) agir(P, 1);
    return { P, j, perte: hp - j.hp, pare: P.ev.some(e => e.k === 'pare'), reste: P.jets.length + P.fleches.length };
  };
  for (const quoi of ['jet', 'fleche', 'boum']) for (const ang of [0, 0.7, -0.7]) { const r = essai(ang, quoi); assert.ok(r.pare && r.perte === 0 && !r.reste && r.j.imm <= 0, quoi + ' de face'); assert.ok(!r.P.ev.some(e => e.k === 'boum')); }
  for (const quoi of ['jet', 'fleche']) { const r = essai(Math.PI / 2, quoi); assert.ok(!r.pare && r.perte > 0, quoi + ' de côté'); }
  // Pas invincible au contact, mais les coups sont réduits de moitié (et de l'armure de son aura)
  const { P, j } = paladins(); Object.assign(j, { x: 480, y: 280 }); agir(P, 1, { roll: true, mx: 1 }); const hp = j.hp;
  P.blesserJoueur(j, 40, 0, 0); presque(hp - j.hp, 40 * c.degatsRecus / (1 + d.pouvoirs.passifs.aura_sacree.armure / 100));
  // Même distance pour le serveur et la prédiction du navigateur, piliers compris ; englué, il ne charge pas
  const q = { x: 200, y: 185, r: 12, roll: 0, rollCd: 0, charge: 0, kx: 0, ky: 0, res: 100, resD: 0, lent: 0, imm: 0 }, S = paladins(); Object.assign(S.j, { x: 200, y: 185 });
  for (let i = 0; i < 15; i++) { bougerJoueur(q, { mx: 1, my: 0, aim: 0, roll: !i }, DT, S.j.st, ARENES.arene_ep1); agir(S.P, 1, { mx: 1, roll: !i }); }
  presque(q.x, S.j.x); presque(q.y, S.j.y); presque(q.res, S.j.res); assert.ok(q.x > 270);
  Object.assign(S.j, { x: 480, y: 280, roll: 0, imm: 9 }); agir(S.P, 1, { roll: true, mx: 1 }); assert.equal(S.j.x, 480);
  assert.equal(paladins(1, {}, ['t_rempart']).j.st.rouladeCout, c.cout - 8);
});

test('paladin : l\'aura donne de l\'armure de près et accélère la relève', () => {
  const pa = d.pouvoirs.passifs.aura_sacree, { P, j, a } = paladins(2);
  Object.assign(j, { x: 300, y: 300 }); Object.assign(a, { x: 400, y: 300 }); agir(P, 1);
  let hp = a.hp; P.blesserJoueur(a, 24, 0, 0); presque(hp - a.hp, 24 * 100 / (100 + pa.armure)); assert.equal(P.instantane().j[1].au, 1);
  Object.assign(a, { x: 300 + pa.rayon + 40, inv: 0, kx: 0, ky: 0 }); agir(P, 1); hp = a.hp; P.blesserJoueur(a, 24, 0, 0); presque(hp - a.hp, 24);
  // Relève : le paladin relève plus vite, et un allié aussi quand le paladin est debout à côté
  const duree = (choix, aider) => {
    const s = paladins(3, {}, choix); Object.assign(s.j, { x: 300, y: 300 }); Object.assign(s.a, { x: 320, y: 300 }); Object.assign(s.b, { x: aider ? 340 : 850, y: 300 }); s.P.tomber(s.a);
    let n = 0; for (; s.a.etat !== 'ok' && n < 200; n++) { if (aider) s.P.entree('j2', { seq: n + 1, rel: true }); agir(s.P, 1, { rel: !aider }); }
    return n * DT;
  };
  const T = d.episodes.regles.tempsRelever;
  for (const aider of [false, true]) assert.ok(Math.abs(duree([], aider) - T / pa.releve) < 0.1);
  assert.ok(Math.abs(duree(['t_secours'], false) - T / pa.releve / 2) < 0.1);
});

test('paladin : sol consacré, il soigne les alliés et brûle les ennemis sans les arrêter', () => {
  const { P, j, a, cible } = paladins(2), S = j.pv[0];
  Object.assign(j, { x: 400, y: 300, hp: 50 }); Object.assign(a, { x: 440, y: 300, hp: 50 }); const m = cible(400, 340), loin = cible(400 + S.rayon + 60, 300);
  agir(P, 1, { pw: pouvoir(0) }); assert.equal(j.res, 100 - S.cout); assert.equal(P.instantane().z[0].k, 's');
  for (let i = 0; i < 30; i++) { Object.assign(m, { x: 400, y: 340 }); Object.assign(loin, { x: 400 + S.rayon + 60, y: 300 }); agir(P, 1); }
  assert.ok(Math.abs(a.hp - 50 - S.soin) < 0.3); assert.equal(j.hp, 50, 'pas lui quand un allié est proche');
  assert.ok(Math.abs(1e5 - m.hp - j.st.degats * S.degats) < 1); assert.ok(m.hurt <= 0); assert.equal(loin.hp, 1e5); assert.equal(P.instantane().m[0].sa, 1);
  Object.assign(a, { x: 850, y: 100 }); P.mobs = []; const hp = j.hp; agir(P, 30); assert.ok(Math.abs(j.hp - hp - S.soin) < 0.3, 'seul : lui aussi');
  agir(P, 30 * S.duree); assert.equal(P.zones.length, 0);
  const T = paladins(1, {}, ['u_sol', 'u_bouclier']); presque(T.j.pv[0].rayon, S.rayon * 1.4); assert.equal(T.j.pv[1].absorbe, j.pv[1].absorbe + 20);
  // Il peut achever le boss
  const B = paladins(); B.P.creerBoss(B.P.confEpisode(), 1); Object.assign(B.P.boss, { x: 480, y: 280, hp: 0.1 }); Object.assign(B.j, { x: 430, y: 280 }); agir(B.P, 2, { pw: pouvoir(0) }); assert.equal(B.P.phase, 'victoire');
});

test('paladin : bouclier sacré sur l\'allié visé, il absorbe coups, poison et tir ami, puis cède', () => {
  const { P, j, a, b } = paladins(3), B = j.pv[1];
  Object.assign(j, { x: 400, y: 300 }); Object.assign(a, { x: 300, y: 300 }); Object.assign(b, { x: 500, y: 300 });
  agir(P, 1, { pw: pouvoir(1), ax: 510, ay: 310 }); assert.ok(b.bouclier && !a.bouclier && !j.bouclier); assert.equal(P.instantane().j[2].bo, B.absorbe);
  Object.assign(b, { x: 850, y: 450 }); agir(P, 1); const hp = b.hp;      // hors de l'aura, pour des dégâts exacts
  assert.ok(P.blesserJoueur(b, 10, 0, 0, true)); assert.equal(b.hp, hp); presque(b.bouclier.pv, B.absorbe - 10); assert.equal(b.kx, 0);
  P.drainer(b, 5); presque(b.bouclier.pv, B.absorbe - 15); assert.equal(b.hp, hp);
  b.inv = 0; P.blesserJoueur(b, B.absorbe, 0, 0); assert.equal(b.bouclier, null); presque(hp - b.hp, 15, 'le surplus passe'); assert.ok(P.ev.some(e => e.k === 'brise'));
  // Seul : sur lui-même ; il disparaît avec le temps
  Object.assign(a, { x: 850, y: 100 }); j.cds.fill(0); j.res = 100; agir(P, 1, { pw: pouvoir(1), ax: 850, ay: 100 }); assert.ok(j.bouclier); agir(P, 30 * B.duree + 1); assert.equal(j.bouclier, null);
});

test('paladin : marteau de lumière qui soigne au passage, défi qui attire les monstres et le boss', () => {
  const { P, j, a, cible } = paladins(2), [, , M, D] = j.pv;
  Object.assign(j, { x: 300, y: 300, hp: 60 }); Object.assign(a, { x: 400, y: 300, hp: 50 }); const l = [cible(350, 300), cible(460, 300)];
  agir(P, 1, { pw: pouvoir(2) }); for (let i = 0; i < 40 && P.fleches.length; i++) agir(P, 1);
  assert.equal(a.hp, 50 + M.soin); assert.equal(j.hp, 60); for (const m of l) presque(1e5 - m.hp, j.st.degats * M.degats);
  Object.assign(a, { x: 850, y: 100 }); j.cds.fill(0); j.res = 100; agir(P, 1, { pw: pouvoir(2) }); assert.equal(j.hp, 60 + M.soin, 'seul : lui-même');
  // Défi : le squelette collé à l'allié se retourne vers le paladin, puis reprend sa cible
  P.mobs = []; Object.assign(j, { x: 300, y: 300 }); Object.assign(a, { x: 450, y: 300, inv: 1e9 }); const m = cible(420, 300), dist = () => Math.hypot(m.x - j.x, m.y - j.y);
  P.creerBoss(P.confEpisode(), 2); Object.assign(P.boss, { x: 400, y: 200, cible: 'j1', tm: 1e9 }); P.spawnT = 1e9; j.inv = 1e9;
  j.cds.fill(0); j.res = 100; const d0 = dist(); agir(P, 1, { pw: pouvoir(3) }); assert.equal(j.st.armure, D.armureBoost); assert.equal(P.boss.cible, 'j0');
  agir(P, 30); assert.ok(dist() < d0 - 20); assert.equal(P.instantane().m[0].df, 1);
  agir(P, 30 * D.duree); assert.equal(m.defi, null); assert.equal(j.st.armure, 0);
  P.boss.defi = { id: 'j0', t: 9 }; j.inv = 0; P.tomber(j); agir(P, 1); assert.equal(P.boss.cible, 'j1', 'paladin à terre : le défi tombe');
});

test('paladin au nid : attaque, sol consacré et marteau de lumière cassent les œufs et ouvrent les cocons', () => {
  for (const i of [-1, 0, 2]) {
    const { P, j, a } = paladins(2, { episode: NID });
    P.creerBoss(P.confEpisode(), 2); Object.assign(P.boss, { x: 800, y: 200, z: 0, st: 'rec', tm: 1e9 });
    const e = i < 0 ? { fire: true } : { pw: pouvoir(i) };
    Object.assign(j, { x: 420, y: 460 }); Object.assign(a, { x: 850, y: 420 });
    P.oeufs = [{ id: 900, x: 465, y: 460, sx: 0, sy: 0, r: 13, hp: 10, vol: 0, volT: 1, t: 99, mult: 1 }];
    agir(P, 40, e); assert.equal(P.oeufs.length, 0, 'œuf, attaque ' + i);
    Object.assign(a, { x: 470, y: 460 }); emballer(P, a); a.cocon.pv = 5; const hp = a.hp; j.cds.fill(0); j.res = 100; P.zones = []; Object.assign(j, { x: 420, y: 460 });
    agir(P, 40, e); assert.equal(a.cocon, null, 'cocon, attaque ' + i); assert.ok(a.hp >= hp);
  }
});

test('mort du boss avec plusieurs zones au sol : la partie continue', () => {
  for (const boum of [null, { rayon: 95, degats: 4.5, recul: 30 }]) {
    const { P, j } = mages(); P.creerBoss(P.confEpisode(), 1); Object.assign(P.boss, { x: 480, y: 280, hp: 0.1 }); Object.assign(j, { x: 200, y: 280 });
    for (let i = 0; i < 2; i++) P.zones.push({ id: P.nid++, x: 480, y: 280, r: 90, delai: 0.01, tm: 2, dps: 30, own: 'j0', boum });
    for (let i = 0; i < 3; i++) P.step(DT);
    assert.equal(P.phase, 'victoire'); assert.equal(P.zones.length, 0);
  }
});

test('récompenses : chacun ne reçoit que celles de son personnage', () => {
  for (const perso of Object.keys(d.personnages)) {
    const vus = new Set(), P = new Partie(d); const j = P.ajouterJoueur('a', 'A', { perso, niveau: 1, choix: [] });
    for (let i = 0; i < 300; i++) { j.lv = null; P.genererNiveau(j); assert.equal(j.lv.choix.length, 4); j.lv.choix.forEach(c => vus.add(c)); }
    assert.ok([...vus].every(c => !d.objetsParId[c].perso || d.objetsParId[c].perso === perso));
    assert.ok([...vus].some(c => d.objetsParId[c].perso === perso));
  }
  for (const o of d.levelup.objets) if (o.pouvoir) assert.equal(o.perso, d.pouvoirs.pouvoirs[o.pouvoir].perso);
});

test('nid : plus haut que la salle du Gardien, et on peut marcher et tirer jusqu\'à ses murs', () => {
  const M = ARENES.nid.murs;
  assert.ok(M.y1 - M.y0 >= 1.5 * (A.y1 - A.y0));
  for (const [sens, bord] of [[-1, M.y0], [1, M.y1]]) {
    const P = nid(1), j = P.joueurs.get('j0'); Object.assign(j, { x: 440, y: bord - sens * 40 });
    for (let i = 1; i <= 30; i++) { P.entree('j0', { seq: i, mx: 0, my: sens, aim: 0 }); P.step(DT); }
    assert.equal(j.y, bord - sens * j.r);
    P.fleches.push({ id: 1, x: 440, y: bord - sens * 30, vx: 0, vy: sens * 300, ang: 0, life: 1, dist: 0, own: 'j0', dmg: 1, k: 'n', perce: null, lent: 0 });
    P.step(DT); assert.equal(P.fleches.length, 1); for (let i = 0; i < 4; i++) P.step(DT); assert.equal(P.fleches.length, 0);
  }
  for (const z of ARENES.nid.toiles) assert.ok(z.y - z.r > M.y0 - 30 && z.y + z.r < M.y1 + 40);
});

// ---------- parade parfaite ----------
const PAR = d.pouvoirs.parade, PERSOS = Object.keys(d.personnages);
function duel(perso, opts = {}, n = 1) {
  const P = new Partie(d, { alea: () => 0.5, ...opts });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) j.inv = 0;
  const j = P.joueurs.get('j0'); Object.assign(j, { x: 400, y: 300, res: 50 });
  return { P, j, a: P.joueurs.get('j1') };
}
const parfaites = P => P.ev.filter(e => e.k === 'parfait');
const ticks = s => Math.round(s * 30);

test('parade parfaite : esquiver juste avant le coup ralentit le monstre et rend de la ressource, pour chaque personnage', () => {
  for (const perso of PERSOS) for (const k of ['squelette', 'araignee', 'venimeuse']) {
    const { P, j } = duel(perso), s = d.episodes.monstres[k], hp = j.hp; j.st.regenRessource = 0;
    const m = P.ajouterMob(k, 400 - s.rayon - j.r - 5, 300); m.cd = 0.1;
    agir(P, 1, { roll: true, mx: 1 }); agir(P, 5);
    const [e] = parfaites(P); assert.ok(e, `${perso} contre ${k}`); assert.equal(parfaites(P).length, 1);
    assert.equal(j.hp, hp); assert.ok(m.fige > PAR.dureeBoss); assert.ok(m.cd > s.cadence * 0.8, 'le coup est parti dans le vide');
    presque(j.res, Math.min(j.st.ressourceMax, 50 - j.st.rouladeCout + PAR.ressource[perso])); assert.equal(e.g, PAR.ressource[perso]);
    assert.equal(j.rollCd, 0, 'roulade rechargée'); assert.equal(P.instantane().m[0].ra, PAR.vitesse);
  }
});

test('parade parfaite : trop tôt, trop tard, déjà intouchable ou hors de portée, l\'esquive reste une simple esquive', () => {
  const essai = (cd, avant = () => {}, x = 372) => { const { P, j } = duel('archer'); const m = P.ajouterMob('squelette', x, 300); m.cd = cd; avant(j, P); agir(P, 1, { roll: true, mx: 1 }); agir(P, 12); return { n: parfaites(P).length, m, j }; };
  assert.equal(essai(0.1).n, 1);
  assert.equal(essai(PAR.fenetre + 0.1).n, 0, 'trop tôt'); assert.equal(essai(0.1).m.fige > 0, true);
  assert.equal(essai(0.1, j => { j.inv = 0.6; }).n, 0, 'déjà intouchable');
  assert.equal(essai(0, () => {}, 330).n, 0, 'trop loin');
  const { P, j } = duel('archer'); P.ajouterMob('squelette', 372, 300).cd = 0; agir(P, 1); assert.ok(j.hp < 100); agir(P, 1, { roll: true, mx: 1 }); agir(P, 8);
  assert.equal(parfaites(P).length, 0, 'trop tard : le coup a porté');
});

test('parade parfaite : le temps passe au ralenti pour l\'ennemi seul, puis reprend', () => {
  const { P, j } = duel('archer'); j.inv = 1e9; const [m, o] = [270, 330].map(y => P.ajouterMob('squelette', 600, y));
  m.fige = 1; m.cd = o.cd = 5; Object.assign(j, { x: 100, y: 300 });
  agir(P, 15); presque((600 - m.x) / (600 - o.x), PAR.vitesse); presque((5 - m.cd) / (5 - o.cd), PAR.vitesse);
  agir(P, 16); const x = m.x, xo = o.x; agir(P, 10); assert.ok(Math.abs((x - m.x) - (xo - o.x)) < 0.5, 'vitesse retrouvée');
});

test('parade parfaite : saut, tourbillon et contact du Gardien, chute de la Matriarche ; le boss est ralenti', () => {
  for (const perso of PERSOS) {
    for (const st of ['leap', 'swind', 'contact', 'chute']) {
      const ep = st === 'chute' ? NID : 1, { P, j } = duel(perso, { episode: ep }), hp = j.hp;
      P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; j.inv = 0; const b = P.boss;
      if (st === 'contact') Object.assign(b, { x: 400 - b.r - j.r - 10, y: 300, st: 'walk', tm: 9, face: 0 });
      else Object.assign(b, { x: 380, y: 300, z: 0, st, tm: 0.1, td: 0.3, sx: 380, sy: 300, tx: 380, ty: 300, ar: 95 });
      agir(P, 1, { roll: true, mx: 1 }); agir(P, 5);
      assert.equal(parfaites(P).length, 1, `${perso}, ${st}`); assert.equal(j.hp, hp, `${perso}, ${st}`);
      assert.ok(b.fige > PAR.dureeBoss * 0.7); assert.equal(P.instantane().b.ra, PAR.vitesse);
      if (st !== 'contact') { const tm = b.tm; assert.equal(b.st, 'rec'); agir(P, 3); presque(tm - b.tm, 0.1 * PAR.vitesse); }
    }
  }
});

// ---------- squelette explosif ----------
const EX = d.episodes.monstres.explosif, BOUM = EX.explosion;

test('squelette explosif : un sur dix au niveau 1, jamais au niveau 4', () => {
  let n = 0; const P = partieA(1), Q = partieA(1, { episode: NID });
  for (let i = 0; i < 6000; i++) { n += P.variante('squelette') === 'explosif' ? 1 : 0; assert.notEqual(Q.variante('araignee'), 'explosif'); }
  assert.ok(Math.abs(n / 6000 - d.episodes.episodes[0].variante.chance) < 0.025, `${n} sur 6000`);
});

test('squelette explosif : s\'arrête près du joueur, saute après la mèche, et blesse tout ce qui l\'entoure', () => {
  const { P, j } = duel('archer'), hp = j.hp;
  const m = P.ajouterMob('explosif', 300, 300), s = P.ajouterMob('squelette', 300, 360), loin = P.ajouterMob('squelette', 700, 300); m.cd = 0; s.cd = loin.cd = 9;
  jusqua(P, () => m.bombe); const x = m.x; assert.equal(j.hp, hp, 'il ne frappe pas'); assert.equal(P.instantane().bb[0].m, m.id);
  agir(P, ticks(BOUM.meche) - 2); assert.equal(j.hp, hp); presque(m.x, x);
  Object.assign(s, { x: x - 30, y: 330 }); agir(P, 3);
  presque(hp - j.hp, BOUM.degats); assert.ok(!P.mobs.includes(m) && !P.mobs.includes(s)); assert.ok(P.mobs.includes(loin)); assert.equal(P.bombes.length, 0);
  assert.equal(P.ev.filter(e => e.k === 'explose').length, 1);
});

test('squelette explosif : tué, il explose un peu plus tard ; on a le temps de s\'écarter, et les explosions s\'enchaînent', () => {
  const { P, j } = duel('archer'), hp = j.hp, m = P.ajouterMob('explosif', 440, 300), v = P.ajouterMob('explosif', 470, 340); v.cd = 9; m.hp = 0;
  agir(P, 1); assert.ok(!P.mobs.includes(m)); assert.equal(P.bombes.length, 1);
  agir(P, ticks(BOUM.delaiMort) + 2, { mx: -1 }); assert.equal(j.hp, hp, 'écarté en marchant'); assert.ok(!P.mobs.includes(v)); assert.equal(P.bombes.length, 1, 'le voisin saute à son tour');
  agir(P, ticks(BOUM.delaiMort) + 2, { mx: -1 }); assert.equal(P.ev.filter(e => e.k === 'explose').length, 2); assert.equal(P.bombes.length, 0);
  // Tué mèche allumée : une seule explosion
  const Q = duel('archer'), q = Q.P.ajouterMob('explosif', 430, 300); q.cd = 0; agir(Q.P, 2); assert.ok(q.bombe); q.hp = 0; agir(Q.P, 40);
  assert.equal(Q.P.ev.filter(e => e.k === 'explose').length, 1);
});

test('squelette explosif : parade parfaite et roulade contre l\'explosion, pour chaque personnage', () => {
  for (const perso of PERSOS) {
    const { P, j } = duel(perso), hp = j.hp; P.amorcer(400, 300, BOUM, 0.1, 1, null, 1);
    agir(P, 1, { roll: true, mx: 1 }); agir(P, 5); assert.equal(parfaites(P).length, 1, perso); assert.equal(j.hp, hp, perso);
  }
});

test('squelette explosif : blesse le Gardien, peut l\'achever, et plus rien n\'explose après la victoire', () => {
  const { P, j } = duel('archer'); Object.assign(j, { x: 150, y: 400 }); P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; const b = P.boss, hp = b.hp;
  const poser = () => P.amorcer(b.x + 40, b.y, BOUM, 0.02, 1, null, 1);
  poser(); agir(P, 1); presque(hp - b.hp, BOUM.degatsMonstres);
  b.hp = 1; poser(); poser(); P.ajouterMob('explosif', 600, 300); agir(P, 1); assert.equal(P.phase, 'victoire'); agir(P, 30);
  assert.equal(P.ev.filter(e => e.k === 'explose').length, 2); assert.deepEqual([P.bombes.length, P.mobs.length], [0, 0]);
});

// ---------- charge du Gardien ----------
const CH = d.episodes.monstres.gardien.charge;
/** Le Gardien prépare sa charge vers le joueur j0, posé en (x, y) ; les autres joueurs sont à l'écart. */
function charge(bx, by, x, y, n = 1, perso = 'archer') {
  const o = duel(perso, {}, n), { P, j } = o; Object.assign(j, { x, y });
  P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; j.inv = 0;
  Object.assign(P.boss, { x: bx, y: by, st: 'cwind', tm: CH.preparation, td: CH.preparation, vr: 0, face: Math.atan2(y - by, x - bx), cible: 'j0' });
  return { ...o, b: P.boss };
}
const jusqua = (P, cond, e = {}) => { for (let i = 0; i < 150 && !cond(); i++) agir(P, 1, e); assert.ok(cond()); };

test('charge du Gardien : choisie de loin seulement, à la place du saut', () => {
  for (const [alea, x, st] of [[0, 800, 'cwind'], [0.99, 800, 'wind'], [0, 560, 'swind']]) {
    const { P, j } = duel('archer', {}); Object.assign(j, { x, y: 280 });
    P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; P.alea = () => alea; P.boss.tm = 0.01; P.step(DT);
    assert.equal(P.boss.st, st);
  }
});

test('charge du Gardien : touche une seule fois, renverse les squelettes, puis freine ou s\'étourdit contre un mur', () => {
  // Assez de place derrière la cible : il freine
  const { P, j, b } = charge(300, 280, 500, 280), hp = j.hp, m = P.ajouterMob('squelette', 400, 280); m.cd = 9;
  jusqua(P, () => b.st === 'rec'); presque(hp - j.hp, CH.degats); assert.ok(!P.mobs.includes(m)); presque(b.x, 500 + CH.elan);
  assert.ok(!P.ev.some(e => e.k === 'choc'));
  // Cible près du mur : il s'y arrête, étourdi plus longtemps
  const Q = charge(600, 280, 850, 280); jusqua(Q.P, () => Q.b.st === 'sonne'); presque(Q.b.x, A.x1 - Q.b.r); presque(Q.b.tm, CH.etourdi);
  assert.equal(Q.P.ev.filter(e => e.k === 'choc').length, 1); jusqua(Q.P, () => Q.b.st === 'walk');
  // Un pilier l'arrête avant sa cible
  const q = PILIERS[1], V = charge(500, q.y, q.x + 60, q.y), pv = V.j.hp; jusqua(V.P, () => V.b.st === 'sonne'); presque(V.b.x, q.x - q.r - V.b.r); assert.equal(V.j.hp, pv);
});

test('charge du Gardien : suit sa cible, puis garde sa direction une fois verrouillée ; on l\'esquive en marchant', () => {
  const { P, j, b } = charge(250, 280, 550, 280), hp = j.hp;
  j.y = 330; jusqua(P, () => b.vr); presque(b.face, Math.atan2(50, 300)); assert.equal(P.instantane().b.vr, 1);
  const { tx, ty } = b; jusqua(P, () => b.st === 'rec' || b.st === 'sonne', { mx: 0, my: -1 });
  assert.equal(j.hp, hp); presque(b.x, tx); presque(b.y, ty);
});

test('charge du Gardien : parade parfaite, une seule fois, et le reste de la charge se fait au ralenti', () => {
  for (const perso of PERSOS) {
    const { P, j, b } = charge(250, 280, 550, 280, 1, perso), hp = j.hp;
    jusqua(P, () => b.st === 'charge' && 550 - b.x < b.r + j.r + 40); agir(P, 1, { roll: true, my: 1 }); agir(P, 5);
    assert.equal(parfaites(P).length, 1, perso); assert.equal(j.hp, hp, perso); assert.ok(b.fige > 0); assert.equal(b.st, 'charge');
    const x = b.x; agir(P, 1); presque(b.x - x, CH.vitesse * PAR.vitesse * DT);
    jusqua(P, () => b.st !== 'charge'); assert.equal(j.hp, hp, perso);
  }
});

test('distance libre : murs et piliers', () => {
  presque(distanceLibre(480, 280, 0, 34), A.x1 - 34 - 480); presque(distanceLibre(480, 280, -Math.PI / 2, 34), 280 - 34 - A.y0);
  const q = PILIERS[0]; presque(distanceLibre(q.x + 200, q.y, Math.PI, 34), 200 - q.r - 34); assert.ok(distanceLibre(q.x + 60, q.y, 0, 34) > 300, 'dos au pilier');
});

test('parade parfaite : jets de toile, de face comme de dos ; toile et nuage si l\'esquive en fait sortir', () => {
  for (const perso of PERSOS) for (const sens of [1, -1]) {
    const { P, j } = duel(perso, { episode: NID }), hp = j.hp; Object.assign(j, { x: 440, y: 470 });
    P.creerBoss(P.confEpisode(), 1); Object.assign(P.boss, { x: 800, y: 100, z: 0, st: 'rec', tm: 9 });
    P.jets.push({ id: 1, x: 440 - 70, y: 470, vx: 580, vy: 0, ang: 0, mult: 1, salve: 1 });
    agir(P, 1, { roll: true, mx: sens }); agir(P, 20);
    assert.equal(parfaites(P).length, 1, `${perso} ${sens}`); assert.equal(j.hp, hp); assert.ok(j.imm <= 0); assert.ok(P.boss.fige > 0); assert.equal(P.jets.length, 0, 'le jet est défait');
  }
  for (const k of ['toile', 'poison']) for (const [dx, n] of [[-60, 1], [0, 0]]) {      // parti du bord : dehors ; parti du milieu : encore dedans
    const { P, j } = duel('archer', { episode: NID }); Object.assign(j, { x: 440, y: 470 });
    P.creerBoss(P.confEpisode(), 1); Object.assign(P.boss, { x: 800, y: 100, z: 0, st: 'rec', tm: 9 });
    P.nappes.push({ id: 1, k, x: 440 + dx, y: 470, sx: 0, sy: 0, r: 130, vol: 0.1, volT: 0.5, t: 7, duree: 7, ralenti: 0, dps: 0 });
    agir(P, 1, { roll: true, mx: 1 }); agir(P, 5); assert.equal(parfaites(P).length, n, k + dx);
  }
});

test('parade parfaite : une seule récompense par esquive, tous les attaquants ralentis, rien contre le tir ami', () => {
  const { P, j, a } = duel('archer', {}, 2); Object.assign(a, { x: 850, y: 100 });
  const l = [[372, 300], [400, 272], [400, 328]].map(([x, y]) => { const m = P.ajouterMob('squelette', x, y); m.cd = 0.05; return m; });
  agir(P, 1, { roll: true, mx: 1 }); agir(P, 5);
  assert.equal(parfaites(P).length, 1); assert.ok(l.every(m => m.fige > 0)); presque(j.res, 50 - 25 + PAR.ressource.archer);
  // Un monstre qui frappe l'allié d'à côté n'est pas détourné par l'esquive
  P.mobs = []; P.ev = []; agir(P, 30); Object.assign(j, { x: 400, y: 300, res: 100, inv: 0 }); Object.assign(a, { x: 400, y: 345, inv: 0 });
  P.ajouterMob('squelette', 400, 326).cd = 0.05; const hp = a.hp; agir(P, 1, { roll: true, mx: 1 }); agir(P, 5); assert.ok(a.hp < hp); assert.equal(parfaites(P).length, 0);
  P.mobs = []; agir(P, 30); Object.assign(j, { x: 400, y: 300, res: 100, inv: 0 });
  P.fleches.push({ id: 9, x: 340, y: 300, vx: 600, vy: 0, ang: 0, life: 1, dist: 0, r: 4, own: 'j1', dmg: 12, k: 'n', perce: null });
  agir(P, 1, { roll: true, mx: 1 }); agir(P, 5); assert.equal(parfaites(P).length, 0);
});
