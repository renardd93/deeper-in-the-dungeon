// Banc d'essai de performances (/?banc) : l'arène et un archer, avec des squelettes et des Gardiens
// ajoutés de plus en plus vite. Tout est simulé dans le navigateur (pas de serveur) : on mesure le rendu seul.
// Montée automatique : chaque palier est mesuré quelques secondes, et on s'arrête sous 15 FPS.

import { A, PILIERS, collision } from '/shared/arene.js';

// Paliers de la montée automatique : [squelettes, Gardiens]
export const PALIERS = [[0, 0], [10, 1], [25, 1], [50, 2], [75, 3], [100, 4], [150, 6], [200, 8], [300, 12], [400, 16]];
const CHAUFFE = 1.5, MESURE = 4;
// ?seuil=0 pour aller jusqu'au dernier palier quels que soient les FPS
const SEUIL_FPS = Number(new URLSearchParams(location.search).get('seuil') ?? 15);

const rnd = (a, b) => a + Math.random() * (b - a);
function pointLibre() {
  for (;;) {
    const x = rnd(A.x0 + 30, A.x1 - 30), y = rnd(A.y0 + 30, A.y1 - 30);
    if (PILIERS.every(q => Math.hypot(x - q.x, y - q.y) > q.r + 30)) return { x, y };
  }
}

export function creerBanc({ panneau, compteur, infos }) {
  const archer = { id: 'banc', x: 480, y: 280, a: 0, e: 'ok', ro: 0, rx: 0, ry: 0, mv: 0, hp: 100, hm: 100 };
  const sq = [], gd = [];
  let nid = 1, auto = null;
  const resultats = [];

  function ajouter(liste, n, rayon, vitesse) {
    for (let i = 0; i < n; i++) {
      const p = pointLibre(), c = pointLibre();
      liste.push({ id: nid++, x: p.x, y: p.y, f: 0, at: 0, hu: 0, le: 0, r: rayon, v: vitesse, cx: c.x, cy: c.y, cd: rnd(1, 4) });
    }
  }
  const ajouterSq = n => ajouter(sq, n, 12, 55);
  const ajouterGd = n => ajouter(gd, n, 30, 40);
  function fixer(s, g) {
    if (sq.length > s) sq.length = s; else ajouterSq(s - sq.length);
    if (gd.length > g) gd.length = g; else ajouterGd(g - gd.length);
  }

  // Déplacement simple : chacun marche vers un point au hasard, puis en choisit un autre
  function bouger(liste, dt) {
    for (const m of liste) {
      const dx = m.cx - m.x, dy = m.cy - m.y, d = Math.hypot(dx, dy);
      if (d < 10) { const c = pointLibre(); m.cx = c.x; m.cy = c.y; continue; }
      m.f = Math.atan2(dy, dx); m.x += dx / d * m.v * dt; m.y += dy / d * m.v * dt; collision(m);
      m.cd -= dt; m.at = Math.max(0, m.at - dt);
      if (m.cd <= 0) { m.cd = rnd(2, 5); m.at = 0.25; }
    }
  }

  // ---------- montée automatique ----------
  let mesure = null;
  const arreter = compteur.ecouter((ms, cpuMs, inf) => {
    if (!auto || !mesure) return;
    mesure.t += ms / 1000;
    if (mesure.t < CHAUFFE) return;
    mesure.ms.push(ms); mesure.cpu.push(cpuMs); mesure.inf = inf;
    if (mesure.t < CHAUFFE + MESURE) return;
    const tri = mesure.ms.slice().sort((a, b) => a - b), moy = tri.reduce((a, b) => a + b, 0) / tri.length;
    const r = {
      squelettes: sq.length, gardiens: gd.length, fps: Math.round(1000 / moy * 10) / 10, ms: Math.round(moy * 10) / 10,
      p95: Math.round(tri[Math.floor(tri.length * 0.95)] * 10) / 10,
      js: Math.round(mesure.cpu.reduce((a, b) => a + b, 0) / mesure.cpu.length * 10) / 10,
      appels: inf?.appels ?? 0, triangles: inf?.triangles ?? 0,
    };
    resultats.push(r); majTableau();
    auto.i++;
    if (r.fps < SEUIL_FPS || auto.i >= PALIERS.length) { auto = null; mesure = null; majBoutons(); return; }
    fixer(...PALIERS[auto.i]); mesure = { t: 0, ms: [], cpu: [] };
  });

  function lancerAuto() {
    resultats.length = 0; majTableau();
    auto = { i: 0 }; fixer(...PALIERS[0]); mesure = { t: 0, ms: [], cpu: [] }; majBoutons();
  }

  // ---------- interface ----------
  panneau.innerHTML = `
    <h2>Banc d'essai</h2>
    <p class="info" id="b-compte"></p>
    <div class="ligne"><button id="b-sq">+10 squelettes</button><button id="b-gd">+1 Gardien</button></div>
    <div class="ligne"><button id="b-auto" class="principal">Montée automatique</button><button id="b-vider">Vider</button></div>
    <table id="b-res"><thead><tr><th>Squel.</th><th>Gard.</th><th>FPS</th><th>ms</th><th>95 %</th><th>JS ms</th><th>Appels</th></tr></thead><tbody></tbody></table>
    <a class="lien" href="/">Retour au jeu</a>`;
  const q = s => panneau.querySelector(s);
  q('#b-sq').onclick = () => ajouterSq(10);
  q('#b-gd').onclick = () => ajouterGd(1);
  q('#b-vider').onclick = () => { auto = null; fixer(0, 0); majBoutons(); };
  q('#b-auto').onclick = () => (auto ? (auto = null, majBoutons()) : lancerAuto());
  function majBoutons() { q('#b-auto').textContent = auto ? 'Arrêter la montée' : 'Montée automatique'; for (const b of ['#b-sq', '#b-gd']) q(b).disabled = !!auto; }
  function majTableau() {
    q('#b-res tbody').innerHTML = resultats.map(r => `<tr class="${r.fps >= 50 ? 'bon' : r.fps >= 30 ? 'moyen' : 'mauvais'}"><td>${r.squelettes}</td><td>${r.gardiens}</td><td>${r.fps}</td><td>${r.ms}</td><td>${r.p95}</td><td>${r.js}</td><td>${r.appels}</td></tr>`).join('');
  }
  if (new URLSearchParams(location.search).get('banc') === 'auto') setTimeout(lancerAuto, 500);

  let t = 0;
  function etat(dt) {
    t += dt;
    archer.a = t * 0.6;
    bouger(sq, dt); bouger(gd, dt);
    q('#b-compte').textContent = `${sq.length} squelettes · ${gd.length} Gardien${gd.length > 1 ? 's' : ''}` + (auto ? ` · palier ${auto.i + 1}/${PALIERS.length}` : '');
    return { j: [archer], m: sq, b: null, bs: gd, f: [], z: [] };
  }

  return { etat, resultats, lancerAuto, enCours: () => !!auto, fixer, arreter };
}
