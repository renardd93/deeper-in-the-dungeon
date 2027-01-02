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
//   torche    niveau 7 : il s'en occupe quand aucun joueur ne le fait (la rallumer, l'écarter du Rampant), et la pose dès que possible
//   attaque   retenue tant qu'un allié est sur le trajet du projectile, dans l'arc ou dans la zone
//
// Pour un nouveau danger : l'ajouter dans dangers(). Pour un nouveau pouvoir : une entrée dans POUVOIRS (sinon les bots ne s'en servent pas).
// Pour un nouveau consommable : une entrée dans CONSOMMABLES, du nom de son effet.

import { cl, hyp, borner, collision, horsMurs, vueLibre, distanceLibre, dansEau, teleporter, longer, RAYONNAGE, TIRS } from '../shared/arene.js';
import { touchable, pointProche } from './pieuvre.js';
import { passeBouclier, gardeDevant } from './gladiateurs.js';
import { pointCorde } from './centaure.js';
import { annoncer } from './copies.js';
import { futurs, reste } from './archiviste.js';
import { flanc } from './jumeaux.js';
import { eclaire, aPortee, solSur, sousPied } from './puits.js';
import { secteurRevers } from './rampant.js';
import { TIR } from './astres.js';
import { traitFigure, aLombre } from './mangeur.js';
import { inventaire, renaitra } from './consommables.js';

const TOUR = Math.PI * 2;
const JOUEUR = 12;      // rayon d'un joueur
const HORIZON = 1.3;    // jusqu'où un bot prévoit, en secondes
const TEMPS = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1, HORIZON];
const DIRECTIONS = Array.from({ length: 16 }, (_, i) => [Math.cos(i * TOUR / 16), Math.sin(i * TOUR / 16)]);
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const vers = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
const ecartDroite = (x, y, a, demi) => (px, py) => { const C = Math.cos(a), S = Math.sin(a), dx = px - x, dy = py - y; return dx * C + dy * S < -demi ? -99 : demi + JOUEUR - Math.abs(dx * S - dy * C); };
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
 * ami : il vient d'un joueur ; sol : il ne menace que ce qui marche (le diablotin d'un mage vole)
 * contact : un combattant au corps à corps s'en accommode ; su : visible depuis longtemps, sans temps de réaction ; attendu : il
 *   sait que le coup va venir, il réagit deux fois plus vite ; mortel : une roulade n'en protège pas ; sauf : le joueur qu'il épargne ; pour : le seul qu'il menace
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
    if (m.hp <= 0 || m.bombe || m.tient || m.k === 'comete') continue;      // une comète ne menace que par ses tirs (gerbes)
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
  for (const z of P.nappes) zone('z' + z.id, z.vol, z.vol + Math.min(z.t, 1.2), z.dps ? z.dps * 1.4 : 8, cercle(z.x, z.y, z.r - (z.dps ? 6 : JOUEUR)), { sol: true });
  for (const [i, z] of (P.arene.toiles || []).entries()) zone('w' + i, 0, 1, 6, cercle(z.x, z.y, z.r - JOUEUR), { su: true, sol: true });
  for (const a of P.jets) tir('j' + a.salve, a, M.matriarche.jets.rayon, 24, HORIZON);
  for (const a of P.encres) tir('e' + a.id, a, M.pieuvre.encre.rayon, 14, a.t);
  for (const a of P.traits) if (a.but) zone('t' + a.id, reste(a), reste(a), a.but.degats, cercle(a.but.x, a.but.y, a.but.l)); else tir('t' + a.id, a, a.r, a.k === 'lasso' || a.k === 'filet' ? 26 : a.k === 'croc' ? 42 : a.degats, a.t > 0 ? a.t : HORIZON);
  for (const z of P.sorts) zone('s' + z.id, z.t, Math.max(0, z.t) + z.tenue, z.dps ? z.dps * 1.2 : z.degats || 16, forme(z));
  // Tir ami : projectiles, zones et tourbillons des autres joueurs
  for (const a of P.joueurs.values()) if (a.tourb && a.etat === 'ok') zone('v' + a.id, 0, a.tourb.t, 12, cercle(a.x, a.y, a.tourb.p.rayon), { su: true, sauf: a.id, ami: true });
  for (const a of P.fleches) if (!a.soin && !a.fam) tir('f' + a.id, a, a.r + (a.boum ? 20 : 0), a.boum ? 16 : a.dmg * P.regles.tirAmi, a.life, { sauf: a.own, ami: true });
  for (const z of P.zones) if (z.k !== 's' && z.k !== 'd') zone('p' + z.id, z.delai, z.delai + (z.tm || 0), z.boum ? 22 : 10, cercle(z.x, z.y, z.r), { sauf: z.boum && z.own, ami: true });
  if (P.puits) vides(P, zone);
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
  } else if (b.k === 'rampant') {
    if (b.st === 'fond') contact();
    else if (b.st === 'arme') zone('b revers', b.tm, b.tm, g.revers.degats * b.mult + 8, secteur(b.x, b.y, b.face, g.revers.rayon, secteurRevers(b, g)));
    else if (b.st === 'inspire' || b.st === 'souffle') zone('b souffle', b.st === 'inspire' ? b.tm : 0, b.st === 'inspire' ? b.tm + g.souffle.duree : b.tm, 12, secteur(b.x, b.y, b.face, g.souffle.longueur, g.souffle.angle));
    else if (b.st === 'guette' || b.st === 'bond') { const t = b.tm + (b.st === 'guette' ? g.gobe.bond : 0); zone('b gobe', t, t, g.gobe.degats * b.mult, cercle(b.tx, b.ty, g.gobe.rayon)); }
    else if (b.st === 'tend') zone('b main', b.tm, b.tm, g.couvre.degats * b.mult, cercle(b.tx, b.ty, g.couvre.rayon));
    else if (b.st === 'tapit') zone('b jambe', b.tm, b.tm, 34, couloir(b.x, b.y, b.face, g.traine.longueur, g.traine.largeur / 2));
    else if (b.st === 'plafond' && b.poussiere || b.st === 'chute') { const t = b.tm + (b.st === 'plafond' ? g.retombe.chute : 0); zone('b retombe', t, t, g.retombe.degats * b.mult + 8, cercle(b.tx, b.ty, g.retombe.rayon)); }
    else if (b.st === 'retourne' || b.st === 'envers') course('b envers', b.x, b.y, b.face, distanceLibre(b.x, b.y, b.face, 0, P.arene), b.r, b.st === 'retourne' ? b.tm : 0, g.envers.vitesse, g.envers.degats * b.mult);
    // L'onde : on la fuit de loin, ou on roule quand elle passe
    if (b.st === 'dresse' || b.onde) { const o = b.onde || { x: b.x, y: b.y, r: b.r }, t = b.onde ? 0 : b.tm; l.push({ cle: 'b onde', poids: g.paumes.degats * b.mult + 14, attendu: true, fond: cercle(o.x, o.y, g.paumes.rayon), quand: (x, y) => { const d = hyp(x - o.x, y - o.y) - o.r; return d < -20 ? 1e9 : t + Math.max(0, d) / g.paumes.vitesse; } }); }
  }
  else if (b.k === 'mangeur') astres(P, b, g, zone, tir);
  return l;
}
/** La même liste, calculée une seule fois par pas : les bots la regardent, et le diablotin du mage est blessé par ce qu'elle annonce */
export function menaces(P) {
  if (P.menaces?.tick !== P.tick) P.menaces = { tick: P.tick, l: dangers(P) };
  return P.menaces.l;
}
// Niveau 8 : les planètes et les rochers que l'on heurte, et tout ce que le Mangeur d'astres annonce. Ses tirs sont ajoutés pour chaque bot (gerbes)
function astres(P, b, g, zone, tir) {
  const m = b.mult;
  for (const q of b.planetes) {
    if (q.st === 'lance') tir('astre' + q.id, q, q.r, g.lancer.degats * m, HORIZON);
    else if (q.st !== 'vole') { const C = P.arene.centre, w = q.st === 'tourne' && b.st !== 'aligne' && b.st !== 'rayon' ? q.w * b.presse : 0, a = Math.atan2(q.y - C.y, q.x - C.x); zone('astre' + q.id, 0, HORIZON, g.planetes.contact * m, (x, y, t) => q.r + JOUEUR - hyp(x - (w ? C.x + Math.cos(a + w * t) * q.R : q.x), y - (w ? C.y + Math.sin(a + w * t) * q.R : q.y)), { su: true }); }
  }
  // Le trou noir : rien ne protège de lui, et personne ne relève. Mieux vaut dix tirs que lui
  const T = b.trou; if (T) { const C = P.arene.centre, w = b.st === 'aligne' || b.st === 'rayon' || !T.ouvert ? 0 : T.w, R = g.trou.orbite; zone('trou', T.ouvert ? 0 : T.t, HORIZON, 400, (x, y, t) => T.r + 28 - hyp(x - C.x - Math.cos(T.a + w * t) * R, y - C.y - Math.sin(T.a + w * t) * R), { su: true, mortel: true }); }
  if (b.st === 'vise' && b.jet && b.ja !== undefined) zone('b lancer', b.tm, b.tm + 0.7, g.lancer.degats * m, ecartDroite(b.jet.x, b.jet.y, b.ja, b.jet.r));
  for (const q of b.chutes) zone('e' + q.id, q.t, q.t, g.pluie.degats * m + 6, cercle(q.x, q.y, g.pluie.rayon + 8));
  const F = b.figure;
  if (F && F.st !== 'tombe') for (const [i, q] of F.l.entries()) { const t = traitFigure(F, q), f = couloir(t.x, t.y, t.a, t.l, g.figure.largeur / 2); zone('trait' + i, F.st === 'trace' ? F.t : 0, F.st === 'trace' ? F.t + g.figure.brule : F.t, g.figure.degats * m, f, { attendu: true }); }
  if (b.ceinture) for (const o of b.ceinture.l) { const c = g.ceinture.anneaux[o.n], w = (o.n % 2 ? -1 : 1) * c.vitesse, a = o.a + b.ceinture.a[o.n], C = P.arene.centre; zone('roc' + o.i, b.ceinture.t, HORIZON, g.ceinture.degats * m, (x, y, t) => o.r + JOUEUR - hyp(x - C.x - Math.cos(a + w * t) * c.rayon, y - C.y - Math.sin(a + w * t) * c.rayon), { su: true }); }
  if (b.st === 'mord') zone('b mord', b.tm, b.tm, g.gueule.degats * m, cercle(b.x, b.y, g.gueule.rayon), { attendu: true });
  else if (b.st === 'gueule' && b.tm < 0.9) zone('b mord', b.tm + g.gueule.mord, b.tm + g.gueule.mord, g.gueule.degats * m, cercle(b.x, b.y, g.gueule.rayon), { attendu: true });
  else if (b.nova) zone('b feu', 0, HORIZON, g.nova.brule * m, cercle(b.x, b.y, g.nova.rayon + 14), { su: true });
  if (b.rayon) {
    const c = g.aligne, r = b.rayon, v = r.sens * r.tour / c.duree, t0 = b.st === 'aligne' ? b.tm : 0;
    zone('b rayon', t0, HORIZON, 30, (x, y, t) => (hyp(x - b.x, y - b.y) < b.r || ecart(Math.atan2(y - b.y, x - b.x), r.a + v * Math.max(0, t - t0)) < c.angle / 2 + 0.1 && !aLombre(b, x, y) ? 20 : -20), { su: true });
  }
}
/** Les tirs de l'observatoire assez proches de ce bot pour le menacer. Il n'en voit pas un sur seize */
function gerbes(P, j) {
  const A = P.astres, l = []; if (!A) return l;
  const D = P.d.episodes.monstres.mangeur.tirs.degats, portee = 190, peur = auCorps(P, j) ? 110 / Math.max(80, j.st.pvMax) : 190 / j.st.pvMax;      // au corps à corps, il faut accepter d'en prendre
  for (const s of A.l) {
    if (s.k === TIR.rendu || s.id % 16 === j.ia.sort) continue;
    const dx = j.x - s.x, dy = j.y - s.y, d = hyp(dx, dy);
    if (d > portee || d > 60 && dx * s.vx + dy * s.vy < 0) continue;
    l.push({ cle: 'a', tir: s, r: s.r + TIRS.coeur, poids: D[s.k] * peur, t1: HORIZON });
  }
  return l;
}
/** L'ombre de planète la plus proche, quand le rayon de l'alignement arrive */
function ombreProche(P, j, b) {
  return b.planetes.filter(q => (q.st === 'tourne' || q.st === 'felee') && !(b.trou && dist(q, b.trou) < b.trou.r + 75)).map(q => { const a = vers(b, q), d = dist(b, q) + q.r + JOUEUR + 6; return borner(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.arene, JOUEUR); }).sort((p, q) => dist(p, j) - dist(q, j))[0];
}
// Niveau 7 : les pieux blessent, le gouffre et les dalles effondrées tuent ; une dalle qui tremble va céder ; la cage à feu s'abat
function vides(P, zone) {
  const ar = P.arene, q = P.puits, G = ar.gouffre, g = P.d.episodes.monstres.rampant.puits, c = q.cage;
  for (const [i, z] of ar.trous.entries()) zone('trou' + i, 0, HORIZON, 24, cercle(z.x, z.y, z.r - 10), { su: true, sol: true });
  if (ar.etape < 2) return;
  zone('vide', 0, HORIZON, 95, (x, y) => { const dx = Math.abs(x - G.x), dy = Math.abs(y - G.y), d = hyp(dx, dy); return Math.min(G.r - d, dx - G.pont, dy - G.pont, d - G.coeur) + 9; }, { su: true, sol: true });
  for (const [i, o] of q.dalles.entries()) { const z = o.z, use = o.use / g.dalles.tient; zone('dalle' + i, 0, HORIZON, o.chute ? 95 : use > 0.25 ? 70 : 10, (x, y) => { const c = Math.cos(z.a), s = Math.sin(z.a), dx = x - z.x, dy = y - z.y; return z.l + 8 - Math.max(Math.abs(dx * c + dy * s), Math.abs(dy * c - dx * s)); }, { su: true, sol: true }); }
  if (c.st === 1) zone('cage', c.t, c.t, g.cage.degats, cercle(ar.cage.x, ar.cage.y, ar.cage.r));
}
// Niveau 6 : trappes et rigoles en feu
function pieges(P, zone, g, b) {
  const { trappes, rigoles: f } = P.pieges, ar = P.arene, carre = z => (x, y) => z.l + 5 - Math.max(Math.abs(x - z.x), Math.abs(y - z.y));
  for (const [i, z] of ar.trappes.entries()) {
    const q = trappes[i], poids = g.trappes.degats * b.mult + 12;
    if (q.st === 'fermee') zone('trappe' + i, 0, 1, 7, carre(z), { su: true, sol: true });
    else if (q.st === 'grince') zone('grince' + i, q.t, q.t + 1, poids, carre(z), { sol: true });
    else if (q.st === 'ouverte') zone('ouverte' + i, 0, Math.min(1, q.t), poids, carre(z), { su: true, sol: true });
  }
  for (const i of f.l) { const z = ar.rigoles[i], couve = f.st === 'couve'; zone('rigole' + i, couve ? f.t : 0, couve ? f.t + 1 : Math.min(1, f.t), g.rigoles.degats * b.mult, couloir(z.x, z.y, z.a, z.l, g.rigoles.largeur / 2), { su: !couve, sol: true }); }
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
  return vus.concat(gerbes(P, j));
}

// ---------- déplacement ----------
// Pour marcher, une fosse est un obstacle comme une colonne ; un trou du puits aussi
const sols = new Map();
function solDe(ar) {
  if (ar.trous) {      // le gouffre, lui, se longe (longer) : on y passe par les ponts
    if (!sols.has(ar)) sols.set(ar, { ...ar, piliers: [...ar.piliers, ...ar.trous.map(z => ({ ...z, r: z.r - 4 }))] });
    return sols.get(ar);
  }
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
  // Niveau 8 : la gueule et le trou noir le tirent sans arrêt, il sait qu'il va dériver
  const b = P.boss, tire = b?.k === 'mangeur' && (b.st === 'gueule' || b.trou?.ouvert && dist(j, b.trou) < b.trou.r + b.trou.portee);
  if (esquive && s.teleport) teleporter(q, dx, dy, s.teleport, P.arene);
  let avant = 0;
  for (const t of TEMPS) {
    if (tire) { q.x += j.kx * (t - avant); q.y += j.ky * (t - avant); }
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
  if (d.mortel) {      // il regarde de près tout son trajet, et ce qui compte ensuite est d'en sortir vite
    let pire = 0, somme = 0, quand = 1e9; const n = 13;
    for (let i = 1; i <= n; i++) { const t = HORIZON * i / n, q = en(t), c = t < d.t0 ? 0 : prix(d.fond(q.x, q.y, t), t); if (c > 0 && t < quand) quand = t; pire = Math.max(pire, c); somme += c; }
    return [pire + 2 * somme / n, quand];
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
  if (P.arene.etape > 1) ({ x, y } = longer(P.arene, j, { x, y }, 30));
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
    if (P.puits && P.puits.t.par !== j.id && !eclaire(P, r.x, r.y)) cout += 5 + Math.min(6, j.noir * 2);      // il n'aime pas le noir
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
      const [p, t] = risque(d, en, marge, garde || d.mortel ? 0 : s.rouladeDuree);
      if (!garde || d.mortel || t > s.rouladeDuree) { cout += p; continue; }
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
    if (!q || q.par === 'croc' || q.par === 'traine') continue;      // le Rampant ne lâche qu'à la lumière (attribuerTorche) ; sinon, un harponné ne compte que sur lui-même
    // La corde du centaure file avec lui : de loin, on vise son milieu en anticipant, à l'écart du joueur traîné
    const o = q.par === 'noye' ? q.o : q.par !== 'corde' ? { ...pointProche(q.o, j.x, j.y) } : corps ? pointCorde(P, j.x, j.y, j.id)
      : a !== j && { x: (P.boss.x + a.x) / 2, y: (P.boss.y + a.y) / 2, r: 8, suivi: P.boss.suivi };
    if (o) ajouter('u' + a.id, o, bonus, { urgent: true });
  }
  // Jumeaux : la chaîne du billot, le fil de leur couture
  for (const o of P.liens(j.x, j.y, j.id)) if (o.cle === 'cage') { if (ia.chaine) ajouter(o.cle, o, -600, { urgent: true, lien: true }); } else if (o.q === 'astre') { if (!(P.boss.nu > 0 || P.boss.bouche) || o.felee) ajouter(o.cle, o, o.felee ? -160 : corps ? -30 : -50, { lien: true, astre: true }); } else if (o.q === 'roc') { if (dist(j, o) < 90 && P.boss && dist(j, o) + dist(o, P.boss) < dist(j, P.boss) + 30) ajouter(o.cle, o, -20, { lien: true, astre: true }); } else if (o.cle !== 'corde') ajouter(o.cle, o, o.cle === 'fil' ? -260 : o.cle === 'chaine' + j.id ? -900 : -350, { urgent: true, lien: true });
  // Illusions de l'Archiviste : le temps de repérer l'ombre du vrai, il s'en prend au plus proche. Ensuite, au corps à corps, il préfère
  // le vrai à une illusion qui lui éclaterait dessus ; de loin, il efface celles qui sont à sa portée, l'encre ne l'atteint pas
  const mirage = P.boss?.mirages && P.mobs.some(m => m.illusion);
  if (mirage && ia.mirage !== P.boss.mirages) { ia.mirage = P.boss.mirages; ia.repere = P.temps + P.rnd(...P.d.bots.repere); }
  const doute = mirage && P.temps < ia.repere;
  if (!l.length || j.prise) for (const m of P.mobs) {
    if (m.hp <= 0 || m.efface || m.z > 30 || !eclaire(P, m.x, m.y, m.r)) continue;      // dans le noir, il ne la voit pas
    let note = 0;
    if (m.illusion && corps && !doute) note += 70;
    if (P.d.episodes.monstres[m.k].explosion) note += corps ? 90 : allies.some(a => dist(a, m) < 95) ? 60 : -60;      // de loin, avant qu'il n'approche ; au contact, en dernier
    if (passeBouclier(P, m, j.x, j.y) < 1) note += corps ? 50 : 130;
    if (allies.some(a => !a.bot && dist(a, m) < 75)) note -= 40;      // celui qui s'en prend à un joueur
    ajouter(m.id, m, note);
  }
  if (!l.length) for (const o of P.oeufs) if (o.hp > 0 && o.vol <= 0.15) ajouter(o.id, o, -30 + (allies.some(a => a.ia && a.ia.cible === o.id) ? 150 : 0));
  for (const T of P.tentacules) if (touchable(T) && (T.st === 'pose' || T.st === 'rate')) { const q = pointProche(T, j.x, j.y); ajouter('T' + T.id, q, corps ? -20 : 40); }
  for (const [b, cle] of P.corps()) if (eclaire(P, b.x, b.y, b.r * 0.5)) ajouter(cle, b, (corps && !mirage ? 20 : 0) + (gardeDevant(P, j.x, j.y) ? (corps ? 60 : 130) : 0) + (b.frere === undefined ? 0 : avanceDe(P, b)), { boss: true, o: b });      // couvert par un mirmillon : autre chose d'abord
  if (!corps) for (const c of l) if (!vueLibre(j.x, j.y, c.x, c.y, P.arene)) c.note += 160;
  return l.sort((c1, c2) => c1.note - c2.note)[0] || null;
}

// L'allié à terre que ce bot doit relever : un seul bot par blessé, le mieux placé, et les joueurs avant les bots
function attribuerReleves(P) {
  const libres = P.joueursActifs().filter(j => j.bot && !j.cocon && !j.prise), R = P.regles;
  for (const j of libres) j.ia.blesse = null;
  for (const a of [...P.joueurs.values()].filter(a => a.etat === 'aterre' && !renaitra(a)).sort((a, b) => !!a.bot - !!b.bot || a.saigne - b.saigne)) {
    if (P.joueursActifs().some(j => !j.bot && j.relDemande && dist(j, a) < R.porteeRelever + a.r)) continue;      // un joueur s'en occupe
    const qui = libres.filter(j => !j.ia.blesse && dist(j, a) / j.st.vitesse + R.tempsRelever < a.saigne + 1)
      .sort((j, k) => dist(j, a) * (j.st.garde ? 0.7 : 1) - dist(k, a) * (k.st.garde ? 0.7 : 1))[0];
    if (qui) qui.ia.blesse = a;
  }
}

// ---------- tir ami ----------
/** Vrai si le trou noir se trouve sur cette ligne, à cette distance près de ses bords */
function versLeTrou(P, j, ang, longueur, marge) {
  const T = P.boss?.k === 'mangeur' && P.boss.trou; if (!T) return false;
  const dx = T.x - j.x, dy = T.y - j.y, f = dx * Math.cos(ang) + dy * Math.sin(ang);
  return f > 0 && f < longueur + T.r && Math.abs(dx * Math.sin(ang) - dy * Math.cos(ang)) < T.r + marge;
}
// Un projectile lancé dans cette direction toucherait-il un allié ? longueur : jusqu'où il risque d'aller
function trajetLibre(P, j, ang, longueur, vitesse, rayon) {
  if (P.paix) return true;      // chaîne du billot : les coups ne blessent plus les alliés
  const C = Math.cos(ang), S = Math.sin(ang);
  if (versLeTrou(P, j, ang, longueur, rayon)) return false;      // le trou noir avalerait le tir
  return !P.joueursActifs().some(a => {
    if (a === j || a.cocon) return false;
    const dx = a.x - j.x, dy = a.y - j.y, f = dx * C + dy * S;
    if (f < -10 || f > longueur) return false;
    const t = Math.max(0, f) / vitesse;
    return Math.min(Math.abs(dx * S - dy * C), Math.abs((dx + a.vx * t) * S - (dy + a.vy * t) * C)) < a.r + rayon + 8 + f * 0.04;
  });
}
const personneDans = (P, j, x, y, r) => !P.joueursActifs().some(a => a !== j && !a.cocon && hyp(a.x + a.vx * 0.15 - x, a.y + a.vy * 0.15 - y) < r + a.r + 12);
// Direction du coup de hache ou de marteau qui touche la cible sans toucher d'allié, ou null
function viserMelee(P, j, c, ang) {
  if (P.paix) return ang;
  const o = attaqueDe(P, j).angle / 2, d = Math.max(1, dist(j, c)), bord = Math.asin(Math.min(1, c.r / d));
  for (const e of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) {
    if (Math.abs(e) > o + bord - 0.12) continue;
    const gene = P.joueursActifs().some(a => a !== j && !a.cocon && dist(a, j) < j.st.portee + a.r + 8 && ecart(vers(j, a), ang + e) < o + Math.asin(Math.min(1, a.r / Math.max(a.r, dist(a, j)))) + 0.15);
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
  fracas(P, j, p, o) { const q = devant(j, o.ang, p.distance); return !versLeTrou(P, j, o.ang, p.distance + 30, 24) && o.nb(q.x, q.y, p.rayon - 12) > 1 && personneDans(P, j, q.x, q.y, p.rayon + 6) && {}; },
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

// Consommables de l'inventaire. Chacun dit s'il faut s'en servir maintenant : faux, vrai, ou le point visé { ax, ay } ; ceux qui n'ont pas
// d'entrée ici servent dès que le boss est là
const CONSOMMABLES = {
  renaissance: () => false,      // elle se déclenche toute seule
  soin: (P, j, part) => part < 0.4,
  ressource: (P, j) => j.res < j.st.ressourceMax * 0.2,
  armureBoost: (P, j, part) => P.phase === 'boss' && part < 0.7,
  vitesseBoost: (P, j, part) => P.phase === 'boss' && part < 0.7,
  retour: (P, j, part) => part < 0.35 && !j.lien && !j.tombe && !!j.memoire[0] && j.memoire[0].hp > j.hp + j.st.pvMax * 0.3,
  miroir: (P, j) => P.phase === 'boss' && !j.miroir && P.jets.length + P.encres.length + P.traits.length + (P.astres?.l.length || 0) > 0,
  grappin(P, j, part, c) {      // pour ramener un blessé trop loin
    const a = j.ia.blesse, d = a && dist(a, j);
    return !!a && a.etat === 'aterre' && !a.tracte && d > 120 && d < c.portee && !(j.prise || j.lien || j.trou || j.tombe || j.imm > 0 || j.roll > 0 || j.charge > 0) && vueLibre(j.x, j.y, a.x, a.y, P.arene) && { ax: a.x, ay: a.y };
  },
  increvable: (P, j, part) => P.phase === 'boss' && part < 0.3,
  banniere: (P, j, part, c) => P.phase === 'boss' && P.joueursActifs().some(a => a.hp < a.st.pvMax * 0.65 && dist(a, j) < c.rayon - 15),
};
function consommable(P, j, e) {
  for (const [i, id] of inventaire(P, j).entries()) {
    const c = P.d.objetsParId[id].effet, cle = Object.keys(c).find(k => CONSOMMABLES[k]);
    if (j.conso.has(i)) continue;
    const quoi = cle ? CONSOMMABLES[cle](P, j, j.hp / j.st.pvMax, c[cle]) : P.phase === 'boss';
    if (!quoi || quoi.ax !== undefined && e.pw.some(Boolean)) continue;
    e.use = i; if (quoi.ax !== undefined) Object.assign(e, quoi);
    return;
  }
}

// ---------- décision ----------
// Distances de combat au corps à corps. Contre un boss, il reste au bord de sa portée, et recule encore quand il n'a plus de quoi
// esquiver, sauf si le boss récupère
const OUVERT = new Set(['rec', 'sonne', 'trot', 'cri', 'rate', 'dechire', 'epuise', 'fauche', 'plante', 'coince', 'hisse', 'tient', 'coud', 'cousu', 'recoud', 'vide', 'avale', 'affame', 'gueule', 'effondre']);
function auContact(P, j, c) {
  const s = j.st, bout = c.r + s.portee;
  if (!c.boss) return [c.r + 14, c.r + s.portee * 0.72];
  const pret = OUVERT.has(c.o.st) || c.o.nu > 0 || j.rollCd < 0.25 && j.res >= s.rouladeCout;
  return pret ? [Math.min(c.r + 27, bout - 26), bout - 14] : [bout + 14, bout + 50];
}

const nouvelleIa = P => ({ vus: new Map(), cible: null, sens: P.alea() < 0.5 ? 1 : -1, dx: 0, dy: 0, erreur: 0, erreurT: 0, souffle: false, gene: false, pw: 1, blesse: null, seq: 0, mirage: 0, repere: 0, hisse: null, sursaut: 0, sort: Math.floor(P.alea() * 12) });      // mirage, repere : quand il aura trouvé le vrai Archiviste parmi ses illusions ; hisse, sursaut : harpon qui le tient, et quand il s'en arrachera

// ---------- torche du puits ----------
/** Qui s'occupe de la torche, et pour quoi faire : 'porter' (couloir), 'rallumer', 'sauver' ou 'suivre' (un allié traîné dans le noir). Les joueurs passent d'abord */
function attribuerTorche(P) {
  const q = P.puits, bots = P.joueursActifs().filter(j => j.bot);
  for (const j of bots) j.ia.torche = null;
  if (!q || q.t.avale || !bots.length || q.t.par !== null && !P.joueurs.get(q.t.par)?.bot) return;
  const { t } = q, b = P.boss, humains = P.joueursActifs().filter(j => !j.bot), combat = P.phase === 'boss';
  if (!combat && (humains.length || P.phase !== 'entree')) return;      // dans le couloir, c'est aux joueurs d'apprendre à s'en servir
  if (!combat && t.par === null && t.y < 592) return;      // posée dans la salle : on attend le Rampant
  if (b?.main || combat && t.par === null && humains.some(j => dist(j, t) < 90)) return;
  const quoi = !combat ? 'porter' : !t.feu ? 'rallumer' : b.tire && b.st !== 'tapit' ? 'suivre' : t.par === null && b.st === 'tend' ? 'sauver' : b.k === 'rampant' && ['guette', 'bond'].includes(b.st) ? 'sauver' : t.par !== null ? 'poser' : null;
  if (!quoi || quoi === 'porter' && P.arene.etape === 0 && t.par === null && P.mobs.some(m => !m.tapi)) return;      // le rejeton est réveillé : on se bat à la lumière de la torche posée
  const qui = t.par !== null ? P.joueurs.get(t.par) : bots.filter(j => !j.prise).sort((a, c) => dist(a, t) - dist(c, t))[0];
  if (qui && qui.etat === 'ok' && !qui.ia.blesse) qui.ia.torche = quoi;
}
// Couloir du puits : entre les trous, tâtonner ne suffit pas. On cherche le plus court chemin sur une grille de cases de 10 px
const CASE = 10, grilles = new Map(), champs = new Map();
function grille(ar) {
  const cle = ar.id + ar.etape;
  if (!grilles.has(cle)) {
    const { x0, y0, x1, y1 } = ar.murs, n = Math.ceil((x1 - x0) / CASE), h = Math.ceil((y1 - y0) / CASE), libre = new Uint8Array(n * h);
    for (let i = 0; i < n * h; i++) {
      const x = x0 + (i % n + 0.5) * CASE, y = y0 + (Math.floor(i / n) + 0.5) * CASE;
      libre[i] = !horsMurs(x, y, ar, JOUEUR + 1) && ar.piliers.every(o => hyp(x - o.x, y - o.y) > o.r + JOUEUR + 1) && ar.trous.every(o => hyp(x - o.x, y - o.y) > o.r + 2) ? 1 : 0;
    }
    grilles.set(cle, { cle, x0, y0, n, h, libre });
  }
  return grilles.get(cle);
}
/** Direction à prendre pour aller vers but : [dx, dy], ou [0, 0] s'il y est */
function cheminer(P, j, but, max) {
  if (dist(j, but) <= max) return [0, 0];
  const g = grille(P.arene), { n, h, libre } = g, en = o => cl(Math.floor((o.y - g.y0) / CASE), 0, h - 1) * n + cl(Math.floor((o.x - g.x0) / CASE), 0, n - 1);
  const proche = c => { if (libre[c]) return c; let m = c, d = 1e9; for (let i = 0; i < libre.length; i++) if (libre[i]) { const e = hyp(i % n - c % n, Math.floor(i / n) - Math.floor(c / n)); if (e < d) { d = e; m = i; } } return m; };
  const fin = proche(en(but)), cle = g.cle + fin;
  let D = champs.get(cle);
  if (!D) {      // distance de chaque case jusqu'au but
    if (champs.size > 40) champs.clear();
    champs.set(cle, D = new Float32Array(n * h).fill(1e9)); D[fin] = 0;
    for (let file = [fin]; file.length;) { const suite = []; for (const c of file) for (const v of [c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1]) if (v >= 0 && v < n * h && libre[v] && D[v] > D[c] + 1) { D[v] = D[c] + 1; suite.push(v); } file = suite; }
  }
  const centre = c => ({ x: g.x0 + (c % n + 0.5) * CASE, y: g.y0 + (Math.floor(c / n) + 0.5) * CASE });
  const droit = o => { const l = dist(j, o); for (let k = 6; k < l; k += 6) if (!libre[en({ x: j.x + (o.x - j.x) * k / l, y: j.y + (o.y - j.y) * k / l })]) return false; return true; };
  let c = en(j);
  if (!libre[c]) { const o = centre(proche(c)), l = dist(j, o) || 1; return [(o.x - j.x) / l, (o.y - j.y) / l]; }
  let vise = centre(c);
  for (let k = 0; k < 14 && c !== fin; k++) {
    let m = c; for (const v of [c - n, c + n, c - 1, c + 1, c - n - 1, c - n + 1, c + n - 1, c + n + 1]) if (D[v] < D[m]) m = v;
    if (m === c) break;
    c = m; const o = centre(c); if (droit(o)) vise = o;
  }
  if (c === fin && droit(but)) vise = but;
  const l = dist(j, vise);
  return l < 1 ? [0, 0] : [(vise.x - j.x) / l, (vise.y - j.y) / l];
}
const AIRES = [{ x: 480, y: 330 }, { x: 485, y: -345 }, { x: 800, y: -20, cage: true }, { x: 480, y: -25, pont: true }];
const CLOUE = new Set(['couvre', 'sonne', 'etourdi', 'vide', 'serre']);
/** Le Rampant est occupé sous la cage à feu, assez longtemps pour casser la chaîne : le bot le mieux placé s'en charge */
function attribuerChaine(P) {
  const b = P.boss, q = P.puits, g = P.d.episodes.monstres.rampant.puits.cage, bots = P.joueursActifs().filter(j => j.bot);
  for (const j of bots) j.ia.chaine = false;
  if (!q || q.cage.st !== 0 || b?.k !== 'rampant' || b.dead > 0 || !CLOUE.has(b.st) || dist(b, P.arene.cage) > P.arene.cage.r) return;
  const temps = j => Math.max(0, dist(j, P.arene.chaine) - (auCorps(P, j) ? j.st.portee : 340)) / j.st.vitesse + (auCorps(P, j) ? 0.3 : 0.7);
  const j = bots.filter(j => !j.prise && !j.ia.blesse && q.t.par !== j.id).sort((a, c) => temps(a) - temps(c))[0];
  if (j && temps(j) + g.chute < b.tm) j.ia.chaine = true;
}
/** Où il va avec la torche (ou vers elle), et s'il la pose là. @returns { x, y, max, pose } */
function menerTorche(P, j) {
  const q = P.puits, { t } = q, ar = P.arene, b = P.boss, br = ar.braseros;
  if (t.par !== j.id) return { x: t.x, y: t.y, max: 24 };
  if (j.ia.torche === 'rallumer') { const l = br.filter((z, i) => i > 1 && q.br[i].feu > 0).sort((a, c) => dist(a, j) - dist(c, j)); const z = l[0] || br.slice(2).sort((a, c) => dist(c, b || j) - dist(a, b || j))[0]; return { x: z.x, y: z.y, max: l[0] ? 38 : 60 }; }
  if (j.ia.torche === 'sauver') { const a = vers({ x: b.tx, y: b.ty }, j), p = borner(j.x + Math.cos(a) * 130, j.y + Math.sin(a) * 130, ar, 40), c = solSur(P, p.x, p.y, 20); return { x: c.x, y: c.y, max: 10 }; }
  if (j.ia.torche === 'suivre') return { x: b.x, y: b.y, max: 90 };
  // Il la plante dans un endroit dégagé, de préférence sous la cage à feu tant qu'elle pend, ou au croisement des ponts, pour y attirer le Rampant
  if (j.ia.torche === 'poser') { const note = z => dist(z, j) - (z.cage && q.cage.st === 0 ? 260 : z.pont ? (b.vertige > 0 ? -900 : 200) : 0), z = AIRES.slice().sort((a, c) => note(a) - note(c))[0]; return { x: z.x, y: z.y, max: z.pont ? 24 : 45, pose: true }; }
  if (ar.etape === 0 && P.mobs.some(m => !m.tapi)) return { x: j.x, y: j.y, max: 10, pose: true };      // le rejeton arrive : il pose la torche tout de suite
  if (ar.etape === 0) return { x: ar.tapi.x, y: ar.tapi.y + 78, max: 14, pose: true };
  if (ar.etape === 1) { const i = q.br[0].feu > 0 ? 1 : 0; return { x: br[i].x, y: br[i].y, max: 34 }; }
  return { x: 480, y: 430, max: 20, pose: true };
}

/** Au bord d'un trou ou du gouffre, il regarde où il met les pieds : il dévie, renonce à une roulade qui finirait dans le vide, ou s'arrête */
function garderPied(P, j, e) {
  const l = hyp(e.mx, e.my), a = Math.atan2(e.my, e.mx), s = j.st, sens = j.ia.sens, sol = (k, d) => !sousPied(P, j.x + Math.cos(k) * d, j.y + Math.sin(k) * d, -5);
  if (!l) return;
  if (e.roll && !s.teleport && !j.prise) { const d = s.rouladeDuree * s.rouladeVitesse; if (![d - 12, d, d + 14].every(d => sol(a, d))) e.roll = false; }
  if (e.roll) return;
  const k = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI].map(k => a + k * sens).find(k => sol(k, 11) && sol(k, 22));
  if (k === undefined) { const q = solSur(P, j.x, j.y, 14), d = dist(j, q); e.mx = d > 1 ? (q.x - j.x) / d : 0; e.my = d > 1 ? (q.y - j.y) / d : 0; }
  else if (k !== a) { e.mx = Math.cos(k); e.my = Math.sin(k); }
}

function jouer(P, j, l, dt) {
  const ia = j.ia, corps = auCorps(P, j), s = j.st, at = attaqueDe(P, j), e = { seq: ++ia.seq, mx: 0, my: 0, aim: j.aim, fire: false, roll: false, pw: [], use: -1, rel: true, ax: 0, ay: 0 };
  // Emballé ou agrippé : il martèle l'esquive, environ six fois par seconde (sans effet si seul un allié peut le libérer)
  if (j.cocon) { e.roll = P.tick % 5 === 0; return e; }
  const vus = percus(P, j, ia, l), combat = P.phase === 'entree' || P.phase === 'boss';
  const c = combat ? choisirCible(P, j, ia) : null;
  ia.cible = c && c.cle;
  if ((ia.erreurT -= dt) <= 0) { ia.erreurT = P.rnd(0.2, 0.5); ia.erreur = (P.alea() * 2 - 1) * P.d.bots.visee; }

  // Où aller
  let but, mene = null;
  if (ia.blesse && ia.blesse.etat === 'aterre') but = { x: ia.blesse.x, y: ia.blesse.y, min: 0, max: 38, poids: 0.35, cible: c };
  else if (ia.torche) { mene = menerTorche(P, j); but = { x: mene.x, y: mene.y, min: 0, max: mene.max, poids: 0.4, cible: null }; }
  else if (c) {
    const allonge = corps ? auContact(P, j, c) : c.lien && !c.astre && c.cle !== 'fil' ? [50, 130] : j.profil.perso === 'mage' ? [150, 260] : [190, 340];
    but = { x: c.x, y: c.y, min: allonge[0], max: allonge[1], poids: c.urgent ? 0.3 : 0.16, cible: c };
    if (c.boss && c.o.frere !== undefined && !c.o.grand && P.boss.scene?.ph !== 'toupie') Object.assign(but, devantFlanc(P, j, c.o, (allonge[0] + allonge[1]) / 2), { min: 0, max: corps ? 12 : 50 });
    if (P.boss?.rayon) { const q = ombreProche(P, j, P.boss); if (q) Object.assign(but, { ...q, min: 0, max: 5, poids: 0.6 }); }
    else if (P.boss?.nova) Object.assign(but, { x: P.boss.x, y: P.boss.y, min: 170, max: 290, poids: 0.1 });
    const m = corps && typeof c.cle === 'number' && P.mobs.find(m => m.id === c.cle);
    if (m && passeBouclier(P, m, j.x, j.y) < 1) Object.assign(but, { x: m.x - Math.cos(m.face) * 36, y: m.y - Math.sin(m.face) * 36, min: 0, max: 14 });      // dans le dos du bouclier
  } else {
    const debout = P.joueursActifs().filter(a => a !== j), chef = debout.filter(a => !a.bot).concat(debout)[0];
    but = { ...(chef ? { x: chef.x, y: chef.y } : P.arene.centre), min: 55, max: 120, poids: 0.1, cible: null };
    if (P.puits && !P.puits.t.avale) { const f = P.puits.t; but = { x: f.x, y: f.y, min: 35, max: 80, poids: 0.3, cible: null }; }      // il reste près de la lumière
  }
  if (j.prise && j.prise.par === 'croc') {      // harpon : s'arracher au dernier moment. Il ne réussit pas toujours
    if (ia.hisse !== j.prise.o) { ia.hisse = j.prise.o; ia.sursaut = P.rnd(0.15, 1.25); }
    const f = P.boss.freres.find(f => f.tire === j.prise.o);
    e.roll = !!f && !j.prise.o.essaye && dist(f, j) - f.r - j.r < P.d.episodes.monstres.jumeaux.harpon.fenetre * ia.sursaut;
    if (e.roll) j.prise.o.essaye = true;
  } else if (j.prise) e.roll = P.tick % 5 === 0;
  else if (P.puits && P.arene.etape < 3 && !but.cible) [ia.dx, ia.dy] = cheminer(P, j, but, but.max);
  else e.roll = seDeplacer(P, j, ia, vus, but);
  e.mx = ia.dx; e.my = ia.dy;
  if (P.puits) garderPied(P, j, e);
  if (P.puits) {      // la touche qui ramasse la torche sert aussi à relever : il ne la maintient que pour un blessé
    e.rel = !!ia.blesse || !!ia.torche && P.tick % 2 === 0 && aPortee(P, j);
    if (P.puits.t.par === j.id) { ia.gene = false; e.aim = P.boss ? vers(j, P.boss) : vers(j, but); e.fire = !!mene?.pose && dist(j, mene) < mene.max + 14 && !j.clic; consommable(P, j, e); return e; }
  }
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
  consommable(P, j, e);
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
  attribuerTorche(P); attribuerChaine(P);
  const l = menaces(P);
  for (const j of bots) if (j.etat === 'ok') P.entree(j.id, jouer(P, j, l, dt));
}
