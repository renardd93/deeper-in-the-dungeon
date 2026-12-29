// Tests du niveau 5 : bibliothèque maudite, grimoires et Archiviste (sans réseau). Les valeurs viennent de data/episodes.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { COPIES, dansZone, poser } from '../server/copies.js';
import { ARENES, DT, RAYONNAGE, areneDe, collision, horsMurs, hyp, vueLibre } from '../shared/arene.js';

const d = chargerDonnees(), AR = ARENES.bibliotheque, EP = d.episodes.episodes.find(e => e.arene === 'bibliotheque');
const G = d.episodes.monstres.archiviste;
const evs = (P, k) => P.ev.filter(e => e.k === k);
const agir = (P, n, e = {}, id = 'j0') => { for (let i = 0; i < n; i++) { const j = P.joueurs.get(id); P.entree(id, { seq: j.ack + 1, aim: 0, ...(i ? { ...e, roll: false, pw: [] } : e) }); P.step(DT); } };
const jusqua = (P, cond, e = {}, max = 400) => { for (let i = 0; i < max && !cond(); i++) agir(P, 1, e); assert.ok(cond(), String(cond)); };
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Partie face à l'Archiviste, qui flotte sans rien préparer, livre vide ; le premier joueur joue perso. Aucun grimoire n'arrive */
function salle({ perso = 'archer', n = 1, x = 480, y = 400, alea = () => 0.5 } = {}) {
  const P = new Partie(d, { episode: EP.numero, alea });
  for (let i = 0; i < n; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: i ? 'archer' : perso, niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) j.lv.fait = true;
  P.step(DT); if (!P.boss) P.creerBoss(P.confEpisode(), 1);
  P.mobs = []; P.aSpawner = 0; P.spawnT = 1e9;
  for (const j of P.joueurs.values()) { j.inv = 0; j.hp = j.st.pvMax; }
  const j = P.joueurs.get('j0'); Object.assign(j, { x, y, res: j.st.ressourceMax });
  if (n > 1) Object.assign(P.joueurs.get('j1'), { x: 860, y: 80 });
  Object.assign(P.boss, { x: 480, y: 200, st: 'flotte', tm: 1e9, td: 1e9, cible: 'j0', livre: [], repliCd: 1e9 });
  P.ev.length = 0;
  return { P, j, a: P.joueurs.get('j1'), b: P.boss };
}
/** Lance une action de l'Archiviste par le chemin normal */
const action = (P, nom) => { Object.assign(P.boss, { sac: [nom], derniere: '', st: 'flotte', tm: 0.001 }); P.step(DT); assert.equal(P.boss.derniere, nom); };
/** Lui donne la page de ce pouvoir, avec les valeurs du personnage à qui il est, et la lui fait lancer */
function copier(P, id, de = 'j0') {
  const v = { ...d.pouvoirs.pouvoirs[id], id };
  P.boss.livre = [{ p: id, de, v }]; P.boss.tirage = [];
  action(P, 'copie');
  return P.boss.livre[0];
}

// ---------- salle ----------
test('bibliothèque : à chaque plan, départs et portes sont accessibles, aucun recoin fermé, l\'Archiviste passe partout', () => {
  for (let k = 0; k < AR.plans.length; k++) for (const r of [12, G.rayon]) {
    const ar = areneDe('bibliotheque', k), libre = (x, y) => { const p = { x, y, r }; collision(p, ar); return hyp(p.x - x, p.y - y) < 0.01; };
    const vus = new Set(), file = [[AR.centre.x, AR.centre.y + 6]], cle = (x, y) => x + ',' + y;
    while (file.length) { const [x, y] = file.pop(); if (vus.has(cle(x, y)) || !libre(x, y)) continue; vus.add(cle(x, y)); file.push([x + 8, y], [x - 8, y], [x, y + 8], [x, y - 8]); }
    const l = [...vus].map(c => c.split(',').map(Number)), pres = q => l.some(([x, y]) => hyp(x - q.x, y - q.y) < 16);
    assert.ok(l.length > 1500, `plan ${k}`);
    if (r === 12) { if (!k) for (const q of AR.departs) assert.ok(pres(q), JSON.stringify(q)); for (const q of AR.portes) assert.ok(pres(q), JSON.stringify(q)); }
    for (let x = 48; x < 912; x += 8) for (let y = -26; y < 590; y += 8) if (libre(x, y)) assert.ok(pres({ x, y }), `recoin fermé en ${x},${y}, plan ${k}, rayon ${r}`);
  }
});

test('un rayonnage cache la vue sur toute sa longueur', () => {
  for (let k = 0; k < AR.plans.length; k++) { const ar = areneDe('bibliotheque', k); for (const q of ar.rayons) for (const t of [-0.4, 0, 0.4]) {
    const l = t * RAYONNAGE.longueur, x = q.x + Math.cos(q.a) * l, y = q.y + Math.sin(q.a) * l, nx = -Math.sin(q.a) * 45, ny = Math.cos(q.a) * 45;
    assert.ok(!vueLibre(x + nx, y + ny, x - nx, y - ny, ar), `plan ${k}`);
  } }
});

// ---------- déroulé ----------
test('l\'Archiviste est là dès le début, et les grimoires arrivent pendant le combat', () => {
  const P = new Partie(d, { episode: EP.numero, alea: hasard(5) });
  P.ajouterJoueur('j0', 'J', { perso: 'archer', niveau: 1, choix: [] }); P.joueurs.get('j0').lv.fait = true;
  const j = P.joueurs.get('j0'); let max = 0;
  jusqua(P, () => P.boss, {}, 150); assert.equal(P.phase, 'boss'); assert.equal(P.boss.k, 'archiviste'); assert.equal(P.mobs.length, 0, 'aucune vague avant lui');
  for (let i = 0; i < 30 * 25; i++) { j.hp = j.st.pvMax; agir(P, 1); max = Math.max(max, P.mobs.length); }
  assert.ok(max > 0 && max <= Math.max(EP.vague.maxEnVie, EP.boss.renforts.maxEnVie), String(max)); assert.ok(P.mobs.every(m => ['grimoire', 'scelle'].includes(m.k)));
});

test('il commence le combat avec des pages prises aux joueurs, une par joueur à tour de rôle', () => {
  const { P, b } = salle({ perso: 'mage', n: 3 });
  Object.assign(b, { st: 'entree', tm: 0.01 }); P.step(DT);
  assert.equal(b.livre.length, 3); assert.ok(new Set(b.livre.map(q => q.de)).size >= 2);
  assert.equal(new Set(b.livre.map(q => q.p)).size, 3, 'jamais deux fois le même pouvoir');
  for (const q of b.livre) assert.ok(P.joueurs.get(q.de).pv.some(v => v.id === q.p), 'un pouvoir que ce joueur possède vraiment');
  assert.deepEqual(P.instantane().b.li, b.livre.map(q => [q.p, q.de]));
});

// ---------- lecture ----------
test('lecture : si le fil tient, il copie un pouvoir du joueur avec ses améliorations et le lance aussitôt', () => {
  const { P, j, b } = salle({ perso: 'mage' });
  j.pv.length = 1; j.pv[0].souffle = 99; const id = j.pv[0].id;
  action(P, 'lecture'); assert.equal(b.st, 'lecture'); assert.equal(P.instantane().b.lu, 'j0');
  jusqua(P, () => evs(P, 'page').length); assert.equal(b.livre[0].p, id); assert.equal(b.livre[0].v.souffle, 99, 'avec les améliorations choisies au level up');
  jusqua(P, () => evs(P, 'copie').length); assert.equal(evs(P, 'copie')[0].p, id);
});

test('lecture : un rayonnage ou la distance casse le fil, et il reste sans défense', () => {
  for (const cas of ['rayonnage', 'distance']) {
    const { P, j, b } = salle();
    action(P, 'lecture'); agir(P, 5);
    if (cas === 'rayonnage') { const q = P.arene.rayons[0]; b.x = q.x - Math.sin(q.a) * 60; b.y = q.y + Math.cos(q.a) * 60; j.x = q.x + Math.sin(q.a) * 60; j.y = q.y - Math.cos(q.a) * 60; } else { b.x = 100; b.y = 20; j.x = 860; j.y = 540; }
    jusqua(P, () => evs(P, 'coupe').length, {}, 10); assert.equal(b.st, 'rate', cas); assert.equal(b.livre.length, 0); assert.ok(b.tm > 1);
  }
});

// ---------- pouvoirs copiés ----------
test('les seize pouvoirs des quatre personnages sont copiés, avec leurs valeurs', () => {
  assert.deepEqual(Object.keys(COPIES).sort(), Object.keys(d.pouvoirs.pouvoirs).sort());
  assert.deepEqual(Object.keys(G.pouvoirs).sort(), Object.keys(COPIES).sort());
  assert.equal(Object.keys(COPIES).length, 16);
});

test('chaque pouvoir copié est annoncé, part, puis lui rend la main ; il blesse qui ne bouge pas, sauf ceux qui le protègent', () => {
  const PROTEGE = ['cri_de_guerre', 'bouclier_sacre'];
  for (const id of Object.keys(COPIES)) {
    const { P, j, b } = salle({ y: id === 'sol_consacre' ? 270 : 330, alea: hasard(id.length) });      // le sol consacré ne part que sous lui
    copier(P, id); jusqua(P, () => b.st === 'incante'); assert.equal(P.instantane().b.so, id); assert.equal(evs(P, 'incante')[0].de, 'j0');
    let touche = false;
    jusqua(P, () => { touche ||= j.hp < j.st.pvMax; j.inv = 0; return evs(P, 'copie').length && ['flotte', 'rec', 'sonne'].includes(b.st); });
    for (let i = 0; i < 110 && !touche; i++) { b.tm = 1e9; agir(P, 1); touche ||= j.hp < j.st.pvMax; }
    if (!PROTEGE.includes(id)) assert.ok(touche, id);
    assert.ok(Number.isFinite(b.x + b.y + b.hp), id);
  }
});

test('boule de feu copiée : la zone où elle va éclater reste montrée pendant son vol, et c\'est bien là qu\'elle éclate', () => {
  const { P, j } = salle({ perso: 'mage' });
  copier(P, 'boule_de_feu'); jusqua(P, () => P.traits.length);
  const z = P.instantane().an.find(z => z.id === 't' + P.traits[0].id); assert.ok(z && z.f === 'c' && hyp(z.x - j.x, z.y - j.y) < 20);
  j.x = 480; j.y = 560; jusqua(P, () => evs(P, 'magie').length); const e = evs(P, 'magie')[0]; assert.ok(hyp(e.x - z.x, e.y - z.y) < 22); assert.equal(e.r, z.l); assert.equal(j.hp, j.st.pvMax);
});

test('le rayonnage arrête la chaîne d\'éclairs : il reste sans défense', () => {
  const { P, j, b } = salle({ perso: 'mage' });
  copier(P, 'chaine_eclairs'); jusqua(P, () => b.st === 'incante');
  const q = P.arene.rayons[0]; b.x = q.x - Math.sin(q.a) * 60; b.y = q.y + Math.cos(q.a) * 60; j.x = q.x + Math.sin(q.a) * 60; j.y = q.y - Math.cos(q.a) * 60;
  jusqua(P, () => b.st === 'rate'); assert.equal(j.hp, j.st.pvMax);
});

test('bouclier copié : brisé à temps il l\'étourdit, sinon il éclate autour de lui', () => {
  for (const brise of [true, false]) {
    const { P, j, b } = salle({ y: 290 });
    copier(P, 'bouclier_sacre'); jusqua(P, () => b.bouclier); const pv = b.hp; assert.ok(P.instantane().b.bo > 0.9);
    b.hp -= 10; assert.equal(b.hp, pv, 'il encaisse d\'abord');
    if (brise) { b.st = 'rec'; b.tm = 1; b.hp -= b.bouclier.pv; P.step(DT); assert.equal(b.st, 'sonne'); assert.equal(b.bouclier, null); assert.equal(evs(P, 'fend').length, 1); } else {
      jusqua(P, () => { b.st = 'flotte'; b.tm = 1e9; j.x = b.x; j.y = b.y + 60; j.inv = 0; if (!b.bouclier) return j.hp < j.st.pvMax; j.hp = j.st.pvMax; return false; }, {}, 600); assert.equal(evs(P, 'fend').length, 0);
    }
  }
});

test('une parade parfaite sur un pouvoir copié arrache la page et rend son pouvoir au joueur', () => {
  const { P, j, b } = salle({ y: 300 }), page = copier(P, 'nova_de_givre');
  j.pv[0] = { ...page.v }; j.cds[0] = 9;
  jusqua(P, () => b.st === 'incante' && b.tm < 0.09); j.x = b.x; j.y = b.y + 80; j.inv = 0;
  agir(P, 1, { roll: true, mx: 1 }); jusqua(P, () => evs(P, 'parfait').length, { mx: 1 }, 12);
  assert.equal(evs(P, 'arrache')[0].p, 'nova_de_givre'); assert.equal(b.livre.length, 0); assert.ok(j.cds[0] <= 0); assert.equal(j.hp, j.st.pvMax);
});

// ---------- ce qui est à lui ----------
test('silence : plus de pouvoirs pendant quelques secondes, mais on attaque et on esquive ; sortir du cercle suffit', () => {
  const { P, j } = salle();
  action(P, 'silence'); jusqua(P, () => evs(P, 'muet').length); assert.equal(evs(P, 'muet')[0].id, 'j0'); assert.ok(P.instantane().j[0].si > 0);
  j.res = j.st.ressourceMax; agir(P, 1, { pw: [true] }); assert.equal(evs(P, 'pouvoir').length, 0);
  agir(P, 12, { fire: true }); assert.ok(P.fleches.length || evs(P, 'shoot').length, 'il tire encore');
  j.silence = 0; j.cds.fill(0); agir(P, 1, { pw: [true] }); assert.equal(evs(P, 'pouvoir').length, 1);
  const s = salle(); action(s.P, 'silence'); jusqua(s.P, () => s.b.vr); s.j.x += G.silence.rayon + 40; jusqua(s.P, () => evs(s.P, 'magie').length); assert.equal(evs(s.P, 'muet').length, 0);
});

test('ratures : elles traversent toute la salle, l\'une après l\'autre, et se devancent', () => {
  const { P, j } = salle({ alea: hasard(2) });
  action(P, 'ratures'); jusqua(P, () => P.sorts.some(z => z.q === 'rature'));
  const l = P.sorts.filter(z => z.q === 'rature'); assert.equal(l.length, G.ratures.nombre); assert.equal(P.instantane().an.length >= l.length, true);
  for (const z of l) { assert.ok(dansZone(z, j)); for (const f of [2, z.l - 2]) assert.ok(!horsMurs(z.x + Math.cos(z.a) * f, z.y + Math.sin(z.a) * f, P.arene, 0)); }
  assert.ok(l[1].t > l[0].t); jusqua(P, () => evs(P, 'magie').length); assert.ok(j.hp < j.st.pvMax);
});

test('repli : il se défait en pages quand on reste au contact, devient intouchable, puis réapparaît hors des murs et des rayonnages', () => {
  for (let k = 0; k < 12; k++) {
    const { P, j, b } = salle({ y: 250, alea: hasard(k) });
    b.repliCd = 0; b.pres = G.repli.patience; P.step(DT); assert.equal(b.st, 'repli'); j.x = 480; j.y = 500;
    jusqua(P, () => b.st === 'absent'); assert.ok(b.z > 30, 'intouchable'); jusqua(P, () => b.st === 'retour'); assert.equal(b.z, 0);
    assert.ok(!horsMurs(b.x, b.y, P.arene, b.r)); assert.ok(P.arene.piliers.every(o => hyp(o.x - b.x, o.y - b.y) >= o.r + b.r));
  }
});

test('rangement : les rayonnages glissent aux emplacements annoncés et blessent qui s\'y trouve, sans enfermer personne', () => {
  const { P, j, b } = salle(), avant = P.arene.rayons.map(q => q.x + ',' + q.y).join();
  b.hp = b.max * G.chapitres[0] - 1; b.st = 'rec'; b.tm = 1; P.step(DT); assert.equal(b.st, 'range');
  const an = P.instantane().an; assert.ok(an.length >= AR.plans[1].length);
  const q = areneDe('bibliotheque', 1).rayons[0]; j.x = q.x; j.y = q.y; j.inv = 0;
  jusqua(P, () => evs(P, 'range').length, {}, 100); assert.notEqual(P.arene.rayons.map(q => q.x + ',' + q.y).join(), avant); assert.ok(j.hp < j.st.pvMax);
  agir(P, 5); assert.ok(P.arene.piliers.every(o => hyp(o.x - j.x, o.y - j.y) >= o.r + j.r - 0.5), 'repoussé hors du meuble');
});

test('phase 2 : il lit tout ce qui lui manque, puis enchaîne deux pouvoirs copiés', () => {
  const { P, j, b } = salle({ perso: 'mage', alea: hasard(4) });
  b.hp = b.max * G.furie.seuil - 1; b.st = 'rec'; b.tm = 1; P.step(DT);
  assert.equal(b.st, 'cri'); assert.equal(evs(P, 'furie').length, 1); assert.equal(b.livre.length, Math.min(G.pages, j.pv.length)); assert.ok(P.mobs.length >= EP.boss.renforts.furie.entree);
  P.mobs = []; jusqua(P, () => b.st === 'flotte'); b.livre = ['volee', 'fleche_percante'].map(p => ({ p, de: 'j0', v: { ...d.pouvoirs.pouvoirs[p], id: p } })); P.ev.length = 0; j.hp = j.st.pvMax = 9999;
  Object.assign(j, { x: 480, y: 400 }); Object.assign(b, { x: 480, y: 200, repliCd: 99, volCd: 99 }); action(P, 'copie');
  jusqua(P, () => { j.x = 480; j.y = b.y + 200; return evs(P, 'copie').length === 2 || b.st === 'rec'; }); assert.equal(evs(P, 'copie').length, 2); assert.notEqual(evs(P, 'copie')[0].p, evs(P, 'copie')[1].p);
});

// ---------- grimoires ----------
test('grimoire : il vole au-dessus des rayonnages, ne tire qu\'à découvert, et un rayonnage arrête son mot', () => {
  const { P, j } = salle(), q = P.arene.rayons[0], m = P.ajouterMob('grimoire', q.x, q.y); m.cd = 0; P.boss.x = 860; P.boss.y = 60;
  P.step(DT); assert.ok(hyp(m.x - q.x, m.y - q.y) < 8, 'le meuble ne le repousse pas');
  j.x = q.x + Math.sin(q.a) * 40; j.y = q.y - Math.cos(q.a) * 40; m.x = q.x - Math.sin(q.a) * 60; m.y = q.y + Math.cos(q.a) * 60; m.vol.attente = 0; P.step(DT); assert.ok(!(m.geste > 0), 'il ne voit personne');
  jusqua(P, () => evs(P, 'lance').some(e => e.q === 'mot'), {}, 600); jusqua(P, () => j.hp < j.st.pvMax || evs(P, 'tombe').length, {}, 200);
});

test('grimoire scellé : à sa mort, sa malédiction réduit au silence qui reste dessous', () => {
  const { P, j } = salle({ x: 200, y: 500 }), m = P.ajouterMob('scelle', 200, 470); P.boss.x = 860; P.boss.y = 60;
  m.hp = 0; P.step(DT); assert.ok(P.sorts.some(z => z.q === 'malediction')); assert.equal(j.silence > 0, false); jusqua(P, () => j.silence > 0, {}, 90);
});

test('ses propres attaques détruisent ses livres', () => {
  const { P } = salle({ x: 100, y: 500 }), m = P.ajouterMob('grimoire', 700, 300); m.hp = 30;
  poser(P, { q: 'rature', x: m.x, y: m.y, l: 80, t: 0.01, degats: 20 }); P.step(DT); P.step(DT); assert.equal(P.mobs.length, 0);
});

test('à la fin du combat, il ne reste ni sort ni silence, et son livre se referme', () => {
  const { P, j, b } = salle(); poser(P, { q: 'rature', x: j.x, y: j.y, l: 80, t: 0.5, degats: 20 });
  b.hp = 0; P.step(DT); assert.ok(b.dead > 0); agir(P, 40); assert.equal(P.sorts.length, 0); assert.equal(j.hp, j.st.pvMax);
});

// ---------- illusions ----------
/** Phase 2, avec ces pages dans son livre ; il disparaît puis revient au milieu de ses illusions */
function mirage(o = {}, ids = ['volee', 'meteore', 'boule_de_feu']) {
  const s = salle({ alea: hasard(11), ...o }), { P, b } = s;
  b.furie = 1; b.chapitre = 9; b.livre = ids.map(id => ({ p: id, de: 'j0', v: { ...d.pouvoirs.pouvoirs[id], id } })); b.mirageCd = 0; b.tm = 0.001;
  P.step(DT); assert.equal(b.st, 'repli'); assert.equal(evs(P, 'mirage').length, 1);
  jusqua(P, () => evs(P, 'dedouble').length);
  return { ...s, l: P.mobs.filter(m => m.illusion) };
}
const I = d.episodes.monstres.illusion;

test('illusions : seulement en phase 2, une de plus par joueur, dispersées et chacune avec une seule page de son livre', () => {
  const { P: Q, b: c } = salle(); c.livre = [{ p: 'volee', de: 'j0', v: { ...d.pouvoirs.pouvoirs.volee, id: 'volee' } }]; c.mirageCd = 0; c.tm = 0.001; Q.step(DT); assert.equal(evs(Q, 'mirage').length, 0, 'pas en phase 1');
  for (const n of [1, 3]) {
    const { P, b, l } = mirage({ n });
    assert.equal(l.length, G.illusion.nombre + G.illusion.parJoueurEnPlus * (n - 1)); assert.ok(b.z < 30);
    for (const m of l) { assert.equal(m.livre.length, 1); assert.ok(b.livre.includes(m.livre[0])); assert.equal(m.mult, b.mult * I.force); }
    const tous = [b, ...l]; for (const m of tous) { for (const o of tous) if (o !== m) assert.ok(hyp(m.x - o.x, m.y - o.y) > 90); for (const j of P.joueursActifs()) assert.ok(hyp(m.x - j.x, m.y - j.y) > 80); }
    assert.ok(b.mirageCd > G.illusion.recharge - 3);
  }
});

test('illusions : elles lancent leur sort une seule à la fois, annoncé au sol, avec des dégâts réduits', () => {
  const { P, j, b, l } = mirage(); const lanceurs = new Set(), occupee = m => ['incante', 'salve', 'tourne', 'charge'].includes(m.st);
  for (let i = 0; i < 30 * 15; i++) {
    Object.assign(b, { st: 'rec', tm: 9 }); j.hp = j.st.pvMax; agir(P, 1);
    const q = l.filter(occupee); assert.ok(q.length <= 1); for (const m of q) lanceurs.add(m.id);
    if (q[0]?.st === 'incante' && q[0].page.p === 'volee') { const z = P.instantane().an.find(z => z.id.startsWith('i' + q[0].id)); assert.ok(z && z.f === 's'); }
  }
  assert.equal(lanceurs.size, l.length, 'chacune à son tour');
  const m = l[0], v = b.livre.find(q => q.p === 'volee'); P.traits = []; COPIES.volee.jeter(P, m, G.pouvoirs.volee, v); assert.equal(P.traits[0].degats, G.pouvoirs.volee.trait.degats * b.mult * I.force);
});

test('illusions : un coup de joueur en efface une, qui éclate en encre après un instant ; les attaques du boss ne leur font rien', () => {
  const { P, j, b, l } = mirage(); Object.assign(b, { st: 'rec', tm: 99 });
  poser(P, { q: 'pages', x: l[0].x, y: l[0].y, l: 60, t: 0.001, degats: 10 }); agir(P, 2); assert.ok(P.mobs.includes(l[0]));
  Object.assign(l[0], { st: 'flotte', x: 300, y: 300 }); Object.assign(j, { x: 300, y: 350, hp: j.st.pvMax, inv: 0 }); P.ev.length = 0; l[0].hp -= 1; agir(P, 2);
  assert.ok(!P.mobs.includes(l[0])); assert.ok(P.mobs.includes(l[1]), 'les autres restent'); assert.equal(evs(P, 'mobdie')[0].m, 'illusion');
  const z = P.sorts.find(z => z.q === 'illusion'); assert.ok(z && Math.abs(z.td - I.eclat.delai) < 1e-9); assert.equal(j.hp, j.st.pvMax, 'il a le temps de s\'écarter');
  Object.assign(l[1], { st: 'rec', tm: 99 }); P.traits = []; Object.assign(j, { x: z.x, y: z.y }); jusqua(P, () => !P.sorts.includes(z)); assert.ok(j.hp < j.st.pvMax && j.hp > j.st.pvMax - I.eclat.degats - 1);
});

test('illusions : une flèche suffit, et frapper le vrai n\'en efface aucune', () => {
  const { P, j, b, l } = mirage(); Object.assign(b, { st: 'rec', tm: 99, x: 700, y: 100 }); for (const m of l) Object.assign(m, { st: 'rec', tm: 99 });
  Object.assign(l[0], { x: 480, y: 250 }); Object.assign(l[1], { x: 200, y: 100 }); Object.assign(j, { x: 480, y: 400 });
  const pv = b.hp; b.hp -= 50; agir(P, 1); assert.equal(b.hp, pv - 50); assert.equal(P.mobs.filter(m => m.illusion).length, 2); assert.equal(b.st, 'rec');
  jusqua(P, () => !P.mobs.includes(l[0]), { aim: -Math.PI / 2, fire: true }, 90);
});

test('illusions : tant qu\'il en reste, le vrai ne lance que des pouvoirs copiés ; rien dans le jeu ne le désigne', () => {
  const { P, j, b, l } = mirage({}, ['volee', 'meteore', 'cri_de_guerre', 'bouclier_sacre']);
  for (const m of l) assert.ok(!['cri_de_guerre', 'bouclier_sacre'].includes(m.livre[0].p));
  let sorts = 0;
  for (let i = 0; i < 30 * 12; i++) { j.hp = j.st.pvMax; b.repliCd = b.mirageCd = 99; agir(P, 1); assert.ok(!['vise', 'biffe', 'chut', 'lecture'].includes(b.st), b.st); if (b.st === 'incante') { sorts++; assert.ok(['volee', 'meteore'].includes(b.page.p)); } }
  assert.ok(sorts); assert.equal(b.cri > 0 || !!b.bouclier, false);
  const s = P.instantane(), v = s.m.find(m => m.k === 'illusion'); for (const c of ['st', 'tm', 'li']) assert.ok(v[c] !== undefined, c);
});

test('illusions : arracher la page efface celles qui la tenaient ; à la fois suivante, les anciennes laissent la place', () => {
  const { P, b, l } = mirage({}, ['volee', 'meteore']); const page = l[0].livre[0], tient = l.filter(m => m.livre[0] === page);
  Object.assign(P.joueurs.get('j0'), { parade: { x: 0, y: 0, t: 1, gain: false }, inv: 0 });
  poser(P, { q: page.p, x: 0, y: 0, l: 40, t: 0.001, degats: 5, page }); agir(P, 2);
  assert.ok(!b.livre.includes(page)); for (const m of tient) assert.ok(!P.mobs.includes(m)); assert.ok(!P.sorts.some(z => z.q === 'illusion'), 'sans éclat');
  const avant = P.mobs.filter(m => m.illusion); P.ev.length = 0; Object.assign(b, { st: 'flotte', tm: 0.001, mirageCd: 0, ancre: null, cri: 0 }); jusqua(P, () => evs(P, 'dedouble').length);
  for (const m of avant) assert.ok(!P.mobs.includes(m)); assert.equal(P.mobs.filter(m => m.illusion).length, G.illusion.nombre);
  P.tuerBoss(); agir(P, 3); assert.ok(!P.mobs.some(m => m.illusion)); assert.equal(P.sorts.length, 0);
});

test('charge copiée : si sa cible file au moment où la direction se verrouille, il charge là où il regarde et ne reste pas coincé contre un mur', () => {
  for (const [bx, by, x, y, vx, vy] of [[480, 200, 480, 400, 260, 0], [480, 200, 480, 400, -260, 0], [560, 300, 380, 300, 0, -260], [400, 300, 600, 250, 0, -260], [480, 330, 480, 130, 260, 0]]) {
    const { P, j, b } = salle({ x, y }); Object.assign(b, { x: bx, y: by, face: Math.atan2(y - by, x - bx) }); copier(P, 'charge');
    const c = G.pouvoirs.charge; let t = 0;
    // Juste avant le verrou, le joueur est déjà loin de l'endroit visé
    while (b.st === 'incante') { if (b.tm < (c.verrou || 0.2) + DT * 1.5 && !b.vr) { j.x = Math.min(880, Math.max(70, x + vx)); j.y = Math.min(560, Math.max(0, y + vy)); } j.hp = j.st.pvMax; agir(P, 1); }
    assert.equal(b.st, 'charge'); assert.ok(Math.abs(Math.sin(Math.atan2(b.ty - b.y, b.tx - b.x) - b.face)) < 0.02, 'le but est dans la direction où il regarde');
    while (b.st === 'charge' && t < 4) { j.hp = j.st.pvMax; agir(P, 1); t += DT; }
    assert.ok(t < 2.5, `charge sans fin depuis ${bx},${by}`); assert.ok(!horsMurs(b.x, b.y, P.arene, b.r - 1));
  }
  // Même dévié de son but, il finit sa course
  const { P, j, b } = salle(); copier(P, 'charge'); jusqua(P, () => b.st === 'charge'); b.face += 1.2; j.hp = 1e6; jusqua(P, () => b.st !== 'charge', {}, 90);
});

// ---------- vol, enchaînements et dernier chapitre ----------
const pages = (l, de = 'j0') => l.map(p => ({ p, de, v: { ...d.pouvoirs.pouvoirs[p], id: p } }));
/** Phase 2, hors de portée des autres mécanismes : ni illusions, ni repli, ni vol, sauf demande */
function phase2(o = {}, ids = ['volee', 'meteore'], plus = {}) {
  const s = salle({ alea: hasard(7), ...o }); s.P.boss.furie = 1;
  Object.assign(s.b, { chapitre: 9, livre: pages(ids), mirageCd: 1e9, volCd: 1e9, repliCd: 1e9, ...plus }); return s;
}

test('vol : en phase 2, la lecture prend le pouvoir au joueur, qui ne peut plus le lancer avant qu\'il revienne', () => {
  const { P, j, b } = phase2({}, [], { volCd: 0, tm: 0.001 }); P.step(DT); assert.equal(b.st, 'lecture'); assert.ok(Math.abs(b.td - G.vol.lecture) < 1e-9);
  jusqua(P, () => j.vole); const id = j.vole.p, i = j.pv.findIndex(p => p.id === id); assert.ok(i >= 0); assert.equal(b.livre[0].p, id); assert.equal(b.page.p, id, 'il le lance aussitôt'); assert.equal(evs(P, 'vole')[0].p, id);
  assert.deepEqual(P.instantane().j[0].vo.slice(0, 1), [id]); Object.assign(b, { st: 'rec', tm: 99 }); P.sorts = []; P.traits = []; j.cds.fill(0); j.res = 99;
  const essai = { pw: j.pv.map((_, k) => k === i) }; agir(P, 3, essai); assert.equal(j.cds[i], 0, 'il ne part pas'); assert.ok(b.volCd > 0);
  jusqua(P, () => !j.vole, {}, (G.vol.duree + 1) / DT); assert.equal(evs(P, 'rendu').length, 1); j.res = 99; agir(P, 4, essai); assert.ok(j.cds[i] > 0, 'il peut de nouveau le lancer');
});

test('vol : une parade parfaite sur le pouvoir volé le rend, un rayonnage casse le fil, un seul vol à la fois par joueur', () => {
  const { P, j, b } = phase2({}, [], { volCd: 0, tm: 0.001 }); jusqua(P, () => j.vole); const page = b.livre[0];
  Object.assign(b, { st: 'rec', tm: 99 }); P.sorts = []; P.traits = []; Object.assign(j, { parade: { x: 0, y: 0, t: 1, gain: false }, inv: 0 }); poser(P, { q: page.p, x: 0, y: 0, l: 40, t: 0.001, degats: 5, page }); agir(P, 2); assert.equal(j.vole, null); assert.ok(!b.livre.includes(page));
  const s = phase2({}, [], { volCd: 0, tm: 0.001 }); s.j.vole = { p: 'volee', t: 99, d: 99 }; agir(s.P, 2); assert.notEqual(s.b.st, 'lecture');
  const c = phase2({}, [], { volCd: 0, tm: 0.001 }); c.P.step(DT); assert.equal(c.b.st, 'lecture'); Object.assign(c.j, { x: 100, y: 560 }); Object.assign(c.b, { x: 860, y: 20 }); jusqua(c.P, () => c.b.st === 'rate'); assert.equal(c.j.vole, null); assert.ok(Math.abs(c.b.td - G.vol.rate) < 1e-9);
  const m = phase2({}, ['volee'], { volCd: 0, tm: 0.001 }); m.P.ajouterMob('illusion', 100, 100); Object.assign(m.P.mobs[0], { illusion: true, st: 'rec', tm: 99, livre: m.b.livre, cible: 'j0', cri: 0 }); agir(m.P, 2); assert.notEqual(m.b.st, 'lecture', 'le fil désignerait le vrai');
});

test('enchaînements : le second pouvoir va avec le premier, et vise un joueur ralenti ou réduit au silence', () => {
  for (const [premier, livre, suite] of [['nova_de_givre', ['nova_de_givre', 'cri_de_guerre', 'meteore'], 'meteore'], ['meteore', ['meteore', 'cri_de_guerre', 'volee'], 'volee'], ['volee', ['volee', 'cri_de_guerre', 'charge'], 'charge']]) for (let g = 0; g < 4; g++) {
    const { P, j, b } = phase2({ alea: hasard(40 + g) }, livre); Object.assign(b, { st: 'entre', tm: 0.001, page: b.livre[0], suite: premier, copies: 1 }); jusqua(P, () => { j.hp = j.st.pvMax; return b.st === 'incante'; }); assert.equal(b.page.p, suite, premier);
  }
  // Ses propres attaques en appellent un aussi, sauf un silence qui n'a pris personne
  const { P, j, b } = phase2(); action(P, 'ratures'); assert.equal(b.copies, G.furie.copies); jusqua(P, () => { j.hp = j.st.pvMax; return b.st === 'incante'; }); assert.equal(b.page.p, 'volee');
  const s = phase2(); Object.assign(s.b, { st: 'entre', tm: 0.001, suite: 'silence', copies: 1 }); agir(s.P, 1); assert.equal(s.b.st, 'rec');
  const q = phase2({ n: 3 }); q.P.joueurs.get('j2').lent = 5; q.b.cible = 'j0'; Object.assign(q.b, { st: 'entre', tm: 0.001, suite: 'nova_de_givre', copies: 1 }); agir(q.P, 1); assert.equal(q.b.cible, 'j2');
});

test('dernier chapitre : à 20 % de vie il lance toutes ses pages, de plus en plus vite, puis reste épuisé et plus fragile', () => {
  for (const n of [1, 3]) {
    const ids = ['volee', 'meteore', 'fleche_percante', 'cri_de_guerre', 'pluie_de_fleches', 'boule_de_feu'], { P, b } = phase2({ n }, ids), tenir = () => { for (const j of P.joueurs.values()) j.hp = j.st.pvMax; };
    const m = P.ajouterMob('illusion', 100, 100); Object.assign(m, { illusion: true, st: 'rec', tm: 99, livre: [b.livre[0]], cible: 'j0', cri: 0 });
    P.joueurs.get('j0').vole = { p: 'volee', t: 99, d: 99 }; b.hp = b.max * G.dernier.seuil - 1; Object.assign(b, { st: 'rec', tm: 9 }); P.step(DT); assert.equal(b.st, 'dechire'); assert.ok(!P.mobs.some(o => o.illusion)); assert.equal(P.instantane().b.rf, 1);
    P.ev.length = 0; const pauses = [], lances = []; let feuilles = 0; jusqua(P, () => { tenir(); if (b.st === 'incante' && b.tm === b.td) { lances.push(b.page.p); assert.ok(b.td >= G.dernier.minimum - 1e-9); } if (b.st === 'entre' && b.tm === b.td) pauses.push(b.td); feuilles += P.sorts.filter(z => z.q === 'pages' && z.t === z.td).length; return b.st === 'epuise'; }, {}, 2400);
    assert.equal(lances.length, G.dernier.lancers + G.dernier.parJoueurEnPlus * (n - 1)); assert.deepEqual([...new Set(lances)].sort(), [...ids].sort(), 'toutes y passent'); assert.ok(pauses[0] > pauses.at(-1) * 1.4, 'de plus en plus vite');
    assert.equal(b.livre.length, G.dernier.reprend); assert.equal(P.joueurs.get('j0').vole, null, 'les pouvoirs volés reviennent'); if (n === 1) assert.equal(evs(P, 'epuise').length, 1); else assert.ok(feuilles > 0, 'des feuilles tombent sur les autres');
    b.criArmure = 0; const hp = b.hp; b.hp -= 10; assert.ok(Math.abs(hp - b.hp - 10 * G.dernier.faiblesse) < 1e-6);
    P.sorts = []; P.traits = []; jusqua(P, () => { tenir(); return b.st !== 'epuise'; }, {}, (G.dernier.epuise + 0.5) / DT); b.hp = 5000; b.max = 1e6; agir(P, 200); assert.equal(b.rafale, null, 'une seule fois');
  }
});

test('dernier chapitre : une page arrachée avant son tour ne part plus, et rien ne l\'arrête en route', () => {
  const { P, j, b } = phase2({}, ['volee', 'meteore']); b.hp = b.max * 0.1; Object.assign(b, { st: 'rec', tm: 9 }); P.step(DT); assert.equal(b.st, 'dechire'); const page = b.livre[1];
  Object.assign(j, { parade: { x: 0, y: 0, t: 1, gain: false }, inv: 0 }); poser(P, { q: page.p, x: 0, y: 0, l: 40, t: 0.001, degats: 5, page }); agir(P, 2); assert.ok(!b.livre.includes(page));
  const vus = []; jusqua(P, () => { j.hp = j.st.pvMax; if (b.st === 'incante') vus.push(b.page.p); return b.st === 'epuise'; }, {}, 2400); assert.deepEqual([...new Set(vus)], ['volee']); assert.equal(b.livre.length, 1);
  // Bouclier brisé, charge dans un mur, foudre arrêtée : il reprend sa rafale ensuite
  const s = phase2({}, ['bouclier_sacre', 'charge', 'chaine_eclairs', 'tourbillon', 'nova_de_givre']); s.b.hp = s.b.max * 0.1; Object.assign(s.b, { st: 'rec', tm: 9 }); jusqua(s.P, () => { s.j.hp = s.j.st.pvMax; if (s.b.bouclier) s.b.bouclier.pv = 0; return s.b.st === 'epuise'; }, {}, 3600);
});
