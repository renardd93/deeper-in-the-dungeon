# Deeper in the dungeon

Hack'n'slash coopératif (1 à 4 joueurs), difficile, médiéval fantastique, 3D low-poly vue du dessus.
Serveur Node.js autoritaire + client Three.js. MVP : l'archer, épisode 1 (la salle du Gardien).

## Lancer en local

```bash
npm install
npm start            # http://localhost:3000
```

Ouvre la page, choisis un nom, **Créer un salon**, puis envoie le lien (ou le code à 5 caractères) à tes amis.
Pour tester seul à plusieurs, ouvre un 2e onglet (ou une fenêtre privée) sur le lien du salon.

## Commandes

| Action | Touche |
| --- | --- |
| Se déplacer | Z Q S D (ou flèches) |
| Viser / tirer | souris / clic gauche (on peut tirer en marchant) |
| Roulade (invincible) | Espace |
| Pouvoirs 1 à 4 | clic droit ou A, E, R, C (AZERTY ; touches physiques Q, E, R, C en QWERTY) |
| Consommables | 1 à 9 (une fois par épisode chacun) |
| Relever un allié à terre | maintenir F à côté de lui |
| Menu (reprendre / quitter la partie) | Échap (la partie continue pendant le menu) |

Le tir ami est actif (dégâts réduits de moitié).

## Déroulé d'un épisode

1. **Level up** : chaque joueur choisit 1 récompense parmi 4 (équipement, consommable ou augmentation : pouvoir, amélioration, talent, passif), avec une relance.
2. **Vague** : des squelettes surgissent des herses.
3. **Boss** : le Gardien (PV adaptés au nombre de joueurs), avec des squelettes en renfort.
4. **Victoire** → épisode suivant (nouveau level up). **Tout le groupe à terre** → on recommence l'épisode.

Un joueur à terre saigne 25 s : un allié peut le relever en restant à côté avec F.

## Architecture

```
server/index.js     HTTP (fichiers statiques, /sante) + WebSocket /ws
server/salons.js    salons, codes d'invitation, reconnexion, boucle à 30 ticks/s, diffusion de l'état
server/partie.js    simulation autoritaire : joueurs, flèches, pouvoirs, squelettes, Gardien, phases
shared/arene.js     géométrie de l'arène + déplacement du joueur (même code serveur et client)
shared/stats.js     calcul des stats et pouvoirs à partir du JSON et des choix de level up
data/*.json         stats des persos, pouvoirs, épisodes et monstres, objets de level up
client/             page, rendu Three.js (r128), prédiction + interpolation, HUD
client/modeles/     modèles GLB (archer, squelette, gardien, arène) générés avec Blender
```

- **Réseau** : le client envoie ses entrées 30 fois par seconde ; le serveur les applique et renvoie l'état à chaque tick.
  Le joueur local est **prédit** (il bouge sans attendre le serveur, puis se recale) ; les autres entités sont **interpolées** avec 100 ms de retard.
- **Progression** : le profil (niveau, récompenses, épisode atteint) est sauvegardé dans le navigateur (`localStorage`) et renvoyé au serveur à chaque connexion.
- **Équilibrage** : tout se règle dans `data/*.json` sans toucher au code.

## Tests

```bash
npm test                              # simulation + partie réseau à 2 joueurs
node outils/essai-navigateur.mjs      # 2 navigateurs headless (Chrome requis), captures dans /tmp/shots
node outils/essai-performances.mjs    # banc d'essai du rendu (squelettes + Gardiens de plus en plus nombreux)
node outils/charge-serveur.mjs       # coût de la simulation serveur selon le nombre de squelettes
```

## Déploiement Render

Le fichier `render.yaml` décrit le service : sur Render, **New → Blueprint**, choisis ce dépôt.
Render fournit `PORT` et le HTTPS ; le client se connecte en `wss://` automatiquement.
En offre gratuite, le service s'endort après 15 min sans visite (premier chargement lent).

## Performances

- Compteur FPS en haut à droite (FPS, temps moyen et pire image, temps JS, appels de dessin, triangles). <kbd>F2</kbd> le masque.
- Banc d'essai : ouvrir `/?banc` (lien sur l'accueil). Boutons +10 squelettes / +1 Gardien, ou « Montée automatique »
  qui mesure chaque palier 4 s et s'arrête sous 15 FPS (`/?banc=auto&seuil=0` pour aller jusqu'au bout).
