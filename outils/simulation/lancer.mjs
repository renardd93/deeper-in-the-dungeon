// Simule des parties entières à quatre (un bot de chaque personnage, du niveau 1 à la fin du jeu) et en tire des statistiques par épisode.
//
//   npm run simulation                              60 parties, comparées au dernier lot enregistré
//   npm run simulation -- 200 "gardien plus lent"   200 parties, avec un nom pour s'y retrouver
//   npm run simulation -- --avec reference          comparées au lot dont le nom contient « reference »
//   npm run simulation -- --vifs                    bots aux réflexes plus rapides : ce qui vient de leur lenteur s'efface
//
// Chaque lot laisse deux fichiers dans outils/simulation/resultats : un .html à ouvrir, et un .json pour les comparaisons suivantes.
// Rien n'est changé aux règles, et un serveur déjà lancé n'est pas touché : on peut s'en servir pendant que le jeu tourne.
import './rapide.mjs';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { RACINE } from '../../server/donnees.js';
import { jouerLot, donneesDe } from './lot.mjs';
import { condenser, resumer, ecart, changements } from './resume.mjs';
import { ecrireRapport, duree, nombre } from './rapport.mjs';

const args = process.argv.slice(2), option = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 1).length; }, valeur = n => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const avec = valeur('--avec'), vifs = !!option('--vifs'), total = Math.max(2, Number(args.find(a => /^\d+$/.test(a))) || 60), nom = args.find(a => !/^\d+$/.test(a)) || '';
const DOSSIER = join(RACINE, 'outils', 'simulation', 'resultats');
mkdirSync(DOSSIER, { recursive: true });

const sansAccents = s => s.normalize('NFD').replace(/[^\w -]/g, '').toLowerCase().trim().replace(/\s+/g, '-');
const deuxChiffres = n => String(n).padStart(2, '0'), t = new Date();
const quand = `${t.getFullYear()}-${deuxChiffres(t.getMonth() + 1)}-${deuxChiffres(t.getDate())}_${deuxChiffres(t.getHours())}h${deuxChiffres(t.getMinutes())}`;
const fichier = [quand, sansAccents(nom), vifs && 'bots-vifs'].filter(Boolean).join('_');
const empreinte = () => { const h = createHash('sha1'); for (const d of ['server', 'shared']) for (const f of readdirSync(join(RACINE, d)).filter(f => f.endsWith('.js')).sort()) h.update(f).update(readFileSync(join(RACINE, d, f), 'utf8').replace(/\r\n/g, '\n')); return h.digest('hex').slice(0, 10); };

// Le lot auquel comparer : le dernier enregistré avec les mêmes bots, ou celui dont on donne le nom
const anciens = readdirSync(DOSSIER).filter(f => f.endsWith('.json')).sort().reverse();
let ancien = null;
for (const f of anciens) {
  if (avec && !f.includes(sansAccents(avec))) continue;
  const l = JSON.parse(readFileSync(join(DOSSIER, f), 'utf8'));
  if (avec || l.vifs === vifs) { ancien = l; break; }
}
if (avec && !ancien) { console.error(`Aucun lot ne contient « ${avec} ». Lots enregistrés :\n` + anciens.map(f => '  ' + f).join('\n')); process.exit(1); }

const debut = performance.now(), { objetsParId, ...reglages } = donneesDe(vifs);
const montrer = n => process.stdout.isTTY ? process.stdout.write(`\r${n} parties sur ${total} (${duree((performance.now() - debut) / 1000)})   `) : n % 20 === 0 && console.log(`${n} parties sur ${total}`);
console.log(`${total} parties à quatre, du niveau 1 au niveau ${reglages.episodes.episodes.length}…`);
const parties = (await jouerLot(total, vifs, montrer)).map(condenser);
const lot = { nom, fichier, date: t.toISOString(), vifs, code: empreinte(), reglages, parties };
writeFileSync(join(DOSSIER, fichier + '.json'), JSON.stringify(lot));

const R = resumer(lot), A = ancien && resumer(ancien);
const compare = ancien && { nom: ancien.nom || ancien.fichier, date: ancien.date, parties: A.parties, vifs: ancien.vifs, resume: A, reglages: changements(ancien.reglages, reglages), code: ancien.code !== lot.code };
writeFileSync(join(DOSSIER, fichier + '.html'), ecrireRapport(lot, R, compare));

// ---------- résumé dans le terminal ----------
const fleche = (m, e, k, f) => { const d = A && ecart(m[k], A.episodes.find(q => q.numero === e.numero)?.mesures[k]); return f(m[k].m ?? 0) + (d?.net ? ` (${d.d > 0 ? '+' : '-'}${f(Math.abs(d.d))})` : ''); };
console.log(`\n${R.finies} parties finies sur ${R.parties}, en ${duree((performance.now() - debut) / 1000)}. Moyennes par partie, toutes tentatives comprises :\n`);
console.table(Object.fromEntries(R.episodes.map(e => [`${e.numero}. ${e.boss}`, {
  'réussi du 1er coup': fleche(e.mesures, e, 'premier', v => Math.round(v) + ' %'), tentatives: fleche(e.mesures, e, 'combats', nombre), morts: fleche(e.mesures, e, 'morts', nombre), 'temps de jeu': fleche(e.mesures, e, 'temps', duree),
  'PV perdus': fleche(e.mesures, e, 'perdus', v => String(Math.round(v))), 'première cause': e.causes[0] ? `${e.causes[0].nom} (${Math.round(e.causes[0].part)} %)` : '' }])));
if (compare) console.log(`Entre parenthèses : écart avec « ${compare.nom} », seulement quand il est trop grand pour venir du hasard. Réglages changés : ${compare.reglages.length}${compare.code ? ', et le code du jeu aussi' : ''}.`);
for (const p of R.erreurs) console.log(`\nLe jeu a planté (partie ${p.graine}) :\n${p.erreur}`);
console.log(`\nRapport à ouvrir : ${join(DOSSIER, fichier + '.html')}`);
process.exit(R.erreurs.length ? 1 : 0);
