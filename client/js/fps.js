// Compteur d'images par seconde en temps réel (coin haut droit).
// Affiche les FPS moyens sur la dernière demi-seconde, le temps moyen d'une image, la pire image,
// et le coût du rendu (appels de dessin, triangles). F2 masque/affiche le compteur.

const CLE = 'deeper-fps';

export function creerCompteur(el) {
  let visible = localStorage.getItem(CLE) !== '0';
  el.hidden = !visible;
  addEventListener('keydown', e => {
    if (e.code !== 'F2') return;
    e.preventDefault(); visible = !visible; el.hidden = !visible; localStorage.setItem(CLE, visible ? '1' : '0');
  });

  let n = 0, somme = 0, pire = 0, cpu = 0, debut = performance.now(), dernier = null;
  const ecouteurs = new Set();
  let derniereMesure = { fps: 0, ms: 0, pire: 0, cpu: 0 };

  /** Appelé une fois par image. `ms` = durée depuis l'image précédente, `cpuMs` = temps JS passé à préparer l'image. */
  function image(now, cpuMs, infos) {
    if (dernier !== null) {
      const ms = now - dernier;
      n++; somme += ms; pire = Math.max(pire, ms); cpu += cpuMs;
      for (const f of ecouteurs) f(ms, cpuMs, infos);
    }
    dernier = now;
    if (now - debut < 500 || !n) return;
    derniereMesure = { fps: n * 1000 / (now - debut), ms: somme / n, pire, cpu: cpu / n };
    if (visible) {
      const f = Math.round(derniereMesure.fps);
      el.className = f >= 50 ? 'bon' : f >= 30 ? 'moyen' : 'mauvais';
      el.textContent = `${f} FPS · ${derniereMesure.ms.toFixed(1)} ms (pire ${pire.toFixed(0)} ms) · JS ${derniereMesure.cpu.toFixed(1)} ms`
        + (infos ? `\n${infos.appels} appels de dessin · ${(infos.triangles / 1000).toFixed(0)} k triangles` : '');
    }
    n = 0; somme = 0; pire = 0; cpu = 0; debut = now;
  }
  // Après un onglet en arrière-plan, on ne compte pas la longue pause comme une image lente
  document.addEventListener('visibilitychange', () => { dernier = null; debut = performance.now(); n = 0; somme = 0; pire = 0; cpu = 0; });

  return { image, ecouter: f => { ecouteurs.add(f); return () => ecouteurs.delete(f); }, mesure: () => derniereMesure };
}
