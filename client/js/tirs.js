// Les tirs du niveau 8 vus du navigateur. Le serveur n'envoie que les nouveautés (server/astres.js) ; entre deux, chacun file tout droit et se calcule ici.
// On les montre à l'instant où le serveur comparera la position du joueur à la leur, et non avec le retard du reste de la scène : ce que l'on voit est ce qui touche.

import { ARENES, TIRS } from '/shared/arene.js';

const O = ARENES.observatoire, BORD = O.ovale.a + O.ciel;
export class Tirs {
  constructor() { this.l = new Map(); this.h = 0; this.perdus = []; }      // perdus : tirs qui viennent de disparaître en vol { x, y, k }, pour leur étincelle
  vider() { this.l.clear(); this.perdus.length = 0; }
  /** ax : nouveautés reçues dans l'état de l'instant h */
  recevoir(ax, h) {
    if (!ax) return;      // rien de neuf
    const garde = ax.c ? new Set() : null;
    for (const [id, x, y, vx, vy, k] of ax.l) {
      const s = this.l.get(id); garde?.add(id);
      if (!s) { this.l.set(id, { x, y, vx, vy, k, h, ex: 0, ey: 0, ne: this.h }); continue; }
      const t = this.h; s.ex += s.x + s.vx * (t - s.h) - x - vx * (t - h); s.ey += s.y + s.vy * (t - s.h) - y - vy * (t - h);      // la correction est lissée
      if (Math.hypot(s.ex, s.ey) > 60) s.ex = s.ey = 0;
      Object.assign(s, { x, y, vx, vy, k, h });
    }
    for (const id of ax.x || []) { const s = this.l.get(id); if (s) { if (this.perdus.length < 24) this.perdus.push({ x: s.x + s.vx * (this.h - s.h), y: s.y + s.vy * (this.h - s.h), k: s.k }); this.l.delete(id); } }
    if (garde) for (const id of this.l.keys()) if (!garde.has(id)) this.l.delete(id);
  }
  /** Avance jusqu'à l'instant h du serveur. @returns la liste des tirs, chacun avec sa position affichée (px, py), son rayon r et son âge */
  avancer(h, dt) {
    this.h = h; const f = Math.exp(-dt * 14), l = [];
    for (const [id, s] of this.l) {
      const t = h - s.h; s.ex *= f; s.ey *= f;
      s.px = s.x + s.vx * t + s.ex; s.py = s.y + s.vy * t + s.ey; s.age = h - s.ne; s.r = TIRS.rayon[s.k];
      if (Math.hypot(s.px - O.ovale.x, s.py - O.ovale.y) > BORD) { this.l.delete(id); continue; }
      l.push(s);
    }
    return l;
  }
}
