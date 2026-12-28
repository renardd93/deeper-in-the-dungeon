// Salons : création avec un code d'invitation, arrivée/départ des joueurs, lancement de la partie
// et boucle à tick fixe qui diffuse l'état à chaque joueur. L'hôte peut compléter le groupe avec des bots : ils ont leur place
// dans le salon (bot: true), sans connexion.

import { Partie } from './partie.js';
import { rattraper } from './bots.js';
import { DT } from '../shared/arene.js';

const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DELAI_VIDE = 60_000;       // un salon vide est supprimé après 60 s
const DELAI_RECONNEXION = 30_000; // une place reste réservée 30 s après une déconnexion

function nettoyerProfil(p, donnees) {
  const persos = donnees.personnages;
  const q = p && typeof p === 'object' ? p : {};
  const perso = Object.hasOwn(persos, q.perso) ? q.perso : 'archer';
  const permis = id => { const o = donnees.objetsParId[id]; return o && (!o.perso || o.perso === perso); };
  const choix = Array.isArray(q.choix) ? q.choix.filter(permis).slice(0, 200) : [];
  const base = persos[perso].pouvoirs;
  const pouvoirs = [...base];
  for (const id of choix) { const o = donnees.objetsParId[id]; if (o.pouvoir && !pouvoirs.includes(o.pouvoir)) pouvoirs.push(o.pouvoir); }
  return {
    id: typeof q.id === 'string' ? q.id.slice(0, 40) : null,
    nom: (typeof q.nom === 'string' && q.nom.trim() ? q.nom.trim() : 'Aventurier').slice(0, 16),
    perso, choix, pouvoirs: pouvoirs.slice(0, persos[perso].maxPouvoirs),
    niveau: 1 + choix.length, episode: Math.max(1, Math.min(99, q.episode | 0 || 1)),
  };
}

export class Salons {
  constructor(donnees) {
    this.d = donnees;
    this.salons = new Map();
    this.max = donnees.episodes.regles.joueursMax;
    // Un minuteur n'est pas régulier (sous Windows, un délai de 33 ms en dure souvent 47) : on compte le temps réellement
    // écoulé, sinon toute la partie tournerait au ralenti
    this.avant = performance.now(); this.accu = 0;
    this.boucle = setInterval(() => this.avancer(performance.now()), 10);
    this.boucle.unref?.();
  }

  arreter() { clearInterval(this.boucle); }

  nouveauCode() {
    let c;
    do c = Array.from({ length: 5 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join('');
    while (this.salons.has(c));
    return c;
  }

  // ---------- messages des clients ----------
  connexion(ws) {
    const client = { ws, salon: null, id: null };
    ws.on('message', brut => {
      let m;
      try { m = JSON.parse(brut); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      try { this.message(client, m); } catch (e) { console.error('message', m.t, e); }
    });
    ws.on('close', () => this.deconnexion(client));
  }

  envoyer(ws, m) { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }

  message(c, m) {
    switch (m.t) {
      case 'ping': return this.envoyer(c.ws, { t: 'pong', c: m.c });
      case 'creer': {
        if (c.salon) return;
        const code = this.nouveauCode();
        const s = { code, hote: null, joueurs: new Map(), partie: null, vide: 0 };
        this.salons.set(code, s);
        return this.entrer(c, s, m.profil);
      }
      case 'rejoindre': {
        if (c.salon) return;
        const s = this.salons.get(String(m.code || '').toUpperCase().trim());
        if (!s) return this.envoyer(c.ws, { t: 'erreur', m: 'Salon introuvable. Vérifie le code.' });
        return this.entrer(c, s, m.profil);
      }
    }
    const s = c.salon;
    if (!s) return;
    const j = s.joueurs.get(c.id);
    switch (m.t) {
      case 'in': if (s.partie) s.partie.entree(c.id, m); break;
      case 'pret': j.pret = !!m.v; this.diffuserSalon(s); break;
      // Changement de personnage dans le salon, avant le lancement
      case 'perso':
        if (s.partie) return;
        j.profil = { ...nettoyerProfil(m.profil, this.d), id: j.id, nom: j.nom };
        this.diffuserSalon(s);
        break;
      // Bots alliés : l'hôte les ajoute, change leur personnage ou les retire avant le lancement
      case 'ajouterBot': case 'persoBot': case 'retirerBot': {
        if (s.partie || s.hote !== c.id) return;
        const b = s.joueurs.get(m.id);
        if (m.t === 'ajouterBot') this.ajouterBot(s, m.perso);
        else if (!b?.bot) return;
        else if (m.t === 'retirerBot') s.joueurs.delete(b.id);
        else if (Object.hasOwn(this.d.personnages, m.perso) && m.perso !== b.profil.perso) this.habillerBot(s, b, m.perso);
        this.diffuserSalon(s);
        break;
      }
      case 'lancer':
        if (s.hote !== c.id || s.partie) return;
        if (![...s.joueurs.values()].every(o => o.pret || o.id === s.hote)) return this.envoyer(c.ws, { t: 'erreur', m: 'Tout le monde doit être prêt.' });
        this.lancer(s);
        break;
      case 'choix': if (s.partie && s.partie.choisir(c.id, m.id)) this.diffuserSalon(s); break;
      case 'relance': s.partie?.relancer(c.id); break;
      case 'quitter': this.quitter(c); break;
      case 'salon': this.diffuserSalon(s); break;
    }
  }

  /** Sans personnage demandé, le bot prend le premier qui manque au groupe */
  ajouterBot(s, perso) {
    if (s.joueurs.size >= this.max) return;
    const persos = Object.keys(this.d.personnages), pris = [...s.joueurs.values()].map(j => j.profil.perso);
    if (!persos.includes(perso)) perso = persos.find(p => !pris.includes(p)) || persos[0];
    const b = { id: 'bot-' + Math.random().toString(36).slice(2, 10), nom: '', profil: null, bot: true, pret: true, connecte: true, ws: null, depart: 0 };
    this.habillerBot(s, b, perso);
    s.joueurs.set(b.id, b);
  }

  habillerBot(s, b, perso) {
    const pris = [...s.joueurs.values()].filter(j => j !== b).map(j => j.nom), noms = this.d.bots.noms[perso] || [];
    b.nom = noms.find(n => !pris.includes(n)) || 'Bot';
    b.profil = { ...nettoyerProfil({ perso }, this.d), id: b.id, nom: b.nom };
  }

  // Le bot qui laisse sa place à un joueur : en combat, plutôt un bot debout, pour que l'arrivant joue tout de suite
  botARemplacer(s) {
    const bots = [...s.joueurs.values()].filter(j => j.bot).reverse(), etat = b => s.partie?.joueurs.get(b.id)?.etat;
    return bots.find(b => etat(b) === 'ok') || bots.find(b => etat(b) === 'aterre') || bots[0];
  }

  entrer(c, s, profilBrut) {
    const profil = nettoyerProfil(profilBrut, this.d);
    // Reconnexion : même identifiant de profil qu'un joueur encore réservé dans le salon
    let j = profil.id && s.joueurs.get(profil.id);
    if (j && j.connecte) return this.envoyer(c.ws, { t: 'erreur', m: 'Tu es déjà dans ce salon (autre onglet ?).' });
    if (!j) {
      const bot = s.joueurs.size >= this.max ? this.botARemplacer(s) : null;
      if (s.joueurs.size >= this.max && !bot) return this.envoyer(c.ws, { t: 'erreur', m: `Salon complet (${this.max} joueurs max).` });
      const id = profil.id || 'j' + Math.random().toString(36).slice(2, 10);
      profil.id = id;
      j = { id, nom: profil.nom, profil, pret: false, connecte: true, ws: c.ws, depart: 0 };
      if (bot) s.joueurs.delete(bot.id);
      s.joueurs.set(id, j);
      if (s.partie && bot) s.partie.remplacerBot(bot.id, id, j.nom, profil);
      else if (s.partie) s.partie.ajouterJoueur(id, j.nom, profil);
    } else {
      j.connecte = true; j.ws = c.ws; j.depart = 0;
    }
    if (!s.hote || !s.joueurs.get(s.hote)?.connecte) s.hote = j.id;
    c.salon = s; c.id = j.id; s.vide = 0;
    this.envoyer(c.ws, { t: 'bienvenue', code: s.code, id: j.id, profil: j.profil, persos: Object.keys(this.d.personnages) });
    if (s.partie) this.envoyer(c.ws, { t: 'debut', ep: s.partie.episode });
    this.diffuserSalon(s);
  }

  quitter(c) {
    const s = c.salon;
    if (!s) return;
    s.joueurs.delete(c.id);
    s.partie?.retirerJoueur(c.id);
    c.salon = null;
    this.apresDepart(s);
  }

  deconnexion(c) {
    const s = c.salon;
    if (!s) return;
    const j = s.joueurs.get(c.id);
    if (j && j.ws === c.ws) {
      if (s.partie) { j.connecte = false; j.ws = null; j.depart = Date.now(); }
      else s.joueurs.delete(c.id);
    }
    c.salon = null;
    this.apresDepart(s);
  }

  apresDepart(s) {
    const presents = [...s.joueurs.values()].filter(j => j.connecte && !j.bot);
    if (!presents.length) { s.vide = s.vide || Date.now(); return; }
    if (!s.joueurs.get(s.hote)?.connecte) s.hote = presents[0].id;
    this.diffuserSalon(s);
  }

  lancer(s) {
    const hote = s.joueurs.get(s.hote);
    s.partie = new Partie(this.d, {
      episode: hote.profil.episode || 1,
      surProfil: (id, profil) => { const j = s.joueurs.get(id); if (j) this.envoyer(j.ws, { t: 'profil', profil }); },
    });
    // Un bot arrive avec autant de récompenses que l'hôte
    for (const j of s.joueurs.values()) {
      const p = s.partie.ajouterJoueur(j.id, j.nom, j.profil, !!j.bot);
      if (j.bot) rattraper(s.partie, p, hote.profil.choix.length);
    }
    for (const j of s.joueurs.values()) this.envoyer(j.ws, { t: 'debut', ep: s.partie.episode });
    this.diffuserSalon(s);
  }

  diffuserSalon(s) {
    const m = JSON.stringify({
      t: 'salon', code: s.code, hote: s.hote, enJeu: !!s.partie, max: this.max, bots: true,
      joueurs: [...s.joueurs.values()].map(j => ({
        id: j.id, nom: j.nom, pret: j.pret, connecte: j.connecte, perso: j.profil.perso, bot: j.bot,
        niveau: (j.bot && !s.partie ? s.joueurs.get(s.hote)?.profil.niveau : j.profil.niveau) || 1,
      })),
    });
    for (const j of s.joueurs.values()) this.envoyer(j.ws, m);
  }

  // ---------- boucle de jeu ----------
  avancer(t) {
    this.accu = Math.min(this.accu + (t - this.avant) / 1000, 5 * DT);      // après un long blocage, on ne rattrape pas tout
    this.avant = t;
    const pas = Math.floor(this.accu / DT + 1e-9);
    if (pas < 1) return;
    this.accu -= pas * DT;
    this.tick(pas);
  }

  tick(pas) {
    const maintenant = Date.now();
    for (const [code, s] of this.salons) {
      if (s.vide && maintenant - s.vide > DELAI_VIDE) { this.salons.delete(code); continue; }
      for (const j of [...s.joueurs.values()]) {
        if (!j.connecte && j.depart && maintenant - j.depart > DELAI_RECONNEXION) {
          s.joueurs.delete(j.id); s.partie?.retirerJoueur(j.id); this.apresDepart(s);
        }
      }
      const P = s.partie;
      if (!P || s.vide) continue;
      for (let i = 0; i < pas; i++) P.step(DT);
      // Diffusion : l'état commun est sérialisé une seule fois, la partie propre à chacun est ajoutée
      const commun = JSON.stringify(P.instantane()).slice(1, -1);
      const ev = JSON.stringify(P.ev);
      P.ev.length = 0;
      for (const j of s.joueurs.values()) {
        if (!j.ws) continue;
        this.envoyer(j.ws, `{"t":"s",${commun},"ev":${ev},"moi":${JSON.stringify(P.perso(j.id))}}`);
      }
    }
  }

  stats() { return { salons: this.salons.size, joueurs: [...this.salons.values()].reduce((n, s) => n + [...s.joueurs.values()].filter(j => !j.bot).length, 0) }; }
}
