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

export const TICK = 30;          // ticks serveur par seconde
export const DT = 1 / TICK;

export const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
export const hyp = Math.hypot;

export function collision(e) {
  for (const q of PILIERS) {
    const dx = e.x - q.x, dy = e.y - q.y, d = hyp(dx, dy), m = q.r + e.r;
    if (d < m && d > 0) { e.x = q.x + dx / d * m; e.y = q.y + dy / d * m; }
  }
  e.x = cl(e.x, A.x0 + e.r, A.x1 - e.r);
  e.y = cl(e.y, A.y0 + e.r, A.y1 - e.r);
}

export function dansPilier(x, y) {
  for (const q of PILIERS) if (hyp(x - q.x, y - q.y) < q.r) return true;
  return false;
}

/**
 * Applique une entrée (une période de 1/30 s) au joueur : roulade, marche, recul, collisions,
 * récupération de la ressource. Même code sur le serveur (autorité) et le client (prédiction).
 * p : {x,y,r,roll,rx,ry,kx,ky,res,resD,lent}  e : {mx,my,aim,roll}  s : stats calculées du joueur
 */
export function bougerJoueur(p, e, dt, s) {
  let mx = e.mx || 0, my = e.my || 0;
  const l = hyp(mx, my);
  if (l > 0) { mx /= l; my /= l; }
  const lent = p.lent > 0 ? 0.6 : 1;
  if (p.roll > 0) {
    p.roll -= dt;
    p.x += p.rx * s.rouladeVitesse * dt; p.y += p.ry * s.rouladeVitesse * dt;
  } else if (e.roll && p.res >= s.rouladeCout) {
    p.roll = s.rouladeDuree; p.res -= s.rouladeCout; p.resD = 0.7;
    p.rx = l ? mx : Math.cos(e.aim); p.ry = l ? my : Math.sin(e.aim);
    p.evRoll = 1;
  } else {
    p.x += mx * s.vitesse * lent * dt; p.y += my * s.vitesse * lent * dt;
  }
  p.mv = l > 0 ? 1 : 0;
  p.x += p.kx * dt; p.y += p.ky * dt;
  const amort = Math.pow(0.002, dt); p.kx *= amort; p.ky *= amort;
  if (Math.abs(p.kx) < 1) p.kx = 0;
  if (Math.abs(p.ky) < 1) p.ky = 0;
  collision(p);
  p.resD -= dt;
  // À l'arrêt (aucune touche de déplacement, pas de roulade), la ressource remonte plus vite
  const regen = s.regenRessource * (l === 0 && p.roll <= 0 ? s.regenImmobile || 1 : 1);
  if (p.resD <= 0) p.res = Math.min(s.ressourceMax, p.res + regen * dt);
}
