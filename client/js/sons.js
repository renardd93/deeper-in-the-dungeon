// Moteur de sons : joue les bruitages calculés par atelier-sons.js, au bon moment et au bon endroit.
//   evenement(e, moi)  un son par événement du serveur (table EVENEMENTS), comme rendu.evenement
//   image(dt, E, moi)  ce qui se déduit de l'état affiché : préparations du boss (table ETATS), sabots, pas, boucles, ambiance
//   geste(quoi, p)     attaque et esquive du joueur local, sans attendre le serveur
// Les volumes sont dans data/sons.json, les recettes dans bruitages.js et bruitages-boss.js.
// Rien ici n'est indispensable au jeu : sans audio, ou tant que le joueur n'a ni cliqué ni appuyé sur une touche, il se joue en silence.

/** Arène annoncée par le serveur → groupe de recettes. Une arène ajoutée au jeu s'inscrit ici */
export const ARENES = { arene_ep1: 'gardien', nid: 'matriarche', crypte: 'pieuvre', amphitheatre: 'centaure', bibliotheque: 'archiviste', echafaud: 'jumeaux', puits: 'rampant', observatoire: 'mangeur' };
const MONSTRES = { gardien: 'squelette', matriarche: 'araignee', pieuvre: 'noye', centaure: 'gladiateur', archiviste: 'grimoire', jumeaux: 'condamne', rampant: 'rejeton', mangeur: 'comete' };
const CLE = 'deeper-son';
const hyp = Math.hypot, cl = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- boss : sons joués quand il entre dans un état ----------
// Voulu : aucun son quand la Matriarche se laisse tomber (« chute »), ni quand un rétiaire arme son filet. Ce sont des surprises.
export const ETATS = {
  gardien: { swind: 'gardien_arme', wind: 'gardien_ramasse', leap: 'gardien_saut', cwind: 'gardien_charge_prepare', charge: 'gardien_charge', sonne: 'gardien_sonne' },
  matriarche: { entree: 'matriarche_descend', oeufs: 'matriarche_ponte_prepare', jets: 'matriarche_jets_prepare', accroupi: 'matriarche_accroupie', toile: 'matriarche_gorge', poison: 'matriarche_gorge' },
  pieuvre: { entree: 'pieuvre_monte', frappe: 'pieuvre_gronde', balaye: 'pieuvre_gronde', etreinte: 'pieuvre_gronde', encre: 'pieuvre_gonfle', plonge: 'pieuvre_plonge' },
  centaure: { tournoie: 'centaure_tournoie', arc: 'arc_tend', arme: 'hache_arme' },
  archiviste: { vise: 'archiviste_vise', biffe: 'archiviste_vise', chut: 'archiviste_chut' },
  jumeaux: { arme: 'couperet_arme', leve: 'couperet_arme', vise: 'croc_vise', amorce: 'croc_vise', epuise: 'jumeaux_essouffle' },      // états de chaque frère, voir suivreJumeaux
  rampant: { arme: 'rampant_arme' },      // le reste : par ses événements
  mangeur: {},      // tout passe par ses événements
};
// Tentacules de l'Engloutisseuse
export const TENTACULES = { abat: 'tentacule_abat' };
// Boucles tenues tant que le boss reste dans un état
export const BOUCLES = { matriarche: {}, gardien: {}, pieuvre: { sous: 'pieuvre_bouillonne' }, centaure: { moulinet: 'lasso_tourne', poussiere: 'sable_souleve' }, archiviste: { lecture: 'archiviste_murmure' },
  jumeaux: { moulinet: 'chaine_tourne', hisse: 'chaine_file', tourne: 'chaine_tourne', toupie: 'chaine_tourne', coud: 'fil_recoud', recoud: 'fil_recoud', tire: 'treuil' }, rampant: {}, mangeur: { mains: 'mains_tirent', gueule: 'mangeur_aspire', rayon: 'rayon_brule' } };      // les deux premiers : un frère seul ; les autres : ce qu'ils font à deux

// Événements volontairement muets. Niveau 3 : Eymeric a retiré ces sons, l'arène était trop bruyante
// (« hache » : la double hache s'entend déjà à chaque passage de la lame)
// (« shoot », « coup », « roll », « tp » : les gestes du joueur local s'entendent sans attendre le serveur, voir geste ; ceux des autres sont muets)
// (« chut » : l'Archiviste le dit en entrant dans cet état, voir ETATS ; « efface » : une illusion s'en va avec lui, ou avec la page qu'on lui arrache)
// (consommables : l'usage d'un objet s'entend déjà, voir « conso » ; ce qui suit se voit à l'écran. Les coups du diablotin sont muets aussi : champ mu)
export const SILENCES = ['gueule', 'hache', 'estoc', 'filet', 'rattrape', 'shoot', 'coup', 'roll', 'tp', 'chut', 'efface', 'sablier', 'grappin', 'diablotin', 'diablotinmort', 'tientbon', 'etourdi'];

/**
 * Événements d'un personnage : on n'entend que ceux du sien, à la demande d'Eymeric. Valeur : les champs qui disent à qui il est.
 * Sans aucun de ces champs, on ne sait pas de qui il vient, et on le joue.
 */
export const PERSONNAGES = {
  spark: ['de'], pouvoir: ['id'], fracas: ['de'], nova: ['me'], foudre: ['id'], rate: ['de'], boum: ['de'], parfait: ['id'], phit: ['id'], ami: ['a'], pdown: ['id'], pdie: ['id'], releve: ['id'],
  soin: ['id'], conso: ['id'], protege: ['id', 'de'], pare: ['id'], absorbe: ['id'], brise: ['id'], hit: ['de', 'me'], degage: ['id'], muet: ['id'], rendu: ['id'],
  croche: ['id'], echappe: ['id'], enchaine: ['id'], brisee: ['id'], fosse: ['id'],
  torche: ['id'], chute: ['id'], trouavale: ['id'], empale: ['id'], mains: ['id'], projete: ['id'], happe: ['id'], renverse: ['id'], renvoi: ['id'],
};
export const estMien = (e, moi) => { const l = (PERSONNAGES[e.k] || []).map(c => e[c]).filter(v => v !== undefined); return !l.length || l.includes(moi); };
// Ceux-là gardent une part de niveau (monstre touché, foule, corde) : leur ligne regarde elle-même S.mien
const PARTAGES = ['hit', 'pdown', 'degage'];

// ---------- événements du serveur ----------
// Chaque ligne : (e, S) → S.la(nom, options) joue à l'endroit de l'événement ; S.lieu : boss de l'arène ; S.mien : il vient du personnage du joueur local (voir PERSONNAGES)
const POUVOIRS = {
  volee: 'volee', fleche_percante: 'fleche_percante', fleche_glacante: 'fleche_glacante', pluie_de_fleches: 'pluie_de_fleches', tourbillon: 'tourbillon', charge: 'charge', fracas: 'fracas_elan',
  cri_de_guerre: 'cri_de_guerre', boule_de_feu: 'boule_de_feu', sol_consacre: 'sol_consacre', marteau_de_lumiere: 'marteau_de_lumiere', defi: 'defi',
};      // les autres pouvoirs ont leur propre événement (nova, foudre, protege) ou leur zone au sol (météore)
// Pouvoirs copiés par l'Archiviste : le son du joueur, plus grave et aussi fort que les autres sons du boss. On reconnaît le pouvoir, on sait qu'il est à lui
export const COPIES = {
  part: { volee: 'volee', fleche_percante: 'fleche_percante', pluie_de_fleches: 'pluie_de_fleches', tourbillon: 'tourbillon', charge: 'charge', cri_de_guerre: 'cri_de_guerre', boule_de_feu: 'boule_de_feu', bouclier_sacre: 'bouclier_sacre', marteau_de_lumiere: 'marteau_de_lumiere', defi: 'defi' },      // quand il le lance
  tombe: { fracas: 'fracas', nova_de_givre: 'nova_de_givre', boule_de_feu: 'explosion', meteore: 'meteore_tombe', sol_consacre: 'sol_consacre', bouclier_sacre: 'explosion', defi_eclat: 'fracas', rate: 'rate' },      // quand il fait effet
};
const MAGIES = { rature: 'rature', silence: 'silence_tombe', malediction: 'silence_tombe', pages: 'pages_coupent', illusion: 'illusion_eclate' };      // ses propres sorts
const COPIE = { vitesse: 0.8, vol: 1.7 };
export const EVENEMENTS = {
  // joueurs
  spark: (e, S) => S.la(e.fe ? 'feu_mur' : 'fleche_mur'),
  pouvoir: (e, S) => { if (POUVOIRS[e.p]) S.la(POUVOIRS[e.p]); },
  fracas: (e, S) => S.la('fracas'),
  nova: (e, S) => S.la('nova_de_givre'),
  foudre: (e, S) => S.jouer('chaine_eclairs', { x: e.pts[e.pts.length >> 1][0], y: e.pts[e.pts.length >> 1][1] }),
  rate: (e, S) => S.la('rate'),
  boum: (e, S) => S.la(e.r > 80 ? 'meteore_tombe' : 'explosion'),
  parfait: (e, S) => S.la('parade_parfaite', { varie: 0 }),
  phit: (e, S) => S.la('joueur_touche', { ecart: 0.12 }),
  ami: (e, S) => S.la('joueur_touche', { vol: 0.5 }),
  pdown: (e, S) => { if (S.mien) S.la('joueur_tombe'); if (S.lieu === 'centaure') S.jouer('foule_plaint', { ecart: 2 }); },
  pdie: (e, S) => S.la('joueur_meurt'),
  releve: (e, S) => S.la('joueur_releve'),
  soin: (e, S) => S.la('soin', { ecart: 0.6 }),
  conso: (e, S) => S.la('consommable'),
  protege: (e, S) => S.la('bouclier_sacre'),
  pare: (e, S) => S.la('bouclier_pare'),
  absorbe: (e, S) => S.la('bouclier_absorbe'),
  brise: (e, S) => S.la('bouclier_brise'),
  // monstres
  spawn: (e, S) => {
    if (!e.big) return S.la({ gardien: 'squelette_sort', matriarche: 'araignee_sort', pieuvre: 'noye_sort', archiviste: 'grimoire_sort', jumeaux: 'condamne_sort', rampant: 'rejeton_sort', mangeur: 'comete_sort' }[S.lieu]);
    if (S.lieu === 'centaure') S.jouer('foule_acclame', { retard: 0.5 }); else if (S.lieu !== 'pieuvre') S.la({ gardien: 'gardien_eveil', matriarche: 'matriarche_atterrit', archiviste: 'archiviste_eveil', jumeaux: 'jumeaux_eveil', rampant: 'rampant_eveil', mangeur: 'mangeur_eveil' }[S.lieu]);
  },
  hit: (e, S) => { S.la(S.monstre + '_touche'); if (e.id !== undefined && (e.de || e.me) && S.mien) S.la('coup_porte'); },      // sans auteur : l'explosion d'un squelette
  mobdie: (e, S) => { S.la(e.m === 'illusion' ? 'illusion_dechiree' : S.monstre + '_mort'); if (S.lieu === 'centaure') S.jouer('foule_acclame', { vol: 0.45, ecart: 4 }); },
  amorce: (e, S) => S.la('meche'),
  explose: (e, S) => S.la('explosion'),
  // tous les boss
  bhit: (e, S) => S.la(e.rd ? 'tir_rendu' : e.pr && S.lieu === 'mangeur' ? 'coque_touche' : e.fl && S.lieu === 'jumeaux' ? 'flanc_touche' : e.pr && S.lieu === 'rampant' ? 'dans_le_noir' : S.lieu + '_touche', { ecart: 0.07 }),      // jumeaux : le son dit si on touche la plaie
  furie: (e, S) => { S.la(S.lieu + '_furie', { varie: 0 }); if (S.lieu === 'centaure') S.jouer('foule_rugit', { retard: 0.8 }); },
  bossdie: (e, S) => { S.la(S.lieu + '_mort', { varie: 0 }); if (S.lieu === 'centaure') S.jouer('foule_rugit', { retard: 1.4 }); },
  // Gardien
  slam: (e, S) => S.la(S.lieu === 'matriarche' ? 'matriarche_ecrase' : S.lieu === 'jumeaux' ? 'corps_ecrase' : S.boss.coup === 'swind' ? 'gardien_tourbillon' : 'gardien_ecrase'),
  choc: (e, S) => S.la(S.lieu === 'archiviste' ? 'archiviste_heurte' : 'gardien_choc'),
  // Matriarche
  ponte: (e, S) => S.la('matriarche_ponte'),
  oeuf: (e, S) => S.la('oeuf_creve'),
  eclot: (e, S) => S.la('oeuf_eclot'),
  jet: (e, S) => S.la('matriarche_jet'),
  splat: (e, S) => S.la('toile_touche'),
  englue: (e, S) => S.la('toile_englue'),
  emballe: (e, S) => S.la('cocon_emballe'),
  cocon: (e, S) => S.la('cocon_coup'),
  debat: (e, S) => S.la('cocon_coup'),
  libere: (e, S) => S.la('cocon_libere'),
  bond: (e, S) => S.la('matriarche_bond'),
  crache: (e, S) => S.la(e.q === 'poison' ? 'matriarche_crache_poison' : 'matriarche_crache_toile'),
  etale: (e, S) => S.la(e.q === 'braise' ? 'feu_prend' : e.q === 'poison' ? 'poison_etale' : 'toile_etale', e.q === 'braise' ? { vol: 0.45, ecart: 0.12 } : undefined),
  // Engloutisseuse
  gerbe: (e, S) => { S.la('pieuvre_gerbe'); S.la(S.boss.sortie ? 'pieuvre_gronde' : 'pieuvre_cri', { retard: 0.35, varie: 0 }); S.boss.sortie = 1; },
  sort: (e, S) => S.la('tentacule_sort'),
  jaillit: (e, S) => S.la('tentacule_jaillit'),
  claque: (e, S) => S.jouer('tentacule_claque', { x: (e.x + e.x2) / 2, y: (e.y + e.y2) / 2 }),
  tranche: (e, S) => S.la('tentacule_tranchee'),
  entaille: (e, S) => S.la(e.q === 'maillon' ? '' : e.q === 'astre' || e.q === 'roc' ? 'astre_touche' : e.q === 'main' ? 'rampant_touche' : e.q === 'corde' ? 'corde_coup' : S.lieu === 'jumeaux' ? 'chaine_coup' : 'tentacule_touche', { ecart: 0.07 }),
  encre: (e, S) => S.la('pieuvre_crache'),
  tache: (e, S) => S.la('encre_tache'),
  maree: (e, S) => { if (e.st === 'monte') S.jouer('maree_monte'); if (e.st === 'descend') S.jouer('maree_descend'); },
  agrippe: (e, S) => S.la(['centaure', 'jumeaux', 'rampant'].includes(S.lieu) ? '' : S.serre(e) ? 'etreinte' : 'noye_agrippe'),
  degage: (e, S) => S.la(S.lieu === 'centaure' ? 'corde_coup' : !S.mien ? '' : S.lieu === 'jumeaux' ? 'chaine_coup' : S.lieu === 'rampant' ? 'rejeton_frappe' : 'pas_eau', { vol: S.lieu === 'rampant' ? 0.7 : 1.5 }),
  lache: (e, S) => S.la(S.lieu === 'centaure' ? 'corde_casse' : S.lieu === 'jumeaux' || S.lieu === 'rampant' ? '' : 'tentacule_sort', { vol: 0.8 }),
  // Centaure et gladiateurs (voir aussi SILENCES)
  bloque: (e, S) => S.la('bouclier_bloque'),
  lance: (e, S) => { if (e.q === 'c_glace') S.la('fleche_glacante', COPIE); else S.la({ fleche: 'arc_lache', plume: 'plume_lancee', mot: 'grimoire_crache', croc: 'croc_lance' }[e.q]); },
  tombe: (e, S) => S.la(e.q === 'croc' ? '' : S.lieu !== 'archiviste' ? e.q === 'filet' || e.q === 'lasso' ? '' : 'fleche_plante' : e.q === 'mot' || e.q === 'c_feu' ? '' : 'plume_plante'),
  ruade: (e, S) => S.la('ruade'),
  corde: (e, S) => S.la('corde_casse'),
  ricoche: (e, S) => S.la('hache_ricoche'),
  signal: (e, S) => S.la('signal'),
  essouffle: (e, S) => S.jouer('foule_acclame', { retard: 0.15 }),
  colonne: (e, S) => { if (S.lieu === 'rampant') return S.la('colonne_croule'); S.la('colonne_brise'); S.jouer('foule_acclame', { retard: 0.7 }); },
  elance: (e, S) => S.la(S.lieu === 'jumeaux' ? 'jumeaux_ruee' : 'centaure_ruee'),
  derape: (e, S) => S.la('centaure_derape'),
  // Archiviste et grimoires
  lit: (e, S) => S.la('archiviste_lit'),
  page: (e, S) => S.la('page_copiee', { varie: 0, ecart: 0.12 }),
  coupe: (e, S) => S.la('fil_coupe'),
  incante: (e, S) => S.la('archiviste_incante'),
  copie: (e, S) => S.la(COPIES.part[e.p], COPIE),
  magie: (e, S) => { if (MAGIES[e.q]) S.la(MAGIES[e.q], { vol: e.q === 'malediction' ? 0.6 : 1 }); else S.la(COPIES.tombe[e.q], COPIE); },
  eclair: (e, S) => S.jouer('chaine_eclairs', { x: e.pts.at(-1)[0], y: e.pts.at(-1)[1], ...COPIE }),
  arrache: (e, S) => S.la(S.lieu === 'jumeaux' ? 'frere_arrache' : 'page_arrachee', { varie: 0 }),
  muet: (e, S) => S.la('silence_tombe', { ecart: 0.3, vol: 0.7 }),
  vole: (e, S) => S.la('pouvoir_vole', { varie: 0 }),
  rendu: (e, S) => S.la('pouvoir_rendu', { varie: 0 }),
  dechire: (e, S) => S.la('archiviste_dechire', { varie: 0 }),
  epuise: (e, S) => S.la('archiviste_epuise', { varie: 0 }),
  repli: (e, S) => S.la('archiviste_repli'),
  // Quand il revient au milieu de ses illusions (i), un seul son pour tous, au centre de la salle : l'oreille ne doit pas dire où est le vrai
  retour: (e, S) => S.la(e.i ? '' : 'archiviste_retour'),
  mirage: (e, S) => S.la('archiviste_mirage', { varie: 0 }),
  dedouble: (e, S) => S.la('archiviste_retour', { vol: 1.2 }),
  fend: (e, S) => S.la('copie_brisee'),
  gronde: (e, S) => S.la('archiviste_ordonne'),
  range: (e, S) => S.jouer('rayonnages_glissent', { varie: 0 }),
  // Jumeaux du bourreau (voir aussi suivreJumeaux)
  fauche: (e, S) => S.la('couperet_fauche'),
  billot: (e, S) => S.la('couperet_billot'),
  croche: (e, S) => S.la('croc_mord'),
  couvre: (e, S) => S.la('plaie_couverte'),
  sert: (e, S) => S.la('billot_appel', { varie: 0 }),
  echappe: (e, S) => S.la('croc_libere'),
  plante: (e, S) => S.la('croc_plante'),
  duo: (e, S) => S.la('jumeaux_appel', { varie: 0 }),
  fronde: (e, S) => S.la('fronde_part'),
  cogne: (e, S) => S.la('jumeaux_cognent'),
  recolle: (e, S) => S.la('jumeaux_recolle'),
  separe: (e, S) => S.la('jumeaux_separe'),
  coud: (e, S) => S.la('jumeaux_recolle', { vol: 0.6 }),
  coupefil: (e, S) => S.la('fil_tranche'),
  designe: (e, S) => S.la('croc_vise', { retard: 0.4 }),
  enchaine: (e, S) => S.la('fers_ferment'),
  grince: (e, S) => S.la('trappe_grince'),
  trappe: (e, S) => S.la('trappe_ouvre'),
  fosse: (e, S) => S.la('trappe_chute'),
  couve: (e, S) => S.la('rigole_couve', { varie: 0 }),
  flambe: (e, S) => S.la('rigole_flambe'),
  brisee: (e, S) => S.la('chaine_brisee'),
  lame: (e, S) => S.la('lame_tombe', { varie: 0 }),
  genoux: (e, S) => S.la('jumeaux_genoux', { varie: 0 }),
  survivant: (e, S) => S.la('jumeaux_survivant', { varie: 0 }),
  grandit: (e, S) => S.la('jumeaux_grandit', { varie: 0 }),
  raccroche: (e, S) => S.la('frere_raccroche'),
  // Le Rampant et le puits
  torche: (e, S) => S.la({ prise: 'torche_prise', posee: 'torche_posee', tombe: 'torche_posee' }[e.q]),
  eteint: (e, S) => S.la('feu_eteint'),
  allume: (e, S) => S.la('feu_prend'),
  chute: (e, S) => S.la(e.q === 'pieux' ? '' : 'vide_chute'),
  empale: (e, S) => S.la('pieux'),
  tremble: (e, S) => S.la('dalle_tremble'),
  effondre: (e, S) => S.la('dalle_effondre'),
  decroche: (e, S) => S.la('chaine_rompt'),
  cage: (e, S) => S.la('cage_tombe'),
  ecrase: (e, S) => S.la('rampant_ecrase'),
  glisse: (e, S) => S.la('rampant_glisse'),
  hisse: (e, S) => S.la('rampant_grimpe'),
  precipite: (e, S) => S.la('rampant_precipite'),
  abime: (e, S) => S.la('rampant_abime'),
  remonte: (e, S) => S.la('rampant_grimpe', { vol: 0.8, vitesse: 0.9 }),
  mains: (e, S) => S.la('mains_saisissent'),
  rampe: (e, S) => S.la('rejeton_reveil'),
  grille: (e, S) => S.la('grille_leve'),
  porte: (e, S) => S.la('porte_ouvre'),
  scelle: (e, S) => S.la('herse_tombe'),
  revers: (e, S) => S.la('rampant_revers'),
  projete: (e, S) => S.la('projete'),
  inspire: (e, S) => S.la('rampant_inspire'),
  souffle: (e, S) => S.la('rampant_souffle'),
  guette: (e, S) => S.la('rampant_guette'),
  avale: (e, S) => S.la('rampant_avale'),
  recrache: (e, S) => S.la('rampant_recrache'),
  manque: (e, S) => S.la('rampant_manque'),
  tend: (e, S) => S.la('rampant_arme'),
  fonce: (e, S) => S.la('rampant_revers', { vol: 0.6, vitesse: 0.85 }),
  etouffe: (e, S) => S.la('rampant_etouffe'),
  decouvre: (e, S) => { S.la('rampant_lache'); S.la('feu_prend', { retard: 0.05 }); },
  tapit: (e, S) => S.la('rampant_guette'),
  griffe: (e, S) => S.la('rampant_revers', { vol: 0.55, vitesse: 1.25 }),
  happe: (e, S) => S.la('mains_saisissent'),
  delivre: (e, S) => S.la('rampant_lache'),
  grimpe: (e, S) => S.la('rampant_grimpe'),
  poussiere: (e, S) => S.la('rampant_poussiere'),
  retombe: (e, S) => S.la('rampant_retombe'),
  dresse: (e, S) => S.la('rampant_dresse'),
  paumes: (e, S) => S.la('rampant_paumes'),
  renverse: (e, S) => S.la('projete', { vol: 0.7 }),
  contracte: (e, S) => S.la('rampant_contracte'),
  crachebraise: (e, S) => S.la('rampant_crache'),
  retourne: (e, S) => S.la('rampant_retourne'),
  percute: (e, S) => S.la('rampant_percute'),
  // Le Mangeur d'astres. Ses planètes tirent en silence : avec des centaines de tirs, on n'entendrait plus rien d'autre
  pose: (e, S) => S.la('astre_pose'),
  astrebrise: (e, S) => S.la('astre_brise'),
  decouvert: (e, S) => S.la(e.n ? '' : 'mangeur_decouvert', { retard: 0.1, varie: 0 }),
  empoigne: (e, S) => S.la('astre_empoigne'),
  jette: (e, S) => S.la('astre_lance'),
  rebond: (e, S) => S.la('astre_rebond'),
  felee: (e, S) => S.la('astre_fele'),
  piquee: (e, S) => S.la('etoile_piquee', { varie: 0 }),
  embrase: (e, S) => S.la('figure_brule'),
  vague: (e, S) => S.la('maree_vague'),
  gele: (e, S) => S.la('temps_gele', { varie: 0 }),
  reflue: (e, S) => S.la('temps_reflue'),
  trou: (e, S) => S.la('trou_nait', { varie: 0 }),
  trououvert: (e, S) => S.la('trou_ouvre'),
  trouferme: (e, S) => S.la('trou_ferme'),
  trouavale: (e, S) => S.la('trou_avale', { varie: 0 }),
  leve: (e, S) => S.la('mangeur_arme'),
  appelle: (e, S) => S.la('mangeur_appelle'),
  etoile: (e, S) => S.la('etoile_tombe'),
  souleve: (e, S) => S.la('rochers_levent'),
  disperse: (e, S) => S.la('roc_brise'),
  eclate: (e, S) => S.la('roc_brise'),
  baille: (e, S) => S.la('mangeur_baille'),
  referme: (e, S) => S.la('mangeur_arme'),
  mord: (e, S) => S.la('mangeur_mord'),
  aligne: (e, S) => S.la('rayon_charge', { varie: 0 }),
  rayon: (e, S) => S.la('rayon_part'),
  avaletout: (e, S) => S.la('mangeur_avale', { varie: 0 }),
  supernova: (e, S) => S.la('supernova', { varie: 0 }),
  pulse: (e, S) => S.la('nova_pulse'),
  seteint: (e, S) => S.la('mangeur_eteint', { varie: 0 }),
  cometetir: (e, S) => S.la('comete_tir'),
  renvoi: (e, S) => S.la('renvoi'),
  // déroulé de la partie
  episode: (e, S) => S.jouer('debut', { varie: 0 }),
  phase: (e, S) => { if (e.phase === 'niveau') S.jouer('niveau_sup', { varie: 0 }); if (e.phase === 'victoire') S.jouer('victoire', { retard: 2.2, varie: 0 }); if (e.phase === 'echec') S.jouer('echec', { retard: 0.5, varie: 0 }); },
};

/**
 * @param reglages   contenu de data/sons.json
 * @param ecran      (x, y) → position à l'écran en pixels, pour placer un son à gauche ou à droite
 * @param mouille    (x, y, niveau) → vrai si l'eau de la crypte recouvre cet endroit
 * @param brasier    (rigoles en feu, point) → l'endroit en feu le plus proche (niveau 6)
 */
export function creerSons({ reglages = {}, ecran = () => ({ x: innerWidth / 2 }), mouille = () => false, brasier }) {
  const R = { general: 1, groupes: {}, portee: {}, volumes: {}, echo: {}, ...reglages }, VOLUMES = Object.assign({}, ...Object.values(R.volumes));      // rangés par boss dans le fichier
  const prefs = (() => { try { return { volume: 0.8, muet: false, ...JSON.parse(localStorage.getItem(CLE)) }; } catch { return { volume: 0.8, muet: false }; } })();
  const banque = new Map(), echos = {}, abonnes = new Set(), joues = {};
  let ctx = null, N = null, atelier = null, demande = '', lieu = '', tempo = 1, numero = 0, panne = false;
  let oreille = { x: 480, y: 320 }, dernierE = null, boss = {};
  const boucles = new Map(), marches = new Map(), suivis = { te: new Map(), z: new Map(), m: new Map() };

  // ---------- préparation ----------
  function recevoir({ data: m }) {
    if (m.fini) return prevenir();
    if (m.salle) { echos[m.salle] = m.voies; if (m.salle === lieu) changerEcho(); return; }
    const b = new AudioBuffer({ length: m.voies[0].length, numberOfChannels: m.voies.length, sampleRate: 44100 });
    m.voies.forEach((v, i) => b.copyToChannel(v, i));
    const s = banque.get(m.nom) || { groupe: m.groupe, boucle: m.boucle, fort: m.fort, sons: [], actifs: 0, quand: -9, der: -1 };
    s.sons.push(b); banque.set(m.nom, s);
  }
  /** Demande les sons de ces groupes, dans cet ordre */
  function preparer(...groupes) {
    if (demande === groupes.join()) return;
    demande = groupes.join();
    try {
      if (!atelier) { atelier = new Worker('/js/atelier-sons.js', { type: 'module' }); atelier.onmessage = recevoir; atelier.onerror = e => console.warn('Sons indisponibles : ' + (e.message || 'atelier-sons.js')); }
      atelier.postMessage({ groupes });
    } catch (e) { console.warn('Sons indisponibles : ' + e.message); }
  }
  /** Les sons communs, ceux de cette arène, puis ceux de la suivante */
  function preparerArene(ar) { const l = Object.values(ARENES), g = ARENES[ar] || l[0]; preparer('commun', g, l[(l.indexOf(g) + 1) % l.length]); }

  // Le navigateur n'autorise le son qu'après un geste du joueur
  function reveiller() {
    if (panne) return;
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { ctx = new C({ latencyHint: 'interactive' }); } catch (e) { return console.warn('Sons indisponibles : ' + e.message); }
    const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
    N = { sortie: gain(0), presse: ctx.createDynamicsCompressor(), monde: ctx.createBiquadFilter(), echo: ctx.createConvolver(), retour: gain(0), bus: {}, efface: {} };
    Object.assign(N.monde, { type: 'lowpass' }); N.monde.frequency.value = 20000; N.monde.Q.value = 0.5;
    for (const [k, v] of Object.entries({ threshold: -10, knee: 8, ratio: 4, attack: 0.004, release: 0.2 })) N.presse[k].value = v;
    N.monde.connect(N.presse); N.presse.connect(N.sortie); N.sortie.connect(ctx.destination);
    N.echo.connect(N.retour); N.retour.connect(N.monde);
    for (const g of ['boss', 'ennemis', 'joueurs', 'ambiance', 'interface']) {
      N.bus[g] = gain(R.groupes[g] ?? 1); N.efface[g] = gain(1); N.bus[g].connect(N.efface[g]);
      N.efface[g].connect(g === 'interface' ? N.presse : N.monde);
      if (g !== 'interface' && g !== 'ambiance') N.efface[g].connect(N.echo);
    }
    regler(); changerEcho();
  }
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, reveiller, { capture: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden || panne ? ctx.suspend() : ctx.resume(); });

  function changerEcho() {
    const v = echos[lieu];
    if (!N || !v) return;
    const b = ctx.createBuffer(v.length, v[0].length, ctx.sampleRate);      // un écho doit avoir la fréquence de la carte son, contrairement aux autres sons
    v.forEach((x, i) => b.copyToChannel(x, i)); N.echo.buffer = b; N.retour.gain.value = R.echo[lieu] ?? 0.3;
  }
  function regler() { if (N) N.sortie.gain.setTargetAtTime(prefs.muet ? 0 : R.general * prefs.volume ** 2, ctx.currentTime, 0.03); }
  function prevenir() { for (const f of abonnes) f(api); }
  function enregistrer() { regler(); prevenir(); try { localStorage.setItem(CLE, JSON.stringify(prefs)); } catch { /* navigation privée */ } }

  // ---------- jouer ----------
  const actif = () => ctx && ctx.state === 'running';
  // Volume selon la distance au joueur, et côté de l'écran. Sans position, le son est au centre
  function placer(groupe, x, y) {
    if (x === undefined) return { g: 1, p: 0 };
    const d = hyp(x - oreille.x, y - oreille.y) / (R.portee[groupe] || 500);
    return { g: 1 / (1 + d * d), p: cl(ecran(x, y).x / innerWidth * 2 - 1, -1, 1) * 0.65 };
  }
  function brancher(s, tampon, v, p) {
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = tampon; g.gain.value = v; src.connect(g);
    let pan = null, fin = g;
    if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); pan.pan.value = p; g.connect(pan); fin = pan; }
    fin.connect(N.bus[s.groupe]);
    return { src, g, pan, fin };
  }
  /**
   * Joue un son une fois. vol, vitesse : multiplicateurs ; retard en secondes ; varie : écart de hauteur au hasard ;
   * ecart : temps minimum entre deux départs du même son ; max : exemplaires en même temps
   */
  function jouer(nom, { x, y, vol = 1, vitesse = 1, retard = 0, varie = 0.05, ecart = 0.045, max = 5 } = {}) {
    const s = banque.get(nom);
    if (!actif() || !s) return false;
    const t = ctx.currentTime + retard, { g, p } = placer(s.groupe, x, y), v = vol * g * (VOLUMES[nom] ?? 1);
    if (Math.abs(t - s.quand) < ecart || s.actifs >= max || v < 0.004) return false;
    let i = Math.floor(Math.random() * s.sons.length); if (i === s.der) i = (i + 1) % s.sons.length;      // jamais deux fois de suite la même variante
    s.quand = t; s.der = i; s.actifs++; joues[nom] = (joues[nom] || 0) + 1;
    const n = brancher(s, s.sons[i], v, p);
    n.src.playbackRate.value = cl(vitesse * (s.groupe === 'boss' ? tempo : 1) * (1 + (Math.random() * 2 - 1) * varie), 0.3, 3);
    n.src.onended = () => { s.actifs--; n.fin.disconnect(); };
    n.src.start(t);
    // Un grand coup du boss : le reste baisse un instant pour qu'on l'entende bien
    if (s.fort && v > 0.2) for (const k of ['ennemis', 'joueurs', 'ambiance']) { const a = N.efface[k].gain; a.cancelScheduledValues(t); a.setTargetAtTime(0.55, t, 0.03); a.setTargetAtTime(1, t + Math.min(1.2, s.sons[i].duration * 0.5), 0.35); }
    return true;
  }
  /** Tient une boucle : à rappeler à chaque image, elle s'éteint dès qu'on cesse. cle : une boucle par clé */
  function tenir(nom, cle, { x, y, vol = 1, vitesse = 1, fondu = 0.12 } = {}) {
    const s = banque.get(nom);
    if (!actif() || !s) return;
    const { g, p } = placer(s.groupe, x, y), v = vol * g * (VOLUMES[nom] ?? 1), t = ctx.currentTime;
    let l = boucles.get(cle);
    if (!l) {
      l = { ...brancher(s, s.sons[0], 0, p), nom, fondu }; joues[nom] = (joues[nom] || 0) + 1;
      l.src.loop = true; l.src.start(t, Math.random() * s.sons[0].duration); boucles.set(cle, l);
    }
    l.vu = numero;
    l.g.gain.setTargetAtTime(v, t, fondu); l.pan?.pan.setTargetAtTime(p, t, 0.05); l.src.playbackRate.setTargetAtTime(vitesse * (s.groupe === 'boss' ? tempo : 1), t, 0.05);
  }
  function lacher(cle, l) { const t = ctx.currentTime; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, l.fondu); l.src.stop(t + l.fondu * 6); l.src.onended = () => l.fin.disconnect(); boucles.delete(cle); }
  function balayer() { for (const [cle, l] of boucles) if (numero - l.vu > 1) lacher(cle, l); }

  // ---------- événements ----------
  // S : ce que les lignes d'EVENEMENTS peuvent demander
  const S = {
    jouer, mien: false, get lieu() { return lieu; }, get boss() { return boss; }, get monstre() { return MONSTRES[lieu]; }, ici: null,
    la: (nom, o) => nom && jouer(nom, { x: S.ici.x, y: S.ici.y, ...o }),
    serre: e => (dernierE?.te || []).some(T => T.k === 'etreinte' && hyp(T.x - e.x, T.y - e.y) < 60),      // tenu par un tentacule plutôt que par un noyé
  };
  function evenement(e, moi) {
    if (!actif() || !EVENEMENTS[e.k] || e.mu) return;
    S.mien = estMien(e, moi); S.ici = e;
    if (!S.mien && !PARTAGES.includes(e.k)) return;
    EVENEMENTS[e.k](e, S);
  }
  /** Attaque ou esquive du joueur local, au moment où il la fait */
  function geste(quoi, p) {
    const o = { x: p.x, y: p.y };
    if (quoi === 'attaque') jouer({ mage: 'tir_feu', barbare: 'coup_hache', paladin: 'coup_marteau' }[p.p] || 'tir_arc', o);
    else jouer({ mage: 'teleportation', paladin: 'charge_bouclier' }[p.p] || 'roulade', o);
  }

  // ---------- image ----------
  // Distance parcourue depuis le dernier pas : un pas tous les « long » pixels
  function marcher(cle, o, long, f) {
    const m = marches.get(cle);
    if (!m) return marches.set(cle, { x: o.x, y: o.y, l: long / 2, vu: numero });
    const d = hyp(o.x - m.x, o.y - m.y); m.x = o.x; m.y = o.y; m.vu = numero;
    if (d > 60) return;      // il a changé de place d'un coup
    m.l += d;
    if (m.l >= long) { m.l %= long; f(); }
  }
  // Appelle neuf(o) pour chaque objet qui apparaît et change(o, avant) quand son état change
  function suivre(table, liste, etat, change) {
    const vus = new Set();
    for (const o of liste || []) { vus.add(o.id); const v = etat(o), a = table.get(o.id); if (a !== v) { table.set(o.id, v); change(o, a); } }
    for (const id of table.keys()) if (!vus.has(id)) table.delete(id);
  }

  function suivreBoss(b, E, dt) {
    if (!b || b.d > 0) { boss = {}; tempo = 1; return; }
    if (boss.k !== b.k) boss = { k: b.k, st: '', hp: b.hp, perdu: 0, plainte: 0, sortie: 0 };
    tempo = b.ra ? 0.82 : 1;      // ralenti par une parade parfaite : sa voix aussi
    if (b.k === 'jumeaux') return suivreJumeaux(b, boss, dt);
    const o = { x: b.x, y: b.y }, change = boss.st !== b.st, B = boss, etats = ETATS[b.k] || {}, tenu = BOUCLES[b.k]?.[b.st];
    if (change) {
      B.st = b.st; B.vr = 0;
      if (b.st === 'swind' || b.st === 'leap') B.coup = b.st;
      if (etats[b.st]) jouer(etats[b.st], { ...o, varie: 0.03, ecart: 0.3 });
    }
    if (tenu) tenir(tenu, 'boss', o);
    // Direction verrouillée : le signal pour s'écarter
    if (b.vr && !B.vr && b.k === 'gardien') jouer('gardien_verrouille', o);
    B.vr = b.vr;
    // Il se plaint quand il a perdu assez de vie d'un coup
    B.perdu += Math.max(0, B.hp - b.hp); B.hp = b.hp; B.plainte -= dt;
    if (B.perdu > b.hm * 0.045 && B.plainte <= 0) { B.perdu = 0; B.plainte = 3; if (['gardien', 'matriarche', 'archiviste'].includes(b.k)) jouer(b.k + '_douleur', o); }      // la pieuvre et le centaure encaissent en silence : Eymeric a retiré ces sons
    if (b.k === 'gardien') { if (!(b.z > 0)) marcher('boss', b, b.st === 'charge' ? 66 : 46, () => jouer('gardien_pas', { ...o, vol: b.st === 'charge' ? 1.5 : 1 })); }
    if (b.k === 'matriarche') {
      if (b.st === 'plafond' || b.st === 'chute') tenir('matriarche_plafond', 'plafond');      // sans position, et jusqu'à l'impact : rien ne dit où ni quand elle tombe
      else if (b.st !== 'monte' && b.st !== 'entree') marcher('boss', b, 24, () => jouer('matriarche_pattes', o));
    }
    if (b.k === 'centaure') suivreCentaure(b, o, B, dt);
    if (b.k === 'mangeur' && b.tn?.[3]) tenir('trou_gronde', 'trou', { x: b.tn[0], y: b.tn[1], vitesse: 1.15 - b.tn[2] / 130, fondu: 0.4 });      // plus il est gros, plus il gronde grave
    if (b.k === 'rampant' && !b.z) marcher('boss', b, b.st === 'envers' ? 52 : 40, () => jouer('rampant_pas', { ...o, ecart: 0.03, vol: b.st === 'envers' || b.st === 'grimpe' ? 1.7 : 1 }));      // dans le noir, ses mains sur la pierre disent seules où il est
  }
  /** Jumeaux : chaque frère a ses gestes et ses pas ; à deux, une boucle par phase (le treuil accélère pendant l'exécution). Le compte à rebours bat chaque seconde */
  function suivreJumeaux(b, B, dt) {
    const etats = ETATS.jumeaux, tenus = BOUCLES.jumeaux, lent = b.fr.some(f => f.ra) ? 0.82 : 1; B.etats = B.etats || []; tempo = lent;
    b.fr.forEach((f, i) => {
      const o = { x: f.x, y: f.y }, gros = f.gr ? 0.8 : 1;
      if (B.etats[i] !== f.st) { B.etats[i] = f.st; if (etats[f.st]) jouer(etats[f.st], { ...o, vitesse: gros, varie: 0.03, ecart: 0.3 }); }
      if (f.st === 'moulinet' || f.st === 'hisse') tenir(tenus[f.st], 'frere' + i, { ...o, vitesse: gros });
      if (!['genoux', 'mort', 'vol', 'tournoie'].includes(f.st) && !(f.z > 0)) marcher('frere' + i, f, f.gr ? 56 : 44, () => jouer('jumeaux_pas', { ...o, vitesse: gros, vol: f.gr ? 1.6 : 1 }));
    });
    if (tenus[b.sc]) tenir(tenus[b.sc], 'duo', { x: b.sx ?? b.x, y: b.sy ?? b.y, vitesse: b.sc === 'tire' ? 1 + 0.4 * cl(1 - b.tm / (b.td || 1), 0, 1) : 1 });
    const n = b.su === undefined ? 0 : Math.ceil(b.su);
    if (n !== B.reste) { B.reste = n; if (n > 0) jouer('sursis_bat', { varie: 0, vitesse: 1 + 0.07 * Math.max(0, 4 - n) }); }
  }
  function suivreCentaure(b, o, B, dt) {
    // Au galop, trois sabots puis un silence ; au trot, un pas régulier
    const v = Math.max(60, b.v || 200), vif = v > 140;
    marcher('boss', b, vif ? 105 : 31, () => { const c = Math.min(0.5, 105 / v); for (const [i, k] of (vif ? [0, 0.18, 0.36] : [0]).entries()) jouer('sabot', { ...o, retard: k * c, vol: (vif ? 1 : 0.75) * (i === 2 ? 1.2 : 1), ecart: 0.02, max: 9, varie: 0.1 }); });
    if (b.st === 'trot') { B.souffle = (B.souffle ?? 0.15) - dt; if (B.souffle <= 0) { B.souffle = 0.95; jouer('centaure_souffle', o); } } else B.souffle = undefined;
    if (b.st === 'galop') { B.naseaux = (B.naseaux ?? 2) - dt; if (B.naseaux <= 0) { B.naseaux = 3 + Math.random() * 3; jouer('centaure_renacle', { ...o, vol: 0.7 }); } }
    // Double hache : la lame passe à chaque demi-tour
    if (b.st === 'tournoie' && b.ha !== undefined) { const d = Math.abs(Math.atan2(Math.sin(b.ha - (B.lame ?? b.ha)), Math.cos(b.ha - (B.lame ?? b.ha)))); B.lame = b.ha; B.tour = (B.tour ?? 9) + d; if (B.tour > 2.6) { B.tour = 0; jouer('hache_passe', o); } } else B.lame = B.tour = undefined;
    // Arc : il retend la corde entre deux flèches. Dans le nuage de sable, on ne l'entend pas : la flèche doit surprendre
    if (b.st === 'tir' && !b.vo && b.tm > (B.tm ?? 9) + 0.05) jouer('arc_tend', { ...o, vitesse: cl(0.42 / Math.max(0.1, b.tm), 0.8, 2) });
    B.tm = b.tm;
  }

  /** À appeler à chaque image. E : état affiché, ou null hors d'une partie */
  function image(dt, E, moi) {
    numero++;
    if (!E) { if (boucles.size) balayer(); if (lieu) { lieu = ''; boss = {}; marches.clear(); for (const t of Object.values(suivis)) t.clear(); } dernierE = null; return; }
    const l = ARENES[E.ar || 'arene_ep1'] || '';
    if (l !== lieu) { lieu = l; preparerArene(E.ar); changerEcho(); }
    dernierE = E;
    const me = E.j.find(j => j.id === moi), eau = E.ea ? E.ea.n : 0;
    if (me) oreille = { x: me.x, y: me.y };
    if (!actif()) return;
    // Aveuglé par l'encre, réduit au silence ou à terre : tout s'étouffe
    N.monde.frequency.setTargetAtTime(me && me.e !== 'ok' ? 1500 : me?.en > 0 ? 750 : me?.si > 0 ? 1700 : 20000, ctx.currentTime, 0.12);

    tenir('ambiance_' + lieu, 'ambiance', { fondu: 0.8, vitesse: E.b?.fu && !(E.b.d > 0) ? 1.06 : 1 });
    if (eau > 0.02) tenir('clapotis', 'eau', { vol: Math.min(1, eau * 1.4), fondu: 0.5 });
    if (me && me.e === 'ok' && me.hp < me.hm * 0.3) tenir('coeur', 'coeur', { vol: cl(1.25 - me.hp / me.hm * 2.5, 0.5, 1.2), vitesse: cl(1.35 - me.hp / me.hm, 1, 1.3) });

    suivreBoss(E.b, E, dt);
    // Pas du joueur local, selon le sol
    for (const j of E.j) if (j.id === moi && j.mv && j.e === 'ok' && !(j.ro > 0) && !j.pr && !j.co) marcher('j' + j.id, j, 36, () => jouer(lieu === 'centaure' ? 'pas_sable' : lieu === 'archiviste' ? 'pas_bois' : eau > 0 && mouille(j.x, j.y, eau) ? 'pas_eau' : 'pas_pierre', { x: j.x, y: j.y, max: 6 }));
    // Coups des monstres (les gladiateurs et les grimoires ont leur événement)
    suivre(suivis.m, E.m, m => (m.at > 0 ? 1 : 0), (m, a) => { if (m.at > 0 && a === 0 && lieu !== 'centaure' && lieu !== 'archiviste') jouer({ gardien: 'squelette_frappe', matriarche: 'araignee_frappe', pieuvre: 'noye_agrippe', jumeaux: m.k === 'boulet' ? 'boulet_tourne' : 'condamne_frappe', rampant: 'rejeton_frappe' }[lieu], { x: m.x, y: m.y, vol: lieu === 'pieuvre' ? 0.6 : 1 }); });
    // Zones au sol : météore qui tombe, pluie de flèches
    suivre(suivis.z, E.z, z => (z.d > 0 ? 1 : 0), z => { if (z.de !== undefined && z.de !== moi) return; if (z.k === 'm' && z.d > 0) jouer('meteore', { x: z.x, y: z.y, varie: 0, vitesse: 0.9 / (z.dt || 0.9) }); if (!z.k && !(z.d > 0)) jouer('pluie_tombe', { x: z.x, y: z.y }); });
    // Nappe de poison la plus proche
    let n = null, nd = 1e9; for (const o of E.n || []) if (o.k === 'poison' && !(o.v > 0)) { const d = hyp(o.x - oreille.x, o.y - oreille.y); if (d < nd) { nd = d; n = o; } }
    if (n) tenir('poison', 'poison', { x: n.x, y: n.y, fondu: 0.3 });
    if (E.pg?.rk >= 1 && brasier) tenir('rigole_brule', 'rigoles', { ...brasier(E.pg.ri, oreille), fondu: 0.35 });
    if (me && me.e === 'ok' && me.no > 0.3) tenir('noir_murmure', 'noir', { vol: cl((me.no - 0.3) * 1.6, 0, 1), fondu: 0.25 });      // niveau 7 : les mains approchent
    // Tentacules
    suivre(suivis.te, E.te, T => T.st, (T, a) => { const q = { x: T.x, y: T.y }; if (TENTACULES[T.st]) jouer(TENTACULES[T.st], q); });
    for (const T of E.te || []) { if (T.st === 'tourne') tenir('tentacule_balaye', 'te' + T.id, { x: T.x, y: T.y }); if (T.st === 'remous') tenir('remous', 'te' + T.id, { x: T.x, y: T.y }); }
    // Hache en vol, joueur traîné au lasso
    for (const q of E.tr || []) if (q.k === 'hache') tenir('hache_vol', 'hache', { x: q.x, y: q.y, fondu: 0.04 });
    const traine = E.b?.lx && E.j.find(j => j.id === E.b.lx.j); if (traine) tenir('traine', 'traine', { x: traine.x, y: traine.y });

    for (const [cle, m] of marches) if (numero - m.vu > 30) marches.delete(cle);
    balayer();
  }

  // Un ennui de son ne doit jamais arrêter le jeu : on le signale une fois et on continue en silence
  const sur = f => (...a) => { if (panne) return; try { f(...a); } catch (e) { panne = true; ctx?.suspend(); console.warn('Sons coupés : ' + e.stack); } };
  const api = {
    preparer, preparerArene, evenement: sur(evenement), geste: sur(geste), image: sur(image), jouer, tenir,
    get volume() { return prefs.volume; }, set volume(v) { prefs.volume = cl(v, 0, 1); prefs.muet = false; enregistrer(); },
    get muet() { return prefs.muet; }, set muet(v) { prefs.muet = !!v; enregistrer(); },
    /** f est appelée quand le volume change ou quand des sons sont prêts */
    abonner(f) { abonnes.add(f); f(api); },
    arreter() { for (const [cle, l] of boucles) lacher(cle, l); },
    banque, joues, get audio() { return ctx && { ctx, ...N }; },      // pour la page d'écoute et les essais
  };
  return api;
}

/** Curseur de volume et bouton muet, à placer dans un écran */
export function reglageSon(el, sons) {
  const nom = document.createElement('label'), r = document.createElement('input'), b = document.createElement('button'), t = document.createElement('span');
  t.textContent = 'Son'; Object.assign(r, { type: 'range', min: 0, max: 100, step: 5 }); r.setAttribute('aria-label', 'Volume du son'); b.type = 'button';
  nom.append(t, r); el.append(nom, b);
  r.oninput = () => { sons.volume = r.value / 100; };
  r.onchange = () => sons.jouer('choix');      // on entend le niveau choisi
  b.onclick = () => { sons.muet = !sons.muet; if (!sons.muet) sons.jouer('clic'); };
  sons.abonner(() => { r.value = Math.round(sons.volume * 100); b.textContent = sons.muet ? 'Remettre le son' : 'Couper le son'; el.classList.toggle('muet', sons.muet); });
}
