// Tests du niveau 2 : marée, noyés, prises et Engloutisseuse (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { saisir } from '../server/crypte.js';
import { ARENES, DT, bougerJoueur, collision, dansEau, dansPilier, hyp, rayonSec, teleporter } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.crypte, EP = d.episodes.episodes.find(e => e.arene === 'crypte'), MAREE = EP.maree;
const N = d.episodes.monstres.noye, G = d.episodes.monstres.pieuvre, PAR = d.pouvoirs.parade, PERSOS = Object.keys(d.personnages);
const presque = (x, y, m = '', e = 0.01) => assert.ok(Math.abs(x - y) < e, `${m} ${x} ≠ ${y}`);
const parfaites = P => P.ev.filter(e => e.k === 'parfait'), evs = (P, k) => P.ev.filter(e => e.k === k);
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: 0, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 300) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };

/** Partie dans la crypte, vague vidée et marée arrêtée au niveau n ; le premier joueur joue perso, les autres l'archer. */
function crypte({ perso = 'archer', n = 1, eau = 0, x = 480, y = 260, boss = false } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea: () => 0.5 });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
  P.eau.n = eau; P.eau.st = eau ? 'haut' : 'bas'; P.eau.t = 1e9;
  for (const j of P.joueurs.values()) { j.inv = 0; j.hp = j.st.pvMax; }
  const j = P.joueurs.get('j0'); Object.assign(j, { x, y, res: j.st.ressourceMax });
  if (n > 1) Object.assign(P.joueurs.get('j1'), { x: 860, y: 520 });
  if (boss) { P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; Object.assign(P.boss, { z: 0, st: 'guette', tm: 1e9, td: 1e9, cible: 'j0' }); }
  P.ev.length = 0;
  return { P, j, a: P.joueurs.get('j1'), b: P.boss };
}
/** Lance une attaque de la pieuvre par le chemin normal */
const attaque = (P, nom) => { Object.assign(P.boss, { sac: [nom], derniere: '', st: 'guette', tm: 0.001, td: 1, suite: 0 }); P.step(DT); assert.equal(P.boss.st, nom); };

// ---------- salle et marée ----------
test('crypte : départs, îlots et portes sont accessibles, et on passe entre chaque obstacle', () => {
  // Parcours de proche en proche sur une grille de 6 px, pour un joueur à pied
  const libre = (x, y) => { const p = { x, y, r: 12 }; collision(p, AR); return hyp(p.x - x, p.y - y) < 0.01 && AR.fosses.every(f => hyp(x - f.x, y - f.y) >= f.r + 12); };
  const vus = new Set(), file = [[480, 324]], cle = (x, y) => x + ',' + y;
  while (file.length) { const [x, y] = file.pop(); if (vus.has(cle(x, y)) || !libre(x, y)) continue; vus.add(cle(x, y)); file.push([x + 6, y], [x - 6, y], [x, y + 6], [x, y - 6]); }
  const pres = (q, r = 9) => [...vus].some(c => { const [x, y] = c.split(',').map(Number); return hyp(x - q.x, y - q.y) < r; });
  for (const q of [...AR.departs, ...AR.ilots]) assert.ok(pres(q), JSON.stringify(q));
  for (const q of AR.portes) assert.ok(pres(q, 24), 'porte ' + JSON.stringify(q));
  // Aucun recoin isolé : tout ce qui est libre se rejoint
  for (let x = 60; x < 910; x += 6) for (let y = 12; y < 556; y += 6) if (libre(x, y) && !vus.has(cle(x, y))) assert.fail(`recoin fermé en ${x},${y}`);
  for (const q of AR.departs) assert.ok(!dansEau(q.x, q.y, 1, AR), 'on commence au sec');
});

test('crypte : la marée monte, ralentit dans l\'eau mais pas sur un îlot, puis redescend', () => {
  const { P, j } = crypte(), { eau } = P;
  const vitesse = (x, y) => { Object.assign(j, { x, y, kx: 0, ky: 0 }); agir(P, 10, { mx: 1 }); return hyp(j.x - x, j.y - y) / (10 * DT); };
  presque(vitesse(450, 260), j.st.vitesse, 'à sec', 1);
  eau.t = 0; agir(P, 2); assert.equal(eau.st, 'monte'); assert.equal(evs(P, 'maree')[0].st, 'monte');
  jusqua(P, () => eau.st === 'haut'); presque(eau.n, 1); eau.t = 1e9;
  presque(vitesse(450, 260), j.st.vitesse * MAREE.ralenti, 'dans l\'eau', 1);
  presque(vitesse(460, 340), j.st.vitesse, 'sur l\'îlot', 1);
  // Tout est noyé sauf les îlots, dont la partie sèche rétrécit
  const [q] = AR.ilots; assert.ok(rayonSec(q, 1) < q.r * 0.8 && rayonSec(q, 1) > q.r * 0.5); assert.ok(rayonSec(q, MAREE.furie.niveau) < rayonSec(q, 1));
  presque(rayonSec(q, 0), q.r); assert.ok(!dansEau(q.x + rayonSec(q, 1) - 1, q.y, 1, AR) && dansEau(q.x + rayonSec(q, 1) + 1, q.y, 1, AR));
  eau.t = 0; agir(P, 2); assert.equal(eau.st, 'descend'); jusqua(P, () => eau.st === 'bas'); assert.equal(eau.n, 0);
});

test('crypte : le navigateur prédit exactement le même déplacement dans l\'eau, contre les fosses et en esquivant', () => {
  for (const perso of PERSOS) {
    const { P, j } = crypte({ perso, eau: 1, x: 480, y: 215 }), s = P.instantane().ea; assert.equal(s.n, 1); assert.equal(s.k, MAREE.ralenti);
    const p = { ...j, eau: s.n, eauK: s.k };
    for (let i = 0; i < 90; i++) { const e = { mx: Math.sin(i / 20), my: -Math.cos(i / 9), aim: i / 7, roll: i % 40 === 5 }; agir(P, 1, e); bougerJoueur(p, e, DT, j.st, AR); }
    presque(p.x, j.x, perso); presque(p.y, j.y, perso);
  }
});

test('crypte : on ne marche pas dans les fosses, on tire par-dessus, et le mage n\'y atterrit pas', () => {
  const [f] = AR.fosses, { P, j } = crypte({ x: f.x, y: f.y + f.r + 14 });
  agir(P, 40, { my: -1 }); presque(hyp(j.x - f.x, j.y - f.y), f.r + j.r, '', 0.1);
  P.fleches.push({ id: 1, x: f.x, y: f.y + 90, vx: 0, vy: -400, ang: 0, life: 1, dist: 0, r: 4, own: 'j0', dmg: 1, k: 'n', perce: null });
  for (let i = 0; i < 8; i++) P.step(DT); assert.equal(P.fleches.length, 1);
  for (let a = 0; a < 6.28; a += 0.1) { const p = { x: f.x + 100, y: f.y + 30, r: 12 }; teleporter(p, Math.cos(a), Math.sin(a), 130, AR); assert.ok(AR.fosses.every(q => hyp(p.x - q.x, p.y - q.y) >= q.r + 12)); }
});

// ---------- noyés et prises ----------
const agrippe = (o = {}) => { const c = crypte({ x: 480, y: 340, ...o }), m = c.P.ajouterMob('noye', 480 + 12 + N.rayon + 5, 340); m.cd = 0; jusqua(c.P, () => c.j.prise); return { ...c, m }; };

test('noyé : tend les bras, puis agrippe ; on ne peut plus marcher ni esquiver, mais on peut frapper', () => {
  for (const perso of PERSOS) {
    const { P, j, m } = agrippe({ perso }), x = j.x, hp = j.hp;
    assert.equal(m.tient, j); const s = P.instantane(); assert.ok(s.j[0].pr > 0.9); assert.equal(s.m[0].ti, 1);
    agir(P, 15, { mx: -1 }); presque(j.x, x, perso); presque(hp - j.hp, N.prise.degatsParSeconde * 0.5 * (j.degats ?? 1), perso, 3); assert.ok(j.hp < hp);
    m.hp = 1; jusqua(P, () => !P.mobs.includes(m), { fire: true, aim: Math.atan2(m.y - j.y, m.x - j.x) }, 60);
    agir(P, 2); assert.equal(j.prise, null, `${perso} libéré en tuant le noyé`); assert.ok(j.repit > 0);
    agir(P, 5, { mx: -1 }); assert.ok(j.x < x);
  }
});

test('noyé : on se dégage en martelant la touche d\'esquive, sinon il lâche au bout d\'un moment', () => {
  const { P, j, m } = agrippe(); let n = 0;
  while (j.prise && n < 30) { agir(P, 1, { roll: true }); agir(P, 1); n++; }
  assert.equal(n, N.prise.debat); assert.equal(evs(P, 'degage').length, n); assert.equal(evs(P, 'lache').length, 1); assert.ok(P.mobs.includes(m));
  const o = agrippe(); let t = 0; while (o.j.prise && t < 10) { agir(o.P, 1); t += DT; }
  presque(t, N.prise.duree, 'durée', 0.1); assert.ok(o.j.hp > 0);
  // Tout juste libéré, il reçoit un coup de griffe et n'est pas repris aussitôt
  o.m.cd = 0; o.j.inv = 0; const hp = o.j.hp; jusqua(o.P, () => o.j.hp < hp); assert.equal(o.j.prise, null);
});

test('noyé : parade parfaite et simple esquive au moment où ses bras se referment, pour chaque personnage', () => {
  for (const perso of PERSOS) {
    const { P, j } = crypte({ perso, x: 480, y: 340 }), m = P.ajouterMob('noye', 480 + 12 + N.rayon + 5, 340); m.cd = 0;
    jusqua(P, () => m.geste > 0 && m.geste < PAR.fenetre * 0.6); agir(P, 1, { roll: true, mx: -1 }); agir(P, 8);
    assert.equal(parfaites(P).length, 1, perso); assert.equal(j.prise, null); assert.equal(j.hp, j.st.pvMax); assert.ok(m.fige > 0);
  }
});

test('noyé : un allié peut libérer celui qui est tenu ; quitter la partie ou mourir ne bloque personne', () => {
  const { P, j, a, m } = agrippe({ n: 2 }); Object.assign(a, { x: 600, y: 340 });
  m.hp = 1; for (let i = 0; i < 40 && P.mobs.includes(m); i++) agir(P, 1, { fire: true, aim: Math.PI }, 'j1');
  P.step(DT); assert.equal(j.prise, null);
  const o = agrippe({ n: 2 }); o.P.retirerJoueur('j0'); for (let i = 0; i < 60; i++) o.P.step(DT); assert.equal(o.m.tient, null);
  const q = agrippe({ n: 2 }); q.j.hp = 0.5; agir(q.P, 10); assert.equal(q.j.etat, 'aterre'); assert.equal(q.j.prise, null); for (let i = 0; i < 30; i++) q.P.step(DT); assert.equal(q.m.tient, null);
});

test('noyé : plus rapide dans l\'eau qu\'à pied', () => {
  const pas = eau => { const { P } = crypte({ eau, x: 860, y: 500 }), m = P.ajouterMob('noye', 480, 500), x = m.x; for (let i = 0; i < 20; i++) P.step(DT); return m.x - x; };
  assert.ok(pas(1) > pas(0) * 1.4);
});

// ---------- Engloutisseuse ----------
test('Engloutisseuse : elle surgit de la fosse du haut, et chaque personnage peut l\'atteindre depuis le bord de chaque fosse', () => {
  const { P } = crypte(); P.attenteBoss = 0; jusqua(P, () => P.boss); assert.equal(P.boss.k, 'pieuvre'); assert.equal(P.boss.max, EP.boss.pv);
  jusqua(P, () => P.boss.st === 'guette'); assert.equal(P.boss.z, 0); assert.equal(evs(P, 'gerbe').length, 1);
  for (const perso of PERSOS) for (const [i, f] of AR.fosses.entries()) for (const an of [0, 2, 4]) {
    const { P, j, b } = crypte({ perso, boss: true }); Object.assign(b, { x: f.x, y: f.y, fosse: i });
    Object.assign(j, { x: f.x + Math.cos(an) * (f.r + 13), y: f.y + Math.sin(an) * (f.r + 13) }); if (dansPilier(j.x, j.y, AR)) continue;
    agir(P, 20, { fire: true, aim: an + Math.PI }); assert.ok(b.hp < b.max, `${perso}, fosse ${i}, angle ${an}`);
    b.z = 100; const hp = b.hp; for (const l of [P.fleches, P.zones]) l.length = 0; for (const o of P.joueurs.values()) o.cd = 0; b.feu = null; agir(P, 20, { fire: true, aim: an + Math.PI }); assert.equal(b.hp, hp, 'intouchable sous l\'eau');
  }
});

test('coup de tentacule : vise, se verrouille, s\'abat ; on l\'évite en sortant du couloir, on le pare en esquivant', () => {
  const { P, j, b } = crypte({ boss: true, y: 300 }); attaque(P, 'frappe');
  const [T] = P.tentacules; assert.equal(P.tentacules.length, G.frappe.nombre); presque(hyp(T.x - b.x, T.y - b.y), AR.fosses[0].r, 'à marée basse, elle part de sa fosse');
  jusqua(P, () => T.verrou); const { a } = T; j.x += 90; agir(P, 5); assert.equal(T.a, a); jusqua(P, () => T.st === 'pose'); assert.equal(j.hp, j.st.pvMax); assert.equal(evs(P, 'claque').length, 1);
  jusqua(P, () => !P.tentacules.includes(T));
  for (const perso of PERSOS) {
    const o = crypte({ perso, boss: true, y: 300 }), hp = o.j.hp; attaque(o.P, 'frappe'); jusqua(o.P, () => o.P.tentacules[0].st === 'pose'); assert.ok(o.j.hp < hp, perso);
    const q = crypte({ perso, boss: true, y: 300 }); attaque(q.P, 'frappe'); const [T] = q.P.tentacules; jusqua(q.P, () => T.st === 'abat'); agir(q.P, 1, { roll: true, mx: 1 }); agir(q.P, 6);
    assert.equal(parfaites(q.P).length, 1, perso); assert.equal(q.j.hp, q.j.st.pvMax, perso); assert.ok(q.b.fige > 0);
  }
});

test('coup de tentacule : à marée haute il sort de l\'eau près de sa cible, jamais dans un îlot, une colonne ou un mur ; un par joueur en coop', () => {
  for (let g = 1; g < 40; g++) {
    const { P } = crypte({ boss: true, eau: 1, x: 330, y: 330, n: 3 }); let s = g * 7919; P.alea = () => (s = (s * 16807) % 2147483647) / 2147483647;
    attaque(P, 'frappe'); assert.equal(P.tentacules.length, G.frappe.nombre + 2 * G.frappe.parJoueurEnPlus); assert.equal(new Set(P.tentacules.map(T => T.vise)).size, 3);
    for (const T of P.tentacules) { assert.ok(!dansPilier(T.x, T.y, AR)); assert.ok(T.x > AR.murs.x0 && T.x < AR.murs.x1 && T.y > AR.murs.y0 && T.y < AR.murs.y1); }
  }
});

test('balayage : un tour complet qui touche une seule fois ; hors de portée ou en esquivant, rien', () => {
  for (const [y, touche] of [[118 + G.balaye.portee - 60, true], [118 + G.balaye.portee + 45, false]]) {
    const { P, j } = crypte({ boss: true, y: 260 }), hp = j.hp; attaque(P, 'balaye'); j.y = y; const [T] = P.tentacules; jusqua(P, () => !P.tentacules.includes(T));
    if (touche) presque(hp - j.hp, G.balaye.degats * (1 - (j.st.armure || 0)), '', 6); else assert.equal(j.hp, hp);
  }
  for (const perso of PERSOS) {
    const { P, j } = crypte({ perso, boss: true, x: 480, y: 270 }); attaque(P, 'balaye'); const [T] = P.tentacules;
    const reste = () => { const e = (Math.atan2(j.y - T.y, j.x - T.x) - T.a) * T.sens; return ((e % 6.2832) + 6.2832) % 6.2832; };
    jusqua(P, () => T.st === 'tourne' && reste() < 0.55); agir(P, 1, { roll: true, mx: 0, my: 1 }); agir(P, 6);
    assert.equal(parfaites(P).length, 1, perso); assert.equal(j.hp, j.st.pvMax, perso);
  }
});

test('étreinte : jaillit sous le joueur et le tient ; on se libère en frappant la tentacule, avec un allié ou en se débattant', () => {
  for (const perso of PERSOS) {
    const { P, j } = crypte({ perso, boss: true, eau: 1, x: 330, y: 330 }); attaque(P, 'etreinte'); const [T] = P.tentacules;
    jusqua(P, () => j.prise); assert.equal(j.prise.par, 'tentacule'); assert.equal(T.st, 'serre'); assert.equal(P.instantane().te[0].j, 'j0');
    T.hp = 1; jusqua(P, () => !j.prise, { fire: true, aim: Math.atan2(T.y - j.y, T.x - j.x) }, 60); assert.equal(evs(P, 'tranche').length, 1, perso);
  }
  const o = crypte({ boss: true, eau: 1, x: 330, y: 330 }); attaque(o.P, 'etreinte'); jusqua(o.P, () => o.j.prise); let n = 0;
  while (o.j.prise && n < 40) { agir(o.P, 1, { roll: true }); agir(o.P, 1); n++; } assert.equal(n, G.etreinte.debat); agir(o.P, 1); assert.equal(o.P.tentacules[0].st, 'rentre');
  // Remous verrouillé : un pas de côté suffit ; à marée basse, un joueur loin de sa fosse ne risque rien
  const q = crypte({ boss: true, eau: 1, x: 330, y: 330 }); attaque(q.P, 'etreinte'); const [T] = q.P.tentacules; jusqua(q.P, () => T.verrou); Object.assign(q.j, { x: 330, y: 400 }); jusqua(q.P, () => T.st === 'rate'); assert.equal(q.j.prise, null); assert.equal(q.j.hp, q.j.st.pvMax);
  const s = crypte({ boss: true, x: 480, y: 500 }); Object.assign(s.b, { sac: ['etreinte'], derniere: '', tm: 0.001 }); s.P.step(DT); assert.notEqual(s.b.st, 'etreinte');
});

test('étreinte : parade parfaite quand la tentacule jaillit, pour chaque personnage', () => {
  for (const perso of PERSOS) {
    const { P, j } = crypte({ perso, boss: true, eau: 1, x: 330, y: 330 }); attaque(P, 'etreinte'); const [T] = P.tentacules;
    jusqua(P, () => T.t < PAR.fenetre * 0.5); agir(P, 1, { roll: true, mx: 0, my: 1 }); agir(P, 8);
    assert.equal(parfaites(P).length, 1, perso); assert.equal(j.prise, null); assert.equal(T.st, 'rate');
  }
});

test('encre : aveugle celui qu\'elle touche ; colonnes et bouclier du paladin l\'arrêtent', () => {
  const { P, j } = crypte({ boss: true, y: 300 }); attaque(P, 'encre'); jusqua(P, () => P.encres.length); assert.equal(P.encres.length, G.encre.nombre);
  jusqua(P, () => j.encre > 0); assert.ok(j.hp < j.st.pvMax); assert.ok(P.instantane().j[0].en > 3); jusqua(P, () => !(j.encre > 0)); assert.equal(P.instantane().j[0].en, 0);
  const o = crypte({ boss: true, x: 330, y: 300 }); o.P.encres.push({ id: 1, x: 330, y: 190, vx: 0, vy: 300, ang: 1.57, t: 2, mult: 1 }); agir(o.P, 20); assert.equal(o.P.encres.length, 0); assert.equal(o.j.hp, o.j.st.pvMax);
  const q = crypte({ perso: 'paladin', boss: true, y: 320 }); q.P.encres.push({ id: 1, x: 480, y: 250, vx: 0, vy: 300, ang: 1.57, t: 2, mult: 1 }); agir(q.P, 1, { roll: true, mx: 0, my: -1, aim: -Math.PI / 2 }); agir(q.P, 8); assert.equal(q.P.encres.length, 0); assert.equal(q.j.hp, q.j.st.pvMax);
});

test('plongée : change de fosse, annonce où elle va surgir ; la gerbe frappe tout autour, sauf si on s\'éloigne ou si on pare', () => {
  for (const cas of ['reste', 'part', 'pare']) for (const perso of PERSOS) {
    const { P, j, b } = crypte({ perso, boss: true, x: 330, y: 420 }); attaque(P, 'plonge'); jusqua(P, () => b.st === 'sous');
    assert.equal(b.fosse, 1); assert.equal(b.ar, G.plonge.rayon); assert.ok(b.z > 30);
    if (cas === 'part') Object.assign(j, { x: 480, y: 420 });
    if (cas === 'pare') { jusqua(P, () => b.tm < PAR.fenetre * 0.5); agir(P, 1, { roll: true, mx: 1 }); }
    jusqua(P, () => b.st === 'rec'); assert.equal(b.z, 0); assert.equal(j.hp < j.st.pvMax, cas === 'reste', `${cas} ${perso}`); assert.equal(parfaites(P).length, cas === 'pare' ? 1 : 0, perso);
  }
});

test('tentacules : les coups passent en partie au boss, les trancher lui coûte plus ; flèches, corps à corps et zones comptent', () => {
  const { P, b } = crypte({ boss: true, y: 300 }); attaque(P, 'frappe'); const [T] = P.tentacules; jusqua(P, () => T.st === 'pose'); const hp = b.hp, pv = T.hp;
  P.fleches.push({ id: 1, x: T.x - 60, y: T.y + 60, vx: 600, vy: 0, ang: 0, life: 1, dist: 0, r: 4, own: 'j0', dmg: 10, k: 'n', perce: null }); for (let i = 0; i < 6; i++) P.step(DT);
  assert.ok(T.hp < pv); presque(hp - b.hp, (pv - T.hp) * G.tentacule.partage); assert.equal(evs(P, 'entaille').length, 1);
  const av = b.hp, reste = T.hp; P.blesserTentacules({ x: T.x, y: T.y + 80, r: 30 }, 1000); assert.equal(T.st, 'rentre'); presque(av - b.hp, 1000 * G.tentacule.partage + b.max * G.tentacule.tranchee); assert.ok(reste > 0);
  for (const perso of ['barbare', 'paladin']) { const o = crypte({ perso, boss: true, y: 300 }); attaque(o.P, 'frappe'); const [T] = o.P.tentacules; jusqua(o.P, () => T.st === 'pose'); Object.assign(o.j, { x: T.x + 50, y: T.y + 90, inv: 9 }); agir(o.P, 25, { fire: true, aim: Math.PI }); assert.ok(T.hp < T.max, perso); }
  // Le boss peut mourir d'une tentacule tranchée
  const q = crypte({ boss: true, y: 300 }); attaque(q.P, 'frappe'); jusqua(q.P, () => q.P.tentacules[0].st === 'pose'); q.b.hp = 5; q.P.blesserTentacules({ x: q.P.tentacules[0].x, y: q.P.tentacules[0].y, r: 30 }, 60); assert.ok(q.b.dead > 0); for (let i = 0; i < 30; i++) q.P.step(DT); assert.equal(q.P.phase, 'victoire');
});

test('furie à mi-vie : l\'eau remonte aussitôt et plus haut, les attaques s\'enchaînent par deux', () => {
  const { P, j, b } = crypte({ boss: true, y: 340 }); b.hp = b.max * G.furie.seuil - 1; j.inv = 1e9; P.step(DT);
  assert.equal(b.furie, 1); assert.equal(b.st, 'cri'); assert.equal(P.eau.st, 'monte'); assert.equal(evs(P, 'furie').length, 1); assert.equal(P.instantane().b.fu, 1);
  jusqua(P, () => P.eau.st === 'haut'); presque(P.eau.n, MAREE.furie.niveau); presque(P.eau.t, MAREE.furie.haut, '', 0.1);
  jusqua(P, () => b.suite === G.furie.attaques - 1 && b.st !== 'guette'); const [prem] = [b.derniere]; jusqua(P, () => b.suite === 0); assert.notEqual(b.derniere, prem); assert.notEqual(b.st, 'guette');
  P.tentacules = []; Object.assign(b, { ...AR.fosses[0], r: G.rayon, z: 0, fosse: 0 }); j.y = 260; attaque(P, 'balaye'); assert.equal(P.tentacules.filter(T => T.k === 'balaye').length, 2);
});

test('victoire et reprise : prises, tentacules et encre disparaissent, l\'eau se retire ; tout recommence à sec après un échec', () => {
  const { P, j, b } = crypte({ boss: true, eau: 1, x: 330, y: 330 }); attaque(P, 'etreinte'); jusqua(P, () => j.prise); j.encre = 3; P.encres.push({ id: 5, x: 400, y: 300, vx: 1, vy: 0, ang: 0, t: 2, mult: 1 });
  P.tuerBoss(); agir(P, 2); assert.equal(j.prise, null); assert.equal(P.tentacules.length + P.encres.length, 0); assert.ok(!(j.encre > 0)); jusqua(P, () => P.phase === 'victoire' && P.eau.n === 0); assert.ok(b.dead > 0 || !P.boss);
  const o = crypte({ boss: true, eau: 1, x: 330, y: 330 }); saisir(o.P, o.j, 'tentacule', { hp: 1 }, G.etreinte, 1); o.j.prise = null; attaque(o.P, 'frappe'); o.j.hp = 1; o.j.inv = 0; o.P.blesserJoueur(o.j, 999, 0, 0);
  jusqua(o.P, () => o.P.phase === 'entree' && o.P.temps > 1 && !o.P.boss, {}, 900); assert.equal(o.P.tentacules.length, 0); assert.ok(o.P.eau.n < 0.1); assert.equal(o.j.prise, null);
});

test('après la victoire, on passe à l\'épisode suivant sans erreur, et sans eau', () => {
  const { P, j } = crypte({ boss: true, eau: 1 }); P.tuerBoss();
  jusqua(P, () => { P.instantane(); return P.phase === 'niveau'; }, {}, 400);
  assert.equal(P.episode, EP.numero + 1); assert.equal(P.instantane().ea, undefined);
  P.choisir('j0', j.lv.choix[0]); agir(P, 5); assert.equal(P.phase, 'entree'); assert.equal(P.eau, null);
});

test('l\'état envoyé aux joueurs reste léger, et rien du niveau 2 n\'est envoyé dans les autres', () => {
  const { P } = crypte({ boss: true, eau: 1, n: 4 }); attaque(P, 'frappe'); assert.ok(JSON.stringify(P.instantane()).length < 6000);
  for (const episode of [1, EP.numero + 1]) { const Q = new Partie(d, { episode }); Q.ajouterJoueur('a', 'A', { perso: 'archer', niveau: 1, choix: [] }); Q.joueurs.get('a').lv.fait = true; Q.step(DT); const s = Q.instantane(); assert.equal(Q.eau, null); for (const k of ['ea', 'te', 'en']) assert.equal(s[k], undefined); }
});
