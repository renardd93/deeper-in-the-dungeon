// Tests du niveau 6 : place d'exécution et jumeaux du bourreau (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { flanc } from '../server/jumeaux.js';
import { ARENES, DT, collision, hyp } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.echafaud, EP = d.episodes.episodes.find(e => e.arene === 'echafaud');
const G = d.episodes.monstres.jumeaux, PERSOS = Object.keys(d.personnages), S = -Math.PI / 2;
const evs = (P, k) => P.ev.filter(e => e.k === k);
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: 0, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 300) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Partie face aux jumeaux, sans condamnés : Couperet (A) à l'ouest et Croc (B) à l'est, immobiles, tournés vers le nord, sans attaque prévue */
function combat({ perso = 'archer', n = 1, x = 480, y = 540, alea = () => 0.5 } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9;
  for (const j of P.joueurs.values()) { j.inv = 0; j.hp = j.st.pvMax; j.res = j.st.ressourceMax; j.x = 480; j.y = 560; }
  const b = P.boss, [A, B] = b.freres, j = P.joueurs.get('j0');
  Object.assign(j, { x, y }); b.soinCd = b.avant = b.execCd = 1e9;
  Object.assign(A, { x: 380, y: 280, face: S }); Object.assign(B, { x: 580, y: 280, face: S });
  figer(A); figer(B); P.ev.length = 0;
  return { P, j, k: P.joueurs.get('j1'), b, A, B };
}
/** Il ne fait plus rien pendant longtemps */
const figer = f => Object.assign(f, { st: 'rec', tm: 1e9, td: 1e9 });
/** Il commence cette attaque, tournée vers le point (x, y) */
const seul = (P, f, st, tm, x, y) => Object.assign(f, { st, tm, td: tm, vr: 0, face: Math.atan2(y - f.y, x - f.x), cible: 'j0', cibleT: 1e9 });
/** Lance une attaque à deux par le chemin normal */
function duo(P, nom) {
  const b = P.boss;
  for (const f of b.freres) Object.assign(f, { st: 'marche', tm: 1, td: 1, cd: 1e9 });
  b.avant = 0; b.sac = [nom]; b.derniere = '';
  if (nom === 'couture') { b.soinCd = 0; for (const f of b.freres) f.hp = f.max * 0.6; }
  if (nom === 'execution') { b.furie = 1; b.execCd = 0; }
  P.step(DT);
  assert.equal(b.scene?.nom, nom);
}
/** Une flèche tirée à bout portant sur ce frère, venant de la direction a. @returns les PV perdus */
function fleche(P, f, a) {
  const hp = f.hp, x = f.x + Math.cos(a) * (f.r + 20), y = f.y + Math.sin(a) * (f.r + 20);
  P.fleches.push({ id: P.nid++, own: 'j0', x, y, vx: -Math.cos(a) * 600, vy: -Math.sin(a) * 600, ang: a + Math.PI, dmg: 10, life: 0.3, r: 4 });
  for (let i = 0; i < 4; i++) P.step(DT);
  return hp - f.hp;
}

// ---------- arène ----------
test('place d\'exécution : départs, portes et billot accessibles, aucun recoin fermé, les jumeaux passent partout', () => {
  for (const r of [12, G.survivant.rayon]) {
    const libre = (x, y) => { const p = { x, y, r }; collision(p, AR); return hyp(p.x - x, p.y - y) < 0.01; };
    const vus = new Set(), file = [[480, 280]], cle = (x, y) => x + ',' + y;
    while (file.length) { const [x, y] = file.pop(); if (vus.has(cle(x, y)) || !libre(x, y)) continue; vus.add(cle(x, y)); file.push([x + 8, y], [x - 8, y], [x, y + 8], [x, y - 8]); }
    const pres = (q, l) => [...vus].some(c => { const [x, y] = c.split(',').map(Number); return hyp(x - q.x, y - q.y) < l; });
    if (r === 12) for (const q of [...AR.departs, ...AR.portes]) assert.ok(pres(q, 14), JSON.stringify(q));
    for (let x = 48; x < 920; x += 8) for (let y = -32; y < 600; y += 8) if (libre(x, y)) assert.ok(vus.has(cle(x, y)), `recoin fermé en ${x},${y}, rayon ${r}`);
  }
});

// ---------- règles ----------
test('flanc ouvert : plein tarif dans la plaie, dégâts réduits ailleurs, et chacun a sa barre de vie', () => {
  const { P, A, B } = combat();
  assert.ok(Math.abs(flanc(A)) - Math.PI < 1e-6 && Math.cos(flanc(A)) < -0.99, 'tourné vers le nord, la gauche de Couperet est à l\'ouest');
  assert.ok(Math.cos(flanc(B)) > 0.99, 'et la droite de Croc est à l\'est');
  for (const f of [A, B]) {
    const plaie = fleche(P, f, flanc(f)), dos = fleche(P, f, flanc(f) + Math.PI);
    assert.ok(plaie > 0 && Math.abs(dos - plaie * G.flanc.ailleurs) < 1e-6, `${f.nom} ${plaie} ${dos}`);
  }
  const t = evs(P, 'bhit'); assert.deepEqual(t.map(e => [e.n, e.fl, e.pr]), [[0, 1, undefined], [0, undefined, 1], [1, 1, undefined], [1, undefined, 1]]);
  assert.ok(A.hp < A.max && B.hp < B.max && A.hp === B.hp);
});

test('le premier à zéro tombe à genoux ; finir l\'autre dans le délai donne la victoire', () => {
  const { P, A, B, b } = combat();
  A.hp = 1; fleche(P, A, flanc(A));
  assert.equal(A.st, 'genoux'); assert.ok(b.sursis > G.sursis - 0.3); assert.equal(evs(P, 'genoux').length, 1);
  assert.equal(fleche(P, A, flanc(A)), 0, 'on ne le frappe plus');
  agir(P, Math.floor((b.sursis - 0.5) / DT));
  assert.equal(P.phase, 'boss');
  B.hp = 1; fleche(P, B, flanc(B));
  assert.equal(P.phase, 'victoire'); assert.equal(evs(P, 'survivant').length, 0);
});

test('trop tard : le survivant se soigne de 35 %, grandit, frappe trois fois plus fort et gagne une attaque', () => {
  for (const mort of [0, 1]) {
    const { P, b, j } = combat({ x: 480, y: 580, alea: hasard(3) }), M = b.freres[mort], V = b.freres[1 - mort];
    j.inv = 1e9; V.hp = V.max * 0.3; M.hp = 1; fleche(P, M, flanc(M));
    jusqua(P, () => b.scene?.nom === 'union');
    jusqua(P, () => V.grand);
    assert.ok(Math.abs(V.hp / V.max - 0.3 - G.survivant.soin) < 0.02, `${V.hp / V.max}`);
    assert.equal(V.mult, b.mult * 3); assert.equal(V.r, G.survivant.rayon); assert.equal(M.st, 'mort');
    const vus = new Set(); for (let i = 0; i < 2400; i++) { P.step(DT); vus.add(V.st); j.x = 480 + 200 * Math.cos(i / 90); j.y = 290 + 200 * Math.sin(i / 90); }
    for (const st of ['arme', 'leve', 'vise', 'moulinet', 'fleau', 'epuise']) assert.ok(vus.has(st), `${V.nom} ${st}`);
    V.hp = 1; V.ouvert = true; fleche(P, V, 0); assert.equal(P.phase, 'victoire');
  }
});

test('survivant : le fléau s\'abat plusieurs fois, sa plaie est à nu jusqu\'à ce qu\'il raccroche son frère', () => {
  const { P, b, A, B, j } = combat({ x: 480, y: 420 });
  B.mort = true; B.st = 'mort'; b.survivant = 0; Object.assign(A, { grand: true, r: G.survivant.rayon, mult: 3, sac: ['fleau'], cd: 0, st: 'marche', cible: 'j0', cibleT: 1e9, face: Math.atan2(140, 100), x: 380, y: 280 });
  assert.ok(Math.abs(fleche(P, A, 0) / 10 - G.survivant.recu) < 0.01);
  jusqua(P, () => A.st === 'arrache'); assert.ok(A.ouvert);
  assert.ok(Math.abs(fleche(P, A, 0) / 10 - G.survivant.plaie) < 0.01);
  j.inv = 1e9; jusqua(P, () => A.st === 'epuise'); assert.equal(evs(P, 'slam').length, G.survivant.fleau.coups);
  jusqua(P, () => A.st === 'marche'); assert.ok(!A.ouvert);
});

// ---------- attaques de chacun ----------
test('taille : elle fauche tout autour, sauf contre son flanc ouvert', () => {
  for (const [ou, touche] of [['devant', true], ['droite', true], ['flanc', false]]) {
    const { P, A, j } = combat(), c = G.taille;
    seul(P, A, 'arme', DT, 380, 100); const a = ou === 'flanc' ? flanc(A) : ou === 'droite' ? flanc(A) + Math.PI : A.face;
    Object.assign(j, { x: A.x + Math.cos(a) * 60, y: A.y + Math.sin(a) * 60 }); A.cible = null; A.tm = c.verrou * 0.05;
    P.step(DT);
    assert.equal(evs(P, 'fauche').length, 1); assert.equal(j.hp < j.st.pvMax, touche, ou);
  }
});

test('billot : la lame touche tout droit, puis reste coincée dans le sol', () => {
  const { P, A, j } = combat({ x: 380, y: 440 });
  seul(P, A, 'leve', 0.05, 380, 440); agir(P, 3);
  assert.ok(j.hp <= j.st.pvMax - G.billot.degats * 0.9); assert.equal(A.st, 'plante'); assert.ok(A.tm > 1.5);
  const x = A.x; agir(P, 20); assert.equal(A.x, x);
});

test('harpon : il hisse le joueur jusqu\'à lui et le frappe', () => {
  const { P, B, j } = combat({ x: 580, y: 540 });
  seul(P, B, 'vise', 0.05, 580, 540); jusqua(P, () => B.st === 'hisse');
  assert.equal(j.prise.par, 'croc'); const hp = j.hp;
  jusqua(P, () => !j.prise, {}, 60);
  assert.ok(hyp(j.x - B.x, j.y - B.y) < B.r + 80); assert.ok(hp - j.hp >= G.harpon.coup * 0.9, `${hp} ${j.hp}`); assert.equal(B.st, 'rec');
});

test('harpon : une roulade trop tôt ne sert à rien, au dernier moment elle libère et Croc bascule', () => {
  const { P, B, j } = combat({ x: 580, y: 580 });
  B.y = 100; seul(P, B, 'vise', 0.05, 580, 580); jusqua(P, () => B.st === 'hisse');
  agir(P, 2, { roll: true }); assert.ok(j.prise, 'trop tôt'); assert.ok(B.tire.trop > 0);
  const hp = j.hp;
  jusqua(P, () => hyp(j.x - B.x, j.y - B.y) - B.r - j.r < G.harpon.fenetre * 0.7);
  agir(P, 1, { roll: true });
  assert.ok(!j.prise); assert.equal(B.st, 'sonne'); assert.equal(j.hp, hp); assert.equal(evs(P, 'echappe').length, 1);
});

test('plaie couverte : trop frappé d\'affilée, il la referme, et son frère découvre la sienne', () => {
  const { P, b, A, B, j } = combat(), c = G.flanc.couvre, assez = c.seuil * j.st.degats / j.st.cadence, assommer = f => { P.entamer(f, assez * 1.05, f.x + Math.cos(flanc(f)) * 60, f.y + Math.sin(flanc(f)) * 60); P.step(DT); };
  assommer(A); assert.ok(A.couvert > 0); assert.equal(evs(P, 'couvre').length, 1); assert.equal(P.instantane().b.fr[0].cv > 0, true);
  const plein = fleche(P, B, flanc(B)), couvert = fleche(P, A, flanc(A)); assert.ok(Math.abs(couvert - plein * G.flanc.ailleurs) < 1e-6, `${plein} ${couvert}`);
  assommer(B); assert.ok(B.couvert > 0 && A.couvert === 0, 'jamais les deux à la fois');
  agir(P, Math.ceil(c.duree / DT) + 2); assert.equal(B.couvert, 0);
  // Frappé de temps en temps, ou ailleurs que dans la plaie, il ne se couvre pas
  for (let i = 0; i < 6; i++) { P.entamer(A, assez * 0.5, A.x + Math.cos(flanc(A)) * 60, A.y + Math.sin(flanc(A)) * 60); agir(P, Math.ceil(c.oubli * 0.6 / DT)); }
  for (let i = 0; i < 5; i++) { P.entamer(A, 30, A.x - Math.cos(flanc(A)) * 60, A.y - Math.sin(flanc(A)) * 60); P.step(DT); }
  assert.equal(A.couvert, 0);
  // Sonné, il ne peut pas ; et le compte à rebours, comme une attaque à deux, rouvre la plaie
  Object.assign(A, { st: 'sonne', tm: 9, td: 9, gx: 0, gy: 0 }); assommer(A); assert.equal(A.couvert, 0); figer(A); P.step(DT); assert.ok(A.couvert > 0);
  B.hp = 0.1; P.entamer(B, 50, B.x, B.y); assert.ok(b.sursis > 0); assert.equal(A.couvert, 0); assommer(A); assert.equal(A.couvert, 0);
});

/** Croc a harponné j0 à la distance l, Couperet est libre */
function servi({ n = 2, l = 300, furie = 0, perso } = {}) {
  const q = combat({ n, perso, x: 580, y: 280 + l }), { P, b, A, B, j } = q; b.furie = furie;
  if (q.k) Object.assign(q.k, { x: 860, y: 100 });
  Object.assign(A, { x: 420, y: 330, st: 'marche', tm: 1, td: 1, cd: 1e9, cible: 'j0', cibleT: 1e9 });
  seul(P, B, 'vise', 0.05, j.x, j.y); jusqua(P, () => j.prise);
  return q;
}
test('harpon servi : Couperet accourt et abat son billot sur la prise', () => {
  const { P, A, B, j } = servi(); assert.equal(evs(P, 'sert').length, 1); assert.equal(A.st, 'sert'); assert.equal(P.instantane().b.fr[1].se, 1);
  j.st.pvMax = j.hp = 500; jusqua(P, () => B.st === 'tient'); assert.equal(j.hp, 500, 'Croc le garde pour son frère');
  P.entree('j0', { seq: j.ack + 1, aim: 0, roll: true }); P.step(DT); assert.ok(j.prise, 'à ses pieds, il est trop tard');
  jusqua(P, () => A.st === 'leve'); assert.ok(P.instantane().an.some(z => z.f === 'l'));
  jusqua(P, () => A.st === 'plante'); assert.ok(500 - j.hp >= G.harpon.servi.degats * 0.9, String(j.hp)); assert.ok(!j.prise); assert.equal(B.st, 'rec'); assert.equal(B.tire, null);
});
test('harpon servi : libéré au dernier moment, ou par un allié qui frappe Croc, il échappe au billot', () => {
  for (const perso of PERSOS) {
    const q = servi({ perso }), { P, A, B, j } = q, hp = j.hp;
    jusqua(P, () => hyp(j.x - B.x, j.y - B.y) - B.r - j.r < G.harpon.fenetre * 0.6);
    P.entree('j0', { seq: j.ack + 1, aim: 0, roll: true }); P.step(DT); assert.ok(!j.prise, perso); assert.equal(B.st, 'sonne');
    jusqua(P, () => ['plante', 'marche'].includes(A.st), { mx: 1, my: 1 }); assert.equal(A.plat, null); assert.ok(j.hp >= hp - 1, `${perso} ${j.hp}`);
  }
  const { P, A, B, j, k } = servi(); jusqua(P, () => B.st === 'tient'); const frappe = k.st.degats / k.st.cadence;
  P.entamer(B, frappe * G.harpon.servi.lache * 0.5, B.x, B.y + 60); P.step(DT); assert.ok(j.prise, 'pas encore assez');
  P.entamer(B, frappe * G.harpon.servi.lache * 0.6, B.x, B.y + 60); P.step(DT); assert.ok(!j.prise); assert.equal(B.st, 'sonne'); assert.equal(evs(P, 'echappe').length, 1);
});
test('harpon servi : de près comme de loin, la lame attend que la prise soit à leurs pieds', () => {
  for (const l of [120, 200, 300, 380]) { const { P, A, B, j } = servi({ l }); j.st.pvMax = j.hp = 500; let tenu = 0; for (let i = 0; i < 200 && A.st !== 'plante'; i++) { agir(P, 1); if (B.st === 'tient') tenu += DT; } assert.ok(tenu >= G.harpon.servi.tenu * 0.8, `${l} ${tenu}`); assert.ok(500 - j.hp >= G.harpon.servi.degats * 0.9, `${l} ${j.hp}`); }
});
test('harpon servi : pas contre un joueur seul avant la phase 2, et Croc se débrouille si son frère tombe', () => {
  assert.equal(evs(servi({ n: 1 }).P, 'sert').length, 0); assert.equal(evs(servi({ n: 1, furie: 1 }).P, 'sert').length, 1);
  const { P, A, B, j } = servi(); j.st.pvMax = j.hp = 500; jusqua(P, () => B.st === 'tient'); A.hp = 0; P.step(DT); assert.ok(A.genoux);
  jusqua(P, () => !j.prise); assert.ok(j.hp < 500); assert.equal(B.tire, null);
});

test('harpon raté : le croc reste planté dans le mur', () => {
  const { P, B } = combat({ x: 380, y: 580 });
  seul(P, B, 'vise', 0.05, 900, 280); jusqua(P, () => B.st === 'coince');
  assert.ok(B.px > 880 && Math.abs(B.py - 280) < 5); assert.ok(P.instantane().b.fr[1].px > 880);
});

test('moulinet : seul le bout de la chaîne blesse, collé à lui on ne risque rien', () => {
  for (const [l, touche] of [[45, false], [G.moulinet.rayon, true], [G.moulinet.rayon + 60, false]]) {
    const { P, B, j } = combat();
    Object.assign(j, { x: B.x, y: B.y + l }); seul(P, B, 'moulinet', G.moulinet.duree, B.x, B.y - 100); B.cible = null; P.d.episodes.monstres.jumeaux;
    for (let i = 0; i < 40; i++) { B.x = 580; B.y = 280; j.x = 580; j.y = 280 + l; P.step(DT); }
    assert.equal(j.hp < j.st.pvMax, touche, String(l));
  }
});

// ---------- attaques à deux ----------
test('chaîne tendue : elle fauche toute une largeur ; prise dans une potence, elle les assomme', () => {
  const { P, b, A, B, j } = combat({ x: 480, y: 300 });
  duo(P, 'chaine'); jusqua(P, () => b.scene?.ph === 'court'); j.parade = null;
  assert.ok(hyp(A.x - B.x, A.y - B.y) > G.chaine.portee * 0.8);
  jusqua(P, () => j.hp < j.st.pvMax || b.scene?.ph !== 'court', {}, 60); assert.ok(j.hp < j.st.pvMax);
  // Droit sur la potence de gauche
  const q = combat({ x: 265, y: 560 }); duo(q.P, 'chaine');
  const s = q.b.scene, p = AR.piliers[0]; Object.assign(s, { ph: 'court', a: Math.PI / 2, x: p.x, y: 20, l: 500, fait: 0, tm: 9, td: 9 });
  Object.assign(q.A, { x: p.x - 130, y: 20, st: 'fonce' }); Object.assign(q.B, { x: p.x + 130, y: 20, st: 'fonce' }); if (q.A.x < 80) q.A.x = 80;
  jusqua(q.P, () => q.A.st === 'sonne', {}, 60);
  assert.equal(q.B.st, 'sonne'); assert.equal(evs(q.P, 'cogne').length, 1); assert.equal(q.b.scene, null);
});

test('fronde : Croc lance son frère sur sa cible ; Couperet reste sonné', () => {
  const { P, b, A, j } = combat({ x: 480, y: 420 });
  duo(P, 'fronde'); jusqua(P, () => b.scene?.ph === 'vol'); j.inv = 0;
  jusqua(P, () => !b.scene, {}, 60);
  assert.ok(j.hp <= j.st.pvMax - G.fronde.degats * 0.9); assert.equal(A.st, 'sonne'); assert.ok(hyp(A.x - j.x, A.y - j.y) < G.fronde.impact);
});

test('tenaille : pris entre les deux, le joueur est blessé', () => {
  const { P, b, j } = combat({ x: 480, y: 280 });
  duo(P, 'tenaille'); jusqua(P, () => b.scene?.ph === 'ruent'); jusqua(P, () => !b.scene, {}, 60);
  assert.ok(j.hp <= j.st.pvMax - G.tenaille.degats * 0.9); assert.equal(evs(P, 'cogne').length, 0);
});

test('tenaille : esquivée au dernier moment, ils se rentrent dedans, et le mieux portant perd le plus', () => {
  const { P, b, A, B, j } = combat({ x: 480, y: 280 });
  duo(P, 'tenaille'); jusqua(P, () => b.scene?.ph === 'ruent'); A.hp = A.max * 0.8; B.hp = B.max * 0.7;
  jusqua(P, () => hyp(A.x - j.x, A.y - j.y) < 110);
  const a = Math.atan2(A.y - B.y, A.x - B.x) + Math.PI / 2;
  agir(P, 1, { mx: Math.cos(a), my: Math.sin(a), roll: true }); jusqua(P, () => !b.scene, { mx: Math.cos(a), my: Math.sin(a) }, 60);
  assert.equal(j.hp, j.st.pvMax); assert.equal(evs(P, 'cogne').length, 1); assert.equal(A.st, 'sonne'); assert.equal(B.st, 'sonne');
  assert.ok(A.max * 0.8 - A.hp > B.max * 0.7 - B.hp && B.hp < B.max * 0.7);
});

test('recollés : frapper d\'un seul côté ne suffit pas, des deux côtés opposés les sépare', () => {
  for (const cotes of [[0], [0, Math.PI]]) {
    const { P, b, A } = combat({ x: 480, y: 580 }); P.joueurs.get('j0').inv = 1e9;
    duo(P, 'recolles'); jusqua(P, () => b.scene?.ph === 'toupie');
    const s = b.scene, hp = b.freres[0].hp + b.freres[1].hp;
    for (let i = 0; i < 12 && b.scene; i++) for (const a of cotes) if (b.scene) { P.entamer(A, 10, s.x + Math.cos(a) * 100, s.y + Math.sin(a) * 100); P.step(DT); }
    assert.equal(!b.scene, cotes.length > 1); assert.equal(evs(P, 'separe').length, cotes.length - 1);
    if (cotes.length > 1) assert.ok(b.freres.every(f => f.st === 'sonne')); else assert.ok(Math.abs(hp - A.hp - b.freres[1].hp - 120 * G.recolles.recu) < 0.01);
  }
});

test('couture : le plus faible soigne le mieux portant ; couper le fil l\'arrête et l\'étourdit', () => {
  const { P, b, A, B } = combat();
  duo(P, 'couture'); jusqua(P, () => b.scene?.ph === 'coud'); const hp = A.hp;
  jusqua(P, () => !b.scene, {}, 200);
  assert.ok(A.hp - hp > A.max * G.couture.soin * G.couture.duree * 0.9); assert.equal(B.hp, B.max * 0.6); assert.ok(b.soinCd > 5);
  const q = combat(); duo(q.P, 'couture'); jusqua(q.P, () => q.b.scene?.ph === 'coud'); const m = { x: (q.A.x + q.B.x) / 2, y: q.A.y };
  for (let i = 0; i < 30 && q.b.scene; i++) { q.P.fleches.push({ id: q.P.nid++, own: 'j0', x: m.x, y: m.y + 40, vx: 0, vy: -600, ang: S, dmg: 12, life: 0.3, r: 4 }); agir(q.P, 3); }
  assert.equal(evs(q.P, 'coupefil').length, 1); assert.equal(q.B.st, 'sonne'); assert.ok(q.A.hp < q.A.max * 0.75);
});

test('couture : seulement quand leurs vies sont proches', () => {
  const { P, b, A, B } = combat(); b.soinCd = 0; b.avant = 1e9;
  A.hp = A.max * 0.7; B.hp = B.max * 0.4; for (const f of [A, B]) Object.assign(f, { st: 'marche', cd: 1e9 });
  agir(P, 5); assert.equal(b.scene, null);
  B.hp = B.max * 0.66; agir(P, 1); assert.equal(b.scene?.nom, 'couture');
});

// ---------- l'exécution ----------
test('exécution : un seul joueur est enchaîné, jamais deux fois de suite le même', () => {
  const { P, b } = combat({ n: 3, x: 480, y: 540, alea: hasard(5) }); let avant = null;
  for (let i = 0; i < 6; i++) {
    duo(P, 'execution'); P.mobs = []; const v = P.instantane().b.ci; assert.ok(v && v !== avant, String(v)); assert.equal(evs(P, 'designe').at(-1).id, v);
    jusqua(P, () => b.scene?.ph === 'tire'); assert.deepEqual([...P.joueurs.values()].filter(k => k.lien).map(k => k.id), [v]); assert.equal(P.instantane().j.filter(o => o.ln).length, 1);
    P.joueurs.get(v).lien = null; for (const k of P.joueurs.values()) k.inv = 1e9; jusqua(P, () => !b.scene, {}, 400); avant = v;
  }
});

test('exécution : personne ne brise la chaîne seul, tout le groupe y arrive', () => {
  for (const n of [2, 3, 4]) {
    const { P, b } = combat({ n, x: 480, y: 540 }); duo(P, 'execution'); P.mobs = []; jusqua(P, () => b.scene?.ph === 'tire');
    const l = [...P.joueurs.values()], v = l.find(k => k.lien), couper = (id, d) => P.liens(v.x, v.y, id).find(o => o.q === 'chaine')?.couper(d);
    // Tous sauf un frappent sans compter : elle tient. Le dernier s'y met : elle cède
    for (const k of l.slice(1)) couper(k.id, 1e6); assert.ok(v.lien, `${n} : il en manque un`); assert.ok(P.liens(v.x, v.y, 'j1').some(o => o.fini)); assert.equal(P.instantane().j.find(k => k.id === 'j1').pa, 1);
    couper('j0', 1e6); assert.ok(!v.lien); assert.equal(evs(P, 'brisee')[0].id, v.id);
    // Si un allié tombe, les autres peuvent prendre sa part
    const q = combat({ n, x: 480, y: 540 }); duo(q.P, 'execution'); q.P.mobs = []; jusqua(q.P, () => q.b.scene?.ph === 'tire');
    const m = [...q.P.joueurs.values()], w = m.find(k => k.lien), hors = m.find(k => k !== w); hors.etat = 'aterre'; hors.saigne = 99;
    for (const k of m) if (k !== hors) q.P.liens(w.x, w.y, k.id).find(o => o.q === 'chaine')?.couper(1e6); assert.ok(!w.lien, `${n} : sans celui qui est à terre`);
  }
});

test('exécution : celui qui reste enchaîné meurt sur le coup, celui qu\'on a libéré peut fuir', () => {
  for (const libere of [false, true]) {
  const { P, b, j, k } = combat({ n: 2, x: 480, y: 540 }); k.x = 300; k.inv = 1e9; b.lie = 'j1';
  duo(P, 'execution'); P.mobs = []; jusqua(P, () => b.scene?.ph === 'tire'); assert.ok(j.lien && !k.lien);
  agir(P, Math.ceil(G.execution.tire / DT) + 3, { my: 1 });
  assert.ok(hyp(j.x - b.scene.x, j.y - b.scene.y) <= G.execution.court + 1, 'traîné jusqu\'au billot');
  if (libere) { for (const id of ['j0', 'j1']) P.liens(j.x, j.y, id).find(l => l.cle === 'chainej0').couper(1e6); assert.ok(!j.lien); assert.equal(evs(P, 'brisee')[0].id, 'j0'); }
  for (let i = 0; i < 300 && b.scene; i++) { P.entree('j0', { seq: j.ack + 1, aim: 0, my: 1 }); P.step(DT); }
  assert.equal(evs(P, 'lame').length, 1); assert.equal(j.etat, libere ? 'ok' : 'mort'); assert.equal(k.etat, 'ok'); assert.equal(k.hp, k.st.pvMax);
  assert.ok(b.freres.every(f => f.st === 'rec'), 'essoufflés : le moment de frapper');
  }
});

test('exécution : chaque personnage peut briser sa chaîne seul, sans récompense', () => {
  for (const perso of PERSOS) {
    const { P, b, j } = combat({ perso, x: 480, y: 540 });
    duo(P, 'execution'); jusqua(P, () => b.scene?.ph === 'tire'); j.inv = 1e9;
    let reste = 0;
    for (let i = 0; i < 300 && b.scene; i++) { agir(P, 1, { aim: Math.atan2(b.scene.y - j.y, b.scene.x - j.x), fire: true, my: j.lien ? 0 : 1 }); if (j.lien && b.scene) reste = b.scene.tm; }
    assert.equal(j.etat, 'ok', perso); assert.ok(reste > 0.4 && reste < G.execution.duree - G.execution.chaine + 0.5, `${perso} ${reste}`);
  }
});

test('exécution : tant que la chaîne tient, les coups ne blessent pas les alliés', () => {
  for (const perso of PERSOS) {
    const { P, b, j, k } = combat({ n: 2, perso, x: 480, y: 540 }); b.lie = 'j0'; duo(P, 'execution'); P.mobs = []; jusqua(P, () => b.scene?.ph === 'tire'); assert.ok(k.lien && P.paix);
    const frapper = () => { P.mobs = []; for (const f of b.freres) f.hp = f.max; const s = P.arene.billot, a = Math.atan2(k.y - s.y, k.x - s.x); Object.assign(k, { x: s.x + Math.cos(a) * 80, y: s.y + Math.sin(a) * 80 }); Object.assign(j, { x: k.x + Math.cos(a) * 40, y: k.y + Math.sin(a) * 40, res: 99 }); k.hp = k.st.pvMax; agir(P, 30, { aim: a + Math.PI, fire: true }); return k.st.pvMax - k.hp; };
    assert.equal(frapper(), 0, perso); assert.ok(k.lien.hp < k.lien.max, perso + ' : la chaîne, elle, est touchée');
    k.lien = null; assert.ok(!P.paix); assert.ok(frapper() > 0, perso + ' : ensuite, si');
  }
});

test('exécution : les condamnés sortent, un sur deux court sur l\'enchaîné et les autres sur ses alliés, puis ils se calment', () => {
  const { P, b, j, k } = combat({ n: 2, x: 480, y: 540 }); k.x = 300; b.lie = 'j1'; const c = G.execution.condamnes;
  duo(P, 'execution'); assert.equal(P.mobs.length, c.nombre + c.parJoueurEnPlus); assert.ok(P.mobs.every(m => m.hargne === c.vitesse));
  jusqua(P, () => b.scene?.ph === 'tire'); assert.ok(j.lien && !k.lien);
  for (const m of P.mobs) assert.equal(P.proieDe(m), m.id % 2 === 0 ? j : k); assert.equal(new Set(P.mobs.map(m => P.proieDe(m))).size, 2, 'les deux sont gênés');
  k.etat = 'aterre'; k.saigne = 99; assert.ok(P.mobs.every(m => P.proieDe(m) === j)); k.etat = 'ok'; j.lien = null; assert.ok(P.mobs.every(m => !P.proieDe(m)));
  jusqua(P, () => !b.scene, {}, 400); assert.ok(P.mobs.every(m => !m.hargne));
});

test('chaîne et fil : leur résistance suit la force des joueurs, pas leur nombre de PV', () => {
  const frappe = j => j.st.degats / j.st.cadence, tous = l => l.reduce((n, j) => n + frappe(j), 0);
  for (const perso of PERSOS) {
    const { P, b, j } = combat({ perso, x: 480, y: 540 }); j.res = 0;
    duo(P, 'execution'); jusqua(P, () => b.scene?.ph === 'tire');
    assert.ok(Math.abs(j.lien.max - G.execution.chaine * frappe(j)) < 1e-6, perso); assert.ok(j.res > j.st.ressourceMax * 0.9, 'de quoi frapper');
  }
  for (const n of [2, 3, 4]) { const z = combat({ n, x: 480, y: 540 }); duo(z.P, 'execution'); jusqua(z.P, () => z.b.scene?.ph === 'tire'); const l = [...z.P.joueurs.values()]; assert.ok(Math.abs(l.find(k => k.lien).lien.max - G.execution.chaine * tous(l)) < 1e-6, 'plus dure en groupe'); }
  const { P, b, j, k } = combat({ n: 2 }); duo(P, 'couture'); jusqua(P, () => b.scene?.ph === 'coud');
  assert.ok(Math.abs(b.scene.fil.max - G.couture.fil * tous([j, k])) < 1e-6);
  const q = combat({ n: 2 }); q.k.etat = 'aterre'; q.k.saigne = 99; duo(q.P, 'couture'); jusqua(q.P, () => q.b.scene?.ph === 'coud');
  assert.ok(Math.abs(q.b.scene.fil.max - G.couture.fil * frappe(q.j)) < 1e-6, 'celui qui est à terre ne compte pas');
});

test('nouvel épisode : plus de chaîne ni de joueur harponné', () => {
  const { P, b, j } = combat();
  duo(P, 'execution'); jusqua(P, () => b.scene?.ph === 'tire'); assert.ok(j.lien);
  P.tuerBoss(); assert.ok(!P.boss || P.boss.dead > 0); P.debutEpisode(); assert.equal(j.lien, null); assert.equal(j.prise, null);
});

// ---------- le combat entier ----------
test('combat entier : toutes les attaques sortent, l\'état envoyé reste valable, rien ne quitte la salle', () => {
  const { P, b, A, B, j } = combat({ x: 480, y: 400, alea: hasard(11) });
  Object.assign(b, { soinCd: 5, avant: 2, execCd: 0 }); for (const f of [A, B]) Object.assign(f, { st: 'marche', cd: 0.5 });
  const etats = new Set(), scenes = new Set(); j.inv = 1e9;
  for (let i = 0; i < 9000; i++) {
    if (i === 3000) for (const f of [A, B]) f.hp = f.max * 0.4;
    if (j.etat !== 'ok') P.placer(j, 0);
    j.inv = 1e9; for (const f of [A, B]) f.hp = Math.max(f.hp, 50);
    Object.assign(j, { x: 480 + Math.cos(i / 90) * 200, y: 280 + Math.sin(i / 70) * 200 }); collision(j, AR);
    P.step(DT); P.ev.length = 0;
    for (const f of [A, B]) { etats.add(f.st); assert.ok(Number.isFinite(f.x + f.y + f.face + f.hp)); if (f.z < 1) assert.ok(f.x > 48 && f.x < 912 && f.y > -30 && f.y < 590, `${f.nom} ${f.st} ${f.x} ${f.y}`); }
    if (b.scene) scenes.add(b.scene.nom);
    if (i % 10 === 0) { const s = JSON.stringify(P.instantane()); assert.ok(!s.includes('null,null') && !/NaN/.test(s)); }
  }
  for (const s of ['chaine', 'fronde', 'tenaille', 'recolles', 'couture', 'execution']) assert.ok(scenes.has(s), s);
  for (const s of ['fauche', 'plante', 'coince', 'moulinet']) assert.ok(etats.has(s), s);
});
