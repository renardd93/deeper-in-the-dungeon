// Tests du niveau 3 : amphithéâtre, gladiateurs et centaure (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { lancerTrait } from '../server/gladiateurs.js';
import { ARENES, DT, areneDe, borner, collision, distanceLibre, horsMurs, hyp } from '../shared/arene.js';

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
  P.step(DT); P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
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
const attaque = (P, nom, place = {}) => { Object.assign(P.boss, { sac: [nom], derniere: '', suite: 1, st: 'galop', tm: 0.001, td: 1 }, place); P.step(DT); assert.equal(P.boss.st, { hache: 'hache', arc: 'arc', ruee: 'elan', jet: 'arme', lasso: 'moulinet', sable: 'poussiere' }[nom]); };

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
  jusqua(P, () => m.geste > 0); assert.equal(m.g.nom, 'filet'); assert.equal(P.instantane().an, undefined, 'aucune visée au sol : seul son geste prévient'); assert.equal(P.instantane().m[0].gk, 'filet');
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
    b.tm = 1; if (s % 2) b.hp = b.max * 0.4; const pv = b.hp; let lents = 0;      // une fois sur deux en phase 2
    for (let i = 0; i < 30 * 40; i++) {
      let q = 0;
      for (const j of P.joueurs.values()) {
        j.hp = j.st.pvMax; q++;
        if (mode === 'mur') Object.assign(j, borner(q % 2 ? 0 : 960, q > 2 ? 0 : 540, AR, 12)); if (mode === 'colonne') Object.assign(j, { x: AR.piliers[q % 4].x + 36, y: AR.piliers[q % 4].y });
        const a = i / 40 + q; P.entree(j.id, { seq: j.ack + 1, aim: 0, mx: mode === 'fuit' ? Math.cos(a) : 0, my: mode === 'fuit' ? Math.sin(a * 0.7) : 0, roll: mode === 'fuit' && r() < 0.02 });
        if (mode === 'personne') j.etat = 'aterre', j.sang = 99;
      }
      if (mode === 'ralenti') { b.lent = 1; b.fige = 1; } b.hp = pv;
      P.phase = 'boss'; const { x, y } = b, ralenti = b.fige > 0; P.step(DT); vus.add(b.st);      // en esquivant, un joueur peut réussir une vraie parade parfaite
      const v = hyp(b.x - x, b.y - y) / DT, mini = G.trot * 0.4 * (ralenti || b.fige > 0 ? PAR.vitesse * 0.6 : 1);
      assert.ok(Number.isFinite(v) && !horsMurs(b.x, b.y, AR, G.rayon - 0.01), `${mode} ${b.st}`); lents = v < mini ? lents + 1 : 0;
      assert.ok(lents < 2, `${mode}, graine ${s} : ${v.toFixed(1)} px/s en ${b.st}`);
    }
  }
  vus.delete('rattrape');      // trop rare pour ce tirage : vérifié dans le test suivant
  assert.deepEqual([...vus].sort(), ['arc', 'arme', 'cri', 'elan', 'galop', 'hache', 'jette', 'moulinet', 'poussiere', 'ruee', 'tir', 'tournoie', 'traine', 'trot']);
});

test('centaure : il galope aussi à mains nues, en attendant que sa hache revienne', () => {
  const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); attaque(P, 'jet', { y: 150 }); jusqua(P, () => P.traits.length); b.st = 'rattrape'; let n = 0;
  while (P.traits.length && n < 300) { const { x, y } = b; j.inv = 9; P.step(DT); n++; assert.ok(b.st === 'rattrape' || !P.traits.length); assert.ok(hyp(b.x - x, b.y - y) / DT > G.trot * 0.8); }
  assert.ok(n > 20 && n < 300); jusqua(P, () => b.st === 'trot', {}, 2);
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
    const p = AR.piliers[2]; P.traits = []; P.boss = null; P.phase = 'entree'; j.hp = j.st.pvMax; Object.assign(j, { x: p.x, y: p.y + 60, inv: 0 });
    lancerTrait(P, 'fleche', { x: p.x, y: p.y - 80 }, Math.PI / 2, 0, G.arc.trait, 1); agir(P, 30); assert.equal(j.hp, j.st.pvMax); assert.equal(P.traits.length, 0);
  }
});

test('accélérations : direction verrouillée avant de partir, on s\'écarte à pied ; deux de suite', () => {
  for (const [pas, touche] of [[0, true], [1, false]]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); attaque(P, 'ruee', { x: 480, y: 60, face: Math.PI / 2 });
    jusqua(P, () => b.vr); const f = b.face, z = P.instantane().an[0]; assert.ok(z.v && z.w === G.rayon * 2);
    jusqua(P, () => b.st === 'ruee', { mx: pas }); assert.equal(b.face, f); b.ruees = 1; jusqua(P, () => b.st !== 'ruee', { mx: pas });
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
    const { P, j, b } = arene({ perso, boss: true, x: 480, y: 330 }); Object.assign(b, { st: 'trot', tm: G.souffle, td: G.souffle, x: 480, y: 230, face: 0, v: G.trot, ruadeCd: 99 });      // la ruade a son propre test
    let coups = 0, pv = b.hp;
    for (let i = 0; i < G.souffle / DT; i++) { const a = Math.atan2(b.y - j.y, b.x - j.x), l = hyp(b.x - j.x, b.y - j.y), k = l > 70 ? 1 : 0; agir(P, 1, { mx: Math.cos(a) * k, my: Math.sin(a) * k, aim: a, fire: l < j.st.portee + b.r }); if (b.hp < pv) { coups++; pv = b.hp; } }
    assert.ok(coups >= 2, `${perso} : ${coups} coup(s)`); assert.equal(j.hp, j.st.pvMax, 'sans danger au contact');
  }
});

// ---------- ruade ----------
/** Garde le joueur à la distance l du centaure, à l'angle ang de son dos */
const coller = (j, b, l, ang = 0) => { const a = b.face + Math.PI + ang; Object.assign(j, { x: b.x + Math.cos(a) * l, y: b.y + Math.sin(a) * l, kx: 0, ky: 0 }); };

test('ruade : rester derrière lui projette au loin, sans le ralentir ; à côté de lui, ou parti à temps, on ne risque rien', () => {
  const c = G.ruade;
  for (const [cas, touche] of [['derriere', true], ['cote', false], ['part', false]]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 330 }); Object.assign(b, { st: 'trot', tm: 9, td: 9, y: 200 }); let vue = 0, dos = 0;
    for (let i = 0; i < 90 && !evs(P, 'ruade').length; i++) { if (cas !== 'part' || !b.ruade) coller(j, b, 70, cas === 'cote' ? 1.5 : 0); dos++; const { x, y } = b; P.step(DT); if (P.instantane().an?.some(z => z.id === 'br')) vue++; if (i > 20) assert.ok(hyp(b.x - x, b.y - y) / DT > G.trot * 0.9); if (cas === 'part' && b.ruade > 0) coller(j, b, 150); }
    assert.equal(evs(P, 'ruade').length, cas === 'cote' ? 0 : 1); if (cas !== 'cote') { assert.ok(vue >= c.preparation / DT - 2); assert.ok(dos * DT >= c.patience); }
    assert.equal(j.hp < j.st.pvMax, touche, cas); const { x, y } = j; agir(P, 20); assert.equal(hyp(j.x - x, j.y - y) > 90, touche);
  }
});

// ---------- lasso ----------
const prendre = (o = {}) => { const q = arene({ boss: true, x: 480, y: 420, ...o }); attaque(q.P, 'lasso', { y: 180 }); jusqua(q.P, () => q.j.prise); return q; };

test('lasso : le joueur est traîné et blessé, peut encore tirer ; seul, il se libère en martelant la roulade, sinon la corde finit par lâcher', () => {
  const { P, j, b } = prendre(), c = G.lasso; assert.equal(b.st === 'jette' || b.st === 'traine', true);
  let l = 0; const pv = j.hp; for (let i = 0; i < 45; i++) { const { x, y } = j; agir(P, 1, { mx: 1, fire: true }); l += hyp(j.x - x, j.y - y); assert.ok(!horsMurs(j.x, j.y, AR, 12 - 1e-6)); }
  assert.ok(l > 120, `traîné sur ${l} px`); assert.ok(j.hp < pv && P.fleches.length); assert.deepEqual(P.instantane().b.lx, { j: 'j0', p: 1 }); assert.equal(P.instantane().j[0].tr, 1);
  for (let i = 0; i < c.debat; i++) { assert.ok(j.prise); agir(P, 2, { roll: true }); } assert.equal(j.prise, null); agir(P, 2); assert.equal(b.st, 'trot'); assert.ok(j.repit > 0);
  const q = prendre(); let t = 0; while (q.j.prise) { agir(q.P, 1); t++; assert.ok(t * DT < c.duree + 0.2); } assert.ok(t * DT > c.duree - 0.3); assert.equal(q.j.etat, 'ok');
});

test('lasso : il ramène sa prise sans à-coup, même attrapée de loin', () => {
  const { P, j, b } = prendre({ y: 480 }), c = G.lasso; assert.ok(hyp(j.x - b.x, j.y - b.y) > c.longueur * 2); let max = 0;
  for (let i = 0; i < 40; i++) { const { x, y } = j; P.step(DT); max = Math.max(max, hyp(j.x - x, j.y - y)); } assert.ok(max < 30, `${max} px en un pas`); assert.ok(j.prise && hyp(j.x - b.x, j.y - b.y) < c.longueur + 1);
});

test('lasso : à plusieurs, seuls les alliés coupent la corde, en tirant dessus ou en la frappant', () => {
  for (const [perso, essai] of [['archer', 'tir'], ['barbare', 'coup'], ['paladin', 'coup'], ['mage', 'tir']]) {
    const P0 = arene({ boss: true, x: 480, y: 420 }), P = P0.P; P.ajouterJoueur('j1', 'B', { perso, niveau: 1, choix: [] }); const { j, b } = P0, a = P.joueurs.get('j1'); a.lv = { fait: true };
    P.placer(a, 1); Object.assign(a, { etat: 'ok', hp: a.st.pvMax, x: 480, y: 580 }); attaque(P, 'lasso', { y: 180 }); jusqua(P, () => j.prise); agir(P, 4);
    for (let i = 0; i < G.lasso.debat * 2; i++) agir(P, 1, { roll: i % 2 === 0 }); assert.ok(j.prise, 'marteler ne sert à rien');
    for (let i = 0; i < 90 && j.prise; i++) {      // l'allié se tient à côté du milieu de la corde
      const m = Math.atan2(j.y - b.y, j.x - b.x), k = essai === 'tir' ? 60 : 45, x = b.x + (j.x - b.x) * 0.65, y = b.y + (j.y - b.y) * 0.65; Object.assign(a, { x: x + Math.sin(m) * k, y: y - Math.cos(m) * k, inv: 9, res: 99 });
      j.inv = 9; P.entree('j1', { seq: a.ack + 1, aim: m + Math.PI / 2, fire: true }); agir(P, 1);
    }
    assert.equal(evs(P, 'corde').length, 1, perso); assert.equal(j.prise, null); agir(P, 1); assert.equal(b.st, 'trot'); assert.equal(b.corde, null);
  }
});

test('lasso : une colonne ou un changement de direction le fait manquer', () => {
  const p = AR.piliers[0], { P, j, b } = arene({ boss: true, x: p.x, y: p.y + 50 }); attaque(P, 'lasso', { x: p.x, y: p.y - 90, v: 0 }); Object.assign(b, { st: 'moulinet', tm: 0.01, vise: Math.PI / 2 });
  jusqua(P, () => b.st === 'trot'); assert.equal(j.hp, j.st.pvMax); assert.equal(j.prise, null);
  const q = arene({ boss: true, x: 480, y: 420 }); attaque(q.P, 'lasso', { y: 180 }); jusqua(q.P, () => q.b.vr, { mx: 1 }); jusqua(q.P, () => q.b.st === 'trot' || q.j.prise, { mx: -1 }); assert.equal(q.j.prise, null); assert.equal(q.j.hp, q.j.st.pvMax);
});

// ---------- nuage de sable et hache lancée ----------
test('nuage de sable : il se referme autour de sa cible et cache la ligne de visée, puis retombe', () => {
  const { P, j, b } = arene({ boss: true, x: 480, y: 300 }), c = G.sable; attaque(P, 'sable', { y: 140 }); let max = 0;
  for (let i = 0; i < 400 && b.st !== 'trot'; i++) { P.step(DT); j.hp = j.st.pvMax; const s = P.instantane(); max = Math.max(max, s.nu?.length || 0); if (b.st === 'tir') { assert.equal(s.b.vo, 1); assert.ok(!s.an?.some(z => z.id === 'b')); assert.ok(P.nuages.some(n => hyp(n.x - b.x, n.y - b.y) < c.rayon * 0.8), 'il tire depuis le nuage'); } }
  assert.equal(evs(P, 'lance').length, c.tir.nombre); assert.ok(max > 12, String(max)); assert.equal(b.voile, 0);
  for (let i = 0; i < c.tenue / DT + 2; i++) P.step(DT); assert.equal(P.nuages.length, 0);
});

test('hache lancée : elle blesse à l\'aller et au retour, revient au centaure qui court toujours, et une colonne la renvoie', () => {
  const { P, j, b } = arene({ boss: true, x: 480, y: 330 }), c = G.jet.trait; j.st.pvMax = j.hp = 1000; attaque(P, 'jet', { y: 120 });
  jusqua(P, () => b.vr); assert.ok(P.instantane().an.some(z => z.id === 'b' && z.w === c.rayon * 2 && z.v)); jusqua(P, () => P.traits.length); const a = P.traits[0]; let retours = 0, pas = 0;
  while (P.traits.length && pas++ < 200) { if (a.retour) { if (!retours++) assert.ok(hyp(a.x - b.x, a.y - b.y) > 200, 'elle traverse l\'arène'); Object.assign(j, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, kx: 0, ky: 0 }); } const { x, y } = b; P.step(DT); assert.ok(hyp(b.x - x, b.y - y) > 2); }
  assert.ok(Math.abs(1000 - j.hp - c.degats * 2) < 0.01, String(j.hp)); assert.equal(evs(P, 'rattrape').length, 1);
  const p = AR.piliers[2], q = arene({ boss: true, x: p.x, y: p.y + 70 }); attaque(q.P, 'jet', { x: p.x, y: p.y - 110 }); Object.assign(q.b, { x: p.x, y: p.y - 110, tm: 0.01, vise: Math.PI / 2 }); jusqua(q.P, () => evs(q.P, 'ricoche').length); assert.ok(evs(q.P, 'ricoche')[0].y < p.y); assert.equal(q.j.hp, q.j.st.pvMax);
});

test('hache lancée : le bouclier levé du paladin la renvoie, sans blessure pour lui ni pour l\'allié derrière lui', () => {
  const { P, j, b } = arene({ perso: 'paladin', n: 2, boss: true, x: 480, y: 420 }), a = [...P.joueurs.values()][1]; attaque(P, 'jet', { y: 160 });
  jusqua(P, () => P.traits.length); const h = P.traits[0], k = 90; Object.assign(j, { x: h.x + Math.cos(h.ang) * k, y: h.y + Math.sin(h.ang) * k, roll: 0.3, rx: -Math.cos(h.ang), ry: -Math.sin(h.ang), rollCd: 0, inv: 0 });
  Object.assign(a, { x: j.x + Math.cos(h.ang) * 45, y: j.y + Math.sin(h.ang) * 45, inv: 0 }); const vies = [j.hp, a.hp];
  jusqua(P, () => h.retour); assert.equal(evs(P, 'pare').length, 1); assert.deepEqual([j.hp, a.hp], vies); jusqua(P, () => !P.traits.length); assert.deepEqual([j.hp, a.hp], vies); assert.equal(evs(P, 'rattrape').length, 1);
});

test('nouvelles attaques : parade parfaite pour chaque personnage ; il ralentit sans s\'arrêter', () => {
  for (const perso of PERSOS) for (const nom of ['ruade', 'lasso', 'jet', 'retour', 'sable']) {
    const { P, j, b } = arene({ perso, boss: true, x: 480, y: 420 });
    if (nom === 'ruade') { Object.assign(b, { st: 'trot', tm: 9, td: 9, y: 200 }); for (let i = 0; i < 90 && !(b.ruade > 0 && b.ruade < 0.08); i++) { coller(j, b, 60); P.step(DT); } }
    else {
      attaque(P, nom === 'retour' ? 'jet' : nom, { y: 160 }); if (nom === 'retour') { j.y = 580; j.x = 700; jusqua(P, () => P.traits[0]?.retour); const a = P.traits[0]; Object.assign(j, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
      jusqua(P, () => P.traits.some(a => hyp(a.x - j.x, a.y - j.y) < a.r + 12 + hyp(a.vx, a.vy) * 0.08));
    }
    j.hp = j.st.pvMax; j.inv = 0; P.ev.length = 0; agir(P, 5, { roll: true, mx: 1, aim: 0 });
    assert.equal(parfaites(P).length, 1, `${perso} ${nom}`); assert.equal(j.hp, j.st.pvMax, `${perso} ${nom}`); assert.equal(j.prise, null); assert.ok(b.fige > 0);
    const { x, y } = b; P.step(DT); assert.ok(hyp(b.x - x, b.y - y) / DT > 15, nom);
  }
});

// ---------- phase 2 ----------
test('phase 2 : à mi-vie, les grilles s\'ouvrent et des gladiateurs entrent ; l\'arc finit par une ruée et des flèches partent entre deux ruées', () => {
  const R = EP.boss.renforts;
  for (const n of [1, 3]) {
    const { P, b } = arene({ n, boss: true }); b.hp = b.max * G.furie.seuil + 1; P.step(DT); assert.equal(b.furie, 0); b.hp = b.max * G.furie.seuil; P.step(DT);
    assert.equal(b.st, 'cri'); assert.equal(P.instantane().b.fu, 1); assert.equal(P.mobs.length, R.furie.entree + R.furie.parJoueurEnPlus * (n - 1)); assert.ok(new Set(evs(P, 'spawn').map(e => e.x + ',' + e.y)).size === AR.portes.length); assert.ok(EP.boss.furie);
  }
  const suite = (nom, furie) => { const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); b.furie = furie; attaque(P, nom, { x: 480, y: 60, face: Math.PI / 2 }); const l = []; for (let i = 0; i < 700 && b.st !== 'trot'; i++) { j.hp = j.st.pvMax; j.x = 480; j.y = 420; j.inv = 9; if (l.at(-1) !== b.st) l.push(b.st); P.step(DT); } return [l.join(' '), evs(P, 'lance').length]; };
  assert.deepEqual(suite('arc', 0), ['arc tir', G.arc.nombre]); assert.deepEqual(suite('arc', 1), ['arc tir elan ruee', G.arc.nombre]);
  assert.deepEqual(suite('ruee', 0), ['elan ruee elan ruee', 0]); assert.deepEqual(suite('ruee', 1), ['elan ruee tir elan ruee tir elan ruee', G.furie.fleches * (G.furie.ruees - 1)]);
});

test('ses coups blessent ses gladiateurs, mais bien moins fort que les joueurs', () => {
  const D = G.degatsGladiateurs; assert.ok(D > 0 && TYPES.every(k => D < M[k].pv / 2), 'aucun gladiateur ne tombe en deux coups');
  const seul = (nom, bx, by, face, mx, my, fin) => {      // un gladiateur sur le chemin de l'attaque (ou de la hache en vol), et un joueur à l'abri
    const { P, j, b } = arene({ boss: true, x: 480, y: 480 }); attaque(P, nom, { x: bx, y: by, face }); const m = P.ajouterMob('mirmillon', mx, my), hp = m.hp; m.cd = 1e9; let coups = 0, avant = hp;
    for (let i = 0; i < 500 && !fin(b, P); i++) { Object.assign(j, { x: 480, y: 480, hp: j.st.pvMax, inv: 9 }); const h = P.traits.find(a => a.k === 'hache'); Object.assign(m, { x: h ? h.x : mx, y: h ? h.y : my, kx: 0, ky: 0 }); P.step(DT); if (m.hp < avant) { assert.equal(avant - m.hp, D, nom); coups++; avant = m.hp; } }
    assert.ok(coups > 0, nom + ' ne le touche pas'); assert.ok(P.mobs.includes(m) || coups * D >= hp, nom);
  };
  seul('ruee', 480, 150, Math.PI / 2, 480, 300, b => b.st === 'trot');
  let vole = false; seul('jet', 480, 150, Math.PI / 2, 480, 300, (b, P) => { const h = P.traits.some(a => a.k === 'hache'), fin = vole && !h; vole ||= h; return fin; });
  const { P, b } = arene({ boss: true, x: 100, y: 300 }); attaque(P, 'hache', { x: 480, y: 280 }); while (b.st !== 'tournoie') P.step(DT);
  const m = P.ajouterMob('mirmillon', b.x + 60, b.y), hp = m.hp; m.cd = 1e9; for (let i = 0; i < 25; i++) { Object.assign(m, { x: b.x + 60, y: b.y }); P.step(DT); } assert.ok(hp - m.hp >= D && (hp - m.hp) % D === 0, 'double hache');
});

// ---------- difficulté : repos mérité, attaques combinées, complices, colonnes ----------
/** Suite des états traversés jusqu'au prochain trot ; le joueur reste en (x, y), intouchable */
const derouler = (P, b, j, x, y, max = 1200) => { const l = []; for (let i = 0; i < max && b.st !== 'trot'; i++) { Object.assign(j, { x, y, hp: j.st.pvMax, inv: 9, kx: 0, ky: 0 }); if (l.at(-1) !== b.st) l.push(b.st); P.step(DT); } assert.equal(b.st, 'trot'); return l; };

test('repos mérité : il enchaîne deux attaques avant de souffler, trois en phase 2', () => {
  for (const furie of [0, 1]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 420 }), n = furie ? G.furie.attaques : G.attaques; b.furie = furie;
    attaque(P, 'hache', { y: 200, suite: n }); b.sac = ['arc', 'sable'];
    const l = derouler(P, b, j, 480, 420), debuts = l.filter(s => ['hache', 'arc', 'poussiere', 'arme', 'moulinet'].includes(s)); assert.equal(debuts.length, n, l.join(' ')); assert.equal(b.suite, n, 'le compte repart');
    assert.equal(l.filter(s => s === 'galop').length, n - 1);
  }
});

test('repos mérité : une parade parfaite le fait souffler tout de suite, sans que personne vienne le couvrir', () => {
  for (const perso of PERSOS) {
    const { P, j, b } = arene({ perso, boss: true, x: 480, y: 420 }); attaque(P, 'ruee', { x: 480, y: 60, face: Math.PI / 2, suite: 3 }); P.ajouterMob('mirmillon', 560, 300).cd = 99;
    jusqua(P, () => b.st === 'ruee' && hyp(b.x - j.x, b.y - j.y) < G.rayon + 12 + G.ruee.vitesse * 0.07); j.inv = 0; P.ev.length = 0; agir(P, 5, { roll: true, mx: 1, aim: 0 });
    assert.equal(parfaites(P).length, 1); assert.equal(b.st, 'trot', perso); assert.equal(evs(P, 'essouffle').length, 1); assert.equal(b.garde, null);
    let n = 0; while (b.st === 'trot') { P.step(DT); j.inv = 9; n++; } assert.ok(n * DT > G.surpris + 0.3, `${n * DT} s : ralenti par la parade, il souffle plus longtemps que prévu`); assert.equal(b.suite, G.attaques);
  }
});

test('à plusieurs : une attaque de plus avant de souffler à partir de trois joueurs, et des renforts plus rapprochés', () => {
  const R = EP.boss.renforts;
  for (const [n, plus] of [[1, 0], [2, 0], [3, 1], [4, 1]]) {
    const { P, b } = arene({ n, boss: true }); Object.assign(b, { st: 'tournoie', tm: 0.001, td: 1, suite: 1 }); P.step(DT); assert.equal(b.st, 'trot'); assert.equal(b.suite, G.attaques + plus);
    P.aSpawner = 0; P.spawnT = 0; P.step(DT); assert.equal(P.mobs.length, 1); assert.ok(Math.abs(P.spawnT - R.intervalle / (1 + R.hateParJoueurEnPlus * (n - 1))) < 0.01);
  }
});

test('hache en vol : surpris par une parade, il ne la dégaine pas et ne la relance pas avant de l\'avoir rattrapée', () => {
  const { P, b } = arene({ boss: true, x: 480, y: 420 }); attaque(P, 'jet', { y: 150 }); jusqua(P, () => P.traits.length); P.traits[0].vx = P.traits[0].vy = 0;
  Object.assign(b, { st: 'galop', tm: 0.001, td: 1, derniere: '', sac: ['hache', 'jet', 'sable'] }); P.step(DT); assert.equal(b.st, 'poussiere');
});

test('attaques combinées : une ruée ou un lasso part pendant que la hache vole ; pris au lasso, on ne risque pas son retour', () => {
  for (const [alea, attendu] of [[0.6, 'elan'], [0.4, 'moulinet']]) {
    const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); P.alea = () => alea; attaque(P, 'jet', { y: 150 }); jusqua(P, () => b.st !== 'arme'); assert.equal(b.st, attendu); assert.ok(P.traits.some(a => a.k === 'hache'));
    j.inv = 9; jusqua(P, () => b.vr); assert.ok(P.instantane().an.length >= 2, 'les deux dangers sont annoncés au sol');
    derouler(P, b, j, 480, 420); assert.equal(P.traits.length, 0); assert.equal(evs(P, attendu === 'elan' ? 'elance' : 'lance').length, attendu === 'elan' ? 1 : 2); assert.equal(evs(P, 'rattrape').length, 1);
  }
  const { P, j, b } = arene({ boss: true, x: 480, y: 420 }); P.alea = () => 0.4; attaque(P, 'jet', { y: 150 }); jusqua(P, () => P.traits.length); j.prise = { par: 'corde', o: b.corde = { j, hp: 9, max: 9, l: 90 }, t: 9, force: 9, dps: 0 }; b.st = 'traine';
  const a = P.traits[0], pv = j.hp; for (let i = 0; i < 100 && P.traits.length; i++) { a.retour = 1; Object.assign(j, { x: a.x, y: a.y, inv: 0 }); P.step(DT); } assert.equal(evs(P, 'phit').length, 0); assert.ok(j.hp >= pv - 0.01);
});

test('complices : avant une ruée, le rétiaire lance son filet sur la même cible, et le filet part avant le centaure', () => {
  const { P, j, b } = arene({ boss: true, x: 480, y: 420 }), m = P.ajouterMob('retiaire', 330, 470); m.cd = 99; P.step(DT); m.g.filet = 99; attaque(P, 'ruee', { x: 480, y: 60, face: Math.PI / 2 });
  assert.equal(evs(P, 'signal')[0].id, m.id); assert.equal(b.td, G.signal.preparation); jusqua(P, () => P.traits.length); assert.equal(P.traits[0].k, 'filet'); assert.equal(b.st, 'elan'); assert.equal(b.signal, null);
  jusqua(P, () => j.imm > 0); jusqua(P, () => b.st === 'ruee'); jusqua(P, () => j.hp < j.st.pvMax - G.ruee.degats + 1);
  const q = arene({ boss: true, x: 480, y: 420 }); attaque(q.P, 'ruee', { x: 480, y: 60, face: Math.PI / 2 }); assert.equal(evs(q.P, 'signal').length, 0); assert.equal(q.b.td, G.ruee.preparation, 'sans rétiaire, il se prépare plus vite');
});

test('complices : un mirmillon vient couvrir le centaure qui souffle ; de ce côté, coups et flèches ne passent presque plus', () => {
  const R = M.mirmillon.bouclier.recu;
  for (const perso of ['archer', 'barbare', 'paladin']) {
    const perte = cote => {
      const { P, j, b } = arene({ perso, boss: true, x: 480, y: 330 }), m = P.ajouterMob('mirmillon', 560, 330); m.hp = 1e4; m.cd = 99; P.step(DT);
      Object.assign(b, { st: 'tournoie', tm: 0.001, td: 1, x: 480, y: 250, face: 0, v: G.trot, suite: 1, ruadeCd: 99 }); P.step(DT); assert.equal(b.garde, m.id); assert.equal(evs(P, 'signal').length, 1);
      b.tm = 9; let place = 0; for (let i = 0; i < 45 && place < 6; i++) { Object.assign(j, { x: b.x, y: b.y + 80, inv: 9 }); P.step(DT); if (P.instantane().b.ga === m.id) place++; } assert.ok(place, 'il est arrivé');
      const s = cote ? 1 : -1; P.fleches = []; P.ev.length = 0; const pv = b.hp; for (let i = 0; i < 20 && b.hp === pv && !evs(P, 'bloque').length; i++) { Object.assign(j, { x: b.x, y: b.y + (perso === 'archer' ? 110 : 82) * s, inv: 9 }); if (cote) m.face = Math.PI / 2; agir(P, 1, { fire: true, aim: -Math.PI / 2 * s }); } return [pv - b.hp, evs(P, 'bloque').length];
    };
    const [face, bloques] = perte(true), [dos, aucun] = perte(false); assert.ok(bloques > 0 && !aucun, `${perso} ${bloques} ${aucun}`); assert.ok(dos > 0 && face <= dos * R + 0.01, `${perso} ${face} ${dos}`);
  }
  const { P, b } = arene({ boss: true }), m = P.ajouterMob('mirmillon', 520, 160); P.step(DT); Object.assign(b, { st: 'trot', tm: 0.001, td: 1, garde: m.id }); P.step(DT); assert.equal(b.garde, null, 'il repart, la garde est levée');
});

test('colonnes : la ruée et la hache les renversent, on marche alors dessus et elles n\'abritent plus ; tout revient à l\'épisode suivant', () => {
  const p = AR.piliers[2], { P, j, b } = arene({ boss: true, x: p.x - 60, y: p.y }); attaque(P, 'ruee', { x: p.x + 290, y: p.y + 60, face: Math.PI }); jusqua(P, () => b.st === 'ruee'); let lent = 1e9;
  for (let i = 0; i < 60 && b.st === 'ruee'; i++) { const { x, y } = b; P.step(DT); lent = Math.min(lent, hyp(b.x - x, b.y - y) / DT); }
  const e = evs(P, 'colonne'); assert.equal(e.length, 1); assert.equal(e[0].i, 2); assert.ok(lent > G.galop, `il ne ralentit pas : ${lent}`); assert.ok(j.hp < j.st.pvMax, 'la colonne ne protège plus de la ruée');
  assert.equal(P.arene.piliers.length, 3); assert.equal(P.instantane().ca, 4); assert.deepEqual(areneDe('amphitheatre', 4), P.arene); assert.equal(AR.piliers.length, 4); const q = { x: p.x, y: p.y, r: 12 }; collision(q, P.arene); assert.deepEqual([q.x, q.y], [p.x, p.y]);
  const h = arene({ boss: true, x: p.x, y: p.y + 70 }); attaque(h.P, 'jet', { x: p.x, y: p.y - 110 }); Object.assign(h.b, { x: p.x, y: p.y - 110, tm: 0.01, vise: Math.PI / 2 }); jusqua(h.P, () => evs(h.P, 'ricoche').length); assert.equal(evs(h.P, 'colonne')[0].i, 2); assert.equal(h.j.hp, h.j.st.pvMax, 'elle a protégé une dernière fois');
  P.debutEpisode(); assert.equal(P.arene, AR); assert.equal(P.instantane().ca, undefined);
});

test('partie complète de l\'épisode 3 à quatre : état toujours transmissible, tout est effacé à la victoire', () => {
  const r = hasard(9), P = new Partie(d, { episode: EP.numero, alea: r });
  PERSOS.forEach((perso, i) => P.ajouterJoueur('j' + i, 'J' + i, { perso, niveau: 1, choix: [] })); for (const j of P.joueurs.values()) j.lv.fait = true;
  const vus = new Set(), nombre = v => { if (typeof v === 'number') assert.ok(Number.isFinite(v)); else if (v && typeof v === 'object') Object.values(v).forEach(nombre); };
  for (let i = 0; i < 30 * 170 && P.phase !== 'victoire'; i++) {
    for (const j of P.joueurs.values()) { j.hp = j.st.pvMax; j.etat = 'ok'; const c = P.mobs[0] || P.boss || { x: 480, y: 280 }, a = Math.atan2(c.y - j.y, c.x - j.x); P.entree(j.id, { seq: j.ack + 1, aim: a, mx: Math.cos(a), my: Math.sin(a), fire: true, roll: r() < 0.02, pw: [r() < 0.02, r() < 0.02, false, false], ax: c.x, ay: c.y }); }
    P.step(DT); const s = P.instantane(); nombre(s); for (const z of s.an || []) vus.add(z.f); for (const a of s.tr || []) vus.add(a.k); P.ev.length = 0;
    for (const z of s.nu || []) vus.add('nuage'); if (s.b?.lx) vus.add('corde'); if (s.b?.fu) vus.add('phase 2');
    if (P.boss && i > 30 * 60 && i < 30 * 105) P.boss.hp = Math.min(P.boss.hp, P.boss.max * 0.5); else if (P.boss && i > 30 * 105) P.boss.hp = Math.min(P.boss.hp, 1);
  }
  assert.equal(P.phase, 'victoire'); assert.equal(P.traits.length, 0); assert.equal(P.instantane().an, undefined);
  assert.equal(P.nuages.length, 0); assert.ok([...P.joueurs.values()].every(j => !j.prise));
  for (const k of ['c', 'l', 's', 'filet', 'fleche', 'lasso', 'hache', 'nuage', 'corde', 'phase 2']) assert.ok(vus.has(k), k);
});
