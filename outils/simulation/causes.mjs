// Nom affiché pour l'origine d'un coup, notée par mesure.mjs sous la forme 'fichier/fonction:détail'.
// On cherche d'abord la clé entière, puis sans le détail. Une attaque absente d'ici s'affiche avec le nom de sa fonction : rien ne se perd.

const MONSTRES = { squelette: 'Squelettes', araignee: 'Araignées', venimeuse: 'Araignées venimeuses', noye: 'Noyés', retiaire: 'Rétiaires', hoplomaque: 'Hoplomaques', mirmillon: 'Mirmillons',
  condamne: 'Condamnés', boulet: 'Condamnés au boulet', rejeton: 'Rejetons', grimoire: 'Grimoires', scelle: 'Grimoires scellés' };
const COPIES = { volee: 'volée', c_fleche: 'volée', c_percante: 'flèche perçante', c_glace: 'flèche glaçante', pluie_de_fleches: 'pluie de flèches', tourbillon: 'tourbillon', charge: 'charge', fracas: 'fracas', defi: 'défi', defi_eclat: 'défi',
  boule_de_feu: 'boule de feu', nova_de_givre: 'nova de givre', meteore: 'météore', sol_consacre: 'sol consacré', bouclier_sacre: 'bouclier sacré' };

const NOMS = {
  ami: 'Tir ami',
  // Niveau 1
  'partie/impact:swind': 'Gardien : tourbillon', 'partie/impact:leap': 'Gardien : saut', 'partie/percuter:charge': 'Gardien : charge', 'partie/sauter': 'Squelettes explosifs',
  // Niveau 2
  'matriarche/stepJets': 'Matriarche : jets de toile', 'partie/impact:chute': 'Matriarche : chute du plafond', 'matriarche/stepNappes:poison': 'Matriarche : nappe de poison', 'matriarche/stepNappes:poison mob': 'Nuage des araignées venimeuses',
  // Niveau 3
  'pieuvre/balaye': 'Engloutisseuse : balayage', 'pieuvre/frappe': 'Engloutisseuse : tentacule abattue', 'pieuvre/stepEncres': 'Engloutisseuse : encre', 'pieuvre/gerbe': 'Engloutisseuse : plongée', 'pieuvre/etreinte': 'Engloutisseuse : étreinte',
  'crypte/stepPrises:tentacule': 'Engloutisseuse : étreinte', 'crypte/stepPrises:noye': 'Noyés : prise',
  // Niveau 4
  'gladiateurs/stepTraits:fleche': 'Centaure : flèches', 'gladiateurs/stepTraits:filet': 'Rétiaires : filet', 'gladiateurs/stepTraits:lasso': 'Centaure : lasso', 'crypte/stepPrises:corde': 'Centaure : lasso', 'centaure/moudre': 'Centaure : hache tournoyante',
  'centaure/volerHache': 'Centaure : hache lancée', 'centaure/ruer': 'Centaure : ruade', 'partie/percuter:ruee': 'Centaure : ruée',
  // Niveau 5
  'gladiateurs/stepTraits:plume': 'Archiviste : plumes', 'gladiateurs/stepTraits:mot': 'Grimoires', 'copies/frapper:pages': 'Archiviste : feuilles et repli en pages', 'copies/frapper:rature': 'Archiviste : ratures', 'copies/frapper:silence': 'Archiviste : cercle de silence',
  'copies/frapper:illusion': 'Archiviste : encre des illusions', 'archiviste/ranger': 'Archiviste : rangement des rayonnages', 'archiviste/pas:tourne': 'Pouvoir copié : tourbillon', 'archiviste/pas:charge': 'Pouvoir copié : charge',
  'archiviste/pas': 'Pouvoir copié : tourbillon ou charge', 'copies/volerMarteau': 'Pouvoir copié : marteau de lumière', 'copies/jeter': 'Pouvoir copié : chaîne d\'éclairs', 'copies/stepSorts': 'Pouvoir copié : pluie de flèches ou sol consacré',
  // Niveau 6
  'jumeaux/toucher:arme': 'Couperet : taille', 'jumeaux/toucher:leve': 'Couperet : billot', 'jumeaux/toucher:moulinet': 'Croc : moulinet', 'jumeaux/toucher:chaine': 'À deux : chaîne tendue', 'jumeaux/toucher:fronde': 'À deux : fronde',
  'jumeaux/toucher:tenaille': 'À deux : tenaille', 'jumeaux/toucher:recolles': 'À deux : recollés', 'jumeaux/toucher:fleau': 'Survivant : fléau fraternel', 'jumeaux/toucher:execution': 'À deux : exécution', 'jumeaux/executer': 'À deux : exécution',
  'gladiateurs/stepTraits:croc': 'Croc : harpon', 'jumeaux/hisse': 'Croc : harpon', 'jumeaux/tient': 'Croc : harpon', 'pieges/stepRigoles': 'Rigoles en feu', 'pieges/stepTrappes': 'Trappes',
  // Niveau 7
  'puits/stepMains': 'Mains du sol, dans le noir', 'puits/stepTrous:mort': 'Chute dans le gouffre', 'puits/stepTrous': 'Pieux au fond des trous', 'puits/stepCage': 'Cage à feu', 'rampant/frapperRevers': 'Rampant : revers', 'rampant/stepOnde': 'Rampant : paumes',
  'rampant/couvrir': 'Rampant : main sur la flamme', 'rampant/tapit': 'Rampant : traîné dans le noir', 'rampant/serre': 'Rampant : traîné dans le noir', 'crypte/stepPrises:traine': 'Rampant : traîné dans le noir', 'rampant/ecraser': 'Rampant : chute du plafond',
  'rampant/avaler': 'Rampant : bond sur la torche', 'partie/percuter:envers': 'Rampant : course à l\'envers', 'matriarche/stepNappes:braise': 'Rampant : braises',
  // Niveau 8
  'astres/stepAstres': 'Tirs des planètes et des comètes', 'mangeur/stepPlanetes': 'Mangeur d\'astres : planète heurtée ou lancée', 'mangeur/stepCeinture': 'Mangeur d\'astres : ceinture de rochers', 'mangeur/stepFigure': 'Mangeur d\'astres : constellation',
  'mangeur/stepChutes': 'Mangeur d\'astres : pluie d\'étoiles', 'mangeur/stepTrou': 'Trou noir', 'mangeur/mord': 'Mangeur d\'astres : gueule', 'mangeur/rayon': 'Mangeur d\'astres : alignement', 'mangeur/rayonner': 'Mangeur d\'astres : supernova',
  'partie/contactBoss': 'Contact avec le boss',
};

export function nommer(cle) {
  if (NOMS[cle]) return NOMS[cle];
  const [fn, detail] = cle.split(':');
  if (['partie/stepMobs', 'gladiateurs/effet', 'crypte/attraper'].includes(fn) && MONSTRES[detail]) return MONSTRES[detail];
  if (fn.startsWith('copies/') && COPIES[detail] || fn === 'gladiateurs/stepTraits' && COPIES[detail]) return 'Pouvoir copié : ' + COPIES[detail];
  return NOMS[fn] || `Autre (${cle})`;
}
