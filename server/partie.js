// Simulation autoritaire d'une partie (un salon en jeu). Tourne à tick fixe sur le serveur.
// Reprend la logique de combat de la maquette (squelettes, Gardien, flèches) en multijoueur.
// L'archer tire des flèches et le mage des projectiles de feu (stepFleches) ; le barbare et le paladin frappent au corps à corps (frapper).
// Les protections du paladin (soins, bouclier sacré, aura, parade de face) sont regroupées dans une section à part.
// La parade parfaite (esquive au dernier moment : ennemi ralenti, ressource rendue) a aussi sa section ; réglages dans data/pouvoirs.json.
// Le boss du niveau 4 (la Matriarche : œufs, toiles, poison) est dans matriarche.js.
// Niveau 2 : marée, noyés et joueurs agrippés dans crypte.js, boss (l'Engloutisseuse : tentacules, encre) dans pieuvre.js.
// Les bots alliés sont des joueurs comme les autres (j.bot) : bots.js leur fournit leurs entrées à chaque pas.
// Niveau 3 : gladiateurs, filets et flèches dans gladiateurs.js, boss (le centaure, qui ne s'arrête jamais) dans centaure.js.
// Niveau 5 : grimoires volants dans grimoires.js, boss (l'Archiviste, qui copie les pouvoirs des joueurs) dans archiviste.js et copies.js.
// Niveau 6 : les jumeaux du bourreau dans jumeaux.js, les pièges de leur salle dans pieges.js. Un boss peut avoir plusieurs corps : tout ce qui le frappe passe par corps() et entamer().
// Niveau 7 : la torche, les braseros, le noir et le couloir d'apprentissage dans puits.js, boss (le Rampant) dans rampant.js.
// Niveau 8 : des centaines de tirs et les comètes dans astres.js, boss (le Mangeur d'astres, ses planètes et ses attaques) dans mangeur.js.

import { cl, hyp, distanceLibre, areneDe, borner, horsMurs, collision, surSol, longer, dansPilier, vueLibre, bougerJoueur, demarrerCharge } from '../shared/arene.js';
import { statsJoueur, pouvoirsJoueur } from '../shared/stats.js';
import { creerMatriarche, stepMatriarche, stepOeufs, stepJets, stepNappes, ouvrirCocon, frapperCocon, seDebattre } from './matriarche.js';
import { debutMaree, stepMaree, stepNoye, stepPrises, seDegager, lacher, etreinte } from './crypte.js';
import { creerPieuvre, stepPieuvre, stepEncres, touchable, pointProche, blesserTentacule, tentaculesVues, encresVues } from './pieuvre.js';
import { stepGladiateur, stepTraits, traitsVus, gestesVus, passeBouclier, gardeDevant, gardeVisible } from './gladiateurs.js';
import { creerCentaure, stepCentaure, stepNuages, annoncesCentaure, pointCorde, couperCorde } from './centaure.js';
import { stepGrimoire, maudire } from './grimoires.js';
import { stepSorts, rendre } from './copies.js';
import { creerArchiviste, stepArchiviste, stepIllusion, eclater, annoncesArchiviste, archivisteVu, illusionVue, sortsVus } from './archiviste.js';
import { stepPieges, piegesVus, annoncesPieges } from './pieges.js';
import { creerJumeaux, stepJumeaux, annoncesJumeaux, jumeauxVus, liensJumeaux, partRecue, sentir, abattre, sArracher } from './jumeaux.js';
import { debutPuits, stepPuits, manierTorche, lacherTorche, couperGeste, ombre, tapi, puitsVu, joueurVu, annoncesPuits, lienCage } from './puits.js';
import { creerRampant, stepRampant, partRampant, ressentir, annoncesRampant, rampantVu, lienMain, toutLacher } from './rampant.js';
import { debutAstres, astresVus, stepComete } from './astres.js';
import { creerMangeur, stepMangeur, stepTirs, avaler, finirMangeur, partMangeur, retenir, liensMangeur, annoncesMangeur, mangeurVu } from './mangeur.js';
import { penserBots } from './bots.js';
import { inventaire, employer, allumerLuciole, renaitra, stepLuciole, memoriser, stepTracte, tenirBon, stepIvresse, abri, stepRenvoyes } from './consommables.js';
import { stepFamiliers, familiersVus } from './diablotin.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;

export function tourner(a, cible, pas) {
  const d = ((cible - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + cl(d, -pas, pas);
}

// Écart entre deux directions, de 0 à π
const ecartAngle = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);

export class Partie {
  /**
   * @param donnees  données JSON indexées (personnages, pouvoirs, episodes, levelup)
   * @param opts     { episode, alea (fonction 0..1), surProfil(id, profil) }
   */
  constructor(donnees, opts = {}) {
    this.d = donnees;
    this.alea = opts.alea || Math.random;
    this.surProfil = opts.surProfil || (() => {});
    this.regles = donnees.episodes.regles;
    this.joueurs = new Map();
    this.mobs = [];
    this.fleches = [];
    this.zones = [];
    this.oeufs = [];    // œufs de la Matriarche (en vol puis au sol)
    this.jets = [];     // projectiles de toile
    this.bombes = [];   // explosions qui se préparent (squelettes explosifs)
    this.nappes = [];   // zones au sol des monstres : toile (ralentit) et poison
    this.eau = null;    // marée de la crypte : { n (niveau), st, t }
    this.tentacules = [];
    this.encres = [];   // boules d'encre de la pieuvre
    this.traits = [];   // projectiles du niveau 3 : filets, flèches du centaure
    this.sacs = {};     // tirages des vagues à plusieurs monstres
    this.nuages = [];   // sable soulevé par le centaure
    this.brisees = 0;   // colonnes que le centaure a renversées (un bit chacune) ; dans la bibliothèque, plan des rayonnages
    this.sorts = [];    // niveau 5 : zones que l'Archiviste prépare ou entretient au sol
    this.familiers = [];    // diablotins des mages
    this.renvoyes = [];     // projectiles renvoyés par un miroir de poche
    this.boss = null;
    this.ev = [];
    this.temps = 0;
    this.tick = 0;
    this.nid = 1;
    this.episode = opts.episode || 1;
    this.phase = 'niveau';
    this.phaseT = 0;
  }

  rnd(a, b) { return a + this.alea() * (b - a); }

  // ---------- configuration de l'épisode ----------
  confEpisode() {
    const eps = this.d.episodes.episodes;
    const i = Math.min(this.episode, eps.length) - 1;
    const extra = Math.max(0, this.episode - eps.length);
    return { ...eps[i], mult: Math.pow(this.d.episodes.difficulteApresDernier, extra) };
  }

  get arene() { return areneDe(this.confEpisode().arene, this.brisees); }

  // ---------- joueurs ----------
  ajouterJoueur(id, nom, profil, bot = false) {
    const enCombat = this.phase === 'entree' || this.phase === 'boss';
    const j = {
      id, nom, profil, bot, r: 12, x: 0, y: 0, aim: 0, hp: 1, res: 0, resD: 0, roll: 0, rx: 1, ry: 0, kx: 0, ky: 0,
      inv: 0, hurt: 0, cd: 0, cds: [], etat: enCombat ? 'mort' : 'ok', saigne: 0, relev: 0, mv: 0, lent: 0, lentK: 0.6, imm: 0, repit: 0, poison: 0, vx: 0, vy: 0,
      boosts: {}, file: [], ack: 0, conso: new Set(), lv: null, tir: 0, cocon: null, salve: -9, debat: false,
      prise: null, encre: 0, eau: 0, eauK: 1,      // agrippé, aveuglé, niveau de l'eau (crypte)
      lien: null,      // chaîne de l'exécution : { x, y, l : il ne peut pas s'éloigner plus, hp, max }
      silence: 0,      // temps pendant lequel il ne peut lancer aucun pouvoir (bibliothèque)
      vole: null,      // pouvoir que l'Archiviste lui a volé : { p, t : temps avant qu'il revienne }
      rollCd: 0, charge: 0, chargeV: 0, chargeP: null, coup: 0, tourb: null, fracas: null,      // corps à corps (barbare)
      bouclier: null, aura: 0,      // protections reçues d'un paladin
      geste: null, noir: 0, mains: 0,      // puits sans lumière : torche qu'il prend ou pose { q, t, d }, temps passé dans le noir, saisi par des mains
      // Consommables en cours : luciole qui va le relever { i, t, pv }, miroir armé { i, secondes }, hydromel { t, etourdi }, étourdissement, grappin qui le tire
      // à terre { de, v, t }, positions et PV des dernières secondes (sablier), nombre de retours en arrière
      luciole: null, miroir: null, increvable: null, etourdi: 0, tracte: null, memoire: [], sauts: 0,
      parade: null,      // esquive qui vient de partir : { t (temps restant pour qu'elle soit parfaite), x, y (point de départ), gain }
    };
    this.joueurs.set(id, j);
    this.recalculer(j);
    this.placer(j, this.joueurs.size - 1);
    if (this.phase === 'niveau') this.genererNiveau(j);
    if (enCombat) j.hp = 0;
    return j;
  }

  retirerJoueur(id) {
    const j = this.joueurs.get(id);
    if (j) { lacher(this, j); lacherTorche(this, j); }
    this.joueurs.delete(id);
  }

  // Un joueur arrive alors que le salon est plein : il prend la place d'un bot, là où celui-ci en est
  remplacerBot(idBot, id, nom, profil) {
    const b = this.joueurs.get(idBot), j = this.ajouterJoueur(id, nom, profil);
    if (this.phase !== 'niveau') Object.assign(j, { x: b.x, y: b.y, aim: b.aim, etat: b.etat, hp: j.st.pvMax * b.hp / b.st.pvMax, saigne: b.saigne, relev: b.relev, inv: 1.5 });
    this.retirerJoueur(idBot);
    return j;
  }

  recalculer(j) {
    const b = {};
    for (const [k, v] of Object.entries(j.boosts)) if (v.t > 0) b[k] = v.v;
    const pvAvant = j.st ? j.st.pvMax : 0;
    j.st = statsJoueur(this.d, j.profil, b);
    j.pv = pouvoirsJoueur(this.d, j.profil);
    while (j.cds.length < j.pv.length) j.cds.push(0);
    if (pvAvant && j.st.pvMax > pvAvant) j.hp += j.st.pvMax - pvAvant;
  }

  placer(j, i) {
    const departs = this.arene.departs, p = departs[i % departs.length];
    Object.assign(j, { x: p.x, y: p.y, aim: 0, hp: j.st.pvMax, res: j.st.ressourceMax, resD: 0, roll: 0, kx: 0, ky: 0, inv: 1, hurt: 0,
      cd: 0, etat: 'ok', saigne: 0, relev: 0, lent: 0, imm: 0, repit: 0, poison: 0, vx: 0, vy: 0, boosts: {}, cocon: null, prise: null, encre: 0, silence: 0, vole: null, salve: -9, rollCd: 0, bouclier: null, aura: 0, lien: null,
      luciole: null, miroir: null, increvable: null, etourdi: 0, tracte: null, memoire: [] });
    this.interrompre(j);
    j.cds = j.cds.map(() => 0);
    j.conso = new Set();
    this.recalculer(j);
  }

  // Coupe les attaques en cours du barbare et la parade (à terre, emballé, nouvel épisode)
  interrompre(j) { j.charge = j.coup = 0; j.chargeP = j.tourb = j.fracas = j.parade = null; }

  entree(id, e) {
    const j = this.joueurs.get(id);
    if (!j || typeof e !== 'object') return;
    const n = v => (Number.isFinite(v) ? v : 0);
    j.file.push({
      seq: n(e.seq) | 0, mx: cl(n(e.mx), -1, 1), my: cl(n(e.my), -1, 1), aim: n(e.aim),
      fire: !!e.fire, roll: !!e.roll, pw: Array.isArray(e.pw) ? e.pw.slice(0, 4).map(Boolean) : [],
      use: Number.isInteger(e.use) ? e.use : -1, rel: !!e.rel, ax: n(e.ax), ay: n(e.ay),
    });
    if (j.file.length > 8) j.file.splice(0, j.file.length - 8);
  }

  passif(j) { return this.d.personnages[j.profil.perso || 'archer'].passif; }

  // ---------- level up ----------
  genererNiveau(j, exclure = []) {
    const perso = this.d.personnages[j.profil.perso || 'archer'];
    const pouvoirs = new Set(j.pv.map(p => p.id));
    const talents = j.st.talents;
    const pool = this.d.levelup.objets.filter(o => {
      if (exclure.includes(o.id)) return false;
      if (o.perso && o.perso !== (j.profil.perso || 'archer')) return false;      // récompense réservée à un autre personnage
      if (o.sousType === 'pouvoir') return !pouvoirs.has(o.pouvoir) && pouvoirs.size < perso.maxPouvoirs;
      if (o.sousType === 'upgrade') return pouvoirs.has(o.requiert) && !(j.profil.choix || []).includes(o.id);
      if (o.talent) return !talents.has(o.talent);
      return true;
    });
    const choix = [];
    const n = Math.min(this.d.levelup.choixParNiveau, pool.length);
    while (choix.length < n) {
      const o = pool.splice(Math.floor(this.alea() * pool.length), 1)[0];
      choix.push(o.id);
    }
    j.lv = { choix, relances: j.lv ? j.lv.relances : this.d.levelup.relancesParNiveau, fait: false };
  }

  relancer(id) {
    const j = this.joueurs.get(id);
    if (!j || !j.lv || j.lv.fait || j.lv.relances <= 0) return false;
    j.lv.relances--;
    const anciens = j.lv.choix;
    this.genererNiveau(j, anciens);
    if (j.lv.choix.length === 0) this.genererNiveau(j);
    return true;
  }

  choisir(id, objet) {
    const j = this.joueurs.get(id);
    if (!j || !j.lv || j.lv.fait || !j.lv.choix.includes(objet)) return false;
    const o = this.d.objetsParId[objet];
    const p = j.profil;
    p.choix = [...(p.choix || []), objet];
    if (o.pouvoir) p.pouvoirs = [...(p.pouvoirs && p.pouvoirs.length ? p.pouvoirs : this.d.personnages[p.perso || 'archer'].pouvoirs), o.pouvoir];
    p.niveau = (p.niveau || 1) + 1;
    j.lv.fait = true;
    this.recalculer(j);
    j.hp = j.st.pvMax;
    j.res = j.st.ressourceMax;
    this.surProfil(id, p);
    return true;
  }

  // ---------- déroulé de l'épisode ----------
  debutEpisode() {
    const c = this.confEpisode();
    const n = Math.max(1, this.joueurs.size);
    let i = 0;
    for (const j of this.joueurs.values()) this.placer(j, i++);
    this.mobs = []; this.fleches = []; this.zones = []; this.oeufs = []; this.jets = []; this.nappes = []; this.bombes = []; this.tentacules = []; this.encres = []; this.traits = []; this.nuages = []; this.sorts = []; this.familiers = []; this.renvoyes = []; this.sacs = {}; this.boss = null; this.brisees = 0;
    debutMaree(this);
    this.pieges = null; for (const j of this.joueurs.values()) j.trou = null;
    debutPuits(this); debutAstres(this);
    this.attenteBoss = this.regles.delaiBoss;
    this.phase = 'entree';
    this.phaseT = 0;
    this.aSpawner = c.vague.nombre + c.vague.parJoueurEnPlus * (n - 1);
    this.spawnT = 0;
    this.ev.push({ k: 'episode', n: this.episode });
  }

  passerPhase(phase) {
    this.phase = phase;
    this.phaseT = 0;
    if (phase === 'niveau') { this.familiers = []; for (const j of this.joueurs.values()) { j.lv = null; this.genererNiveau(j); } }
    this.ev.push({ k: 'phase', phase });
  }

  // ---------- combat : utilitaires ----------
  // Le groupe a perdu quand plus personne n'est debout ni sur le point de renaître (luciole), ou quand il ne reste que des bots et plus aucun joueur à relever
  perdu() {
    const humains = [...this.joueurs.values()].filter(j => !j.bot);
    return this.joueurs.size > 0 && (![...this.joueurs.values()].some(j => j.etat === 'ok' || renaitra(j)) || humains.length > 0 && humains.every(j => j.etat === 'mort'));
  }

  joueursActifs() { return [...this.joueurs.values()].filter(j => j.etat === 'ok'); }

  // Joueurs debout qui ne sont pas dans un cocon ; s'il n'y en a aucun, tous les joueurs debout
  joueursLibres() { const l = this.joueursActifs(), libres = l.filter(j => !j.cocon); return libres.length ? libres : l; }

  /** Tant qu'un joueur est enchaîné au billot, tout le groupe doit frapper au même endroit : personne ne blesse ses alliés */
  get paix() { return this.boss?.scene?.nom === 'execution' && [...this.joueurs.values()].some(j => j.lien); }
  /** Condamné ameuté pendant l'exécution : un sur deux vise le joueur enchaîné, les autres le plus proche de ses alliés */
  proieDe(m) {
    if (!m.hargne) return null;
    const l = this.joueursActifs(), lie = l.find(j => j.lien), libres = l.filter(j => j !== lie);
    return !lie || !libres.length || m.id % 2 === 0 ? lie : libres.sort((a, b) => hyp(a.x - m.x, a.y - m.y) - hyp(b.x - m.x, b.y - m.y))[0];
  }

  plusProche(x, y) {
    let best = null, bd = 1e9;
    for (const j of this.joueurs.values()) {
      if (j.etat !== 'ok') continue;
      const d = hyp(j.x - x, j.y - y);
      if (d < bd) { bd = d; best = j; }
    }
    return best;
  }

  blesserJoueur(j, d, sx, sy, ami = false) {
    if (j.etat !== 'ok' || this.esquive(j) || j.inv > 0) return false;
    let reel = d * (j.cocon ? this.d.episodes.monstres.matriarche.cocon.degatsRecus : 1) * (j.roll > 0 ? j.st.garde.degatsRecus : 1) * this.armure(j);
    reel = this.absorber(j, reel);
    if (reel <= 0) { j.inv = ami ? 0.3 : 0.6; this.ev.push({ k: 'absorbe', x: r1(j.x), y: r1(j.y), id: j.id }); return true; }      // tout est allé dans le bouclier sacré : ni blessure ni recul
    if (j.st.talents.has('egide')) { const absorbe = Math.min(j.res, reel * 0.3); j.res -= absorbe; reel -= absorbe; }      // mage : la mana encaisse une part
    j.hp -= reel;
    j.inv = ami ? 0.3 : 0.6;
    j.hurt = 0.2;
    this.ev.push({ k: 'phit', x: r1(j.x), y: r1(j.y), id: j.id });
    if (!ami) couperGeste(j);
    const dx = j.x - sx, dy = j.y - sy, l = hyp(dx, dy) || 1, f = ami ? 120 : 260;
    if (!j.cocon && !j.prise) { j.kx = dx / l * f; j.ky = dy / l * f; }
    if (j.hp <= 0) this.tomber(j);
    return true;
  }

  tomber(j) {
    if (tenirBon(this, j)) return;      // hydromel enragé
    j.hp = 0;
    j.etat = 'aterre';
    j.saigne = this.regles.saignement;
    j.relev = 0;
    j.roll = 0;
    j.lent = j.imm = j.poison = j.encre = j.silence = 0;
    j.cocon = j.bouclier = j.prise = j.lien = j.trou = j.increvable = j.tracte = null;
    j.etourdi = 0; j.memoire = [];
    this.interrompre(j);
    allumerLuciole(this, j);
    this.ev.push({ k: 'pdown', x: r1(j.x), y: r1(j.y), id: j.id });
  }

  // Mort sur le coup : personne ne peut le relever, et ni la luciole ni l'hydromel n'y changent rien
  perir(j) {
    j.increvable = null; this.tomber(j); this.ev.pop();
    j.etat = 'mort'; j.saigne = 0;
    this.ev.push({ k: 'pdie', id: j.id, x: r1(j.x), y: r1(j.y), v: 1 });
  }

  // Dégâts continus (poison, étreinte) : pas de recul ni d'invincibilité, seuls la roulade et le cocon protègent
  drainer(j, d, poison = true) {
    if (j.etat !== 'ok' || this.esquive(j) || j.cocon) return;
    j.hp -= this.absorber(j, d * this.armure(j));
    if (poison) j.poison = 0.25;
    if (j.hp <= 0) this.tomber(j);
  }

  // La roulade et la téléportation rendent invincible, pas la charge au bouclier du paladin
  esquive(j) { return j.roll > 0 && !j.st.garde; }

  // Part des dégâts qui passe l'armure, celle de l'aura d'un paladin et la bannière sacrée comprises
  armure(j) { return 100 / (100 + Math.max(0, j.st.armure + j.aura)) * abri(this, j); }

  // ---------- parade parfaite ----------
  /**
   * À appeler quand un coup ennemi porte. Si le joueur a lancé son esquive juste avant, et que le coup l'aurait touché là où
   * il se tenait (ou, avec corps, le traverse pendant l'esquive), l'ennemi est ralenti. La ressource n'est rendue qu'une fois par esquive.
   * @param c       ennemi à ralentir (monstre ou boss)
   * @param touche  dit si le coup atteint un point { x, y }
   * @returns vrai si le coup est paré
   */
  parfaite(j, c, touche, corps = true) {
    const q = j.parade, R = this.d.pouvoirs.parade;
    if (!q || j.etat !== 'ok' || (j.inv > 0 && !q.gain) || !(touche(q) || corps && touche(j))) return false;      // déjà intouchable : il ne risquait rien
    if (c) c.fige = Math.max(c.fige, this.estBoss(c) ? R.dureeBoss : R.duree);
    if (q.gain) return true;
    q.gain = true;
    const avant = j.res;
    j.res = Math.min(j.st.ressourceMax, j.res + R.ressource[j.profil.perso || 'archer']);
    j.rollCd = 0;      // barbare : sa roulade est prête à resservir
    if (j.st.garde) j.inv = Math.max(j.inv, j.roll);      // paladin : sa charge le protège alors de tous les côtés, jusqu'au bout
    this.ev.push({ k: 'parfait', me: j.id, id: j.id, x: r1(j.x), y: r1(j.y), g: Math.round(j.res - avant), ex: c ? r1(c.x) : undefined, ey: c ? r1(c.y) : undefined });
    return true;
  }

  // ---------- corps du boss ----------
  /** Les corps du boss que l'on peut frapper : [corps, clé] ; un seul d'ordinaire, deux face aux jumeaux */
  corps() {
    const b = this.boss;
    if (!b || b.dead > 0) return [];
    return b.freres ? b.freres.filter(f => f.z < 30 && !f.genoux && !f.mort).map(f => [f, 'b' + f.frere]) : b.z < 30 && b.z > -12 ? [[b, 'b']] : [];      // sous le pont, on ne l'atteint plus
  }

  estBoss(c) { const b = this.boss; return !!b && (c === b || !!b.freres && b.freres.includes(c)); }

  /**
   * Retire des PV à un corps du boss. (x, y) : d'où vient le coup ; absent, on ne le sait pas.
   * @returns la part des dégâts qui est passée (les jumeaux en laissent passer moins hors de leur flanc ouvert, le Rampant presque rien dans le noir), 0 si le combat est gagné
   */
  entamer(c, d, x, y) {
    let part = 1;
    if (c.frere !== undefined) { part = partRecue(this, c, x, y); sentir(this, c, x, y, d, part); }
    if (c.k === 'rampant') { part = partRampant(this, c); ressentir(this, c, d * part); }
    if (c.k === 'mangeur') part = partMangeur(this, c);
    c.hp -= d * part;
    if (c.k === 'mangeur' && retenir(this, c)) return part;      // il ne meurt pas avant sa supernova
    if (c.hp > 0) return part;
    if (c.frere !== undefined ? abattre(this, c) : (this.tuerBoss(), true)) return 0;
    return part;
  }

  // D'où vient une zone au sol : du joueur qui l'a lancée
  source(id) { const j = this.joueurs.get(id); return j ? [j.x, j.y] : []; }

  // Coup d'un monstre prêt à frapper, dans le vide laissé par un joueur qui vient d'esquiver (p : sa cible, à la distance d)
  coupEsquive(m, s, p, d, defi) {
    for (const j of this.joueurs.values()) {
      const q = j.parade;
      if (!q || defi && defi !== j || j !== p && hyp(q.x - m.x, q.y - m.y) > d) continue;      // il visait quelqu'un d'autre
      if (this.parfaite(j, m, o => hyp(o.x - m.x, o.y - m.y) < m.r + j.r + s.portee, false)) { m.cd = s.cadence; m.atk = 0.25; }
    }
  }

  // Contact avec un boss qui marche
  contactBoss(b, degats) {
    for (const j of this.joueurs.values()) {
      const touche = o => hyp(o.x - b.x, o.y - b.y) < b.r + j.r + 6;
      if (!this.parfaite(j, b, touche, false) && j.etat === 'ok' && touche(j)) this.blesserJoueur(j, degats, b.x, b.y);
    }
  }

  // ---------- protections du paladin ----------
  alliesProches(j, rayon) { return this.joueursActifs().filter(a => a !== j && hyp(a.x - j.x, a.y - j.y) <= rayon); }

  // Le bouclier sacré encaisse d'abord, d'où que vienne le coup. @returns les dégâts qui restent
  absorber(j, d) {
    const b = j.bouclier;
    if (!b) return d;
    const pris = Math.min(b.pv, d);
    b.pv -= pris;
    if (b.pv <= 0) { j.bouclier = null; this.ev.push({ k: 'brise', x: r1(j.x), y: r1(j.y), id: j.id }); }
    return d - pris;
  }

  soigner(c, pv) {
    if (c.etat !== 'ok' || c.hp >= c.st.pvMax) return;
    c.hp = Math.min(c.st.pvMax, c.hp + pv);
    this.ev.push({ k: 'soin', id: c.id, x: r1(c.x), y: r1(c.y) });
  }

  // Coup de marteau qui a touché : soigne l'allié blessé le plus proche, ou le paladin s'il n'a aucun allié près de lui
  benir(j, at) {
    const proches = this.alliesProches(j, at.porteeSoin), dist = a => hyp(a.x - j.x, a.y - j.y);
    const c = proches.length ? proches.filter(a => a.hp < a.st.pvMax).sort((a, b) => dist(a) - dist(b))[0] : j;
    if (c) this.soigner(c, at.soin + (j.st.talents.has('benediction') ? 2 : 0));
  }

  // Passif « Aura sacrée » : armure des joueurs debout près d'un paladin, lui compris (deux auras ne s'ajoutent pas)
  stepAura() {
    const pa = this.d.pouvoirs.passifs.aura_sacree, paladins = this.joueursActifs().filter(j => this.passif(j) === 'aura_sacree');
    for (const j of this.joueurs.values()) j.aura = paladins.some(p => hyp(p.x - j.x, p.y - j.y) <= pa.rayon) ? pa.armure : 0;
  }

  // Charge au bouclier : arrête un projectile (jet de toile, tir ami) qui arrive de face. @returns vrai s'il est paré
  parer(a, rayon) {
    for (const j of this.joueurs.values()) {
      const g = j.st.garde;
      if (!g || j.etat !== 'ok' || j.roll <= 0 || a.own === j.id || a.soin || hyp(a.x - j.x, a.y - j.y) >= rayon + j.r + g.largeur) continue;
      if (ecartAngle(Math.atan2(-a.vy, -a.vx), Math.atan2(j.ry, j.rx)) > g.angle / 2) continue;
      this.ev.push({ k: 'pare', id: j.id, x: r1(a.x), y: r1(a.y) });
      return true;
    }
    return false;
  }

  // Sol consacré : brûle les ennemis sans les arrêter, casse les œufs, ouvre les cocons, soigne les alliés
  stepSol(z, dt) {
    const d = z.dps * dt, dedans = (c, marge = 0) => hyp(c.x - z.x, c.y - z.y) < z.r + marge;
    for (const m of this.mobs) if (dedans(m, m.r)) { m.hp -= d; m.sacre = 0.15; }
    for (const o of this.oeufs) if (o.vol <= 0 && dedans(o, o.r)) o.hp -= d;
    if (this.blesserTentacules(z, d)) return;
    const own = this.joueurs.get(z.own), seul = own && !this.alliesProches(own, z.portee).length;
    for (const j of this.joueursActifs()) {
      if (!dedans(j)) continue;
      if (j.cocon) frapperCocon(this, j, d);
      if (j !== own || seul) j.hp = Math.min(j.st.pvMax, j.hp + z.soin * dt);
    }
    for (const [b] of this.corps()) if (dedans(b, b.r)) { b.sacre = 0.15; if (!this.entamer(b, d, ...this.source(z.own)) && this.phase === 'victoire') return; }
  }

  /** Ce qu'un coup peut trancher ou briser : corde du centaure, fil et chaînes des jumeaux, planètes et rochers du Mangeur d'astres. { x, y, r (point le plus proche du coup), cle, q (matière), couper(d) } */
  liens(x, y, de) {
    const co = pointCorde(this, x, y, de);
    return co ? [{ ...co, cle: 'corde', q: 'corde', couper: d => couperCorde(this, d) }] : [...liensJumeaux(this, x, y), ...lienMain(this), ...lienCage(this), ...liensMangeur(this)];
  }

  // Zone au sol sur les tentacules de la pieuvre, et sur ce qui se tranche. @returns vrai si le boss en est mort
  blesserTentacules(z, d) {
    for (const co of this.liens(z.x, z.y, z.own)) if (hyp(co.x - z.x, co.y - z.y) < z.r + co.r) co.couper(d);
    return this.tentacules.some(T => { const c = pointProche(T, z.x, z.y); return hyp(c.x - z.x, c.y - z.y) < z.r + c.r && blesserTentacule(this, T, d); });
  }

  ralentir(j, duree, facteur) {
    // Deux ralentissements en même temps : on garde le plus fort
    j.lentK = j.lent > 0 ? Math.min(j.lentK, facteur) : facteur;
    j.lent = Math.max(j.lent, duree);
  }

  impact(x, y, r, d) {
    this.ev.push({ k: 'slam', x: r1(x), y: r1(y), r });
    for (const j of this.joueurs.values()) {
      const dedans = o => hyp(o.x - x, o.y - y) < r + j.r;
      if (!this.parfaite(j, this.boss, dedans) && dedans(j)) { this.blesserJoueur(j, d, x, y); ouvrirCocon(this, j); }     // le choc éventre un cocon
    }
    for (const m of this.mobs) if (hyp(m.x - x, m.y - y) < r + m.r) { m.hp -= 40; m.hurt = 0.15; }
  }

  /** Tire un projectile. opts.boum { rayon, degats, recul } : il explose au premier contact au lieu de blesser sa seule cible */
  tirer(j, ang, opts = {}) {
    const c = Math.cos(ang), s = Math.sin(ang), v = opts.vitesse || j.st.vitesseProjectile;
    this.fleches.push({
      id: this.nid++, x: j.x + c * 18, y: j.y + s * 18, vx: c * v, vy: s * v, ang, life: (opts.portee || j.st.portee) / v, dist: 0, r: opts.r || 4,
      own: j.id, soin: opts.soin || 0, dmg: j.st.degats * (opts.degats || 1), k: opts.k || 'n', perce: opts.perce ? new Set() : null, lent: opts.lent || 0,
      loin: this.passif(j) === 'oeil_de_faucon', feu: opts.feu ? this.flammes(j) : null, boum: opts.boum || null,
    });
  }

  // Passif « Œil de faucon » de l'archer : la flèche gagne en force avec la distance
  degatsFleche(a) {
    const pa = this.d.pouvoirs.passifs.oeil_de_faucon;
    return a.dmg * (a.loin && a.dist > pa.distance ? 1 + pa.bonus : 1);
  }

  // Passif « Embrasement » du mage : brûlure posée sur ce que touchent ses flammes (une nouvelle remplace l'ancienne)
  flammes(j) {
    if (this.passif(j) !== 'embrasement') return null;
    const pa = this.d.pouvoirs.passifs.embrasement;
    return { t: pa.duree, dps: j.st.degats * pa.degats };
  }

  // Fait brûler un monstre ou un boss pendant un pas, sans l'interrompre dans sa marche
  bruler(c, dt) {
    if (!c.feu) return;
    c.hp -= c.feu.dps * Math.min(dt, c.feu.t);
    c.feu.t -= dt;
    if (c.feu.t <= 0) c.feu = null;
  }

  // Explosion d'une boule de feu ou d'un météore du mage
  exploser(own, x, y, o) {
    const j = this.joueurs.get(own);
    ({ x, y } = borner(x, y, this.arene));
    this.ev.push({ k: 'boum', x: r1(x), y: r1(y), r: Math.round(o.rayon), de: own });
    if (j) this.frapper(j, { x, y, portee: o.rayon, degats: o.degats, recul: o.recul, feu: true, souffle: true });
  }

  toucheEnnemi(a) {
    const j = this.joueurs.get(a.own);
    if (j && j.st.talents.has('vampirisme') && j.etat === 'ok') j.hp = Math.min(j.st.pvMax, j.hp + 1);
  }

  // ---------- corps à corps (barbare) et attaques de zone (mage) ----------
  // Passif « Rage » : les dégâts montent à mesure que les PV baissent
  degatsMelee(j) {
    const rage = this.passif(j) === 'rage' ? this.d.pouvoirs.passifs.rage.bonus : 0;
    return j.st.degats * (1 + rage * cl(1 - j.hp / j.st.pvMax, 0, 1));
  }

  /**
   * Touche tout ce qui se trouve dans un disque ou un secteur : monstres, œufs, cocons, tentacules, boss et alliés (tir ami).
   * @param o { x, y, portee, ang, angle (ouverture, absent = tout autour), degats (multiplicateur), recul, lent, deja (Set : une seule touche par cible),
   *            feu (enflamme), souffle (explosion : repousse depuis son centre et non depuis le joueur), cibles (Set : seulement celles-ci, où qu'elles soient) }
   * @returns le nombre d'ennemis touchés (monstres, œufs, tentacules, boss)
   */
  frapper(j, o) {
    const d = this.degatsMelee(j) * o.degats, own = { own: j.id }, src = o.souffle ? o : j;
    let touches = 0;
    const atteint = (c, cle) => {
      if (o.cibles) return o.cibles.has(cle);
      if (o.deja && o.deja.has(cle)) return false;
      const dx = c.x - o.x, dy = c.y - o.y, l = hyp(dx, dy);
      if (l - c.r > o.portee) return false;
      // Une cible large est touchée dès que son bord entre dans l'arc
      if (o.angle && l > c.r && ecartAngle(Math.atan2(dy, dx), o.ang) > o.angle / 2 + Math.asin(Math.min(1, c.r / l))) return false;
      if (o.deja) o.deja.add(cle);
      return true;
    };
    const vers = c => Math.atan2(c.y - src.y, c.x - src.x);
    for (const m of this.mobs) {
      if (m.hp <= 0 || !atteint(m, m.id)) continue;
      const a = vers(m), passe = o.cibles ? 1 : passeBouclier(this, m, src.x, src.y);      // la foudre se moque des boucliers
      touches++;
      if (passe < 1) {      // coup pris sur le bouclier d'un gladiateur : ni recul, ni feu, ni givre
        m.hp -= d * passe; m.tueur = j.id; m.melee = o.souffle ? null : j.id;
        this.toucheEnnemi(own);
        this.ev.push({ k: 'bloque', x: r1(m.x - Math.cos(a) * m.r), y: r1(m.y - Math.sin(a) * m.r), id: m.id, me: m.melee || undefined });
        continue;
      }
      m.hp -= d; m.hurt = 0.2; m.tueur = j.id; m.melee = o.souffle ? null : j.id;      // melee : le navigateur de l'attaquant montre la mort sans attendre
      if (o.recul) { m.x += Math.cos(a) * o.recul; m.y += Math.sin(a) * o.recul; collision(m, this.arene); }
      if (o.lent) m.lent = o.lent;
      if (o.feu) m.feu = this.flammes(j);
      this.toucheEnnemi(own);
      this.ev.push({ k: 'hit', x: r1(m.x), y: r1(m.y), ang: r2(a), id: m.id, me: m.melee || undefined, de: j.id });
    }
    for (const e of this.oeufs) if (e.vol <= 0 && e.hp > 0 && atteint(e, e.id)) { touches++; e.hp -= d; this.toucheEnnemi(own); }
    const paix = this.paix;
    for (const a of this.joueurs.values()) {
      if (a === j || a.etat !== 'ok' || !atteint(a, a.id)) continue;
      if (a.cocon) { this.ev.push({ k: 'cocon', id: a.id, x: r1(a.x), y: r1(a.y) }); frapperCocon(this, a, d); continue; }
      if (!paix && this.blesserJoueur(a, d * this.regles.tirAmi, src.x, src.y, true)) {
        if (o.lent) this.ralentir(a, o.lent * 0.5, 0.6);
        this.ev.push({ k: 'ami', x: r1(a.x), y: r1(a.y), de: j.id, a: a.id });
      }
    }
    for (const T of this.tentacules) {
      const c = pointProche(T, o.x, o.y);
      if (!touchable(T) || !atteint(c, 't' + T.id)) continue;
      touches++;
      this.toucheEnnemi(own);
      this.ev.push({ k: 'entaille', x: r1(c.x), y: r1(c.y) });
      if (blesserTentacule(this, T, d)) break;
    }
    for (const co of this.liens(o.x, o.y, j.id)) if (atteint(co, co.cle)) { touches++; this.ev.push({ k: 'entaille', x: r1(co.x), y: r1(co.y), q: co.q }); co.couper(d); }
    for (const [b, cle] of this.corps()) {
      if (!atteint(b, cle)) continue;
      const a = vers(b);
      touches++;
      const garde = o.cibles ? null : gardeDevant(this, src.x, src.y);
      if (garde) {      // un mirmillon couvre le centaure de ce côté
        this.toucheEnnemi(own);
        this.ev.push({ k: 'bloque', x: r1(garde.m.x), y: r1(garde.m.y), id: garde.m.id, me: o.souffle ? undefined : j.id });
        this.entamer(b, d * garde.recu);
        return touches;
      }
      b.hurt = 0.1;
      if (o.lent) b.lent = o.lent * 0.5;
      this.toucheEnnemi(own);
      const src2 = o.souffle && hyp(b.x - o.x, b.y - o.y) < b.r ? j : src;      // explosion en plein sur lui : le côté est celui d'où elle a été lancée
      this.toucherBoss(b, d, src2.x, src2.y, o.feu ? this.flammes(j) : null, { x: b.x - Math.cos(a) * b.r, y: b.y - Math.sin(a) * b.r, ang: a });
      if (this.phase === 'victoire') return touches;
    }
    return touches;
  }

  /** Coup direct sur un corps du boss : dégâts, brûlure, et l'événement qui dit aux joueurs si c'est passé (fl : dans la plaie d'un jumeau, pr : ailleurs) */
  toucherBoss(b, d, x, y, feu, impact) {
    const part = b.k === 'rampant' ? partRampant(this, b) : b.k === 'mangeur' ? partMangeur(this, b) : b.frere === undefined ? 1 : partRecue(this, b, x, y);
    if (feu) b.feu = { ...feu, dps: feu.dps * part };
    this.ev.push({ k: 'bhit', x: r1(impact.x), y: r1(impact.y), ang: r2(impact.ang), mu: impact.mu, ...(b.k === 'rampant' || b.k === 'mangeur' ? { pr: part < 1 ? 1 : undefined } : b.frere === undefined ? undefined : { n: b.frere, fl: part >= 1 ? 1 : undefined, pr: part < 1 ? 1 : undefined }) });
    this.entamer(b, d, x, y);
  }

  /**
   * Chaîne d'éclairs du mage : la cible la plus proche de la visée, puis chaque fois la plus proche de la précédente.
   * Un pilier arrête la foudre. Le cocon d'un allié la conduit (il s'ouvre), un allié libre ne risque rien.
   * @returns les cibles dans l'ordre, [cible, clé de frapper], ou null s'il n'y a rien à portée
   */
  viserFoudre(j, p) {
    const reste = [...this.mobs.filter(m => m.hp > 0).map(m => [m, m.id]), ...this.oeufs.filter(o => o.vol <= 0 && o.hp > 0).map(o => [o, o.id]),
      ...this.joueursActifs().filter(a => a !== j && a.cocon).map(a => [a, a.id])];
    reste.push(...this.corps());
    for (const T of this.tentacules) if (touchable(T)) reste.push([pointProche(T, j.x, j.y), 't' + T.id]);
    for (const co of this.liens(j.x, j.y, j.id)) reste.push([co, co.cle]);
    const chaine = [];
    for (let de = j; chaine.length <= p.rebonds; de = chaine.at(-1)[0]) {
      let choix = -1, mieux = Infinity;
      reste.forEach(([c], i) => {
        const l = hyp(c.x - de.x, c.y - de.y), premier = de === j, ecart = premier ? ecartAngle(Math.atan2(c.y - j.y, c.x - j.x), j.aim) : 0;
        const note = l + ecart * 300;
        if (l - c.r > (premier ? p.portee : p.saut) || premier && ecart > 0.5 + Math.asin(Math.min(1, c.r / (l || 1))) || note >= mieux || !vueLibre(de.x, de.y, c.x, c.y, this.arene)) return;
        choix = i; mieux = note;
      });
      if (choix < 0) break;
      chaine.push(...reste.splice(choix, 1));
    }
    return chaine.length ? chaine : null;
  }

  // Attaques étalées dans le temps : coup de hache ou de marteau armé, tourbillon, charge, fracas
  stepMelee(j, dt) {
    const at = this.d.personnages[j.profil.perso || 'archer'].attaque;
    if (j.coup > 0) {
      j.coup -= dt;
      if (j.coup <= 0 && this.frapper(j, { x: j.x, y: j.y, portee: j.st.portee, ang: j.aim, angle: at.angle, degats: 1, recul: at.recul }) && at.soin) this.benir(j, at);
    }
    if (j.tourb) {
      const t = j.tourb;
      t.t -= dt; t.suivant -= dt;
      if (t.suivant <= 0 && t.coups > 0) { t.suivant += t.p.intervalle; t.coups--; this.frapper(j, { x: j.x, y: j.y, portee: t.p.rayon, degats: t.p.degats, recul: 6 }); }
      if (t.t <= 0) j.tourb = null;
    }
    if (j.chargeP) {
      const { p, deja } = j.chargeP;
      this.frapper(j, { x: j.x, y: j.y, portee: p.rayon, degats: p.degats, recul: p.recul, deja });
      if (j.charge <= 0) j.chargeP = null;
    }
    if (j.fracas) {
      const f = j.fracas, p = f.p;
      f.t -= dt;
      if (f.t <= 0) {
        const x = j.x + Math.cos(j.aim) * p.distance, y = j.y + Math.sin(j.aim) * p.distance;
        j.fracas = null;
        this.ev.push({ k: 'fracas', x: r1(x), y: r1(y), r: Math.round(p.rayon), de: j.id });
        this.frapper(j, { x, y, portee: p.rayon, degats: p.degats, recul: 10, lent: p.lent });
      }
    }
  }

  // ---------- pouvoirs et consommables ----------
  // Point visé par le curseur, ramené à la portée du pouvoir et dans la salle
  pointVise(j, e, max) {
    let x = Number.isFinite(e.ax) && e.ax ? e.ax : j.x + Math.cos(j.aim) * 200;
    let y = Number.isFinite(e.ay) && e.ay ? e.ay : j.y + Math.sin(j.aim) * 200;
    const d = hyp(x - j.x, y - j.y);
    if (d > max) { x = j.x + (x - j.x) / d * max; y = j.y + (y - j.y) / d * max; }
    return borner(x, y, this.arene);
  }

  lancerPouvoir(j, i, e) {
    const p = j.pv[i];
    if (!p || j.silence > 0 || j.vole?.p === p.id || j.cds[i] > 0 || j.res < p.cout || j.roll > 0 || j.charge > 0 || j.tourb || j.fracas) return;
    if (p.id === 'charge' && !demarrerCharge(j, j.aim, p.duree, p.vitesse)) return;      // englué : on ne peut pas charger
    const foudre = p.id === 'chaine_eclairs' ? this.viserFoudre(j, p) : null;
    if (p.id === 'chaine_eclairs' && !foudre) { this.ev.push({ k: 'rate', x: r1(j.x), y: r1(j.y), de: j.id }); return; }      // rien à portée : le pouvoir reste disponible
    j.cds[i] = p.cooldown * j.st.cooldown;
    j.res -= p.cout;
    j.resD = 0.6;
    const a = j.aim;
    switch (p.id) {
      case 'volee':
        for (let k = 0; k < p.fleches; k++) this.tirer(j, a + (k / (p.fleches - 1) - 0.5) * p.angle, { degats: p.degats });
        break;
      case 'fleche_percante':
        this.tirer(j, a, { degats: p.degats, vitesse: p.vitesse, perce: true, k: 'p' });
        break;
      case 'fleche_glacante':
        this.tirer(j, a, { degats: p.degats, lent: p.lent, k: 'g' });
        break;
      case 'pluie_de_fleches': {
        const { x, y } = this.pointVise(j, e, 420);
        this.zones.push({ id: this.nid++, x, y, r: p.rayon, delai: p.delai, tm: p.duree, dps: p.degatsParSeconde * j.st.degats / 12, own: j.id });
        break;
      }
      case 'tourbillon':
        j.coup = 0;
        j.tourb = { p, t: p.duree, suivant: 0.05, coups: Math.round(p.duree / p.intervalle) };
        break;
      case 'charge':
        j.coup = 0;
        j.inv = Math.max(j.inv, p.duree + 0.1);
        j.chargeP = { p, deja: new Set() };
        break;
      case 'fracas':
        j.coup = 0;
        j.fracas = { p, t: p.delai };
        break;
      case 'cri_de_guerre':
        for (const o of this.joueurs.values()) {
          if (o.etat !== 'ok' || hyp(o.x - j.x, o.y - j.y) > p.rayon) continue;
          o.boosts.criDegats = { v: p.degatsBoost, t: p.duree };
          o.boosts.criArmure = { v: p.armureBoost, t: p.duree };
          this.recalculer(o);
        }
        break;
      case 'sol_consacre':
        this.zones.push({ id: this.nid++, k: 's', x: j.x, y: j.y, r: p.rayon, delai: 0, tm: p.duree, dps: j.st.degats * p.degats, soin: p.soin, portee: this.d.personnages.paladin.attaque.porteeSoin, own: j.id });
        break;
      case 'bouclier_sacre': {      // l'allié le plus proche du curseur ; le paladin lui-même s'il est seul
        const v = this.pointVise(j, e, Infinity), dist = c => hyp(c.x - v.x, c.y - v.y);
        const c = this.alliesProches(j, p.portee).sort((c1, c2) => dist(c1) - dist(c2))[0] || j;
        c.bouclier = { pv: p.absorbe, max: p.absorbe, t: p.duree };
        this.ev.push({ k: 'protege', id: c.id, de: j.id, x: r1(c.x), y: r1(c.y) });
        break;
      }
      case 'marteau_de_lumiere':
        this.tirer(j, a, { degats: p.degats, vitesse: p.vitesse, portee: p.portee, r: 10, perce: true, soin: p.soin, k: 'l' });
        if (!this.alliesProches(j, p.portee).length) this.soigner(j, p.soin);
        break;
      case 'defi': {
        const b = this.boss;
        for (const m of this.mobs) if (hyp(m.x - j.x, m.y - j.y) <= p.rayon) m.defi = { id: j.id, t: p.duree };
        for (const c of b && b.dead <= 0 ? b.freres || [b] : []) if (hyp(c.x - j.x, c.y - j.y) <= p.rayon + c.r) c.defi = { id: j.id, t: p.duree };
        j.boosts.defi = { v: p.armureBoost, t: p.duree };
        this.recalculer(j);
        break;
      }
      case 'boule_de_feu':
        this.tirer(j, a, { vitesse: p.vitesse, r: 9, k: 'b', boum: p });
        break;
      case 'nova_de_givre':
        this.ev.push({ k: 'nova', me: j.id, x: r1(j.x), y: r1(j.y), r: Math.round(p.rayon) });
        this.frapper(j, { x: j.x, y: j.y, portee: p.rayon, degats: p.degats, recul: p.recul, lent: p.lent });
        break;
      case 'chaine_eclairs':
        this.ev.push({ k: 'foudre', me: j.id, id: j.id, pts: [[r1(j.x + Math.cos(a) * 18), r1(j.y + Math.sin(a) * 18)], ...foudre.map(([c]) => [r1(c.x), r1(c.y)])] });
        this.frapper(j, { x: j.x, y: j.y, cibles: new Set(foudre.map(([, cle]) => cle)), degats: p.degats });
        break;
      case 'meteore': {
        const { x, y } = this.pointVise(j, e, 420);
        this.zones.push({ id: this.nid++, k: 'm', x, y, r: p.rayon, delai: p.delai, delaiT: p.delai, boum: p, own: j.id });
        break;
      }
    }
    this.ev.push({ k: 'pouvoir', id: j.id, p: p.id, x: r1(j.x), y: r1(j.y), ang: r2(a) });
  }

  /** Consommable numéro idx de son inventaire. o : entrée du joueur (point visé par le curseur) */
  utiliser(j, idx, o = {}) {
    const inv = inventaire(this, j);
    if (idx < 0 || idx >= inv.length || j.conso.has(idx)) return;
    const e = this.d.objetsParId[inv[idx]].effet;
    if (!employer(this, j, e, o, idx)) { this.ev.push({ k: 'rate', x: r1(j.x), y: r1(j.y), de: j.id }); return; }      // impossible pour l'instant : il le garde
    j.conso.add(idx);
    if (e.soin) j.hp = Math.min(j.st.pvMax, j.hp + j.st.pvMax * e.soin);
    if (e.ressource) j.res = j.st.ressourceMax;
    if (e.regenBoost) j.boosts.regen = { v: e.regenBoost, t: e.duree };
    if (e.degatsBoost) j.boosts.degats = { v: e.degatsBoost, t: e.duree };
    if (e.armureBoost) j.boosts.armure = { v: e.armureBoost, t: e.duree };
    if (e.vitesseBoost) j.boosts.vitesse = { v: e.vitesseBoost, t: e.duree };
    this.recalculer(j);
    this.ev.push({ k: 'conso', id: j.id, o: inv[idx], x: r1(j.x), y: r1(j.y) });
  }

  // ---------- pas de simulation ----------
  step(dt) {
    this.temps += dt;
    this.tick++;
    this.phaseT += dt;
    const R = this.regles;
    penserBots(this, dt);

    // Phase de level up : on attend que tout le monde ait choisi
    if (this.phase === 'niveau') {
      for (const j of this.joueurs.values()) { j.file.length && (j.ack = j.file[j.file.length - 1].seq); j.file.length = 0; }
      if (this.joueurs.size && [...this.joueurs.values()].every(j => j.lv && j.lv.fait)) this.debutEpisode();
      return;
    }
    stepMaree(this, dt);
    if (this.phase === 'victoire') {
      if (this.phaseT > R.delaiVictoire) { this.episode++; this.eau = this.puits = null; this.passerPhase('niveau'); }      // ni l'eau de la crypte ni le puits n'existent dans l'épisode suivant
    }
    if (this.phase === 'echec') {
      if (this.phaseT > R.delaiEchec) this.debutEpisode();
    }

    this.stepJoueurs(dt);
    stepFamiliers(this, dt);
    this.stepFleches(dt);
    stepRenvoyes(this, dt);
    this.stepZones(dt);
    stepOeufs(this, dt);
    stepJets(this, dt);
    stepNappes(this, dt);
    stepEncres(this, dt);
    stepTraits(this, dt);
    stepNuages(this, dt);
    stepSorts(this, dt);
    if (this.phase === 'entree' || this.phase === 'boss') this.stepApparitions(dt);
    this.stepMobs(dt);
    this.stepBombes(dt);
    this.stepBoss(dt);
    stepTirs(this, dt);
    stepPrises(this, dt);
    stepPieges(this, dt);
    stepPuits(this, dt);

    if ((this.phase === 'entree' || this.phase === 'boss') && this.perdu()) {
      this.phase = 'echec'; this.phaseT = 0;
      this.ev.push({ k: 'phase', phase: 'echec' });
    }
  }

  stepJoueurs(dt) {
    const R = this.regles, ar = this.arene, eauK = this.eau ? this.confEpisode().maree.ralenti : 1;
    this.stepAura();
    for (const j of this.joueurs.values()) {
      j.eau = this.eau ? this.eau.n : 0; j.eauK = eauK; j.encre -= dt;
      if (j.bouclier && (j.bouclier.t -= dt) <= 0) j.bouclier = null;
      if (j.parade && (j.parade.t -= dt) < 1e-6) j.parade = null;
      if (j.vole && (j.vole.t -= dt) <= 0) rendre(this, j);
      for (const [k, b] of Object.entries(j.boosts)) {
        if (b.t > 0) { b.t -= dt; if (b.t <= 0) { delete j.boosts[k]; this.recalculer(j); } }
      }
      j.inv -= dt; j.hurt -= dt; j.lent -= dt; j.tir -= dt; j.imm -= dt; j.repit -= dt; j.poison -= dt; j.silence -= dt;
      for (let i = 0; i < j.cds.length; i++) j.cds[i] = Math.max(0, j.cds[i] - dt);

      if (j.etat !== 'ok') {
        j.file.length && (j.ack = j.file[j.file.length - 1].seq);
        j.file.length = 0;
        if (j.etat === 'aterre') {
          j.saigne -= dt;
          stepTracte(this, j, dt);
          stepLuciole(this, j, dt);
          if (j.etat === 'ok') continue;
          // Relève : un allié debout tout proche maintient la touche d'interaction
          let vitesse = 0;
          for (const o of this.joueurs.values()) {
            if (o === j || o.etat !== 'ok' || !o.relDemande) continue;
            if (hyp(o.x - j.x, o.y - j.y) < R.porteeRelever + j.r) vitesse = Math.max(vitesse, o.st.talents.has('secouriste') ? 2 : 1);
          }
          if (j.aura) vitesse *= this.d.pouvoirs.passifs.aura_sacree.releve;      // un paladin debout tout près
          j.relev = vitesse ? j.relev + dt * vitesse : Math.max(0, j.relev - dt);
          if (j.relev >= R.tempsRelever) {
            j.etat = 'ok'; j.hp = j.st.pvMax * R.pvRelever; j.inv = 1.5; j.relev = 0;
            this.ev.push({ k: 'releve', id: j.id, x: r1(j.x), y: r1(j.y) });
          } else if (j.saigne <= 0) {
            j.etat = 'mort';
            this.ev.push({ k: 'pdie', id: j.id, x: r1(j.x), y: r1(j.y) });
          }
        }
        continue;
      }

      stepIvresse(this, j, dt);
      // Emballé : immobilisé jusqu'à l'ouverture du cocon (qui finit par céder tout seul)
      if (j.cocon) { this.interrompre(j); j.imm = 0.5; j.cocon.t -= dt; if (j.cocon.t <= 0) ouvrirCocon(this, j); }

      // Entrées en attente : chaque entrée = un pas de 1/30 s (même calcul que la prédiction client).
      // On en applique au plus 2 par tick pour rattraper un retard sans permettre d'accélérer.
      let n = 0;
      let x0 = j.x, y0 = j.y;
      j.relDemande = false;
      while (j.file.length && n < 2) {
        const e = j.file.shift();
        n++;
        j.ack = e.seq;
        j.cd -= dt;      // compté en entrées, comme le fait le navigateur : sinon un clic arrivé un tick trop tôt affichait un coup sans effet
        j.aim = e.aim;
        j.relDemande = e.rel;
        const px = j.x, py = j.y;
        bougerJoueur(j, e, dt, j.st, ar);
        const appui = e.roll && !j.debat;
        j.debat = e.roll;
        if (j.etourdi > 0) { j.relDemande = false; continue; }      // il ne peut plus rien faire
        if (j.cocon) { j.relDemande = false; if (appui) seDebattre(this, j); continue; }      // ni tir, ni pouvoir, ni objet
        if (j.prise && appui) { if (j.prise.par === 'croc') sArracher(this, j); else seDegager(this, j); }
        if (j.evRoll) {
          j.evRoll = 0;
          j.parade = { t: this.d.pouvoirs.parade.fenetre, x: px, y: py, gain: false };
          if (j.st.teleport) { x0 += j.x - px; y0 += j.y - py; this.ev.push({ k: 'tp', id: j.id, x0: r1(px), y0: r1(py), x: r1(j.x), y: r1(j.y) }); }      // un saut n'est pas de la vitesse
          else this.ev.push({ k: 'roll', id: j.id, x: r1(j.x), y: r1(j.y) });
        }
        if (manierTorche(this, j, e)) { if (e.use >= 0) { const { sauts } = j, ax = j.x, ay = j.y; this.utiliser(j, e.use, e); if (j.sauts !== sauts) { x0 += j.x - ax; y0 += j.y - ay; } } continue; }      // il porte la torche : ni attaque ni pouvoir
        if (e.fire && j.cd <= 0 && j.roll <= 0 && j.charge <= 0 && !j.tourb && !j.fracas && j.res >= j.st.coutTir) {
          j.cd = j.st.cadence; j.res -= j.st.coutTir; j.resD = 0.45; j.tir = 0.2;
          const at = this.d.personnages[j.profil.perso || 'archer'].attaque;
          if (at.type === 'melee') {      // la hache touche un court instant après le début du geste
            j.coup = at.delai;
            this.ev.push({ k: 'coup', id: j.id, x: r1(j.x), y: r1(j.y), ang: r2(j.aim), r: j.st.portee, o: at.angle });
          } else {
            this.tirer(j, j.aim, at.type === 'feu' ? { k: 'f', r: 5, feu: true } : {});
            const c = Math.cos(j.aim), s = Math.sin(j.aim);
            this.ev.push({ k: 'shoot', id: j.id, x: r1(j.x + c * 20), y: r1(j.y + s * 20), ang: r2(j.aim) });
          }
        }
        e.pw.forEach((v, i) => v && this.lancerPouvoir(j, i, e));
        if (e.use >= 0) { const { sauts } = j, ax = j.x, ay = j.y; this.utiliser(j, e.use, e); if (j.sauts !== sauts) { x0 += j.x - ax; y0 += j.y - ay; } }
      }
      memoriser(this, j);
      this.stepMelee(j, dt);
      // Vitesse lissée : la Matriarche s'en sert pour anticiper ses tirs
      const k = Math.min(1, dt * 10);
      j.vx += ((j.x - x0) / dt - j.vx) * k; j.vy += ((j.y - y0) / dt - j.vy) * k;
      if (j.st.regenPV > 0) j.hp = Math.min(j.st.pvMax, j.hp + j.st.regenPV * dt);
    }
  }

  stepFleches(dt) {
    const ar = this.arene;
    for (let i = this.fleches.length - 1; i >= 0; i--) {
      const a = this.fleches[i];
      a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt; a.dist += hyp(a.vx, a.vy) * dt;
      let fin = a.life <= 0;
      const R = a.r || 4, fe = a.feu ? 1 : undefined, mu = a.fam ? 1 : undefined;      // rayon du projectile ; fe : étincelles de feu à l'écran ; mu : coup d'un diablotin, sans bruit
      if (ar.ciel && horsMurs(a.x, a.y, ar, -ar.ciel)) fin = true;      // niveau 8 : pas de mur, il se perd dans le vide
      else if (!ar.ciel && horsMurs(a.x, a.y, ar)) { const q = borner(a.x, a.y, ar); fin = true; this.ev.push({ k: 'spark', x: r1(q.x), y: r1(q.y), fe, de: a.own }); }
      if (!fin && dansPilier(a.x, a.y, ar)) { fin = true; this.ev.push({ k: 'spark', x: r1(a.x), y: r1(a.y), fe, de: a.own }); }
      if (!fin && avaler(this, a.x, a.y, R)) { this.fleches.splice(i, 1); continue; }      // niveau 8 : avalé par le trou noir, sans exploser
      if (!fin && !a.fam && this.parer(a, R)) { this.fleches.splice(i, 1); continue; }      // arrêté par le bouclier du paladin, sans exploser
      if (!fin) for (const m of this.mobs) {
        if (m.hp <= 0 || hyp(a.x - m.x, a.y - m.y) >= m.r + R || (a.perce && a.perce.has(m.id))) continue;
        if (a.boum) { fin = true; break; }
        const passe = a.perce ? 1 : passeBouclier(this, m, a.x - a.vx, a.y - a.vy);      // un tir perçant traverse aussi les boucliers
        if (passe < 1) {
          m.hp -= this.degatsFleche(a) * passe; m.tueur = a.own; m.melee = null;
          this.toucheEnnemi(a);
          this.ev.push({ k: 'bloque', x: r1(a.x), y: r1(a.y), id: m.id, mu });
          fin = true; break;
        }
        if (a.feu) m.feu = { ...a.feu };
        m.hp -= this.degatsFleche(a); m.hurt = 0.12; m.x += a.vx * 0.02; m.y += a.vy * 0.02;
        if (a.lent) m.lent = a.lent;
        m.tueur = a.own; m.melee = null;
        this.toucheEnnemi(a);
        this.ev.push({ k: 'hit', x: r1(a.x), y: r1(a.y), ang: r2(a.ang), fe, de: a.own });
        if (a.perce) a.perce.add(m.id); else { fin = true; break; }
      }
      if (!fin) for (const o of this.oeufs) {
        if (o.vol > 0 || o.hp <= 0 || hyp(a.x - o.x, a.y - o.y) >= o.r + R || (a.perce && a.perce.has(o.id))) continue;
        if (a.boum) { fin = true; break; }
        o.hp -= this.degatsFleche(a);
        this.toucheEnnemi(a);
        if (a.perce) a.perce.add(o.id); else { fin = true; break; }
      }
      if (!fin) for (const T of this.tentacules) {
        const c = pointProche(T, a.x, a.y), cle = 't' + T.id;
        if (!touchable(T) || hyp(a.x - c.x, a.y - c.y) >= c.r + R || (a.perce && a.perce.has(cle))) continue;
        if (a.boum) { fin = true; break; }
        this.toucheEnnemi(a);
        this.ev.push({ k: 'entaille', x: r1(a.x), y: r1(a.y), mu });
        if (blesserTentacule(this, T, this.degatsFleche(a))) return;      // le boss en est mort
        if (a.perce) a.perce.add(cle); else { fin = true; break; }
      }
      if (!fin && !a.soin) for (const co of this.liens(a.x, a.y, a.own)) {
        if (a.perce && a.perce.has(co.cle) || hyp(a.x - co.x, a.y - co.y) >= co.r + R) continue;
        if (a.boum) { fin = true; break; }
        this.ev.push({ k: 'entaille', x: r1(a.x), y: r1(a.y), q: co.q, mu }); co.couper(this.degatsFleche(a));
        if (a.perce) a.perce.add(co.cle); else { fin = true; break; }
      }
      let garde;
      if (!fin) for (const [b, cle] of this.corps()) {
        if (hyp(a.x - b.x, a.y - b.y) >= b.r + R || a.perce && a.perce.has(cle)) continue;
        if (a.boum) { fin = true; break; }
        this.toucheEnnemi(a);
        if (!a.perce && (garde = gardeDevant(this, a.x - a.vx, a.y - a.vy))) {
          this.ev.push({ k: 'bloque', x: r1(a.x), y: r1(a.y), id: garde.m.id, mu });
          this.entamer(b, this.degatsFleche(a) * garde.recu);
          fin = true; break;
        }
        b.hurt = 0.1;
        if (a.lent) b.lent = a.lent * 0.5;
        this.toucherBoss(b, this.degatsFleche(a), a.x - a.vx, a.y - a.vy, a.feu, { x: a.x, y: a.y, ang: a.ang, mu });
        if (a.perce) a.perce.add(cle); else { fin = true; break; }
      }
      // Tir ami : la flèche touche aussi les autres joueurs (pas celles d'un diablotin, qu'aucun joueur ne dirige)
      if (!fin && !a.fam) for (const j of this.joueurs.values()) {
        if (j.id === a.own || j.etat !== 'ok' || hyp(a.x - j.x, a.y - j.y) >= j.r + (j.cocon ? 8 : R - 1)) continue;
        if (a.boum) { if (!j.cocon && (this.esquive(j) || j.inv > 0)) continue; fin = true; break; }      // comme une flèche, elle traverse une esquive
        if (j.cocon) {      // la flèche d'un allié entame le cocon sans blesser celui qui est dedans
          if (a.perce && a.perce.has(j.id)) continue;
          this.ev.push({ k: 'cocon', id: j.id, x: r1(a.x), y: r1(a.y) });
          frapperCocon(this, j, this.degatsFleche(a));
          if (a.perce) { a.perce.add(j.id); continue; }
          fin = true; break;
        }
        if (a.soin) { if (!a.perce.has(j.id)) { a.perce.add(j.id); this.soigner(j, a.soin); } continue; }      // marteau de lumière : il soigne au lieu de blesser
        if (!this.paix && this.blesserJoueur(j, this.degatsFleche(a) * this.regles.tirAmi, a.x - a.vx * 0.05, a.y - a.vy * 0.05, true)) {
          if (a.lent) this.ralentir(j, a.lent * 0.5, 0.6);
          this.ev.push({ k: 'ami', x: r1(a.x), y: r1(a.y), de: a.own, a: j.id });
          fin = true; break;
        }
      }
      if (!fin) continue;
      this.fleches.splice(i, 1);
      if (a.boum) this.exploser(a.own, a.x, a.y, a.boum);
    }
  }

  stepZones(dt) {
    const zones = this.zones;
    // La mort du boss vide la liste (tuerBoss) : on s'arrête alors aussitôt
    for (let i = zones.length - 1; i >= 0 && this.zones === zones; i--) {
      const z = zones[i];
      if (z.delai > 0) {
        z.delai -= dt;
        if (z.boum && z.delai <= 0) { zones.splice(i, 1); this.exploser(z.own, z.x, z.y, z.boum); }      // météore : un seul choc
        continue;
      }
      z.tm -= dt;
      if (z.k === 'd') { if (z.tm <= 0) zones.splice(i, 1); continue; }      // bannière sacrée (consommables.js)
      if (z.k === 's') { this.stepSol(z, dt); if (z.tm <= 0) zones.splice(i, 1); continue; }
      const d = z.dps * dt;
      for (const m of this.mobs) if (hyp(m.x - z.x, m.y - z.y) < z.r + m.r) { m.hp -= d; m.hurt = 0.05; }
      for (const o of this.oeufs) if (o.vol <= 0 && hyp(o.x - z.x, o.y - z.y) < z.r + o.r) o.hp -= d;
      if (this.blesserTentacules(z, d)) return;
      for (const [b] of this.corps()) if (hyp(b.x - z.x, b.y - z.y) < z.r + b.r) { b.hurt = 0.05; this.entamer(b, d, ...this.source(z.own)); }
      for (const j of this.joueurs.values()) {
        if (j.etat !== 'ok' || this.esquive(j) || hyp(j.x - z.x, j.y - z.y) >= z.r) continue;
        if (j.cocon) frapperCocon(this, j, d); else if (!this.paix) j.hp = Math.max(1, j.hp - this.absorber(j, d * this.regles.tirAmi * 0.5 * abri(this, j)));
      }
      if (z.tm <= 0) zones.splice(i, 1);
    }
  }

  stepApparitions(dt) {
    const c = this.confEpisode(), n = Math.max(1, this.joueurs.size), vivants = this.mobs.filter(m => !m.illusion).length;
    this.spawnT -= dt;
    if (this.puits && this.arene.etape < 3) return;      // le groupe est encore dans le couloir
    if (this.boss?.calme || this.boss?.novaFaite) return;      // niveau 8 : pas de comète pendant la supernova, ni ensuite
    if (this.phase === 'entree') {      // le temps de lire le titre de l'épisode, puis le boss et les premiers monstres entrent ensemble
      this.attenteBoss -= dt;
      if (this.attenteBoss <= 0) { this.attenteBoss = 0; this.creerBoss(c, n); this.spawnT = c.vague.intervalle; }
    } else if (this.boss && this.boss.dead <= 0) {
      const r = c.boss.renforts, p = r && this.boss.furie ? { ...r, ...r.furie } : r;
      if (this.aSpawner > 0) {      // la vague arrive peu à peu pendant le combat ; les renforts prennent le relais une fois qu'elle est épuisée
        const max = Math.max(c.vague.maxEnVie, p ? p.maxEnVie : 0) + (n - 1);
        if (this.spawnT <= 0 && vivants < max) { this.spawnT = c.vague.intervalle; this.aSpawner--; this.apparaitre(c.vague.monstre, c.mult); }
        return;
      }
      if (!p) return;
      const max = p.maxEnVie + (n - 1);
      if (this.spawnT <= 0 && vivants < max) { this.spawnT = p.intervalle / (1 + (p.hateParJoueurEnPlus || 0) * (n - 1)); this.apparaitre(p.monstre, c.mult); }
    }
  }

  apparaitre(type, mult) {
    const portes = this.arene.portes, g = portes[Math.floor(this.alea() * portes.length)];
    this.ajouterMob(this.variante(type), g.x, g.y, mult);
    this.ev.push({ k: 'spawn', x: g.x, y: g.y });
  }

  // Variante rare de l'épisode (squelette explosif, araignée venimeuse), tirée au hasard à la place du monstre normal.
  // Une liste de types (les gladiateurs) est tirée « au sac » : tous passent avant qu'un type revienne
  variante(type) {
    if (Array.isArray(type)) {
      const cle = type.join(), sac = this.sacs[cle]?.length ? this.sacs[cle] : (this.sacs[cle] = [...type]);
      type = sac.splice(Math.floor(this.alea() * sac.length), 1)[0];
    }
    const v = this.confEpisode().variante; return v && this.alea() < v.chance ? v.monstre : type;
  }

  // Petit nuage de poison laissé par une araignée venimeuse
  nuage(x, y, g, mult) {
    this.nappes.push({ id: this.nid++, k: 'poison', mob: 1, x, y, sx: x, sy: y, r: g.rayon, vol: 0, volT: 0, t: g.duree, duree: g.duree, ralenti: 0, dps: g.degatsParSeconde * mult });
    this.ev.push({ k: 'etale', q: 'poison', x: r1(x), y: r1(y), r: g.rayon });
  }

  // ---------- squelette explosif ----------
  // Allume une bombe : portée par le squelette m arrivé près d'un joueur, ou laissée là où il est mort (m : null). mid : son numéro
  amorcer(x, y, e, t, mult, m, mid) {
    const o = { id: this.nid++, x, y, r: e.rayon, t, duree: t, degats: e.degats * mult, degatsMonstres: e.degatsMonstres, m, mid };
    this.bombes.push(o);
    if (m) m.bombe = o;
    this.ev.push({ k: 'amorce', x: r1(x), y: r1(y) });
  }

  stepBombes(dt) {
    for (const o of [...this.bombes]) {
      if (o.m) { o.x = o.m.x; o.y = o.m.y; }      // un coup a pu repousser le porteur
      o.t -= dt * (o.m ? this.rythme(o.m) : 1);
      if (o.t > 0) continue;
      this.bombes = this.bombes.filter(q => q !== o);
      this.sauter(o);
      if (this.phase === 'victoire') return;      // le boss y est resté : plus rien n'explose
    }
  }

  // L'explosion touche tout le monde : joueurs, monstres (réactions en chaîne) et boss
  sauter(o) {
    const pres = (c, marge) => hyp(c.x - o.x, c.y - o.y) < o.r + marge;
    if (o.m) this.mobs = this.mobs.filter(m => m !== o.m);
    this.ev.push({ k: 'explose', x: r1(o.x), y: r1(o.y), r: o.r, id: o.mid });
    for (const j of this.joueurs.values()) {
      const touche = q => pres(q, j.r);
      if (!this.parfaite(j, o.m, touche) && touche(j)) this.blesserJoueur(j, o.degats, o.x, o.y);
    }
    for (const m of this.mobs) {
      if (m.hp <= 0 || !pres(m, m.r)) continue;
      m.hp -= o.degatsMonstres; m.hurt = 0.2; m.melee = null;
      this.ev.push({ k: 'hit', x: r1(m.x), y: r1(m.y), ang: r2(Math.atan2(m.y - o.y, m.x - o.x)), id: m.id });
    }
    for (const [b] of this.corps()) if (pres(b, b.r)) { b.hurt = 0.1; this.entamer(b, o.degatsMonstres, o.x, o.y); }
  }

  ajouterMob(type, x, y, mult = 1) {
    const s = this.d.episodes.monstres[type], pv = s.pv * mult;
    const m = { id: this.nid++, k: type, x, y, r: s.rayon, hp: pv, max: pv, cd: 0.8, atk: 0, hurt: 0, face: 0, lent: 0, fige: 0, sacre: 0, defi: null, ph: this.rnd(0, 6.28), geste: 0, tient: null };
    this.mobs.push(m);
    return m;
  }

  creerBoss(c, n) {
    const pv = Math.round(c.boss.pv * (1 + c.boss.pvParJoueurEnPlus * (n - 1)) * c.mult);
    if (c.boss.id === 'matriarche') return creerMatriarche(this, c, pv);
    if (c.boss.id === 'pieuvre') return creerPieuvre(this, c, pv);
    if (c.boss.id === 'centaure') return creerCentaure(this, c, pv);
    if (c.boss.id === 'archiviste') return creerArchiviste(this, c, pv);
    if (c.boss.id === 'jumeaux') return creerJumeaux(this, c, pv);      // pv : ceux de chacun des deux
    if (c.boss.id === 'rampant') return creerRampant(this, c, pv);
    if (c.boss.id === 'mangeur') return creerMangeur(this, c, pv);
    const g = this.d.episodes.monstres.gardien, CENTRE = this.arene.centre;
    this.boss = { k: 'gardien', x: CENTRE.x, y: CENTRE.y, z: 0, r: g.rayon, hp: pv, max: pv, st: 'walk', tm: 2.5, td: 1, tx: 0, ty: 0, sx: 0, sy: 0, ar: 0, face: Math.PI,
      hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult };
    this.phase = 'boss'; this.phaseT = 0; this.spawnT = c.boss.renforts.intervalle;
    this.ev.push({ k: 'spawn', x: CENTRE.x, y: CENTRE.y, big: 1 }, { k: 'phase', phase: 'boss' });
    // Un joueur qui se trouve au centre à ce moment-là a le temps de s'écarter
    for (const j of this.joueurs.values()) if (hyp(j.x - CENTRE.x, j.y - CENTRE.y) < g.rayon + j.r + 40) j.inv = Math.max(j.inv, 1.5);
  }

  tuerBoss() {
    const b = this.boss;
    b.hp = 0; b.dead = 4; b.z = 0; toutLacher(this, b); finirMangeur(this, b);
    this.ev.push({ k: 'bossdie', x: r1(b.x), y: r1(b.y) });
    for (const m of this.mobs) m.hp = 0;
    this.zones = []; this.oeufs = []; this.jets = []; this.nappes = []; this.bombes = []; this.tentacules = []; this.encres = []; this.traits = []; this.nuages = []; this.sorts = []; this.renvoyes = [];
    this.phase = 'victoire'; this.phaseT = 0;
    this.ev.push({ k: 'phase', phase: 'victoire' });
    // Les joueurs à terre se relèvent pour la suite
    for (const j of this.joueurs.values()) {
      j.profil.episode = Math.max(j.profil.episode || 1, this.episode + 1);
      if (j.etat !== 'ok') { j.etat = 'ok'; j.hp = j.st.pvMax * this.regles.pvRelever; }
      ouvrirCocon(this, j); lacher(this, j); j.encre = j.silence = 0; j.vole = j.lien = j.trou = null;
      this.surProfil(j.id, j.profil);
    }
  }

  stepMobs(dt) {
    const mult = this.confEpisode().mult;
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i], s = this.d.episodes.monstres[m.k || 'squelette'];
      this.bruler(m, dt);
      if (this.puits) ombre(this, m);
      if (m.efface) { this.ev.push({ k: 'efface', x: r1(m.x), y: r1(m.y), id: m.id }); this.mobs.splice(i, 1); continue; }      // illusion dont la page a été arrachée
      if (m.hp <= 0) { this.ev.push({ k: 'mobdie', x: r1(m.x), y: r1(m.y), id: m.id, m: m.k, me: m.melee || undefined }); this.mobs.splice(i, 1);
        if (s.nuage && this.phase !== 'victoire') this.nuage(m.x, m.y, s.nuage, mult);
        if (s.malediction && this.phase !== 'victoire') maudire(this, m.x, m.y, s.malediction);
        if (s.eclat && this.phase !== 'victoire') eclater(this, m.x, m.y, s.eclat, mult);
        if (m.bombe) m.bombe.m = null;      // tué mèche allumée : elle finit de brûler au sol
        else if (s.explosion && this.phase !== 'victoire') this.amorcer(m.x, m.y, s.explosion, s.explosion.delaiMort, mult, null, m.id);
        continue;
      }
      m.hurt -= dt; m.lent -= dt; m.fige -= dt; m.sacre -= dt;
      const pas = dt * this.rythme(m);      // après une parade parfaite, le temps ralentit pour lui : marche et coups
      m.cd -= pas; m.atk -= pas;
      if (m.bombe) continue;      // mèche allumée : il ne bouge plus
      if (m.tapi && tapi(this, m)) continue;
      const defi = this.defiePar(m, dt);
      if (s.orbite) { stepComete(this, m, s, pas, mult, defi); continue; }
      if (m.k === 'noye') { stepNoye(this, m, s, pas, mult, defi); continue; }
      if (s.gestes) { stepGladiateur(this, m, s, pas, mult, defi); continue; }
      if (m.illusion) { stepIllusion(this, m, pas, defi); continue; }
      if (s.tir) { stepGrimoire(this, m, s, pas, mult, defi); continue; }
      const p = defi || this.proieDe(m) || this.plusProche(m.x, m.y);
      if (!p) continue;
      const dx = p.x - m.x, dy = p.y - m.y, d = hyp(dx, dy) || 1, cap = longer(this.arene, m, p, m.r + 6);      // niveau 7 : il contourne le gouffre
      m.face = Math.atan2(cap.y - m.y, cap.x - m.x);
      const v = s.vitesse * (m.hargne || 1) * (m.rue || 1) * (m.lent > 0 ? 0.45 : 1);
      // Les araignées courent en zigzag tant qu'elles sont loin (plus dures à viser)
      if (s.zigzag && d > 70) m.face += Math.sin(this.temps * 5 + m.ph) * s.zigzag;
      if (d > m.r + p.r + 4 && m.hurt <= 0) { m.x += Math.cos(m.face) * v * pas; m.y += Math.sin(m.face) * v * pas; }
      this.ecarter(m, s);
      if (s.explosion) { if (d < m.r + p.r + s.portee && m.cd <= 0) this.amorcer(m.x, m.y, s.explosion, s.explosion.meche, mult, m, m.id); continue; }      // il ne frappe pas : il saute
      if (m.cd <= 0) this.coupEsquive(m, s, p, d, defi);
      if (d < m.r + p.r + s.portee && m.cd <= 0) { m.cd = s.cadence; m.atk = 0.25; m.rue = 0; this.blesserJoueur(p, s.degats * mult, m.x, m.y); }      // rue : il se jette sur le groupe, jusqu'à son premier coup (puits.js)
    }
  }

  // Les monstres ne se marchent pas dessus et restent dans la salle
  ecarter(m, s) {
    const ecart = s.rayon * 2 + 2;
    for (const o of this.mobs) if (o !== m) {
      const ex = m.x - o.x, ey = m.y - o.y, e = hyp(ex, ey);
      if (e < ecart && e > 0) { m.x += ex / e * (ecart - e) * 0.5; m.y += ey / e * (ecart - e) * 0.5; }
    }
    collision(m, this.arene);
    if (this.arene.gouffre) { const q = surSol(m.x, m.y, this.arene, m.r * 0.5); m.x = q.x; m.y = q.y; }
  }

  // Vitesse à laquelle le temps passe pour un ennemi : réduite après une parade parfaite
  rythme(c) { return c.fige > 0 ? this.d.pouvoirs.parade.vitesse : 1; }

  // Défi du paladin : tant qu'il dure et que le paladin est debout, le monstre ou le boss ne vise que lui
  defiePar(c, dt) {
    if (!c.defi) return null;
    const j = this.joueurs.get(c.defi.id);
    c.defi.t -= dt;
    if (c.defi.t > 0 && j && j.etat === 'ok') return j;
    c.defi = null;
    return null;
  }

  stepBoss(dt) {
    const b = this.boss;
    if (!b) return;
    b.hurt -= dt; b.lent -= dt; b.fige -= dt; b.sacre -= dt;
    if (b.dead > 0) { b.dead = Math.max(0.01, b.dead - dt); return; }      // un boss vaincu le reste jusqu'à l'épisode suivant
    if (b.k === 'jumeaux') return stepJumeaux(this, b, dt);      // deux corps : brûlures, défis et parades se comptent pour chacun
    if (b.z < 30) { this.bruler(b, dt); if (b.k === 'mangeur') retenir(this, b); if (b.hp <= 0) return this.tuerBoss(); }
    const defi = this.defiePar(b, dt);
    if (defi) b.cible = defi.id;
    dt *= this.rythme(b);      // après une parade parfaite : marche, préparations et récupération durent plus longtemps
    if (b.k === 'matriarche') return stepMatriarche(this, b, dt);
    if (b.k === 'pieuvre') return stepPieuvre(this, b, dt);
    if (b.k === 'centaure') return stepCentaure(this, b, dt);
    if (b.k === 'archiviste') return stepArchiviste(this, b, dt);
    if (b.k === 'rampant') return stepRampant(this, b, dt);
    if (b.k === 'mangeur') return stepMangeur(this, b, dt);
    const g = this.d.episodes.monstres.gardien;
    const lent = b.lent > 0 ? 0.6 : 1;
    let p = this.joueurs.get(b.cible);
    if (!p || p.etat !== 'ok') { p = this.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
    if (!p) { b.st = b.st === 'leap' || b.st === 'charge' ? b.st : 'walk'; }
    const dx = p ? p.x - b.x : 0, dy = p ? p.y - b.y : 0, d = hyp(dx, dy) || 1;
    switch (b.st) {
      case 'walk':
        if (!p) break;
        b.face = tourner(b.face, Math.atan2(dy, dx), dt * 3);
        if (d > b.r + p.r + 6) { b.x += Math.cos(b.face) * g.vitesse * lent * dt; b.y += Math.sin(b.face) * g.vitesse * lent * dt; }
        this.contactBoss(b, g.degatsContact * b.mult);
        b.tm -= dt * lent;
        if (b.tm <= 0) {
          const proche = this.plusProche(b.x, b.y), dp = proche ? hyp(proche.x - b.x, proche.y - b.y) : 1e9;
          if (dp < 150) { b.st = 'swind'; b.tm = b.td = g.tourbillon.preparation; b.ar = g.tourbillon.rayon; }
          else if (this.alea() < g.charge.chance && this.viserCharge(b, g.charge, Math.atan2(dy, dx), d)) { b.st = 'cwind'; b.tm = b.td = g.charge.preparation; b.ar = b.r; b.vr = 0; }
          else { b.st = 'wind'; b.tm = b.td = g.saut.preparation; b.tx = cl(p.x, this.arene.murs.x0 + 40, this.arene.murs.x1 - 40); b.ty = cl(p.y, this.arene.murs.y0 + 40, this.arene.murs.y1 - 40); b.ar = g.saut.rayon; }
        }
        break;
      case 'wind':
        b.face = tourner(b.face, Math.atan2(b.ty - b.y, b.tx - b.x), dt * 6);
        b.tm -= dt;
        if (b.tm <= 0) { b.st = 'leap'; b.tm = b.td = g.saut.vol; b.sx = b.x; b.sy = b.y; }
        break;
      case 'leap': {
        b.tm -= dt;
        const k = cl(1 - b.tm / g.saut.vol, 0, 1);
        b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.z = Math.sin(k * Math.PI) * 90;
        if (b.tm <= 0) { b.z = 0; this.impact(b.tx, b.ty, b.ar, g.saut.degats * b.mult); b.st = 'rec'; b.tm = b.td = g.saut.recuperation; }
        break;
      }
      case 'swind':
        b.tm -= dt;
        if (b.tm <= 0) { this.impact(b.x, b.y, b.ar, g.tourbillon.degats * b.mult); b.st = 'rec'; b.tm = b.td = g.tourbillon.recuperation; }
        break;
      case 'cwind':      // il suit sa cible du regard, puis la direction se verrouille : c'est le moment de s'écarter
        if (b.tm > g.charge.verrou) { b.face = tourner(b.face, Math.atan2(dy, dx), dt * 8); this.viserCharge(b, g.charge, b.face, d); }
        else b.vr = 1;
        b.tm -= dt;
        if (b.tm <= 0) { b.st = 'charge'; b.tm = b.td = hyp(b.tx - b.x, b.ty - b.y) / g.charge.vitesse; b.touches = new Set(); }
        break;
      case 'charge': {
        const ex = b.tx - b.x, ey = b.ty - b.y, reste = hyp(ex, ey), pas = Math.min(reste, g.charge.vitesse * lent * dt);
        if (reste > 0) { b.x += ex / reste * pas; b.y += ey / reste * pas; }
        b.tm = Math.max(0, b.tm - dt * lent);
        this.percuter(b, g.charge.degats * b.mult);
        if (reste - pas > 0.01) break;
        // Arrêté net par un mur ou un pilier, il reste étourdi ; sinon il freine et repart
        if (b.mur) this.ev.push({ k: 'choc', x: r1(b.x + Math.cos(b.face) * b.r), y: r1(b.y + Math.sin(b.face) * b.r) });
        b.st = b.mur ? 'sonne' : 'rec'; b.tm = b.td = b.mur ? g.charge.etourdi : g.charge.recuperation;
        break;
      }
      case 'sonne':
      case 'rec':
        b.tm -= dt;
        if (b.tm <= 0) {
          b.st = 'walk'; b.tm = this.rnd(...g.pause);
          // Change de cible de temps en temps pour répartir la pression en coop
          const actifs = this.joueursActifs();
          if (actifs.length > 1 && this.alea() < 0.4) b.cible = actifs[Math.floor(this.alea() * actifs.length)].id;
        }
        break;
    }
    if (b.st !== 'leap') collision(b, this.arene);
  }

  // Trajet de la charge du Gardien : tout droit, un peu plus loin que sa cible (à la distance d), ou jusqu'au premier obstacle.
  // @returns faux si l'obstacle est trop près pour prendre de l'élan
  viserCharge(b, c, ang, d) {
    const libre = distanceLibre(b.x, b.y, ang, b.r, this.arene), l = Math.min(libre, d + c.elan);
    b.mur = libre <= d + c.elan; b.tx = b.x + Math.cos(ang) * l; b.ty = b.y + Math.sin(ang) * l;
    return l > 100;
  }

  // Tout ce que la charge renverse, une fois chacun : les joueurs, et les squelettes comme avec ses autres attaques
  percuter(b, degats, degatsMonstres = 40) {
    for (const j of this.joueurs.values()) {
      const touche = o => hyp(o.x - b.x, o.y - b.y) < b.r + j.r;
      if (b.touches.has(j)) continue;
      if (this.parfaite(j, b, touche) || j.etat === 'ok' && touche(j) && this.blesserJoueur(j, degats, b.x, b.y)) b.touches.add(j);
    }
    for (const m of this.mobs) if (!b.touches.has(m) && hyp(m.x - b.x, m.y - b.y) < b.r + m.r) { b.touches.add(m); m.hp -= degatsMonstres; m.hurt = 0.15; }
  }

  // ---------- état envoyé aux clients ----------
  instantane() {
    const b = this.boss;
    return {
      tick: this.tick, h: r2(this.temps), ph: this.phase, pt: r1(this.phaseT), ep: this.episode, ar: this.arene.id, ca: this.brisees || undefined,
      j: [...this.joueurs.values()].map(j => ({
        id: j.id, x: r1(j.x), y: r1(j.y), a: r2(j.aim), hp: Math.ceil(j.hp), hm: j.st.pvMax, re: Math.floor(j.res * 10) / 10, rm: j.st.ressourceMax,
        ro: r2(j.roll), rx: r2(j.rx), ry: r2(j.ry), kx: Math.round(j.kx), ky: Math.round(j.ky), rd: r2(j.resD),
        iv: j.inv > 0 ? 1 : 0, hu: j.hurt > 0 ? 1 : 0, e: j.etat, sg: Math.ceil(j.saigne), rv: r2(j.relev), mv: j.mv, le: j.lent > 0 ? r2(j.lent) : 0, lk: j.lentK, im: j.imm > 0 ? r2(j.imm) : 0, co: j.cocon ? Math.max(0.01, r2(j.cocon.pv / j.cocon.max)) : 0, po: j.poison > 0 ? 1 : 0,
        ln: j.lien ? [r1(j.lien.x), r1(j.lien.y), r1(j.lien.l), r2(Math.max(0, j.lien.hp / j.lien.max))] : undefined,      // enchaîné au billot : le centre, la longueur, ce qu'il reste de la chaîne
        pr: j.prise ? r2(etreinte(j)) : 0, fo: j.trou ? 1 : undefined, si: j.silence > 0 ? r2(j.silence) : undefined, vo: j.vole ? [j.vole.p, r2(j.vole.t), j.vole.d] : undefined, tr: j.prise && j.prise.par === 'corde' ? 1 : undefined, en: j.encre > 0 ? r2(j.encre) : 0,      // agrippé (force restante de la prise), aveuglé par l'encre
        // Personnage, recharge de la roulade, charge (temps restant et vitesse), tourbillon, cri de guerre
        p: j.profil.perso || 'archer', rt: j.rollCd > 0 ? r2(j.rollCd) : 0, ch: j.charge > 0 ? r2(j.charge) : 0, cv: j.chargeV, tb: j.tourb ? 1 : 0, cg: j.boosts.criDegats ? 1 : 0,
        // Paladin : bouclier sacré (dégâts encore absorbés), aura reçue, rayon de sa propre aura
        ...joueurVu(this, j),
        // Consommables : luciole qui va le relever, étourdi, hydromel (temps restants), hâte, retours en arrière du sablier
        lu: renaitra(j) ? r2(Math.max(0, j.luciole.t)) : undefined, et: j.etourdi > 0 ? r2(j.etourdi) : undefined, ic: j.increvable ? r2(j.increvable.t) : undefined, ha: j.boosts.vitesse ? 1 : undefined, sa: j.sauts || undefined,
        bo: j.bouclier ? Math.max(1, Math.ceil(j.bouclier.pv)) : 0, au: j.aura ? 1 : 0, ra: this.passif(j) === 'aura_sacree' ? this.d.pouvoirs.passifs.aura_sacree.rayon : 0,
      })),
      m: this.mobs.map(m => ({ id: m.id, k: m.k, x: r1(m.x), y: r1(m.y), f: r2(m.face), at: m.atk > 0 ? r2(m.atk) : 0, hu: m.hurt > 0 ? 1 : 0, hp: Math.ceil(m.hp), le: m.lent > 0 ? 1 : 0, fe: m.feu ? 1 : 0, sa: m.sacre > 0 ? 1 : 0, df: m.defi ? 1 : 0, hg: m.hargne ? 1 : undefined, ra: m.fige > 0 ? this.rythme(m) : undefined, ge: m.geste > 0 ? 1 : undefined, ti: m.tient ? 1 : undefined, ...gestesVus(this, m), ...illusionVue(m) })),      // ra : ralenti par une parade parfaite (rythme)
      b: b && { k: b.k, x: r1(b.x), y: r1(b.y), z: r1(b.z), f: r2(b.face), hp: Math.ceil(b.hp), hm: b.max, st: b.st, tm: r2(b.tm), td: b.td, tx: r1(b.tx), ty: r1(b.ty), ar: b.ar, vr: (b.st === 'cwind' || b.k === 'centaure') && b.vr ? 1 : undefined,      // vr : direction de la charge verrouillée
        vi: b.vise === undefined ? undefined : r2(b.vise), ha: b.lame === undefined ? undefined : r2(b.lame), v: b.v === undefined ? undefined : Math.round(b.v), vo: b.voile ? 1 : undefined, ru: b.ruade > 0 ? 1 : undefined, ga: b.garde && gardeVisible(this) ? b.garde : undefined, lx: b.corde ? { j: b.corde.j.id, p: r2(Math.max(0, b.corde.hp / b.corde.max)) } : undefined,      // centaure : direction visée, angle de la hache, vitesse, tir voilé par le sable, ruade, joueur au bout du lasso et solidité de la corde, mirmillon qui le couvre
        d: r2(b.dead), hu: b.hurt > 0 ? 1 : 0, le: b.lent > 0 ? 1 : 0, fu: b.furie ? 1 : 0, fe: b.feu ? 1 : 0, sa: b.sacre > 0 ? 1 : 0, df: b.defi ? 1 : 0, ra: b.fige > 0 ? this.rythme(b) : undefined, ...archivisteVu(b), ...jumeauxVus(this, b), ...rampantVu(b), ...mangeurVu(b) },
      f: [...this.fleches, ...this.renvoyes].map(a => ({ id: a.id, x: r1(a.x), y: r1(a.y), a: r2(a.ang), k: a.k || 'r' })),      // k 'd' : tir d'un diablotin, 'r' : renvoyé par un miroir
      di: familiersVus(this),
      z: [...this.zones.map(z => ({ id: z.id, k: z.k, x: r1(z.x), y: r1(z.y), r: Math.round(z.r), d: z.delai > 0 ? r2(z.delai) : 0, dt: z.delaiT, t: z.k === 's' || z.k === 'd' ? r2(Math.max(0, z.tm)) : undefined, de: z.own })), ...sortsVus(this)],      // k 'm' : météore, 's' : sol consacré, 'd' : bannière sacrée (t : temps restant) ; mal : copié par l'Archiviste
      // Niveau 4 : œufs (v : vol restant, t : temps avant éclosion), jets de toile, nappes de toile et de poison
      o: this.oeufs.map(o => ({ id: o.id, x: r1(o.x), y: r1(o.y), sx: r1(o.sx), sy: r1(o.sy), v: r2(Math.max(0, o.vol)), vt: o.volT, t: r2(o.t) })),
      p: this.jets.map(a => ({ id: a.id, x: r1(a.x), y: r1(a.y), a: r2(a.ang) })),
      bb: this.bombes.map(o => ({ id: o.id, m: o.mid, x: r1(o.x), y: r1(o.y), r: o.r, t: r2(Math.max(0, o.t)), tt: o.duree })),      // bombes des squelettes explosifs (m : le squelette)
      n: this.nappes.map(z => ({ id: z.id, k: z.k, x: r1(z.x), y: r1(z.y), r: z.r, sx: r1(z.sx), sy: r1(z.sy), v: r2(Math.max(0, z.vol)), vt: z.volT, t: r2(z.t), tt: z.duree })),
      // Niveau 2 : marée (n : niveau, k : vitesse dans l'eau), tentacules, boules d'encre
      ea: this.eau ? { n: Math.round(this.eau.n * 1000) / 1000, k: this.confEpisode().maree.ralenti, st: this.eau.st } : undefined,
      te: this.tentacules.length ? tentaculesVues(this) : undefined, en: this.encres.length ? encresVues(this) : undefined,
      // Niveaux 3 et 5 : projectiles en vol (tr), zones annoncées au sol par les gladiateurs et le boss (an), nuage de sable (nu)
      ...traitsVus(this, [...annoncesCentaure(this), ...annoncesArchiviste(this), ...annoncesJumeaux(this), ...annoncesPieges(this), ...annoncesRampant(this), ...annoncesPuits(this), ...annoncesMangeur(this)]),
      pg: piegesVus(this),      // niveau 6 : pièges de la salle
      pu: puitsVu(this),      // niveau 7 : torche et braseros
      ax: astresVus(this),      // niveau 8 : tirs nouveaux, déviés ou disparus
    };
  }

  // Partie propre à un joueur (accusé de réception des entrées, recharges, inventaire, level up)
  perso(id) {
    const j = this.joueurs.get(id);
    if (!j) return null;
    return {
      ack: j.ack, cd: j.cds.map(r2), pv: j.pv.map(p => p.id), pvc: j.pv.map(p => r1(p.cooldown * j.st.cooldown)),
      inv: inventaire(this, j).map((o, i) => [o, j.miroir?.i === i ? 2 : j.conso.has(i) ? 1 : 0]),      // 1 : déjà servi, 2 : miroir armé
      lv: j.lv && !j.lv.fait ? { c: j.lv.choix, r: j.lv.relances } : null,
      st: { v: j.st.vitesse, rd: j.st.rouladeDuree, rv: j.st.rouladeVitesse, rc: j.st.rouladeCout, rm: j.st.ressourceMax, rr: j.st.regenRessource, ri: j.st.regenImmobile, ro: j.st.rouladeRecharge, tp: j.st.teleport, ca: j.st.cadence, ct: j.st.coutTir, po: j.st.portee },
      niv: j.profil.niveau || 1,
    };
  }
}
