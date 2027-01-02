// Tests du simulateur de parties (outils/simulation) : mesures exactes, même graine même partie, résumé et comparaison de deux lots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { jouerPartie } from '../outils/simulation/mesure.mjs';
import { condenser, resumer, ecart, changements } from '../outils/simulation/resume.mjs';
import { ecrireRapport } from '../outils/simulation/rapport.mjs';

const d = chargerDonnees(), { objetsParId, ...reglages } = d;
const jouer = graine => jouerPartie(d, graine, { jusqua: 2 });
const parties = [1, 2].map(jouer), proche = (a, b, quoi) => assert.ok(Math.abs(a - b) < 0.01, `${quoi} : ${a} et ${b}`);

test('la même graine rejoue exactement la même partie', () => { assert.deepEqual(jouer(1), parties[0]); });

test('chacun progresse d\'une récompense par épisode gagné, et pas après une défaite', () => {
  for (const p of parties) {
    assert.ok(p.fini); assert.deepEqual(p.episodes.map(e => [e.numero, e.niveau]), [[1, 2], [2, 3]]);
    for (const c of Object.values(p.choix)) assert.equal(c.length, 2);
    for (const e of p.episodes) assert.deepEqual(e.essais.map(q => q.gagne), e.essais.map((_, i) => i === e.essais.length - 1));
  }
});

test('chaque PV perdu a une origine connue, chaque point de dégâts au boss un auteur', () => {
  for (const p of parties) for (const e of p.episodes) for (const q of e.essais) {
    const l = Object.values(q.joueurs), total = k => l.reduce((n, f) => n + f[k], 0), n = l.length - 1, b = d.episodes.episodes[e.numero - 1].boss;
    proche(total('perdus'), Object.values(q.causes).reduce((a, v) => a + v, 0), 'PV perdus');
    proche(total('degats') + q.autres, b.pv * (1 + b.pvParJoueurEnPlus * n) * (1 - q.boss), 'vie du boss');
    for (const f of l) assert.ok(f.morts + f.releves <= f.chutes + 1 && f.surLeCoup <= f.morts, JSON.stringify(f));
    if (!q.gagne) assert.equal(total('morts') >= l.length, true, 'un groupe vaincu compte une mort par joueur');
  }
  for (const p of parties.map(condenser)) for (const e of p.episodes) for (const nom of Object.keys(e.causes)) assert.ok(!nom.startsWith('Autre'), nom);
});

test('un lot comparé à lui-même ne montre aucun écart ; un réglage changé est signalé', () => {
  const lot = { nom: 'a <b>', date: new Date().toISOString(), vifs: false, reglages, parties: parties.map(condenser) }, R = resumer(lot);
  for (const e of R.episodes) for (const m of Object.values(e.mesures)) assert.ok(!ecart(m, m)?.net);
  assert.ok(ecart({ m: 10, e: 1 }, { m: 2, e: 1 }).net); assert.ok(!ecart({ m: 10, e: 3 }, { m: 8, e: 3 }).net);
  const apres = structuredClone(reglages); apres.episodes.monstres.gardien.charge.degats = 1;
  assert.deepEqual(changements(reglages, apres), [['episodes › monstres › gardien › charge › degats', reglages.episodes.monstres.gardien.charge.degats, 1]]);
  // Deux épisodes échangés : seuls leurs numéros changent, et chacun se compare toujours au même boss
  const ordre = structuredClone(reglages), E = ordre.episodes.episodes; [E[1], E[2]] = [E[2], E[1]]; E[1].numero = 2; E[2].numero = 3;
  assert.deepEqual(changements(reglages, ordre).map(([k, a, b]) => [k.split(' › ').at(-1), a, b]).sort((a, b) => a[1] - b[1]), [['numero', 2, 3], ['numero', 3, 2]]);
  const html = ecrireRapport(lot, R, { nom: 'avant', date: lot.date, parties: 2, resume: R, reglages: changements(reglages, apres), code: true });
  assert.ok(html.includes('a &#60;b&#62;') && !html.includes('NaN') && !html.includes('undefined'));
});
