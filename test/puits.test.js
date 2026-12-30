// Tests du niveau 7 : le puits sans lumière, sa torche et le Rampant (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { eclaire, dansTrou, sousPied } from '../server/puits.js';
import { ARENES, DALLE, DT, collision, dallesDe, hyp, longer, surGouffre, surPont } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.puits, EP = d.episodes.episodes.find(e => e.arene === 'puits');
const G = d.episodes.monstres.rampant, L = G.puits, PERSOS = Object.keys(d.personnages), S = -Math.PI / 2;
const evs = (P, k) => P.ev.filter(e => e.k === k);
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: S, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 300) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const secondes = s => Math.ceil(s / DT) + 1;

/** Début de l'épisode, au fond du couloir */
function couloir({ perso = 'archer', n = 1 } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea: () => 0.5 });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.ev.length = 0;
  const j = P.joueurs.get('j0'); for (const k of P.joueurs.values()) k.inv = 0;
  return { P, j, k: P.joueurs.get('j1'), t: P.puits.t };
}
/** Prend la torche là où elle est */
function prendre(P, j) { Object.assign(j, { x: P.puits.t.x, y: P.puits.t.y + 25 }); agir(P, 1, { rel: true }); jusqua(P, () => P.puits.t.par === j.id); agir(P, 1); }
/** Dans la grande salle, face au Rampant : la torche posée au sud du centre, lui au nord, dans le noir ou non, sans attaque prévue */
function combat({ perso = 'archer', n = 1, x = 480, y = 400, bx = 480, by = 280, alea = () => 0.5 } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.mobs = []; P.brisees = 3; P.attenteBoss = 1e9; P.puits.appris = true;
  for (const o of P.puits.br) o.feu = 0;
  P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9;
  const b = P.boss, j = P.joueurs.get('j0'), k = P.joueurs.get('j1');
  for (const a of P.joueurs.values()) Object.assign(a, { x: 480, y: 420, inv: 0, hp: a.st.pvMax, res: a.st.ressourceMax });
  Object.assign(j, { x, y }); Object.assign(P.puits.t, { x: 480, y: 400 }); Object.assign(b, { x: bx, y: by, face: -S });
  figer(b); P.ev.length = 0;
  return { P, b, j, k, t: P.puits.t };
}
const figer = b => Object.assign(b, { st: 'rec', tm: 1e9, td: 1e9 });
const seul = (b, st, tm, plus = {}) => Object.assign(b, { st, tm, td: tm, vr: 0, cible: 'j0' }, plus);
/** Une flèche dans le corps. @returns les PV perdus */
function fleche(P, c) {
  const hp = c.hp; P.fleches.push({ id: P.nid++, own: 'j0', x: c.x, y: c.y + c.r + 15, vx: 0, vy: -600, ang: S, dmg: 10, life: 0.3, r: 4 });
  for (let i = 0; i < 4; i++) P.step(DT);
  return hp - c.hp;
}

// ---------- lieu ----------
test('puits : on va des départs à la porte sans tomber ni rester coincé, et la grande salle est libre', () => {
  const E = [...AR.etapes.keys()].map(i => ({ ...AR, etape: i, ...AR.etapes[i] }));
  const parcours = (ar, r, depart) => {
    const vus = new Set(), file = [depart], cle = (x, y) => x + ',' + y;
    const libre = (x, y) => { const p = { x, y, r }; collision(p, ar); return hyp(p.x - x, p.y - y) < 0.01 && !dansTrou(ar, x, y, 0) && !(ar.etape > 1 && surGouffre(ar, x, y)); };
    while (file.length) { const [x, y] = file.pop(); if (vus.has(cle(x, y)) || !libre(x, y)) continue; vus.add(cle(x, y)); file.push([x + 10, y], [x - 10, y], [x, y + 10], [x, y - 10]); }
    return q => [...vus].some(c => { const [x, y] = c.split(',').map(Number); return hyp(x - q.x, y - q.y) < 18; });
  };
  const c = parcours(E[2], 12, [480, 1500]);
  for (const q of [...AR.departs, AR.socle, ...AR.reprises, ...AR.seuil, AR.centre]) assert.ok(c(q), JSON.stringify(q));
  assert.ok(!parcours(E[0], 12, [480, 1500])({ x: 480, y: 900 }), 'la grille ferme le couloir');
  assert.ok(!parcours(E[1], 12, [480, 1500])({ x: 480, y: 600 }), 'la porte ferme la salle');
  const s = parcours(E[3], G.rayon, [480, 280]); for (const q of [...AR.portes, AR.centre]) assert.ok(s(q), 'le Rampant ' + JSON.stringify(q));
});

// ---------- torche ----------
test('torche : la prendre et la poser prennent un instant, et son porteur ne peut ni attaquer ni lancer de pouvoir', () => {
  for (const perso of PERSOS) {
    const { P, j, t } = couloir({ perso });
    Object.assign(j, { x: t.x, y: t.y + 25 }); const x = j.x;
    agir(P, 1, { rel: true }); assert.equal(t.par, null); assert.ok(j.geste);
    agir(P, Math.floor(L.torche.prend / DT) - 3, { mx: 1 }); assert.equal(t.par, null, 'trop tôt'); assert.equal(j.x, x, 'il ne bouge pas');
    jusqua(P, () => t.par === 'j0'); P.ev.length = 0; agir(P, 20, { mx: 1 }); assert.ok(j.x > x + 10); assert.equal(t.x, j.x);
    const y = j.y; agir(P, 8, { roll: true, my: 1 }); assert.ok(j.y > y + 30, 'la roulade reste permise'); assert.equal(t.par, 'j0');
    jusqua(P, () => j.roll <= 0); agir(P, 5);
    // Un clic la pose devant lui, sans attaquer
    agir(P, 1, { fire: true }); assert.equal(t.par, 'j0'); jusqua(P, () => t.par === null, { fire: true });
    assert.ok(Math.abs(hyp(t.x - j.x, t.y - j.y) - L.torche.devant) < 2 && t.y < j.y, 'devant');
    assert.equal(P.fleches.length, 0); assert.equal(evs(P, 'coup').length + evs(P, 'shoot').length, 0);
    agir(P, 20); agir(P, 20, { fire: true }); assert.ok(evs(P, 'coup').length + evs(P, 'shoot').length > 0, perso + ' attaque de nouveau');
  }
});

test('torche : un coup reçu interrompt le geste, et le porteur à terre la lâche allumée', () => {
  const { P, j, t } = couloir({ n: 2 });
  Object.assign(j, { x: t.x, y: t.y + 25 }); agir(P, 3, { rel: true }); P.blesserJoueur(j, 5, j.x, j.y - 10); agir(P, 30, { rel: true });
  assert.equal(t.par, null); agir(P, 1); prendre(P, j);
  j.inv = 0; P.blesserJoueur(j, 9999, j.x, j.y); agir(P, 1); assert.equal(j.etat, 'aterre'); assert.equal(t.par, null); assert.ok(t.feu);
});

// ---------- couloir ----------
test('couloir : le rejeton se rue sur le groupe dès que la lumière l\'atteint', () => {
  const { P, j, t } = couloir(), m = P.mobs[0], y = m.y; prendre(P, j);
  Object.assign(j, { x: 480, y: y + L.torche.rayon + 40 }); agir(P, 10); assert.ok(m.tapi && m.y === y, 'dans le noir, il attend');
  j.y = y + L.torche.rayon * 0.9; agir(P, 2); assert.ok(!m.tapi); const d = hyp(m.x - j.x, m.y - j.y); agir(P, 15); assert.ok(d - hyp(m.x - j.x, m.y - j.y) > 60, 'il fonce');
  const hp = j.hp; jusqua(P, () => j.hp < hp, {}, 60); assert.ok(!m.rue); assert.equal(t.par, 'j0');
});
test('couloir : une leçon, puis la porte retombe derrière le groupe et le Rampant arrive', () => {
  const { P, j, k, t } = couloir({ n: 2 });
  assert.equal(P.phase, 'entree'); assert.equal(P.arene.etape, 0); assert.equal(P.mobs.length, 1);
  agir(P, 300); assert.equal(P.boss, null, 'rien ne presse le groupe'); assert.equal(P.arene.etape, 0);
  // Il dort jusqu'à ce qu'on approche
  const m = P.mobs[0]; assert.ok(m.tapi); prendre(P, j); Object.assign(j, { x: 480, y: m.y + L.reveil - 10 }); agir(P, 2); assert.ok(!m.tapi); assert.equal(evs(P, 'rampe').length, 1);
  P.mobs = []; agir(P, 2); assert.equal(P.arene.etape, 1);
  for (const [i, z] of AR.braseros.slice(0, 2).entries()) { assert.equal(P.arene.etape, 1); Object.assign(j, { x: z.x + (z.x < 480 ? 1 : -1) * 34, y: z.y }); agir(P, secondes(L.brasero.allume)); assert.ok(P.puits.br[i].feu > 0); }
  agir(P, 1); assert.equal(P.arene.etape, 2);
  // Tant que l'un des deux manque, la porte reste ouverte un moment
  Object.assign(j, { x: 480, y: 560 }); agir(P, 30); assert.equal(P.arene.etape, 2); assert.equal(P.boss, null);
  Object.assign(k, { x: 500, y: 560 }); agir(P, 2); assert.equal(P.arene.etape, 3);
  jusqua(P, () => P.phase === 'boss'); assert.equal(P.boss.k, 'rampant'); assert.equal(t.par, 'j0');
});

test('couloir : on n\'attend pas un retardataire pour toujours, et la torche suit', () => {
  const { P, j, k, t } = couloir({ n: 2 });
  P.mobs = []; agir(P, 1); P.puits.br[0].feu = P.puits.br[1].feu = 1e9; agir(P, 1); assert.equal(P.arene.etape, 2);
  Object.assign(j, { x: 480, y: 560 }); Object.assign(k, { x: 480, y: 1400 }); t.x = 480; t.y = 1400;
  jusqua(P, () => P.arene.etape === 3, {}, secondes(L.retardataires) + 5);
  assert.ok(k.y < 600 && t.y < 600);
});

test('trous : les pieux blessent, puis on remonte au bord ; une roulade passe par-dessus', () => {
  const { P, j, t } = couloir(), z = AR.trous[0], bord = z.x + z.r + 14; prendre(P, j);
  Object.assign(j, { x: bord, y: z.y }); agir(P, 2); const hp = j.hp; jusqua(P, () => evs(P, 'chute').length, { mx: -1 }, 25);
  assert.equal(evs(P, 'chute')[0].q, 'pieux'); jusqua(P, () => evs(P, 'empale').length, { mx: -1 }, 15); assert.ok(j.hp < hp && j.hp > hp - L.trous.degats * 1.5); assert.ok(P.instantane().j.find(o => o.id === 'j0').px > 0);
  const x = j.x; agir(P, 5, { mx: 1, fire: true }); assert.equal(j.x, x, 'au fond, il ne peut rien faire'); assert.equal(t.par, 'j0', 'il garde la torche');
  jusqua(P, () => !j.tombe, {}, secondes(L.trous.duree)); assert.ok(!dansTrou(P.arene, j.x, j.y) && hyp(j.x - bord, j.y - z.y) < 30, 'remonté là où il se tenait'); assert.equal(evs(P, 'chute').length, 1);
  // Trop blessé, il y reste à terre, et on peut le relever
  j.hp = 5; j.inv = 0; Object.assign(j, { x: z.x, y: z.y }); jusqua(P, () => j.etat === 'aterre', {}, 30);
  const R = couloir({ perso: 'barbare' }); Object.assign(R.j, { x: 480, y: AR.trous[2].y + AR.trous[2].r + 13 }); agir(R.P, 2);
  R.j.roll = 0; agir(R.P, 1, { roll: true, my: -1 }); while (R.j.roll > 0) { agir(R.P, 1, { my: -1 }); assert.equal(evs(R.P, 'chute').length, 0); }
});

test('gouffre : y tomber tue sur le coup, sans relève possible ; la torche reste au bord', () => {
  const { P, j, k, t } = combat({ n: 2, x: 480, y: AR.gouffre.y + AR.gouffre.r + 20 }); prendre(P, j); Object.assign(j, { x: 400, y: 160 }); P.ev.length = 0;
  jusqua(P, () => j.etat !== 'ok', { my: -1 }, 60); assert.equal(j.etat, 'mort'); assert.equal(evs(P, 'chute')[0].q, 'gouffre'); assert.equal(evs(P, 'pdie').length, 1); assert.equal(evs(P, 'pdown').length, 0);
  assert.equal(t.par, null); assert.ok(t.feu && !sousPied(P, t.x, t.y, 0)); assert.equal(k.etat, 'ok');
  // Les ponts et la plate-forme du milieu portent, d'un bord à l'autre
  const B = combat({ x: 480, y: AR.gouffre.y + AR.gouffre.r + 10, by: 500, bx: 900 }); Object.assign(B.j, { x: 480, y: 170 }); agir(B.P, 110, { my: -1 }); assert.equal(B.j.etat, 'ok'); assert.ok(B.j.y < AR.gouffre.y - AR.gouffre.r, String(B.j.y));
});

test('marcher autour du gouffre : jamais au-dessus du vide, et on arrive', () => {
  const al = hasard(3), au = () => { for (;;) { const a = al() * 6.283, d = al() * 560, q = { x: AR.centre.x + Math.cos(a) * d, y: AR.centre.y + Math.sin(a) * d }; if (!surGouffre(AR, q.x, q.y, -14)) return q; } };
  for (let n = 0; n < 400; n++) {
    const p = au(), q = au(); let k = 0;
    for (; k < 400 && hyp(p.x - q.x, p.y - q.y) > 8; k++) { const o = longer(AR, p, q), d = hyp(o.x - p.x, o.y - p.y) || 1, v = Math.min(7, d); p.x += (o.x - p.x) / d * v; p.y += (o.y - p.y) / d * v; assert.ok(!surGouffre(AR, p.x, p.y), JSON.stringify([p, q])); }
    assert.ok(k < 400, JSON.stringify(q));
  }
});

test('dalles fragiles : d\'autres endroits à chaque partie ; elles tremblent, cèdent, et tuent', () => {
  const [A, B] = [dallesDe(11), dallesDe(12)]; assert.equal(A.length, DALLE.nombre); assert.notDeepEqual(A, B); assert.deepEqual(dallesDe(11), A);
  const o = combat({ alea: hasard(5) }), { P, j, t } = o, z = P.puits.dalles[0].z, autre = combat({ alea: hasard(6) }).P.puits; assert.notEqual(autre.tirage, P.puits.tirage);
  assert.deepEqual(dallesDe(P.instantane().pu.d[0]), P.puits.dalles.map(o => o.z), 'le navigateur retrouve les mêmes');
  Object.assign(t, { x: z.x, y: z.y }); Object.assign(j, { x: z.x, y: z.y }); P.ev.length = 0; agir(P, 5); assert.equal(evs(P, 'tremble').length, 1); assert.equal(j.etat, 'ok'); assert.ok(+P.instantane().pu.d[1][0] > 0);
  Object.assign(j, { x: z.x + 60, y: z.y }); agir(P, secondes(L.dalles.tient)); assert.equal(P.puits.dalles[0].use, 0, 'elle se remet'); Object.assign(j, { x: z.x, y: z.y });
  jusqua(P, () => P.puits.dalles[0].chute, {}, secondes(L.dalles.tient)); agir(P, 2); assert.equal(j.etat, 'mort'); assert.equal(evs(P, 'chute')[0].q, 'dalle'); assert.ok(!sousPied(P, t.x, t.y, 0), 'la torche roule au bord'); assert.equal(P.instantane().pu.d[1][0], '9');
  // Le Rampant qui s'abat dessus la casse d'un coup
  const C = combat({ alea: hasard(5) }), q = C.P.puits.dalles[1].z; Object.assign(C.t, { x: q.x, y: q.y }); Object.assign(C.b, { x: q.x, y: q.y, z: 50 }); seul(C.b, 'chute', 0.02, { tx: q.x, ty: q.y }); agir(C.P, 2); assert.ok(C.P.puits.dalles[1].chute);
});

test('après un échec dans la salle, on repart devant la porte ouverte, sans refaire les leçons', () => {
  const { P } = combat(); P.brisees = 3;
  for (const j of P.joueurs.values()) P.blesserJoueur(j, 9999, j.x, j.y);
  jusqua(P, () => P.phase === 'entree' && P.boss === null, {}, 1500);
  assert.equal(P.arene.etape, 2); assert.equal(P.mobs.length, 0); assert.ok(P.puits.t.feu && P.puits.t.y > 700);
  for (const j of P.joueurs.values()) assert.ok(j.y > 700 && j.etat === 'ok');
});

// ---------- lumière et noir ----------
test('dans le noir, le boss et ses rejetons ne craignent presque rien', () => {
  const { P, b, t } = combat(); P.puits.noir = -1e9;
  assert.ok(eclaire(P, b.x, b.y)); assert.ok(Math.abs(fleche(P, b) - 10) < 0.5);
  t.x = 480; t.y = 580; assert.ok(!eclaire(P, b.x, b.y)); P.ev.length = 0; assert.ok(Math.abs(fleche(P, b) - 10 * L.noir) < 0.3); assert.ok(evs(P, 'bhit')[0].pr);
  const m = P.ajouterMob('rejeton', 300, 200, 1); m.imm = 99; m.hp = m.max = 100; P.step(DT); const clair = () => { Object.assign(m, { x: 300, y: 200 }); return fleche(P, m); };
  const noir = clair(); Object.assign(t, { x: 300, y: 200 }); const jour = clair(); assert.ok(noir < jour * 0.4, `${noir} ${jour}`);
});

test('mains : elles saisissent celui qui reste trop longtemps dans le noir, jamais celui qui est éclairé', () => {
  const { P, j, k } = combat({ n: 2, by: 60, x: 250, y: 200 });
  Object.assign(k, { x: 480, y: 420 }); const hp = j.hp;
  agir(P, secondes(L.mains.delai) - 6); assert.equal(evs(P, 'mains').length, 0);
  agir(P, 10); assert.equal(evs(P, 'mains').length, 1); assert.equal(evs(P, 'mains')[0].id, 'j0'); assert.ok(j.hp < hp && j.imm > 0); assert.equal(k.hp, k.st.pvMax);
});

test('ponts : même dans le noir, les mains n\'y atteignent personne', () => {
  const { P, j, k } = combat({ n: 2, bx: 900, by: 60, x: AR.gouffre.x, y: AR.gouffre.y }); Object.assign(P.puits.t, { x: 480, y: 580 }); Object.assign(k, { x: 200, y: 60 });
  assert.ok(!eclaire(P, j.x, j.y)); agir(P, secondes(L.mains.delai + 2)); assert.ok(evs(P, 'mains').length > 0 && evs(P, 'mains').every(e => e.id === 'j1')); assert.equal(j.hp, j.st.pvMax);
});

test('braseros : ils s\'éteignent avec le temps, sauf le dernier, et rallument la torche', () => {
  const { P, j, t } = combat({ by: 60 }), br = P.puits.br, z = AR.braseros[2];
  br[2].feu = 0.4; br[3].feu = 1.2; agir(P, 60); assert.equal(br[2].feu, 0); assert.ok(br[3].feu > 0, 'le dernier tient'); assert.equal(evs(P, 'eteint').length, 1);
  prendre(P, j); const vers = q => Object.assign(j, { x: q.x + Math.sign(480 - q.x) * 32, y: q.y + Math.sign(280 - q.y) * 20 });
  vers(z); agir(P, secondes(L.brasero.allume)); assert.ok(br[2].feu > L.brasero.duree - 2);
  t.feu = false; vers(z); agir(P, secondes(L.brasero.allume)); assert.ok(t.feu, 'la torche reprend au brasero');
  // Plus rien ne brûle : un brasero finit par se raviver seul
  t.feu = false; Object.assign(j, { x: 480, y: 400 }); for (const o of br) o.feu = 0; agir(P, secondes(L.brasero.ravive)); assert.ok(br.some(o => o.feu > 0));
});

// ---------- le Rampant ----------
test('revers : il projette le porteur hors de la lumière, et la torche reste sur place', () => {
  const { P, b, j, t } = combat({ y: 360, by: 290 }); prendre(P, j); Object.assign(j, { x: 480, y: 360 }); P.ev.length = 0;
  seul(b, 'arme', 0.05); agir(P, 4); assert.equal(evs(P, 'revers').length, 1); assert.equal(evs(P, 'projete').length, 1); assert.equal(t.par, null); assert.ok(t.feu);
  assert.ok(j.hp <= j.st.pvMax - G.revers.degats * 0.9); figer(b);
  agir(P, 45); assert.ok(hyp(j.x - t.x, j.y - t.y) > 100, 'loin de la torche'); assert.ok(!eclaire(P, j.x, j.y), 'dans le noir');
  // Une roulade au bon moment l'évite, et le porteur garde la torche
  const E = combat({ y: 360, by: 290 }); prendre(E.P, E.j); Object.assign(E.j, { x: 480, y: 360 }); seul(E.b, 'arme', 0.1); agir(E.P, 6, { roll: true, my: 1 }); assert.equal(E.j.hp, E.j.st.pvMax); assert.equal(E.t.par, 'j0');
});

test('souffle : il repousse les joueurs et éteint la torche ; tenue pendant une roulade ou hors du vent, elle tient', () => {
  const { P, b, j, t } = combat({ y: 400, by: 280 }), y = j.y;
  seul(b, 'inspire', 0.05); agir(P, secondes(G.souffle.duree)); assert.ok(!t.feu); assert.equal(evs(P, 'eteint').length, 1); assert.ok(j.y > y + 40, `${j.y}`); assert.equal(j.hp, j.st.pvMax, 'le vent ne blesse pas');
  const D = combat({ y: 200, by: 280 }); Object.assign(D.t, { x: 480, y: 160 }); seul(D.b, 'souffle', G.souffle.duree); agir(D.P, secondes(G.souffle.duree)); assert.ok(D.t.feu, 'derrière lui');
  const R = combat({ perso: 'barbare', y: 400, by: 280 }); prendre(R.P, R.j); Object.assign(R.j, { x: 480, y: 420 }); R.t.souffle = L.tient * 0.8; seul(R.b, 'souffle', G.souffle.duree); agir(R.P, 3, { roll: true, mx: 1 }); assert.ok(R.t.feu); assert.equal(R.t.souffle, 0);
});

test('colonnes : elles abritent la torche du souffle, et s\'écroulent si le Rampant s\'y jette', () => {
  const c = AR.colonnes[1], a = Math.atan2(c.y - AR.centre.y, c.x - AR.centre.x), en = l => ({ x: c.x + Math.cos(a) * l, y: c.y + Math.sin(a) * l });
  const souffle = brisees => { const o = combat(); o.P.brisees = brisees; Object.assign(o.t, en(60)); Object.assign(o.j, { x: 800, y: 300 }); Object.assign(o.b, en(-90), { face: a }); seul(o.b, 'souffle', G.souffle.duree); agir(o.P, secondes(G.souffle.duree)); return o.t.feu; };
  assert.ok(souffle(3), 'à l\'abri'); assert.ok(!souffle(3 + (4 << 1)), 'la colonne est tombée');
  const { P, b, j, t } = combat(); Object.assign(t, { x: 800, y: 300 }); Object.assign(j, { x: 800, y: 320 }); b.furie = 1; b.gobeCd = 99; Object.assign(b, en(-110), { face: a }); seul(b, 'envers', 3, { reste: 400, touches: new Set() });
  jusqua(P, () => b.st !== 'envers'); assert.equal(b.st, 'etourdi'); assert.ok(b.tm > G.envers.sonne, 'sonné plus longtemps que contre un mur'); assert.equal(evs(P, 'colonne')[0].i, 1); assert.equal(P.arene.colonnes.length, AR.colonnes.length - 1); assert.equal(P.arene.etape, 3);
});

test('cage à feu : un seul coup sur la chaîne la fait tomber sur le Rampant, et elle éclaire', () => {
  for (const perso of PERSOS) {
    const { P, b, j, k, t } = combat({ perso, n: 2, bx: AR.cage.x, by: AR.cage.y }), z = AR.chaine; Object.assign(k, { x: AR.cage.x + 40, y: AR.cage.y }); P.puits.noir = -1e9; t.feu = false; k.inv = 0;
    Object.assign(j, { x: z.x - 40, y: z.y }); P.ev.length = 0; jusqua(P, () => P.puits.cage.st === 1, { fire: true, aim: 0 }, 45); assert.equal(evs(P, 'decroche').length, 1); assert.equal(P.instantane().an.find(o => o.id === 'cage').l, AR.cage.r, 'on voit où elle tombe');
    const hp = b.hp; assert.equal(b.hp, b.max); jusqua(P, () => P.puits.cage.st === 2, {}, secondes(L.cage.chute)); assert.ok(b.hp < hp - b.max * L.cage.part * 0.9, perso); assert.equal(b.st, 'sonne'); assert.ok(k.hp < k.st.pvMax, 'ceux qui sont dessous aussi');
    assert.ok(eclaire(P, AR.cage.x - L.cage.lumiere * 0.8, AR.cage.y)); assert.equal(P.liens(0, 0, 'j0').length, 0, 'une seule fois'); figer(b); agir(P, secondes(L.cage.duree)); assert.ok(!eclaire(P, AR.cage.x, AR.cage.y));
  }
});

test('assommé sur un pont, il se retient par les mains : on les frappe, il tombe et remonte très blessé', () => {
  for (const perso of PERSOS) {
    const c = AR.gouffre, { P, b, j, t } = combat({ perso, bx: c.x, by: c.y + 95, x: c.x, y: c.y + 20 }); Object.assign(t, { x: c.x, y: c.y }); j.inv = 1e9;
    seul(b, 'bond', 0.02, { sx: b.x, sy: b.y, tx: c.x, ty: c.y + 100 }); t.x = c.x; t.y = c.y - 150; agir(P, 2); assert.equal(b.st, 'pend'); const m = b.prises; assert.ok(surPont(P.arene, m.x, m.y)); agir(P, 15); assert.ok(b.z < -20); assert.ok(surGouffre(P.arene, b.x, b.y)); assert.equal(P.corps().length, 0);
    assert.ok(P.instantane().b.pr[2] > 0.5); const hp = b.hp; Object.assign(j, { x: c.x, y: m.y });
    jusqua(P, () => b.st !== 'pend', { fire: true, aim: Math.atan2(m.y - j.y, m.x - j.x) }, secondes(G.pend.duree)); assert.equal(b.st, 'tombe', perso); assert.equal(evs(P, 'precipite').length, 1);
    jusqua(P, () => b.st === 'abime'); assert.ok(Math.abs(hp - b.hp - b.max * G.pend.part) < 1); jusqua(P, () => b.st === 'tourne', {}, 300); assert.equal(b.z, 0); assert.ok(!surPont(P.arene, b.x, b.y)); assert.ok(hyp(b.x - t.x, b.y - t.y) > 150, 'loin de la torche');
  }
  // Personne ne le frappe : il se hisse sur le pont, et ne glissera plus avant un moment
  const c = AR.gouffre, { P, b, j, t } = combat({ x: 200, y: 200 }), sonner = () => { Object.assign(b, { x: c.x, y: c.y }); Object.assign(t, { x: c.x, y: c.y - 150 }); seul(b, 'bond', 0.02, { sx: c.x, sy: c.y, tx: c.x, ty: c.y }); agir(P, 2); };
  sonner(); assert.equal(b.st, 'pend'); const hp = b.hp; b.tm = 0.02; agir(P, 2); assert.equal(b.st, 'hisse'); jusqua(P, () => b.st === 'tourne'); assert.ok(!surGouffre(P.arene, b.x, b.y) && b.z === 0 && b.hp === hp); sonner(); assert.equal(b.st, 'sonne');
});

test('phase 2 : il avale la torche, son ventre éclaire, et le frapper la lui fait rendre', () => {
  const { P, b, j, t } = combat(); prendre(P, j); figer(b);
  b.hp = b.max * (G.furie.seuil - 0.01); P.ev.length = 0; agir(P, 1); assert.equal(evs(P, 'furie').length, 1); assert.equal(b.st, 'cri');
  jusqua(P, () => t.avale); assert.equal(t.par, null); assert.ok(b.ventre); assert.ok(eclaire(P, b.x, b.y)); assert.equal(P.instantane().pu.t[2], 2);
  assert.equal(j.hp, j.st.pvMax, 'la première fois, il l\'arrache sans blesser');
  jusqua(P, () => b.st === 'tourne'); figer(b); Object.assign(j, { x: b.x, y: b.y + 120 }); agir(P, 1, { rel: true }); assert.ok(!j.geste, 'rien à ramasser');
  const n = Math.ceil(b.max * G.ventre.rend / 10); for (let i = 0; i < n + 2 && t.avale; i++) { figer(b); fleche(P, b); j.hp = j.st.pvMax; }
  assert.ok(!t.avale && t.feu); assert.equal(evs(P, 'recrache').length, 1); assert.equal(b.st, 'vide'); assert.ok(!b.ventre);
});

test('phase 2 : il annonce son bond sur la torche ; si on l\'emporte, il s\'écrase et reste sonné', () => {
  for (const emporte of [true, false]) {
    const { P, b, j, t } = combat({ by: 260 }); b.furie = 1; j.inv = 1e9; seul(b, 'guette', G.gobe.verrou * 0.9, { tx: t.x, ty: t.y });
    if (emporte) { t.x = 480 + G.gobe.rayon + 60; j.x = 700; }
    jusqua(P, () => b.st === (emporte ? 'sonne' : 'avale')); assert.equal(t.avale, !emporte); assert.equal(evs(P, 'manque').length, emporte ? 1 : 0);
  }
});

test('Rampant : en deux phases, tous ses états passent, sans valeur invalide ni sortie de la salle', () => {
  const { P, b } = combat({ n: 2, alea: hasard(8) }), vus = new Set(); b.st = 'entree'; b.tm = 0.1;
  const S7 = AR.salle;
  for (let i = 0; i < 30 * 150; i++) {
    for (const j of P.joueurs.values()) { j.hp = j.st.pvMax; j.etat = 'ok'; }
    if (i === 1800) b.hp = b.max * 0.5; if (b.ventre && i % 300 === 0) b.ventre.reste = 0; if (!P.puits.t.avale && i % 200 === 0) { P.puits.t.feu = true; if (i % 400 === 0) Object.assign(P.puits.t, { x: 480, y: i % 800 ? 300 : AR.gouffre.y }); }
    P.step(DT); vus.add(b.st); P.instantane();
    assert.ok(Number.isFinite(b.x + b.y + b.face) && hyp(b.x - S7.x, b.y - S7.y) < S7.a + 1, `${b.x},${b.y}`);
  }
  for (const st of ['tourne', 'fond', 'arme', 'inspire', 'souffle', 'rec', 'cri', 'bond', 'avale', 'guette', 'vide', 'tend', 'couvre', 'tapit', 'traine', 'serre', 'grimpe', 'monte', 'plafond', 'chute', 'dresse', 'contracte', 'retourne', 'envers', 'etourdi']) assert.ok(vus.has(st), `état ${st} jamais vu`);
});

// ---------- les six autres attaques ----------
const couvrir = (P, b, t) => { seul(b, 'tend', 0.05, { tx: t.x, ty: t.y }); jusqua(P, () => b.st !== 'tend'); };
test('la main sur la flamme : noir complet, braseros compris, jusqu\'à ce qu\'on ait assez frappé la main', () => {
  for (const perso of PERSOS) {
    const { P, b, j, t } = combat({ perso, x: 480, y: 445 }); P.puits.br[2].feu = 30;
    couvrir(P, b, t); assert.equal(b.st, 'couvre'); const z = AR.braseros[2];
    assert.ok(!eclaire(P, t.x, t.y) && !eclaire(P, z.x, z.y), 'tout est noir'); assert.equal(P.instantane().pu.t[2], 3);
    agir(P, 5, { rel: true }); assert.equal(j.geste, null, 'on ne ramasse pas une torche couverte');
    P.ev.length = 0; jusqua(P, () => { Object.assign(j, { x: 480, y: 430, hp: j.st.pvMax, res: j.st.ressourceMax, inv: 1 }); return b.st !== 'couvre'; }, { fire: true }, 30 * 6);
    assert.equal(b.st, 'sonne', perso); assert.ok(t.feu && !b.main && eclaire(P, t.x, t.y));
  }
});
test('la main sur la flamme : emportée à temps, la torche lui échappe ; personne ne frappe, il l\'écrase', () => {
  const A = combat({ x: 480, y: 425 }); seul(A.b, 'tend', 1, { tx: 480, ty: 400 }); prendre(A.P, A.j); A.j.x = 700; jusqua(A.P, () => A.b.st !== 'tend');
  assert.equal(A.b.st, 'sonne'); assert.ok(!A.b.main);
  const B = combat({ x: 200, y: 250 }); couvrir(B.P, B.b, B.t); assert.equal(B.b.st, 'couvre'); B.b.tm = 0.01; agir(B.P, 2); assert.ok(!B.t.feu && !B.b.main);
});
const attraper = n => { const o = combat({ n, x: 480, y: 360 }); if (o.k) Object.assign(o.k, { x: 480, y: 520 }); seul(o.b, 'tapit', 0.05); jusqua(o.P, () => o.b.st !== 'tapit'); assert.equal(o.b.st, 'traine'); return o; };
test('traîné dans le noir : la lumière de la torche le fait lâcher', () => {
  const { P, b, j, k, t } = attraper(2); assert.equal(j.prise.par, 'traine');
  jusqua(P, () => b.st === 'serre'); assert.ok(!eclaire(P, b.x, b.y), 'il l\'emmène hors de la lumière'); assert.ok(hyp(j.x - b.x, j.y - b.y) < 90);
  for (let i = 0; i < 40; i++) agir(P, 1, { roll: i % 2 === 0 }); assert.ok(j.prise, 'un allié est libre : se débattre ne suffit pas');
  Object.assign(k, { x: b.x + 60 * Math.sign(480 - b.x || 1), y: b.y }); t.par = 'j1'; jusqua(P, () => !j.prise, {}, secondes(G.traine.lumiere) + 3); assert.equal(b.st, 'sonne'); assert.equal(b.tire, null);
});
test('traîné dans le noir : seul, on se dégage ; une roulade l\'évite ; à la fin il jette sa prise', () => {
  const A = attraper(1); for (let i = 0; i < 60 && A.j.prise; i++) agir(A.P, 1, { roll: i % 2 === 0 }); assert.ok(!A.j.prise);
  const B = combat({ x: 480, y: 360 }); seul(B.b, 'tapit', 0.08); agir(B.P, 6, { roll: true, mx: 1 }); assert.ok(!B.j.prise);
  const C = attraper(2); C.k.y = 600; jusqua(C.P, () => C.b.st === 'serre'); C.b.tm = 0.01; const hp = C.j.hp; agir(C.P, 2); assert.ok(!C.j.prise && C.j.hp < hp);
});
test('le bond : il disparaît au plafond, la poussière prévient, et il retombe sur la torche', () => {
  const { P, b, j, t } = combat({ x: 480, y: 400 }); t.par = 'j0'; seul(b, 'monte', 0.05); jusqua(P, () => b.st === 'plafond');
  assert.equal(P.corps().length, 0, 'intouchable'); assert.ok(!P.instantane().an?.length); P.ev.length = 0;
  jusqua(P, () => evs(P, 'poussiere').length); assert.equal(P.instantane().an.length, 1); const hp = j.hp;
  jusqua(P, () => b.st === 'rec'); assert.ok(hyp(b.x - 480, b.y - 400) < 40); assert.ok(j.hp < hp); assert.equal(t.par, null); assert.equal(b.z, 0);
});
test('les paumes : l\'onde éteint les braseros proches et renverse qui n\'a pas roulé', () => {
  const { P, b, j, k } = combat({ n: 2, x: 400, y: 330, by: 280 }); Object.assign(k, { x: 560, y: 330 }); P.puits.br[2].feu = P.puits.br[4].feu = 30; Object.assign(b, { x: 400, y: 200 }); Object.assign(j, { x: 400, y: 290 });
  seul(b, 'dresse', 0.02); agir(P, 1); assert.ok(b.onde); k.roll = 0.6; const hk = k.hp;
  jusqua(P, () => !b.onde); assert.ok(j.renverse > 0 && j.imm > 0, 'renversé'); assert.equal(k.hp, hk, 'il a roulé'); assert.equal(P.puits.br[2].feu, 0);
  const x = j.x; j.kx = j.ky = 0; agir(P, 3, { mx: 1 }); assert.ok(Math.abs(j.x - x) < 1, 'à terre, il ne marche pas'); agir(P, secondes(G.paumes.renverse)); assert.equal(j.renverse, 0);
});
test('le crachat de braises : les flaques brûlent et éclairent', () => {
  const { P, b, j, t } = combat({ x: 480, y: 400 }); t.feu = false; b.furie = 1; seul(b, 'contracte', 0.02); agir(P, 1); assert.equal(P.nappes.length, G.braises.nombre); figer(b);
  const z = P.nappes[0]; assert.ok(!eclaire(P, z.x, z.y)); jusqua(P, () => z.vol <= 0); assert.ok(eclaire(P, z.x, z.y) && eclaire(P, z.x + G.braises.lumiere * 0.8, z.y));
  Object.assign(j, { x: z.x, y: z.y }); const hp = j.hp; agir(P, 15); assert.ok(j.hp < hp); agir(P, secondes(G.braises.duree)); assert.equal(P.nappes.length, 0); assert.ok(!eclaire(P, z.x, z.y));
});
test('la course à l\'envers : contre un mur il s\'assomme, le ventre à découvert ; au milieu de la salle, non', () => {
  const { P, b, j, t } = combat({ x: 480, y: 560, by: 420 }); t.feu = false; b.furie = 1; b.gobeCd = 99; b.face = Math.PI / 2; seul(b, 'retourne', 0.2, { tx: 480, ty: 560 }); const hp = j.hp;
  jusqua(P, () => !['retourne', 'envers'].includes(b.st)); assert.equal(b.st, 'etourdi'); assert.ok(j.hp < hp); assert.ok(eclaire(P, b.x, b.y));
  P.mobs = []; Object.assign(j, { x: 200, y: 200 }); assert.ok(Math.abs(fleche(P, { x: b.x, y: b.y, r: b.r, get hp() { return b.hp; } }) - 10 * G.envers.ventre) < 0.1, 'coups plus forts');
  jusqua(P, () => b.st !== 'etourdi'); assert.equal(b.nu, 0);
  const B = combat({ x: 480, y: 250, by: 30 }); B.b.furie = 1; B.b.gobeCd = 99; seul(B.b, 'retourne', 0.2, { tx: 480, ty: 60 }); B.j.x = 200; B.j.y = 300; B.b.cible = null; B.b.face = Math.PI / 2; B.b.st = 'retourne'; B.b.tm = 0.01; jusqua(B.P, () => !['retourne', 'envers'].includes(B.b.st)); assert.equal(B.b.st, 'rec');
});
test('sa faim ou sa mort lui fait tout lâcher', () => {
  const A = attraper(2); A.b.hp = A.b.max * 0.3; agir(A.P, 1); assert.equal(A.b.st, 'cri'); assert.ok(!A.j.prise);
  const B = combat({ x: 200, y: 250 }); couvrir(B.P, B.b, B.t); B.b.hp = 1; B.P.toucherBoss(B.b, 50, 0, 0, null, { x: 0, y: 0, ang: 0 }); assert.equal(B.P.phase, 'victoire'); assert.ok(eclaire(B.P, B.t.x, B.t.y));
});

test('mort du Rampant : l\'épisode est gagné, même la torche dans le ventre', () => {
  const { P, b, t } = combat(); Object.assign(t, { avale: true, par: null }); b.ventre = { reste: 1e9, max: 1e9 }; b.hp = 1; fleche(P, b);
  assert.equal(P.phase, 'victoire'); P.step(DT); assert.ok(!t.avale && t.feu);
});

test('chaque matière tranchée ou touchée a ses éclats à l\'écran', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), rendu = readFileSync(new URL('../client/js/rendu.js', import.meta.url), 'utf8');
  const PM = rendu.slice(rendu.indexOf('const PM = {'), rendu.indexOf('for (const k in PM)')), connues = new Set([...PM.matchAll(/(\w+): (?:new T3|mat\()/g)].map(m => m[1])), ligne = rendu.split('\n').find(l => l.includes("case 'entaille':"));
  const dossier = new URL('../server/', import.meta.url), q = new Set(readdirSync(dossier).filter(f => f.endsWith('.js')).flatMap(f => [...readFileSync(new URL(f, dossier), 'utf8').matchAll(/cle: [^{}]*?q: '(\w+)'/g)].map(m => m[1])));
  assert.ok(q.has('maillon') && q.has('main') && q.has('fil'));
  for (const m of q) assert.ok(connues.has(m) || ligne.includes(`e.q === '${m}'`), m);
});
