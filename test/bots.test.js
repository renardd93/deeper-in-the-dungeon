// Tests des bots alliés : récompenses, combat, entraide, défaite, place laissée à un joueur, puis salon avec un serveur réel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { rattraper } from '../server/bots.js';
import { emballer } from '../server/matriarche.js';
import { saisir } from '../server/crypte.js';
import { demarrer } from '../server/index.js';
import { DT } from '../shared/arene.js';

const d = chargerDonnees(), PERSOS = Object.keys(d.personnages), R = d.episodes.regles, numeroDe = arene => d.episodes.episodes.find(e => e.arene === arene).numero;
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const profil = perso => ({ perso, niveau: 1, choix: [] });
const jusqua = (P, cond, secondes) => { for (let i = 0; i < secondes * 30 && !cond(); i++) P.step(DT); return cond(); };

/** Une joueuse immobile (j) et des bots, combat commencé sans aucun monstre */
function groupe(bots, { episode = 1, alea = hasard(5), boss = false } = {}) {
  const P = new Partie(d, { episode, alea });
  const j = P.ajouterJoueur('j', 'Alice', profil('archer'));
  const b = bots.map((perso, i) => P.ajouterJoueur('b' + i, 'Bot ' + i, profil(perso), true));
  P.choisir('j', j.lv.choix[0]); P.step(DT);
  assert.equal(P.phase, 'entree');
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  if (P.eau) P.eau.t = 1e9;
  if (boss) { P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; }
  for (const o of P.joueurs.values()) { o.inv = 0; o.hp = o.st.pvMax; }
  P.ev.length = 0;
  return { P, j, b };
}

// ---------- récompenses ----------
test('un bot choisit seul ses récompenses, le groupe n\'attend que les joueurs', () => {
  const P = new Partie(d, { alea: hasard(1) }), j = P.ajouterJoueur('j', 'Alice', profil('archer'));
  PERSOS.forEach((p, i) => P.ajouterJoueur('b' + i, 'Bot', profil(p), true));
  for (let i = 0; i < 60; i++) P.step(DT);
  assert.equal(P.phase, 'niveau', 'la joueuse n\'a pas encore choisi');
  for (const b of P.joueurs.values()) if (b.bot) { assert.equal(b.profil.niveau, 2); assert.equal(b.profil.choix.length, 1); }
  P.choisir('j', j.lv.choix[0]); P.step(DT);
  assert.equal(P.phase, 'entree');
});

test('un bot rattrape le nombre de récompenses de l\'hôte, avec des pouvoirs de son personnage', () => {
  for (const perso of PERSOS) {
    const P = new Partie(d, { alea: hasard(2) }), b = P.ajouterJoueur('b', 'Bot', profil(perso), true);
    rattraper(P, b, 30);
    assert.equal(b.profil.choix.length, 30); assert.equal(b.profil.niveau, 31);
    assert.equal(b.pv.length, d.personnages[perso].maxPouvoirs, `${perso} a pris tous ses pouvoirs`);
    for (const id of b.profil.choix) { const o = d.objetsParId[id]; assert.ok(!o.perso || o.perso === perso, id); }
    assert.ok(b.lv && !b.lv.fait, 'il lui reste la récompense de cet épisode');
  }
});

// ---------- combat ----------
for (const { numero } of d.episodes.episodes) test(`quatre bots gagnent des parties entières au niveau ${numero}, sans rester bloqués`, () => {
  let gagnes = 0;
  for (let s = 1; s <= 3; s++) {
    const P = new Partie(d, { episode: numero, alea: hasard(s * 101) });
    PERSOS.forEach((p, i) => rattraper(P, P.ajouterJoueur('b' + i, 'Bot', profil(p), true), numero - 1));
    assert.ok(jusqua(P, () => P.phase === 'victoire' || P.phase === 'echec', 420), `partie ${s} sans fin`);
    if (P.phase === 'victoire') gagnes++;
    P.ev.length = 0;
  }
  assert.ok(gagnes >= 1, `${gagnes}/3`);
});

test('chaque personnage bat seul quelques squelettes et esquive leurs coups', () => {
  for (const perso of PERSOS) {
    const { P, j, b: [b] } = groupe([perso]);
    Object.assign(j, { x: 100, y: 500, inv: 1e9 }); Object.assign(b, { x: 480, y: 420 });
    for (const x of [380, 480, 580]) P.ajouterMob('squelette', x, 220);
    assert.ok(jusqua(P, () => !P.mobs.length, 40), `${perso} : il reste ${P.mobs.length} squelettes`);
    assert.equal(b.etat, 'ok', perso); assert.ok(b.hp > b.st.pvMax * 0.4, `${perso} : ${b.hp} PV`);
  }
});

test('un bot ne tire pas à travers une alliée : il se décale d\'abord', () => {
  for (const perso of PERSOS) {
    const { P, j, b: [b] } = groupe([perso]);
    Object.assign(j, { x: 480, y: 360 }); Object.assign(b, { x: 480, y: 440 });
    const m = P.ajouterMob('squelette', 480, 200); Object.assign(m, { hp: 400, max: 400, cd: 1e9, sp: 0 });
    const x = m.x, y = m.y, hp = j.hp;
    for (let i = 0; i < 300 && P.mobs.includes(m); i++) { P.step(DT); Object.assign(m, { x, y, cd: 1e9 }); }
    assert.equal(j.hp, hp, `${perso} a blessé son alliée`); assert.ok(m.hp < 400, `${perso} n'a jamais attaqué`);
  }
});

// ---------- entraide ----------
test('niveau 8 : un bot ne se fait pas avaler par le trou noir, même quand une comète tourne', () => {
  for (const perso of Object.keys(d.personnages)) for (let g = 1; g <= 3; g++) {
    const P = new Partie(d, { episode: 8, alea: hasard(g * 31) }), j = P.ajouterJoueur('b0', 'B', { perso, choix: [], pouvoirs: [], niveau: 8 }, true); rattraper(P, j, 7);
    for (let i = 0; i < 20 * 30 && !(P.boss && P.boss.st !== 'entree'); i++) P.step(DT);
    const b = P.boss, T = d.episodes.monstres.mangeur.trou, C = P.arene.centre, trou = () => b.trou ||= { a: Math.atan2(j.y - C.y, j.x - C.x) + 0.9, x: 0, y: 0, w: -T.vitesse / T.orbite, r: T.rayonMax, portee: T.portee, ouvert: true, t: 1e9, age: 9 };
    for (let i = 0; i < 40 * 30; i++) { if (!b.nova && b.st !== 'avaleTout') trou(); b.hp = b.max; j.hp = j.st.pvMax; P.step(DT); assert.ok(!P.ev.some(e => e.k === 'trouavale'), `${perso}, graine ${g}, ${Math.round(i / 30)} s`); P.ev.length = 0; }
  }
});

test('un bot relève une alliée à terre, même au milieu des monstres', () => {
  for (const perso of PERSOS) {
    const { P, j, b: [b] } = groupe([perso]);
    Object.assign(j, { x: 480, y: 470 }); Object.assign(b, { x: 250, y: 470 });
    P.ajouterMob('squelette', 640, 200);
    P.blesserJoueur(j, 1e4, j.x, j.y); assert.equal(j.etat, 'aterre');
    assert.ok(jusqua(P, () => j.etat === 'ok', R.tempsRelever + 12), `${perso} ne l'a pas relevée`);
  }
});

test('un seul bot s\'occupe de chaque blessé, la joueuse d\'abord', () => {
  const { P, j, b } = groupe(['archer', 'mage', 'paladin']);
  Object.assign(j, { x: 480, y: 470 }); b.forEach((o, i) => Object.assign(o, { x: 380 + i * 100, y: 380 }));
  P.blesserJoueur(j, 1e4, j.x, j.y); P.step(DT);
  assert.equal(b.filter(o => o.ia.blesse === j).length, 1);
  P.blesserJoueur(b[0], 1e4, b[0].x, b[0].y); P.step(DT);
  assert.deepEqual([j, b[0]].map(a => b.filter(o => o.etat === 'ok' && o.ia.blesse === a).length), [1, 1]);
  P.retirerJoueur('b2'); P.step(DT); assert.equal(b[1].ia.blesse, j);
  assert.ok(jusqua(P, () => j.etat === 'ok', 10));
});

test('un bot libère une alliée : cocon, noyé qui l\'agrippe, corde du centaure', () => {
  for (const perso of PERSOS) {
    const nid = groupe([perso], { episode: numeroDe('nid') });
    Object.assign(nid.j, { x: 480, y: 440 }); Object.assign(nid.b[0], { x: 380, y: 440 }); emballer(nid.P, nid.j);
    const seul = d.episodes.monstres.matriarche.cocon.dureeMax;
    assert.ok(jusqua(nid.P, () => !nid.j.cocon, seul * 0.7), `${perso} : cocon`); assert.equal(nid.j.etat, 'ok');

    const cr = groupe([perso], { episode: numeroDe('crypte') }), N = d.episodes.monstres.noye;
    Object.assign(cr.j, { x: 480, y: 340 }); Object.assign(cr.b[0], { x: 380, y: 340 });
    const m = cr.P.ajouterMob('noye', 505, 340); saisir(cr.P, cr.j, 'noye', m, { ...N.prise, duree: 60 }, 1); m.tient = cr.j.id;
    assert.ok(jusqua(cr.P, () => !cr.j.prise, 15), `${perso} : noyé`);

    const ar = groupe([perso], { episode: numeroDe('amphitheatre'), boss: true }), G = d.episodes.monstres.centaure;
    Object.assign(ar.j, { x: 480, y: 420 }); Object.assign(ar.b[0], { x: 380, y: 330 });
    Object.assign(ar.P.boss, { x: 480, y: 180, sac: ['lasso'], derniere: '', st: 'galop', tm: 0.001, td: 1, cible: 'j' });
    ar.P.step(DT); assert.equal(ar.P.boss.st, 'moulinet');
    if (!jusqua(ar.P, () => ar.j.prise, 4)) assert.fail('le lasso n\'a rien pris');
    const corde = ar.P.boss.corde, pv = corde.hp; jusqua(ar.P, () => !ar.j.prise, G.lasso.duree + 1);
    assert.ok(corde.hp < pv, `${perso} n'a pas touché la corde`);
  }
});

// ---------- défaite, départs ----------
test('la partie est perdue quand il ne reste que des bots, pas tant qu\'ils peuvent relever la joueuse', () => {
  const { P, j, b: [b] } = groupe(['archer']);
  Object.assign(j, { x: 480, y: 470 }); Object.assign(b, { x: 200, y: 200 });
  P.blesserJoueur(j, 1e4, j.x, j.y); P.step(DT); assert.equal(P.phase, 'entree');
  j.etat = 'mort'; P.step(DT); assert.equal(P.phase, 'echec');
  // L'épisode recommence avec tout le monde
  assert.ok(jusqua(P, () => P.phase === 'entree', R.delaiEchec + 1)); assert.ok([...P.joueurs.values()].every(o => o.etat === 'ok'));
  // Deux joueuses : l'une est morte, l'autre joue encore
  const q = groupe(['archer']); q.P.ajouterJoueur('k', 'Bob', profil('mage')).etat = 'mort';
  q.P.step(DT); assert.equal(q.P.phase, 'entree');
  q.P.retirerJoueur('j'); q.P.step(DT); assert.equal(q.P.phase, 'echec');
});

test('un joueur qui arrive prend la place d\'un bot, là où il en est', () => {
  const { P, b: [b] } = groupe(['barbare']);
  Object.assign(b, { x: 300, y: 300, hp: b.st.pvMax / 2 });
  const k = P.remplacerBot('b0', 'k', 'Bob', profil('mage'));
  assert.ok(!P.joueurs.has('b0')); assert.equal(k.bot, false); assert.equal(k.etat, 'ok');
  assert.deepEqual([k.x, k.y], [300, 300]); assert.equal(k.hp, k.st.pvMax / 2);
  P.step(DT); assert.equal(P.joueurs.size, 2);
});

// ---------- salon ----------
function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), recus = [], attentes = [];
  ws.on('message', x => { const m = JSON.parse(x); recus.push(m); for (const a of [...attentes]) if (a.f(m)) { attentes.splice(attentes.indexOf(a), 1); a.ok(m); } });
  const c = {
    recus, ouvert: new Promise(ok => ws.on('open', ok)), fermer: () => ws.close(),
    envoyer: m => ws.send(JSON.stringify(m)),
    attendre: (f, ms = 3000) => new Promise((ok, ko) => {
      const deja = recus.find(f); if (deja) return ok(deja);
      const t = setTimeout(() => ko(new Error('délai dépassé : ' + f)), ms);
      attentes.push({ f, ok: m => { clearTimeout(t); ok(m); } });
    }),
    // Envoie un message et rend le premier état du salon reçu ensuite
    salon: async (m, ms) => { recus.length = 0; c.envoyer(m); return c.attendre(r => r.t === 'salon', ms); },
    refus: m => c.salon(m, 300).then(() => false, () => true),      // aucun changement du salon
  };
  return c;
}

test('salon : l\'hôte ajoute, change et retire des bots, un ami prend leur place, le salon se vide sans eux', async () => {
  const srv = await demarrer(0);
  try {
    const a = client(srv.port), b = client(srv.port), c = client(srv.port);
    await Promise.all([a.ouvert, b.ouvert, c.ouvert]);
    a.envoyer({ t: 'creer', profil: { id: 'pa', nom: 'Alice', perso: 'archer', choix: ['arc_long', 'arc_long'] } });
    const { code } = await a.attendre(m => m.t === 'bienvenue');
    let s = await a.salon({ t: 'ajouterBot' });
    assert.equal(s.bots, true); assert.equal(s.joueurs.length, 2);
    const un = s.joueurs[1];
    assert.ok(un.bot && un.pret && un.connecte); assert.notEqual(un.perso, 'archer', 'un personnage qui manque au groupe');
    assert.ok(d.bots.noms[un.perso].includes(un.nom)); assert.equal(un.niveau, 3, 'le niveau de l\'hôte');
    s = await a.salon({ t: 'persoBot', id: un.id, perso: 'paladin' });
    assert.equal(s.joueurs[1].perso, 'paladin'); assert.ok(d.bots.noms.paladin.includes(s.joueurs[1].nom));
    for (let i = 0; i < 3; i++) s = await a.salon({ t: 'ajouterBot', perso: 'paladin' });
    assert.equal(s.joueurs.length, d.episodes.regles.joueursMax, 'jamais plus de places que prévu');
    assert.equal(new Set(s.joueurs.map(j => j.nom)).size, s.joueurs.length, 'des noms différents');

    // Bob rejoint un salon plein : le dernier bot lui laisse sa place ; il ne peut pas toucher aux autres
    b.envoyer({ t: 'rejoindre', code, profil: { id: 'pb', nom: 'Bob', perso: 'mage' } });
    s = await b.attendre(m => m.t === 'salon');
    assert.deepEqual(s.joueurs.map(j => !!j.bot), [false, true, true, false]);
    assert.ok(await b.refus({ t: 'retirerBot', id: un.id }), 'seul l\'hôte règle les bots');
    assert.ok(await a.refus({ t: 'retirerBot', id: 'pb' }), 'on ne retire pas un joueur');
    s = await a.salon({ t: 'retirerBot', id: un.id }); assert.equal(s.joueurs.length, 3);
    s = await a.salon({ t: 'ajouterBot' }); assert.equal(s.joueurs.length, 4);
    assert.equal(srv.salons.stats().joueurs, 2);

    // Partie : les bots ont les récompenses de l'hôte, la partie démarre dès que les joueurs ont choisi
    b.envoyer({ t: 'pret', v: true }); await a.attendre(m => m.t === 'salon' && m.joueurs.find(j => j.id === 'pb').pret);
    a.recus.length = 0; a.envoyer({ t: 'lancer' });
    const [ea, eb] = await Promise.all([a, b].map(x => x.attendre(m => m.t === 's' && m.moi?.lv)));
    const P = srv.salons.salons.get(code).partie, bots = [...P.joueurs.values()].filter(j => j.bot);
    assert.equal(bots.length, 2); assert.ok(bots.every(j => j.profil.choix.length >= 2));
    a.envoyer({ t: 'choix', id: ea.moi.lv.c[0] }); b.envoyer({ t: 'choix', id: eb.moi.lv.c[0] });
    await a.attendre(m => m.t === 's' && m.ph === 'entree');
    a.envoyer({ t: 'ajouterBot' }); a.envoyer({ t: 'retirerBot', id: bots[0].id });      // sans effet pendant la partie

    // Carole arrive en plein combat : elle remplace un bot, debout
    c.envoyer({ t: 'rejoindre', code, profil: { id: 'pc', nom: 'Carole' } });
    await c.attendre(m => m.t === 's' && m.j.length === 4 && m.j.find(j => j.id === 'pc')?.e === 'ok');
    assert.equal([...P.joueurs.values()].filter(j => j.bot).length, 1);

    // Tous les joueurs partent : le bot ne garde pas le salon ouvert, ni la place de l'hôte
    a.envoyer({ t: 'quitter' }); s = await b.attendre(m => m.t === 'salon' && m.hote === 'pb'); assert.ok(s);
    b.envoyer({ t: 'quitter' }); await c.attendre(m => m.t === 'salon' && m.hote === 'pc'); c.envoyer({ t: 'quitter' });
    await c.salon({ t: 'creer', profil: { id: 'pc', nom: 'Carole' } });
    assert.ok(srv.salons.salons.get(code).vide > 0, 'le salon est vide'); assert.equal(srv.salons.stats().joueurs, 1);
    for (const x of [a, b, c]) x.fermer();
  } finally { await srv.fermer(); }
});
