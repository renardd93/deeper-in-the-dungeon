// Géométrie de l'arène et déplacement des joueurs, partagés par le serveur et le client
// (le client s'en sert pour prédire son propre déplacement sans attendre le serveur).
// Unités : « pixels » de la maquette (1 unité 3D = 20 px), x vers l'est, y vers le sud.

export const W = 960, H = 540;
export const A = { x0: 48, y0: 64, x1: 912, y1: 492 };
export const PILIERS = [[250, 180], [710, 180], [250, 380], [710, 380]].map(([x, y]) => ({ x, y, r: 24 }));
export const PORTES = [{ x: 480, y: A.y0 + 14 }, { x: A.x0 + 14, y: 420 }, { x: A.x1 - 14, y: 140 }];
export const TORCHES = [[170, A.y0 - 14, 0, 1], [350, A.y0 - 14, 0, 1], [610, A.y0 - 14, 0, 1], [790, A.y0 - 14, 0, 1], [A.x0 - 8, 280, 1, 0], [A.x1 + 8, 280, -1, 0]]
  .map(([x, y, nx, ny]) => ({ x, y, nx, ny }));
export const CENTRE = { x: 480, y: 280 };   // milieu du pentagramme au sol (nœud « Cercle » de arene_ep1.glb)
export const DEPARTS = [{ x: 200, y: 250 }, { x: 200, y: 310 }, { x: 150, y: 220 }, { x: 150, y: 340 }];

// Une arène = obstacles ronds (piliers), entrées des monstres (portes), centre, départs et murs.
// La salle du Gardien garde les murs A ; le nid et la crypte sont plus hauts (mêmes côtés).
// La crypte a aussi des fosses (eau profonde : on tire par-dessus, on n'y marche pas) et des îlots, seuls au sec à marée haute.
// Le serveur envoie l'identifiant de l'arène en cours à chaque état ; un identifiant absent = salle du Gardien.
const rond = ([x, y, r]) => ({ x, y, r });
const N = { x0: A.x0, y0: -44, x1: A.x1, y1: 600 };
const C = { x0: A.x0, y0: 0, x1: A.x1, y1: 560 };
// Le niveau 3 est ovale : « ovale » (centre et demi-axes) remplace alors les murs droits, qui n'en sont plus que le cadre.
const O = { x: 480, y: 280, a: 432, b: 330 };
// Niveau 8 : la plateforme de l'observatoire, toute ronde. Entre le dernier rail des planètes et le bord, il faut de la place pour esquiver
const Z = { x: 480, y: 280, a: 390, b: 390 };
const surOvale = (deg, marge) => { const t = deg * Math.PI / 180; return { x: Math.round(O.x + Math.cos(t) * (O.a - marge)), y: Math.round(O.y + Math.sin(t) * (O.b - marge)), t }; };
// Niveau 5 : les rayonnages de la bibliothèque glissent d'un plan au suivant pendant le combat. Un rayonnage = [x, y, direction en
// degrés] ; pour les collisions, c'est une rangée de ronds serrés, sur laquelle on glisse comme sur un mur.
export const RAYONNAGE = { longueur: 132, epaisseur: 36, ronds: 5 };
const PLANS = [
  [[262, 170, 90], [698, 170, 90], [322, 440, 0], [638, 440, 0]],
  [[300, 178, 45], [660, 178, -45], [300, 402, -45], [660, 402, 45]],
  [[480, 118, 0], [738, 290, 90], [480, 462, 0], [222, 290, 90]],
  [[330, 150, -40], [630, 150, 40], [330, 430, 40], [630, 430, -40]],
].map(plan => plan.map(([x, y, deg]) => ({ x, y, a: deg * Math.PI / 180 })));
const rondsDe = ({ x, y, a }) => Array.from({ length: RAYONNAGE.ronds }, (_, i) => {
  const r = RAYONNAGE.epaisseur / 2, k = (i / (RAYONNAGE.ronds - 1) - 0.5) * (RAYONNAGE.longueur - 2 * r);
  return { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k, r };
});
const B = { x0: A.x0, y0: -30, x1: A.x1, y1: 590 };
// Niveau 6 : la place d'exécution, sous la prison. Deux potences pour prendre la chaîne des jumeaux (« pend » : ce qui y est accroché), et au centre un billot à ras du
// sol, qu'on enjambe (« billot » : là où tombe la lame de l'exécution).
const E = { x0: A.x0, y0: -30, x1: A.x1, y1: 590 };
// Niveau 7 : le puits sans lumière. Un couloir au sud, puis la grande salle ronde. Ses étapes (numéro envoyé comme le plan des rayonnages) :
//   0 le couloir jusqu'à la grille, 1 jusqu'à la porte, 2 porte ouverte (« parties » : couloir, passage et salle se rejoignent), 3 la salle seule, porte refermée
// À l'étape 3, le numéro porte aussi les colonnes renversées : 3 + 4 × (un bit par colonne). Voir areneDe.
// trous : des pieux au fond, on s'y blesse et on remonte ; gouffre : le vide au milieu de la salle, où l'on meurt, et que franchissent deux ponts en croix (pont :
// leur demi-largeur, coeur : rayon de la plate-forme où ils se croisent) ; braseros : à allumer avec la torche, les deux premiers ouvrent la porte ; colonnes : elles
// abritent du souffle ; cage : là où pend le brasier, chaine : là où elle est accrochée au mur, un coup la casse (voir server/puits.js). Les dalles fragiles sont tirées au hasard : dallesDe
const S7 = { x: 480, y: -25, a: 640, b: 640 }, K = { x0: 380, x1: 580, y1: 1550, grille: 935, porte: 690 };
const surRond = (deg, marge) => { const t = deg * Math.PI / 180; return { x: Math.round(S7.x + Math.cos(t) * (S7.a - marge)), y: Math.round(S7.y + Math.sin(t) * (S7.b - marge)), t }; };
const COULOIR = { x0: K.x0, x1: K.x1, y1: K.y1 }, CADRE = { x0: S7.x - S7.a, y0: S7.y - S7.b, x1: S7.x + S7.a, y1: S7.y + S7.b };
const enSalle = ([deg, d, r]) => rond([Math.round(S7.x + Math.cos(deg * Math.PI / 180) * d), Math.round(S7.y + Math.sin(deg * Math.PI / 180) * d), r]);      // angle, distance au centre, rayon
const FOYERS = [[414, 790, 13], [546, 790, 13]].map(rond).concat([[120, 500, 14], [60, 500, 14], [180, 500, 14], [0, 500, 14], [240, 500, 14], [300, 500, 14]].map(enSalle));
const COLONNES = [[45, 335, 26], [135, 335, 26], [225, 335, 26], [315, 335, 26], [30, 500, 26], [150, 500, 26], [210, 500, 26], [330, 500, 26]].map(enSalle).map((o, i) => ({ ...o, i }));
const TROUS_COULOIR = [[418, 1375, 34], [545, 1335, 34], [452, 1262, 34], [548, 1212, 28], [398, 1185, 24]].map(rond);
const TROUS_SALLE = [[104, 520, 28], [35, 400, 30], [162, 400, 32], [167, 455, 24], [171, 400, 26], [262, 425, 30], [254, 475, 24], [251, 390, 24], [318, 430, 28], [15, 560, 28], [200, 330, 26]].map(enSalle);
const GOUFFRE = { x: S7.x, y: S7.y, r: 185, pont: 30, coeur: 58 };
const ETAPES = [
  { murs: { ...COULOIR, y0: K.grille }, piliers: [], trous: TROUS_COULOIR },
  { murs: { ...COULOIR, y0: K.porte }, piliers: FOYERS.slice(0, 2), trous: TROUS_COULOIR },
  { murs: { ...CADRE, y1: K.y1 }, piliers: [...FOYERS, ...COLONNES], trous: [...TROUS_COULOIR, ...TROUS_SALLE], parties: [{ ...COULOIR, y0: K.porte }, { x0: 430, x1: 530, y0: 560, y1: K.porte + 60 }, S7] },
  { murs: CADRE, ovale: S7, piliers: [...FOYERS.slice(2), ...COLONNES], trous: TROUS_SALLE },
];
export const ARENES = {
  arene_ep1: { id: 'arene_ep1', murs: A, piliers: PILIERS, portes: PORTES, centre: CENTRE, departs: DEPARTS },
  nid: {
    id: 'nid', murs: N, centre: CENTRE, departs: DEPARTS,
    // Colonnes de roche prises dans la toile, puis les amas de soie qui arrondissent les coins
    colonnes: [[300, 95, 26], [655, 75, 22], [755, 320, 28], [335, 440, 24], [600, 500, 20], [160, 480, 22]].map(rond),
    amas: [[N.x0, N.y0, 70], [N.x1, N.y0, 70], [N.x0, N.y1, 60], [N.x1, N.y1, 60]].map(rond),
    // Toiles tendues au sol (le milieu et deux coins) : elles ralentissent comme la grande toile de la Matriarche
    toiles: [[480, 280, 130], [190, 12, 78], [800, 548, 88]].map(rond),
    portes: [{ x: 400, y: N.y0 + 14 }, { x: 545, y: N.y0 + 14 }, { x: 790, y: N.y0 + 14 }, { x: N.x1 - 14, y: 120 }, { x: N.x1 - 14, y: 280 }, { x: N.x1 - 14, y: 420 }],
  },
  crypte: {
    id: 'crypte', murs: C, centre: { x: 480, y: 118 },      // la pieuvre surgit d'abord de la fosse du haut
    departs: [{ x: 455, y: 325 }, { x: 505, y: 325 }, { x: 455, y: 365 }, { x: 505, y: 365 }],
    piliers: [[330, 232, 22], [630, 232, 22], [365, 482, 20], [595, 482, 20]].map(rond),
    fosses: [[480, 118, 70], [225, 398, 70], [735, 398, 70]].map(rond),
    ilots: [[480, 340, 92], [158, 138, 84], [802, 138, 84]].map(rond),
    // Les noyés sortent des fosses et de deux grilles d'égout
    portes: [{ x: 480, y: 205 }, { x: 225, y: 312 }, { x: 310, y: 398 }, { x: 735, y: 312 }, { x: 650, y: 398 }, { x: C.x0 + 14, y: 300 }, { x: C.x1 - 14, y: 300 }],
  },
  amphitheatre: {
    id: 'amphitheatre', murs: { x0: O.x - O.a, y0: O.y - O.b, x1: O.x + O.a, y1: O.y + O.b }, ovale: O, centre: { x: O.x, y: O.y },
    departs: [{ x: 455, y: 440 }, { x: 505, y: 440 }, { x: 405, y: 455 }, { x: 555, y: 455 }],
    piliers: [[325, 185, 22], [635, 185, 22], [325, 375, 22], [635, 375, 22]].map(rond),      // colonnes : elles arrêtent les flèches du centaure
    // Grilles du podium (t : angle sur l'ovale). La première, au nord, est la grande porte par où entre le centaure
    portes: [-90, -142, -38, 180, 0].map(deg => surOvale(deg, 24)),
  },
  bibliotheque: {
    id: 'bibliotheque', murs: B, centre: { x: 480, y: 270 },
    departs: [{ x: 455, y: 545 }, { x: 505, y: 545 }, { x: 410, y: 555 }, { x: 550, y: 555 }],
    plans: PLANS, plan: 0, rayons: PLANS[0], piliers: PLANS[0].flatMap(rondsDe),
    // Trous des murs de livres, d'où s'envolent les grimoires
    portes: [{ x: 170, y: B.y0 + 14 }, { x: 480, y: B.y0 + 14 }, { x: 790, y: B.y0 + 14 }, { x: B.x0 + 14, y: 90 }, { x: B.x0 + 14, y: 420 }, { x: B.x1 - 14, y: 90 }, { x: B.x1 - 14, y: 420 }],
  },
  echafaud: {
    id: 'echafaud', murs: E, centre: { x: 480, y: 280 }, billot: { x: 480, y: 280, r: 105 },
    departs: [{ x: 455, y: 520 }, { x: 505, y: 520 }, { x: 405, y: 535 }, { x: 555, y: 535 }],
    piliers: [{ ...rond([265, 435, 22]), pend: 'corde' }, { ...rond([695, 125, 22]), pend: 'cage' }],      // en bas à gauche et en haut à droite
    // Portes des cachots, d'où sortent les condamnés. Les jumeaux entrent au nord, sous la grande herse
    portes: [{ x: 190, y: E.y0 + 14 }, { x: 770, y: E.y0 + 14 }, { x: E.x0 + 14, y: 120 }, { x: E.x0 + 14, y: 440 }, { x: E.x1 - 14, y: 120 }, { x: E.x1 - 14, y: 440 }],
    // Pièges (voir server/pieges.js) : trappes carrées (l : demi-côté) dans les coins sans potence, rigoles des murs au billot
    trappes: [{ x: 265, y: 125, l: 34 }, { x: 695, y: 435, l: 34 }],
    rigoles: [[480, E.y0], [695, 125], [E.x1, 280], [480, E.y1], [265, 435], [E.x0, 280]].map(([x, y]) => ({ x, y, a: Math.atan2(280 - y, 480 - x), l: Math.hypot(480 - x, 280 - y) - 105 })),
  },
  // Une plateforme ronde qui flotte dans le vide étoilé. ciel : ce qui dépasse du bord sans se perdre (les comètes y tournent, les tirs s'y éteignent) ;
  // rails : rayons des cercles de laiton où roulent les planètes du boss
  observatoire: {
    id: 'observatoire', murs: { x0: Z.x - Z.a, y0: Z.y - Z.b, x1: Z.x + Z.a, y1: Z.y + Z.b }, ovale: Z, centre: { x: Z.x, y: Z.y }, ciel: 42, rails: [118, 184, 250], piliers: [],
    departs: [{ x: 455, y: 540 }, { x: 505, y: 540 }, { x: 405, y: 525 }, { x: 555, y: 525 }],
    portes: [-90, -30, 30, 90, 150, 210].map(deg => { const t = deg * Math.PI / 180; return { x: Math.round(Z.x + Math.cos(t) * (Z.a + 190)), y: Math.round(Z.y + Math.sin(t) * (Z.b + 190)) }; }),      // d'où arrivent les comètes
  },
  puits: {
    id: 'puits', centre: { x: S7.x, y: S7.y }, salle: S7, couloir: K, etapes: ETAPES, etape: 0, ...ETAPES[0],
    departs: [{ x: 460, y: 1505 }, { x: 500, y: 1505 }, { x: 430, y: 1525 }, { x: 530, y: 1525 }],
    reprises: [{ x: 460, y: 870 }, { x: 500, y: 870 }, { x: 430, y: 890 }, { x: 530, y: 890 }],      // après un échec, on repart devant la porte ouverte
    seuil: [{ x: 460, y: 575 }, { x: 500, y: 575 }, { x: 435, y: 560 }, { x: 525, y: 560 }],      // où arrivent les retardataires quand la porte se referme
    socle: { x: 480, y: 1455 }, braseros: FOYERS, tapi: { x: 480, y: 1010 },      // tapi : là où attend le rejeton du couloir
    tousTrous: [...TROUS_COULOIR, ...TROUS_SALLE], gouffre: GOUFFRE, colonnes: COLONNES,
    cage: { ...enSalle([350, 300, 95]) }, chaine: { ...enSalle([3, 606, 15]) },
    // Galeries d'où sort le Rampant (la première, au nord) et ses rejetons, qui grimpent aussi hors du gouffre
    portes: [...[-90, 195, -15, 135, 45].map(deg => surRond(deg, 26)), ...[45, 135, 225, 315].map(deg => enSalle([deg, GOUFFRE.r + 16, 0]))],
  },
};
ARENES.nid.piliers = [...ARENES.nid.colonnes, ...ARENES.nid.amas];
const entamees = new Map();
// Niveau 8 : les tirs de l'observatoire. Rayon de chaque couleur, et petit cœur du joueur, seul à être touché par eux (server/astres.js, client/js/astres.js)
export const TIRS = { rayon: [6, 6, 5, 6.5, 6, 7], coeur: 5 };
/**
 * L'arène de cet identifiant. brisees : colonnes renversées pendant la partie, un bit chacune (-1 : toutes) ; elles ne gênent plus
 * personne. Dans la bibliothèque, c'est le numéro du plan des rayonnages ; dans le puits, celui de l'étape (deux premiers bits), puis les colonnes renversées.
 */
export function areneDe(id, brisees = 0) {
  const ar = ARENES[id] || ARENES.arene_ep1;
  if (!brisees) return ar;
  const cle = ar.id + brisees;
  if (!entamees.has(cle)) {
    const plan = ar.plans && ar.plans[brisees % ar.plans.length], etape = ar.etapes && brisees & 3, chues = brisees >> 2, debout = ar.etapes && ar.colonnes.filter((_, i) => !(chues >> i & 1));
    entamees.set(cle, etape ? { ...ar, etape, ...ar.etapes[etape], colonnes: debout, piliers: ar.etapes[etape].piliers.filter(o => !ar.colonnes.includes(o) || debout.includes(o)) } : plan ? { ...ar, plan: brisees % ar.plans.length, rayons: plan, piliers: plan.flatMap(rondsDe) } : { ...ar, piliers: ar.piliers.filter((_, i) => !(brisees >> i & 1)) });
  }
  return entamees.get(cle);
}

export const TICK = 30;          // ticks serveur par seconde
export const DT = 1 / TICK;

export const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const hyp = Math.hypot;

// ---------- eau de la crypte ----------
// Hauteurs et niveau de l'eau dans la même unité : 0 = sol de la crypte, 1 = marée haute.
export const SOMMET = 1.3;         // hauteur d'un îlot en son milieu
const PLATEAU = 0.45;              // part du rayon d'un îlot qui est plate ; le reste descend en pente douce
export const GUE = 0.25;           // moins d'eau que cela ne gêne pas la marche

export function hauteurSol(x, y, ar) {
  let h = 0;
  for (const q of ar.ilots || []) h = Math.max(h, SOMMET * cl((q.r - hyp(x - q.x, y - q.y)) / (q.r * (1 - PLATEAU)), 0, 1));
  return h;
}

/** Vrai si l'eau, à ce niveau, est assez profonde en ce point pour ralentir (et pour cacher une tentacule). */
export const dansEau = (x, y, niveau, ar) => !!ar.ilots && niveau - hauteurSol(x, y, ar) > GUE;

/** Rayon encore au sec (ou presque) sur l'îlot q */
export const rayonSec = (q, niveau) => q.r * (1 - cl((niveau - GUE) / SOMMET, 0, 1) * (1 - PLATEAU));

// ---------- murs ----------
// Une arène en plusieurs parties (rectangles et ovales qui se chevauchent) : on est dedans dès qu'on est dans l'une d'elles
const enForme = q => (q.a ? { murs: null, ovale: q } : { murs: q });
const horsPartie = (x, y, q, marge) => horsMurs(x, y, enForme(q), marge);

/** Vrai si le point est à moins de marge d'un mur, ou au-delà */
export function horsMurs(x, y, ar, marge = 0) {
  if (ar.parties) return ar.parties.every(q => horsPartie(x, y, q, marge));
  const M = ar.murs, o = ar.ovale;
  if (o) return ((x - o.x) / (o.a - marge)) ** 2 + ((y - o.y) / (o.b - marge)) ** 2 > 1;
  return x < M.x0 + marge || x > M.x1 - marge || y < M.y0 + marge || y > M.y1 - marge;
}

/** Point ramené dans la salle, à marge des murs */
export function borner(x, y, ar, marge = 0) {
  if (ar.parties) {      // dans aucune partie : le point le plus proche de l'une d'elles
    if (!horsMurs(x, y, ar, marge)) return { x, y };
    return ar.parties.map(q => borner(x, y, enForme(q), marge)).sort((p, q) => hyp(p.x - x, p.y - y) - hyp(q.x - x, q.y - y))[0];
  }
  const M = ar.murs, o = ar.ovale;
  if (!o) return { x: cl(x, M.x0 + marge, M.x1 - marge), y: cl(y, M.y0 + marge, M.y1 - marge) };
  const a = o.a - marge, b = o.b - marge;
  let u = x - o.x, v = y - o.y;
  // On glisse le long de la pente vers l'ovale : qui longe le mur n'est pas freiné ni tiré vers le centre
  for (let i = 0; i < 4; i++) {
    const f = (u / a) ** 2 + (v / b) ** 2 - 1;
    if (f <= 0) break;
    const gx = 2 * u / (a * a), gy = 2 * v / (b * b), k = f / (gx * gx + gy * gy);
    u -= gx * k; v -= gy * k;
  }
  const q = Math.max(1, hyp(u / a, v / b));
  return { x: o.x + u / q, y: o.y + v / q };
}

// ---------- vide du puits ----------
/** Vrai si ce point est au-dessus du gouffre, à plus de marge de tout appui (bord, pont ou plate-forme du milieu) */
export function surGouffre(ar, x, y, marge = 0) {
  const G = ar.gouffre; if (!G) return false;
  const dx = Math.abs(x - G.x), dy = Math.abs(y - G.y), d = hyp(dx, dy);
  return d < G.r - marge && d > G.coeur + marge && dx > G.pont + marge && dy > G.pont + marge;
}
/** Vrai si ce point est dans le cercle du gouffre, ponts compris */
export const surPont = (ar, x, y, marge = 0) => !!ar.gouffre && hyp(x - ar.gouffre.x, y - ar.gouffre.y) < ar.gouffre.r - marge;
/** Point solide le plus proche : hors du gouffre et de ces trous, à cette marge du bord. large : part de la largeur d'un pont où l'on peut se tenir */
export function surSol(x, y, ar, marge = 0, large = 0.8, trous = ar.trous) {
  const G = ar.gouffre, q = { x, y };
  if (!G) return q;
  for (let i = 0; i < 3; i++) for (const z of trous) { const dx = q.x - z.x, dy = q.y - z.y, d = hyp(dx, dy), m = z.r + marge; if (d < m) { const k = d > 0 ? m / d : 0; q.x = z.x + (k ? dx * k : m); q.y = z.y + dy * k; } }
  const dx = q.x - G.x, dy = q.y - G.y, d = hyp(dx, dy) || 1, l = G.pont * large;
  if (d >= G.r + marge || d < G.coeur * large || Math.abs(dx) <= l || Math.abs(dy) <= l) return q;
  const bord = { x: G.x + dx / d * (G.r + marge), y: G.y + dy / d * (G.r + marge) }, ponts = [{ x: G.x + cl(dx, -l, l), y: q.y }, { x: q.x, y: G.y + cl(dy, -l, l) }];
  return [bord, ...ponts].sort((a, b) => hyp(a.x - q.x, a.y - q.y) - hyp(b.x - q.x, b.y - q.y))[0];
}
/** Où marcher tout de suite pour aller de p à q sans tomber dans le gouffre : q lui-même, un bout de pont, ou un pas le long du bord */
export function longer(ar, p, q, marge = 20) {
  const G = ar.gouffre; if (!G) return q;
  const R = G.r + marge, ang = o => Math.atan2(o.y - G.y, o.x - G.x), loin = o => hyp(o.x - G.x, o.y - G.y), bouts = [0, 1, 2, 3].map(i => ({ x: G.x + Math.cos(i * Math.PI / 2) * (R + 4), y: G.y + Math.sin(i * Math.PI / 2) * (R + 4), v: i & 1 }));
  const tour = (a, b) => { const e = ang(b) - ang(a); return Math.atan2(Math.sin(e), Math.cos(e)); }, bras = o => (Math.abs(o.x - G.x) < Math.abs(o.y - G.y) ? 1 : 0), aligne = (o, v) => Math.abs(v ? o.x - G.x : o.y - G.y) < G.pont * 0.7;
  const dedansP = loin(p) < G.r - 2, dedansQ = loin(q) < G.r - 2, milieu = loin(p) < G.coeur * 0.8;
  // Depuis la plate-forme, on se place d'abord dans l'axe du pont avant de s'y engager
  const engager = (o, v) => (aligne(p, v) ? o : { x: v ? G.x : G.x + Math.sign(o.x - G.x) * G.coeur * 0.5, y: v ? G.y + Math.sign(o.y - G.y) * G.coeur * 0.5 : G.y });
  if (dedansP) {
    if (dedansQ) return loin(q) < G.coeur * 0.8 ? (milieu || aligne(p, bras(p)) ? q : engager(q, bras(p))) : milieu ? engager(q, bras(q)) : bras(p) === bras(q) ? q : G;
    const s = bouts.filter(o => milieu || o.v === bras(p)).sort((a, b) => hyp(a.x - p.x, a.y - p.y) + hyp(a.x - q.x, a.y - q.y) - hyp(b.x - p.x, b.y - p.y) - hyp(b.x - q.x, b.y - q.y))[0];
    return milieu ? engager(s, s.v) : s;
  }
  const but = dedansQ ? bouts.slice().sort((a, b) => Math.abs(tour(p, a)) * R + hyp(a.x - q.x, a.y - q.y) - Math.abs(tour(p, b)) * R - hyp(b.x - q.x, b.y - q.y))[0] : q;
  if (dedansQ && aligne(p, but.v) && Math.abs(tour(p, but)) < 0.6) return loin(q) < G.coeur || bras(q) === but.v ? q : G;
  // Le trait droit passe-t-il au-dessus du vide ?
  const dx = but.x - p.x, dy = but.y - p.y, l2 = dx * dx + dy * dy || 1, k = cl(((G.x - p.x) * dx + (G.y - p.y) * dy) / l2, 0, 1);
  if (hyp(p.x + dx * k - G.x, p.y + dy * k - G.y) > G.r + marge * 0.6) return but;
  const a = ang(p) + cl(tour(p, but), -0.35, 0.35), d = Math.max(R, Math.min(loin(p), R + 60) - 12);
  return { x: G.x + Math.cos(a) * d, y: G.y + Math.sin(a) * d };
}
/** Petites dalles fragiles, à des endroits différents pour chaque nombre tiré au début du combat (le serveur l'envoie, le navigateur refait le même tirage). l : demi-côté, a : orientation */
export const DALLE = { nombre: 12, l: 21 };
const pavages = new Map();
export function dallesDe(n) {
  if (pavages.has(n)) return pavages.get(n);
  let s = n >>> 0; const hasard = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const l = [], P7 = ARENES.puits, libre = (x, y) => y < 470 && [[TROUS_SALLE, 48], [FOYERS, 62], [COLONNES, 40], [[P7.cage], -20], [[P7.chaine], 60], [l, 90]].every(([z, m]) => z.every(o => hyp(o.x - x, o.y - y) > (o.r || 0) + m));
  for (let i = 0; i < 900 && l.length < DALLE.nombre; i++) { const a = hasard() * Math.PI * 2, d = GOUFFRE.r + 55 + Math.sqrt(hasard()) * (S7.a - GOUFFRE.r - 130), x = Math.round(S7.x + Math.cos(a) * d), y = Math.round(S7.y + Math.sin(a) * d); if (libre(x, y)) l.push({ x, y, a, l: DALLE.l }); }
  if (pavages.size > 20) pavages.clear(); pavages.set(n, l); return l;
}
/** Vrai si ce point est sur la dalle z, élargie de marge */
export const surDalle = (z, x, y, marge = 0) => { const c = Math.cos(z.a), s = Math.sin(z.a), dx = x - z.x, dy = y - z.y; return Math.abs(dx * c + dy * s) < z.l + marge && Math.abs(dy * c - dx * s) < z.l + marge; };

function repousser(e, ronds) {
  for (const q of ronds) {
    const dx = e.x - q.x, dy = e.y - q.y, d = hyp(dx, dy), m = q.r + e.r;
    if (d < m && d > 0) { e.x = q.x + dx / d * m; e.y = q.y + dy / d * m; }
  }
}

export function collision(e, ar = ARENES.arene_ep1) {
  repousser(e, ar.piliers);
  const q = borner(e.x, e.y, ar, e.r);
  e.x = q.x; e.y = q.y;
}

/** Comme collision, fosses comprises : là où un joueur peut se tenir */
export function degager(e, ar) { collision(e, ar); if (ar.fosses) repousser(e, ar.fosses); }

export function dansPilier(x, y, ar = ARENES.arene_ep1) {
  for (const q of ar.piliers) if (hyp(x - q.x, y - q.y) < q.r) return true;
  return false;
}

/** Vrai si aucun obstacle ne coupe la ligne droite entre deux points (chaîne d'éclairs du mage). */
export function vueLibre(x0, y0, x1, y1, ar = ARENES.arene_ep1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  return ar.piliers.every(q => {
    const k = cl(((q.x - x0) * dx + (q.y - y0) * dy) / l2, 0, 1);
    return hyp(x0 + dx * k - q.x, y0 + dy * k - q.y) >= q.r;
  });
}

// Distance jusqu'au mur ovale pour un corps de rayon r
function bordOvale(x, y, c, s, r, o) {
  const a = o.a - r, b = o.b - r, u = (x - o.x) / a, v = (y - o.y) / b, du = c / a, dv = s / b;
  const A2 = du * du + dv * dv, B2 = u * du + v * dv, D = B2 * B2 - A2 * (u * u + v * v - 1);
  return D < 0 ? 0 : (Math.sqrt(D) - B2) / A2;
}

/** Distance qu'un corps de rayon r peut parcourir en ligne droite avant de toucher un mur ou un pilier (charges du Gardien et du centaure). */
export function distanceLibre(x, y, ang, r, ar = ARENES.arene_ep1) {
  const c = Math.cos(ang), s = Math.sin(ang), M = ar.murs, bord = (p, v, a, b) => (v > 1e-9 ? (b - r - p) / v : v < -1e-9 ? (a + r - p) / v : 1e9);
  let l = 0;
  if (ar.parties) while (l < 2000 && !horsMurs(x + c * (l + 4), y + s * (l + 4), ar, r)) l += 4;
  else l = ar.ovale ? bordOvale(x, y, c, s, r, ar.ovale) : Math.min(bord(x, c, M.x0, M.x1), bord(y, s, M.y0, M.y1));
  for (const q of ar.piliers) {
    const dx = q.x - x, dy = q.y - y, face = dx * c + dy * s, cote = dx * s - dy * c, m = q.r + r;
    if (face > 0 && Math.abs(cote) < m) l = Math.min(l, face - Math.sqrt(m * m - cote * cote));
  }
  return Math.max(0, l);
}

/**
 * Téléportation du mage dans la direction (dx, dy), de longueur 1 : elle franchit piliers, fosses et monstres, mais arrive
 * toujours sur un sol libre. On part du point le plus loin (ramené contre les murs) et on se rapproche s'il est pris.
 */
export function teleporter(p, dx, dy, distance, ar = ARENES.arene_ep1) {
  for (let d = distance; d > 0; d -= 5) {
    const { x, y } = borner(p.x + dx * d, p.y + dy * d, ar, p.r);
    if ([...ar.piliers, ...(ar.fosses || [])].some(q => hyp(x - q.x, y - q.y) < q.r + p.r) || ar.trous?.some(q => hyp(x - q.x, y - q.y) < q.r + 4) || surGouffre(ar, x, y, -8)) continue;
    p.x = x; p.y = y;
    return;
  }
}

/** Lance la charge du barbare dans la direction visée (serveur et prédiction client). Faux si elle est impossible. */
export function demarrerCharge(p, aim, duree, vitesse) {
  if (p.roll > 0 || p.charge > 0 || p.imm > 0 || p.etourdi > 0) return false;
  p.charge = duree; p.chargeV = vitesse; p.rx = Math.cos(aim); p.ry = Math.sin(aim);
  return true;
}

/**
 * Applique une entrée (une période de 1/30 s) au joueur : roulade ou téléportation, marche, recul, collisions,
 * récupération de la ressource. Même code sur le serveur (autorité) et le client (prédiction).
 * p : {x,y,r,roll,rollCd,charge,chargeV,rx,ry,kx,ky,res,resD,lent,lentK,imm,eau,eauK}  e : {mx,my,aim,roll}  s : stats calculées du joueur
 * lent : temps de ralentissement restant (lentK : facteur de vitesse) ; imm : temps d'immobilisation restant
 * (englué dans une toile ou agrippé : ni marche ni roulade, mais on peut encore viser et tirer).
 * etourdi : temps d'étourdissement restant (fin de l'hydromel enragé du barbare) : il ne peut plus rien faire.
 * eau : niveau de l'eau dans la crypte (eauK : facteur de vitesse dedans) ; elle ralentit la marche, pas l'esquive ni la charge.
 * s.teleport > 0 (mage) : la roulade est un saut instantané de cette distance ; p.roll compte alors le court instant
 * d'invincibilité à l'arrivée, pendant lequel il peut marcher.
 * lien : { x, y, l }, chaîne de l'exécution : il ne peut pas s'éloigner de plus de l du point (x, y).
 * La charge au bouclier du paladin est une roulade comme une autre ici : seul le serveur décide de ce qu'elle pare.
 */
export function bougerJoueur(p, e, dt, s, ar = ARENES.arene_ep1) {
  const englue = p.imm > 0 || p.etourdi > 0;
  let mx = englue ? 0 : e.mx || 0, my = englue ? 0 : e.my || 0;
  const l = hyp(mx, my);
  if (l > 0) { mx /= l; my /= l; }
  // Toile et eau en même temps : seul le ralentissement le plus fort compte
  const lent = Math.min(p.lent > 0 ? p.lentK || 0.6 : 1, p.eau > 0 && dansEau(p.x, p.y, p.eau, ar) ? p.eauK : 1);
  if (p.rollCd > 0) p.rollCd -= dt;
  if (p.charge > 0) {          // charge du barbare : ligne droite, ni marche ni roulade
    p.charge -= dt;
    p.x += p.rx * p.chargeV * dt; p.y += p.ry * p.chargeV * dt;
  } else if (p.roll > 0 && !s.teleport) {
    p.roll -= dt;
    p.x += p.rx * s.rouladeVitesse * dt; p.y += p.ry * s.rouladeVitesse * dt;
  } else if (e.roll && !englue && !(p.roll > 0) && p.res >= s.rouladeCout && !(p.rollCd > 0)) {
    p.roll = s.rouladeDuree; p.rollCd = s.rouladeRecharge || 0;
    if (s.rouladeCout > 0) { p.res -= s.rouladeCout; p.resD = 0.7; }
    p.rx = l ? mx : Math.cos(e.aim); p.ry = l ? my : Math.sin(e.aim);
    p.evRoll = 1;
    if (s.teleport) teleporter(p, p.rx, p.ry, s.teleport, ar);
  } else {
    if (p.roll > 0) p.roll -= dt;
    p.x += mx * s.vitesse * lent * dt; p.y += my * s.vitesse * lent * dt;
  }
  p.mv = l > 0 ? 1 : 0;
  p.x += p.kx * dt; p.y += p.ky * dt;
  const amort = Math.pow(0.002, dt); p.kx *= amort; p.ky *= amort;
  if (Math.abs(p.kx) < 1) p.kx = 0;
  if (Math.abs(p.ky) < 1) p.ky = 0;
  if (p.lien) { const dx = p.x - p.lien.x, dy = p.y - p.lien.y, d = hyp(dx, dy); if (d > p.lien.l) { p.x = p.lien.x + dx / d * p.lien.l; p.y = p.lien.y + dy / d * p.lien.l; } }
  degager(p, ar);
  p.resD -= dt;
  // À l'arrêt (aucune touche de déplacement, pas de roulade), la ressource remonte plus vite
  const regen = s.regenRessource * (l === 0 && p.roll <= 0 ? s.regenImmobile || 1 : 1);
  if (p.resD <= 0) p.res = Math.min(s.ressourceMax, p.res + regen * dt);
}
