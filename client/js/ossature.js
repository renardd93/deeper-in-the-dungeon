// Outils communs aux personnages construits en code (barbare.js, mage.js) : os rigides, animations écrites pose par
// pose, puis assemblage en un modèle animé.
//
// Repère des modèles : ils regardent +Z, leur gauche est +X, Y vers le haut, le sol est à y = 0. Tous les os ont une
// orientation nulle au repos : une rotation d'os se lit donc directement dans ce repère.

import * as T3 from 'three';

export const X = 'x', Y = 'y', Z = 'z';
const AXES = { x: new T3.Vector3(1, 0, 0), y: new T3.Vector3(0, 1, 0), z: new T3.Vector3(0, 0, 1) };
const _q = new T3.Quaternion();
export const rad = d => d * Math.PI / 180;
export const lisse = t => t * t * (3 - 2 * t);
export const suite = (n, f) => Array.from({ length: n + 1 }, (_, i) => [i / n, f(i / n)]);
/** Images d'une boucle : f(sinus, cosinus, phase) */
export const boucle = f => suite(12, t => f(Math.sin(t * 2 * Math.PI), Math.cos(t * 2 * Math.PI), t * 2 * Math.PI));

/** @param OS { nom : [parent, position de l'articulation au repos] }, parents d'abord */
export function ossature(OS) {
  const NOMS = Object.keys(OS), NUM = Object.fromEntries(NOMS.map((n, i) => [n, i]));
  const decalage = n => { const [parent, p] = OS[n], q = parent ? OS[parent][1] : [0, 0, 0]; return [p[0] - q[0], p[1] - q[1], p[2] - q[2]]; };

  /** pose : { os: [[axe, degrés], …] (appliqués dans l'ordre), '+os': [x, y, z] (déplacement) } */
  function clip(nom, duree, images) {
    const temps = images.map(i => i[0] * duree), rot = {}, pos = {}, pistes = [];
    for (const n of NOMS) rot[n] = [];
    for (const n of ['root', 'hips']) pos[n] = [];
    for (const [, pose] of images) {
      for (const n of NOMS) {
        const q = new T3.Quaternion();
        for (const [axe, deg] of pose[n] || []) q.premultiply(_q.setFromAxisAngle(AXES[axe], rad(deg)));
        const v = rot[n], k = v.length - 4;
        if (k >= 0 && v[k] * q.x + v[k + 1] * q.y + v[k + 2] * q.z + v[k + 3] * q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        v.push(q.x, q.y, q.z, q.w);
      }
      for (const n of ['root', 'hips']) { const p = decalage(n), d = pose['+' + n] || [0, 0, 0]; pos[n].push(p[0] + d[0], p[1] + d[1], p[2] + d[2]); }
    }
    for (const n of NOMS) pistes.push(new T3.QuaternionKeyframeTrack(n + '.quaternion', temps, rot[n]));
    for (const n of ['root', 'hips']) pistes.push(new T3.VectorKeyframeTrack(n + '.position', temps, pos[n]));
    return new T3.AnimationClip(nom, duree, pistes);
  }

  /** Nouveau personnage : { modele (à placer dans la scène), matiere, os (par nom) }. La géométrie est partagée. */
  function assembler(geometrie) {
    const os = NOMS.map(n => { const b = new T3.Bone(); b.name = n; b.position.set(...decalage(n)); return b; });
    NOMS.forEach((n, i) => { const p = OS[n][0]; if (p) os[NUM[p]].add(os[i]); });
    const matiere = new T3.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, metalness: 0, side: T3.DoubleSide, skinning: true });
    matiere.color.setScalar(1.55);
    const modele = new T3.SkinnedMesh(geometrie, matiere);
    modele.castShadow = modele.receiveShadow = true; modele.frustumCulled = false;
    modele.add(os[0]);
    modele.bind(new T3.Skeleton(os, NOMS.map(n => new T3.Matrix4().setPosition(...OS[n][1].map(v => -v)))), new T3.Matrix4());
    return { modele, matiere, os: Object.fromEntries(NOMS.map((n, i) => [n, os[i]])) };
  }
  return { NUM, clip, assembler };
}
