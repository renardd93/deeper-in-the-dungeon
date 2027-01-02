// Joue une partie entière avec quatre bots (un de chaque personnage) et note tout ce qui s'y passe, sans rien changer aux règles.
// La partie suit le vrai déroulé : une récompense au lancement, puis une par épisode gagné ; un groupe vaincu recommence le même épisode.
//
// Rien à tenir à jour quand le jeu change : les PV sont suivis un par un, et l'origine d'un coup est lue dans la pile d'appels
// (fichier et fonction du serveur qui l'a porté). causes.mjs leur donne un nom ; une attaque nouvelle garde celui de sa fonction.

import { Partie } from '../../server/partie.js';
import { DT } from '../../shared/arene.js';

/** Hasard à graine : la même graine et les mêmes règles donnent exactement la même partie */
export const hasard = s => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const COMBAT = new Set(['entree', 'boss']);
const RELAIS = new Set(['blesserJoueur', 'tomber', 'perir', 'drainer']);      // fonctions communes : on remonte jusqu'à l'attaque elle-même
Error.stackTraceLimit = 14;

/** L'attaque à l'origine du coup en cours : 'fichier/fonction' */
function origine() {
  for (const l of new Error().stack.split('\n').slice(1)) {
    const m = /at (?:async )?(?:new )?([\w$.<>]+)(?: \[as [\w$]+\])? \(.*\/server\/(\w+)\.js:/.exec(l);
    if (!m) continue;
    const fn = m[1].split('.').pop();
    if (!RELAIS.has(fn) && fn !== '<anonymous>') return m[2] + '/' + fn;
  }
  return 'inconnu';
}

const feuille = () => ({ perdus: 0, amis: 0, soins: 0, chutes: 0, releves: 0, morts: 0, surLeCoup: 0, degats: 0, parades: 0, pouvoirs: 0 });
const plus = (o, k, v) => { o[k] = (o[k] || 0) + v; };

/**
 * @param d       données du jeu (chargerDonnees)
 * @param graine  numéro de la partie
 * @param o       { essais : échecs acceptés sur un épisode avant d'abandonner la partie, minutes : durée au-delà de laquelle un combat est jugé bloqué, jusqua : dernier épisode joué }
 * @returns { graine, fini, episodes : [{ numero, temps, essais : [{ gagne, bloque, duree, boss (part de sa vie qui reste), joueurs : { perso : feuille }, causes, fatales }] }], choix }
 */
export function jouerPartie(d, graine, { essais = 15, minutes = 20, jusqua = d.episodes.episodes.length } = {}) {
  const P = new Partie(d, { episode: 1, alea: hasard(graine * 7919) }), persos = Object.keys(d.personnages);
  const partie = { graine, fini: false, episodes: [], choix: {} };
  let essai = null, auteur = null, ami = false, coup = null, gouffre = false;      // combat en cours ; qui frappe ; tir ami ; d'où part le coup ; mort sur le coup (vide, trou noir)
  const perso = id => P.joueurs.get(id)?.profil.perso;

  const enCombat = () => essai && COMBAT.has(P.phase);

  // ---------- joueurs : PV, chutes, morts ----------
  const suivreJoueur = j => {
    let hp = j.hp, etat = j.etat, tombe = -1, releve = false;
    const poserHp = v => {
      const avant = Math.max(0, hp), apres = Math.max(0, v), remis = releve;      // les PV rendus par une relève ne sont pas un soin
      hp = v; releve = false;
      if (!enCombat() || apres === avant) return;
      const f = essai.joueurs[j.profil.perso];
      if (apres > avant) { if (!remis) f.soins += apres - avant; return; }
      const d = avant - apres, o = origine(), deAmi = ami || o === 'partie/stepZones', cle = deAmi ? 'ami' : o + detail(j);
      f.perdus += d;
      if (deAmi) f.amis += d;
      plus(essai.causes, cle, d);
      if (apres === 0) plus(essai.fatales, cle, 1);
    };
    const poserEtat = v => {
      const avant = etat; etat = v;
      if (!enCombat() || v === avant) return;
      const f = essai.joueurs[j.profil.perso];
      if (avant === 'ok') { f.chutes++; tombe = P.tick; }
      if (v === 'mort') { f.morts++; if (tombe === P.tick) f.surLeCoup++; }      // personne n'a eu le temps de le relever
      else if (v === 'ok') { f.releves++; releve = true; }
    };
    Object.defineProperty(j, 'hp', { get: () => hp, set: poserHp, enumerable: true, configurable: true });
    Object.defineProperty(j, 'etat', { get: () => etat, set: poserEtat, enumerable: true, configurable: true });
  };
  // Ce qui distingue des attaques passées par la même fonction : le monstre, le projectile ou la zone d'où vient le coup, sinon ce que fait le boss
  const detail = j => {
    const b = P.boss, la = (o, x = coup.x, y = coup.y) => Math.abs(o.x - x) + Math.abs(o.y - y) < 0.01;
    if (gouffre) return ':mort';
    if (coup) {
      const o = P.mobs.find(m => la(m)) || P.traits.find(a => la(a, coup.x + a.vx * 0.05, coup.y + a.vy * 0.05)) || P.sorts.find(z => la(z)) || b?.freres?.find(f => la(f));
      if (o) return ':' + (o.frere !== undefined && b.scene ? b.scene.nom : o.q || (o.frere !== undefined ? o.st : o.k));
    } else {
      if (j.prise) return ':' + j.prise.par;
      const z = P.nappes.find(z => z.dps && z.vol <= 0 && Math.hypot(z.x - j.x, z.y - j.y) < z.r + j.r);
      if (z) return ':' + z.k + (z.mob ? ' mob' : '');
    }
    return !b ? '' : b.scene ? ':' + b.scene.nom : b.st ? ':' + b.st : '';
  };

  // ---------- dégâts infligés au boss ----------
  let gardien = null;      // boss qui surveille lui-même ses PV (l'Archiviste) : on compare avant et après chaque coup
  const noter = d => { if (!(d > 0) || !essai) return; const q = perso(auteur); if (q) essai.joueurs[q].degats += d; else essai.autres += d; };
  const suivreBoss = b => {
    gardien = null;
    for (const c of b.freres || [b]) {
      if (!Object.getOwnPropertyDescriptor(c, 'hp').configurable) { gardien = c; continue; }
      let hp = c.hp;
      const set = v => { const d = Math.max(0, hp) - Math.max(0, v); hp = v; noter(d); };
      Object.defineProperty(c, 'hp', { get: () => hp, set, enumerable: true, configurable: true });
    }
  };
  const autour = (nom, avant, apres) => { const f = P[nom]; P[nom] = function (...a) { avant(...a); const r = f.apply(this, a); return apres ? apres(r, ...a) : r; }; };
  autour('creerBoss', () => {}, r => { suivreBoss(P.boss); return r; });
  for (const nom of ['stepJoueurs', 'stepFleches', 'stepZones', 'stepBombes', 'stepBoss']) autour(nom, () => { auteur = null; }, r => { auteur = null; return r; });
  autour('toucheEnnemi', a => { auteur = a.own; });      // appelée avant chaque coup qui porte, de près comme de loin
  autour('source', id => { auteur = id; });
  autour('blesserTentacules', z => { auteur = z.own; });
  autour('sauter', () => { auteur = null; });
  autour('flammes', () => {}, (r, j) => r && { ...r, par: j.id });
  for (const nom of ['entamer', 'bruler']) {
    const f = P[nom];
    P[nom] = function (c, ...a) {
      if (nom === 'bruler' && c.feu) auteur = c.feu.par;
      if (c !== gardien) return f.call(this, c, ...a);
      const avant = Math.max(0, c.hp), r = f.call(this, c, ...a);
      noter(avant - Math.max(0, c.hp));
      return r;
    };
  }
  { const f = P.blesserJoueur; P.blesserJoueur = function (...a) { ami = !!a[4]; coup = { x: a[2], y: a[3] }; try { return f.apply(this, a); } finally { ami = false; coup = null; } }; }

  { const f = P.perir; P.perir = function (j) { gouffre = true; try { return f.call(this, j); } finally { gouffre = false; } }; }

  // ---------- déroulé ----------
  for (const q of persos) suivreJoueur(P.ajouterJoueur(q, q, { perso: q, niveau: 1, choix: [] }, true));
  let debut = 0, arrivee = 0, episode = null;
  const finir = (gagne, bloque = false) => {
    const b = P.boss, corps = b ? b.freres || [b] : [];
    for (const j of P.joueurs.values()) if (!gagne && j.etat !== 'mort') essai.joueurs[j.profil.perso].morts++;      // à terre quand le groupe est vaincu : personne ne le relèvera
    Object.assign(essai, { gagne, bloque, duree: P.temps - debut, boss: gagne ? 0 : corps.length ? corps.reduce((n, c) => n + Math.max(0, c.hp), 0) / corps.reduce((n, c) => n + c.max, 0) : 1 });
    episode.essais.push(essai); episode.temps = P.temps - arrivee; essai = null;
  };
  while (true) {
    P.step(DT);
    if (!essai && P.phase === 'entree') {
      if (episode?.numero !== P.episode) { arrivee = P.temps; partie.episodes.push(episode = { numero: P.episode, niveau: 1 + P.joueurs.get(persos[0]).profil.choix.length, temps: 0, essais: [] }); }
      debut = P.temps;
      essai = { joueurs: Object.fromEntries(persos.map(q => [q, feuille()])), causes: {}, fatales: {}, autres: 0 };
    }
    if (essai) for (const e of P.ev) {
      const f = essai.joueurs[perso(e.id)];
      if (f && e.k === 'parfait') f.parades++;
      else if (f && e.k === 'pouvoir') f.pouvoirs++;
    }
    P.ev.length = 0;
    if (!essai) continue;
    if (P.phase === 'victoire') { finir(true); if (P.episode === jusqua) { partie.fini = true; break; } }
    else if (P.phase === 'echec') { finir(false); if (episode.essais.length >= essais) break; }
    else if (P.temps - debut > minutes * 60) { finir(false, true); break; }
  }
  for (const j of P.joueurs.values()) partie.choix[j.profil.perso] = j.profil.choix;
  return partie;
}
