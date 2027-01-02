// Niveau 8 : les projectiles de l'observatoire, des centaines à la fois, et les comètes qui tournent autour de la salle.
// Un tir file tout droit : on n'envoie aux navigateurs que ceux qui viennent de naître ou de changer de direction (neuf), et la liste entière de temps
// en temps (astresVus). Chacun calcule ensuite le même trajet de son côté. Tout ce qui dévie un tir doit donc remettre neuf à 1.
// Règles de ces tirs : seul le cœur du joueur est touché (TIRS.coeur) ; une roulade passe au travers ; la charge du paladin les efface devant elle ;
// une parade parfaite renvoie les violets au boss. Valeurs dans data/episodes.json (mangeur.tirs, mangeur.renvoi, comete).

import { cl, hyp, TIRS } from '../shared/arene.js';
import { miroiter } from './consommables.js';

const r1 = v => Math.round(v * 10) / 10;
const conf = P => P.d.episodes.monstres.mangeur;
const ecart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Couleurs des tirs : braise, givre, anneau d'or, violet (renvoyable), étoile, tir renvoyé par un joueur */
export const TIR = { braise: 0, givre: 1, or: 2, violet: 3, etoile: 4, rendu: 5 };
const MAX = 480;

export function debutAstres(P) { P.astres = P.arene.id === 'observatoire' ? { l: [], partis: [], n: 0, complet: 0, gel: false } : null; }
export function viderAstres(P) { if (P.astres) { P.astres.l = []; P.astres.partis = []; P.astres.complet = 0; P.astres.gel = false; } }

/** Un tir part de (x, y) dans la direction a, à la vitesse v */
export function semer(P, x, y, a, v, k) {
  const A = P.astres; if (!A || A.l.length >= MAX) return null;
  const s = { id: ++A.n, x, y, vx: r1(Math.cos(a) * v), vy: r1(Math.sin(a) * v), k, r: TIRS.rayon[k], neuf: 1 };
  A.l.push(s); return s;
}
/** n tirs en éventail, ou tout autour (ouvert absent). trou : [premier, nombre] à laisser vides. violets : un sur combien est violet */
export function eventail(P, x, y, a, n, v, k, { ouvert, trou, violets } = {}) {
  for (let i = 0; i < n; i++) {
    if (trou && (i - trou[0] + n) % n < trou[1]) continue;
    semer(P, x, y, a + (ouvert === undefined ? i / n * Math.PI * 2 : n > 1 ? (i / (n - 1) - 0.5) * ouvert : 0), v, violets && i % violets === 0 ? TIR.violet : k);
  }
}

// ---------- la marée ----------
/** Tous les tirs s'arrêtent net */
export function geler(P) { const A = P.astres; A.gel = true; for (const s of A.l) if (s.k !== TIR.rendu) { s.v = hyp(s.vx, s.vy); s.vx = s.vy = 0; s.neuf = 1; } }
/** Puis ils reviennent tous vers le boss, qui les avale */
export function rappeler(P, b, facteur, mini) {
  const A = P.astres; A.gel = false;
  for (const s of A.l) if (s.k !== TIR.rendu) { const a = Math.atan2(b.y - s.y, b.x - s.x), v = Math.max(mini, (s.v || 0) * facteur); s.vx = r1(Math.cos(a) * v); s.vy = r1(Math.sin(a) * v); s.avale = true; s.neuf = 1; }
}

// ---------- règles ----------
/** La charge au bouclier efface tout ce qui se trouve devant elle */
function barrer(P, s, c) {
  for (const j of P.joueurs.values()) {
    const g = j.st.garde; if (!g || j.etat !== 'ok' || j.roll <= 0) continue;
    const dx = s.x - j.x, dy = s.y - j.y, d = hyp(dx, dy);
    if (d > c.mur || d > j.r + s.r && ecart(Math.atan2(dy, dx), Math.atan2(j.ry, j.rx)) > g.angle / 2) continue;
    if (!(P.temps - (j.pareT ?? -9) < 0.09)) { j.pareT = P.temps; P.ev.push({ k: 'pare', id: j.id, x: r1(s.x), y: r1(s.y) }); }      // un seul bruit pour toute une gerbe
    return true;
  }
  return false;
}
/** Un violet tout près d'un joueur qui esquive au dernier moment repart vers le boss. Les autres couleurs ne se renvoient pas */
function renvoyer(P, s, c) {
  const b = P.boss; if (!b || b.dead > 0) return false;
  for (const j of P.joueurs.values()) {
    if (!j.parade || !P.parfaite(j, null, o => hyp(o.x - s.x, o.y - s.y) < c.rayon)) continue;
    Object.assign(s, { k: TIR.rendu, r: TIRS.rayon[TIR.rendu], own: j.id, avale: false, courbe: 0 }); viser(s, b, c.vitesse);
    if (!j.parade.renvoi) { j.parade.renvoi = true; P.ev.push({ k: 'renvoi', id: j.id, x: r1(s.x), y: r1(s.y) }); }
    return true;
  }
  return false;
}
/** Miroir de poche : ce tir, quelle que soit sa couleur, repart aussi vers le boss */
function refleter(P, j, s, b, c) {
  if (!b || !miroiter(P, j)) return false;
  Object.assign(s, { k: TIR.rendu, r: TIRS.rayon[TIR.rendu], own: j.id, avale: false, courbe: 0, secondes: j.miroir.secondes, neuf: 1 }); viser(s, b, c.vitesse);
  j.miroir = null;
  P.ev.push({ k: 'renvoi', id: j.id, x: r1(s.x), y: r1(s.y) });
  return true;
}
const viser = (s, b, v) => { const a = Math.atan2(b.y - s.y, b.x - s.x), vx = r1(Math.cos(a) * v), vy = r1(Math.sin(a) * v); if (Math.abs(vx - s.vx) + Math.abs(vy - s.vy) > v * 0.03) { s.vx = vx; s.vy = vy; s.neuf = 1; } };
/** Ce que vaut un tir renvoyé : tant de secondes des coups de celui qui l'a renvoyé. La protection des planètes ne l'arrête pas */
function rendre(P, s, c) {
  const b = P.boss, j = P.joueurs.get(s.own), d = (j ? j.st.degats / j.st.cadence : 20) * (s.secondes || c.secondes);
  b.hurt = 0.1; P.ev.push({ k: 'bhit', x: r1(s.x), y: r1(s.y), ang: r1(Math.atan2(s.vy, s.vx)), rd: 1 });
  if (b.nova) { b.nova.t -= c.nova; return; }      // pendant la supernova, chaque tir renvoyé l'épuise un peu plus vite
  b.renvoi = true; P.entamer(b, d); b.renvoi = false;
}

// ---------- vol ----------
/** lunes : planètes qui dévient les tirs { x, y } ; gueule : { x, y } vers qui tout est aspiré, ou null ; avaler(P, x, y, r) : vrai si le trou noir prend ce tir */
export function stepAstres(P, dt, lunes = [], gueule = null, avaler = null) {
  const A = P.astres; if (!A) return;
  const g = conf(P), b = P.boss && P.boss.dead <= 0 ? P.boss : null, o = P.arene.ovale, R = o.a + P.arene.ciel, c = g.lune, mult = P.confEpisode().mult;
  const l = A.l, garde = []; A.l = garde;
  for (const s of l) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (hyp(s.x - o.x, s.y - o.y) > R) continue;      // sorti de la salle : chacun le voit de son côté
    const partir = () => A.partis.push(s.id);
    if (avaler?.(P, s.x, s.y, s.r)) { partir(); continue; }      // le trou noir avale tout, même un tir renvoyé
    if (s.k === TIR.rendu) {
      if (!b) { partir(); continue; }
      viser(s, b, g.renvoi.vitesse);
      if (hyp(s.x - b.x, s.y - b.y) < b.r + s.r) { partir(); rendre(P, s, g.renvoi); if (P.phase === 'victoire') return; } else garde.push(s);
      continue;
    }
    if (b && (s.avale || gueule) && hyp(s.x - b.x, s.y - b.y) < b.r * 0.7) { partir(); continue; }
    if (!A.gel) {
      if (gueule) {      // aspiré
        const a = Math.atan2(gueule.y - s.y, gueule.x - s.x); s.vx += Math.cos(a) * g.gueule.attire * dt; s.vy += Math.sin(a) * g.gueule.attire * dt; s.tire = 1;
        if ((s.id + P.tick) % 4 === 0) s.neuf = 1;
      } else if (s.tire) { s.tire = 0; s.neuf = 1; }
      let courbe = 0;
      for (const q of lunes) {      // la lune noire fait tourner les tirs sans les ralentir, et les teint en violet
        const dx = q.x - s.x, dy = q.y - s.y, d = hyp(dx, dy); if (d > c.rayon || d < 4) continue;
        const v = hyp(s.vx, s.vy), f = c.force * (1 - d / c.rayon * 0.6) * dt; s.vx += dx / d * f; s.vy += dy / d * f;
        const n = v / (hyp(s.vx, s.vy) || 1); s.vx *= n; s.vy *= n; courbe = 1;
      }
      if (courbe) { if (!s.courbe) { s.courbe = 1; s.neuf = 1; } if ((s.id + P.tick) % 3 === 0) s.neuf = 1; if (s.k !== TIR.violet && hyp(s.x - lunes[0].x, s.y - lunes[0].y) < c.rayon * 0.75) { s.k = TIR.violet; s.r = TIRS.rayon[s.k]; s.neuf = 1; } }
      else if (s.courbe) { s.courbe = 0; s.neuf = 1; }
    }
    if (s.k === TIR.violet && renvoyer(P, s, g.renvoi)) { garde.push(s); continue; }
    if (barrer(P, s, g.tirs)) { partir(); continue; }
    let touche = false;
    for (const j of P.joueurs.values()) {
      if (j.etat !== 'ok' || hyp(s.x - j.x, s.y - j.y) >= s.r + TIRS.coeur || P.esquive(j)) continue;
      if (refleter(P, j, s, b, g.renvoi)) break;
      const kx = j.kx, ky = j.ky;
      if (!P.blesserJoueur(j, g.tirs.degats[s.k] * mult, s.x, s.y)) continue;      // encore protégé par le coup précédent : le tir passe
      j.inv = Math.max(j.inv, g.tirs.repit); j.kx = kx; j.ky = ky;      // pas de recul : il le jetterait sur d'autres tirs
      touche = true; break;
    }
    if (touche) partir(); else garde.push(s);
  }
}

/** Pour les navigateurs : l : tirs nouveaux ou déviés [id, x, y, vx, vy, couleur] ; x : ceux qui ont disparu ; c : la liste est complète. À appeler une fois par envoi */
export function astresVus(P) {
  const A = P.astres; if (!A) return undefined;
  const c = P.temps >= A.complet, l = [];
  for (const s of A.l) if (c || s.neuf) { l.push([s.id, r1(s.x), r1(s.y), r1(s.vx), r1(s.vy), s.k]); s.neuf = 0; }
  const x = A.partis; A.partis = []; if (c) A.complet = P.temps + 1.5;
  return l.length || x.length || c ? { l, x: x.length && !c ? x : undefined, c: c ? 1 : undefined } : undefined;
}

// ---------- les comètes ----------
/**
 * Elles tournent juste au-delà du bord de la salle. Une gerbe de tirs violets, annoncée par leur gueule qui s'ouvre ; en furie, elles tirent toutes ensemble.
 * On les atteint de loin, ou au corps à corps en se mettant au bord.
 */
export function stepComete(P, m, s, pas, mult, defi) {
  const o = P.arene.ovale;
  if (!m.orb) m.orb = { a: Math.atan2(m.y - o.y, m.x - o.x), R: hyp(m.x - o.x, m.y - o.y), w: (m.id % 2 ? 1 : -1) * s.vitesse / (o.a + s.orbite) };
  const q = m.orb, but = o.a + s.orbite, p = defi || P.plusProche(m.x, m.y), presse = P.boss?.furie ? s.furie.vitesse : 1;
  q.R += cl(but - q.R, -s.arrivee * pas, s.arrivee * pas);
  q.a += q.w * (m.geste > 0 ? 0.45 : 1) * (m.lent > 0 ? 0.45 : 1) * presse * pas;
  for (const c of P.mobs) if (c !== m && c.orb) {      // elles se répartissent autour de la salle
    const d = Math.atan2(Math.sin(q.a - c.orb.a), Math.cos(q.a - c.orb.a)); if (Math.abs(d) < s.espace) q.a += Math.sign(d || 1) * (s.espace - Math.abs(d)) * pas * 1.5;
  }
  m.x = o.x + Math.cos(q.a) * q.R; m.y = o.y + Math.sin(q.a) * q.R;
  if (!p) return;
  m.face = Math.atan2(p.y - m.y, p.x - m.x);
  if (m.geste > 0) {
    m.geste -= pas; if (m.geste > 0) return;
    m.geste = 0; m.atk = 0.3; m.cd = P.boss?.furie ? s.furie.cadence - P.temps % s.furie.cadence : P.rnd(...s.cadence);
    eventail(P, m.x + Math.cos(m.face) * m.r, m.y + Math.sin(m.face) * m.r, m.face, s.tirs, s.vitesseTir, TIR.violet, { ouvert: s.ouvert });
    P.ev.push({ k: 'cometetir', x: r1(m.x), y: r1(m.y), id: m.id });
  } else if (m.cd <= 0 && Math.abs(but - q.R) < 4 && !P.astres?.gel && !P.boss?.calme) m.geste = s.preparation;
}
