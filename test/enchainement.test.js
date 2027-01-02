// Passage d'un épisode au suivant : rien de ce qui appartient à une salle (eau, puits, pièges, astres) ne doit gêner la suivante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { DT } from '../shared/arene.js';

const d = chargerDonnees();
const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const jusqua = (P, cond, secondes) => { for (let i = 0; i < secondes * 30 && !cond(); i++) { P.step(DT); P.instantane(); P.ev.length = 0; } return cond(); };

for (const { numero, nom } of d.episodes.episodes) test(`${nom} : après la victoire, le groupe arrive à l'épisode suivant`, () => {
  const P = new Partie(d, { episode: numero, alea: hasard(numero) });
  for (const perso of Object.keys(d.personnages)) P.ajouterJoueur(perso, perso, { perso, niveau: 1, choix: [] }, true);
  assert.ok(jusqua(P, () => P.phase === 'entree', 1));
  if (P.puits) P.brisees = 3;      // niveau 7 : la porte du couloir est franchie
  assert.ok(jusqua(P, () => P.phase === 'boss', 10), 'le boss entre');
  P.tuerBoss();
  assert.ok(jusqua(P, () => P.episode === numero + 1, 10), 'l\'épisode suivant est annoncé');
  assert.ok(jusqua(P, () => P.phase === 'boss' || P.phase === 'entree' && P.temps > 15, 20), 'le combat suivant commence');
});
