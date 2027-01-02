// Niveau 5 : les pouvoirs des joueurs, tels que l'Archiviste les leur renvoie. Il copie le pouvoir de quelqu'un avec ses améliorations
// (nombre de flèches, rayon, durée, rebonds…) ; le reste des valeurs est dans data/episodes.json, sous « archiviste.pouvoirs ».
// Le boss lui-même (déplacements, lecture, choix de ses attaques) est dans archiviste.js.
//
// Une page de son livre : { p : le pouvoir, de : le joueur à qui il l'a pris, v : les valeurs de ce joueur (voir pouvoirsJoueur) }.
// Réussir une parade parfaite sur un pouvoir copié arrache la page : il ne peut plus s'en servir tant qu'il ne l'a pas relu.
//
// Ce fichier tient aussi les « sorts » : zones annoncées au sol qui frappent une fois à la fin de leur délai, puis restent
// éventuellement actives (pluie de flèches, sol consacré). Un nouveau pouvoir de joueur = une entrée dans COPIES et ses valeurs.

import { hyp, cl, vueLibre, distanceLibre, horsMurs, borner } from '../shared/arene.js';
import { lancerTrait, norme } from './gladiateurs.js';
import { refleter } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;
const TOUR = Math.PI * 2;
const JOUEUR = 12;      // rayon d'un joueur
const ecart = (a, b) => Math.abs(norme(a - b));
export const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

/** Passe dans un état pour cette durée */
export function etat(b, st, duree) { b.st = st; b.tm = b.td = duree; b.vr = 0; }
/** Multiplicateur de ses dégâts : difficulté, et cri de guerre copié */
export const force = b => b.mult * (b.cri > 0 ? 1 + b.criForce : 1);

// ---------- pages du livre ----------
/** Ce que ses propres attaques abîment au passage : ses grimoires, pas ses illusions (seuls les joueurs les effacent) */
export const livres = P => P.mobs.filter(m => m.k !== 'illusion');
/** Rend à j le pouvoir que l'Archiviste lui a volé */
export function rendre(P, j) {
  if (!j.vole) return;
  P.ev.push({ k: 'rendu', x: r1(j.x), y: r1(j.y), id: j.id, p: j.vole.p });
  j.vole = null;
}
/** Une parade parfaite de j arrache cette page ; celui à qui elle était retrouve aussitôt son pouvoir, même volé, et les illusions qui la tenaient s'effacent */
function arracher(P, page, j) {
  const b = P.boss, i = page && b && b.livre ? b.livre.indexOf(page) : -1;
  if (i < 0) return;
  b.livre.splice(i, 1);
  const o = P.joueurs.get(page.de), k = o ? o.pv.findIndex(p => p.id === page.p) : -1;
  if (k >= 0) o.cds[k] = 0;
  for (const a of P.joueurs.values()) if (a.vole?.p === page.p) rendre(P, a);
  for (const m of P.mobs) if (m.k === 'illusion' && m.livre[0] === page) m.efface = true;
  P.ev.push({ k: 'arrache', x: r1(b.x), y: r1(b.y), id: j.id, p: page.p });
}
/** Parade parfaite contre l'Archiviste (mêmes règles que Partie.parfaite) ; page : celle d'où vient le coup, s'il est copié */
export function parer(P, j, touche, page, corps = true) {
  if (!P.parfaite(j, P.boss, touche, corps)) return false;
  arracher(P, page, j);
  return true;
}

// ---------- sorts : zones annoncées ----------
/** f : 'c' cercle (l rayon), 'l' couloir (a direction, l longueur, w largeur), 's' secteur (l rayon, o ouverture) */
export function dansZone(z, o, marge = 0) {
  const dx = o.x - z.x, dy = o.y - z.y, d = hyp(dx, dy), m = JOUEUR + marge;
  if (z.f === 'c') return d < z.l + m * 0.5;
  if (z.f === 's') return d < z.l + m && (d < m || ecart(Math.atan2(dy, dx), z.a) < z.o / 2 + Math.asin(m / d));
  const C = Math.cos(z.a), S = Math.sin(z.a), f = dx * C + dy * S;
  return f > -m && f < z.l + m * 0.5 && Math.abs(dx * S - dy * C) < z.w / 2 + m * 0.7;
}

/**
 * Pose un sort. t : délai ; degats, effet(P, j, z) : ce qu'il fait à qui s'y trouve à la fin du délai ; tenue, dps, soin : ensuite, tant qu'il
 * reste au sol ; q : son nom, pour l'image et le son ; page : le pouvoir copié d'où il vient
 */
export function poser(P, z) {
  const s = { id: P.nid++, f: 'c', a: 0, degats: 0, tenue: 0, dps: 0, soin: 0, page: null, ...z };
  s.td = s.t;
  P.sorts.push(s);
  return s;
}

function frapper(P, z) {
  P.ev.push({ k: 'magie', q: z.q, x: r1(z.x), y: r1(z.y), a: r2(z.a), r: Math.round(z.l) });
  if (!z.degats && !z.effet) return;
  const touche = o => dansZone(z, o);
  for (const j of P.joueurs.values()) {
    if (parer(P, j, touche, z.page) || j.etat !== 'ok' || !touche(j)) continue;
    if (z.degats ? !P.blesserJoueur(j, z.degats, z.x, z.y) : P.esquive(j) || j.inv > 0) continue;
    z.effet?.(P, j, z);
  }
  // Ses livres ne sont pas à l'abri de ses propres attaques
  if (z.degats) for (const m of livres(P)) if (dansZone(z, m, m.r - JOUEUR)) { m.hp -= 40; m.hurt = 0.15; }
}

export function stepSorts(P, dt) {
  const b = P.boss;
  for (const z of [...P.sorts]) {
    if (z.t > 0) {
      z.t -= dt;
      if (z.t > 0) continue;
      frapper(P, z);
    } else {
      z.tenue -= dt;
      if (z.dps) for (const j of P.joueurs.values()) if (dansZone(z, j)) P.drainer(j, z.dps * dt, false);
      if (z.soin && b && b.dead <= 0 && dansZone(z, b)) b.hp = Math.min(b.max, b.hp + b.max * z.soin * dt);
    }
    if (z.tenue <= 0) P.sorts = P.sorts.filter(q => q !== z);
  }
}

/** Réduit au silence : plus aucun pouvoir pendant ce temps (il peut toujours attaquer et esquiver) */
export function faireTaire(P, j, duree) {
  j.silence = Math.max(j.silence, duree);
  P.ev.push({ k: 'muet', x: r1(j.x), y: r1(j.y), id: j.id });
}

const glacer = (duree, facteur) => (P, j) => { if (j.etat === 'ok') P.ralentir(j, duree, facteur); };
const pousser = (P, j, a, v) => { if (j.etat === 'ok' && !j.prise) { j.kx = Math.cos(a) * v; j.ky = Math.sin(a) * v; } };

// ---------- projectiles particuliers ----------
/** Miroir de poche : même un projectile qui traverse tout s'arrête là. @returns vrai s'il est renvoyé */
const renvoyee = (P, a, touche) => [...P.joueurs.values()].some(j => !a.touches.has(j) && touche(j) && refleter(P, j, a, a.de));
// Ce que fait un projectile qui passe au travers de tout : une touche par joueur. @returns vrai s'il a fini sa course
function transpercer(P, a, l, demi) {
  const z = { f: 'l', x: a.x - Math.cos(a.ang) * l, y: a.y - Math.sin(a.ang) * l, a: a.ang, l, w: demi * 2 }, touche = o => dansZone(z, o);
  if (renvoyee(P, a, touche)) return true;
  for (const j of P.joueurs.values()) if (!a.touches.has(j) && (parer(P, j, touche, a.page) || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, a.degats, a.x - a.vx * 0.05, a.y - a.vy * 0.05))) a.touches.add(j);
  for (const m of livres(P)) if (!a.touches.has(m) && dansZone(z, m)) { a.touches.add(m); m.hp -= 40; m.hurt = 0.15; }
  return false;
}
function volerPercante(P, a, dt) {
  const l = hyp(a.vx, a.vy) * dt;
  a.x += a.vx * dt; a.y += a.vy * dt; a.t -= dt;
  if (!transpercer(P, a, l, a.r) && a.t > 0 && !horsMurs(a.x, a.y, P.arene)) return false;
  const q = borner(a.x, a.y, P.arene);
  P.ev.push({ k: 'tombe', q: a.k, x: r1(q.x), y: r1(q.y), ang: r2(a.ang) });
  return true;
}
// Marteau de lumière : il tourne autour du point où il a été lancé, de plus en plus loin, et passe au travers des rayonnages
function volerMarteau(P, a, dt) {
  const c = a.c, x = a.x, y = a.y;
  a.age += dt;
  const k = Math.min(1, a.age / c.duree), l = c.depart + (c.portee - c.depart) * k, ang = a.phase + TOUR * c.tours * k;
  a.x = a.cx + Math.cos(ang) * l; a.y = a.cy + Math.sin(ang) * l;
  a.vx = (a.x - x) / dt; a.vy = (a.y - y) / dt; a.ang = Math.atan2(a.vy, a.vx); a.t = c.duree - a.age;
  const touche = o => hyp(o.x - a.x, o.y - a.y) < a.r + JOUEUR;
  if (P.parer(a, a.r) || renvoyee(P, a, touche)) { P.ev.push({ k: 'tombe', q: a.k, x: r1(a.x), y: r1(a.y), ang: r2(a.ang) }); return true; }      // arrêté par le bouclier d'un paladin
  for (const j of P.joueurs.values()) if (!a.touches.has(j) && (parer(P, j, touche, a.page) || j.etat === 'ok' && touche(j) && P.blesserJoueur(j, a.degats, a.cx, a.cy))) a.touches.add(j);
  return k >= 1;
}

// ---------- les seize pouvoirs ----------
// vue : il lui faut voir sa cible ; proche(c, v) : distance à laquelle il doit être (sinon il se replie et réapparaît à côté d'elle)
// annonce(P, b, c, v) : zones montrées au sol pendant qu'il prépare, dans la direction où il regarde
// jeter(P, b, c, page, p) : le pouvoir part ; rend vrai si l'Archiviste est passé dans un autre état (sinon il reprend son souffle)
// buts(P, b, c) : points visés, qui ne bougent plus une fois la visée verrouillée ; vise(P, b, c, p) : à chaque pas tant qu'elle ne l'est pas
// b.face : direction visée ; il suit sa cible jusqu'à c.verrou de la fin de la préparation
const nb = P => Math.max(1, P.joueurs.size);
const autour = (b, l) => [{ f: 'c', x: b.x, y: b.y, l }];
const murs = P => ({ ...P.arene, piliers: [] });
const viser = (P, page, extra) => ({ page, pare: (P2, j) => arracher(P2, page, j), ...extra });
/** Joueurs debout, en commençant par sa cible */
export function cibles(P, b) { const l = P.joueursActifs(), i = Math.max(0, l.findIndex(j => j.id === b.cible)); return [...l.slice(i), ...l.slice(0, i)]; }

export const COPIES = {
  // ----- archer -----
  volee: {
    vue: true,
    annonce: (P, b, c, v) => [{ f: 's', x: b.x, y: b.y, l: 300, o: c.ecart * (v.fleches - 1) + 0.08 }],
    jeter(P, b, c, page) { const n = page.v.fleches; for (let i = 0; i < n; i++) lancerTrait(P, 'c_fleche', b, b.face + (i - (n - 1) / 2) * c.ecart, b.r, c.trait, force(b), viser(P, page)); },
  },
  fleche_percante: {
    annonce: (P, b, c) => [{ f: 'l', x: b.x, y: b.y, l: distanceLibre(b.x, b.y, b.face, 0, murs(P)), w: c.largeur }],
    jeter(P, b, c, page) { lancerTrait(P, 'c_percante', b, b.face, b.r, { vitesse: c.vitesse, portee: 1400, rayon: c.largeur / 2, degats: c.degats }, force(b), { page, pas: volerPercante, touches: new Set() }); },
  },
  pluie_de_fleches: {
    jeter(P, b, c, page) { for (const j of P.joueursActifs()) poser(P, { q: 'pluie_de_fleches', x: j.x, y: j.y, l: page.v.rayon, t: c.delai, tenue: page.v.duree, dps: c.degatsParSeconde * force(b), page }); },
  },
  fleche_glacante: {
    vue: true,
    annonce: (P, b) => [{ f: 'l', x: b.x, y: b.y, l: distanceLibre(b.x, b.y, b.face, 0, P.arene), w: 8, c: 1 }],
    jeter(P, b, c, page) { b.salve = { k: 'c_glace', n: c.nombre, i: 0, c, plus: viser(P, page, { effet: glacer(page.v.lent, c.ralenti) }) }; etat(b, 'salve', 0); return true; },
  },

  // ----- barbare -----
  tourbillon: {
    proche: c => c.proche,
    annonce: (P, b, c, v) => autour(b, v.rayon * c.rayon),
    jeter(P, b, c, page) { b.moulin = { page, l: page.v.rayon * c.rayon, c }; etat(b, 'tourne', page.v.duree * c.duree * (b.rafale ? 0.5 : 1)); return true; },      // plus court dans son dernier chapitre : d'autres pages attendent
  },
  charge: {
    vue: true,
    annonce: (P, b) => [{ f: 'l', x: b.x, y: b.y, l: hyp(b.tx - b.x, b.ty - b.y) + b.r, w: b.r * 2 }],
    vise(P, b, c, p) { P.viserCharge(b, c, b.face, dist(b, p)); },
    jeter(P, b, c, page) {
      b.touches = new Set(); b.elan = { page, c, v: page.v.vitesse * c.vitesse, l: hyp(b.tx - b.x, b.ty - b.y) };      // l : distance qu'il lui reste à parcourir
      etat(b, 'charge', b.elan.l / b.elan.v);
      return true;
    },
  },
  fracas: {
    proche: c => c.proche,
    annonce: (P, b, c, v) => ondes(P, b, c, v),
    jeter(P, b, c, page) { ondes(P, b, c, page.v).forEach((z, i) => poser(P, { ...z, q: 'fracas', t: 0.02 + i * c.intervalle, degats: c.degats * force(b), effet: glacer(page.v.lent, 0.6), page })); },
  },
  cri_de_guerre: {
    jeter(P, b, c, page) { b.cri = page.v.duree * c.duree; b.criForce = page.v.degatsBoost; b.criArmure = page.v.armureBoost; b.hate = c.hate; },
  },

  // ----- mage -----
  boule_de_feu: {
    vue: true,
    buts: (P, b, c) => boules(P, b, c),
    annonce: (P, b, c, v) => (b.buts || boules(P, b, c)).map(q => ({ f: 'c', x: q.x, y: q.y, l: v.rayon * c.souffle })),
    jeter(P, b, c, page) {
      const l = page.v.rayon * c.souffle;
      for (const q of b.buts || boules(P, b, c)) {
        // La zone où elle va éclater reste montrée pendant son vol ; un rayonnage l'arrête en chemin
        const a = vers(b, q), d = Math.max(30, dist(b, q) - b.r), but = b.r + Math.min(d, distanceLibre(b.x, b.y, a, 0, P.arene) - b.r);
        lancerTrait(P, 'c_feu', b, a, b.r, { vitesse: page.v.vitesse * c.vitesse, portee: d, rayon: c.rayon, degats: 0 }, 1,
          viser(P, page, { but: { x: b.x + Math.cos(a) * but, y: b.y + Math.sin(a) * but, l, t: (but - b.r) / (page.v.vitesse * c.vitesse), degats: c.degats * force(b) }, fin: (P2, a) => poser(P2, { q: 'boule_de_feu', x: a.x, y: a.y, l, t: 0.001, degats: c.degats * force(b), page }) }));
      }
    },
  },
  nova_de_givre: {
    proche: c => c.proche,
    annonce: (P, b, c, v) => autour(b, v.rayon * c.rayon),
    jeter(P, b, c, page) {
      const gel = glacer(page.v.lent, c.ralenti);
      poser(P, { q: 'nova_de_givre', x: b.x, y: b.y, l: page.v.rayon * c.rayon, t: 0.001, degats: c.degats * force(b), page, effet(P2, j, z) { gel(P2, j); pousser(P2, j, vers(z, j), c.recul); } });
    },
  },
  chaine_eclairs: {
    vue: true,
    annonce(P, b, c) { const p = P.joueurs.get(b.cible); return p ? [{ f: 'l', x: b.x, y: b.y, a: vers(b, p), l: Math.min(c.portee, dist(b, p)), w: 14, c: 1 }] : []; },
    // La foudre part sur sa cible, puis saute de joueur en joueur. Un rayonnage l'arrête : elle ne touche alors personne
    jeter(P, b, c, page) {
      const reste = P.joueursActifs(), chaine = [];
      for (let de = b; chaine.length <= page.v.rebonds; de = chaine.at(-1)) {
        const max = de === b ? c.portee : page.v.saut * c.saut, l = reste.filter(j => (de !== b || j.id === b.cible) && dist(de, j) < max && vueLibre(de.x, de.y, j.x, j.y, P.arene)).sort((j, k) => dist(de, j) - dist(de, k));
        if (!l.length) break;
        chaine.push(l[0]); reste.splice(reste.indexOf(l[0]), 1);
      }
      if (!chaine.length) { P.ev.push({ k: 'magie', q: 'rate', x: r1(b.x), y: r1(b.y), a: 0, r: 0 }); etat(b, 'rate', P.d.episodes.monstres.archiviste.surpris); return true; }
      P.ev.push({ k: 'eclair', x: r1(b.x), y: r1(b.y), pts: [[r1(b.x), r1(b.y)], ...chaine.map(j => [r1(j.x), r1(j.y)])] });
      let de = b;
      for (const j of chaine) { if (!parer(P, j, () => true, page)) P.blesserJoueur(j, c.degats * force(b), de.x, de.y); de = j; }
    },
  },
  meteore: {
    jeter(P, b, c, page) {
      const l = cibles(P, b), n = c.nombre + c.parJoueurEnPlus * (nb(P) - 1);
      for (let i = 0; i < n && l.length; i++) {
        const j = l[i % l.length], loin = i >= l.length ? 70 : 0, a = P.rnd(0, TOUR), q = borner(j.x + j.vx * 0.6 + Math.cos(a) * loin, j.y + j.vy * 0.6 + Math.sin(a) * loin, P.arene, 10);
        poser(P, { q: 'meteore', x: q.x, y: q.y, l: page.v.rayon, t: c.delai + i * c.intervalle, degats: c.degats * force(b), page });
      }
    },
  },

  // ----- paladin -----
  // Le sol qu'il consacre le soigne et brûle les joueurs ; il y reste tant qu'il dure
  sol_consacre: {
    annonce: (P, b, c, v) => autour(b, v.rayon * c.rayon),
    jeter(P, b, c, page) { b.ancre = poser(P, { q: 'sol_consacre', x: b.x, y: b.y, l: page.v.rayon * c.rayon, t: c.delai, tenue: page.v.duree * c.duree, dps: c.degatsParSeconde * force(b), soin: c.soin, page }); },
  },
  // Bouclier : le briser à temps l'étourdit ; sinon, il éclate
  bouclier_sacre: {
    jeter(P, b, c, page) { const pv = page.v.absorbe * c.absorbe * (1 + c.absorbeParJoueurEnPlus * (nb(P) - 1)); b.bouclier = { pv, max: pv, t: page.v.duree * c.duree, c, page }; },
  },
  marteau_de_lumiere: {
    annonce: (P, b, c) => autour(b, c.depart + c.rayon),
    jeter(P, b, c, page) {
      const n = b.furie ? c.furie : c.nombre, t = { ...c, portee: page.v.portee * c.portee, vitesse: 1 };
      for (let i = 0; i < n; i++) lancerTrait(P, 'c_marteau', b, b.face + i / n * TOUR, c.depart, t, force(b), { page, pas: volerMarteau, touches: new Set(), age: 0, cx: b.x, cy: b.y, phase: b.face + i / n * TOUR, vx: 0, vy: 0 });
    },
  },
  // Défi : il attire à lui tous ceux qui sont dans le cercle, puis le sol éclate sous lui
  defi: {
    proche: c => c.proche,
    annonce: (P, b, c, v) => autour(b, v.rayon * c.rayon),
    jeter(P, b, c, page) {
      poser(P, { q: 'defi', x: b.x, y: b.y, l: page.v.rayon * c.rayon, t: 0.001, page, effet(P2, j, z) { pousser(P2, j, vers(j, z), cl((dist(j, z) - c.arrive) * 6.2, 0, c.force)); } });
      poser(P, { q: 'defi_eclat', x: b.x, y: b.y, l: c.eclat.rayon, t: c.eclat.delai, degats: c.eclat.degats * force(b), page });
      b.cri = Math.max(b.cri, page.v.duree); b.criForce = 0; b.criArmure = page.v.armureBoost; b.hate = 1; b.ancre = { x: b.x, y: b.y, t: c.eclat.delai };
    },
  },
};

// Les ondes du fracas, en ligne devant lui
function ondes(P, b, c, v) {
  return Array.from({ length: c.nombre }, (_, i) => { const l = c.depart + i * c.pas; return { f: 'c', x: b.x + Math.cos(b.face) * l, y: b.y + Math.sin(b.face) * l, l: v.rayon * 0.85 }; }).filter((z, i) => !i || !horsMurs(z.x, z.y, P.arene));
}
// Où tombent ses boules de feu : sur un joueur chacune ; en phase 2, deux de plus de part et d'autre de sa cible
function boules(P, b, c) {
  const l = cibles(P, b), n = Math.min(l.length, c.nombre + c.parJoueurEnPlus * (nb(P) - 1)), q = l.slice(0, n).map(j => ({ x: j.x, y: j.y }));
  if (b.furie && l.length) for (const s of [-1, 1]) { const a = vers(b, l[0]) + s * c.ecart, d = dist(b, l[0]); q.push(borner(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.arene, 10)); }
  return q;
}
/** Zones montrées pendant la préparation de cette page */
export function annoncer(P, b, c, page) {
  const e = COPIES[page.p];
  return e.annonce ? e.annonce(P, b, c, page.v).map(z => ({ a: b.face, ...z })) : [];
}
