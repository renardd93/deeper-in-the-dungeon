# Deeper in the dungeon

Hack'n'slash coopératif (1 à 4 joueurs), difficile, médiéval fantastique, 3D low-poly vue du dessus.
Serveur Node.js autoritaire + client Three.js. Quatre personnages (archer, barbare, mage et paladin), huit épisodes : la salle du Gardien, la crypte inondée de l'Engloutisseuse, l'arène du centaure, le nid de la Matriarche, la bibliothèque maudite de l'Archiviste, la place d'exécution des jumeaux du bourreau, le puits sans lumière du Rampant, puis l'observatoire englouti du Mangeur d'astres.

## Lancer en local

```bash
npm install
npm start            # http://localhost:3000
```

Ouvre la page, choisis un nom et un personnage (modifiable dans le salon), **Créer un salon**, puis envoie le lien (ou le code à 5 caractères) à tes amis.
En local, `http://localhost:3000/?episode=8` démarre directement à l'épisode 8 (ou 2, 3, 4, 5, 6, 7 ; la partie n'est alors pas enregistrée).
Pour tester seul à plusieurs, ouvre un 2e onglet (ou une fenêtre privée) sur le lien du salon.

## Commandes

| Action | Touche |
| --- | --- |
| Se déplacer | Z Q S D (ou flèches) |
| Viser / attaquer | souris / clic gauche (on peut attaquer en marchant) |
| Roulade ou téléportation du mage (invincibles), charge au bouclier du paladin (pare de face) | Espace |
| Pouvoirs 1 à 4 | clic droit ou A, E, R, C (AZERTY ; touches physiques Q, E, R, C en QWERTY) |
| Consommables | 1 à 9 (une fois par épisode chacun) |
| Relever un allié à terre | maintenir F à côté de lui |
| Torche (épisode 7) | F pour la prendre, clic gauche pour la poser devant soi |
| Menu (volume, reprendre / quitter la partie) | Échap (la partie continue pendant le menu) |
| Couper ou remettre le son | M |

Le tir ami est actif, à la hache, au marteau et aux sorts aussi (dégâts réduits de moitié). Seuls la chaîne d'éclairs, le sol consacré et le marteau de lumière épargnent les alliés.

## Personnages

| | Archer | Barbare | Mage | Paladin |
| --- | --- | --- | --- | --- |
| Attaque | flèches | hache, tout ce qui est dans un arc de cercle devant lui | petits projectiles enflammés | marteau, lent et court ; un coup qui touche rend 3 PV à l'allié blessé le plus proche |
| PV | 100 | 160 | 70 | 130 |
| Ressource | endurance | endurance | mana (120), dépensée aussi par l'attaque et la téléportation | mana (100), dépensée aussi par l'attaque et la charge |
| Roulade | 25 d'endurance | gratuite, recharge de 2 s | téléportation instantanée, 30 de mana | charge au bouclier, 25 de mana |
| Passif | Œil de faucon : +30 % de dégâts de loin | Rage : jusqu'à +50 % de dégâts quand ses PV baissent | Embrasement : ses flammes brûlent 3 s, 30 % de ses dégâts par seconde | Aura sacrée : 20 d'armure pour lui et ses alliés proches, relève 1,5 fois plus rapide |
| Pouvoirs de départ | Volée, Flèche perçante | Tourbillon, Charge | Boule de feu, Nova de givre | Sol consacré, Bouclier sacré |
| Pouvoirs à débloquer | Pluie de flèches, Flèche glaçante | Fracas, Cri de guerre | Chaîne d'éclairs, Météore | Marteau de lumière, Défi |

La téléportation traverse les monstres et les colonnes, jamais les murs. Un mage englué ne peut pas se téléporter.

La charge du paladin arrête les projectiles qui arrivent de face (jets de toile, flèches et boules de feu alliées). Elle ne rend pas invincible : les autres coups sont seulement réduits de moitié.
Les soins du paladin vont à ses alliés. Il ne se soigne lui-même que si aucun allié n'est proche (220 px), donc toujours en solo.

### Bots alliés

Dans le salon, l'hôte peut compléter le groupe avec des bots, jusqu'à 4 participants : « Ajouter un bot allié », puis une liste pour changer son personnage et un bouton pour le retirer.

- Un bot est un joueur comme les autres : mêmes statistiques, mêmes pouvoirs, mêmes règles (endurance, tir ami, saignement). Il compte aussi dans la difficulté : plus de monstres et un boss plus résistant, comme avec un ami.
- Il esquive les attaques annoncées avec un temps de réaction et des moments d'inattention, retient ses coups quand un allié est dans la trajectoire, relève les alliés à terre (les joueurs d'abord, un seul bot par blessé) et libère ceux qui sont pris : cocon, noyé, tentacule, corde du centaure.
- Il commence avec autant de récompenses que l'hôte et choisit les suivantes tout seul. Sa progression n'est pas enregistrée.
- Un ami qui rejoint un salon plein prend la place d'un bot, même en plein combat.
- L'épisode est perdu quand tous les joueurs sont morts, même s'il reste des bots debout.

Réglages dans `data/bots.json` : `reaction` (secondes, au plus rapide et au plus lent), `inattention` (part des dangers vus en retard), `visee` (écart en radians), `marge` (distance gardée autour des dangers, en pixels), `repere` (niveau 5 : secondes pour trouver le vrai Archiviste parmi ses illusions) et `noms`.

### Parade parfaite

Lancer son esquive (Espace) dans les 0,2 s qui précèdent un coup ennemi, pour les quatre personnages :

- l'ennemi est ralenti : le temps passe à 30 % de sa vitesse pour lui (marche, préparations, coups), 2 s pour un monstre, 1,5 s pour un boss ;
- le joueur récupère 40 d'endurance ou de mana (45 pour le mage), une seule fois par esquive ;
- un jet de toile paré se défait ;
- la roulade du barbare est aussitôt rechargée ; la charge du paladin, qui ne rend pas invincible, le protège alors de tous les côtés jusqu'au bout.

Le coup compte s'il aurait touché le joueur là où il se tenait. Valable contre les coups des squelettes et des araignées, l'explosion d'un squelette, le contact, le saut, le tourbillon et la charge du Gardien, le contact, la chute et les jets de la Matriarche, et l'arrivée de sa grande toile ou de son nuage si l'esquive en fait sortir. Pas contre le tir ami, ni dans une nappe déjà étalée.
Réglages : `parade` dans `data/pouvoirs.json` (`fenetre`, `vitesse`, `duree`, `dureeBoss`, `ressource` par personnage).

Plusieurs joueurs peuvent prendre le même personnage. Chaque personnage a sa propre progression (niveau, récompenses, épisode atteint).
Dans `data/levelup.json`, `"perso"` réserve une récompense à un personnage ; sans ce champ, elle est commune. `"pour"` change le nom et la description d'une récompense commune pour un personnage (« Fiole de mana »).

### Consommables

Chaque consommable sert une fois par épisode, avec les touches 1 à 9. Un objet qui ne peut rien faire (rien à portée, pas de place) n'est pas dépensé. Toutes les valeurs sont dans `data/levelup.json`, champ `effet`.

| Objet | Pour | Effet | Réglages |
|---|---|---|---|
| Potion de hâte | tous | +100 de vitesse de marche pendant 8 s ; l'esquive et la charge ne changent pas | `vitesseBoost`, `duree` |
| Luciole de résurrection | tous | se déclenche seule : relève son joueur 2 s après sa chute, avec 20 % de ses PV | `renaissance` : `delai`, `pv` |
| Sablier fêlé | tous | ramène où l'on était 4 s plus tôt, avec les PV d'alors ; libère d'une prise | `retour.duree` |
| Miroir de poche | tous | s'arme ; le prochain projectile ennemi repart vers son tireur et vaut `secondes` secondes d'attaques du joueur | `miroir.secondes` |
| Parchemin de diablotin | mage | diablotin volant de 20 PV, qui tire sur l'ennemi le plus proche ; il reste jusqu'à la fin de l'épisode s'il survit | `diablotin` : `pv`, `degats`, `cadence`, `portee`, `vitesse`, `vitesseProjectile` |
| Flèche-grappin | archer | tire l'archer vers le point visé, ou ramène l'allié à terre visé ; intouchable pendant le vol, et passe au-dessus des trous | `grappin` : `portee`, `vitesse`, `vise` (écart toléré avec le curseur) |
| Hydromel enragé | barbare | ne peut pas tomber sous 1 PV pendant 4 s, puis étourdi 1 s | `duree`, `increvable.etourdi` |
| Bannière sacrée | paladin | plantée 12 s : −35 % de dégâts pour tous ceux qui sont dans son cercle, sans cumul | `banniere` : `rayon`, `reduction`, `duree` |

- Ce qui tue sur le coup sans relève possible (trou noir du niveau 8, gouffre du niveau 7, lame du niveau 6) ignore la luciole et l'hydromel.
- Le groupe n'a pas perdu tant qu'une luciole va relever quelqu'un.
- Le miroir ne sert à rien face à un boss sans projectile (niveaux 1 et 7).
- Nouvelle attaque ennemie à distance : appeler `refleter` (`server/consommables.js`) là où elle touche un joueur, et la déclarer dans `dangers` (`server/bots.js`) pour que les bots l'esquivent et qu'elle blesse le diablotin.

## Déroulé d'un épisode

1. **Level up** : chaque joueur choisit 1 récompense parmi 4 (équipement, consommable ou augmentation : pouvoir, amélioration, talent, passif), avec une relance.
2. **Combat** : le boss entre dès le début, deux secondes après le titre (`delaiBoss`). Pendant qu'on le combat, sa vague arrive peu à peu (`vague` : `nombre`, `intervalle`, `maxEnVie`) : des squelettes surgissent des herses (épisode 1, un sur dix est explosif), des noyés remontent des fosses et des égouts (épisode 2), des gladiateurs entrent par les grilles de l'arène (épisode 3), de petites araignées rapides sortent des terriers (épisode 4), des grimoires volants sortent des murs (épisode 5).
3. **Renforts** : une fois la vague épuisée, les renforts du boss prennent le relais (`renforts` ; la Matriarche n'a que ses œufs). Il suffit de vaincre le boss pour gagner. Ses PV s'adaptent au nombre de joueurs.
4. **Victoire** → épisode suivant (nouveau level up). **Tout le groupe à terre** → on recommence l'épisode.

Un joueur à terre saigne 25 s : un allié peut le relever en restant à côté avec F.

Après le dernier épisode, la bibliothèque maudite recommence en plus dur (PV et dégâts × 1,3 à chaque fois).

### Épisode 1 : le Gardien

| Attaque | Quand | Effet | Parade |
| --- | --- | --- | --- |
| Tourbillon | un joueur est proche (150 px) | frappe tout autour de lui | sortir du cercle rouge |
| Saut | sa cible est loin | retombe sur la zone annoncée | sortir du cercle rouge |
| Charge | sa cible est loin et il a la place de s'élancer (6 fois sur 10 alors, au lieu du saut) | fonce tout droit et renverse joueurs et squelettes | s'écarter quand le couloir au sol devient orange : la direction est alors verrouillée |

S'il heurte un mur ou un pilier en chargeant, il reste étourdi un instant : c'est le moment de frapper.
Réglages : `gardien.charge` dans `data/episodes.json` (`chance` d'être choisie, `degats`, `vitesse`, `preparation` dont `verrou` direction bloquée, `elan` distance au-delà de la cible, `recuperation`, `etourdi`).

**Squelette explosif** (os noircis, braise dans la poitrine) : un squelette sur dix, vague et renforts compris. Il court vers un joueur, s'arrête près de lui et saute 0,7 s plus tard. Tué avant, il explose quand même au bout de 0,65 s.
Le cercle orange au sol montre la zone. L'explosion blesse les joueurs, mais aussi les autres squelettes et le Gardien : à faire sauter au bon endroit.
Réglages dans `data/episodes.json` : `variante.chance` de l'épisode, et `explosif` dans `monstres` (`explosion` : `rayon`, `degats` aux joueurs, `degatsMonstres`, `meche`, `delaiMort`).

### Épisode 2 : la crypte inondée

**Marée** : l'eau reste basse 11 s, monte en 3 s, reste haute 9 s, puis se retire. Elle ralentit la marche (à 60 % de la vitesse), pas l'esquive ni les charges. À marée haute, seul le haut des trois îlots éclairés aux bougies est au sec : un trait d'écume marque la limite.
Les fosses sont trop profondes pour y marcher ; on tire et on frappe par-dessus.

**Noyés** : lents à pied, plus rapides dans l'eau. Ils lèvent les bras une demi-seconde, puis agrippent. Un joueur agrippé perd des PV et ne peut ni marcher ni esquiver, mais il peut encore viser et attaquer. Il se libère en tuant ce qui le tient (ses alliés aussi) ou en martelant Espace.

**L'Engloutisseuse** : pieuvre géante qui vit dans les trois fosses. Ses attaques passent toutes avant qu'une revienne.

| Attaque | Effet | Parade |
| --- | --- | --- |
| Coup de tentacule | une tentacule par joueur se dresse, vise, puis s'abat en ligne droite | sortir du couloir quand il devient orange : la direction est alors verrouillée |
| Balayage | une tentacule fait un tour complet autour de la fosse | sortir du cercle, ou esquiver au passage |
| Étreinte | un remous suit un joueur, une tentacule en jaillit, le serre et le blesse | faire un pas de côté quand le cercle devient orange ; sinon frapper la tentacule ou marteler Espace |
| Jet d'encre | éventail de boules ; touché, l'écran entier se couvre d'encre pendant 4 s, sauf un petit cercle autour de soi | esquiver, ou se cacher derrière une colonne |
| Plongée | elle disparaît, l'eau bouillonne dans une autre fosse, puis elle surgit et frappe tout autour | s'éloigner de la fosse annoncée |

- **Tentacules** : à marée basse, elles ne sortent que de sa fosse ; à marée haute, partout où il y a assez d'eau. Une tentacule au sol se frappe : la moitié des dégâts passe au boss, et la trancher lui coûte 4 % de sa vie en plus.
- **Furie** : à 50 % de vie, elle fait remonter l'eau aussitôt, plus haut et plus longtemps. Ses attaques s'enchaînent deux par deux, avec une tentacule de plus.
- **Parade parfaite** : elle marche contre les bras des noyés et contre toutes les attaques de l'Engloutisseuse.

Réglages dans `data/episodes.json` : `maree` de l'épisode, `noye` et `pieuvre` dans `monstres`. Murs, fosses, îlots et colonnes : `ARENES.crypte` dans `shared/arene.js`.

### Épisode 3 : l'arène du centaure

Amphithéâtre gallo-romain : une piste de sable ovale et quatre colonnes, qui arrêtent les flèches du centaure (et les tiennes). Elles ne durent pas : sa ruée et sa hache lancée les brisent, jusqu'à la fin de l'épisode.

**Gladiateurs** : chaque coup est annoncé au sol, puis sa direction se verrouille (bord clair) juste avant qu'il parte.

| Gladiateur | Arme | Comment le battre |
| --- | --- | --- |
| Rétiaire | filet lancé de loin, qui immobilise 1,4 s (on peut encore viser et attaquer), puis trident | rien ne l'annonce au sol : guetter son geste, faire un écart, ou se cacher derrière une colonne |
| Hoplomaque | longue lance, frappe tout droit | faire un pas de côté |
| Mirmillon | épée et grand bouclier : de face, un cinquième des dégâts seulement | l'attaquer de dos, ou de face pendant qu'il frappe. Les tirs perçants et la foudre traversent son bouclier |

**Nessos le centaure** ne s'arrête jamais : même ralenti (givre, parade parfaite), il avance encore. Au galop, il piétine ceux qu'il touche. Quand il souffle, il trotte plus lentement qu'un joueur et son contact est sans danger : c'est le moment de le frapper. Ce repos se mérite : il enchaîne deux attaques avant de souffler (trois en phase 2, et une de plus à partir de trois joueurs). Une **parade parfaite** le fait souffler tout de suite.

**Gladiateurs complices** : ses coups les blessent bien moins que les joueurs (`degatsGladiateurs`). Avant une série de ruées, il fait signe à un rétiaire, qui lance son filet sur la même cible. Quand il souffle, un mirmillon accourt et le couvre de son bouclier : de ce côté (arc doré au sol), un cinquième des dégâts seulement. Il faut passer de l'autre côté, ou abattre ces gladiateurs d'abord. Après une parade parfaite, personne ne vient le couvrir.

| Attaque | Effet | Parade |
| --- | --- | --- |
| Double hache | il la dégaine en courant, puis elle fait trois tours autour de lui pendant qu'il poursuit sa cible | sortir du cercle, ou esquiver au passage de la lame |
| Arc | il tourne à distance et tire quatre flèches (deux de plus par allié), une sur deux anticipe la course de sa cible | changer de direction, ou se cacher derrière une colonne |
| Accélérations | couloir annoncé, puis il fonce ; deux fois de suite, la seconde préparée plus vite. Les colonnes ne l'arrêtent pas | sortir du couloir quand son bord s'éclaire |
| Ruade | si un joueur reste derrière lui, il le projette au loin sans ralentir | le frapper de côté, ou s'écarter quand l'arc de cercle apparaît derrière lui |
| Lasso | il attrape un joueur et le traîne dans le sable | changer de direction, ou se cacher derrière une colonne. Pris : les alliés coupent la corde en la frappant ou en tirant dessus ; sans allié debout, marteler Espace |
| Nuage de sable | il galope autour de sa cible en soulevant une poussière qui cache ses flèches et leur visée | guetter l'éclat sur sa flèche juste avant le tir, ou sortir du nuage |
| Hache lancée | elle traverse l'arène, puis revient vers lui où qu'il soit : elle peut frapper deux fois. Pendant qu'elle vole, il fonce ou lance son lasso | sortir du couloir, et surveiller celui du retour. Une colonne (qui se brise) ou le bouclier d'un paladin la renvoie |

**Phase 2**, à mi-vie : le centaure prend feu, sa barre de vie et les bords de l'écran rougeoient, l'arène s'assombrit. Les grilles s'ouvrent, des gladiateurs entrent et les renforts sont plus fréquents. Il souffle moins longtemps, ses flèches se terminent par une ruée, et il fait trois ruées de suite avec des flèches entre elles.

La **parade parfaite** marche contre tous ces coups.

Réglages dans `data/episodes.json` : `retiaire`, `hoplomaque`, `mirmillon` et `centaure` dans `monstres`. Piste, colonnes et portes : `ARENES.amphitheatre` dans `shared/arene.js`. Difficulté du centaure : `attaques` (avant de souffler), `entre` (pause entre deux attaques), `souffle`, `surpris` (souffle après une parade parfaite), `signal` (filet avant une ruée), `mirmillon.garde`, `jet.ruee` et `jet.lasso` (préparation de la seconde attaque), et `renforts` dans l'épisode. Pour ajouter une attaque au centaure, suivre l'en-tête de `server/centaure.js`.

### Épisode 4 : la Matriarche

Araignée géante qui descend du plafond. Ses attaques passent toutes avant qu'une revienne, jamais deux fois la même de suite.

| Attaque | Effet | Parade |
| --- | --- | --- |
| Ponte | des œufs partout ; 2 s après leur chute, chacun libère une petite araignée | une flèche ou un coup de hache détruit un œuf |
| Jets de toile | salve de projectiles rapides qui immobilisent (on peut encore viser et tirer) | roulade, ou se cacher derrière une colonne |
| Saut au plafond | elle disparaît, puis tombe sur un joueur, sans zone annoncée | ne pas rester immobile |
| Grande toile | zone au sol qui ralentit | en sortir en roulade |
| Nuage de poison | grande zone, dégâts continus | en sortir |

Le nid est 1,5 fois plus haut que la salle du Gardien (murs, colonnes, toiles et terriers : `ARENES.nid` dans `shared/arene.js`).

Les trois toiles tendues au sol du nid (le milieu et deux coins) ralentissent pendant tout le niveau, autant que la grande toile.

- **Furie** : à 50 % de vie, elle crie, le nid s'assombrit et rougeoie. Ensuite ses pauses sont plus courtes et ses attaques s'enchaînent deux par deux.
- **Cocon** : un joueur touché par deux salves de jets de suite est emballé. Ses alliés l'ouvrent en tirant ou en frappant dessus (sans le blesser). En solo, ou s'il ne reste aucun allié valide, il se débat en martelant la roulade. Le cocon arrête le poison et les jets et réduit les coups de moitié.
- **Araignée venimeuse** (verte) : variante rare des petites araignées, laisse un nuage de poison en mourant. À tuer de loin.

### Épisode 5 : la bibliothèque maudite

Grande salle fermée et quatre rayonnages, qui arrêtent les projectiles et cachent la vue. L'Archiviste les fait glisser à d'autres places à 75 %, 50 % et 25 % de sa vie : les emplacements sont montrés au sol, il faut s'en écarter.

**Vélin l'Archiviste** copie les pouvoirs des joueurs, avec les améliorations choisies au level up, et les retourne contre eux. Il commence avec deux pages (une par joueur à partir de trois), en gagne d'autres en lisant les joueurs, et les seize pouvoirs des quatre personnages peuvent y passer. Son livre s'affiche sous sa barre de vie, chaque pouvoir à la couleur du joueur à qui il l'a pris ; celui qu'il prépare s'allume. Tout ce qu'il copie est violet.

Une **parade parfaite** sur un pouvoir copié arrache la page de son livre, et son propriétaire retrouve aussitôt ce pouvoir.

| Attaque | Effet | Parade |
| --- | --- | --- |
| Pouvoir copié | annoncé au sol, puis lancé. Trop loin pour un pouvoir de près, il surgit à côté de sa cible | comme pour chaque pouvoir ; le bouclier copié se brise si on le frappe assez, et l'Archiviste reste étourdi |
| Lecture | un fil d'encre le relie à un joueur ; au bout de 1,7 s, il lui copie un pouvoir et le lance | passer derrière un rayonnage ou s'éloigner : le fil casse, et il reste sans défense |
| Vol (phase 2) | la même lecture, plus rapide, avec un fil rouge : le joueur perd le pouvoir pendant 15 s, et l'Archiviste le lance aussitôt | casser le fil ; sinon, une parade parfaite sur ce pouvoir le rend tout de suite |
| Plumes | trois plumes d'affilée (une de plus par allié), une sur deux anticipe la course de sa cible | changer de direction, ou se cacher |
| Ratures | quatre grands traits d'encre (un de plus par allié) rayent toute la salle, l'un après l'autre | sortir du trait annoncé, dans l'ordre |
| Chut ! | cercle de silence : qui y reste ne peut plus lancer de pouvoir pendant 4 s (il peut attaquer et esquiver) | sortir du cercle |
| Repli | on le colle trop longtemps ou il ne voit plus personne : il se défait en pages, qui coupent autour de lui, et réapparaît ailleurs | s'écarter dès qu'il se défait |

**Phase 2**, à mi-vie : il lit d'un coup ce qui lui manque (huit pages au plus), des grimoires sortent des murs, et il lance ses pouvoirs copiés deux par deux. Le second suit le premier avec logique : il ralentit puis fait tomber un météore, il tire sur qui sort d'une zone, il surgit après une salve. Ses propres attaques appellent aussi un pouvoir copié (`SUITES` dans `server/archiviste.js`).

**Illusions**, en phase 2 : il disparaît, puis revient au milieu de deux doubles de lui-même (un de plus par allié), dispersés dans la salle. Chacun ne tient qu'une page de son livre et lance ce pouvoir quand vient son tour, annoncé au sol, avec des dégâts réduits de moitié. Tant qu'il en reste, l'Archiviste se comporte comme eux : seule son **ombre** le trahit. Un coup de joueur efface une illusion, mais elle éclate en encre un instant plus tard ; de près, il faut s'écarter. Arracher la page qu'elle tient l'efface sans éclat. Réglages : `illusion` dans `archiviste` (`premiere` : secondes après le début de la phase 2 ; `recharge` : temps minimum entre deux sortilèges ; `absence` ; `nombre` et `parJoueurEnPlus` ; `entre` : pause entre les sorts de deux illusions), et `illusion` dans `monstres` (`force` : part de ses dégâts ; `eclat` : l'encre qui éclate).

**Dernier chapitre**, à 20 % de vie : il déchire son livre et lance toutes ses pages l'une après l'autre, de plus en plus vite. À plusieurs, des feuilles tombent sur ceux qu'il ne vise pas. Une page arrachée avant son tour ne part pas. Au bout, il est épuisé quelques secondes et subit plus de dégâts ; les pouvoirs volés reviennent, et il ne garde que quatre pages.

Réglages, dans `archiviste` :
- `vol` : `premiere` (secondes après le début de la phase 2), `recharge` (temps minimum entre deux vols), `lecture` (durée du fil), `rate` (temps sans défense si le fil casse), `duree` (temps avant que le pouvoir revienne).
- `dernier` : `seuil`, `preparation`, `lancers` et `parJoueurEnPlus` (nombre de pouvoirs lancés), `allure` (multiplie ses préparations et ses pauses, de la première à la dernière page), `minimum` (durée la plus courte d'une annonce), `entre` (pause entre deux pages), `epuise` (secondes sans défense), `faiblesse` (dégâts subis pendant ce temps), `reprend` (pages qu'il garde), `feuilles` (celles qui tombent sur les autres joueurs).

**Grimoires volants** : fragiles, ils passent au-dessus des rayonnages et tirent de loin un mot d'encre. Le grimoire scellé, plus rare, en tire trois, et sa mort laisse un petit cercle de silence. Les attaques de l'Archiviste les détruisent aussi.

Réglages dans `data/episodes.json` : `grimoire`, `scelle` et `archiviste` dans `monstres` (`archiviste.pouvoirs` : ce que devient chaque pouvoir quand il le copie). Rayonnages et leurs plans : `ARENES.bibliotheque` dans `shared/arene.js`. Un nouveau pouvoir de joueur doit avoir sa copie dans `server/copies.js` (les tests le vérifient). Pour ajouter une attaque à l'Archiviste, suivre l'en-tête de `server/archiviste.js`.

### Niveau 6 : les jumeaux du bourreau

La place d'exécution, sous le donjon : un billot de fer au milieu, un gibet en bas à gauche et une cage pendue en haut à droite, dont les poteaux arrêtent les projectiles et les courses, des cachots d'où sortent les condamnés. Elle est piégée, et ses pièges ne visent que les joueurs :

| Piège | Effet | Parade |
| --- | --- | --- |
| Les trappes (en haut à gauche, en bas à droite) | elles grincent sous les pas, puis s'ouvrent : qui s'y trouve encore tombe, perd de la vie et reste coincé un moment | s'écarter dès le grincement, ou rouler par-dessus |
| Les rigoles en feu (phase 2) | trois des six rigoles, tirées au sort, s'illuminent puis brûlent quelques secondes : elles coupent la salle | rouler à travers les flammes, ou passer par le billot, qui ne brûle pas |

Pendant l'exécution, le feu s'éteint.

**Couperet** et **Croc** étaient cousus l'un à l'autre ; ils se sont arrachés. Chacun a sa barre de vie, où un trait clair montre où en est son frère. Leur **flanc ouvert** (là où le sol s'éclaire) prend tous les dégâts, le reste du corps le quart (`flanc`). Trop frappé d'affilée, un jumeau **couvre sa plaie** quelques secondes (`flanc.couvre` : `seuil`, en secondes de coups de tout le groupe) : il faut passer à son frère. Ils ne sont jamais couverts tous les deux, ni quand ils sont sonnés ou que l'un est à genoux.

**Il faut les finir ensemble.** Le premier à zéro tombe à genoux, et il reste 4 secondes pour achever l'autre (`sursis`). Sinon, le survivant recoud son frère contre lui : il récupère 35 % de sa vie, grandit, triple ses dégâts et gagne une attaque (`survivant`).

| Attaque | Effet | Parade |
| --- | --- | --- |
| Couperet, la taille | il fauche en grand arc devant lui | se coller à son flanc ouvert |
| Couperet, le billot | il abat sa lame droit devant, et elle reste coincée | s'écarter de côté, puis frapper |
| Croc, le harpon | il tire vers lui le joueur touché | rouler au dernier moment, juste avant d'arriver sur lui : trop tôt, on ne se libère pas. S'il rate, son croc reste planté dans le mur |
| Le harpon servi | si Couperet est libre quand le croc mord, il accourt et abat son billot sur la prise (`harpon.servi`) | s'arracher juste avant d'arriver sur Croc ; ensuite, les alliés doivent frapper Croc pour qu'il lâche |
| Croc, le moulinet | il fait tourner sa chaîne ; seul le bout blesse | se coller à lui, ou rester loin |
| La chaîne tendue (à deux) | ils traversent la salle avec leur chaîne tendue entre eux | rouler à travers ; si elle prend une potence, ils se cognent |
| La fronde (à deux) | Croc fait tourner son frère, puis le lance | quitter le cercle annoncé ; Couperet reste assommé |
| La tenaille (à deux) | ils foncent sur un joueur, un de chaque côté | s'écarter au dernier moment : ils se percutent |
| Recollés (à deux) | dos contre dos, ils tournent sur eux-mêmes et craignent à peine les coups | les frapper des deux côtés opposés à la fois (seul : d'un côté, puis vite de l'autre) |
| La couture (soin) | quand leurs vies sont trop proches, l'un recoud l'autre avec un fil | frapper le fil |
| L'exécution (ultime, phase 2) | un joueur est désigné, enchaîné au billot et tiré dessous, pendant que la grande lame monte. Des condamnés sortent des cachots (`execution.condamnes`) : un sur deux s'en prend à lui, les autres à ses alliés | frapper sa chaîne à plusieurs : plus il y a de joueurs debout, plus elle résiste, et un joueur seul n'a pas le temps de la briser. Les coups ne blessent plus les alliés tant qu'elle tient. Puis s'éloigner du billot |
| Le fléau fraternel (survivant) | il arrache le corps de son frère et l'abat trois fois au bout de sa chaîne | esquiver les trois coups : il s'épuise ensuite, plaie à nu |

**Condamnés** : fers aux poignets, ils frappent de près. Certains font tourner leur **boulet** tout autour d'eux.

Réglages dans `data/episodes.json` : `jumeaux`, `condamne` et `boulet` dans `monstres` ; `jumeaux.pieges` pour les pièges (`trappes`, `rigoles` : retirer l'un d'eux le supprime ; leurs emplacements sont dans `ARENES.echafaud` de `shared/arene.js`) ; une entrée par attaque (`couture.ecart` : écart de vie qui déclenche le soin ; `couture.soin` : part de vie rendue par seconde ; `couture.fil` : résistance du fil, en secondes de coups de tout le groupe ; `execution.chaine` : résistance de la chaîne du billot, en secondes de coups de tout le groupe ; `execution.chaineADeux` : la même quand ils ne sont que deux debout ; `furie.seuil` : vie restante, à eux deux, qui ouvre la phase 2 ; `seuls` : attaques de chacun entre deux attaques communes). Contre un joueur seul, ils n'attaquent pas en même temps avant la phase 2. Pour ajouter une attaque, suivre l'en-tête de `server/jumeaux.js`.

### Niveau 7 : le puits sans lumière

Une seule torche pour tout le groupe. **On ne voit que ce qui est éclairé** : dans le noir, un joueur ne voit même plus son personnage, et le boss disparaît.

- **La torche** : F pour la prendre, clic gauche pour la poser devant soi. Les deux gestes prennent un instant, pendant lequel on ne bouge pas ; un coup reçu les interrompt. Son porteur marche et roule, mais n'attaque pas et ne lance aucun pouvoir.
- **Le noir** : une créature qui n'est pas éclairée ne craint presque pas les coups (`noir`). Rester trop longtemps dans l'obscurité, c'est être saisi par des mains qui sortent du sol (`mains`).
- **Les braseros** : le porteur les allume en passant tout près, et y rallume la torche. Ils s'éteignent avec le temps, sauf le dernier. Si plus rien ne brûle, l'un d'eux finit par se raviver.
- **Petites lueurs** : elles laissent voir, mais ne rendent pas le boss vulnérable. Tirs du mage, boule de feu (un peu plus), météore, brûlures, marteau du paladin, éclat d'une parade parfaite.

L'épisode commence par un **couloir**, sans combat contre le boss, avec une leçon à l'écran : porter la torche entre les trous, et la poser pour battre un rejeton, qui se rue sur le groupe dès que la lumière l'atteint. Ensuite, aux joueurs de comprendre qu'il faut allumer deux braseros pour ouvrir la porte. Quand tout le groupe est entré avec la torche, la porte retombe. Après un échec, on repart devant la porte ouverte.

**La grande salle** est ronde et trop large pour être vue d'un coup d'œil :

- **Les trous** (couloir et salle) ont des pieux au fond : on y est blessé, puis on remonte au bord.
- **Le gouffre** occupe le milieu. Y tomber tue sur le coup, sans relève possible. Deux ponts en croix le traversent, et les mains qui sortent du sol n'y atteignent personne : c'est le seul endroit où attendre dans le noir.
- **Les dalles fragiles**, plus pâles et fendues en quatre, tremblent sous les pieds puis s'effondrent : même mort que dans le gouffre. Leur place est tirée au hasard à chaque essai.
- **Les colonnes** abritent du souffle. Le Rampant qui en heurte une pendant sa course à l'envers la renverse, et reste sonné plus longtemps que contre un mur.
- **La cage à feu** pend au plafond ; ses braises se voient de loin. Un coup sur sa chaîne, accrochée au mur est, la fait tomber : le Rampant qui est dessous est cloué au sol, et elle éclaire largement jusqu'à ce qu'elle s'éteigne. Une seule fois par essai.
- **Le Rampant au-dessus du vide** : sonné sur un pont, il glisse et se retient par les mains. Il suffit de les frapper à temps pour qu'il tombe ; il remonte un peu plus tard, très blessé. Cela ne peut pas l'achever.

**Le Rampant** : un géant décharné, sans yeux, qui tourne à quatre pattes au bord de la lumière.

| Attaque | Effet | Parade |
| --- | --- | --- |
| Le revers | son bras fauche devant lui et projette les joueurs hors de la lumière ; le porteur lâche la torche, qui reste sur place | rouler, ou passer dans son dos |
| Le souffle | il gonfle la poitrine, puis souffle : le vent repousse les joueurs et éteint torche et braseros | sortir la torche du cône annoncé ; une roulade du porteur protège la flamme |
| La main sur la flamme | il abat sa main sur la torche posée : c'est le noir complet, braseros compris. Trop longtemps, et il écrase la flamme | emporter la torche à temps, sinon frapper sa main, là où la lueur filtre |
| Traîné dans le noir | il attrape un joueur par la jambe et l'emporte loin de la lumière | rouler ; ensuite, un allié doit le rejoindre avec la torche. Seul, marteler la touche de roulade |
| Le bond | il grimpe au mur, disparaît, et retombe sur la lumière | de la poussière tombe juste avant : s'écarter de la torche |
| Les paumes | il frappe le sol des deux mains ; l'onde éteint les braseros proches et renverse les joueurs | rouler quand l'onde arrive |
| Le crachat de braises (phase 2) | des flaques de feu qui brûlent, mais qui éclairent aussi | en sortir, et s'en servir comme lumière |
| La course à l'envers (phase 2) | il traverse la salle ventre en l'air | rouler. S'il heurte un mur ou une colonne, il reste sonné et son ventre à découvert craint davantage les coups |
| La torche avalée (phase 2) | il bondit sur la torche et l'avale. Il court alors ventre au ciel, et son ventre est la seule lumière de la salle | le frapper : il finit par la recracher et reste sonné. La fois suivante, le bond est annoncé : si on emporte la torche à temps, il s'écrase |

**Rejetons** : plus petits que lui, ils arrivent un par un pendant le combat.

Réglages dans `data/episodes.json` : `rejeton` et `rampant` dans `monstres` ; `rampant.puits` pour la torche (`rayon`, `prend` et `pose` : durée des gestes, `devant` : distance où elle est posée), les braseros (`duree` : temps avant qu'ils s'éteignent), les trous (`degats`, `duree` : temps passé au fond), les dalles (`tient` : secondes avant qu'elles cèdent), la cage (`part` : part de ses PV qu'elle enlève au Rampant) et les mains ; `rampant.pend` pour sa chute dans le gouffre (`duree` : temps qu'il tient, `frappes` : solidité de ses mains, `part` : PV perdus, `recharge` : secondes avant qu'il puisse glisser à nouveau) ; `rampant.puits.tient` : secondes de souffle qu'une flamme supporte. Attaques du Rampant : `revers`, `souffle`, `couvre`, `traine`, `retombe`, `paumes`, `braises`, `envers` et `gobe` ; `attaques` (et `furie.attaques` en phase 2) dit combien de fois chacune revient. Lieux : `ARENES.puits`, `GOUFFRE`, `TROUS_SALLE` et `DALLE` dans `shared/arene.js`. Portée des lueurs à l'écran : `imagePuits` dans `client/js/rendu.js`. Pour ajouter une attaque, suivre l'en-tête de `server/rampant.js`.

### Niveau 8 : l'observatoire englouti

Un niveau de projectiles, des centaines à la fois. La salle est une plateforme ronde dans le vide ; trois rails cerclent le sol, et des planètes y tournent. Sa taille est dans `shared/arene.js` (`Z`, 390 de rayon).

- **Le cœur** : seul un petit point au milieu du personnage craint les tirs. Il s'affiche, en blanc, quand un tir approche ; on ne voit pas celui des alliés. Une petite ligne le rappelle au début du combat. Frôler un projectile ne coûte rien.
- **Les tirs violets** : une parade parfaite les renvoie au boss. Ils traversent sa protection et abrègent sa supernova. Les autres couleurs s'évitent, ou se passent en roulant.
- **Le bouclier du paladin** : sa charge efface tous les tirs qui se trouvent devant elle.
- **Les comètes** tournent autour de la salle, hors du sol, et tirent des violets vers les joueurs. On les atteint de loin, ou au corps à corps depuis le bord.

**Le Mangeur d'astres** : l'Astronome déchu, une étoile dans le ventre. Il recrache des planètes, et tant qu'il en reste une, il ne craint presque rien. En briser une le découvre quelques secondes, mais les autres accélèrent ; quand il n'en a plus, il a faim et reste découvert plus longtemps.

| Planète | Ce qu'elle tire |
| --- | --- |
| La Braise | des éventails rapides vers le joueur le plus proche |
| La Givrée | des anneaux lents, avec un trou à trouver |
| L'Annelée | une spirale qui ne s'arrête jamais |
| La Lune noire (phase 2) | rien : elle dévie les tirs qui passent près d'elle et les rend violets |

| Attaque | Effet | Parade |
| --- | --- | --- |
| Le lancer d'astre | il jette une planète, qui rebondit sur le bord en semant des tirs | s'écarter du trait ; à la fin elle est fêlée, c'est le moment de la briser |
| La constellation | des étoiles se plantent au sol, puis les traits qui les relient s'embrasent | se tenir entre les traits |
| La marée | tous les tirs s'arrêtent en plein vol, puis reviennent vers lui | se retourner : le danger arrive par derrière |
| Les quatre mains | chaque main crache un jet de tirs qui suit un joueur, avec un temps de retard | courir toujours dans le même sens |
| La pluie d'étoiles | des étoiles tombent sur les cercles et éclatent | sortir du cercle, puis se glisser entre les éclats |
| La gueule | son ventre s'ouvre et aspire joueurs et tirs, puis il mord | frapper l'étoile, et s'éloigner avant la morsure |
| La ceinture | deux anneaux de rochers tournent autour de lui | passer par les trous, ou casser un rocher |
| Le trou noir | il tourne au-delà des planètes, attire un peu ceux qui s'approchent et absorbe ceux qui le touchent : mort, sans relève possible. Il avale aussi tous les tirs, ceux des joueurs compris, et grossit | garder ses distances, ou s'abriter derrière. Rien ne le détruit : c'est le boss qui l'ouvre et le referme |
| L'alignement (phase 2) | un rayon balaie toute la salle | se cacher dans l'ombre bleue d'une planète ou du trou noir |
| La supernova | à bout de forces, il avale tout et devient un soleil | survivre ; il s'effondre ensuite, et il faut l'achever avant qu'il se rallume |

Réglages dans `data/episodes.json` : `comete` et `mangeur` dans `monstres`. `mangeur.tirs` : dégâts de chaque couleur et `repit` (temps sans pouvoir être touché à nouveau) ; `renvoi` : valeur d'un violet renvoyé ; `planetes`, `braise`, `givre`, `or`, `lune` : planètes et leurs tirs ; puis une entrée par attaque. La taille des tirs et du cœur est dans `shared/arene.js` (`TIRS`), commune au serveur et au navigateur.

## Sons

Tous les bruitages sont calculés par le code au chargement de la page : aucun fichier audio, aucune musique. Chaque boss a sa voix, ses préparations d'attaque, ses impacts, sa seconde phase et sa mort ; ses monstres, l'ambiance et l'écho de son arène vont avec.
Un son vient de la gauche ou de la droite selon sa place à l'écran, et faiblit avec la distance. Un grand coup du boss fait baisser le reste un instant. À terre, aveuglé par l'encre ou réduit au silence, tout s'étouffe. Un boss ralenti par une parade parfaite a la voix plus grave.
Deux attaques restent volontairement sans avertissement sonore : la Matriarche qui retombe du plafond, et le rétiaire qui arme son filet.
On n'entend que les bruits de son propre personnage (pas, attaques, pouvoirs, coups reçus, chute) : ceux des alliés et des bots sont muets. Les boss, les monstres et le décor s'entendent toujours (`PERSONNAGES` dans `client/js/sons.js`).
Au niveau 3, les gestes des gladiateurs, les filets, le lasso (sauf quand il tourne) et le début des attaques du centaure sont muets, pour ne pas couvrir le reste (`SILENCES` dans `client/js/sons.js`).
Au niveau 5, un pouvoir copié garde le son du joueur, en plus grave (`COPIES` dans `client/js/sons.js`).
Au niveau 6, un coup sur la plaie ne sonne pas comme un coup sur le cuir, deux coups d'enclume annoncent chaque attaque commune, et un tambour bat les secondes qui restent pour achever le second frère.
Au niveau 7, ses mains sur la pierre disent où est le Rampant quand on ne le voit pas, et un coup donné dans le noir sonne mat.
Au niveau 8, les planètes tirent en silence : avec des centaines de projectiles, on n'entendrait plus le reste. Un coup sur le boss protégé ne fait qu'un tintement.

- Les écouter un par un : `http://localhost:3000/?sons` (lien en bas de l'accueil).
- Volumes : `data/sons.json` (`general`, `groupes`, `portee` en pixels, `echo` par arène, et `volumes` de chaque son : 1 normal, 0 coupé, 2 double). Recharger la page suffit.
- Ajouter un son : une recette dans `client/js/bruitages.js` (ou `bruitages-boss.js`), son volume dans `data/sons.json`, et ce qui le déclenche dans `client/js/sons.js` (`EVENEMENTS` pour un message du serveur, `ETATS` pour une préparation de boss).

## Architecture

```
server/index.js     HTTP (fichiers statiques, /sante) + WebSocket /ws
server/salons.js    salons, codes d'invitation, reconnexion, boucle à 30 ticks/s, diffusion de l'état
server/partie.js    simulation autoritaire : joueurs, projectiles, coups de hache, pouvoirs, monstres, Gardien, phases
server/bots.js      bots alliés : dangers, esquive, cibles, entraide, pouvoirs et récompenses
server/crypte.js    épisode 2 : marée, noyés, joueurs agrippés
server/pieuvre.js   boss de l'épisode 2 : attaques, tentacules, encre, furie
server/gladiateurs.js  épisode 3 : gladiateurs, bouclier, filets et flèches, zones annoncées au sol
server/centaure.js  boss de l'épisode 3 : attaques, états et conduite (il court sans jamais s'arrêter)
server/matriarche.js  boss de l'épisode 4 : attaques, furie, œufs, jets de toile, cocon, nappes de toile et de poison
server/archiviste.js  boss de l'épisode 5 : lecture, livre, attaques, repli, rangement des rayonnages
server/copies.js    épisode 5 : les seize pouvoirs copiés, sorts au sol, silence
server/grimoires.js  épisode 5 : grimoires volants
server/pieges.js    pièges de l'épisode 6 : trappes et rigoles en feu
server/jumeaux.js   boss de l'épisode 6 : deux corps, attaques de chacun et à deux, couture, exécution, survivant
server/puits.js     épisode 7 : torche, braseros, lumière et noir, trous, gouffre, dalles fragiles, cage à feu, leçons du couloir
server/rampant.js   boss de l'épisode 7 : ses neuf attaques
server/astres.js    épisode 8 : vol des projectiles, renvoi, bouclier, comètes
server/mangeur.js   boss de l'épisode 8 : planètes, attaques, supernova
shared/arene.js     géométrie des arènes + déplacement du joueur (même code serveur et client)
shared/stats.js     calcul des stats et pouvoirs à partir du JSON et des choix de level up
data/*.json         stats des persos, pouvoirs, épisodes et monstres, objets de level up, volumes des sons
client/             page, rendu Three.js (r128), prédiction + interpolation, HUD
client/modeles/     modèles GLB (archer, squelette, gardien, arène 1) générés avec Blender
client/js/barbare.js, mage.js, paladin.js, ossature.js  modèles et animations du barbare, du mage et du paladin, construits en code (ossature.js : outils communs)
client/js/crypte.js, pieuvre.js, noye.js  décor, eau, pieuvre et noyés de l'épisode 2, construits et animés en code
client/js/amphitheatre.js, centaure.js, gladiateur.js  arène et public, centaure et gladiateurs de l'épisode 3, construits et animés en code
client/js/nid.js, araignee.js, formes.js  décor et araignées de l'épisode 4, construits et animés en code
client/js/bibliotheque.js, archiviste.js, grimoire.js  salle et rayonnages, Archiviste et grimoires de l'épisode 5, construits et animés en code
client/js/echafaud.js, pieges.js, jumeaux.js, condamne.js  place d'exécution, ses pièges, jumeaux et condamnés de l'épisode 6, construits et animés en code
client/js/noir.js, puits.js, rampant.js, bete.js  obscurité de l'épisode 7, torche, braseros et couloir, Rampant et rejetons, construits et animés en code
client/js/observatoire.js, astral.js, mangeur.js, astres.js  salle de l'épisode 8, outils communs, Mangeur d'astres, puis projectiles, planètes et comètes
client/js/tirs.js   projectiles de l'épisode 8 vus du navigateur : chacun calcule les trajets entre deux nouvelles du serveur
client/js/sons.js   moteur de sons : ce qui déclenche chaque bruitage, position, volume, écho
client/js/bruitages.js, bruitages-boss.js, synthese.js  recettes des bruitages et outils de synthèse, calculés en tâche de fond par atelier-sons.js
```

- **Réseau** : le client envoie ses entrées 30 fois par seconde ; le serveur les applique et renvoie l'état à chaque tick.
  Le joueur local est **prédit** (il bouge sans attendre le serveur, puis se recale) ; les autres entités sont **interpolées** avec 100 ms de retard.
- **Progression** : le profil (niveau, récompenses, épisode atteint) est sauvegardé dans le navigateur (`localStorage`) et renvoyé au serveur à chaque connexion.
- **Équilibrage** : tout se règle dans `data/*.json` sans toucher au code.

## Tests

```bash
npm test                              # simulation + partie réseau à 2 joueurs
node outils/essai-navigateur.mjs      # 2 navigateurs headless (Chrome requis), captures dans /tmp/shots
node outils/essai-niveau2.mjs         # visite de l'épisode 2 : marée, noyés, une capture par attaque de l'Engloutisseuse
node outils/essai-niveau3.mjs         # visite de l'épisode 3 : arène, gladiateurs, une capture par attaque du centaure
node outils/essai-niveau4.mjs         # visite de l'épisode 4 : une capture par attaque de la Matriarche
node outils/essai-niveau5.mjs         # visite de l'épisode 5 : salle, grimoires, attaques de l'Archiviste, les seize pouvoirs copiés
node outils/essai-niveau7.mjs         # visite de l'épisode 7 : couloir, lumière et noir, grande salle, une capture par attaque du Rampant
node outils/essai-niveau8.mjs         # visite de l'épisode 8 : planètes, comètes, une capture par attaque du Mangeur d'astres (PARTIES=abcdefg)
node outils/essai-barbare.mjs         # visite du barbare : choix du personnage, gestes et pouvoirs
node outils/essai-mage.mjs            # visite du mage : téléportation, sorts, œufs et cocon de l'épisode 4
node outils/essai-paladin.mjs         # visite du paladin : soins, charge au bouclier, protections, épisode 4
node outils/essai-consommables.mjs    # visite des consommables : chaque objet, une capture par étape
node outils/essai-bots.mjs            # bots alliés : salon, relève, un combat à chaque niveau
node outils/essai-charge.mjs          # charge du Gardien : une capture par étape
node outils/essai-parade.mjs          # parade parfaite : les quatre personnages, les deux boss
node outils/essai-sons.mjs            # une partie enregistrée par niveau : fichiers WAV, volume mesuré, sons joués et jamais entendus
node outils/essai-performances.mjs    # banc d'essai du rendu (squelettes + Gardiens de plus en plus nombreux)
node outils/charge-serveur.mjs       # coût de la simulation serveur selon le nombre de squelettes
```

## Simuler des parties entières

```bash
npm run simulation                              # 60 parties à quatre, du niveau 1 à la fin du jeu (une à deux minutes)
npm run simulation -- 200 "gardien plus lent"   # plus de parties, et un nom pour s'y retrouver
npm run simulation -- --avec reference          # comparer à un lot précis plutôt qu'au dernier
npm run simulation -- --vifs                    # bots aux réflexes plus rapides
```

Quatre bots, un de chaque personnage, enchaînent tous les épisodes en gardant leurs récompenses, comme dans une vraie partie ; un groupe vaincu recommence le même épisode. Pour chaque épisode : réussite du premier coup, morts, temps de jeu, PV perdus et leur origine, tir ami, soins, et ce que fait chaque personnage.
Chaque lot laisse dans `outils/simulation/resultats` un rapport à ouvrir (`.html`) et ses données (`.json`). Le lot suivant s'y compare tout seul : il liste les réglages qui ont changé, et ne signale un écart que s'il est trop grand pour venir du hasard.
Le serveur de jeu n'a pas besoin de tourner, et n'est pas dérangé s'il tourne. Ce sont des bots : ils mesurent bien l'effet d'une modification, moins bien la difficulté ressentie par de vrais joueurs.

- `outils/simulation/mesure.mjs` joue une partie et note tout ; `causes.mjs` donne leur nom aux attaques (une attaque nouvelle s'affiche avec le nom de sa fonction tant qu'elle n'y est pas).
- Un nouvel épisode est pris en compte tout seul, à condition que les bots sachent y jouer (`server/bots.js`).

## Déploiement Render

Le fichier `render.yaml` décrit le service : sur Render, **New → Blueprint**, choisis ce dépôt.
Render fournit `PORT` et le HTTPS ; le client se connecte en `wss://` automatiquement.
En offre gratuite, le service s'endort après 15 min sans visite (premier chargement lent).

## Performances

- Compteur FPS en haut à droite (FPS, temps moyen et pire image, temps JS, appels de dessin, triangles). <kbd>F2</kbd> le masque.
- Banc d'essai : ouvrir `/?banc` (lien sur l'accueil). Boutons +10 squelettes / +1 Gardien, ou « Montée automatique »
  qui mesure chaque palier 4 s et s'arrête sous 15 FPS (`/?banc=auto&seuil=0` pour aller jusqu'au bout).
