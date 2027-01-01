// Bruitages : chaque recette donne un son utilisable, et chaque son demandé par le jeu existe et a son volume.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { hasard, finir, salle } from '../client/js/synthese.js';
import { BRUITAGES, SALLES } from '../client/js/bruitages.js';
import { ARENES, ETATS, BOUCLES, TENTACULES, COPIES, EVENEMENTS, SILENCES, PERSONNAGES, estMien } from '../client/js/sons.js';
import { chargerDonnees } from '../server/donnees.js';

const lire = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const RECETTES = Object.assign({}, ...Object.values(BRUITAGES));
const REGLAGES = JSON.parse(lire('data/sons.json'));

test('chaque recette donne un son fini, audible, sans saturation', () => {
  for (const [nom, r] of Object.entries(RECETTES)) for (let i = 0; i < r.n; i++) {
    const voies = finir(r.f(hasard(i + 1), i), r.boucle);
    for (const x of voies) {
      let m = 0; for (const v of x) { if (!Number.isFinite(v)) assert.fail(`${nom} : valeur invalide`); m = Math.max(m, Math.abs(v)); }
      assert.ok(m > 0.1 && m <= 1, `${nom} : crête ${m}`);
      assert.ok(x.length > 44100 * 0.05 && x.length < 44100 * 16, `${nom} : durée ${x.length / 44100}`);
      if (!r.boucle) assert.ok(Math.abs(x[0]) < 0.02 && Math.abs(x[x.length - 1]) < 0.02, `${nom} : claque au début ou à la fin`);
    }
  }
});

test('un nom de son ne sert qu\'une fois, et chaque son a un volume dans data/sons.json', () => {
  const noms = Object.values(BRUITAGES).flatMap(g => Object.keys(g));
  assert.equal(new Set(noms).size, noms.length);
  const volumes = Object.values(REGLAGES.volumes).flatMap(g => Object.keys(g));
  assert.deepEqual([...volumes].sort(), [...noms].sort());
  for (const r of Object.values(RECETTES)) assert.ok(REGLAGES.groupes[r.groupe] > 0, r.groupe);
});

test('chaque son demandé par le moteur existe', () => {
  const source = lire('client/js/sons.js') + lire('client/js/main.js');
  const cites = [...source.matchAll(/(?:jouer|tenir|S\.la)\('([a-z_]+)'/g)].map(m => m[1]);
  assert.ok(cites.length > 60);
  for (const nom of [...cites.filter(n => !n.endsWith('_')), ...[ETATS, BOUCLES].flatMap(t => Object.values(t).flatMap(Object.values)), ...Object.values(TENTACULES), ...Object.values(COPIES).flatMap(Object.values)]) assert.ok(RECETTES[nom], nom);
  for (const g of Object.values(ARENES)) for (const n of ['ambiance_' + g, ...['_touche', '_douleur', '_furie', '_mort'].map(s => g + s)]) assert.ok(RECETTES[n] || ['gardien_furie', 'pieuvre_douleur', 'centaure_douleur', 'jumeaux_douleur', 'rampant_douleur', 'mangeur_douleur'].includes(n), n);
  for (const g of ['squelette', 'araignee', 'noye', 'gladiateur', 'grimoire', 'condamne', 'rejeton', 'comete']) for (const s of ['_touche', '_mort']) assert.ok(RECETTES[g + s], g + s);
});

// Joue la ligne d'un événement dans chaque arène, avec un faux moteur, et relève les sons demandés
function demandes(e, mien = false) {
  const l = [];
  for (const [lieu, monstre] of [['gardien', 'squelette'], ['matriarche', 'araignee'], ['pieuvre', 'noye'], ['centaure', 'gladiateur'], ['archiviste', 'grimoire'], ['jumeaux', 'condamne'], ['rampant', 'rejeton'], ['mangeur', 'comete']]) for (const perso of ['archer', 'barbare', 'mage', 'paladin']) {
    const jouer = nom => { if (nom) l.push([lieu, nom]); };
    EVENEMENTS[e.k]({ x: 1, y: 1, x2: 2, y2: 2, id: 'j', pts: [[0, 0], [1, 1]], ...e }, { jouer, la: jouer, lieu, monstre, mien, boss: {}, perso: () => perso, serre: () => true });
  }
  return l;
}

test('chaque événement du serveur a son bruitage', () => {
  const emis = new Set(readdirSync(new URL('../server', import.meta.url)).flatMap(f => [...lire('server/' + f).matchAll(/ev\.push\(\{ k: '([a-z]+)'/g)].map(m => m[1])));
  assert.ok(emis.size > 50);
  assert.deepEqual([...emis].filter(k => !EVENEMENTS[k] && !SILENCES.includes(k)), []);
  for (const k of emis) if (EVENEMENTS[k]) for (const plus of [{}, { big: 1 }, { q: 'poison' }, { q: 'filet' }, { q: 'fleche' }, { q: 'hache' }, { q: 'lasso' }, { q: 'corde' }, { q: 'mot' }, { q: 'plume' }, { q: 'croc' }, { q: 'prise' }, { q: 'posee' }, { pr: 1 }, { q: 'fil' }, { q: 'chaine' }, { fl: 1 }, { q: 'c_glace' }, { q: 'c_feu' }, { q: 'rature' }, { q: 'silence' }, { q: 'fracas' }, { p: 'volee' }, { fe: 1 }, { r: 200 }, { st: 'monte' }, { st: 'descend' }, { phase: 'niveau' }, { phase: 'victoire' }, { phase: 'echec' }]) {
    for (const [lieu, nom] of demandes({ k, ...plus })) if (!(nom === 'gardien_furie' && lieu === 'gardien')) assert.ok(RECETTES[nom], `${k} : ${nom}`);
  }
});

test('chaque pouvoir s\'entend, et rien n\'annonce les attaques surprises', () => {
  const zones = { meteore: 'meteore', nova_de_givre: 'nova_de_givre', chaine_eclairs: 'chaine_eclairs', bouclier_sacre: 'bouclier_sacre' };      // par leur propre événement ou leur zone au sol
  for (const p of Object.keys(chargerDonnees().pouvoirs.pouvoirs)) assert.ok(zones[p] ? RECETTES[zones[p]] : demandes({ k: 'pouvoir', p }).length, p);
  // Copié par l'Archiviste, il s'entend aussi : au départ, à l'arrivée, ou par sa zone au sol (météore, pluie), son trait (flèches de glace) ou son éclair
  for (const p of Object.keys(chargerDonnees().pouvoirs.pouvoirs)) assert.ok(COPIES.part[p] || COPIES.tombe[p] || ['fleche_glacante', 'chaine_eclairs'].includes(p), p);
  assert.equal(ETATS.matriarche.chute, undefined);      // elle retombe du plafond sans prévenir
  assert.equal(ETATS.matriarche.plafond, undefined);
});

test('on n\'entend que son propre personnage', () => {
  for (const [k, champs] of Object.entries(PERSONNAGES)) { assert.ok(EVENEMENTS[k], k); for (const c of champs) { assert.ok(estMien({ k, [c]: 'moi' }, 'moi'), k); assert.ok(!estMien({ k, [c]: 'autre' }, 'moi'), k); } }
  assert.ok(estMien({ k: 'protege', id: 'autre', de: 'moi' }, 'moi'));      // le paladin entend le bouclier qu'il donne
  assert.ok(!estMien({ k: 'hit', id: 'm1', me: 'autre', de: 'autre' }, 'moi'));
  // Tout ce que le serveur annonce au sujet d'un joueur dit de qui il s'agit
  const serveur = readdirSync(new URL('../server', import.meta.url)).map(f => lire('server/' + f)).join('\n');
  for (const [k, champs] of Object.entries(PERSONNAGES)) { const l = [...serveur.matchAll(new RegExp(`ev\\.push\\(\\{ k: '${k}'[^\\n]*`, 'g'))]; assert.ok(l.length, k); for (const [m] of l) assert.ok(champs.some(c => m.includes(c + ': ')) || m.includes('m.x - o.x'), m); }      // sauf l'explosion d'un squelette, qui n'est à personne
});

test('chaque arène du jeu a ses sons et son écho', () => {
  for (const e of chargerDonnees().episodes.episodes) { const g = ARENES[e.arene]; assert.ok(BRUITAGES[g] && SALLES[g] && REGLAGES.echo[g] > 0, e.arene); }
  for (const s of Object.values(SALLES)) for (const v of salle(hasard(1), s)) assert.ok(v.every(Number.isFinite));
});
