// Boss du niveau 4 : la Matriarche, une araignée géante. Toutes les valeurs sont dans data/episodes.json.
//
// États : entree (descend de son fil) → walk → préparation d'une attaque → effet → rec (récupération, vulnérable) → walk
//   oeufs    lance des œufs partout ; ceux qui ne sont pas détruits à temps libèrent une petite araignée
//   jets     préparation, puis « tir » : salve de projectiles rapides qui immobilisent
//   accroupi → monte → plafond (invisible, intouchable) → chute sur un joueur, SANS zone annoncée (c'est voulu)
//   toile    crache une grosse boule de soie qui s'étale en zone ralentissante
//   poison   crache un grand nuage qui empoisonne
//   cri      passage en furie à mi-vie : ensuite, pauses courtes et attaques enchaînées deux par deux
//
// Cocon : un joueur touché par deux salves de jets de suite est emballé. Ses alliés l'ouvrent à coups de flèches ;
// s'il ne reste personne pour l'aider (ou en solo), il se débat avec la touche de roulade.

import { cl, hyp, collision, dansPilier } from '../shared/arene.js';
import { tourner } from './partie.js';
import { refleter } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const HAUT = 420;                      // hauteur du plafond (px)
const AUTRES = 0.45;                   // chance de changer de cible après une attaque (coop)
const ATTAQUES = ['oeufs', 'jets', 'plafond', 'toile', 'poison'];
const conf = P => P.d.episodes.monstres.matriarche;

function etat(b, st, duree) { b.st = st; b.tm = b.td = duree; }

export function creerMatriarche(P, c, pv) {
  const g = conf(P), { x, y } = P.arene.centre;
  P.boss = { k: 'matriarche', x, y, z: HAUT, r: g.rayon, hp: pv, max: pv, st: 'entree', tm: g.entree, td: g.entree, tx: x, ty: y, sx: x, sy: y, ar: 0, face: Math.PI,
    hurt: 0, dead: 0, lent: 0, fige: 0, cible: null, mult: c.mult, sac: [], derniere: '', reste: 0, iCible: 0, salve: 0, furie: 0, suite: 0 };
  P.phase = 'boss'; P.phaseT = 0;
  P.ev.push({ k: 'phase', phase: 'boss' });
}

// Tirage « au sac » : toutes les attaques passent avant qu'une revienne (poids = nombre d'exemplaires dans le sac),
// jamais deux fois la même de suite. Une attaque impossible pour l'instant reste dans le sac.
function choisirAttaque(P, b, g) {
  const n = Math.max(1, P.joueurs.size);
  const actives = k => P.nappes.filter(z => z.k === k && !z.mob).length;     // sans les nuages des araignées venimeuses
  const possible = {
    oeufs: P.mobs.length + P.oeufs.length <= g.oeufs.maxAraignees + 2 * (n - 1),
    jets: true, plafond: true,
    toile: actives('toile') < g.toile.max, poison: actives('poison') < g.poison.max,
  };
  for (let essai = 0; essai < 2; essai++) {
    const ok = b.sac.filter(a => possible[a] && a !== b.derniere);
    if (ok.length) {
      const a = ok[Math.floor(P.alea() * ok.length)];
      b.sac.splice(b.sac.indexOf(a), 1);
      return a;
    }
    b.sac = ATTAQUES.flatMap(a => Array(g[a].poids).fill(a));
  }
  return b.derniere === 'jets' ? 'plafond' : 'jets';
}

// Prépare une attaque visant le joueur p
function lancer(P, b, g, p) {
  const a = b.derniere = choisirAttaque(P, b, g);
  etat(b, a === 'plafond' ? 'accroupi' : a, g[a].preparation);
  if (a === 'toile' || a === 'poison') {
    b.ar = g[a].rayon;
    b.tx = cl(p.x, P.arene.murs.x0 + 50, P.arene.murs.x1 - 50); b.ty = cl(p.y, P.arene.murs.y0 + 50, P.arene.murs.y1 - 50);
  }
}

// Récupération après une attaque ; presque nulle si une autre s'enchaîne (furie)
function recuperer(b, g, duree) { etat(b, 'rec', b.suite > 0 ? Math.min(duree, g.furie.entre) : duree); }

export function stepMatriarche(P, b, dt) {
  const g = conf(P), n = Math.max(1, P.joueurs.size);
  let p = P.joueurs.get(b.cible);
  if (!p || p.etat !== 'ok') { p = P.plusProche(b.x, b.y); b.cible = p ? p.id : null; }
  const versCible = p ? Math.atan2(p.y - b.y, p.x - b.x) : b.face;
  const lent = b.lent > 0 ? 0.6 : 1;
  b.tm -= b.st === 'walk' ? dt * lent : dt;
  // Mi-vie : elle entre en furie dès qu'elle a fini son attaque en cours
  if (!b.furie && b.hp <= b.max * g.furie.seuil && (b.st === 'walk' || b.st === 'rec')) {
    b.furie = 1; etat(b, 'cri', g.furie.cri);
    P.ev.push({ k: 'furie', x: r1(b.x), y: r1(b.y) });
  }
  const fini = b.tm <= 0;

  switch (b.st) {
    case 'entree':
      b.z = HAUT * Math.pow(cl(b.tm / b.td, 0, 1), 1.5);
      if (fini) {
        b.z = 0; etat(b, 'walk', 1);
        P.ev.push({ k: 'spawn', x: r1(b.x), y: r1(b.y), big: 1 });
        // Un joueur resté dessous a le temps de s'écarter avant la première morsure
        for (const j of P.joueurs.values()) if (hyp(j.x - b.x, j.y - b.y) < b.r + j.r + 40) j.inv = Math.max(j.inv, 1.5);
      }
      break;

    case 'walk': {
      if (!p) { b.tm = Math.max(b.tm, 0.3); break; }
      b.face = tourner(b.face, versCible, dt * 3.5);
      if (hyp(p.x - b.x, p.y - b.y) > b.r + p.r + 6) { b.x += Math.cos(b.face) * g.vitesse * lent * dt; b.y += Math.sin(b.face) * g.vitesse * lent * dt; }
      P.contactBoss(b, g.degatsContact * b.mult);
      if (!fini) break;
      b.suite = b.furie ? g.furie.attaques - 1 : 0;
      lancer(P, b, g, p);
      break;
    }

    case 'cri':
      b.face = tourner(b.face, versCible, dt * 3);
      if (fini) etat(b, 'walk', 0.4);
      break;

    // ---------- œufs ----------
    case 'oeufs':
      if (fini) { pondre(P, b, g.oeufs, n); recuperer(b, g, g.oeufs.recuperation); }
      break;

    // ---------- projectiles de toile ----------
    case 'jets':
      b.face = tourner(b.face, versCible, dt * 7);
      if (fini) {
        b.reste = g.jets.nombre + g.jets.parJoueurEnPlus * (n - 1);
        b.iCible = Math.max(0, P.joueursLibres().indexOf(p));
        b.salve++;
        etat(b, 'tir', 0);
      }
      break;
    case 'tir': {
      const actifs = P.joueursLibres();
      if (!fini) break;
      if (b.reste <= 0 || !actifs.length) { recuperer(b, g, g.jets.recuperation); break; }
      // La salve passe d'un joueur à l'autre ; un tir sur deux anticipe la course de la cible
      const q = actifs[b.iCible++ % actifs.length], d = hyp(q.x - b.x, q.y - b.y);
      const avance = b.reste % 2 ? 0 : d / g.jets.vitesse;
      const ang = Math.atan2(q.y + q.vy * avance - b.y, q.x + q.vx * avance - b.x);
      b.face = ang; b.reste--;
      const c = Math.cos(ang), s = Math.sin(ang);
      P.jets.push({ id: P.nid++, x: b.x + c * b.r, y: b.y + s * b.r, vx: c * g.jets.vitesse, vy: s * g.jets.vitesse, ang, mult: b.mult, salve: b.salve });
      P.ev.push({ k: 'jet', x: r1(b.x + c * b.r), y: r1(b.y + s * b.r), ang: r2(ang) });
      etat(b, 'tir', g.jets.intervalle);
      break;
    }

    // ---------- saut au plafond ----------
    case 'accroupi':
      if (fini) { P.ev.push({ k: 'bond', x: r1(b.x), y: r1(b.y) }); etat(b, 'monte', g.plafond.montee); }
      break;
    case 'monte':
      b.z = HAUT * cl(1 - b.tm / b.td, 0, 1);
      if (fini) { b.z = HAUT; etat(b, 'plafond', P.rnd(...g.plafond.attente)); }
      break;
    case 'plafond': {
      if (!fini) break;
      // Cible au hasard, sa position est verrouillée au moment où elle se laisse tomber : rien ne l'annonce avant
      const actifs = P.joueursLibres(), q = actifs[Math.floor(P.alea() * actifs.length)];
      const cible = { x: q ? q.x : b.x, y: q ? q.y : b.y, r: b.r };
      if (q) b.cible = q.id;
      collision(cible, P.arene);
      b.x = b.tx = cible.x; b.y = b.ty = cible.y;
      etat(b, 'chute', g.plafond.chute);
      break;
    }
    case 'chute': {
      const k = cl(1 - b.tm / b.td, 0, 1);
      b.z = HAUT * (1 - k);
      if (fini) { b.z = 0; P.impact(b.x, b.y, g.plafond.rayon, g.plafond.degats * b.mult); recuperer(b, g, g.plafond.recuperation); }
      break;
    }

    // ---------- grande toile et nuage de poison ----------
    case 'toile':
    case 'poison': {
      b.face = tourner(b.face, Math.atan2(b.ty - b.y, b.tx - b.x), dt * 6);
      if (!fini) break;
      const a = g[b.st];
      P.nappes.push({ id: P.nid++, k: b.st, x: b.tx, y: b.ty, sx: b.x + Math.cos(b.face) * b.r, sy: b.y + Math.sin(b.face) * b.r, r: a.rayon, vol: a.vol, volT: a.vol,
        t: a.duree, duree: a.duree, ralenti: a.ralenti || 0, dps: (a.degatsParSeconde || 0) * b.mult });
      P.ev.push({ k: 'crache', q: b.st, x: r1(b.x), y: r1(b.y), ang: r2(b.face) });
      recuperer(b, g, a.recuperation);
      break;
    }

    case 'rec':
      if (fini) {
        if (b.suite > 0 && p) { b.suite--; lancer(P, b, g, p); break; }
        etat(b, 'walk', P.rnd(...(b.furie ? g.furie.pause : g.pause)));
        const actifs = P.joueursActifs();
        if (actifs.length > 1 && P.alea() < AUTRES) b.cible = actifs[Math.floor(P.alea() * actifs.length)].id;
      }
      break;
  }
  if (b.z < 30) collision(b, P.arene);
}

// ---------- œufs ----------
function pondre(P, b, g, n) {
  const total = g.nombre + g.parJoueurEnPlus * (n - 1), marge = g.rayon + 12;
  for (let i = 0; i < total; i++) {
    // Un point libre au hasard dans toute la salle, pas trop près des autres œufs
    let x = 0, y = 0;
    for (let essai = 0; essai < 25; essai++) {
      x = P.rnd(P.arene.murs.x0 + marge, P.arene.murs.x1 - marge); y = P.rnd(P.arene.murs.y0 + marge, P.arene.murs.y1 - marge);
      const libre = P.arene.piliers.every(q => hyp(x - q.x, y - q.y) > q.r + marge);
      if (libre && (essai > 15 || P.oeufs.every(o => hyp(x - o.x, y - o.y) > 75))) break;
    }
    const pos = { x, y, r: g.rayon };
    collision(pos, P.arene);
    const vol = g.vol * P.rnd(0.8, 1.2);
    P.oeufs.push({ id: P.nid++, x: pos.x, y: pos.y, sx: b.x, sy: b.y, r: g.rayon, hp: g.pv, vol, volT: r2(vol), t: g.eclosion, mult: b.mult });
  }
  P.ev.push({ k: 'ponte', x: r1(b.x), y: r1(b.y) });
}

export function stepOeufs(P, dt) {
  for (let i = P.oeufs.length - 1; i >= 0; i--) {
    const o = P.oeufs[i];
    if (o.hp <= 0) { P.ev.push({ k: 'oeuf', x: r1(o.x), y: r1(o.y) }); P.oeufs.splice(i, 1); continue; }
    if (o.vol > 0) { o.vol -= dt; continue; }
    o.t -= dt;      // le compte à rebours commence quand l'œuf touche le sol
    if (o.t > 0) continue;
    P.oeufs.splice(i, 1);
    P.ajouterMob(P.variante('araignee'), o.x, o.y, o.mult).cd = 0.5;
    P.ev.push({ k: 'eclot', x: r1(o.x), y: r1(o.y) });
  }
}

// ---------- projectiles de toile : rapides, arrêtés par les colonnes ----------
export function stepJets(P, dt) {
  if (!P.jets.length) return;
  const g = conf(P).jets, ar = P.arene;
  for (let i = P.jets.length - 1; i >= 0; i--) {
    const a = P.jets[i];
    a.x += a.vx * dt; a.y += a.vy * dt;
    let fin = a.x < ar.murs.x0 || a.x > ar.murs.x1 || a.y < ar.murs.y0 || a.y > ar.murs.y1 || dansPilier(a.x, a.y, ar);
    // Un jet paré se défait sur place : sinon il rattraperait celui qui a esquivé dans son sens
    if (!fin) for (const j of P.joueurs.values()) fin = P.parfaite(j, P.boss, o => hyp(a.x - o.x, a.y - o.y) < g.rayon + j.r + (j.st.garde ? j.st.garde.largeur : 0)) || fin;
    fin = fin || P.parer(a, g.rayon);      // le paladin en charge arrête les jets de face
    if (!fin) for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || hyp(a.x - j.x, a.y - j.y) >= g.rayon + j.r) continue;
      if (j.cocon) { fin = true; break; }                // le cocon arrête les jets
      if (refleter(P, j, a, P.boss)) { fin = true; break; }
      if (!P.blesserJoueur(j, g.degats * a.mult, a.x - a.vx * 0.05, a.y - a.vy * 0.05)) continue;   // roulade : le tir passe
      j.kx = j.ky = 0;
      const deSuite = j.salve === a.salve - 1;             // déjà touché par la salve précédente
      j.salve = a.salve;
      // Après une immobilisation, un court répit évite d'être englué en boucle
      if (j.etat === 'ok' && j.repit <= 0) {
        if (deSuite) emballer(P, j);
        else { j.imm = g.immobilise; j.repit = g.immobilise + g.repit; P.ev.push({ k: 'englue', id: j.id, x: r1(j.x), y: r1(j.y) }); }
      }
      fin = true;
      break;
    }
    if (fin) { P.ev.push({ k: 'splat', x: r1(cl(a.x, ar.murs.x0, ar.murs.x1)), y: r1(cl(a.y, ar.murs.y0, ar.murs.y1)) }); P.jets.splice(i, 1); }
  }
}

// ---------- cocon ----------
export function emballer(P, j) {
  const c = conf(P).cocon;
  j.cocon = { pv: c.pv, max: c.pv, t: c.dureeMax };
  j.roll = j.kx = j.ky = 0;
  P.ev.push({ k: 'emballe', id: j.id, x: r1(j.x), y: r1(j.y) });
}

export function ouvrirCocon(P, j) {
  if (!j.cocon) return;
  j.cocon = null; j.imm = 0; j.salve = -9;
  j.inv = Math.max(j.inv, 0.8); j.repit = conf(P).jets.repit;
  P.ev.push({ k: 'libere', id: j.id, x: r1(j.x), y: r1(j.y) });
}

export function frapperCocon(P, j, degats) {
  if (!j.cocon) return;
  j.cocon.pv -= degats;
  if (j.cocon.pv <= 0) ouvrirCocon(P, j);
}

// Appui sur la touche de roulade : sans effet tant qu'un allié debout et libre peut venir ouvrir le cocon
export function seDebattre(P, j) {
  if (!j.cocon || P.joueursActifs().some(o => o !== j && !o.cocon)) return;
  P.ev.push({ k: 'debat', id: j.id, x: r1(j.x), y: r1(j.y) });
  frapperCocon(P, j, conf(P).cocon.debat);
}

// La grande toile ou le nuage s'étale : parade parfaite pour qui vient de partir de là, si son esquive l'emmène dehors
function sortir(P, z) {
  const dans = (x, y) => hyp(x - z.x, y - z.y) < z.r;
  for (const j of P.joueurs.values()) {
    const reste = j.st.teleport ? 0 : Math.max(0, j.roll) * j.st.rouladeVitesse;      // chemin que l'esquive va encore parcourir
    if (!dans(j.x + j.rx * reste, j.y + j.ry * reste)) P.parfaite(j, P.boss, o => dans(o.x, o.y), false);
  }
}

// ---------- nappes au sol : toile (ralentit) et poison (dégâts continus) ----------
export function stepNappes(P, dt) {
  // Toiles fixes du nid : présentes pendant tout le niveau, même réglage que la grande toile (toile.ralenti)
  for (const z of P.arene.toiles || []) for (const j of P.joueurs.values()) {
    if (j.etat === 'ok' && hyp(j.x - z.x, j.y - z.y) < z.r) P.ralentir(j, 0.12, conf(P).toile.ralenti);
  }
  for (let i = P.nappes.length - 1; i >= 0; i--) {
    const z = P.nappes[i];
    if (z.vol > 0) { z.vol -= dt; if (z.vol <= 0) { P.ev.push({ k: 'etale', q: z.k, x: r1(z.x), y: r1(z.y), r: z.r }); sortir(P, z); } continue; }
    z.t -= dt;
    if (z.t <= 0) { P.nappes.splice(i, 1); continue; }
    for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || hyp(j.x - z.x, j.y - z.y) >= z.r) continue;
      if (z.ralenti) P.ralentir(j, 0.12, z.ralenti);
      if (z.dps) P.drainer(j, z.dps * dt, z.k !== 'braise');
    }
  }
}
