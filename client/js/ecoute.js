// Page d'écoute (/?sons) : un bouton par bruitage, rangés par boss. Le nom affiché est celui à modifier dans data/sons.json.

import { BRUITAGES } from './bruitages.js';
import { reglageSon } from './sons.js';

const TITRES = { gardien: 'Niveau 1 : le Gardien', matriarche: 'Niveau 2 : la Matriarche', pieuvre: "Niveau 3 : l'Engloutisseuse", centaure: 'Niveau 4 : le centaure', archiviste: "Niveau 5 : l'Archiviste", jumeaux: 'Niveau 6 : les jumeaux du bourreau', rampant: 'Niveau 7 : le Rampant', mangeur: "Niveau 8 : le Mangeur d'astres", commun: 'Personnages, pouvoirs et menus' };

export function creerEcoute(el, sons) {
  const carte = document.createElement('div'); carte.className = 'carte'; el.append(carte);
  const ajouter = (type, texte, cls = '', dans = carte) => { const x = document.createElement(type); x.textContent = texte; x.className = cls; dans.append(x); return x; };
  ajouter('h2', 'Écouter les sons');
  ajouter('p', "Clique sur un son pour l'entendre. Ceux marqués d'un ↻ tournent en boucle : un second clic les arrête. Pour en changer le volume, modifie son nom dans data/sons.json puis recharge la page.", 'info');
  reglageSon(ajouter('div', '', 'son'), sons);
  const boutons = new Map(), boucles = new Set();
  for (const g in TITRES) {
    ajouter('h3', TITRES[g]);
    const liste = ajouter('div', '', 'liste');
    for (const [nom, r] of Object.entries(BRUITAGES[g])) {
      const b = ajouter('button', nom.replaceAll('_', ' ') + (r.boucle ? ' ↻' : ''), '', liste); b.type = 'button'; b.title = nom; b.disabled = true; boutons.set(nom, b);
      b.onclick = () => {
        if (!r.boucle) return sons.jouer(nom, { max: 3 });
        if (!boucles.delete(nom)) boucles.add(nom);
        b.classList.toggle('joue', boucles.has(nom));
      };
    }
  }
  const a = ajouter('a', "Retour à l'accueil", 'lien'); a.href = '/';
  sons.preparer(...Object.keys(TITRES));
  // Les boucles demandées sont tenues image après image, et les boutons s'activent quand leur son est calculé
  const maj = () => {
    for (const nom of boucles) sons.tenir(nom, 'ecoute ' + nom);
    for (const [nom, b] of boutons) if (sons.banque.has(nom)) { b.disabled = false; boutons.delete(nom); }
    requestAnimationFrame(maj);
  };
  maj();
}
