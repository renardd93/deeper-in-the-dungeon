// Résume un lot de parties, épisode par épisode, et le compare à un autre.
import { nommer } from './causes.mjs';

/** Ce qui est gardé d'une partie dans le fichier du lot : tout est additionné par épisode, sauf la liste des combats */
export function condenser(partie) {
  const ent = v => Math.round(v), ajouter = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  return {
    graine: partie.graine, fini: partie.fini, erreur: partie.erreur, choix: partie.choix,
    episodes: partie.episodes.map(e => {
      const joueurs = {}, causes = {}, fatales = {}; let autres = 0;
      for (const q of e.essais) {
        for (const [p, f] of Object.entries(q.joueurs)) for (const [k, v] of Object.entries(f)) ajouter(joueurs[p] ||= {}, k, v);
        for (const [k, v] of Object.entries(q.causes)) ajouter(causes, nommer(k), v);
        for (const [k, v] of Object.entries(q.fatales)) ajouter(fatales, nommer(k), v);
        autres += q.autres;
      }
      for (const f of Object.values(joueurs)) for (const k in f) f[k] = ent(f[k]);
      for (const k in causes) causes[k] = ent(causes[k]);
      return { numero: e.numero, niveau: e.niveau, temps: ent(e.temps), combats: e.essais.map(q => [q.bloque ? 'bloqué' : q.gagne ? 'gagné' : 'perdu', ent(q.duree), ent(q.boss * 100)]), joueurs, causes, fatales, autres: ent(autres) };
    }),
  };
}

// Moyenne, et erreur type : la vraie moyenne se trouve presque toujours à moins de deux erreurs types
function moyenne(l) {
  const n = l.length; if (!n) return { m: null, e: 0, n };
  const m = l.reduce((a, b) => a + b, 0) / n;
  return { m, e: n > 1 ? Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n) : 0, n };
}
const somme = (e, k) => Object.values(e.joueurs).reduce((n, f) => n + f[k], 0);
const gagne = e => e.combats.at(-1)[0] === 'gagné';

/** Les mesures d'un épisode dans une partie ; une mesure absente (null) ne compte pas dans la moyenne */
export const MESURES = {
  premier: e => (e.combats[0][0] === 'gagné' ? 100 : 0),
  combats: e => e.combats.length,
  morts: e => somme(e, 'morts'),
  chutes: e => somme(e, 'chutes'),
  releves: e => somme(e, 'releves'),
  temps: e => e.temps,
  victoire: e => (gagne(e) ? e.combats.at(-1)[1] : null),
  perdus: e => somme(e, 'perdus'),
  intensite: e => somme(e, 'perdus') / e.combats.reduce((n, c) => n + c[1], 0) * 60,
  amis: e => somme(e, 'amis'),
  soins: e => somme(e, 'soins'),
  parades: e => somme(e, 'parades'),
};

export function resumer(lot) {
  const persos = Object.keys(lot.reglages.personnages), episodes = [];
  for (const { numero, nom, boss } of lot.reglages.episodes.episodes) {
    const l = lot.parties.map(p => p.episodes[numero - 1]).filter(Boolean);
    if (!l.length) continue;
    const mesures = Object.fromEntries(Object.entries(MESURES).map(([k, f]) => [k, moyenne(l.map(f).filter(v => v !== null))]));
    const total = {}, fatales = {}; let perdus = 0;
    for (const e of l) { for (const [k, v] of Object.entries(e.causes)) { total[k] = (total[k] || 0) + v; perdus += v; } for (const [k, v] of Object.entries(e.fatales)) fatales[k] = (fatales[k] || 0) + v; }
    const causes = Object.entries(total).sort((a, b) => b[1] - a[1]).map(([nom, v]) => ({ nom, pv: v / l.length, part: v / perdus * 100, chutes: (fatales[nom] || 0) / l.length }));
    const joueurs = Object.fromEntries(persos.map(p => [p, {
      perdus: moyenne(l.map(e => e.joueurs[p].perdus)), morts: moyenne(l.map(e => e.joueurs[p].morts)), chutes: moyenne(l.map(e => e.joueurs[p].chutes)),
      degats: moyenne(l.map(e => e.joueurs[p].degats / (somme(e, 'degats') + e.autres || 1) * 100)),
    }]));
    const echecs = l.flatMap(e => e.combats.filter(c => c[0] !== 'gagné'));
    episodes.push({ numero, nom, id: boss.id, boss: boss.nom, n: l.length, niveau: l[0].niveau, mesures, causes, joueurs, maxCombats: Math.max(...l.map(e => e.combats.length)), reste: moyenne(echecs.map(c => c[2])), bloques: echecs.filter(c => c[0] === 'bloqué').length });
  }
  const finies = lot.parties.filter(p => p.fini), entiere = f => moyenne(finies.map(p => p.episodes.reduce((n, e) => n + f(e), 0)));
  return { parties: lot.parties.length, finies: finies.length, erreurs: lot.parties.filter(p => p.erreur), persos, episodes,
    partie: Object.fromEntries(['combats', 'morts', 'chutes', 'temps', 'perdus', 'amis'].map(k => [k, entiere(MESURES[k])])) };
}

/** Différence entre deux moyennes, et si elle est trop grande pour venir du hasard des parties (moins d'une chance sur cent) */
export function ecart(a, b) {
  if (!a || !b || a.m === null || b.m === null) return null;
  const d = a.m - b.m, e = Math.hypot(a.e, b.e);
  return { d, net: Math.abs(d) > 2.6 * e && Math.abs(d) > 1e-9 };
}

/** Réglages de data/*.json qui ne sont plus les mêmes : [chemin, avant, après] */
export function changements(avant, apres, chemin = '') {
  if (JSON.stringify(avant) === JSON.stringify(apres)) return [];
  const objet = o => o && typeof o === 'object';
  // Une liste se compare par nom, pas par rang : déplacer un épisode ne change pas tous les autres
  const nommee = l => Array.isArray(l) && l.length && l.every(o => o?.id || o?.nom) && new Set(l.map(o => o.id || o.nom)).size === l.length;
  if (nommee(avant) && nommee(apres)) [avant, apres] = [avant, apres].map(l => Object.fromEntries(l.map(o => [o.id || o.nom, o])));
  if (!objet(avant) || !objet(apres) || Array.isArray(avant) && avant.every(v => !objet(v))) return [[chemin, avant, apres]];
  const nom = (o, k) => (Array.isArray(o) ? o[k]?.id || o[k]?.nom || k : k);
  return [...new Set([...Object.keys(avant), ...Object.keys(apres)])].flatMap(k => changements(avant[k], apres[k], chemin + (chemin && ' › ') + nom(Array.isArray(avant) && avant[k] ? avant : apres, k)));
}
