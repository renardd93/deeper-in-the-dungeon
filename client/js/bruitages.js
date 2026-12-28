// Recettes des bruitages communs à tous les niveaux : personnages, pouvoirs et interface. Celles des boss et de leurs arènes
// sont dans bruitages-boss.js, qui explique aussi la forme d'une recette. Pour ajouter un son : une recette ici ou là-bas, son volume
// dans data/sons.json, et ce qui le déclenche dans sons.js. On l'écoute sur la page /?sons.

import { TAUX, entre, courbe, chute, cloche, ondule, vide, onde, ajouter, couches, gagner, saturer, caler, semer, filtrer, bruit, souffle, coup, resonne, corde, bulle, eclabousse } from './synthese.js';
import { BRUITAGES_BOSS, crier, gravats } from './bruitages-boss.js';

const s = (groupe, n, f, plus) => ({ groupe, n, f, ...plus });
const JO = 'joueurs', IN = 'interface';
const TOUR = Math.PI * 2;

// ---------- matières ----------
const tinte = (al, hz, tenue = 0.5, dur = 0.55) => resonne(al, { hz, tenue, dur, modes: 6, faux: 0.0015, frappe: 0.12, rapports: [1, 2, 2.76, 4.07, 5.43, 6.8] });
/** Lumière sacrée : un accord de clochettes et un souffle clair qui monte */
const lumiere = (al, duree, notes, ecart = 0.05) => couches(duree, ...notes.map((f, i) => [tinte(al, f, duree * 0.28), i * ecart, 0.6]), [caler(gagner(filtrer(bruit(al, duree), 'bande', courbe([0, 1800], [duree, 6500]), 1.6), cloche(duree, 0.35, 1.4))), 0, 0.22]);
/** Feu : grondement qui bat, et crépitements */
const feu = (al, duree, forme, clair = 1800) => { const v = ondule(al, 24); return couches(duree, [caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bas', clair), t => forme(t) * (0.6 + 0.5 * v()))), 0, 1], [semer(vide(duree), Math.round(duree * 45), () => duree * 0.95 * al(), () => gagner(filtrer(bruit(al, 0.015), 'haut', 1800), chute(0.0004, 0.002)), (i, t) => forme(t) * al()), 0, 0.5]); };
const glace = (al, duree, n) => caler(semer(vide(duree), n, () => duree * 0.7 * Math.pow(al(), 1.7), () => resonne(al, { hz: entre(al, 2100, 5200), tenue: entre(al, 0.02, 0.07), dur: 0.7, modes: 5, frappe: 0.5, duree: 0.3 }), () => entre(al, 0.2, 1)));
/** Note de cuivre ou de cordes graves : harmoniques qui s'ouvrent avec le volume */
function cuivre(al, hz, duree, forme, eclat = 5) {
  const v = ondule(al, 4), x = vide(duree), n = x.length, pas = 64;
  for (const k of [1, 1.004, 0.996]) for (let h = 1; h <= 14 && hz * h < 9000; h++) {
    // Sinus par récurrence, volume mis à jour tous les 64 échantillons : dix fois plus rapide que Math.sin
    const w = TOUR * hz * k * h / TAUX, c = 2 * Math.cos(w), ph = al() * TOUR;
    let y1 = Math.sin(ph), y2 = Math.sin(ph - w), g = 0;
    for (let i = 0; i < n; i += pas) {
      const f = forme(i / TAUX), g1 = f * Math.exp(-h / (1.2 + eclat * f)) / Math.sqrt(h), d = (g1 - g) / pas;
      for (let j = i, m = Math.min(n, i + pas); j < m; j++) { g += d; x[j] += y1 * g; const y = c * y1 - y2; y2 = y1; y1 = y; }
    }
  }
  return caler(gagner(x, () => 0.93 + 0.07 * v()));
}
const tambour = (al, hz = 62, tenue = 0.22) => couches(tenue * 6, [coup(al, { de: hz * 2.6, a: hz, vite: 0.03, tenue, claque: 0.7, clair: 900 }), 0, 1], [caler(gagner(filtrer(bruit(al, 0.3, 'rose'), 'bande', 260, 1.2), chute(0.002, 0.06))), 0, 0.5]);
const explosion = (al, duree, poids = 1) => saturer(couches(duree,
  [coup(al, { de: 190, a: 34, vite: 0.06, tenue: 0.2 * poids, claque: 1, clair: 3200, sec: 0.04, duree }), 0, 1],
  [feu(al, duree, chute(0.004, 0.2 * poids), 2600), 0, 1.1], [gravats(al, duree * 0.8, Math.round(16 * poids), 0.9), 0.08, 0.3]), 1.8);
const pas = (al, dur) => couches(0.16, [coup(al, { de: 190, a: 85, vite: 0.012, tenue: 0.018, claque: 1, clair: dur, duree: 0.14 }), 0, 1], [caler(gagner(filtrer(bruit(al, 0.08), 'bande', dur * 1.5, 1), cloche(0.08, 0.3, 1.5))), 0.012, 0.25]);

const commun = {
  // ---------- déplacements ----------
  pas_pierre: s(JO, 6, al => pas(al, entre(al, 1200, 1900))),
  pas_sable: s(JO, 6, al => caler(gagner(filtrer(filtrer(bruit(al, 0.14), 'bas', 2600), 'haut', 350), t => cloche(0.14, 0.3, 1.2)(t) * (0.5 + 0.5 * al())))),
  pas_eau: s(JO, 6, al => couches(0.3, [eclabousse(al, { duree: 0.28, taille: 0.35, clair: 3400, gouttes: 6 }), 0, 1])),
  roulade: s(JO, 3, al => couches(0.4, [souffle(al, { duree: 0.34, hz: courbe([0, 420], [0.14, 1000], [0.34, 480]), q: 0.8, forme: cloche(0.34, 0.35, 1.2) }), 0, 1], [coup(al, { de: 150, a: 75, tenue: 0.025, claque: 0.8, clair: 700 }), 0.02, 0.5], [coup(al, { de: 140, a: 70, tenue: 0.025, claque: 0.8, clair: 700 }), 0.2, 0.4])),
  teleportation: s(JO, 2, al => couches(0.6, [souffle(al, { duree: 0.18, hz: courbe([0, 700], [0.18, 4200]), q: 1.8, forme: courbe([0, 0], [0.16, 1], [0.18, 0]) }), 0, 0.8], [glace(al, 0.35, 9), 0.13, 0.35], [onde(0.4, t => Math.sin(TOUR * (620 * t - 480 * t * t)) * Math.exp(-t / 0.09)), 0.15, 0.6], [souffle(al, { duree: 0.3, hz: courbe([0, 3200], [0.3, 500]), q: 1.2, forme: chute(0.01, 0.08) }), 0.15, 0.6])),
  charge_bouclier: s(JO, 2, al => couches(0.5, [souffle(al, { duree: 0.4, hz: courbe([0, 300], [0.15, 1200], [0.4, 500]), q: 0.9 }), 0, 1], [resonne(al, { hz: 300, tenue: 0.07, dur: 0.6, modes: 7 }), 0.01, 0.4])),
  // ---------- attaques ----------
  tir_arc: s(JO, 5, al => couches(0.32, [corde(al, { hz: entre(al, 150, 178), duree: 0.24, tenue: 0.045, brillance: 0.7 }), 0, 0.8], [souffle(al, { duree: 0.22, hz: courbe([0, 3400], [0.22, 1900]), q: 2, forme: chute(0.008, 0.05) }), 0.01, 0.8], [coup(al, { de: 300, a: 160, tenue: 0.015, claque: 0.8, clair: 2600 }), 0, 0.4])),
  tir_feu: s(JO, 5, al => couches(0.42, [feu(al, 0.38, chute(0.015, 0.09), 2400), 0, 1], [souffle(al, { duree: 0.3, hz: courbe([0, 900], [0.1, 1900], [0.3, 700]), q: 1.1, forme: chute(0.02, 0.07) }), 0, 0.7])),
  coup_hache: s(JO, 5, al => couches(0.34, [souffle(al, { duree: 0.3, hz: courbe([0, 320], [0.13, 1500], [0.3, 420]), q: 1.1, forme: cloche(0.3, 0.42, 1.8) }), 0, 1])),
  coup_marteau: s(JO, 5, al => couches(0.36, [souffle(al, { duree: 0.32, hz: courbe([0, 240], [0.15, 1050], [0.32, 320]), q: 1, forme: cloche(0.32, 0.45, 1.8) }), 0, 1], [tinte(al, 1318, 0.05), 0.1, 0.08])),
  coup_porte: s(JO, 4, al => couches(0.22, [coup(al, { de: 260, a: 90, tenue: 0.035, claque: 1, clair: 2400 }), 0, 1])),
  fleche_mur: s(JO, 4, al => couches(0.2, [coup(al, { de: 320, a: 180, tenue: 0.014, claque: 1, clair: 3600 }), 0, 1], [resonne(al, { hz: entre(al, 900, 1400), tenue: 0.02, dur: 0.6, modes: 5 }), 0, 0.4])),
  feu_mur: s(JO, 3, al => couches(0.32, [feu(al, 0.3, chute(0.004, 0.06), 2600), 0, 1], [coup(al, { de: 220, a: 110, tenue: 0.025, claque: 0.5 }), 0, 0.5])),
  // ---------- pouvoirs de l'archer ----------
  volee: s(JO, 2, al => couches(0.55, ...[0, 0.018, 0.04, 0.058, 0.08].map((t, i) => [corde(al, { hz: 150 + i * 14, duree: 0.24, tenue: 0.05, brillance: 0.75 }), t, 0.55]), [souffle(al, { duree: 0.45, hz: courbe([0, 3600], [0.45, 1500]), q: 1.2, forme: chute(0.02, 0.11) }), 0.02, 0.9])),
  fleche_percante: s(JO, 2, al => couches(0.8, [corde(al, { hz: 108, duree: 0.35, tenue: 0.08, brillance: 0.85 }), 0, 0.9], [coup(al, { de: 240, a: 80, tenue: 0.05, claque: 1, clair: 3600 }), 0, 0.7], [souffle(al, { duree: 0.7, hz: courbe([0, 5200], [0.7, 1400]), q: 3, forme: chute(0.012, 0.17) }), 0.01, 0.9])),
  fleche_glacante: s(JO, 2, al => couches(0.8, [corde(al, { hz: 160, duree: 0.24, tenue: 0.05, brillance: 0.7 }), 0, 0.7], [glace(al, 0.7, 16), 0.01, 0.6], [souffle(al, { duree: 0.5, hz: courbe([0, 5200], [0.5, 2600]), q: 1.8, forme: chute(0.02, 0.12) }), 0, 0.6])),
  pluie_de_fleches: s(JO, 1, al => couches(0.8, ...[0, 0.03, 0.07, 0.1, 0.14].map((t, i) => [corde(al, { hz: 140 + i * 17, duree: 0.24, tenue: 0.05, brillance: 0.7 }), t, 0.5]), [souffle(al, { duree: 0.7, hz: courbe([0, 1400], [0.7, 4600]), q: 1.3, forme: cloche(0.7, 0.3, 1.3) }), 0.05, 0.8])),
  pluie_tombe: s(JO, 1, al => couches(2.5, [semer(vide(2.4), 52, k => 2.05 * k + 0.05 * al(), () => couches(0.32, [souffle(al, { duree: 0.16, hz: courbe([0, 4200], [0.16, 2200]), q: 2.2, forme: courbe([0, 0], [0.15, 1], [0.16, 0]) }), 0, 0.35], [coup(al, { de: entre(al, 220, 330), a: 130, tenue: 0.016, claque: 1, clair: 2400, duree: 0.12 }), 0.155, 1]), () => entre(al, 0.3, 1)), 0, 1])),
  // ---------- pouvoirs du barbare ----------
  tourbillon: s(JO, 1, al => couches(1.45, ...[0, 1, 2, 3].map(i => [souffle(al, { duree: 0.38, hz: courbe([0, 280], [0.17, 1300], [0.38, 340]), q: 1, forme: cloche(0.38, 0.5, 1.4) }), 0.02 + i * 0.3, 1]), [crier(al, { duree: 1.1, hz: courbe([0, 120], [0.2, 168], [1.1, 128]), force: courbe([0, 0], [0.1, 1], [0.9, 0.7], [1.1, 0]), rauque: 0.7 }), 0, 0.45])),
  charge: s(JO, 2, al => couches(0.6, [souffle(al, { duree: 0.42, hz: courbe([0, 240], [0.2, 1100], [0.42, 400]), q: 0.8 }), 0, 1], [crier(al, { duree: 0.42, hz: courbe([0, 134], [0.08, 182], [0.42, 140]), force: courbe([0, 0.4], [0.05, 1], [0.42, 0]), rauque: 0.7 }), 0, 0.7], [semer(vide(0.4), 4, k => k * 0.24, () => pas(al, 1100)), 0, 0.5])),
  fracas_elan: s(JO, 2, al => couches(0.4, [crier(al, { duree: 0.34, hz: courbe([0, 118], [0.34, 176]), force: courbe([0, 0.2], [0.28, 1], [0.34, 0]), rauque: 0.7, voyelle: courbe([0, 0.2], [0.34, 1]) }), 0, 0.8], [souffle(al, { duree: 0.32, hz: courbe([0, 260], [0.32, 1100]), q: 1 }), 0, 0.7])),
  fracas: s(JO, 2, al => saturer(couches(1.4, [coup(al, { de: 210, a: 40, vite: 0.045, tenue: 0.18, claque: 1, clair: 2600, sec: 0.03 }), 0, 1], [resonne(al, { hz: 340, tenue: 0.12, dur: 0.7, modes: 8 }), 0, 0.3], [gravats(al, 1.2, 30, 1.2), 0.05, 0.5]), 1.6)),
  cri_de_guerre: s(JO, 1, al => couches(1.7, [crier(al, { duree: 1.35, hz: courbe([0, 116], [0.2, 186], [0.8, 178], [1.35, 118]), force: courbe([0, 0], [0.1, 1], [0.9, 0.9], [1.35, 0]), rauque: 0.8 }), 0, 1], [crier(al, { duree: 1.3, hz: courbe([0, 90], [0.2, 140], [0.8, 134], [1.3, 90]), force: courbe([0, 0], [0.12, 1], [0.9, 0.9], [1.3, 0]), rauque: 0.8, k: 0.9 }), 0.03, 0.6], [tambour(al, 58, 0.2), 0, 0.6])),
  // ---------- pouvoirs du mage ----------
  boule_de_feu: s(JO, 2, al => couches(0.9, [feu(al, 0.85, chute(0.05, 0.2), 2200), 0, 1], [souffle(al, { duree: 0.6, hz: courbe([0, 260], [0.2, 1300], [0.6, 500]), q: 0.8, forme: cloche(0.6, 0.3, 1.2) }), 0, 0.9], [coup(al, { de: 160, a: 60, tenue: 0.07, claque: 0.3 }), 0, 0.5])),
  explosion: s(JO, 3, al => explosion(al, 1.3)),
  nova_de_givre: s(JO, 1, al => couches(1.5, [coup(al, { de: 210, a: 55, tenue: 0.11, claque: 1, clair: 5200 }), 0, 0.8], [caler(gagner(filtrer(bruit(al, 0.9), 'bande', courbe([0, 6200], [0.9, 1500]), 0.9), chute(0.01, 0.18))), 0, 0.9], [glace(al, 1.4, 44), 0.01, 0.6])),
  chaine_eclairs: s(JO, 3, al => { const v = ondule(al, 130); return couches(0.95, [gagner(filtrer(bruit(al, 0.09), 'haut', 900), chute(0.0005, 0.018)), 0, 1.3], [caler(gagner(filtrer(bruit(al, 0.6), 'bande', courbe([0, 5200], [0.6, 1500]), 0.8), t => chute(0.002, 0.13)(t) * Math.pow(Math.max(0, 0.3 + v()), 1.5))), 0, 1], [caler(onde(0.4, t => (((t * 118) % 1) * 2 - 1) * chute(0.003, 0.08)(t) * (0.5 + 0.5 * v()))), 0, 0.35], [coup(al, { de: 150, a: 48, tenue: 0.12, claque: 0.4 }), 0.01, 0.7]); }),
  rate: s(JO, 2, al => couches(0.35, [caler(gagner(filtrer(bruit(al, 0.3), 'bande', courbe([0, 2600], [0.3, 700]), 1.4), chute(0.004, 0.05))), 0, 0.8], [onde(0.25, t => Math.sin(TOUR * (260 * t - 320 * t * t)) * Math.exp(-t / 0.05)), 0, 0.5])),
  meteore: s(JO, 1, al => couches(1, [caler(gagner(filtrer(bruit(al, 0.95), 'bande', courbe([0, 3200], [0.95, 420]), 1.1), courbe([0, 0.05], [0.85, 1], [0.95, 0.4]))), 0, 1], [feu(al, 0.95, courbe([0, 0], [0.9, 1], [0.95, 0.5]), 1500), 0, 0.8], [caler(onde(0.95, t => Math.sin(TOUR * (900 * t - 330 * t * t)) * t)), 0, 0.16])),
  meteore_tombe: s(JO, 1, al => explosion(al, 2.2, 1.7), { fort: true }),
  // ---------- pouvoirs du paladin ----------
  sol_consacre: s(JO, 1, al => couches(1.9, [lumiere(al, 1.8, [523.3, 659.3, 784, 1046.5], 0.06), 0, 1], [coup(al, { de: 180, a: 62, tenue: 0.12, claque: 0.6 }), 0, 0.7])),
  bouclier_sacre: s(JO, 1, al => couches(1.2, [lumiere(al, 1.1, [784, 987.8, 1174.7], 0.045), 0, 1], [resonne(al, { hz: 420, tenue: 0.18, dur: 0.5, modes: 6 }), 0, 0.3])),
  marteau_de_lumiere: s(JO, 2, al => couches(0.85, [souffle(al, { duree: 0.6, hz: courbe([0, 340], [0.2, 1200], [0.6, 600]), q: 0.9, forme: cloche(0.6, 0.3, 1.2) }), 0, 1], [lumiere(al, 0.8, [659.3, 987.8], 0.05), 0, 0.5])),
  defi: s(JO, 1, al => couches(1.3, [resonne(al, { hz: 250, tenue: 0.3, dur: 0.75, modes: 10 }), 0, 0.9], [resonne(al, { hz: 262, tenue: 0.26, dur: 0.75, modes: 10 }), 0.17, 0.9], [coup(al, { de: 220, a: 80, tenue: 0.05, claque: 1 }), 0, 0.7], [coup(al, { de: 220, a: 80, tenue: 0.05, claque: 1 }), 0.17, 0.7], [crier(al, { duree: 0.7, hz: courbe([0, 128], [0.12, 170], [0.7, 122]), force: courbe([0, 0], [0.08, 1], [0.7, 0]) }), 0.3, 0.6])),
  bouclier_pare: s(JO, 4, al => couches(0.6, [resonne(al, { hz: entre(al, 360, 460), tenue: 0.13, dur: 0.76, modes: 9, frappe: 0.7 }), 0, 1], [coup(al, { de: 230, a: 95, tenue: 0.04, claque: 0.8 }), 0, 0.7])),
  bouclier_absorbe: s(JO, 3, al => couches(0.4, [tinte(al, entre(al, 820, 960), 0.08, 0.6), 0, 0.8], [coup(al, { de: 210, a: 100, tenue: 0.03, claque: 0.5 }), 0, 0.6])),
  bouclier_brise: s(JO, 1, al => couches(0.9, [glace(al, 0.8, 26), 0, 1], [coup(al, { de: 240, a: 80, tenue: 0.06, claque: 1, clair: 4000 }), 0, 0.7])),
  soin: s(JO, 2, al => lumiere(al, 0.8, [698.5, 880, 1046.5], 0.07)),
  // ---------- ce qui arrive aux joueurs ----------
  parade_parfaite: s(JO, 1, al => couches(1.5, [resonne(al, { hz: 1244.5, tenue: 0.42, dur: 0.5, modes: 6, faux: 0.002, frappe: 0.6, rapports: [1, 2, 3.01, 4.1, 5.4, 6.8] }), 0, 1], [tinte(al, 1864.7, 0.3), 0.05, 0.5], [souffle(al, { duree: 0.7, hz: courbe([0, 4600], [0.7, 260]), q: 1, forme: chute(0.01, 0.2) }), 0, 0.5], [coup(al, { de: 130, a: 44, vite: 0.08, tenue: 0.16, claque: 0.3 }), 0, 0.7])),
  joueur_touche: s(JO, 4, (al, i) => couches(0.35, [coup(al, { de: 210, a: 72, tenue: 0.05, claque: 1, clair: 1700 }), 0, 1], [crier(al, { duree: 0.24, hz: courbe([0, 158 + i * 11], [0.24, 112 + i * 9]), force: chute(0.012, 0.07), voyelle: () => 0.45, rauque: 0.4 }), 0.01, 0.5])),
  joueur_tombe: s(JO, 2, al => couches(1, [crier(al, { duree: 0.6, hz: courbe([0, 176], [0.6, 88]), force: courbe([0, 0.6], [0.05, 1], [0.6, 0]), voyelle: courbe([0, 0.9], [0.6, 0.1]) }), 0, 0.8], [coup(al, { de: 140, a: 50, tenue: 0.09, claque: 0.7 }), 0.35, 1], [coup(al, { de: 60, a: 38, tenue: 0.2, claque: 0 }), 0.35, 0.7])),
  joueur_meurt: s(JO, 1, al => couches(2.6, [cuivre(al, 73.4, 2.4, chute(0.03, 0.7), 3), 0, 0.9], [cuivre(al, 87.3, 2.4, chute(0.03, 0.6), 3), 0, 0.5], [tambour(al, 48, 0.3), 0, 1], [souffle(al, { duree: 1.6, hz: courbe([0, 1600], [1.6, 240]), q: 0.9, forme: chute(0.05, 0.4) }), 0, 0.4])),
  joueur_releve: s(JO, 1, al => couches(1.3, [lumiere(al, 1.2, [392, 587.3, 784, 1174.7], 0.08), 0, 1], [souffle(al, { duree: 0.6, hz: courbe([0, 400], [0.6, 1800]), q: 1 }), 0, 0.4])),
  consommable: s(JO, 2, al => couches(0.85, [resonne(al, { hz: 1900, tenue: 0.03, dur: 0.5, modes: 4 }), 0, 0.5], [semer(vide(0.5), 5, k => k * 0.4, () => bulle(al, entre(al, 260, 420), 0.08, 0.9)), 0.08, 0.9], [lumiere(al, 0.45, [880, 1318.5], 0.06), 0.38, 0.45])),
  coeur: s(JO, 1, al => couches(1.05, [coup(al, { de: 170, a: 68, vite: 0.02, tenue: 0.05, claque: 0.8, clair: 700 }), 0.02, 1], [coup(al, { de: 150, a: 62, vite: 0.02, tenue: 0.045, claque: 0.7, clair: 620 }), 0.27, 0.7]), { boucle: true }),
  // ---------- interface ----------
  clic: s(IN, 2, al => couches(0.09, [coup(al, { de: 620, a: 380, tenue: 0.01, claque: 0.6, clair: 3200, duree: 0.08 }), 0, 1])),
  choix: s(IN, 1, al => couches(0.9, [tinte(al, 587.3, 0.2), 0, 0.8], [tinte(al, 880, 0.24), 0.08, 0.8], [coup(al, { de: 160, a: 80, tenue: 0.04, claque: 0.6 }), 0, 0.5])),
  niveau_sup: s(IN, 1, al => couches(2.4, ...[[293.7, 0], [440, 0.12], [587.3, 0.24], [740, 0.36]].map(([f, t]) => [cuivre(al, f, 2, chute(0.04, 0.5), 4), t, 0.4]), [lumiere(al, 1.6, [1174.7, 1480, 1760], 0.09), 0.4, 0.45], [tambour(al, 70, 0.18), 0, 0.5])),
  debut: s(IN, 1, al => couches(3.6, [tambour(al, 52, 0.3), 0, 1], [tambour(al, 52, 0.3), 0.55, 0.7], [tambour(al, 46, 0.36), 1.1, 1.1], ...[73.4, 110, 146.8, 174.6].map((f, i) => [cuivre(al, f, 2.5, courbe([0, 0], [0.7, 0.8], [1.1, 1], [2.5, 0]), 3.4), 0.9, 0.5 - i * 0.06])), { fort: true }),
  victoire: s(IN, 1, al => couches(4.2, ...[[146.8, 0, 0.5], [220, 0, 0.5], [293.7, 0, 0.5], [196, 0.55, 0.45], [293.7, 0.55, 0.45], [392, 0.55, 0.5]].map(([f, t, d]) => [cuivre(al, f, d + 0.5, chute(0.03, d * 0.6), 5), t, 0.42]), ...[146.8, 220, 293.7, 370, 440, 587.3].map(f => [cuivre(al, f, 3, courbe([0, 0], [0.06, 1], [0.8, 0.75], [3, 0]), 5), 1.1, 0.36]), [tambour(al, 60, 0.25), 0, 0.8], [tambour(al, 60, 0.25), 0.55, 0.8], [tambour(al, 52, 0.36), 1.1, 1.1]), { fort: true }),
  echec: s(IN, 1, al => couches(4.2, ...[[146.8, 0], [138.6, 0.7], [116.5, 1.4]].map(([f, t]) => [cuivre(al, f, 1.7, chute(0.08, 0.5), 3.2), t, 0.6]), ...[73.4, 110, 130.8].map(f => [cuivre(al, f, 2.2, courbe([0, 0], [0.2, 1], [2.2, 0]), 2.8), 1.95, 0.5]), [tambour(al, 46, 0.4), 1.95, 1]), { fort: true }),
};

/** Toutes les recettes : ce qui sert partout, puis un groupe par arène */
export const BRUITAGES = { commun, ...BRUITAGES_BOSS };
/** Écho de chaque lieu (voir salle dans synthese.js) */
export const SALLES = {
  gardien: { duree: 1.7, clair: 3000, murs: [[0.021, 0.5], [0.037, 0.4], [0.061, 0.25]] },      // grande salle de pierre
  matriarche: { duree: 1.2, clair: 1900, murs: [[0.017, 0.4], [0.033, 0.25]] },      // les toiles étouffent les aigus
  pieuvre: { duree: 2.9, clair: 3800, murs: [[0.027, 0.45], [0.049, 0.4], [0.083, 0.3]] },      // voûtes et eau : l'écho traîne
  centaure: { duree: 0.9, clair: 3400, murs: [[0.083, 0.6], [0.137, 0.4]], flou: 0.5 },      // en plein air : les gradins renvoient le son
};
