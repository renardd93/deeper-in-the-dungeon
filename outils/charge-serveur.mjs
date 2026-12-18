// Mesure le coût de la simulation serveur (Partie.step + instantané JSON) selon le nombre de squelettes,
// et le nombre de salons qu'un cœur de processeur peut faire tourner à 30 ticks/s.
// Le jeu n'a qu'un Gardien par partie : il est actif ici (phase boss) en plus des squelettes.
import { chargerDonnees } from '../server/donnees.js';
import { Partie } from '../server/partie.js';
import { DT, PORTES } from '../shared/arene.js';

const d = chargerDonnees();
const BUDGET = 1000 / 30; // ms disponibles par tick

function partie(nb) {
  const P = new Partie(d);
  for (let i = 0; i < 4; i++) P.ajouterJoueur('j' + i, 'J' + i, { perso: 'archer', niveau: 1, choix: [] });
  for (const j of P.joueurs.values()) { P.choisir(j.id, j.lv.choix[0]); j.hp = j.st.pvMax = 1e9; }
  P.step(DT);
  P.aSpawner = 0; P.mobs = []; P.creerBoss(P.confEpisode(), 4); P.spawnT = 1e9;
  P.boss.hp = P.boss.max = 1e9;
  for (let i = 0; i < nb; i++) { const g = PORTES[i % 3]; P.mobs.push({ id: P.nid++, x: g.x + (i % 17) * 9, y: g.y + 40 + (i % 13) * 9, r: 12, hp: 1e9, max: 1e9, cd: 0.8, atk: 0, hurt: 0, face: 0, lent: 0 }); }
  return P;
}

console.log('squelettes | ms par tick (moy.) | pire | instantané | débit par joueur | salons par cœur');
for (const nb of [0, 10, 25, 50, 100, 200, 400]) {
  const P = partie(nb);
  let seq = 0;
  const tick = () => {
    for (const j of P.joueurs.values()) P.entree(j.id, { seq: ++seq, mx: Math.sin(seq / 30), my: Math.cos(seq / 40), aim: seq / 20, fire: true });
    P.step(DT); const s = JSON.stringify(P.instantane()); P.ev.length = 0; return s.length;
  };
  for (let i = 0; i < 60; i++) tick();
  const temps = []; let octets = 0;
  for (let i = 0; i < 300; i++) { const t = process.hrtime.bigint(); octets = tick(); temps.push(Number(process.hrtime.bigint() - t) / 1e6); }
  const moy = temps.reduce((a, b) => a + b, 0) / temps.length, pire = Math.max(...temps);
  console.log(`${String(nb).padStart(10)} | ${moy.toFixed(3).padStart(17)} | ${pire.toFixed(2).padStart(4)} | ${(octets / 1024).toFixed(1).padStart(7)} Ko | ${(octets * 30 / 1024).toFixed(0).padStart(9)} Ko/s | ${Math.floor(BUDGET / moy)}`);
}
