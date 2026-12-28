// Atelier : calcule les bruitages en tâche de fond (Web Worker), pour que le jeu reste fluide. sons.js lui envoie la liste des groupes
// de recettes voulus, dans l'ordre où il en a besoin ; il renvoie chaque son dès qu'il est prêt.

import { hasard, finir, salle } from './synthese.js';
import { BRUITAGES, SALLES } from './bruitages.js';

const faits = new Set();
let ordre = [], occupe = false;

// Prochain son à calculer : l'écho du lieu, puis une variante de chaque son avant les suivantes
function prochain() {
  for (const g of ordre) {
    if (SALLES[g] && !faits.has('salle ' + g)) return { salle: g };
    for (let i = 0; i < 8; i++) for (const nom in BRUITAGES[g]) if (i < BRUITAGES[g][nom].n && !faits.has(nom + ' ' + i)) return { nom, i, ...BRUITAGES[g][nom] };
  }
  return null;
}
// La même variante donne toujours le même son : sa graine vient de son nom
const graine = (nom, i) => [...nom].reduce((v, c) => Math.imul(v ^ c.charCodeAt(0), 16777619), 2166136261 + i * 7919);

function travailler() {
  const p = prochain();
  occupe = !!p;
  if (!p) return postMessage({ fini: [...ordre] });
  let m;
  if (p.salle) { faits.add('salle ' + p.salle); m = { salle: p.salle, voies: salle(hasard(graine(p.salle, 0)), SALLES[p.salle]) }; } else {
    faits.add(p.nom + ' ' + p.i);
    try { m = { nom: p.nom, groupe: p.groupe, boucle: !!p.boucle, fort: !!p.fort, voies: finir(p.f(hasard(graine(p.nom, p.i)), p.i), p.boucle) }; } catch (e) { console.warn(`Bruitage « ${p.nom} » : ${e.message}`); }
  }
  if (m) postMessage(m, m.voies.map(v => v.buffer));
  setTimeout(travailler, 0);      // laisse passer une nouvelle demande entre deux sons
}
onmessage = e => { ordre = e.data.groupes; if (!occupe) { occupe = true; travailler(); } };
