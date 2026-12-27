// Tests de la simulation (sans réseau)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { DT, CENTRE } from '../shared/arene.js';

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
