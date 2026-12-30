// Le noir du puits (niveau 7) : tout ce qui est dessiné s'efface en dehors des sources de lumière, joueur local compris.
// À charger avant de créer la moindre matière : le calcul est glissé dans le brouillard de three.js, que toutes les matières contiennent.
// Aux autres niveaux, l'interrupteur est coupé et rien ne change.
//
// Une matière qui brille d'elle-même (flammes, braises, projectiles de feu) reste visible partout : luisant(matière).

import * as T3 from 'three';

const MAX = 28;      // sources à la fois
// Lignes 0 à 2 : position de la caméra (pour retrouver un point du monde). Ligne 3 : interrupteur, nombre de sources. Ensuite : x, z, rayon, force
const D = new Float32Array((4 + MAX) * 4);
const U = `uniform vec4 uNoir[${4 + MAX}];\nvarying vec3 vNoir;\n`;
const C = T3.ShaderChunk;
C.fog_pars_vertex += '\n' + U;
C.fog_vertex += '\nvNoir = vec3(dot(uNoir[0], mvPosition), dot(uNoir[1], mvPosition), dot(uNoir[2], mvPosition));\n';
C.fog_pars_fragment += '\n' + U;
C.fog_fragment += `
#ifndef LUISANT
if (uNoir[3].x > 0.5) {
  float cache = 1.0;
  for (int i = 0; i < ${MAX}; i++) {
    if (float(i) >= uNoir[3].y) break;
    vec4 s = uNoir[4 + i];
    float d = length(vec3(vNoir.x - s.x, (vNoir.y - 1.1) * 0.55, vNoir.z - s.y)) / s.z;
    cache *= 1.0 - s.w * (1.0 - smoothstep(0.55, 1.0, d));
  }
  gl_FragColor *= 1.0 - cache;
}
#endif
`;
for (const s of Object.values(T3.ShaderLib)) s.uniforms.uNoir = { value: D };

let n = 0;
export const noir = {
  /** Au début de chaque image. actif : vrai dans le puits */
  debut(actif) { D[12] = actif ? 1 : 0; n = 0; },
  /** Une source : (x, z) et rayon dans les unités de la scène, force de 0 à 1 */
  source(x, z, rayon, force = 1) {
    if (n >= MAX || !(rayon > 0.05) || !(force > 0.01)) return;
    D.set([x, z, rayon, Math.min(1, force)], 16 + n * 4); n++;
  },
  /** Juste avant de dessiner */
  fin(cam) { cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) D[l * 4 + c] = e[c * 4 + l]; D[13] = n; },
  /** Clarté d'un point du sol, de 0 à 1 (1 partout quand le noir est coupé) */
  clarte(x, z) {
    if (!D[12]) return 1;
    let cache = 1;
    for (let i = 0; i < n; i++) { const k = 16 + i * 4, d = Math.min(1, Math.max(0, (Math.hypot(x - D[k], z - D[k + 1]) / D[k + 2] - 0.55) / 0.45)); cache *= 1 - D[k + 3] * (1 - d * d * (3 - 2 * d)); }
    return 1 - cache;
  },
};
export function luisant(m) { m.defines = { ...m.defines, LUISANT: '' }; return m; }
