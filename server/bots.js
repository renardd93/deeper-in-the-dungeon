// Bots alliés : des joueurs tenus par le serveur, ajoutés depuis le salon. Leur niveau de jeu se règle dans data/bots.json.
//
// Un bot suit les mêmes règles qu'un joueur (PV, ressource, recharges, tir ami) : à chaque pas, penserBots regarde la partie et
// envoie une entrée (marche, visée, touches) comme le ferait un navigateur.
//
//   dangers   tout ce qui va frapper, où et quand. Un bot n'en tient compte qu'après son temps de réaction, et ne devine pas ce
//             qu'un joueur ne voit pas (chute de la Matriarche avant qu'elle tombe, flèches tirées depuis le nuage de sable)
//   objectif  relever un allié à terre, sinon libérer un allié (cocon, noyé, tentacule, lasso), sinon attaquer
//   marche    la meilleure de 16 directions : le moins de danger, puis la bonne distance de sa cible
//   esquive   quand marcher ne suffit plus à éviter un coup
//   attaque   retenue tant qu'un allié est sur le trajet du projectile, dans l'arc ou dans la zone
//
// Pour un nouveau danger : l'ajouter dans dangers(). Pour un nouveau pouvoir : une entrée dans POUVOIRS (sinon les bots ne s'en servent pas).

import { cl, hyp, borner, collision, horsMurs, vueLibre, distanceLibre, dansEau, teleporter, RAYONNAGE } from '../shared/arene.js';
import { touchable, pointProche } from './pieuvre.js';
import { passeBouclier, gardeDevant } from './gladiateurs.js';
import { pointCorde } from './centaure.js';
import { annoncer } from './copies.js';
import { futurs, reste } from './archiviste.js';
import { flanc } from './jumeaux.js';
import { pendu } from './pieges.js';

const TOUR = Math.PI * 2;
const JOUEUR = 12;      // rayon d'un joueur
const HORIZON = 1.3;    // jusqu'où un bot prévoit, en secondes
const TEMPS = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1, HORIZON];
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * TOUR / 16), Math.sin(i * TOUR / 16)]);
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const attaqueDe = (P, j) => P.d.personnages[j.profil.perso || 'archer'].attaque;
const auCorps = (P, j) => attaqueDe(P, j).type === 'melee';

// ---------- récompenses ----------
// Un nouveau pouvoir d'abord, puis ce qui l'améliore, puis l'équipement de son personnage ; un peu de hasard pour varier
function interet(o) {
  if (o.type === 'consommable') return 1;
  return { pouvoir: 4, upgrade: 3, talent: 2.2, passif: 1.8 }[o.sousType] || (o.perso ? 3 : 2);
}
export function choisirRecompense(P, j) {
  if (!j.lv || j.lv.fait) return;
  const notes = j.lv.choix.map(id => [id, interet(P.d.objetsParId[id]) + P.alea() * 1.5]).sort((a, b) => b[1] - a[1]);
  P.choisir(j.id, notes[0][0]);
}
/** Donne à un bot qui arrive autant de récompenses que le joueur qui l'accompagne (à appeler avant le premier épisode) */
export function rattraper(P, j, nombre) {
  while (j.profil.choix.length < nombre) { choisirRecompense(P, j); P.genererNiveau(j); }
}

// ---------- dangers ----------
// Profondeur d'un point dans une zone, en pixels : positive dedans (rayon du joueur compris), négative dehors
const cercle = (x, y, r, v) => (px, py, t) => r + JOUEUR - (v ? hyp(px - x - v.vx * t, py - y - v.vy * t) : hyp(px - x, py - y));
function couloir(x, y, a, l, demi) {
  const C = Math.cos(a), S = Math.sin(a);
  return (px, py) => { const dx = px - x, dy = py - y, f = dx * C + dy * S; return Math.min(demi + JOUEUR - Math.abs(dx * S - dy * C), f + demi + JOUEUR, l + JOUEUR - f); };
}
const secteur = (x, y, a, r, ouverture) => (px, py) => { const d = hyp(px - x, py - y); return Math.min(r + JOUEUR - d, d < JOUEUR ? JOUEUR : JOUEUR + d * (ouverture / 2 - ecart(Math.atan2(py - y, px - x), a))); };

/**
 * Tout ce qui menace les joueurs en ce moment. Un danger : cle (le reconnaître d'un pas à l'autre), poids (à peu près ses dégâts), et
 *   zone : fond(x, y, t), et t0 à t1, le moment où elle frappe ; ou quand(x, y), si ce moment dépend de l'endroit
 *   tir  : projectile { x, y, vx, vy, r, t1 }
 * contact : un combattant au corps à corps s'en accommode ; su : visible depuis longtemps, sans temps de réaction ; attendu : il
 *   sait que le coup va venir, il réagit deux fois plus vite ; sauf : le joueur qu'il épargne ; pour : le seul qu'il menace
 */
function dangers(P) {
  const l = [], M = P.d.episodes.monstres, mult = P.confEpisode().mult, b = P.boss && P.boss.dead <= 0 ? P.boss : null;
  const zone = (cle, t0, t1, poids, fond, plus) => l.push({ cle, t0: Math.max(0, t0), t1: Math.max(0, t1), poids, fond, ...plus });
  const tir = (cle, a, r, poids, t1, plus) => l.push({ cle, tir: a, r: r + JOUEUR, poids, t1, ...plus });
  // Couloir parcouru à cette vitesse, à partir de l'instant t0
  const course = (cle, x, y, a, longueur, demi, t0, vitesse, poids) => {
    const C = Math.cos(a), S = Math.sin(a), depart = Math.max(0, t0);
    l.push({ cle, poids, fond: couloir(x, y, a, longueur, demi), quand: (px, py) => depart + Math.max(0, (px - x) * C + (py - y) * S - demi) / vitesse });
  };

  // Pouvoir copié par l'Archiviste ou l'une de ses illusions (q), tel qu'il est annoncé au sol. Hors de leur vue, on ne risque pas la foudre
  const enVue = (q, portee) => (x, y) => (hyp(x - q.x, y - q.y) < portee && vueLibre(q.x, q.y, x, y, P.arene) ? 24 : -24);
  const copie = (debut, q, g) => {
    const f = q.illusion ? M.illusion.force : 1;
    if (q.st === 'tourne') zone(debut + ' tourne', 0, Math.min(1, q.tm), q.moulin.c.degats * f, (x, y, t) => q.moulin.l + JOUEUR + q.moulin.c.vitesse * 0.6 * t - hyp(x - q.x, y - q.y));
    else if (q.st === 'charge') course(debut + ' charge', q.x, q.y, q.face, hyp(q.tx - q.x, q.ty - q.y) + q.r, q.r, 0, q.elan.v, q.elan.c.degats * f);
    else if (q.st === 'incante') {
      const { p, v } = q.page, c = g.pouvoirs[p], poids = (c.degats || c.trait?.degats || c.eclat?.degats || 20) * f, cle = debut + ' ' + p;
      for (const [i, z] of annoncer(P, q, c, q.page).entries()) {
        if (p === 'fleche_percante') course(cle, z.x, z.y, z.a, z.l, z.w / 2, q.tm, c.vitesse, poids);
        else if (p === 'charge') course(cle, z.x, z.y, z.a, z.l, q.r, q.tm, v.vitesse * c.vitesse, poids);
        else if (p === 'fleche_glacante') course(cle, z.x, z.y, z.a, z.l, c.trait.rayon, q.tm, c.trait.vitesse, poids);
        else if (p === 'chaine_eclairs') zone(cle, q.tm, q.tm, poids, enVue(q, c.portee), { pour: q.cible, attendu: true });
        else { const t = q.tm + (p === 'fracas' ? i * c.intervalle : p === 'boule_de_feu' ? hyp(z.x - q.x, z.y - q.y) / (v.vitesse * c.vitesse) : 0); zone(cle + i, t, t, poids, forme(z)); }
      }
    }
  };

  for (const o of P.bombes) zone('o' + o.id, o.t, o.t, o.degats, cercle(o.x, o.y, o.r));
  for (const m of P.mobs) {
    const s = M[m.k];
    if (m.hp <= 0 || m.bombe || m.tient) continue;
    if (m.illusion) { if (!(m.z > 30)) copie('i' + m.id, m, M.archiviste); continue; }
    if (s.gestes) {      // gladiateur : sans danger tant qu'il ne prépare rien
      const c = m.geste > 0 && s.gestes[m.g.nom];
      if (!c) continue;
      if (c.trait) course('g' + m.id, m.x, m.y, m.face, c.trait.portee, c.trait.rayon, m.geste, c.trait.vitesse, 20);
      else zone('g' + m.id, m.geste, m.geste, c.degats * mult, c.rayon ? secteur(m.x, m.y, m.face, c.rayon, c.angle) : couloir(m.x, m.y, m.face, c.longueur, c.largeur / 2));
    } else if (s.tir) {      // grimoire : le mot qu'il va tirer
      const c = s.tir;
      if (m.geste > 0) for (let i = 0; i < c.nombre; i++) course('g' + m.id, m.x, m.y, m.face + (i - (c.nombre - 1) / 2) * c.ecart, c.trait.portee, c.trait.rayon, m.geste, c.trait.vitesse, c.trait.degats * mult);
    } else if (s.explosion) zone('c' + m.id, 0, 0.8, 14, cercle(m.x, m.y, m.r + s.portee + 16, m.suivi), { su: true });
    else if (m.geste > 0) zone('n' + m.id, m.geste, m.geste, 26, cercle(m.x, m.y, m.r + s.portee, m.suivi));      // noyé, bras levés
    else zone('c' + m.id, m.cd, m.cd + 0.6, s.degats * mult, cercle(m.x, m.y, m.r + s.portee, m.suivi), { contact: true, su: true });
  }
  for (const z of P.nappes) zone('z' + z.id, z.vol, z.vol + Math.min(z.t, 1.2), z.dps ? z.dps * 1.4 : 8, cercle(z.x, z.y, z.r - (z.dps ? 6 : JOUEUR)));
  for (const [i, z] of (P.arene.toiles || []).entries()) zone('w' + i, 0, 1, 6, cercle(z.x, z.y, z.r - JOUEUR), { su: true });
  for (const a of P.jets) tir('j' + a.salve, a, M.matriarche.jets.rayon, 24, HORIZON);
  for (const a of P.encres) tir('e' + a.id, a, M.pieuvre.encre.rayon, 14, a.t);
  for (const a of P.traits) if (a.but) zone('t' + a.id, reste(a), reste(a), a.but.degats, cercle(a.but.x, a.but.y, a.but.l)); else tir('t' + a.id, a, a.r, a.k === 'lasso' || a.k === 'filet' ? 26 : a.k === 'croc' ? 42 : a.degats, a.t > 0 ? a.t : HORIZON);
  for (const z of P.sorts) zone('s' + z.id, z.t, Math.max(0, z.t) + z.tenue, z.dps ? z.dps * 1.2 : z.degats || 16, forme(z));
  // Tir ami : projectiles, zones et tourbillons des autres joueurs
  for (const a of P.joueurs.values()) if (a.tourb && a.etat === 'ok') zone('v' + a.id, 0, a.tourb.t, 12, cercle(a.x, a.y, a.tourb.p.rayon), { su: true, sauf: a.id });
  for (const a of P.fleches) if (!a.soin) tir('f' + a.id, a, a.r + (a.boum ? 20 : 0), a.boum ? 16 : a.dmg * P.regles.tirAmi, a.life, { sauf: a.own });
  for (const z of P.zones) if (z.k !== 's') zone('p' + z.id, z.delai, z.delai + (z.tm || 0), z.boum ? 22 : 10, cercle(z.x, z.y, z.r), { sauf: z.boum && z.own });
  if (!b) return l;

  const g = M[b.k], contact = () => zone('bc', 0, 0.8, g.degatsContact * b.mult, cercle(b.x, b.y, b.r + 6, b.suivi), { su: true });
  // Un boss qui marche tourne vers sa proie : il peut gagner du terrain dans toutes les directions
  const approche = () => zone('bc', 0, 0.4, g.degatsContact * b.mult, (x, y, t) => b.r + 6 + JOUEUR + g.vitesse * t - hyp(x - b.x, y - b.y), { su: true });
  if (b.k === 'gardien') {
    if (b.st === 'walk') approche();
    else if (b.st === 'wind' || b.st === 'leap') { const t = b.st === 'wind' ? b.tm + g.saut.vol : b.tm; zone('b saut', t, t, g.saut.degats * b.mult, cercle(b.tx, b.ty, b.ar)); }
    else if (b.st === 'swind') zone('b tourbillon', b.tm, b.tm, g.tourbillon.degats * b.mult, cercle(b.x, b.y, b.ar));
    else if (b.st === 'cwind' || b.st === 'charge') course('b charge', b.x, b.y, vers(b, { x: b.tx, y: b.ty }), hyp(b.tx - b.x, b.ty - b.y) + b.r, b.r, b.st === 'charge' ? 0 : b.tm, g.charge.vitesse, g.charge.degats * b.mult);
  } else if (b.k === 'matriarche') {
    if (b.st === 'walk') approche();
    else if (b.st === 'chute') zone('b chute', b.tm, b.tm, g.plafond.degats * b.mult, cercle(b.tx, b.ty, g.plafond.rayon), { attendu: true });
    else if (b.st === 'toile' || b.st === 'poison') zone('b ' + b.st, b.tm + g[b.st].vol, HORIZON, b.st === 'toile' ? 8 : g.poison.degatsParSeconde * 1.4, cercle(b.tx, b.ty, g[b.st].rayon - 6));
  } else if (b.k === 'pieuvre') {
    if (b.st === 'sous') zone('b gerbe', b.tm, b.tm, g.plonge.degats * b.mult, cercle(b.x, b.y, b.ar));
    for (const T of P.tentacules) {
      if (T.st === 'remous') zone('T' + T.id, T.t, T.t, 32, cercle(T.x, T.y, g.etreinte.rayon));
      else if (T.k === 'frappe' && (T.st === 'leve' || T.st === 'abat')) { const t = T.st === 'leve' ? T.t + g.frappe.chute : T.t; zone('T' + T.id, t, t, g.frappe.degats * b.mult, couloir(T.x, T.y, T.a, T.l, T.la)); }
      else if (T.k === 'balaye' && (T.st === 'leve' || T.st === 'tourne')) {      // le bras tourne : chaque endroit est frappé à son heure
        const debut = T.st === 'leve' ? T.t : 0, fin = T.st === 'leve' ? g.balaye.duree / (b.furie ? 2 : 1) : T.t, w = TOUR / g.balaye.duree, avance = 0.2;
        l.push({ cle: 'T' + T.id, poids: g.balaye.degats * b.mult, fond: cercle(T.x, T.y, T.l + T.la), quand(px, py) {
          const e = ((Math.atan2(py - T.y, px - T.x) - T.a) * T.sens - avance) % TOUR, t = Math.max(0, (e + TOUR) % TOUR) / w;
          return t > fin + 0.1 ? 1e9 : debut + t;
        } });
      }
    }
  } else if (b.k === 'centaure') {
    const c = g.hache, but = { x: b.tx, y: b.ty }, visee = (cle, longueur, trait, poids) => course('b ' + cle, b.x, b.y, b.vise, Math.min(longueur, distanceLibre(b.x, b.y, b.vise, 0, P.arene)), trait.rayon, b.tm, trait.vitesse, poids);
    if (b.st === 'hache' || b.st === 'tournoie') { const t = b.st === 'hache' ? b.tm : 0; zone('b hache', t, t + 0.9, c.degats * b.mult, cercle(b.x, b.y, c.rayon, b.suivi)); }
    else if (b.st === 'elan' || b.st === 'ruee') course('b ruee', b.x, b.y, b.face, dist(b, but) + b.r, b.r, b.st === 'ruee' ? 0 : b.tm, g.ruee.vitesse, g.ruee.degats * b.mult);
    else if (b.st === 'tir' && b.vr && !b.voile) visee('tir' + b.fleches, 900, g.arc.trait, g.arc.trait.degats * b.mult);
    else if (b.st === 'arme') visee('jet', 900, g.jet.trait, g.jet.trait.degats * b.mult);
    else if (b.st === 'moulinet') visee('lasso', g.lasso.trait.portee, g.lasso.trait, 30);
    if (['galop', 'arc', 'tir', 'poussiere', 'rattrape', 'elan'].includes(b.st)) contact();
    if (b.ruade > 0) zone('b ruade', b.ruade, b.ruade, g.ruade.degats * b.mult + 8, secteur(b.x, b.y, b.face + Math.PI, g.ruade.rayon, g.ruade.angle));
  } else if (b.k === 'archiviste') {
    if (b.st === 'flotte') approche();
    else if (b.st === 'lecture') zone('b lecture', b.tm, b.tm, b.furie ? 30 : 15, enVue(b, g.lecture.portee), { pour: b.lu });
    else if (b.st === 'chut') zone('b chut', b.tm, b.tm, 18, cercle(b.tx, b.ty, g.silence.rayon));
    else if (b.st === 'range' || b.st === 'cri') for (const [i, z] of futurs(P).entries()) zone('b range' + i, b.tm, b.tm, g.rangement.degats, forme(z));
    else copie('b', b, g);
  } else if (b.k === 'jumeaux') {
    if (P.pieges) pieges(P, zone, g.pieges, b);
    const s = b.scene, [A, B] = b.freres, m = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, c = s && g[s.nom];
    if (!s) for (const f of b.freres) {
      const cle = 'b' + f.frere + ' ' + f.st, t = f.tm;
      if (f.st === 'marche') zone(cle, 0, 0.4, g.degatsContact * f.mult, (x, y, t) => f.r + 6 + JOUEUR + g[f.nom].vitesse * t - hyp(x - f.x, y - f.y), { su: true });
      else if (f.st === 'arme') zone(cle, t, t, g.taille.degats * f.mult, secteur(f.x, f.y, f.face + f.cote * g.taille.decale, g.taille.rayon, g.taille.angle));
      else if (f.st === 'leve') zone(cle, t, t, (f.plat ? g.harpon.servi.degats : g.billot.degats) * f.mult, couloir(f.x, f.y, f.face, g.billot.longueur, g.billot.largeur / 2));
      else if (f.st === 'vise') course(cle, f.x, f.y, f.face, distanceLibre(f.x, f.y, f.face, 0, P.arene), g.harpon.trait.rayon, t, g.harpon.trait.vitesse, 42 * f.mult);
      else if (f.st === 'amorce' || f.st === 'moulinet') zone('b1 moulinet', f.st === 'amorce' ? t : 0, f.st === 'amorce' ? t + 0.7 : Math.min(1, t), g.moulinet.degats * f.mult, (x, y) => g.moulinet.bout + JOUEUR - Math.abs(hyp(x - f.x, y - f.y) - g.moulinet.rayon));
      else if (f.st === 'fleau') zone(cle + f.coups, t, t, g.survivant.fleau.degats * f.mult, cercle(f.but.x, f.but.y, g.survivant.fleau.rayon));
    }
    else if (s.nom === 'chaine' && (s.ph === 'tend' || s.ph === 'court')) course('b chaine' + s.reste, m.x, m.y, s.a, s.ph === 'court' ? s.l - s.fait : 800, dist(A, B) / 2 + A.r, s.ph === 'court' ? 0 : s.tm, c.vitesse, c.degats * b.mult);
    else if (s.nom === 'fronde' && s.ph === 'tourne') { zone('b fronde', 0, Math.min(1, s.tm), c.degatsTour * b.mult, cercle(B.x, B.y, c.rayon + A.r)); const t = s.tm + hyp(s.bx - B.x, s.by - B.y) / c.vitesse; zone('b lancer' + s.reste, t, t, c.degats * b.mult, cercle(s.bx, s.by, c.impact)); }
    else if (s.nom === 'fronde' && s.ph === 'vol') zone('b lancer' + s.reste, s.tm, s.tm, c.degats * b.mult, cercle(s.bx, s.by, c.impact));
    else if (s.nom === 'tenaille' && s.ph !== 'place') for (const f of b.freres) course('b tenaille' + f.frere, f.x, f.y, s.ph === 'vise' ? vers(f, s) : f.face, dist(A, B), f.r, s.ph === 'vise' ? s.tm : 0, c.vitesse, c.degats * b.mult);
    else if (s.ph === 'toupie') zone('b toupie', 0, 0.8, c.degats * b.mult, (x, y, t) => c.rayon + JOUEUR + 6 + c.vitesse * 0.7 * t - hyp(x - s.x, y - s.y), { su: true });
    else if (s.ph === 'gronde') zone('b eclat', s.tm, s.tm, c.eclat.degats * b.mult, cercle(s.x, s.y, c.eclat.rayon));
    else if (s.nom === 'execution' && s.ph === 'tire') zone('b lame', s.tm, s.tm, c.degats * b.mult, cercle(s.x, s.y, s.r));
  }
  return l;
}
// Niveau 6 : trappes, rigoles en feu, corde du gibet
function pieges(P, zone, g, b) {
  const { trappes, rigoles: f, noeud: n } = P.pieges, ar = P.arene, carre = z => (x, y) => z.l + 5 - Math.max(Math.abs(x - z.x), Math.abs(y - z.y));
  for (const [i, z] of ar.trappes.entries()) {
    const q = trappes[i], poids = g.trappes.degats * b.mult + 12;
    if (q.st === 'fermee') zone('trappe' + i, 0, 1, 7, carre(z), { su: true });
    else if (q.st === 'grince') zone('grince' + i, q.t, q.t + 1, poids, carre(z));
    else if (q.st === 'ouverte') zone('ouverte' + i, 0, Math.min(1, q.t), poids, carre(z), { su: true });
  }
  for (const i of f.l) { const z = ar.rigoles[i], couve = f.st === 'couve'; zone('rigole' + i, couve ? f.t : 0, couve ? f.t + 1 : Math.min(1, f.t), g.rigoles.degats * b.mult, couloir(z.x, z.y, z.a, z.l, g.rigoles.largeur / 2), { su: !couve }); }
  // Il peut traverser le cercle de la corde, pas s'y attarder
  if (b.furie && g.corde && !n.o && n.repos <= 0 && b.scene?.nom !== 'execution') for (const j of P.joueursActifs()) { const t = n.temps.get(j.id) || 0; zone('noeud' + j.id, Math.max(0, g.corde.delai - t - 0.3), 1.2, 8 + 26 * t / g.corde.delai, cercle(ar.noeud.x, ar.noeud.y, g.corde.rayon - JOUEUR), { su: true, pour: j.id }); }
}
// Zone au sol décrite comme dans copies.js (cercle, couloir ou secteur)
const forme = z => (z.f === 'c' ? cercle(z.x, z.y, z.l) : z.f === 's' ? secteur(z.x, z.y, z.a, z.l, z.o) : couloir(z.x, z.y, z.a, z.l, z.w / 2));

// Ce que ce bot a eu le temps de voir ; il lui arrive d'être inattentif
function percus(P, j, ia, l) {
  const { reaction, inattention } = P.d.bots, cles = new Set();
  const vus = l.filter(d => {
    if (d.sauf === j.id || d.pour && d.pour !== j.id) return false;
    if (d.su) return true;
    cles.add(d.cle);
    if (!ia.vus.has(d.cle)) ia.vus.set(d.cle, P.temps + P.rnd(...reaction) * (d.attendu ? 0.5 : 1) + (P.alea() < inattention ? 0.5 : 0));
    return P.temps >= ia.vus.get(d.cle);
  });
  for (const c of ia.vus.keys()) if (!cles.has(c)) ia.vus.delete(c);
  return vus;
}

// ---------- déplacement ----------
// Pour marcher, une fosse est un obstacle comme une colonne
const sols = new Map();
function solDe(ar) {
  if (!ar.fosses) return ar;
  if (!sols.has(ar.id)) sols.set(ar.id, { ...ar, piliers: [...ar.piliers, ...ar.fosses] });
  return sols.get(ar.id);
}

/**
 * Où serait le bot, à chaque instant de TEMPS, s'il partait dans cette direction (0, 0 : sur place).
 * esquive : il commence par une roulade, une charge au bouclier ou une téléportation. @returns en(t), sa position à l'instant t
 */
function trajet(P, j, dx, dy, esquive) {
  const sol = solDe(P.arene), s = j.st, q = { x: j.x, y: j.y, r: j.r }, pts = [], fixe = Math.max(0, j.imm);
  const eau = j.eau > 0 && dansEau(j.x, j.y, j.eau, P.arene) ? j.eauK : 1, v = s.vitesse * Math.min(eau, j.lent > 0 ? j.lentK : 1);
  if (esquive && s.teleport) teleporter(q, dx, dy, s.teleport, P.arene);
  let avant = 0;
  for (const t of TEMPS) {
    const roule = esquive && !s.teleport ? Math.max(0, Math.min(t, s.rouladeDuree) - avant) : 0, marche = Math.max(0, t - Math.max(avant, fixe) - roule);
    if (dx || dy) { const d = roule * s.rouladeVitesse + marche * v; q.x += dx * d; q.y += dy * d; collision(q, sol); }
    pts.push(q.x, q.y); avant = t;
  }
  return t => {
    let i = 1;
    while (i < TEMPS.length - 1 && TEMPS[i] < t) i++;
    const k = cl((t - TEMPS[i - 1]) / (TEMPS[i] - TEMPS[i - 1]), 0, 1);
    return { x: pts[i * 2 - 2] + (pts[i * 2] - pts[i * 2 - 2]) * k, y: pts[i * 2 - 1] + (pts[i * 2 + 1] - pts[i * 2 - 1]) * k };
  };
}

// Ce que coûte un danger sur ce trajet, et l'instant où il frappe. des : intouchable jusque-là
const RIEN = [0, 1e9];
function risque(d, en, marge, des = 0) {
  const prix = (fond, t) => (fond <= -marge ? 0 : d.poids * (Math.min(1, 0.4 + (fond + marge) / 30) + Math.max(0, fond) / 300) * (1 - 0.3 * t / HORIZON));
  if (d.tir) {      // moment où le projectile passe au plus près
    const p = en(des), q = en(des + 0.2), a = d.tir, vx = (q.x - p.x) / 0.2 - a.vx, vy = (q.y - p.y) / 0.2 - a.vy, x = p.x - a.x - a.vx * des, y = p.y - a.y - a.vy * des;
    const t = cl(-(x * vx + y * vy) / (vx * vx + vy * vy || 1), 0, Math.max(0, Math.min(d.t1, HORIZON) - des));
    return [prix(d.r - hyp(x + vx * t, y + vy * t), des + t), des + t];
  }
  if (d.quand) {
    let q = en(0.3), t = d.quand(q.x, q.y);
    if (t < HORIZON) { q = en(t); t = d.quand(q.x, q.y); }
    if (t > HORIZON || t < des) return RIEN;
    q = en(t);
    return [prix(d.fond(q.x, q.y, t), t), t];
  }
  const debut = Math.max(d.t0, des), fin = Math.min(d.t1, HORIZON), n = fin - debut < 0.05 ? 1 : 4;
  if (fin < debut) return RIEN;
  let pire = 0, quand = 1e9;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? debut + (fin - debut) * i / (n - 1) : debut, q = en(t), c = prix(d.fond(q.x, q.y, t), t);
    if (c > 0 && t < quand) quand = t;
    pire = Math.max(pire, c);
  }
  return [pire, quand];
}

// Point de passage pour contourner la première colonne ou fosse qui barre la route vers (x, y)
function contourner(P, j, x, y) {
  const dx = x - j.x, dy = y - j.y, l = hyp(dx, dy) || 1, c = dx / l, s = dy / l;
  let q = null, f0 = 1e9;
  for (const o of solDe(P.arene).piliers) {
    const ox = o.x - j.x, oy = o.y - j.y, f = ox * c + oy * s, cote = Math.abs(ox * s - oy * c);
    if (f > 0 && f < l && cote < o.r + JOUEUR + 2 && hyp(o.x - x, o.y - y) > o.r + JOUEUR && f < f0) { q = o; f0 = f; }
  }
  if (!q) return { x, y };
  if (P.arene.rayons) {      // un rayonnage se contourne par le bout le plus proche du trajet
    const o = P.arene.rayons.reduce((a, b) => (dist(b, q) < dist(a, q) ? b : a)), e = RAYONNAGE.longueur / 2 + JOUEUR + 12;
    return [-e, e].map(k => ({ x: o.x + Math.cos(o.a) * k, y: o.y + Math.sin(o.a) * k })).filter(b => !horsMurs(b.x, b.y, P.arene, JOUEUR)).sort((a, b) => dist(j, a) + dist(a, { x, y }) - dist(j, b) - dist(b, { x, y }))[0] || { x, y };
  }
  const m = (q.x - j.x) * s - (q.y - j.y) * c > 0 ? 1 : -1, r = q.r + JOUEUR + 14;
  return { x: q.x - s * r * m, y: q.y + c * r * m };
}

// Le boss va tirer, ou se laisser tomber sur quelqu'un : on ne reste pas immobile, et on se met si possible derrière une colonne
const VISE = new Set(['plafond', 'jets', 'arc', 'arme', 'moulinet', 'tir', 'vise', 'salve']);

/** Choisit la marche, et l'esquive s'il le faut. but : { x, y, min, max (distances voulues), poids, cible } */
function seDeplacer(P, j, ia, l, but) {
  const { marge } = P.d.bots, corps = auCorps(P, j), ar = P.arene, b = P.boss;
  const autres = P.joueursActifs().filter(a => a !== j), c = but.cible;
  const poids = d => (d.contact ? (corps ? 0.35 : 1) : 1);
  const loin = dist(j, but), cap = loin > but.max + 20 ? contourner(P, j, but.x, but.y) : but, detour = cap !== but && (cap.x !== but.x || cap.y !== but.y);
  const vise = b && b.dead <= 0 && VISE.has(b.st);
  const haut = P.eau && (P.eau.st === 'monte' || P.eau.st === 'haut');

  const confort = (en, dx, dy) => {
    const q = en(0.25), r = en(0.5), d = dist(q, cap);
    let cout = but.poids * (detour ? d + 40 : Math.max(0, d - but.max, but.min - d));
    if (c && !corps && !detour && loin < but.max + 60 && !vueLibre(r.x, r.y, c.x, c.y, ar)) cout += 8;
    if (!corps) {
      for (const m of P.mobs) { const e = dist(r, m); if (e < 120) cout += (120 - e) / 120 * 8; }
      if (horsMurs(r.x, r.y, ar, 34)) cout += 2.5;
    }
    if (haut && dansEau(r.x, r.y, 1, ar)) cout += 2 + Math.min(...ar.ilots.map(i => dist(r, i))) * 0.03;
    if (vise && vueLibre(b.x, b.y, r.x, r.y, ar)) cout += 5 - Math.min(4, dist(r, b) / 100);
    for (const a of autres) {      // ni collé à un allié, ni dans sa ligne de tir
      const e = dist(q, a), f = (q.x - a.x) * Math.cos(a.aim) + (q.y - a.y) * Math.sin(a.aim), cote = Math.abs((q.x - a.x) * Math.sin(a.aim) - (q.y - a.y) * Math.cos(a.aim));
      if (e < 36) cout += (36 - e) * 0.25;
      if (j.tourb && e < j.tourb.p.rayon + 24) cout += 14;
      if (f > 0 && f < (auCorps(P, a) ? a.st.portee + 14 : 320) && cote < 24) cout += 5 * (1 - cote / 30);
    }
    if (!dx && !dy) return cout + (vise ? 10 : 0);
    cout -= (vise ? 3 : 1.4) * (dx * ia.dx + dy * ia.dy);
    if (c) { const a = vers(j, c); cout -= (ia.gene ? 4 : 1.2) * ia.sens * (dy * Math.cos(a) - dx * Math.sin(a)); }      // il tourne autour de sa cible
    return cout + (ia.souffle ? 1.5 : 0);
  };

  let mieux = null;
  for (const [dx, dy] of j.imm > 0.3 ? [[0, 0]] : [[0, 0], ...DIRECTIONS]) {
    const en = trajet(P, j, dx, dy);
    let danger = 0, proche = 0;
    for (const d of l) { const [p, t] = risque(d, en, marge); danger += p * poids(d); if (t < 0.24) proche += p * poids(d); }
    const cout = danger + confort(en, dx, dy);
    if (!mieux || cout < mieux.cout) mieux = { cout, danger, proche, dx, dy };
  }
  ia.dx = mieux.dx; ia.dy = mieux.dy;
  if (P.alea() < 0.006 || horsMurs(j.x, j.y, ar, 24) && P.alea() < 0.05) ia.sens = -ia.sens;

  // Un coup arrive et marcher ne l'évite pas : il esquive, dans la meilleure direction
  const s = j.st, garde = s.garde;
  if (mieux.proche < 6 || j.res < s.rouladeCout || j.rollCd > 0 || j.roll > 0 || j.imm > 0 || j.charge > 0) return false;
  let saut = null;
  for (const [dx, dy] of DIRECTIONS) {
    const en = trajet(P, j, dx, dy, true);
    let cout = confort(en, dx, dy) * 0.3 + 3;
    for (const d of l) {
      const [p, t] = risque(d, en, marge, garde ? 0 : s.rouladeDuree);
      if (!garde || t > s.rouladeDuree) { cout += p; continue; }
      // Charge au bouclier : elle arrête les projectiles de face, réduit le reste, et une parade au dernier moment annule tout
      const face = d.tir && -(dx * d.tir.vx + dy * d.tir.vy) / hyp(d.tir.vx, d.tir.vy) > Math.cos(garde.angle / 2);
      cout += face || t < 0.1 ? 0 : p * garde.degatsRecus;
    }
    if (!saut || cout < saut.cout) saut = { cout, dx, dy };
  }
  if (saut.cout > mieux.danger * 0.75) return false;
  ia.dx = saut.dx; ia.dy = saut.dy;
  return true;
}

// ---------- cibles ----------
const vivants = b => b.freres.filter(f => !f.genoux && !f.mort);
/** Jumeaux : pour finir ensemble, on frappe le mieux portant, et on se retient sur celui qui va tomber trop tôt ; pas la peine d'insister sur une plaie couverte */
function avanceDe(P, f) {
  const autre = P.boss.freres[1 - f.frere];
  if (autre.genoux || autre.mort) return 0;
  return cl((autre.hp - f.hp) / f.max * 900, -140, 260) + (f.couvert > 0.6 ? 220 : 0);
}
/** Où se mettre pour frapper un jumeau dans sa plaie, à la distance l */
function devantFlanc(P, j, f, l) {
  const g = P.d.episodes.monstres.jumeaux.flanc, a = vers(f, j), o = flanc(f), e = Math.atan2(Math.sin(a - o), Math.cos(a - o)), k = o + cl(e, 0.45 - g.angle / 2, g.angle / 2 - 0.45);
  return borner(f.x + Math.cos(k) * l, f.y + Math.sin(k) * l, P.arene, JOUEUR + 6);
}

/** Ce que ce bot attaque. { cle, x, y, r, vx, vy, boss, urgent (allié ou lui-même à libérer) }, ou null */
function choisirCible(P, j, ia) {
  const corps = auCorps(P, j), l = [], allies = P.joueursActifs().filter(a => a !== j);
  const ajouter = (cle, o, note, plus) => l.push({ cle, x: o.x, y: o.y, r: o.r, vx: o.suivi?.vx || 0, vy: o.suivi?.vy || 0, note: note + dist(j, o) - o.r - (cle === ia.cible ? 30 : 0), ...plus });
  // Qui est pris, ou emballé, passe avant tout le reste
  for (const a of P.joueursActifs()) {
    const q = a.prise, bonus = a === j ? -900 : a.bot ? -350 : -450;
    if (a.cocon && a !== j) ajouter('k' + a.id, { x: a.x, y: a.y, r: a.r + 4 }, bonus, { urgent: true, ami: a.id });
    if (q && q.par === 'croc' && a !== j && q.o.servi) { const f = P.boss.freres[1]; ajouter('b1', f, a.bot ? -250 : -350, { urgent: true, boss: true, o: f }); }      // harpon servi : frapper Croc le fait lâcher
    if (!q || q.par === 'croc' || q.par === 'noeud') continue;      // sinon, un harponné ne compte que sur lui-même ; la corde d'un pendu est un lien, voir plus bas
    // La corde du centaure file avec lui : de loin, on vise son milieu en anticipant, à l'écart du joueur traîné
    const o = q.par === 'noye' ? q.o : q.par !== 'corde' ? { ...pointProche(q.o, j.x, j.y) } : corps ? pointCorde(P, j.x, j.y, j.id)
      : a !== j && { x: (P.boss.x + a.x) / 2, y: (P.boss.y + a.y) / 2, r: 8, suivi: P.boss.suivi };
    if (o) ajouter('u' + a.id, o, bonus, { urgent: true });
  }
  // Jumeaux : la chaîne du billot, le fil de leur couture, la corde du gibet (visée au-dessus du pendu : le poteau cacherait le reste)
  for (const o of P.liens(j.x, j.y, j.id)) if (o.cle !== 'corde') ajouter(o.cle, o.pendu ? { x: P.joueurs.get(o.pendu).x, y: P.joueurs.get(o.pendu).y, r: 14 } : o, o.cle === 'fil' ? -260 : o.cle === 'chaine' + j.id ? -900 : -350, { urgent: true, lien: true });
  // Illusions de l'Archiviste : le temps de repérer l'ombre du vrai, il s'en prend au plus proche. Ensuite, au corps à corps, il préfère
  // le vrai à une illusion qui lui éclaterait dessus ; de loin, il efface celles qui sont à sa portée, l'encre ne l'atteint pas
  const mirage = P.boss?.mirages && P.mobs.some(m => m.illusion);
  if (mirage && ia.mirage !== P.boss.mirages) { ia.mirage = P.boss.mirages; ia.repere = P.temps + P.rnd(...P.d.bots.repere); }
  const doute = mirage && P.temps < ia.repere;
  if (!l.length || j.prise) for (const m of P.mobs) {
    if (m.hp <= 0 || m.efface || m.z > 30) continue;
    let note = 0;
    if (m.illusion && corps && !doute) note += 70;
    if (P.d.episodes.monstres[m.k].explosion) note += corps ? 90 : allies.some(a => dist(a, m) < 95) ? 60 : -60;      // de loin, avant qu'il n'approche ; au contact, en dernier
    if (passeBouclier(P, m, j.x, j.y) < 1) note += corps ? 50 : 130;
    if (allies.some(a => !a.bot && dist(a, m) < 75)) note -= 40;      // celui qui s'en prend à un joueur
    ajouter(m.id, m, note);
  }
  if (!l.length) for (const o of P.oeufs) if (o.hp > 0 && o.vol <= 0.15) ajouter(o.id, o, -30 + (allies.some(a => a.ia && a.ia.cible === o.id) ? 150 : 0));
  for (const T of P.tentacules) if (touchable(T) && (T.st === 'pose' || T.st === 'rate')) { const q = pointProche(T, j.x, j.y); ajouter('T' + T.id, q, corps ? -20 : 40); }
  for (const [b, cle] of P.corps()) ajouter(cle, b, (corps && !mirage ? 20 : 0) + (gardeDevant(P, j.x, j.y) ? (corps ? 60 : 130) : 0) + (b.frere === undefined ? 0 : avanceDe(P, b)), { boss: true, o: b });      // couvert par un mirmillon : autre chose d'abord
  if (!corps) for (const c of l) if (!vueLibre(j.x, j.y, c.x, c.y, P.arene)) c.note += 160;
  return l.sort((c1, c2) => c1.note - c2.note)[0] || null;
}

// L'allié à terre que ce bot doit relever : un seul bot par blessé, le mieux placé, et les joueurs avant les bots
function attribuerReleves(P) {
  const libres = P.joueursActifs().filter(j => j.bot && !j.cocon && !j.prise), R = P.regles;
  for (const j of libres) j.ia.blesse = null;
  for (const a of [...P.joueurs.values()].filter(a => a.etat === 'aterre').sort((a, b) => !!a.bot - !!b.bot || a.saigne - b.saigne)) {
    if (P.joueursActifs().some(j => !j.bot && j.relDemande && dist(j, a) < R.porteeRelever + a.r)) continue;      // un joueur s'en occupe
    const qui = libres.filter(j => !j.ia.blesse && dist(j, a) / j.st.vitesse + R.tempsRelever < a.saigne + 1)
      .sort((j, k) => dist(j, a) * (j.st.garde ? 0.7 : 1) - dist(k, a) * (k.st.garde ? 0.7 : 1))[0];
    if (qui) qui.ia.blesse = a;
  }
}

// ---------- tir ami ----------
// Un projectile lancé dans cette direction toucherait-il un allié ? longueur : jusqu'où il risque d'aller
function trajetLibre(P, j, ang, longueur, vitesse, rayon) {
  if (P.paix) return true;      // chaîne du billot : les coups ne blessent plus les alliés
  const C = Math.cos(ang), S = Math.sin(ang);
  return !P.joueursActifs().some(a => {
    if (a === j || a.cocon || pendu(a)) return false;
    const dx = a.x - j.x, dy = a.y - j.y, f = dx * C + dy * S;
    if (f < -10 || f > longueur) return false;
    const t = Math.max(0, f) / vitesse;
    return Math.min(Math.abs(dx * S - dy * C), Math.abs((dx + a.vx * t) * S - (dy + a.vy * t) * C)) < a.r + rayon + 8 + f * 0.04;
  });
}
const personneDans = (P, j, x, y, r) => !P.joueursActifs().some(a => a !== j && !a.cocon && !pendu(a) && hyp(a.x + a.vx * 0.15 - x, a.y + a.vy * 0.15 - y) < r + a.r + 12);
// Direction du coup de hache ou de marteau qui touche la cible sans toucher d'allié, ou null
function viserMelee(P, j, c, ang) {
  if (P.paix) return ang;
  const o = attaqueDe(P, j).angle / 2, d = Math.max(1, dist(j, c)), bord = Math.asin(Math.min(1, c.r / d));
  for (const e of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
    if (Math.abs(e) > o + bord - 0.12) continue;
    const gene = P.joueursActifs().some(a => a !== j && !a.cocon && !pendu(a) && dist(a, j) < j.st.portee + a.r + 8 && ecart(vers(j, a), ang + e) < o + Math.asin(Math.min(1, a.r / Math.max(a.r, dist(a, j)))) + 0.15);
    if (!gene) return ang + e;
  }
  return null;
}

// ---------- pouvoirs ----------
// Chacun dit s'il faut le lancer maintenant : faux, ou { aim, ax, ay } (direction et point visé ; absents : sa visée du moment).
// o : { c (cible), d (distance jusqu'à son bord), ang (direction), corps, nb(x, y, r) : ennemis dans ce cercle, le boss compte double }
const cone = (P, j, o, angle, longueur) => [-angle / 2, 0, angle / 2].every(e => trajetLibre(P, j, o.ang + e, longueur, 640, 10));
const devant = (j, ang, l) => ({ x: j.x + Math.cos(ang) * l, y: j.y + Math.sin(ang) * l });
const POUVOIRS = {
  volee: (P, j, p, o) => o.c && o.d < 300 && (o.c.boss || o.nb(o.c.x, o.c.y, 70) > 1) && cone(P, j, o, p.angle, o.d + 120) && {},
  fleche_percante: (P, j, p, o) => o.c && o.d < 450 && (o.c.boss || o.c.bouclier || o.nb(o.c.x, o.c.y, 60) > 1) && trajetLibre(P, j, o.ang, 700, p.vitesse, 6) && {},
  fleche_glacante: (P, j, p, o) => o.c && o.d < 420 && o.c.boss && trajetLibre(P, j, o.ang, o.d + 90, 640, 6) && {},
  pluie_de_fleches: (P, j, p, o) => o.c && o.d < 400 && P.boss?.k !== 'centaure' && o.nb(o.c.x, o.c.y, p.rayon) > 1 && personneDans(P, j, o.c.x, o.c.y, p.rayon + 15) && { ax: o.c.x, ay: o.c.y },
  tourbillon: (P, j, p, o) => o.nb(j.x, j.y, p.rayon - 6) > 1 && personneDans(P, j, j.x, j.y, p.rayon + 20) && {},
  charge(P, j, p, o) {
    const l = p.duree * p.vitesse, q = o.c && devant(j, o.ang, l);
    if (!q || o.d < 70 || o.d > l + 10 || distanceLibre(j.x, j.y, o.ang, j.r, solDe(P.arene)) < l * 0.8 || !trajetLibre(P, j, o.ang, l + 55, p.vitesse, p.rayon + 14)) return false;
    return !o.l.some(d => !d.contact && !d.tir && !d.quand && d.poids > 10 && d.t0 < 1 && d.fond(q.x, q.y, d.t0) > 0) && {};
  },
  fracas(P, j, p, o) { const q = devant(j, o.ang, p.distance); return o.nb(q.x, q.y, p.rayon - 12) > 1 && personneDans(P, j, q.x, q.y, p.rayon + 6) && {}; },
  cri_de_guerre: (P, j, p, o) => o.c && o.d < 160 && (o.c.boss || o.nb(j.x, j.y, 220) > 2) && {},
  boule_de_feu: (P, j, p, o) => o.c && o.d < 430 && (o.c.boss || o.nb(o.c.x, o.c.y, p.rayon) > 1) && personneDans(P, j, o.c.x, o.c.y, p.rayon + 8) && trajetLibre(P, j, o.ang, o.d, p.vitesse, 30) && {},
  nova_de_givre: (P, j, p, o) => o.nb(j.x, j.y, p.rayon - 25) > 1 && personneDans(P, j, j.x, j.y, p.rayon) && {},
  chaine_eclairs: (P, j, p, o) => o.c && o.d < p.portee && !!P.viserFoudre(j, p) && {},
  meteore: (P, j, p, o) => o.c && o.d < 390 && P.boss?.k !== 'centaure' && o.nb(o.c.x, o.c.y, p.rayon) > 1 && personneDans(P, j, o.c.x, o.c.y, p.rayon + 30) && { ax: o.c.x + o.c.vx * 0.5, ay: o.c.y + o.c.vy * 0.5 },
  sol_consacre: (P, j, p, o) => (o.nb(j.x, j.y, p.rayon) > 1 || o.nb(j.x, j.y, 200) > 0 && P.joueursActifs().some(a => a.hp < a.st.pvMax * 0.65 && dist(a, j) < p.rayon - 15)) && {},
  bouclier_sacre(P, j, p, o) {
    const l = P.alliesProches(j, p.portee), menace = a => a.etat === 'ok' && !a.bouclier && (a.hp < a.st.pvMax * 0.7 || P.boss && (P.boss.cible === a.id || P.boss.freres && vivants(P.boss).some(f => f.cible === a.id))) && o.nb(a.x, a.y, 260) > 0;
    const a = l.length ? l.filter(menace).sort((a, b) => !!a.bot - !!b.bot || a.hp / a.st.pvMax - b.hp / b.st.pvMax)[0] : menace(j) && j;
    return a && { ax: a.x, ay: a.y };
  },
  marteau_de_lumiere: (P, j, p, o) => o.c && o.d < p.portee - 40 && (o.c.boss || o.nb(o.c.x, o.c.y, 70) > 1) && {},
  defi: (P, j, p, o) => j.hp > j.st.pvMax * 0.6 && o.nb(j.x, j.y, p.rayon) > 1 && P.joueursActifs().some(a => a !== j && a.hp < a.st.pvMax * 0.6) && {},
};

// Consommables de l'inventaire : la potion quand il est blessé, les autres pendant le boss
function consommable(P, j) {
  const inv = (j.profil.choix || []).filter(id => P.d.objetsParId[id]?.type === 'consommable');
  return inv.findIndex((id, i) => {
    const e = P.d.objetsParId[id].effet;
    if (j.conso.has(i)) return false;
    return e.soin ? j.hp < j.st.pvMax * 0.4 : e.ressource ? j.res < j.st.ressourceMax * 0.2 : e.armureBoost ? P.phase === 'boss' && j.hp < j.st.pvMax * 0.7 : P.phase === 'boss';
  });
}

// ---------- décision ----------
// Distances de combat au corps à corps. Contre un boss, il reste au bord de sa portée, et recule encore quand il n'a plus de quoi
// esquiver, sauf si le boss récupère
const OUVERT = new Set(['rec', 'sonne', 'trot', 'cri', 'rate', 'dechire', 'epuise', 'fauche', 'plante', 'coince', 'hisse', 'tient', 'coud', 'cousu', 'recoud']);
function auContact(P, j, c) {
  const s = j.st, bout = c.r + s.portee;
  if (!c.boss) return [c.r + 14, c.r + s.portee * 0.72];
  const pret = OUVERT.has(c.o.st) || j.rollCd < 0.25 && j.res >= s.rouladeCout;
  return pret ? [Math.min(c.r + 27, bout - 26), bout - 14] : [bout + 14, bout + 50];
}

const nouvelleIa = P => ({ vus: new Map(), cible: null, sens: P.alea() < 0.5 ? 1 : -1, dx: 0, dy: 0, erreur: 0, erreurT: 0, souffle: false, gene: false, pw: 1, blesse: null, seq: 0, mirage: 0, repere: 0, hisse: null, sursaut: 0 });      // mirage, repere : quand il aura trouvé le vrai Archiviste parmi ses illusions ; hisse, sursaut : harpon qui le tient, et quand il s'en arrachera

function jouer(P, j, l, dt) {
  const ia = j.ia, corps = auCorps(P, j), s = j.st, at = attaqueDe(P, j), e = { seq: ++ia.seq, mx: 0, my: 0, aim: j.aim, fire: false, roll: false, pw: [], use: -1, rel: true, ax: 0, ay: 0 };
  // Emballé ou agrippé : il martèle l'esquive, environ six fois par seconde (sans effet si seul un allié peut le libérer)
  if (j.cocon) { e.roll = P.tick % 5 === 0; return e; }
  const vus = percus(P, j, ia, l), combat = P.phase === 'entree' || P.phase === 'boss';
  const c = combat ? choisirCible(P, j, ia) : null;
  ia.cible = c && c.cle;
  if ((ia.erreurT -= dt) <= 0) { ia.erreurT = P.rnd(0.2, 0.5); ia.erreur = (P.alea() * 2 - 1) * P.d.bots.visee; }

  // Où aller
  let but;
  if (ia.blesse && ia.blesse.etat === 'aterre') but = { x: ia.blesse.x, y: ia.blesse.y, min: 0, max: 38, poids: 0.35, cible: c };
  else if (c) {
    const allonge = corps ? auContact(P, j, c) : c.lien && c.cle !== 'fil' ? [50, 130] : j.profil.perso === 'mage' ? [150, 260] : [190, 340];
    but = { x: c.x, y: c.y, min: allonge[0], max: allonge[1], poids: c.urgent ? 0.3 : 0.16, cible: c };
    if (c.boss && c.o.frere !== undefined && !c.o.grand && P.boss.scene?.ph !== 'toupie') Object.assign(but, devantFlanc(P, j, c.o, (allonge[0] + allonge[1]) / 2), { min: 0, max: corps ? 12 : 50 });
    const m = corps && typeof c.cle === 'number' && P.mobs.find(m => m.id === c.cle);
    if (m && passeBouclier(P, m, j.x, j.y) < 1) Object.assign(but, { x: m.x - Math.cos(m.face) * 36, y: m.y - Math.sin(m.face) * 36, min: 0, max: 14 });      // dans le dos du bouclier
  } else {
    const debout = P.joueursActifs().filter(a => a !== j), chef = debout.filter(a => !a.bot).concat(debout)[0];
    but = { ...(chef ? { x: chef.x, y: chef.y } : P.arene.centre), min: 55, max: 120, poids: 0.1, cible: null };
  }
  if (j.prise && j.prise.par === 'croc') {      // harpon : s'arracher au dernier moment. Il ne réussit pas toujours
    if (ia.hisse !== j.prise.o) { ia.hisse = j.prise.o; ia.sursaut = P.rnd(0.15, 1.25); }
    const f = P.boss.freres.find(f => f.tire === j.prise.o);
    e.roll = !!f && !j.prise.o.essaye && dist(f, j) - f.r - j.r < P.d.episodes.monstres.jumeaux.harpon.fenetre * ia.sursaut;
    if (e.roll) j.prise.o.essaye = true;
  } else if (j.prise) e.roll = P.tick % 5 === 0;
  else e.roll = seDeplacer(P, j, ia, vus, but);
  e.mx = ia.dx; e.my = ia.dy;
  if (!combat || !c) { ia.gene = false; return e; }

  // Visée : il anticipe la course de sa cible, avec un peu d'erreur
  const d = Math.max(0, dist(j, c) - c.r), t = corps ? 0.05 : dist(j, c) / s.vitesseProjectile * 0.9;
  const ang = Math.atan2(c.y + c.vy * t - j.y, c.x + c.vx * t - j.x) + ia.erreur;
  // Il garde de quoi esquiver ; à court, il souffle avant de reprendre
  if (ia.souffle) ia.souffle = j.res < s.ressourceMax * 0.6; else ia.souffle = j.res < s.rouladeCout + s.coutTir;
  const peut = (!ia.souffle || c.urgent) && j.res >= s.coutTir, porte = d < s.portee - (corps ? 4 : 30);
  const coup = corps ? viserMelee(P, j, c, ang) : trajetLibre(P, j, ang, c.lien ? d + 12 : Math.min(s.portee, d + 100), s.vitesseProjectile, at.type === 'feu' ? 5 : 4) && vueLibre(j.x, j.y, c.x, c.y, P.arene) ? ang : null;
  ia.gene = porte && coup === null;
  e.aim = coup === null ? ang : coup;
  e.fire = peut && porte && coup !== null;

  if ((ia.pw -= dt) <= 0 && !j.prise) {
    const ennemis = [...P.mobs.filter(m => m.hp > 0), ...P.corps().map(([b]) => b)];
    const m = P.mobs.find(m => m.id === c.cle);
    const o = { c: { ...c, bouclier: m && passeBouclier(P, m, j.x, j.y) < 1 }, d, ang, corps, l: vus, nb: (x, y, r) => ennemis.reduce((n, m) => n + (hyp(m.x - x, m.y - y) < r + m.r ? (P.estBoss(m) ? 2 : 1) : 0), 0) };
    for (const [i, p] of j.pv.entries()) {
      if (j.silence > 0 || j.vole?.p === p.id || j.cds[i] > 0 || j.res < p.cout + s.rouladeCout || c.ami && p.id !== 'bouclier_sacre') continue;
      const quoi = POUVOIRS[p.id]?.(P, j, p, o);
      if (!quoi) continue;
      e.pw[i] = true; e.fire = false; e.aim = ang; Object.assign(e, quoi);
      ia.pw = P.rnd(0.3, 0.9);
      break;
    }
  }
  e.use = consommable(P, j);
  return e;
}

// Vitesse des monstres et du boss, lissée, pour anticiper leur course
function suivre(o, dt) {
  const q = o.suivi || (o.suivi = { x: o.x, y: o.y, vx: 0, vy: 0 }), vx = (o.x - q.x) / dt, vy = (o.y - q.y) / dt;
  if (hyp(vx, vy) < 900) { q.vx += (vx - q.vx) * 0.3; q.vy += (vy - q.vy) * 0.3; }      // au-delà, il a changé de place d'un coup
  q.x = o.x; q.y = o.y;
}

/** À appeler au début de chaque pas : récompenses pendant le level up, une entrée par bot debout pendant l'épisode */
export function penserBots(P, dt) {
  const bots = [...P.joueurs.values()].filter(j => j.bot);
  if (!bots.length) return;
  if (P.phase === 'niveau') { for (const j of bots) choisirRecompense(P, j); return; }
  for (const o of P.boss ? [...P.mobs, P.boss, ...(P.boss.freres || [])] : P.mobs) suivre(o, dt);
  for (const j of bots) j.ia ||= nouvelleIa(P);
  attribuerReleves(P);
  const l = dangers(P);
  for (const j of bots) if (j.etat === 'ok') P.entree(j.id, jouer(P, j, l, dt));
}
