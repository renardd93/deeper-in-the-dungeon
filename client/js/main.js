// Client : écrans (accueil, salon, level up), connexion WebSocket, entrées clavier/souris,
// prédiction du joueur local + réconciliation, interpolation des autres entités, HUD.

import { DT, bougerJoueur, demarrerCharge, areneDe, ARENES } from '/shared/arene.js';
import { creerRendu, COULEURS } from './rendu.js';
import { creerCompteur } from './fps.js';
import { creerSons, reglageSon } from './sons.js';
import { Tirs } from './tirs.js';
import { solY, eauY } from './crypte.js';

const $ = id => document.getElementById(id);
const DELAI_INTERP = 0.1; // on affiche les autres entités avec 100 ms de retard pour interpoler
const tirs = new Tirs(); let avance = 0;      // niveau 8 : tirs du boss, et avance de l'affichage sur l'horloge du serveur

// ---------- données de jeu (JSON partagé avec le serveur) ----------
const [levelup, pouvoirsJ, episodesJ, PERSOS] = await Promise.all(['levelup', 'pouvoirs', 'episodes', 'personnages'].map(f => fetch(`/data/${f}.json`).then(r => r.json())));
const OBJETS = Object.fromEntries(levelup.objets.map(o => [o.id, o]));
const POUVOIRS = pouvoirsJ.pouvoirs;
// Nom et description d'une récompense pour le personnage joué (« Fiole d'endurance » devient « Fiole de mana » pour le mage et le paladin)
const texteObjet = id => ({ ...OBJETS[id], ...OBJETS[id].pour?.[profil.perso] });
// Textes de l'épisode en cours, retrouvés par l'arène que le serveur annonce
const episodeDe = ar => episodesJ.episodes.find(e => e.arene === ar) || episodesJ.episodes[0];

// ---------- profil sauvegardé (progression entre les sessions) ----------
const CLE = 'deeper-profil';
let profil = (() => { try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch { return null; } })();
if (!profil || !profil.id) profil = { id: (crypto.randomUUID?.() || String(Math.random()).slice(2)), nom: '', perso: 'archer', choix: [], pouvoirs: [], niveau: 1, episode: 1 };
const ID_PROFIL = profil.id;
if (!PERSOS[profil.perso]) profil.perso = 'archer';
// Chaque personnage garde sa propre progression : celle du personnage choisi est au premier niveau du profil
// (comme dans les sauvegardes d'avant le barbare), celle des autres est rangée dans profil.persos.
const nouveau = () => ({ choix: [], pouvoirs: [], niveau: 1, episode: 1 });
function ranger() { const { choix, pouvoirs, niveau, episode } = profil; profil.persos = { ...profil.persos, [profil.perso]: { choix, pouvoirs, niveau, episode } }; }
function appliquerProfil(p) {
  if (p.perso !== profil.perso) ranger();      // retour dans une partie commencée avec l'autre personnage
  Object.assign(profil, p, { id: ID_PROFIL }); sauver();
}
function choisirPerso(perso) {
  if (perso === profil.perso || !PERSOS[perso]) return;
  ranger();
  Object.assign(profil, nouveau(), profil.persos[perso], { perso });
  if (episodeEssai > 0) profil.episode = episodeEssai;
  sauver(); afficherProgression();
}
// Essai en local : /?episode=2 démarre directement à cet épisode, sans rien enregistrer de la partie
const episodeEssai = ['localhost', '127.0.0.1'].includes(location.hostname) ? Number(new URLSearchParams(location.search).get('episode')) | 0 : 0;
if (episodeEssai > 0) profil.episode = episodeEssai;
const sauver = () => { if (episodeEssai > 0) return; ranger(); localStorage.setItem(CLE, JSON.stringify({ ...profil, id: ID_PROFIL })); };
// Identité envoyée au serveur : celle du profil, ou celle de l'onglet si un autre onglet joue déjà avec ce profil
const profilEnvoye = () => ({ ...profil, persos: undefined, id: sessionStorage.getItem('deeper-onglet') || ID_PROFIL });
sauver();

function afficherProgression() {
  const nb = (profil.choix || []).length;
  const nom = PERSOS[profil.perso].nom;
  $('progression').textContent = nb || profil.episode > 1
    ? `${nom} niveau ${profil.niveau || 1} · prochain épisode : ${profil.episode || 1} · ${nb} récompense${nb > 1 ? 's' : ''}`
    : `${nom} débutant · épisode 1`;
  for (const id of ['persos', 's-persos']) majPersos($(id));
}
// Choix du personnage (accueil et salon) : une carte par personnage, puis la description et les pouvoirs de celui qui est choisi
function majPersos(box) {
  if (!box.children.length) {
    for (const [id, p] of Object.entries(PERSOS)) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.perso = id;
      const n = document.createElement('span'); n.className = 'nom'; n.textContent = p.nom;
      const s = document.createElement('span'); s.className = 'pv'; s.textContent = `${p.stats.pvMax} PV`;
      b.append(n, s); b.title = p.description;
      b.onclick = () => { choisirPerso(id); if (etat.code) envoyer({ t: 'perso', profil: profilEnvoye() }); };
      box.append(b);
    }
    const d = document.createElement('p'); d.className = 'desc'; box.append(d);
    const t = document.createElement('p'); t.className = 'talents'; box.append(t);
  }
  for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.perso === profil.perso);
  const p = PERSOS[profil.perso], pa = pouvoirsJ.passifs[p.passif];
  box.querySelector('.desc').textContent = p.description;
  const t = box.querySelector('.talents'); t.innerHTML = '';
  for (const [nom, desc] of [[`${pa.nom} (passif)`, pa.description], ...p.pouvoirs.map(i => [POUVOIRS[i].nom, POUVOIRS[i].description])]) {
    const l = document.createElement('span'), g = document.createElement('b'); g.textContent = nom; l.append(g, ' : ' + desc); t.append(l);
  }
}
$('nom').value = profil.nom || '';
afficherProgression();
const params = new URLSearchParams(location.search);
if (params.get('salon')) $('code').value = params.get('salon').toUpperCase();

// ---------- état ----------
const etat = {
  moi: null, code: null, salon: null, ordre: [], enJeu: false,
  snaps: [], horloge: null, evs: [], dernier: null, perso: null,
  pred: null, enAttente: [], decal: { x: 0, y: 0 }, seq: 0, cdTir: 0, cdCharge: 0, ping: 0,
};

// ---------- réseau ----------
let ws = null, fileEnvoi = [];
function connecter() {
  return new Promise((ok, ko) => {
    if (ws && ws.readyState === 1) return ok();
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => { for (const m of fileEnvoi) ws.send(m); fileEnvoi = []; ok(); };
    ws.onerror = () => ko(new Error('Connexion impossible au serveur.'));
    ws.onclose = () => {
      if (etat.code) { erreur('Connexion perdue. Reconnexion…'); setTimeout(() => reconnecter(), 1500); }
    };
    ws.onmessage = e => recevoir(JSON.parse(e.data));
  });
}
function envoyer(m) { const s = JSON.stringify(m); if (ws && ws.readyState === 1) ws.send(s); else fileEnvoi.push(s); }
async function reconnecter() {
  const code = etat.code; if (!code) return;
  try { ws = null; await connecter(); if (etat.code === code) envoyer({ t: 'rejoindre', code, profil: profilEnvoye() }); } catch { setTimeout(reconnecter, 3000); }
}
setInterval(() => { if (ws && ws.readyState === 1) envoyer({ t: 'ping', c: performance.now() }); }, 2000);

function erreur(m) { $('erreur').textContent = m; $('s-erreur').textContent = m; }

function recevoir(m) {
  // Messages encore en route après un départ volontaire : ils ne doivent pas rouvrir la partie
  if (!etat.code && ['salon', 'debut', 's'].includes(m.t)) return;
  switch (m.t) {
    case 'pong': etat.ping = Math.round(performance.now() - m.c); $('ping').textContent = `${etat.ping} ms`; break;
    case 'erreur':
      // Deux onglets du même navigateur partagent le profil : le 2e prend une identité propre à l'onglet
      if (/déjà dans ce salon/.test(m.m) && !sessionStorage.getItem('deeper-onglet') && etat.derniereDemande) {
        sessionStorage.setItem('deeper-onglet', 'o' + Math.random().toString(36).slice(2, 10));
        return envoyer({ ...etat.derniereDemande, profil: profilEnvoye() });
      }
      erreur(m.m); break;
    case 'bienvenue':
      etat.moi = m.id; etat.code = m.code; erreur('');
      // Un serveur lancé avant l'ajout d'un personnage ne le connaît pas : on ne touche pas à la sauvegarde
      if (!(m.persos || ['archer']).includes(profil.perso)) { quitter(); return erreur('Redémarre le serveur du jeu pour pouvoir jouer ce personnage.'); }
      $('s-persos').hidden = !m.persos;
      for (const b of $('s-persos').querySelectorAll('button')) b.hidden = !m.persos?.includes(b.dataset.perso);
      appliquerProfil(m.profil); afficherProgression();
      history.replaceState(null, '', `?salon=${m.code}`);
      montrer('salon');
      break;
    case 'salon': majSalon(m); break;
    case 'debut': debutJeu(); break;
    case 'profil': appliquerProfil(m.profil); break;
    case 's': instantane(m); break;
  }
}

// ---------- écrans ----------
function montrer(e) {
  $('accueil').hidden = e !== 'accueil';
  $('salon').hidden = e !== 'salon';
  $('hud').hidden = e !== 'jeu';
  if (e !== 'jeu') $('niveau').hidden = true;
}

async function entrer(m) {
  profil.nom = $('nom').value.trim() || 'Aventurier'; sauver();
  etat.derniereDemande = m;
  try { await connecter(); envoyer({ ...m, profil: profilEnvoye() }); } catch (e) { erreur(e.message); }
}
$('creer').onclick = () => entrer({ t: 'creer' });
$('rejoindre').onclick = () => { const c = $('code').value.trim().toUpperCase(); if (c.length < 4) return erreur('Entre le code du salon.'); entrer({ t: 'rejoindre', code: c }); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('rejoindre').click(); });
$('reinit').onclick = () => {
  if (!confirm(`Effacer la progression de ton personnage (${PERSOS[profil.perso].nom}) ?`)) return;
  Object.assign(profil, nouveau()); sauver(); afficherProgression();
};
$('s-copier').onclick = async () => { try { await navigator.clipboard.writeText($('s-lien').value); $('s-copier').textContent = 'Copié !'; } catch { $('s-lien').select(); } setTimeout(() => ($('s-copier').textContent = 'Copier le lien'), 1500); };
$('s-pret').onclick = () => { const j = etat.salon?.joueurs.find(j => j.id === etat.moi); envoyer({ t: 'pret', v: !(j && j.pret) }); };
$('s-lancer').onclick = () => envoyer({ t: 'lancer' });
// Départ volontaire (salon ou partie) : la place est libérée tout de suite et on revient à l'accueil
function quitter() {
  fileEnvoi = [];
  if (ws && ws.readyState === 1) envoyer({ t: 'quitter' });
  Object.assign(etat, {
    code: null, salon: null, ordre: [], enJeu: false, snaps: [], horloge: null, evs: [],
    dernier: null, perso: null, pred: null, enAttente: [], decal: { x: 0, y: 0 },
  });
  lvAffiche = '';
  rendu.vider();
  for (const el of noms.values()) el.remove();
  noms.clear();
  fermerMenu(); erreur('');
  history.replaceState(null, '', '/'); afficherProgression(); montrer('accueil');
}
$('s-quitter').onclick = quitter;

// ---------- menu en jeu (Échap) ----------
// Le serveur continue de simuler la partie : le menu ne met rien en pause, il relâche seulement les commandes.
const menuOuvert = () => !$('menu').hidden;
function ouvrirMenu() {
  relacher();
  const seul = (etat.salon?.joueurs.length || 1) < 2;
  $('m-info').textContent = `La partie continue pendant ce menu${seul ? '' : ', tes alliés jouent toujours'}. Si tu quittes, tes récompenses sont conservées.`;
  $('niveau').inert = true;
  $('menu').hidden = false;
  $('m-reprendre').focus();
}
function fermerMenu() { $('menu').hidden = true; $('niveau').inert = false; }
function reprendre() { fermerMenu(); scene.focus({ preventScroll: true }); }
$('m-reprendre').onclick = reprendre;
$('m-quitter').onclick = quitter;

function majSalon(m) {
  etat.salon = m;
  // L'ordre d'arrivée fixe la couleur de chaque joueur ; un nouveau venu prend d'abord celle d'un joueur parti
  for (const j of m.joueurs) if (!etat.ordre.includes(j.id)) {
    const libre = etat.ordre.findIndex(id => !m.joueurs.some(o => o.id === id));
    etat.ordre[libre < 0 ? etat.ordre.length : libre] = j.id;
  }
  if (m.enJeu) { if (!etat.enJeu) debutJeu(); return; }
  $('s-code').textContent = m.code;
  $('s-lien').value = `${location.origin}/?salon=${m.code}`;
  const hote = m.hote === etat.moi, moi = m.joueurs.find(j => j.id === etat.moi);
  const ul = $('s-joueurs'), actif = document.activeElement?.dataset.cle; ul.innerHTML = '';
  for (const j of m.joueurs) {
    const li = document.createElement('li');
    if (j.bot) li.className = 'bot';
    li.style.setProperty('--c', '#' + COULEURS[etat.ordre.indexOf(j.id) % 4].toString(16).padStart(6, '0'));
    const n = document.createElement('span'); n.textContent = `${j.nom}${j.id === m.hote ? ' (hôte)' : ''}${j.id === etat.moi ? ' · toi' : ''} · ${PERSOS[j.perso]?.nom || 'Archer'} niv. ${j.niveau}`;
    const e = document.createElement('span'); e.className = 'etat' + (j.pret || j.id === m.hote ? ' ok' : '');
    e.textContent = j.id === m.hote ? 'hôte' : j.pret ? 'prêt' : 'pas prêt';
    if (j.bot) e.textContent = 'bot';
    li.append(n, e); ul.append(li);
    if (j.bot && hote) reglerBot(li, n, e, j);
  }
  if (actif) ul.querySelector(`[data-cle="${actif}"]`)?.focus();
  // Un serveur lancé avant l'ajout des bots ne les connaît pas : on ne les propose pas
  const plein = m.joueurs.length >= m.max;
  $('s-bot').hidden = !m.bots || !hote || plein;
  $('s-lancer').hidden = !hote; $('s-pret').hidden = hote;
  $('s-pret').textContent = moi && moi.pret ? 'Pas prêt' : 'Je suis prêt';
  const tous = m.joueurs.every(j => j.pret || j.id === m.hote);
  $('s-lancer').disabled = !tous;
  $('s-info').textContent = `${m.joueurs.length}/${m.max} joueurs · ${hote ? (tous ? 'Tu peux lancer.' : 'En attente des joueurs prêts.') : "L'hôte lance l'épisode."}${plein && m.joueurs.some(j => j.bot) ? " Un ami qui rejoint prend la place d'un bot." : ''}`;
}

// L'hôte choisit le personnage d'un bot et peut le retirer
function reglerBot(li, nom, etiquette, j) {
  nom.textContent = `${j.nom} · niv. ${j.niveau}`;
  const s = document.createElement('select'); s.dataset.cle = 'perso-' + j.id; s.setAttribute('aria-label', `Personnage de ${j.nom}`);
  for (const [id, p] of Object.entries(PERSOS)) s.append(new Option(p.nom, id, false, id === j.perso));
  s.onchange = () => envoyer({ t: 'persoBot', id: j.id, perso: s.value });
  const b = document.createElement('button'); b.type = 'button'; b.className = 'retirer'; b.textContent = 'Retirer'; b.setAttribute('aria-label', `Retirer ${j.nom}`);
  b.onclick = () => envoyer({ t: 'retirerBot', id: j.id });
  li.append(s, b, etiquette);
}
$('s-bot').onclick = () => envoyer({ t: 'ajouterBot' });

function debutJeu() {
  etat.enJeu = true; etat.snaps = []; etat.horloge = null; etat.evs = []; etat.pred = null; etat.enAttente = [];
  rendu.vider(); rendu.recentrer();
  montrer('jeu'); $('scene').focus({ preventScroll: true });
}

// ---------- level up ----------
let lvAffiche = '';
function majNiveau(lv, phase) {
  const ecran = $('niveau');
  if (phase !== 'niveau') { ecran.hidden = true; lvAffiche = ''; return; }
  ecran.hidden = false;
  $('n-titre').textContent = `Niveau ${(etat.perso?.niv || 1) + (lv ? 1 : 0)} · Épisode ${etat.dernier?.ep || 1}`;
  $('n-attente').hidden = !!lv;
  $('n-choix').hidden = !lv; $('n-relance').hidden = !lv;
  if (!lv) return;
  const cle = lv.c.join() + lv.r;
  if (cle === lvAffiche) return;
  lvAffiche = cle;
  const box = $('n-choix'); box.innerHTML = '';
  const TYPES = { equipement: 'Équipement', consommable: 'Consommable', augmentation: 'Augmentation' };
  for (const id of lv.c) {
    if (!OBJETS[id]) continue;
    const o = texteObjet(id);
    const b = document.createElement('button');
    const ty = document.createElement('span'); ty.className = 'type ' + o.type; ty.textContent = TYPES[o.type] + (o.sousType ? ` · ${o.sousType}` : '');
    const n = document.createElement('span'); n.className = 'nom'; n.textContent = o.nom;
    const d = document.createElement('span'); d.className = 'desc'; d.textContent = o.pouvoir ? POUVOIRS[o.pouvoir].description : o.description;
    b.append(ty, n, d);
    b.onclick = () => { envoyer({ t: 'choix', id }); box.querySelectorAll('button').forEach(x => (x.disabled = true)); };
    box.append(b);
  }
  $('n-relance').textContent = `Relancer (${lv.r})`;
  $('n-relance').disabled = lv.r <= 0;
}
$('n-relance').onclick = () => envoyer({ t: 'relance' });

// ---------- entrées ----------
const touches = {};
const souris = { x: -1, y: -1, bas: false };
const fronts = { fire: false, roll: false, pw: [false, false, false, false], use: -1 };
const TOUCHES_POUVOIRS = ['KeyQ', 'KeyE', 'KeyR', 'KeyC'];
const DEPL = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
let etiquettes = { KeyQ: 'A', KeyE: 'E', KeyR: 'R', KeyC: 'C', KeyF: 'F' };
navigator.keyboard?.getLayoutMap?.().then(map => {
  for (const k of Object.keys(etiquettes)) if (map.get(k)) etiquettes[k] = map.get(k).toUpperCase();
  TOUCHES_POUVOIRS.forEach((k, i) => document.querySelectorAll('.k-p' + i).forEach(e => (e.textContent = etiquettes[k])));
  document.querySelectorAll('.k-rel').forEach(e => (e.textContent = etiquettes.KeyF));
}).catch(() => {});

addEventListener('keydown', e => {
  if (!etat.enJeu || e.target.tagName === 'INPUT') return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) { if (menuOuvert()) reprendre(); else ouvrirMenu(); }
    return;
  }
  if (menuOuvert()) return;
  if (DEPL.includes(e.code) || TOUCHES_POUVOIRS.includes(e.code) || e.code === 'KeyF') e.preventDefault();
  if (e.repeat) return;
  touches[e.code] = true;
  if (e.code === 'Space') fronts.roll = true;
  const p = TOUCHES_POUVOIRS.indexOf(e.code); if (p >= 0) fronts.pw[p] = true;
  if (/^Digit[1-9]$/.test(e.code)) fronts.use = Number(e.code.slice(5)) - 1;
});
addEventListener('keyup', e => { touches[e.code] = false; });
function relacher() {
  for (const k in touches) touches[k] = false;
  souris.bas = fronts.fire = fronts.roll = false; fronts.pw.fill(false); fronts.use = -1;
}
addEventListener('blur', relacher);
const scene = $('scene');
const posSouris = e => { souris.x = e.clientX; souris.y = e.clientY; };
addEventListener('pointermove', e => { if (!menuOuvert()) posSouris(e); });
scene.addEventListener('pointerdown', e => { posSouris(e); scene.focus({ preventScroll: true }); if (e.button === 2) fronts.pw[0] = true; else if (e.button === 0) souris.bas = fronts.fire = true; });
addEventListener('pointerup', e => { if (e.button === 0) souris.bas = false; });
scene.addEventListener('contextmenu', e => e.preventDefault());

// Une entrée par période de 1/30 s : envoyée au serveur et appliquée tout de suite à la prédiction locale
function echantillonner() {
  const p = etat.pred, srv = etat.dernier;
  const mx = (touches.KeyD || touches.ArrowRight ? 1 : 0) - (touches.KeyA || touches.ArrowLeft ? 1 : 0);
  const my = (touches.KeyS || touches.ArrowDown ? 1 : 0) - (touches.KeyW || touches.ArrowUp ? 1 : 0);
  const w = souris.x >= 0 ? rendu.versMonde(souris.x, souris.y) : null;
  const ox = p ? p.x : 0, oy = p ? p.y : 0;
  const e = {
    t: 'in', seq: ++etat.seq, mx, my, aim: w && p ? Math.round(Math.atan2(w.y - oy, w.x - ox) * 1000) / 1000 : (p ? p.aim : 0),
    fire: souris.bas || fronts.fire, roll: fronts.roll, pw: fronts.pw.slice(), use: fronts.use, rel: !!touches.KeyF,
    ax: w ? Math.round(w.x) : 0, ay: w ? Math.round(w.y) : 0,
  };
  fronts.fire = fronts.roll = false; fronts.pw.fill(false); fronts.use = -1;
  envoyer(e);      // avant d'y noter la charge prédite, qui ne concerne que ce navigateur
  if (p && p.e === 'ok' && srv && ['entree', 'boss', 'victoire'].includes(srv.ph) && etat.stats) {
    p.aim = e.aim;
    // Charge du barbare : prédite comme la roulade, sinon elle partirait avec un temps de retard
    etat.cdCharge -= DT;
    const iC = etat.perso.pv.indexOf('charge'), pc = POUVOIRS.charge;
    const mains = srv.pu?.t[3] === etat.moi || !!srv.j.find(j => j.id === etat.moi)?.gt;      // niveau 7 : la torche en main, il ne peut plus attaquer
    if (!mains && iC >= 0 && !(p.etourdi > 0) && e.pw[iC] && etat.cdCharge <= 0 && !(etat.perso.cd[iC] > 0) && p.res >= pc.cout && !p.tb && !p.co && !(p.si > 0) && p.vo?.[0] !== 'charge') { e.charge = pc; etat.cdCharge = 0.6; }
    const x0 = p.x, y0 = p.y; p.evRoll = 0;
    predire(p, e, srv.ar, srv.ca);
    if (p.evRoll && etat.stats.teleport) rendu.teleport(x0, y0, p.x, p.y);
    if (p.evRoll) sons?.geste('esquive', p);
    etat.enAttente.push(e);
    if (etat.enAttente.length > 90) etat.enAttente.shift();
    // Geste de tir affiché tout de suite (le serveur reste maître de la flèche)
    etat.cdTir -= DT;
    const S = etat.stats, at = PERSOS[p.p]?.attaque;
    if (e.fire && !mains && !(p.etourdi > 0) && etat.cdTir <= 0 && p.roll <= 0 && !(p.charge > 0) && !p.tb && p.res >= S.coutTir && !p.co) {
      etat.cdTir = S.cadence; rendu.tirLocal(etat.moi, at?.type === 'melee' ? { portee: S.portee, angle: at.angle } : null); sons?.geste('attaque', p);
    }
  }
}

// ---------- instantanés : prédiction + interpolation ----------
// Un pas de prédiction, dans le même ordre que le serveur : les ralentissements et l'immobilisation s'écoulent d'abord
function predire(p, e, ar, ca) { p.lent -= DT; p.imm -= DT; p.etourdi -= DT; p.si -= DT; bougerJoueur(p, e, DT, etat.stats, areneDe(ar, ca)); if (e.charge && demarrerCharge(p, e.aim, e.charge.duree, e.charge.vitesse)) { p.res -= e.charge.cout; p.resD = 0.6; } }

function instantane(s) {
  const premier = !etat.dernier;
  if (etat.dernier && etat.dernier.ph !== s.ph && s.ph === 'niveau') rendu.vider();
  etat.dernier = s;
  etat.perso = s.moi;
  etat.snaps.push(s);
  if (ARENES[s.ar] === ARENES.observatoire && s.ph !== 'niveau') tirs.recevoir(s.ax, s.h); else tirs.vider();
  if (etat.snaps.length > 40) etat.snaps.shift();
  if (etat.horloge === null || Math.abs(etat.horloge - s.h) > 0.5) etat.horloge = s.h;
  for (const e of s.ev) {
    // Nos propres coups de hache s'affichent dès leur arrivée : le geste est déjà à l'écran, contrairement aux flèches
    // (elles sont dessinées avec le retard d'interpolation, leurs effets doivent l'attendre aussi)
    if (e.me && e.me === etat.moi) { rendu.evenement(e, etat.moi); sons?.evenement(e, etat.moi); if (e.k === 'parfait') montrerParade(e); continue; }
    e.ts = s.h; etat.evs.push(e);
  }
  if (s.moi?.st) {
    const q = s.moi.st;
    etat.stats = { vitesse: q.v, rouladeDuree: q.rd, rouladeVitesse: q.rv, rouladeCout: q.rc, ressourceMax: q.rm, regenRessource: q.rr, regenImmobile: q.ri, rouladeRecharge: q.ro || 0, teleport: q.tp || 0, cadence: q.ca ?? 0.32, coutTir: q.ct ?? 8, portee: q.po };
  }
  majNiveau(s.moi?.lv, s.ph);
  // Réconciliation : on repart de l'état serveur et on rejoue les entrées pas encore traitées
  const j = s.j.find(x => x.id === etat.moi);
  if (!j) return;
  const ancien = etat.pred ? { x: etat.pred.x, y: etat.pred.y } : null;
  const ack = s.moi ? s.moi.ack : 0;
  etat.enAttente = etat.enAttente.filter(e => e.seq > ack);
  const p = { r: 12, x: j.x, y: j.y, roll: j.ro, rx: j.rx, ry: j.ry, kx: j.kx, ky: j.ky, res: j.re, resD: j.rd, lent: j.le || 0, lentK: j.lk, imm: j.im || 0, etourdi: j.et || 0, si: j.si || 0, co: j.co || 0, rollCd: j.rt || 0, charge: j.ch || 0, chargeV: j.cv || 0, tb: j.tb || 0, eau: s.ea ? s.ea.n : 0, eauK: s.ea ? s.ea.k : 1, p: j.p || 'archer', e: j.e, aim: etat.pred ? etat.pred.aim : j.a, mv: j.mv, lien: j.ln ? { x: j.ln[0], y: j.ln[1], l: j.ln[2] } : null };
  if (j.e === 'ok' && etat.stats) for (const e of etat.enAttente) predire(p, e, s.ar, s.ca);
  if (ancien && !premier && j.e === 'ok') {
    const ex = ancien.x - p.x + etat.decal.x, ey = ancien.y - p.y + etat.decal.y;
    // Petite erreur : lissée ; grosse erreur (téléportation, nouvel épisode) : on se cale directement
    if (Math.hypot(ex, ey) < 60) { etat.decal.x = ex; etat.decal.y = ey; } else etat.decal.x = etat.decal.y = 0;
  } else etat.decal.x = etat.decal.y = 0;
  etat.pred = p;
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpA = (a, b, k) => a + ((((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k);
function parId(liste) { const m = new Map(); for (const o of liste) m.set(o.id, o); return m; }

function etatAffiche(rt) {
  const S = etat.snaps;
  let s0 = S[0], s1 = S[0];
  for (let i = 0; i < S.length - 1; i++) if (S[i].h <= rt && S[i + 1].h >= rt) { s0 = S[i]; s1 = S[i + 1]; break; }
  if (rt > S[S.length - 1].h) s0 = s1 = S[S.length - 1];
  const k = s1.h > s0.h ? Math.min(1, Math.max(0, (rt - s0.h) / (s1.h - s0.h))) : 1;
  const m0 = parId(s0.j), mm0 = parId(s0.m), f0 = parId(s0.f), p0 = parId(s0.p || []), o0 = parId(s0.o || []), n0 = parId(s0.n || []);
  // Téléportation du mage, sablier fêlé : on n'interpole pas le saut, il disparaît d'un endroit pour apparaître à l'autre
  const saute = (a, b) => b.ro > a.ro && PERSOS[b.p]?.roulade.type === 'teleportation' || b.sa !== a.sa;
  const j = s1.j.map(b => { const a = m0.get(b.id); return a && !saute(a, b) ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: lerpA(a.a, b.a, k) } : b; });
  const m = s1.m.map(b => { const a = mm0.get(b.id); return a && a.st !== 'absent' ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), f: lerpA(a.f, b.f, k) } : b; });
  const di0 = parId(s0.di || []), di = (s1.di || []).map(b => { const a = di0.get(b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: lerpA(a.a, b.a, k) } : b; });      // diablotins
  const f = s1.f.map(b => { const a = f0.get(b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) } : b; });
  // Niveau 4 : jets de toile, œufs et nappes (seul le temps de vol restant est interpolé)
  const p = (s1.p || []).map(b => { const a = p0.get(b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) } : b; });
  const vol = av => b => { const a = av.get(b.id); return a ? { ...b, v: lerp(a.v, b.v, k) } : b; };
  const o = (s1.o || []).map(vol(o0)), n = (s1.n || []).map(vol(n0));
  let b = s1.b;
  // En quittant le plafond, la Matriarche change de place d'un coup, comme l'Archiviste qui réapparaît : on n'interpole pas ce passage
  if (b && s0.b && !['plafond', 'absent', 'abime'].includes(s0.b.st)) b = { ...b, x: lerp(s0.b.x, b.x, k), y: lerp(s0.b.y, b.y, k), z: lerp(s0.b.z, b.z, k), f: lerpA(s0.b.f, b.f, k) };
  // Niveau 2 : niveau de l'eau, tentacules et boules d'encre
  const te0 = parId(s0.te || []), en0 = parId(s0.en || []);
  const te = (s1.te || []).map(b => { const a = te0.get(b.id); return a && a.st === b.st ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: lerpA(a.a, b.a, k), t: lerp(a.t, b.t, k) } : b; });
  const en = (s1.en || []).map(b => { const a = en0.get(b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) } : b; });
  const ea = s1.ea && s0.ea ? { ...s1.ea, n: lerp(s0.ea.n, s1.ea.n, k) } : s1.ea;
  // Niveau 3 : projectiles et zones annoncées ; le centaure vise et fait tourner sa hache dans une autre direction que sa course
  const tr0 = parId(s0.tr || []), an0 = parId(s0.an || []);
  const tr = (s1.tr || []).map(b => { const a = tr0.get(b.id); return a ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) } : b; });
  const an = (s1.an || []).map(b => { const a = an0.get(b.id); return a && a.f === b.f && a.k <= b.k ? { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: lerpA(a.a, b.a, k), k: lerp(a.k, b.k, k) } : b; });
  // Niveau 6 : les deux corps des jumeaux. En changeant d'état, Couperet peut se relever d'un coup : on n'interpole que ses mouvements
  if (b?.fr && s0.b?.fr) b.fr = b.fr.map((f, i) => { const a = s0.b.fr[i], g = { ...f, x: lerp(a.x, f.x, k), y: lerp(a.y, f.y, k), z: lerp(a.z, f.z, k), f: lerpA(a.f, f.f, k) }; if (a.st === f.st) g.tm = lerp(a.tm, f.tm, k); if (a.ha !== undefined && f.ha !== undefined) g.ha = lerpA(a.ha, f.ha, k); return g; });
  if (b?.fr && s0.b?.fr && s0.b.sc === b.sc) b.tm = lerp(s0.b.tm, b.tm, k);
  if (b?.fr && s0.b?.sx !== undefined && b.sx !== undefined) { b.sx = lerp(s0.b.sx, b.sx, k); b.sy = lerp(s0.b.sy, b.sy, k); }
  if (b && b.vi !== undefined && s0.b && s0.b.vi !== undefined) { b.vi = lerpA(s0.b.vi, b.vi, k); if (s0.b.st === b.st) b.ha = lerpA(s0.b.ha, b.ha, k); }
  // Niveau 7 : la torche posée glisse d'un état à l'autre ; portée, elle suit son porteur (rendu.js)
  const pu = s1.pu && s0.pu ? { ...s1.pu, t: [lerp(s0.pu.t[0], s1.pu.t[0], k), lerp(s0.pu.t[1], s1.pu.t[1], k), ...s1.pu.t.slice(2, 4), lerp(s0.pu.t[4], s1.pu.t[4], k)], b: s1.pu.b.map((v, i) => lerp(s0.pu.b[i], v, k)) } : s1.pu;
  // Niveau 8 : planètes, trou noir, ceinture de rochers et rayon de l'alignement
  if (b && s0.b?.pl && b.pl) { const a0 = new Map(s0.b.pl.map(q => [q[0], q])); b.pl = b.pl.map(q => { const a = a0.get(q[0]); return a ? [q[0], q[1], lerp(a[2], q[2], k), lerp(a[3], q[3], k), ...q.slice(4)] : q; }); }
  if (b && s0.b?.tn && b.tn) b.tn = b.tn.map((v, i) => (i < 3 ? lerp(s0.b.tn[i], v, k) : v));
  if (b && s0.b?.ce && b.ce) b.ce = { ...b.ce, h: lerp(s0.b.ce.h, b.ce.h, k), a: b.ce.a.map((v, i) => lerpA(s0.b.ce.a[i], v, k)) };
  if (b && s0.b?.ry && b.ry) b.ry = [lerpA(s0.b.ry[0], b.ry[0], k), b.ry[1]];
  return { pu, ar: s1.ar, ca: s1.ca, j, m, b, f, di, z: s1.z, o, p, n, bb: s1.bb, ea, te, en, tr, an, nu: s1.nu, pg: s1.pg };
}

// ---------- HUD ----------
// Parade parfaite du joueur local : le mot s'élève au-dessus de lui et sa barre de ressource brille
function rejouer(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function montrerParade(e) {
  const el = $('parfait'), q = etat.pred || e, p = rendu.versEcran(q.x, q.y, 3.4);
  el.textContent = 'Parade parfaite' + (e.g > 0 ? ` +${e.g}` : '');
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  rejouer(el, 'vu'); rejouer($('moi'), 'parfait');
}
const noms = new Map();
const teinte = id => '#' + COULEURS[Math.max(0, etat.ordre.indexOf(id)) % 4].toString(16).padStart(6, '0');
// Archiviste : les pages de son livre sous sa barre de vie, et au-dessus de lui le nom du pouvoir qu'il lance
// Ses illusions ont le même au-dessus d'elles : tant qu'il en reste, sa page en cours ne s'allume pas dans la liste, elle dirait laquelle est lui
const nomsSort = [];
function majLivre(s, E) {
  const b = s.b?.k === 'archiviste' && !(s.b.d > 0) ? s.b : null, box = $('livre');
  box.hidden = !b;
  const l = b ? E.m.filter(m => m.k === 'illusion') : [], li = b?.li || [], so = l.length ? '' : b?.so || '', cle = li.join('|') + '>' + so;
  if (b && box.dataset.cle !== cle) {
    box.dataset.cle = cle; box.innerHTML = '';
    for (const [p, de] of li) { const d = document.createElement('span'); d.textContent = POUVOIRS[p].nom; d.style.setProperty('--c', teinte(de)); d.classList.toggle('actif', p === so); box.append(d); }
  }
  const lancent = b && E.b ? [{ ...E.b, so: b.so, li }, ...l].filter(o => o.so) : [];
  for (let i = 0; i < Math.max(lancent.length, nomsSort.length); i++) {
    const o = lancent[i], q = o && o.li.find(q => q[0] === o.so);
    if (!nomsSort[i]) { nomsSort[i] = document.createElement('span'); nomsSort[i].className = 'sort'; $('noms').append(nomsSort[i]); }
    const el = nomsSort[i]; el.hidden = !q; if (!q) continue;
    const p = rendu.versEcran(o.x, o.y, 7.4);
    el.textContent = POUVOIRS[q[0]].nom; el.style.color = teinte(q[1]); el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    el.hidden = p.y < 150;      // sous sa barre de vie, il se mélangerait au livre, où la page est déjà allumée
  }
}
// Jumeaux du bourreau : une barre de vie chacun, avec un repère là où en est l'autre (il faut les finir ensemble), puis le compte à rebours
const JUMEAUX = ['Couperet', 'Croc'];
const inscrit = id => etat.salon?.joueurs.find(x => x.id === id), nomDe = id => inscrit(id)?.nom || '?';
const de = nom => (/^[aeiouyhàâéèêëîïôöûü]/i.test(nom) ? "d'" : 'de ') + nom;
function majJumeaux(s) {
  const b = s.b?.k === 'jumeaux' && !(s.b.d > 0) ? s.b : null, box = $('jumeaux');
  box.hidden = !b; $('boss').classList.toggle('deux', !!b); if (!b) return;
  const seul = b.sv !== undefined;
  b.fr.forEach((f, i) => {
    const d = box.children[i], part = Math.max(0, f.hp / f.hm), o = b.fr[1 - i];
    d.hidden = seul && i !== b.sv; d.className = 'jumeau' + (f.st === 'genoux' ? ' genoux' : '') + (b.so === (i ? 1 : 0) && b.sc === 'coud' ? ' soin' : '') + (f.gr ? ' grand' : '') + (f.cv ? ' couvert' : '');
    d.querySelector('span').textContent = JUMEAUX[i] + (seul ? f.gr ? ' et son frère' : ' recoud son frère' : f.st === 'genoux' ? ' à genoux' : f.cv ? ' couvre sa plaie' : '');
    d.querySelector('i').style.width = part * 100 + '%';
    const r = d.querySelector('em'); r.hidden = seul || o.st === 'genoux' || f.st === 'genoux'; r.style.left = Math.max(0, o.hp / o.hm) * 100 + '%';
  });
  // Sous les barres de vie : la chaîne à briser et le temps qu'il reste, ou le compte à rebours pour achever le second
  const t = $('sursis'), lie = b.sc === 'tire' && s.j.find(j => j.ln); t.hidden = b.su === undefined && !lie; t.classList.toggle('chaine', !!lie); if (t.hidden) return;
  if (lie) { t.querySelector('b').textContent = `Brisez la chaîne${lie.id === etat.moi ? '' : ' ' + de(nomDe(lie.id))} ! ${Math.ceil(b.tm)}`; t.querySelector('i').style.width = lie.ln[3] * 100 + '%'; return; }
  t.querySelector('b').textContent = 'Achevez ' + JUMEAUX[b.fr.findIndex(f => f.st !== 'genoux')] + ' ! ' + Math.ceil(b.su); t.querySelector('i').style.width = b.su / b.ma * 100 + '%';
}
/** Niveau 6 : le piège qui va prendre ce joueur, s'il y en a un */
function piege(s, p) {
  const g = s.pg, ar = g && ARENES[s.ar];
  if (!g) return '';
  if (ar.trappes.some((z, i) => g.tr[i] > 0 && Math.abs(p.x - z.x) < z.l + 6 && Math.abs(p.y - z.y) < z.l + 6)) return 'La trappe cède ! Écarte-toi.';
  if (g.rk < 1) return 'Les rigoles vont prendre feu ! Roule à travers les flammes, ou passe par le billot.';
  return '';
}
/** Niveau 7 : l'aide du moment, pendant le combat dans la grande salle */
function aidePuits(s, me, autres) {
  const { pu } = s, b = s.b && !(s.b.d > 0) ? s.b : null; if (!pu) return '';
  const [x, y, feu, par] = pu.t, porte = par === me.id, loin = Math.hypot(me.x - x, me.y - y), F = etiquettes.KeyF;
  const tire = b?.ti && b.ti[0];
  if (tire === me.id) return autres.some(j => j.e === 'ok') ? 'Il t\'emporte dans le noir ! Un allié doit venir avec la torche.' : 'Il t\'emporte dans le noir ! Martèle Espace pour te dégager.';
  if (feu === 3) return `Il étouffe la flamme ! ${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} sa main, là où la lueur filtre.`;
  if (tire) return porte ? `Rattrape ${nomDe(tire)} ! Le Rampant lâche prise quand la torche l'éclaire.` : par ? `${nomDe(tire)} est traîné dans le noir ! Suivez-le avec la torche.` : `${nomDe(tire)} est traîné dans le noir ! Prends la torche (${F}) et suis-le.`;
  if (me.mn) return 'Des mains te tiennent ! Reviens vers la lumière.';
  if (me.no > 0.45) return 'Quelque chose rampe sous tes pieds… Reviens vers la lumière !';
  if (feu === 0 && porte) return 'La torche est éteinte ! Passe tout près d\'un brasero allumé pour la rallumer.';
  if (feu === 0 && !par && loin < 60) return `La torche est éteinte ! ${F} pour la prendre, puis va la rallumer à un brasero.`;
  if (b?.ve !== undefined) return 'Il a avalé la torche ! Frappe son ventre qui luit pour qu\'il la rende.';
  if (b?.st === 'guette') return porte ? 'Il va se jeter sur la torche ! Cours, ou roule au dernier moment.' : par ? 'Il va se jeter sur la torche !' : `Il va se jeter sur la torche ! ${F} pour l'emporter.`;
  if (b?.st === 'inspire') return porte ? 'Il va souffler la flamme ! Sors de devant lui, ou roule.' : 'Il va souffler ! Écarte-toi, et éloigne la torche.';
  if (b?.pr) return `Il se retient au bord du pont ! ${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} ses mains pour qu'il tombe.`;
  if (b?.nu) return 'Il s\'est assommé, le ventre à découvert ! C\'est le moment de frapper.';
  if (b?.st === 'tend') return par ? '' : `Il va étouffer la flamme sous sa main ! ${F} pour emporter la torche.`;
  if (b?.st === 'plafond' && s.an?.some(z => z.id === 'b')) return 'De la poussière tombe… Écarte-toi de la lumière !';
  if (b?.st === 'dresse' || s.an?.some(z => z.id === 'onde')) return 'Roule quand l\'onde arrive sur toi !';
  if (b?.st === 'retourne') return 'Il va traverser la salle ! Attire-le contre un mur ou une colonne pour l\'assommer.';
  if (b?.st === 'vide' || b?.st === 'sonne') return 'Il est sonné ! C\'est le moment de frapper.';
  if (feu === 0) return par ? `La torche est éteinte ! Protège ${nomDe(par)} jusqu'à un brasero.` : 'La torche est éteinte ! Trouve sa braise, et rallume-la à un brasero.';
  if (porte && s.ph === 'boss') return autres.some(j => j.e === 'ok') ? 'Tu éclaires le combat. Clic gauche : poser la torche.' : 'Clic gauche : poser la torche devant toi, pour pouvoir attaquer.';
  if (!par && s.ph === 'boss' && s.pt < 25 && loin < 45) return `${F} : prendre la torche`;
  return '';
}
/** Niveau 8 : ce que le boss prépare, et où le frapper */
function aideAstres(s, me) {
  const b = s.b, melee = PERSOS[me.p]?.attaque.type === 'melee', violet = 'Une parade parfaite renvoie les tirs violets sur lui.';
  if (b.st === 'effondre' || b.st === 'epuise') return '';
  if (b.st === 'aligne' || b.st === 'rayon') return 'Un rayon va balayer la salle ! Cache-toi dans une ombre bleue.';
  if (b.st === 'inspire' || b.st === 'gueule') return 'L\'étoile de son ventre est à nu ! Frappe-la, mais éloigne-toi avant qu\'il morde.';
  if (b.st === 'mord') return 'Il va mordre ! Sors du cercle.';
  if (b.nv !== undefined) return b.nv > 0.6 ? 'Survis ! Chaque tir violet renvoyé abrège la supernova.' : '';
  if (b.fg?.s === 'trace') return 'La constellation va s\'embraser ! Écarte-toi des traits.';
  if (b.tn?.[4]) return 'Trou noir ! Abrite-toi derrière, il avale les tirs. Le toucher, c\'est mourir sans relève.';
  if (b.ce && b.ce.h < 1) return 'Des rochers se lèvent ! Passe par les trous, ou brise-les.';
  if (b.nx) return 'Ses planètes sont détruites : il est à découvert !';
  if (b.pr && b.pl?.some(p => p[5] === 'felee')) return 'La planète est fêlée ! Brise-la avant qu\'il la reprenne.';
  if (b.pr && s.pt < 22) return `Tant que ses planètes tournent, il ne craint presque rien. ${melee ? 'Frappe' : 'Tire sur'} les planètes !`;
  return s.pt > 24 && s.pt < 34 ? violet : '';
}
/** Niveau 7 : la seule leçon du couloir, jusqu'à la grille. Les braseros et la salle, c'est aux joueurs de les comprendre. @returns [titre, texte] ; {X} s'affiche comme une touche */
function lecon(s, me) {
  const { pu } = s; if (!pu || s.ph !== 'entree' || s.ca > 0 || !me || me.e !== 'ok') return null;
  const [x, y, , par] = pu.t, porte = par === me.id, F = etiquettes.KeyF, qui = par && !porte ? nomDe(par) : '', p = etat.pred || me, rejeton = s.m.find(m => m.k === 'rejeton');
  if (rejeton && Math.hypot(rejeton.x - p.x, rejeton.y - p.y) < 170) return porte
    ? ['La lumière est ton arme', 'Dans le noir, tes coups ne lui font presque rien. {Clic gauche} pose la torche devant toi, puis attaque-le dans la lumière.']
    : ['La lumière est ton arme', 'Un rejeton du puits ! Attaque-le quand il est dans la lumière. Dans le noir, tes coups ne lui font presque rien.'];
  if (porte) return ['Tu portes la torche', 'Tu peux marcher et rouler avec {Espace}, mais plus attaquer. Avance vers le nord et évite les trous.'];
  if (qui) return [`${qui} porte la torche`, 'Reste dans sa lumière et évite les trous. Tant que tes mains sont libres, c\'est à toi de le protéger.'];
  return ['Une seule torche pour descendre', Math.hypot(x - p.x, y - p.y) < 45 ? `Appuie sur {${F}} pour la prendre.` : `Approche-toi de la torche et appuie sur {${F}} pour la prendre.`];
}
function majLecon(l) {
  const el = $('lecon'), cle = l ? l.join('|') : ''; el.hidden = !l; if (!l || el.dataset.cle === cle) return;
  el.dataset.cle = cle; const [titre, txt] = l; el.querySelector('b').textContent = titre;
  el.querySelector('p').replaceChildren(...txt.split(/\{([^}]+)\}/).map((q, i) => { if (!(i % 2)) return q; const k = document.createElement('kbd'); k.textContent = q; return k; }));
}
function majHud(E, s) {
  const me = s.j.find(j => j.id === etat.moi);
  const P = etat.perso;
  if (me) {
    $('pv').style.width = (me.hp / me.hm * 100) + '%'; $('pv-t').textContent = `${me.hp} / ${me.hm}${me.bo ? ` (+${me.bo})` : ''}`;
    $('moi').classList.toggle('protege', me.bo > 0);
    const res = etat.pred && me.e === 'ok' ? etat.pred.res : me.re;
    $('res').style.width = (res / me.rm * 100) + '%';
    $('moi').classList.toggle('mana', PERSOS[me.p]?.ressource === 'mana');
  }
  if (P) {
    const box = $('pouvoirs');
    // La roulade a sa case quand elle se recharge (barbare)
    const recharge = P.st.ro || 0, cle = P.pv.join() + (recharge > 0);
    if (box.dataset.cle !== cle) {
      box.dataset.cle = cle; box.innerHTML = '';
      if (recharge) {
        const d = document.createElement('div'); d.className = 'slot roulade'; d.title = 'Roulade (invincible), sans coût d\'endurance';
        d.innerHTML = '<kbd>Esp.</kbd><span class="cd"></span><span class="t">Roulade</span>'; box.append(d);
      }
      for (let i = 0; i < 4; i++) {
        const d = document.createElement('div'); d.className = 'slot' + (P.pv[i] ? '' : ' vide');
        d.innerHTML = '<kbd></kbd><span class="cd"></span><span class="t"></span>';
        d.querySelector('kbd').textContent = etiquettes[TOUCHES_POUVOIRS[i]];
        d.querySelector('.t').textContent = P.pv[i] ? POUVOIRS[P.pv[i]].nom : '';
        if (P.pv[i]) d.title = POUVOIRS[P.pv[i]].description + (i === 0 ? ' (aussi au clic droit)' : '');
        box.append(d);
      }
    }
    const rouladeEl = box.querySelector('.roulade');
    if (rouladeEl) rouladeEl.querySelector('.cd').style.height = Math.min(100, Math.max(0, (etat.pred?.rollCd || 0) / recharge * 100)) + '%';
    box.classList.toggle('muet', me?.si > 0 && me.e === 'ok');
    [...box.querySelectorAll('.slot:not(.roulade)')].forEach((d, i) => { if (me?.si > 0) d.dataset.muet = Math.ceil(me.si); const vole = !!me?.vo && me.vo[0] === P.pv[i]; d.classList.toggle('vole', vole); if (vole) d.dataset.vole = Math.ceil(me.vo[1]); const c = P.cd[i] || 0, tot = P.pvc[i] || 1; d.querySelector('.cd').style.height = (c / tot * 100) + '%'; });
    const inv = $('inventaire'), cleI = JSON.stringify(P.inv);
    if (inv.dataset.cle !== cleI) {
      inv.dataset.cle = cleI; inv.innerHTML = '';
      P.inv.forEach(([id, utilise], i) => {
        // utilise : 1 déjà servi, 2 en place (miroir armé). La luciole n'a pas de touche : elle se déclenche seule
        const auto = !!OBJETS[id].effet?.renaissance, d = document.createElement('div'); d.className = 'slot cons' + (utilise === 2 ? ' arme' : utilise ? ' vide' : auto ? ' auto' : '');
        d.innerHTML = '<kbd></kbd><span class="t"></span>'; d.querySelector('kbd').textContent = utilise === 2 ? 'Prêt' : auto ? 'Auto' : i + 1; d.querySelector('.t').textContent = texteObjet(id).nom;
        d.title = texteObjet(id).description; inv.append(d);
      });
    }
  }
  // Boss
  const ep = episodeDe(s.ar);
  $('boss').hidden = !s.b || s.b.d > 0;
  // Phase 2 du centaure : nom et barre en feu, bords de l'écran rouges tant qu'il est en vie
  const furie = s.ar === 'amphitheatre' && s.ph === 'boss' && !!s.b?.fu && !(s.b.d > 0), nomBoss = ep.boss.nom + (furie ? ' en furie' : '');
  $('boss').classList.toggle('furie', furie); $('furie').classList.toggle('actif', furie);
  if ($('boss-nom').textContent !== nomBoss) $('boss-nom').textContent = nomBoss;
  if (s.b) $('boss-pv').style.width = (s.b.hp / s.b.hm * 100) + '%';
  majLivre(s, E); majJumeaux(s);
  // Alliés
  const al = $('allies');
  const autres = s.j.filter(j => j.id !== etat.moi);
  const couleur = teinte;
  if (al.children.length !== autres.length) { al.innerHTML = ''; for (const _ of autres) { const d = document.createElement('div'); d.className = 'allie'; d.innerHTML = '<span></span><div class="barre"><i></i></div>'; al.append(d); } }
  autres.forEach((j, i) => {
    const d = al.children[i]; d.className = 'allie ' + j.e + (j.bo ? ' protege' : ''); d.style.setProperty('--c', couleur(j.id));
    d.querySelector('span').textContent = nomDe(j.id) + (inscrit(j.id)?.bot ? ' (bot)' : '') + (j.lu !== undefined ? ' · va renaître' : j.e === 'aterre' ? ` · à terre (${j.sg}s)` : j.e === 'mort' ? ' · mort' : j.co ? ' · dans un cocon' : j.tr ? ' · traîné' : j.ln ? ' · enchaîné' : j.pr ? ' · agrippé' : s.pu?.t[3] === j.id ? ' · torche' : '');
    d.querySelector('i').style.width = (j.hp / j.hm * 100) + '%';
  });
  // Bandeau de phase
  const b = $('bandeau');
  let txt = '', cls = '';
  if (s.ph === 'entree' && (s.ar !== 'puits' || s.pt < 3.2) || s.ph === 'boss' && s.pt < 1) { txt = `Épisode ${s.ep}\n${ep.nom}`; cls = 'grand'; }
  if (s.ph === 'boss' && s.b?.st === 'cri') { txt = (furie ? 'FURIE\n' : '') + (ep.boss.furie || ''); cls = 'grand rouge' + (furie ? ' furie' : ''); }
  if (s.ph === 'boss' && s.b?.st === 'dechire') { txt = 'Dernier chapitre !'; cls = 'grand rouge'; }
  if (s.ph === 'boss' && s.b?.k === 'jumeaux' && !(s.b.d > 0)) {
    if (s.b.su > (s.b.ma || 4) - 1.1) { txt = ep.boss.genoux || ''; cls = 'grand'; }
    else if (s.b.st === 'avaleTout') { txt = ep.boss.nova || ''; cls = 'grand rouge'; }
    else if (s.b.st === 'effondre') { txt = ep.boss.epuise || ''; cls = 'grand'; }
    else if (s.b.st === 'execution' && s.b.sc === 'place') { txt = (ep.boss.furie || '') + (s.b.ci && s.j.length > 1 ? '\n' + nomDe(s.b.ci) : ''); cls = 'grand rouge'; }
    else if (s.b.sc === 'recoud') { txt = ep.boss.survivant || ''; cls = 'grand rouge'; }
  }
  if (s.ph === 'victoire') { txt = ep.boss.victoire; cls = 'grand'; }
  if (s.ph === 'echec') { txt = 'Le groupe est tombé…\nOn recommence l\'épisode'; cls = 'grand rouge'; }
  if (b.textContent !== txt) b.textContent = txt;
  b.className = cls;
  majLecon(s.pt < 3.2 ? null : lecon(s, me));
  // Aide contextuelle : à terre, ou allié à relever
  let aide = '';
  if (me && me.lu !== undefined) aide = `Ta luciole va te relever (${Math.max(1, Math.ceil(me.lu))} s)`;
  else if (me && me.e === 'aterre') aide = `À terre ! Un allié peut te relever (${me.sg} s)`;
  else if (me && me.e === 'mort' && s.ph !== 'echec') aide = etat.avale ? 'Le trou noir t\'a avalé. Tu reviendras au prochain essai.' : 'Tu es tombé. Tu reviendras au prochain essai.';
  else if (me && me.e === 'ok') {
    const p = etat.pred || me;
    const bless = autres.find(j => j.e === 'aterre' && j.lu === undefined && Math.hypot(j.x - p.x, j.y - p.y) < 57);
    // Archer : un blessé trop loin pour le relever, mais à portée de sa flèche-grappin
    const iG = P ? P.inv.findIndex(([id, utilise]) => !utilise && OBJETS[id].effet?.grappin) : -1, loin = iG >= 0 && autres.find(j => j.e === 'aterre' && j.lu === undefined && Math.hypot(j.x - p.x, j.y - p.y) < OBJETS[P.inv[iG][0]].effet.grappin.portee);
    const emballe = autres.find(j => j.e === 'ok' && j.co), agrippe = s.ar !== 'echafaud' && autres.find(j => j.e === 'ok' && j.pr), lie = autres.find(j => j.e === 'ok' && j.ln), servi = autres.find(j => j.e === 'ok' && j.pr && s.b?.fr?.some(f => f.se && f.hi === j.id)), couvert = s.b?.k === 'jumeaux' && s.b.st === 'combat' && s.b.fr.findIndex(f => f.cv);
    if (me.co) aide = autres.some(j => j.e === 'ok' && !j.co) ? 'Emballé dans un cocon ! Un allié doit le frapper pour te libérer.' : 'Emballé dans un cocon ! Martèle Espace pour te débattre.';
    else if (me.et) aide = 'Étourdi ! L\'hydromel ne fait plus effet.';
    else if (me.ln) aide = !autres.some(j => j.e === 'ok') ? `Enchaîné au billot ! ${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} ta chaîne avant que la lame tombe.` : 'Enchaîné au billot ! Frappe ta chaîne avec tes alliés, avant que la lame tombe.';
    else if (lie) aide = `Aide à briser la chaîne ${de(nomDe(lie.id))}, avant que la lame tombe !`;
    else if (me.fo) aide = 'Tombé dans une trappe ! Tu peux encore viser et attaquer.';
    else if (me.pr && s.ar === 'echafaud') {
      const f = s.b?.fr?.find(f => f.hi === me.id);
      aide = f?.st === 'tient' ? autres.some(j => j.e === 'ok') ? 'Croc te tient sous la lame ! Tes alliés doivent le frapper pour qu\'il lâche.' : 'Croc te tient sous la lame !' : f?.se ? 'Harponné, et Couperet accourt ! Esquive juste avant d\'arriver sur Croc.' : 'Harponné ! Esquive au dernier moment, juste avant d\'arriver sur lui, pour te libérer.';
    } else if (servi) aide = `${nomDe(servi.id)} est harponné, Couperet va frapper ! ${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} Croc pour qu'il lâche.`;
    else if (bless) aide = `Maintiens ${etiquettes.KeyF} pour relever ${nomDe(bless.id)}`;
    else if (loin) aide = `${nomDe(loin.id)} est à terre ! Vise-le et appuie sur ${iG + 1} pour le ramener avec ton grappin.`;
    else if (s.pu) aide = s.ph === 'entree' && s.ca !== 3 ? '' : aidePuits(s, { ...me, x: p.x, y: p.y }, autres);
    else if (me.tr) aide = autres.some(j => j.e === 'ok' && !j.pr) ? 'Pris au lasso ! Un allié doit couper la corde pour te libérer.' : 'Pris au lasso ! Martèle Espace pour te libérer.';
    else if (me.pr) aide = 'Agrippé ! Frappe ce qui te tient, ou martèle Espace pour te dégager.';
    else if (me.im && s.ar === 'amphitheatre') aide = 'Pris dans un filet ! Tu peux encore viser et attaquer.';
    else if (me.im) aide = 'Englué ! Tu peux encore viser et attaquer. Esquive la prochaine salve, sinon c\'est le cocon.';
    else if (emballe) aide = `${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} le cocon ${de(nomDe(emballe.id))} pour l'ouvrir !`;
    else if (agrippe?.tr) aide = `${nomDe(agrippe.id)} est traîné au lasso ! ${PERSOS[me.p]?.attaque.type === 'melee' ? 'Frappe' : 'Tire sur'} la corde.`;
    else if (piege(s, p)) aide = piege(s, p);
    else if (s.b?.sc === 'coud' && !(s.b.d > 0)) aide = `${JUMEAUX[s.b.so]} se fait recoudre ! Coupe le fil entre eux.`;
    else if (s.b?.sc === 'toupie' && !(s.b.d > 0)) aide = autres.some(j => j.e === 'ok') ? 'Recollés, ils craignent à peine les coups. Frappez-les des deux côtés opposés à la fois !' : 'Recollés, ils craignent à peine les coups. Frappe d\'un côté, puis vite du côté opposé !';
    else if (s.b?.k === 'jumeaux' && s.b.st === 'epuise' && !(s.b.d > 0)) aide = 'Sa plaie est à nu ! C\'est le moment de frapper.';
    else if (couvert >= 0 && couvert !== false && s.b.su === undefined && !(s.b.d > 0)) aide = `${JUMEAUX[couvert]} couvre sa plaie ! Passe à ${JUMEAUX[1 - couvert]}.`;
    else if (s.b?.k === 'jumeaux' && s.b.st === 'combat' && s.b.su === undefined && s.pt < 14) aide = 'Frappe leur flanc ouvert, là où le sol s\'éclaire. Il faut les finir ensemble.';
    else if (agrippe) aide = `${nomDe(agrippe.id)} est agrippé ! Frappe ce qui le tient.`;
    else if (s.b?.ga && !(s.b.d > 0)) aide = 'Un mirmillon couvre le centaure de son bouclier ! Passe de l\'autre côté.';
    else if (s.ea?.st === 'monte') aide = 'L\'eau monte ! Rejoins un îlot éclairé.';
    else if (s.b?.lu === etat.moi && s.b.lu) aide = s.b.fu ? 'Il va te voler un pouvoir ! Passe derrière un rayonnage pour casser le fil.' : 'L\'Archiviste te lit ! Passe derrière un rayonnage pour casser le fil.';
    else if (me.si > 0) aide = 'Réduit au silence ! Plus de pouvoirs, mais tu peux attaquer et esquiver.';
    else if (me.vo && me.vo[2] - me.vo[1] < 5) aide = `${POUVOIRS[me.vo[0]].nom} : pouvoir volé ! Une parade parfaite quand il le lance te le rend.`;
    else if (s.b?.k === 'mangeur' && !(s.b.d > 0) && aideAstres(s, me)) aide = aideAstres(s, me);
    else if (s.b?.st === 'epuise' && !(s.b.d > 0)) aide = 'Il est épuisé ! C\'est le moment de l\'achever.';
    else if (s.b?.rf && !(s.b.d > 0)) aide = 'Il lance toutes ses pages ! Tiens bon : au bout, il sera épuisé.';
    else if (s.m.some(m => m.k === 'illusion')) aide = 'Lequel est le vrai Vélin ? Lui seul a une ombre.';
    else if (s.b?.bo && !(s.b.d > 0)) aide = 'Brise son bouclier avant qu\'il n\'éclate !';
    else if (s.b?.k === 'archiviste' && ['range', 'cri'].includes(s.b.st)) aide = 'Les rayonnages vont bouger ! Écarte-toi des emplacements marqués.';
  }
  // Encre de l'Engloutisseuse : l'écran est entièrement couvert, sauf un petit cercle autour de soi, jusqu'au dernier quart de seconde
  const encre = me && me.e === 'ok' ? Math.min(1, (me.en || 0) / 0.25) : 0;
  $('encre').style.opacity = encre;
  if (encre > 0) { const q = etat.pred || me, p = rendu.versEcran(q.x, q.y, 1.1); $('encre').style.setProperty('--x', p.x + 'px'); $('encre').style.setProperty('--y', p.y + 'px'); }
  $('aide-jeu').textContent = aide;
  // Au début du niveau 8, en petit : où les tirs touchent vraiment (TIRS.coeur)
  $('note-jeu').textContent = me && me.e === 'ok' && s.b?.k === 'mangeur' && !(s.b.d > 0) && s.pt < 30 ? 'Les tirs ne te touchent qu\'au point central de ton personnage.' : '';
  // Noms au-dessus des têtes
  const vus = new Set();
  for (const j of E.j) {
    if (j.e === 'mort') continue;
    vus.add(j.id);
    let el = noms.get(j.id);
    if (!el) { el = document.createElement('span'); $('noms').append(el); noms.set(j.id, el); }
    const p = rendu.versEcran(j.x, j.y, 2.7);
    el.style.visibility = rendu.visible(j.x, j.y) ? '' : 'hidden';      // dans le noir du puits, on ne se voit plus
    el.textContent = nomDe(j.id); el.style.color = couleur(j.id);
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  }
  for (const [id, el] of noms) if (!vus.has(id)) { el.remove(); noms.delete(id); }
}

// ---------- boucle ----------
const rendu = creerRendu(scene);
const compteur = creerCompteur($('fps'));
// Banc d'essai de performances (/?banc, ou /?banc=auto pour lancer la montée tout de suite)
const banc = params.has('banc') ? (await import('./banc.js')).creerBanc({ panneau: $('banc'), compteur }) : null;
if (banc) { $('accueil').hidden = true; $('banc').hidden = false; }
// Sons : calculés dès l'accueil, en tâche de fond. Le banc d'essai s'en passe, pour ne pas fausser ses mesures
const sons = banc ? null : creerSons({
  reglages: await fetch('/data/sons.json').then(r => r.json()).catch(e => { console.warn('data/sons.json illisible, volumes par défaut : ' + e.message); return {}; }),
  ecran: rendu.versEcran, mouille: (x, y, n) => eauY(n) - solY(x, y) > 0.08,
  // Niveau 6 : le point le plus proche des rigoles en feu
  brasier: (l, p) => l.map(i => { const z = ARENES.echafaud.rigoles[i], C = Math.cos(z.a), S = Math.sin(z.a), u = Math.max(0, Math.min(z.l, (p.x - z.x) * C + (p.y - z.y) * S)); return { x: z.x + C * u, y: z.y + S * u }; }).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0],
});
if (sons) {
  sons.preparerArene((episodesJ.episodes.find(e => e.numero === profil.episode) || episodesJ.episodes[0]).arene);
  for (const id of ['a-son', 'm-son']) reglageSon($(id), sons);
  addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && !b.disabled && !b.closest('#ecoute .liste')) sons.jouer(b.closest('#n-choix') ? 'choix' : 'clic'); }, true);
  addEventListener('keydown', e => { if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && e.key.toLowerCase() === 'm' && !['INPUT', 'SELECT'].includes(e.target.tagName)) sons.muet = !sons.muet; });
}
// Page d'écoute (/?sons) : chaque bruitage un par un
if (sons && params.has('sons')) { $('accueil').hidden = true; $('ecoute').hidden = false; (await import('./ecoute.js')).creerEcoute($('ecoute'), sons); }
let avant = performance.now(), accu = 0;
function boucle(now) {
  requestAnimationFrame(boucle);      // demandée d'abord : une erreur dans une image ne fige pas le jeu
  const dt = Math.min(0.1, (now - avant) / 1000); avant = now;
  const t0 = performance.now();
  if (banc) {
    rendu.image(now / 1000, dt, banc.etat(dt), 'banc', ['banc']);
  } else if (etat.enJeu && etat.dernier) {
    accu += dt;
    let n = 0;
    while (accu >= DT && n < 4) { echantillonner(); accu -= DT; n++; }
    if (n === 4) accu = 0;
    // Horloge serveur estimée, avancée en continu et recalée doucement sur les instantanés
    etat.horloge += dt;
    const der = etat.dernier.h;
    etat.horloge += (der - etat.horloge) * Math.min(1, dt * 2);
    const rt = etat.horloge - DELAI_INTERP;
    while (etat.evs.length && etat.evs[0].ts <= rt) {
      const e = etat.evs.shift();
      if (e.k === 'trouavale' && e.id === etat.moi) etat.avale = true; else if (e.k === 'episode') etat.avale = false;
      if (e.k === 'episode') { rendu.vider(); }
      rendu.evenement(e, etat.moi);
      if (rt - e.ts < 0.5) sons?.evenement(e, etat.moi);      // au retour d'un onglet caché, le retard accumulé ne sort pas d'un coup
    }
    const E = etatAffiche(rt);
    // Le joueur local est affiché à sa position prédite (+ correction lissée)
    const k = Math.exp(-dt * 12); etat.decal.x *= k; etat.decal.y *= k;
    const me = E.j.find(j => j.id === etat.moi), srvMe = etat.dernier.j.find(j => j.id === etat.moi);
    if (me && srvMe && etat.pred && srvMe.e === 'ok') {
      Object.assign(me, srvMe, { x: etat.pred.x + etat.decal.x, y: etat.pred.y + etat.decal.y, a: etat.pred.aim, ro: etat.pred.roll, rx: etat.pred.rx, ry: etat.pred.ry, ch: Math.max(0, etat.pred.charge), mv: etat.pred.mv });
    } else if (me && srvMe) Object.assign(me, srvMe);
    // Les tirs du niveau 8 sont montrés à l'instant que vit le joueur local : celui où le serveur recevra ses dernières touches
    avance += (Math.min(0.25, etat.enAttente.length * DT) - avance) * Math.min(1, dt * 3);
    E.tirs = tirs.avancer(etat.horloge + avance, dt); E.perdus = tirs.perdus.splice(0);
    rendu.image(now / 1000, dt, E, etat.moi, etat.ordre);
    sons?.image(dt, E, etat.moi);
    majHud(E, etat.dernier);
  } else {
    rendu.image(now / 1000, dt, { j: [], m: [], b: null, f: [], z: [] }, null, []);
    sons?.image(dt, null);
  }
  compteur.image(now, performance.now() - t0, rendu.infos());
}
requestAnimationFrame(boucle);

// Pour les tests automatisés
window.__jeu = { etat, rendu, compteur, banc, sons };

// Lien d'invitation : on rejoint directement si on a déjà un nom
if (params.get('salon') && profil.nom) $('rejoindre').click();
