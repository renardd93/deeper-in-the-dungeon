// Charge les fichiers JSON de /data (stats, pouvoirs, épisodes, choix de level up, niveau de jeu des bots).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { indexerDonnees } from '../shared/stats.js';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');

export function chargerDonnees() {
  const lire = f => JSON.parse(readFileSync(join(RACINE, 'data', f + '.json'), 'utf8'));
  return indexerDonnees({
    personnages: lire('personnages'), pouvoirs: lire('pouvoirs'), episodes: lire('episodes'), levelup: lire('levelup'), bots: lire('bots'),
  });
}
