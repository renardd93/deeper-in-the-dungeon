// Calcul des stats d'un joueur à partir du perso de base (JSON) et de son profil (choix de level up).
// Partagé : le serveur fait autorité, le client s'en sert pour prédire son déplacement.

export function statsJoueur(donnees, profil, boosts = {}) {
  const perso = donnees.personnages[profil.perso || 'archer'];
  const s = { ...perso.stats };
  const talents = new Set();
  const objets = donnees.objetsParId;
  for (const id of profil.choix || []) {
    const o = objets[id];
    if (!o) continue;
    if (o.stats && o.type !== 'consommable') for (const [k, v] of Object.entries(o.stats)) s[k] = (s[k] || 0) + v;
    if (o.talent) talents.add(o.talent);
  }
  s.cooldown = Math.max(0.4, s.cooldown);
  s.vitesse = Math.max(60, s.vitesse) + (boosts.vitesse || 0);
  if (boosts.armure) s.armure += boosts.armure;
  if (boosts.degats) s.degats *= 1 + boosts.degats;
  if (boosts.regen) s.regenRessource *= boosts.regen;
  if (boosts.criDegats) s.degats *= 1 + boosts.criDegats;      // cri de guerre du barbare : se cumule avec les potions
  if (boosts.criArmure) s.armure += boosts.criArmure;
  if (boosts.defi) s.armure += boosts.defi;                     // défi du paladin
  s.rouladeDuree = perso.roulade.duree;
  s.rouladeVitesse = perso.roulade.vitesse || 0;
  s.teleport = perso.roulade.distance || 0;      // mage : la roulade est une téléportation de cette distance
  s.garde = perso.roulade.type === 'bouclier' ? perso.roulade : null;      // paladin : charge au bouclier, qui pare de face mais ne rend pas invincible
  s.rouladeCout = Math.max(0, perso.roulade.cout - (talents.has('danseur') || talents.has('rempart') ? 8 : 0) - (talents.has('ether') ? 10 : 0));
  // Recharge de la roulade (barbare) : 0 = aucune, seule l'endurance la limite (archer)
  s.rouladeRecharge = Math.max(0, (perso.roulade.recharge || 0) - (talents.has('pied_leger') ? 0.6 : 0)) * s.cooldown;
  s.cadence = perso.attaque.cadence * s.cooldown;
  s.coutTir = perso.attaque.cout;
  s.vitesseProjectile = perso.attaque.vitesseProjectile;
  s.talents = talents;
  return s;
}

// Pouvoirs du joueur (ids) avec leurs paramètres améliorés.
export function pouvoirsJoueur(donnees, profil) {
  const perso = donnees.personnages[profil.perso || 'archer'];
  const ids = [...(profil.pouvoirs && profil.pouvoirs.length ? profil.pouvoirs : perso.pouvoirs)];
  return ids.slice(0, perso.maxPouvoirs).map(id => {
    const p = { id, ...donnees.pouvoirs.pouvoirs[id] };
    for (const c of profil.choix || []) {
      const a = donnees.objetsParId[c]?.amelioration;
      if (!a || a.pouvoir !== id) continue;
      if (a.fleches) p.fleches += a.fleches;
      if (a.cooldown) p.cooldown = Math.max(1, p.cooldown + a.cooldown);
      if (a.rayonMult) p.rayon *= 1 + a.rayonMult;
      if (a.duree) p.duree += a.duree;
      if (a.rebonds) p.rebonds += a.rebonds;
      if (a.absorbe) p.absorbe += a.absorbe;
    }
    return p;
  });
}

export function indexerDonnees(d) {
  d.objetsParId = Object.fromEntries(d.levelup.objets.map(o => [o.id, o]));
  return d;
}
