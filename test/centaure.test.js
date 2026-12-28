// Tests du niveau 4 : amphithéâtre, gladiateurs et centaure (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { lancerTrait } from '../server/gladiateurs.js';
import { ARENES, DT, borner, collision, distanceLibre, horsMurs, hyp } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.amphitheatre, EP = d.episodes.episodes.find(e => e.arene === 'amphitheatre');
const M = d.episodes.monstres, G = M.centaure, PAR = d.pouvoirs.parade, PERSOS = Object.keys(d.personnages), TYPES = EP.vague.monstre;
const evs = (P, k) => P.ev.filter(e => e.k === k), parfaites = P => evs(P, 'parfait');
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: 0, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 300) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Partie dans l'arène, vague vidée ; le premier joueur joue perso, les autres l'archer. boss : le centaure est là, au galop, sans attaque prévue */
function arene({ perso = 'archer', n = 1, x = 480, y = 280, boss = false, alea = () => 0.5 } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); P.aSpawner = 99; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) { j.inv = 0; j.hp = j.st.pvMax; }
  const j = P.joueurs.get('j0'); Object.assign(j, { x, y, res: j.st.ressourceMax });
  if (n > 1) Object.assign(P.joueurs.get('j1'), { x: 480, y: 590 });
  if (boss) { P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; Object.assign(P.boss, { x: 480, y: 120, st: 'galop', tm: 1e9, td: 1e9, cible: 'j0' }); }
  P.ev.length = 0;
  return { P, j, a: P.joueurs.get('j1'), b: P.boss };
}
/** Un gladiateur immobile, prêt à agir, tourné vers la gauche */
const gladiateur = (P, k, x, y) => { const m = P.ajouterMob(k, x, y); m.cd = 0; m.face = Math.PI; return m; };
/** Lance une attaque du centaure par le chemin normal */
const attaque = (P, nom, place = {}) => { Object.assign(P.boss, { sac: [nom], derniere: '', st: 'galop', tm: 0.001, td: 1 }, place); P.step(DT); assert.equal(P.boss.st, { hache: 'hache', arc: 'arc', ruee: 'elan' }[nom]); };

// ---------- arène ----------
test('amphithéâtre : départs et portes sont accessibles, aucun recoin fermé, le centaure passe partout', () => {
  for (const r of [12, G.rayon]) {
    const libre = (x, y) => { const p = { x, y, r }; collision(p, AR); return hyp(p.x - x, p.y - y) < 0.01; };
    const vus = new Set(), file = [[480, 280]], cle = (x, y) => x + ',' + y;
    while (file.length) { const [x, y] = file.pop(); if (vus.has(cle(x, y)) || !libre(x, y)) continue; vus.add(cle(x, y)); file.push([x + 8, y], [x - 8, y], [x, y + 8], [x, y - 8]); }
    const pres = (q, l) => [...vus].some(c => { const [x, y] = c.split(',').map(Number); return hyp(x - q.x, y - q.y) < l; });
    if (r === 12) for (const q of [...AR.departs, ...AR.portes]) assert.ok(pres(q, 14), JSON.stringify(q));
    for (let x = 48; x < 920; x += 8) for (let y = -48; y < 612; y += 8) if (libre(x, y)) assert.ok(vus.has(cle(x, y)), `recoin fermé en ${x},${y}, rayon ${r}`);
  }
});

test('amphithéâtre : on glisse le long du mur courbe, et la portée des tirs s\'y arrête', () => {
  const p = { x: 480, y: 280, r: 12 };
  for (let i = 0; i < 400; i++) { const x = p.x; p.x += 4; p.y += 3; collision(p, AR); assert.ok(!horsMurs(p.x, p.y, AR, 12 - 1e-6)); if (i > 380) assert.ok(p.x >= x - 0.01); }
  for (let a = 0; a < 6.28; a += 0.1) { const l = distanceLibre(480, 280, a, 0, { ...AR, piliers: [] }), q = { x: 480 + Math.cos(a) * l, y: 280 + Math.sin(a) * l }; assert.ok(horsMurs(q.x, q.y, AR, 1) && !horsMurs(q.x, q.y, AR, -1)); }
  const q = borner(2000, 280, AR, 10); assert.ok(Math.abs(q.x - (480 + 432 - 10)) < 0.01 && Math.abs(q.y - 280) < 0.01);
});

// ---------- gladiateurs ----------
test('vague : les trois gladiateurs sont tirés au sac, aucun type n\'est oublié', () => {
  const { P } = arene({ alea: hasard(3) });
  P.sacs = {};
  for (let k = 0; k < 5; k++) assert.deepEqual(TYPES.map(() => P.variante(TYPES)).sort(), [...TYPES].sort());
});

test('rétiaire : son filet immobilise, on peut toujours attaquer, puis un répit évite d\'être repris', () => {
  const { P, j } = arene({ x: 300, y: 280 }), m = gladiateur(P, 'retiaire', 470, 280), f = M.retiaire.gestes.filet;
  m.g = { nom: '', duree: 1, repos: 0, filet: 0, sens: 1 };
  jusqua(P, () => m.geste > 0); assert.equal(m.g.nom, 'filet'); assert.ok(P.instantane().an.some(z => z.f === 'l' && z.c));
  jusqua(P, () => P.traits.length); assert.equal(P.instantane().tr[0].k, 'filet');
  jusqua(P, () => j.imm > 0); assert.equal(evs(P, 'filet')[0].id, 'j0'); assert.ok(j.hp < j.st.pvMax && j.hp >= j.st.pvMax - f.trait.degats);
  P.mobs = []; const x = j.x; agir(P, 20, { mx: 1, fire: true }); assert.ok(Math.abs(j.x - x) < 0.01, 'il ne bouge pas'); assert.ok(P.fleches.length, 'il tire encore');
  j.inv = 0; j.imm = 0; lancerTrait(P, 'filet', { x: j.x + 60, y: j.y }, Math.PI, 0, f.trait, 1); jusqua(P, () => !P.traits.length); assert.ok(!(j.imm > 0), 'répit');
});

test('trident et lance : frappent loin devant eux, pas sur le côté', () => {
  for (const k of ['retiaire', 'hoplomaque']) for (const [cote, touche] of [[0, true], [40, false]]) {
    const c = M[k].gestes.coup, { P, j } = arene({ x: 480 - c.longueur * 0.8, y: 280 }), m = gladiateur(P, k, 480, 280);
    m.g = { nom: '', duree: 1, repos: 0, filet: 99, sens: 1 };
    jusqua(P, () => m.geste > 0 && m.geste <= c.verrou); j.y += cote; jusqua(P, () => evs(P, 'estoc').length);
    assert.equal(j.hp < j.st.pvMax, touche, `${k} ${cote}`);
  }
});

test('mirmillon : son bouclier arrête presque tout de face, sauf quand il frappe ou qu\'une parade parfaite le ralentit', () => {
  const s = M.mirmillon, perte = (perso, prepa, dx = -45) => {
    const { P, j } = arene({ perso, x: 480 + dx, y: 280 }), m = P.ajouterMob('mirmillon', 480, 280); Object.assign(m, { face: Math.PI, hp: 1000, cd: 99 }); P.step(DT); m.face = Math.PI; prepa?.(m);
    agir(P, perso === 'archer' ? 12 : 8, { aim: dx < 0 ? 0 : Math.PI, fire: true }); return [1000 - m.hp, evs(P, 'bloque').length];
  };
  for (const perso of ['archer', 'barbare']) {
    const [face, bloques] = perte(perso), [dos] = perte(perso, null, 45), [ouvert] = perte(perso, m => { m.g.repos = 9; }), [fige] = perte(perso, m => { m.fige = 9; });
    assert.ok(bloques > 0, perso); assert.ok(face > 0 && Math.abs(face / dos - s.bouclier.recu) < 0.02, `${perso} ${face} ${dos}`); assert.equal(ouvert, dos); assert.equal(fige, dos);
  }
});

test('gladiateurs : parade parfaite sur chaque geste, pour chaque personnage', () => {
  for (const perso of PERSOS) for (const [k, nom] of [['retiaire', 'coup'], ['hoplomaque', 'coup'], ['mirmillon', 'coup'], ['retiaire', 'filet']]) {
    const c = M[k].gestes[nom], l = nom === 'filet' ? 150 : (c.rayon || c.longueur) * 0.75, { P, j } = arene({ perso, x: 480 - l, y: 280 }), m = gladiateur(P, k, 480, 280);
    m.g = { nom: '', duree: 1, repos: 0, filet: nom === 'filet' ? 0 : 99, sens: 1 };
    jusqua(P, () => m.geste > 0); assert.equal(m.g.nom, nom);
    if (nom === 'filet') jusqua(P, () => P.traits.some(a => a.x - j.x < 45)); else jusqua(P, () => m.geste < PAR.fenetre * 0.6);
    agir(P, 8, { roll: true, my: 1, aim: Math.PI / 2 });
    assert.equal(parfaites(P).length, 1, `${perso} ${k} ${nom}`); assert.equal(j.hp, j.st.pvMax); assert.ok(!(j.imm > 0)); assert.ok(m.fige > 0);
  }
});

// ---------- centaure ----------
test('centaure : toujours en mouvement, quoi que fassent les joueurs, même ralenti par une parade parfaite et par le givre', () => {
  const vus = new Set();
  for (const mode of ['immobile', 'fuit', 'mur', 'colonne', 'ralenti', 'personne']) for (let s = 1; s <= 5; s++) {
    const r = hasard(s * 31), n = 1 + s % 4, { P, b } = arene({ n, boss: true, alea: r });
    b.tm = 1; let lents = 0;
    for (let i = 0; i < 30 * 40; i++) {
      let q = 0;
      for (const j of P.joueurs.values()) {
        j.hp = j.st.pvMax; q++;
        if (mode === 'mur') Object.assign(j, borner(q % 2 ? 0 : 960, q > 2 ? 0 : 540, AR, 12)); if (mode === 'colonne') Object.assign(j, { x: AR.piliers[q % 4].x + 36, y: AR.piliers[q % 4].y });
        const a = i / 40 + q; P.entree(j.id, { seq: j.ack + 1, aim: 0, mx: mode === 'fuit' ? Math.cos(a) : 0, my: mode === 'fuit' ? Math.sin(a * 0.7) : 0, roll: mode === 'fuit' && r() < 0.02 });
        if (mode === 'personne') j.etat = 'aterre', j.sang = 99;
      }
      if (mode === 'ralenti') { b.lent = 1; b.fige = 1; }
      P.phase = 'boss'; const { x, y } = b, ralenti = b.fige > 0; P.step(DT); vus.add(b.st);      // en esquivant, un joueur peut réussir une vraie parade parfaite
      const v = hyp(b.x - x, b.y - y) / DT, mini = G.trot * 0.4 * (ralenti || b.fige > 0 ? PAR.vitesse * 0.6 : 1);
      assert.ok(Number.isFinite(v) && !horsMurs(b.x, b.y, AR, G.rayon - 0.01), `${mode} ${b.st}`); lents = v < mini ? lents + 1 : 0;
      assert.ok(lents < 2, `${mode}, graine ${s} : ${v.toFixed(1)} px/s en ${b.st}`);
    }
  }
  assert.deepEqual([...vus].sort(), ['arc', 'elan', 'galop', 'hache', 'ruee', 'tir', 'tournoie', 'trot']);
});

test('double hache : annoncée par un cercle, une blessure par tour au plus, rien au-delà', () => {
  const c = G.hache;
  for (const [ecart, touche] of [[60, true], [c.rayon + 20, false]]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 280 }); attaque(P, 'hache', { y: 200 });
    assert.equal(P.instantane().an[0].l, c.rayon); j.hp = j.st.pvMax = 1000;
    const suivre = () => { const a = Math.atan2(j.y - b.y, j.x - b.x); Object.assign(j, { x: b.x + Math.cos(a) * ecart, y: b.y + Math.sin(a) * ecart, kx: 0, ky: 0 }); };
    for (let i = 0; i < 300 && b.st !== 'tournoie'; i++) { P.step(DT); suivre(); } assert.equal(j.hp, 1000, 'rien pendant la préparation');
    for (let i = 0; i < 300 && b.st === 'tournoie'; i++) { P.step(DT); suivre(); }
    const coups = evs(P, 'phit').length; assert.ok(touche ? coups >= c.tours - 1 && coups <= c.tours : coups === 0, `${ecart} : ${coups}`); assert.equal(b.st, 'trot');
  }
});

test('arc : quatre flèches seul, deux de plus par allié, arrêtées par les colonnes', () => {
  for (const n of [1, 2, 4]) {
    const { P, j, b } = arene({ n, boss: true, x: 480, y: 420 }); attaque(P, 'arc');
    for (let i = 0; i < 400 && b.st !== 'trot'; i++) { for (const q of P.joueurs.values()) q.hp = q.st.pvMax; P.step(DT); }
    assert.equal(evs(P, 'lance').length, G.arc.nombre + G.arc.parJoueurEnPlus * (n - 1)); if (n === 1) assert.ok(evs(P, 'phit').length, 'immobile, on est touché');
    const p = AR.piliers[2]; P.traits = []; P.boss = null; P.phase = 'vague'; j.hp = j.st.pvMax; Object.assign(j, { x: p.x, y: p.y + 60, inv: 0 });
    lancerTrait(P, 'fleche', { x: p.x, y: p.y - 80 }, Math.PI / 2, 0, G.arc.trait, 1); agir(P, 30); assert.equal(j.hp, j.st.pvMax); assert.equal(P.traits.length, 0);
  }
});

test('accélérations : direction verrouillée avant de partir, on s\'écarte à pied ; deux de suite', () => {
  for (const [pas, touche] of [[0, true], [1, false]]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); attaque(P, 'ruee', { x: 480, y: 60, face: Math.PI / 2 });
    jusqua(P, () => b.vr); const f = b.face, z = P.instantane().an[0]; assert.ok(z.v && z.w === G.rayon * 2);
    jusqua(P, () => b.st === 'ruee', { mx: pas }); assert.equal(b.face, f); b.reste = 1; jusqua(P, () => b.st !== 'ruee', { mx: pas });
    assert.equal(j.hp < j.st.pvMax, touche, `pas ${pas}`); if (touche) assert.ok(Math.abs(j.st.pvMax - G.ruee.degats - j.hp) < 0.01, 'une seule fois');
  }
  const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); attaque(P, 'ruee', { x: 480, y: 60, face: Math.PI / 2 });
  for (let i = 0; i < 400 && b.st !== 'trot'; i++) { j.hp = j.st.pvMax; agir(P, 1); } assert.equal(evs(P, 'elance').length, G.ruee.nombre);
});

test('centaure : parade parfaite sur chaque attaque, pour chaque personnage ; il ralentit sans s\'arrêter', () => {
  for (const perso of PERSOS) for (const nom of ['hache', 'ruee', 'arc']) {
    const { P, j, b } = arene({ perso, boss: true, x: 480, y: 420 });
    attaque(P, nom, { x: 480, y: nom === 'hache' ? 300 : 60, face: Math.PI / 2 });
    const T = Math.PI * 2, w = T * G.hache.tours / G.hache.duree, dans = () => (((Math.atan2(j.y - b.y, j.x - b.x) - b.lame) % T) + T) % T / w;      // temps avant le passage de la lame
    if (nom === 'hache') { jusqua(P, () => b.st === 'tournoie'); const a = Math.atan2(j.y - b.y, j.x - b.x) + 1; Object.assign(j, { x: b.x + Math.cos(a) * 65, y: b.y + Math.sin(a) * 65, kx: 0, ky: 0 }); jusqua(P, () => dans() < 0.12); }
    if (nom === 'ruee') jusqua(P, () => b.st === 'ruee' && hyp(b.x - j.x, b.y - j.y) < G.rayon + 12 + G.ruee.vitesse * 0.07);
    if (nom === 'arc') jusqua(P, () => P.traits.some(a => hyp(a.x - j.x, a.y - j.y) < 18 + G.arc.trait.vitesse * 0.08));
    j.hp = j.st.pvMax; j.inv = 0; P.ev.length = 0;
    agir(P, 5, { roll: true, mx: 1, aim: 0 });
    assert.equal(parfaites(P).length, 1, `${perso} ${nom}`); assert.equal(j.hp, j.st.pvMax, `${perso} ${nom}`); assert.ok(b.fige > 0);
    const { x, y } = b; P.step(DT); const v = hyp(b.x - x, b.y - y) / DT; assert.ok(v > 15 && v < G.ruee.vitesse * PAR.vitesse * 1.01, `${nom} : ${v}`);
  }
});

test('barbare et paladin touchent le centaure au corps à corps pendant qu\'il souffle', () => {
  for (const perso of ['barbare', 'paladin']) {
    const { P, j, b } = arene({ perso, boss: true, x: 480, y: 330 }); Object.assign(b, { st: 'trot', tm: G.souffle, td: G.souffle, x: 480, y: 230, face: 0, v: G.trot });
    let coups = 0, pv = b.hp;
    for (let i = 0; i < G.souffle / DT; i++) { const a = Math.atan2(b.y - j.y, b.x - j.x), l = hyp(b.x - j.x, b.y - j.y), k = l > 70 ? 1 : 0; agir(P, 1, { mx: Math.cos(a) * k, my: Math.sin(a) * k, aim: a, fire: l < j.st.portee + b.r }); if (b.hp < pv) { coups++; pv = b.hp; } }
    assert.ok(coups >= 2, `${perso} : ${coups} coup(s)`); assert.equal(j.hp, j.st.pvMax, 'sans danger au contact');
  }
});

test('partie complète de l\'épisode 4 à quatre : état toujours transmissible, tout est effacé à la victoire', () => {
  const r = hasard(9), P = new Partie(d, { episode: EP.numero, alea: r });
  PERSOS.forEach((perso, i) => P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix: [] })); for (const j of P.joueurs.values()) j.lv.fait = true;
  const vus = new Set(), nombre = v => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); else if (v && typeof v === 'object') Object.values(v).forEach(nombre); };
  for (let i = 0; i < 30 * 150 && P.phase !== 'victoire'; i++) {
    for (const j of P.joueurs.values()) { j.hp = j.st.pvMax; j.etat = 'ok'; const c = P.mobs[0] || P.boss || { x: 480, y: 280 }, a = Math.atan2(c.y - j.y, c.x - j.x); P.entree(j.id, { seq: j.ack + 1, aim: a, mx: Math.cos(a), my: Math.sin(a), fire: true, roll: r() < 0.02, pw: [r() < 0.02, r() < 0.02, false, false], ax: c.x, ay: c.y }); }
    P.step(DT); const s = P.instantane(); nombre(s); for (const z of s.an || []) vus.add(z.f); for (const a of s.tr || []) vus.add(a.k); P.ev.length = 0;
    if (P.boss && i > 30 * 100) P.boss.hp = Math.min(P.boss.hp, 1);
  }
  assert.equal(P.phase, 'victoire'); assert.equal(P.traits.length, 0); assert.equal(P.instantane().an, undefined);
  for (const k of ['c', 'l', 's', 'filet', 'fleche']) assert.ok(vus.has(k), k);
});
