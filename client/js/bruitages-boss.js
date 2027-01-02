// Recettes des bruitages des huit boss et de leur arène (outils : synthese.js). Une recette reçoit un tirage au hasard et le numéro
// de la variante, et rend un son. Son volume se règle dans data/sons.json, sous le même nom ; ce qui le déclenche est dans sons.js.
//   s(groupe, variantes, recette, plus)    groupe : boss, ennemis, joueurs, ambiance ou interface
//   plus : { boucle : tourne tant que le jeu le demande ; fort : les autres sons s'effacent un instant derrière lui }

import { entre, courbe, chute, cloche, ondule, vide, onde, ajouter, couches, gagner, saturer, caler, semer, boucler, filtrer, tuyau, bruit, souffle, coup, resonne, corde, bulle, bulles, eclabousse, grince, voix, tambour, choeur, fanfare } from './synthese.js';

const s = (groupe, n, f, plus) => ({ groupe, n, f, ...plus });
const BO = 'boss', EN = 'ennemis', AM = 'ambiance';
const FORT = { fort: true }, BOUCLE = { boucle: true };
const TOUR = Math.PI * 2;

// ---------- matières communes aux arènes ----------
/** Éboulis : cailloux qui retombent */
export const gravats = (al, duree, n, gros = 1) => caler(semer(vide(duree), n, () => duree * 0.85 * Math.pow(al(), 1.6), () => {
  const g = Math.pow(al(), 2) * gros;
  return couches(0.16, [resonne(al, { hz: entre(al, 500, 1900) / (0.5 + g), tenue: 0.012 + 0.02 * g, dur: 0.5, modes: 5, frappe: 0.7, duree: 0.15 }), 0, 0.6], [coup(al, { de: 260 / (0.6 + g), a: 110, tenue: 0.02, claque: 0.8, clair: 2600, duree: 0.12 }), 0, g]);
}, (i, t) => entre(al, 0.2, 1) * (1 - t / duree * 0.7)));
/** Claquement de la peau d'un grand tambour : c'est lui qu'on entend sur de petites enceintes */
const peau = al => resonne(al, { hz: entre(al, 205, 225), tenue: 0.05, dur: 0.5, modes: 6, rapports: [1, 1.59, 2.14, 2.3, 2.65, 2.92], frappe: 0.7, duree: 0.35 });
/** Coup énorme : tambour, enclume et éclat de cymbale */
const impact = (al, g = 1) => couches(1.1, [tambour(al, 58, 0.16), 0, 1], [peau(al), 0, 0.8], [saturer(coup(al, { de: 320, a: 82, vite: 0.02, tenue: 0.07, claque: 1.4, clair: 4200, sec: 0.03 }), 3), 0, 0.7], [epee(al, 470, 0.22), 0, 0.35], [caler(gagner(filtrer(bruit(al, 1), 'haut', 2600), chute(0.001, 0.13 + 0.1 * g))), 0, 0.4]);
/** Glas : grosse cloche, avec son bourdon une octave plus bas */
const glas = (al, hz) => resonne(al, { hz: hz / 2, tenue: 1.1, dur: 0.85, modes: 9, faux: 0.002, frappe: 0.25, rapports: [1, 2, 2.4, 3, 4, 5, 5.34, 6, 8], duree: 3.4 });
/** Pièces d'armure qui s'entrechoquent */
const cliquetis = (al, duree, n, hz = 1300) => caler(semer(vide(duree), n, () => duree * 0.7 * al(), () => resonne(al, { hz: hz * entre(al, 0.7, 1.7), tenue: entre(al, 0.02, 0.06), dur: 0.75, modes: 7, duree: 0.25 }), () => entre(al, 0.3, 1)));
/** Tremblement de terre */
const seisme = (al, duree, forme) => { const v = ondule(al, 9); return caler(gagner(filtrer(filtrer(bruit(al, duree, 'brun'), 'bas', 130), 'haut', 28), t => forme(t) * (0.75 + 0.35 * v()))); };
/** Choc énorme d'un corps sur la pierre */
const ecrasement = (al, duree, poids = 1) => saturer(couches(duree,
  [coup(al, { de: 210, a: 36, vite: 0.045, tenue: 0.24 * poids, claque: 0.9, clair: 2400, sec: 0.03, duree }), 0, 1],
  [gagner(filtrer(bruit(al, Math.min(duree, 0.7), 'rose'), 'bas', courbe([0, 5200], [0.12, 1500], [0.7, 260])), chute(0.002, 0.13)), 0, 1.5],
  [seisme(al, duree, chute(0.02, 0.28)), 0, 0.5]), 1.7);

// ---------- Gardien : un géant mort-vivant, dont la voix sort d'un heaume vide ----------
function rugir(al, { duree, hz, force, ouvre, rauque = 0.75, air = 0.4 }) {
  const f = (a, b) => t => a + (b - a) * ouvre(t), voie = (k, g, gr) => voix(al, { duree, hz: t => hz(t) * k, force, rauque, grain: gr, sous: 0.5, air, tremble: 0.045, sature: 2.6, brut: 0.16,
    gueule: [[f(250 * g, 640 * g), 4.5, 1], [f(620 * g, 1180 * g), 6, 0.75], [f(1900 * g, 2500 * g), 7, 0.3], [3500, 6, 0.14]] });
  return tuyau(couches(duree, [voie(1, 1, 29), 0, 1], [voie(0.66, 0.86, 22), 0, 0.75]), 6.8, 0.42, 0.45);
}
const epee = (al, hz, tenue = 0.35) => resonne(al, { hz, tenue, dur: 0.82, modes: 10, faux: 0.03 });

const gardien = {
  gardien_eveil: s(BO, 1, al => couches(3.1,
    [seisme(al, 3.1, courbe([0, 0], [0.5, 1], [1.6, 0.8], [3.1, 0])), 0, 0.6],
    [gravats(al, 1.6, 34, 1.4), 0.1, 0.4],
    [cliquetis(al, 1, 9, 700), 0.25, 0.3],
    [rugir(al, { duree: 2.3, hz: courbe([0, 62], [0.35, 96], [0.9, 118], [1.6, 92], [2.3, 50]), force: courbe([0, 0], [0.18, 0.7], [0.7, 1], [1.5, 0.85], [2.3, 0]), ouvre: courbe([0, 0.1], [0.6, 1], [1.4, 0.8], [2.3, 0]) }), 0.6, 1]), FORT),
  gardien_pas: s(BO, 4, al => couches(0.42, [coup(al, { de: 190, a: 46, vite: 0.03, tenue: 0.06, claque: 1.1, clair: 1500 }), 0, 1], [caler(gagner(filtrer(bruit(al, 0.2, 'rose'), 'bande', 420, 1), chute(0.002, 0.035))), 0, 0.6], [cliquetis(al, 0.22, 4, 1100), 0.03, 0.25], [gravats(al, 0.25, 5, 0.5), 0.02, 0.25])),
  // Tourbillon : la lame racle le sol pendant qu'il prend son élan
  gardien_arme: s(BO, 2, al => couches(0.62,
    [grince(al, { duree: 0.55, rythme: courbe([0, 90], [0.55, 420]), caisse: [1500, 2700, 4300, 6100], q: 14, forme: courbe([0, 0.1], [0.45, 1], [0.55, 0]) }), 0, 0.4],
    [epee(al, 640, 0.12), 0.02, 0.25],
    [rugir(al, { duree: 0.6, hz: courbe([0, 70], [0.6, 105]), force: courbe([0, 0.2], [0.5, 1], [0.6, 0]), ouvre: courbe([0, 0], [0.6, 0.5]) }), 0, 0.85])),
  gardien_tourbillon: s(BO, 2, al => couches(1.5,
    [souffle(al, { duree: 0.42, hz: courbe([0, 260], [0.2, 1150], [0.42, 300]), q: 1.1, forme: cloche(0.42, 0.35, 1.4) }), 0, 1],
    [epee(al, 420, 0.5), 0.03, 0.4],
    [rugir(al, { duree: 0.5, hz: courbe([0, 128], [0.12, 142], [0.5, 84]), force: courbe([0, 0.4], [0.07, 1], [0.5, 0]), ouvre: courbe([0, 0.7], [0.1, 1], [0.5, 0.3]) }), 0, 0.7],
    [ecrasement(al, 1.2, 0.7), 0.02, 0.8], [gravats(al, 1, 22), 0.12, 0.3])),
  // Saut : il se ramasse, s'arrache du sol, puis s'écrase
  gardien_ramasse: s(BO, 2, al => couches(0.7,
    [rugir(al, { duree: 0.68, hz: courbe([0, 58], [0.68, 78]), force: courbe([0, 0.1], [0.5, 1], [0.68, 0.1]), ouvre: courbe([0, 0], [0.68, 0.3]) }), 0, 1],
    [cliquetis(al, 0.5, 6, 800), 0.08, 0.22])),
  gardien_saut: s(BO, 2, al => couches(0.6,
    [rugir(al, { duree: 0.42, hz: courbe([0, 110], [0.1, 150], [0.42, 100]), force: courbe([0, 0.6], [0.05, 1], [0.42, 0]), ouvre: () => 1 }), 0, 0.9],
    [coup(al, { de: 140, a: 50, tenue: 0.08, claque: 0.8 }), 0, 0.8], [souffle(al, { duree: 0.5, hz: courbe([0, 220], [0.5, 900]), q: 0.9 }), 0.05, 0.6])),
  gardien_ecrase: s(BO, 2, al => couches(1.9, [ecrasement(al, 1.7, 1.25), 0, 1], [gravats(al, 1.6, 44, 1.5), 0.08, 0.42], [cliquetis(al, 0.4, 8, 750), 0.02, 0.25]), FORT),
  // Charge : il gratte la pierre, puis sa direction se verrouille (coup sec d'armure) et il fonce
  gardien_charge_prepare: s(BO, 2, al => couches(0.72,
    [grince(al, { duree: 0.32, rythme: 150, caisse: [500, 1100, 2100], q: 6 }), 0, 0.45], [grince(al, { duree: 0.28, rythme: 190, caisse: [560, 1200, 2300], q: 6 }), 0.3, 0.45],
    [rugir(al, { duree: 0.7, hz: courbe([0, 66], [0.7, 124]), force: courbe([0, 0.15], [0.62, 1], [0.7, 0.4]), ouvre: courbe([0, 0], [0.7, 0.8]) }), 0, 0.9])),
  gardien_verrouille: s(BO, 1, al => couches(0.5, [epee(al, 520, 0.1), 0, 1], [coup(al, { de: 190, a: 80, tenue: 0.05, claque: 0.6 }), 0, 0.8])),
  gardien_charge: s(BO, 2, al => couches(1.1,
    [rugir(al, { duree: 1, hz: courbe([0, 124], [0.15, 150], [1, 104]), force: courbe([0, 0.7], [0.1, 1], [0.6, 0.8], [1, 0]), ouvre: courbe([0, 0.7], [0.15, 1], [1, 0.6]) }), 0, 1],
    [seisme(al, 1, courbe([0, 0.4], [0.2, 1], [1, 0])), 0, 0.6])),
  gardien_choc: s(BO, 2, al => couches(2, [ecrasement(al, 1.5, 1), 0, 1], [epee(al, 260, 0.45), 0, 0.5], [cliquetis(al, 0.7, 14, 900), 0.03, 0.35], [gravats(al, 1.8, 60, 1.8), 0.05, 0.6]), FORT),
  gardien_sonne: s(BO, 2, al => couches(1.15, [rugir(al, { duree: 1.05, hz: courbe([0, 84], [0.3, 74], [0.55, 80], [1.05, 46]), force: courbe([0, 0], [0.12, 1], [0.5, 0.6], [1.05, 0]), ouvre: courbe([0, 0.5], [0.4, 0.15], [1.05, 0]), air: 0.6 }), 0, 1], [cliquetis(al, 0.8, 6, 950), 0.1, 0.16])),
  gardien_touche: s(BO, 4, al => couches(0.32, [epee(al, entre(al, 700, 1150), 0.05), 0, 0.8], [coup(al, { de: 240, a: 95, tenue: 0.035, claque: 0.9, clair: 2600 }), 0, 0.9])),
  gardien_douleur: s(BO, 3, (al, i) => rugir(al, { duree: 0.55, hz: courbe([0, 104 + i * 9], [0.08, 122 + i * 9], [0.55, 70]), force: courbe([0, 0.3], [0.05, 1], [0.55, 0]), ouvre: courbe([0, 0.4], [0.08, 0.9], [0.55, 0.1]) })),
  gardien_mort: s(BO, 1, al => couches(4.2,
    [rugir(al, { duree: 2.6, hz: courbe([0, 128], [0.4, 112], [1.4, 74], [2.6, 32]), force: courbe([0, 0.5], [0.1, 1], [1.2, 0.8], [2.6, 0]), ouvre: courbe([0, 0.8], [0.4, 1], [2.6, 0]), rauque: 0.9, air: 0.6 }), 0, 1],
    [coup(al, { de: 120, a: 38, tenue: 0.14, claque: 0.8 }), 1.25, 0.8], [ecrasement(al, 1.5, 1.2), 2.05, 0.9], [cliquetis(al, 1.5, 34, 800), 2.05, 0.5], [cliquetis(al, 0.9, 6, 1200), 2.9, 0.22], [gravats(al, 1.4, 30, 1), 2.15, 0.3]), FORT),

  // Ses squelettes
  squelette_sort: s(EN, 3, al => couches(1.05, [grince(al, { duree: 0.7, rythme: courbe([0, 34], [0.7, 60]), caisse: [340, 860, 1750, 3100], q: 11, forme: cloche(0.7, 0.5, 1) }), 0, 0.7], [os(al, 0.5, 9), 0.45, 0.6])),
  squelette_frappe: s(EN, 3, al => couches(0.3, [souffle(al, { duree: 0.2, hz: courbe([0, 900], [0.1, 2600], [0.2, 1200]), q: 1.6 }), 0, 1], [os(al, 0.18, 2), 0, 0.3])),
  squelette_touche: s(EN, 4, al => couches(0.25, [os(al, 0.18, 3), 0, 1], [coup(al, { de: 230, a: 110, tenue: 0.025, claque: 0.9, clair: 3200 }), 0, 0.7])),
  squelette_mort: s(EN, 4, al => couches(0.95, [coup(al, { de: 200, a: 90, tenue: 0.035, claque: 1, clair: 3000 }), 0, 0.7], [os(al, 0.85, 17), 0.01, 1])),
  meche: s(EN, 2, al => { const v = ondule(al, 90); return couches(0.75, [gagner(filtrer(bruit(al, 0.72), 'haut', 3200), t => (0.35 + 0.65 * t / 0.72) * (0.55 + 0.45 * v())), 0, 0.8], [onde(0.72, t => Math.sin(TOUR * (420 * t + 520 * t * t)) * 0.3 * t), 0, 0.7]); }),

  ambiance_gardien: s(AM, 1, al => [0, 1].map(() => boucler(couches(13,
    [grave(al, 13, 190, 0.35), 0, 0.3],
    [vent(al, 13, entre(al, 380, 460), 3, 0.5), 0, 0.6],
    [bourdon(al, 13, [55, 82.5, 110.4]), 0, 0.1],
    [semer(vide(13), 150, () => 12.8 * al(), () => crepite(al), () => 0.1 + 0.9 * Math.pow(al(), 3)), 0, 0.32]), 1.5)), BOUCLE),
};

// Os qui s'entrechoquent
function os(al, duree, n) {
  return caler(semer(vide(duree), n, k => (n < 4 ? k * 0.05 : duree * 0.75 * Math.pow(al(), 1.4)), () => resonne(al, { hz: entre(al, 780, 2300), tenue: entre(al, 0.008, 0.022), dur: 0.42, modes: 5, frappe: 0.5, rapports: [1, 2.76, 5.4, 8.9, 13.3], duree: 0.14 }), (i, t) => entre(al, 0.4, 1) * (1 - 0.6 * t / duree)));
}
const balance = (al, hz) => { const v = ondule(al, hz); return () => 0.62 + 0.38 * v(); };
const bourdon = (al, duree, notes) => { const l = notes.map(f => [f, entre(al, 0.05, 0.13), al()]); return onde(duree, t => l.reduce((v, [f, h, p]) => v + Math.sin(TOUR * f * t) * (0.6 + 0.4 * Math.sin(TOUR * (h * t + p))), 0) / l.length); };
/** Couches lentes des ambiances : air grave d'un grand volume, et courant d'air */
const grave = (al, duree, hz, lent) => caler(gagner(filtrer(filtrer(bruit(al, duree, 'brun'), 'bas', hz), 'haut', 55), balance(al, lent)));
const vent = (al, duree, hz, q, lent) => caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bande', hz, q), balance(al, lent)));
const crepite = al => gagner(filtrer(bruit(al, 0.02), 'bande', entre(al, 1400, 5200), 2), chute(0.0004, entre(al, 0.0015, 0.005)));

// ---------- Matriarche : cris stridents hachés, sifflements, pattes et chairs humides ----------
function strider(al, { duree, hz, force, hache = 30, siffle = 0.4, dur = 1 }) {
  const f = ondule(al, 40), vite = entre(al, 72, 92);
  const cri = (k, g) => voix(al, { duree, hz: t => hz(t) * k * (1 + 0.13 * Math.sin(TOUR * vite * t) + 0.05 * f()), force, rauque: 0.85, grain: hache, sous: 0.35, air: 0.3, tremble: 0.03, sature: 2.2 * dur, brut: 0.05,
    gueule: [[t => 1500 + hz(t) * 0.9, 3.5, 1], [3300 * g, 6, 0.8], [5200 * g, 7, 0.5], [7600, 7, 0.22]] });
  const h = gagner(filtrer(bruit(al, duree), 'bande', t => 4200 + hz(t), 1.1), t => force(t) * (0.6 + 0.4 * Math.sin(TOUR * hache * 0.5 * t)));
  return couches(duree, [cri(1, 1), 0, 0.8], [cri(0.503, 0.88), 0, 0.55], [caler(h), 0, siffle]);
}
/** Cliquetis de chélicères ou de pattes : n petits claquements secs */
const claquettes = (al, duree, n, hz = 2400, quand = k => k * duree * 0.85 + entre(al, 0, 0.012)) => caler(semer(vide(duree), n, quand, () => resonne(al, { hz: hz * entre(al, 0.75, 1.35), tenue: entre(al, 0.004, 0.011), dur: 0.5, modes: 5, frappe: 0.9, duree: 0.08 }), () => entre(al, 0.45, 1)));
/** Chair molle, glaire : bulles épaisses et succion */
const glaire = (al, duree, n, hz = [160, 900]) => caler(couches(duree, [bulles(al, duree, Math.round(n * 1.5), hz, undefined, 0.35), 0, 0.55], [caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bande', courbe([0, 500], [duree * 0.4, 1300], [duree, 380]), 1.6), humide(al, duree))), 0, 1]));
const humide = (al, duree) => { const v = ondule(al, 34), c = cloche(duree, 0.35, 1); return t => c(t) * Math.max(0, 0.35 + 0.8 * v()); };
/** Soie qu'on déchire ou qu'on tend */
const soie = (al, duree, n = 60) => caler(semer(vide(duree), Math.round(n * duree / 0.4), () => duree * 0.9 * al(), () => crepite(al), () => entre(al, 0.2, 1)));

const matriarche = {
  matriarche_descend: s(BO, 1, al => couches(1.8,
    [grince(al, { duree: 1.7, rythme: courbe([0, 30], [1.2, 75], [1.7, 40]), caisse: [700, 1500, 2600, 4100], q: 16, forme: courbe([0, 0], [0.3, 0.8], [1.4, 1], [1.7, 0]) }), 0, 0.5],
    [claquettes(al, 1.6, 26, 1900), 0.1, 0.35], [strider(al, { duree: 1.6, hz: courbe([0, 260], [1.6, 420]), force: courbe([0, 0], [1.3, 1], [1.6, 0]), siffle: 1.2 }), 0.1, 0.5])),
  matriarche_atterrit: s(BO, 1, al => couches(2.5,
    [ecrasement(al, 1.2, 0.8), 0, 0.9], [claquettes(al, 0.35, 9, 1400), 0.02, 0.5],
    [strider(al, { duree: 1.75, hz: courbe([0, 620], [0.25, 1180], [0.9, 1040], [1.75, 420]), force: courbe([0, 0], [0.12, 1], [1.1, 0.85], [1.75, 0]) }), 0.4, 1]), FORT),
  matriarche_pattes: s(BO, 5, al => claquettes(al, 0.16, 4, entre(al, 1100, 1700), k => k * 0.075 + entre(al, 0, 0.02))),
  // Ponte
  matriarche_ponte_prepare: s(BO, 2, al => couches(0.8, [glaire(al, 0.78, 26, [110, 520]), 0, 1], [strider(al, { duree: 0.75, hz: courbe([0, 210], [0.75, 330]), force: courbe([0, 0.2], [0.6, 1], [0.75, 0]), hache: 22 }), 0, 0.4])),
  matriarche_ponte: s(BO, 2, al => couches(1.35,
    [glaire(al, 0.45, 18, [140, 800]), 0, 1], [souffle(al, { duree: 0.5, hz: courbe([0, 500], [0.2, 1500], [0.5, 700]), q: 1 }), 0.03, 0.55], [coup(al, { de: 170, a: 60, tenue: 0.09, claque: 0.5 }), 0, 0.7],
    [semer(vide(0.55), 12, k => k * 0.36 + 0.04 * al(), () => ploc(al), () => entre(al, 0.4, 1)), 0.5, 0.5])),      // les œufs touchent le sol à ce moment-là
  oeuf_creve: s(EN, 3, al => couches(0.4, [ploc(al), 0, 1], [glaire(al, 0.32, 9, [300, 1500]), 0.01, 0.8])),
  oeuf_eclot: s(EN, 3, al => couches(0.5, [soie(al, 0.18, 60), 0, 0.8], [glaire(al, 0.2, 6, [400, 1500]), 0.02, 0.5], [strider(al, { duree: 0.28, hz: courbe([0, 1300], [0.1, 2000], [0.28, 1500]), force: cloche(0.28, 0.4, 1), hache: 42 }), 0.13, 0.55])),
  // Jets de toile, cocon
  matriarche_jets_prepare: s(BO, 2, al => couches(0.5, [strider(al, { duree: 0.48, hz: courbe([0, 480], [0.48, 1050]), force: courbe([0, 0.1], [0.42, 1], [0.48, 0]), siffle: 1.4, hache: 46 }), 0, 1], [claquettes(al, 0.42, 12, 2700), 0, 0.4])),
  matriarche_jet: s(BO, 4, al => couches(0.32, [souffle(al, { duree: 0.24, hz: courbe([0, 3400], [0.24, 900]), q: 1.1, forme: chute(0.006, 0.06) }), 0, 1], [coup(al, { de: 420, a: 150, vite: 0.02, tenue: 0.035, claque: 0.4 }), 0, 0.8], [glaire(al, 0.12, 4, [500, 1600]), 0, 0.4])),
  toile_touche: s(EN, 3, al => couches(0.26, [soie(al, 0.14, 70), 0, 0.7], [glaire(al, 0.2, 5, [350, 1300]), 0, 0.8])),
  toile_englue: s(BO, 2, al => couches(0.55, [glaire(al, 0.4, 13, [200, 1100]), 0, 1], [grince(al, { duree: 0.42, rythme: courbe([0, 160], [0.42, 60]), caisse: [900, 1900, 3300], q: 12 }), 0.06, 0.5])),
  cocon_emballe: s(BO, 1, al => couches(1.25, ...[0, 0.17, 0.33, 0.48, 0.62, 0.75].map((t, i) => [souffle(al, { duree: 0.22, hz: courbe([0, 700 + i * 120], [0.12, 2300 + i * 150], [0.22, 1000]), q: 1.6 }), t, 0.55]), [soie(al, 1, 70), 0, 0.5], [grince(al, { duree: 0.5, rythme: courbe([0, 60], [0.5, 170]), caisse: [600, 1300, 2500], q: 12 }), 0.7, 0.7])),
  cocon_coup: s(EN, 3, al => couches(0.24, [coup(al, { de: 210, a: 100, tenue: 0.03, claque: 0.5, clair: 900 }), 0, 1], [soie(al, 0.18, 60), 0.01, 0.5])),
  cocon_libere: s(EN, 1, al => couches(0.9, [soie(al, 0.75, 170), 0, 1], [filtrer(gagner(bruit(al, 0.5), chute(0.01, 0.12)), 'bande', courbe([0, 1200], [0.5, 4200]), 0.8), 0, 0.7], [coup(al, { de: 180, a: 70, tenue: 0.05 }), 0, 0.5])),
  // Saut au plafond : on l'entend courir là-haut, mais ni où ni quand elle retombe (surprise voulue)
  matriarche_accroupie: s(BO, 2, al => couches(0.45, [grince(al, { duree: 0.4, rythme: courbe([0, 40], [0.4, 95]), caisse: [380, 820, 1700], q: 9 }), 0, 0.8], [claquettes(al, 0.35, 8, 1300), 0, 0.4])),
  matriarche_bond: s(BO, 1, al => couches(1, [coup(al, { de: 190, a: 55, tenue: 0.12, claque: 0.9 }), 0, 0.9], [souffle(al, { duree: 0.55, hz: courbe([0, 260], [0.55, 2100]), q: 0.9, forme: cloche(0.55, 0.3, 1) }), 0, 0.9], [strider(al, { duree: 0.6, hz: courbe([0, 700], [0.15, 1250], [0.6, 900]), force: cloche(0.6, 0.25, 1) }), 0.02, 0.6], [gravats(al, 0.6, 12, 0.5), 0.1, 0.2])),
  matriarche_plafond: s(BO, 1, al => boucler(couches(2.9, [filtrer(claquettes(al, 2.9, 52, 1300, () => 2.8 * al()), 'bas', 2600), 0, 1], [gravats(al, 2.8, 26, 0.25), 0, 0.3], [filtrer(strider(al, { duree: 2.8, hz: courbe([0, 240], [1.4, 300], [2.8, 240]), force: cloche(2.8, 0.5, 1), siffle: 1.5 }), 'bas', 2400), 0, 0.22]), 0.3), BOUCLE),
  matriarche_ecrase: s(BO, 1, al => couches(1.8, [ecrasement(al, 1.5, 1.1), 0, 1], [claquettes(al, 0.3, 10, 1000), 0, 0.55], [glaire(al, 0.35, 10), 0.02, 0.4], [strider(al, { duree: 0.8, hz: courbe([0, 900], [0.1, 1150], [0.8, 520]), force: cloche(0.8, 0.2, 1) }), 0.12, 0.6], [gravats(al, 1.3, 26), 0.08, 0.3]), FORT),
  // Grande toile et nuage de poison
  matriarche_gorge: s(BO, 2, al => couches(0.75, [glaire(al, 0.7, 34, [130, 600]), 0, 1], [souffle(al, { duree: 0.7, hz: courbe([0, 500], [0.7, 1700]), q: 1.3, forme: courbe([0, 0.1], [0.6, 1], [0.7, 0]) }), 0, 0.5])),
  matriarche_crache_toile: s(BO, 1, al => couches(0.6, [coup(al, { de: 300, a: 90, tenue: 0.07, claque: 0.8 }), 0, 0.9], [souffle(al, { duree: 0.5, hz: courbe([0, 2300], [0.5, 700]), q: 0.9, forme: chute(0.01, 0.13) }), 0, 1], [soie(al, 0.45, 80), 0.05, 0.5])),
  matriarche_crache_poison: s(BO, 1, al => couches(0.7, [glaire(al, 0.35, 16, [150, 900]), 0, 1], [souffle(al, { duree: 0.6, hz: courbe([0, 1100], [0.15, 2600], [0.6, 1200]), q: 0.8, forme: chute(0.02, 0.17) }), 0, 0.9])),
  toile_etale: s(BO, 1, al => couches(0.85, [coup(al, { de: 150, a: 60, tenue: 0.08, claque: 0.6, clair: 800 }), 0, 0.8], [soie(al, 0.75, 130), 0.02, 0.8], [grince(al, { duree: 0.6, rythme: courbe([0, 220], [0.6, 60]), caisse: [800, 1700, 3000], q: 12 }), 0.05, 0.5])),
  poison_etale: s(BO, 1, al => couches(1.5, [eclabousse(al, { duree: 0.6, taille: 0.6, clair: 2400 }), 0, 0.6], [gagner(filtrer(bruit(al, 1.45), 'bande', courbe([0, 5200], [1.45, 2600]), 0.8), chute(0.05, 0.4)), 0, 0.9], [bulles(al, 1.4, 40, [240, 1100]), 0.05, 0.6])),
  poison: s(AM, 1, al => boucler(couches(4.4, [bulles(al, 4.4, 95, [190, 1000]), 0, 0.8], [gagner(filtrer(bruit(al, 4.4), 'bande', 3600, 0.9), balance(al, 3)), 0, 0.16]), 0.4), BOUCLE),
  matriarche_furie: s(BO, 1, al => couches(2.5,
    [strider(al, { duree: 2.1, hz: courbe([0, 700], [0.3, 1500], [1.3, 1650], [2.1, 560]), force: courbe([0, 0], [0.1, 1], [1.5, 0.9], [2.1, 0]), hache: 34, dur: 1.4 }), 0, 1],
    [strider(al, { duree: 1.9, hz: courbe([0, 330], [0.4, 610], [1.9, 260]), force: courbe([0, 0], [0.2, 1], [1.9, 0]), hache: 26, siffle: 0.2 }), 0.08, 0.7],
    [seisme(al, 2.3, courbe([0, 0], [0.3, 1], [2.3, 0])), 0, 0.6], [claquettes(al, 1.6, 60, 2100), 0.2, 0.3]), FORT),
  matriarche_touche: s(BO, 4, al => couches(0.3, [carapace(al), 0, 1], [glaire(al, 0.2, 5, [250, 1000]), 0.01, 0.6])),
  matriarche_douleur: s(BO, 3, (al, i) => strider(al, { duree: 0.42, hz: courbe([0, 900 + i * 130], [0.08, 1350 + i * 130], [0.42, 700]), force: cloche(0.42, 0.25, 1) })),
  matriarche_mort: s(BO, 1, al => couches(4.1,
    [strider(al, { duree: 2.7, hz: courbe([0, 1500], [0.4, 1250], [1.2, 1350], [2.7, 190]), force: courbe([0, 0.4], [0.08, 1], [1.3, 0.8], [2.7, 0]), dur: 1.3 }), 0, 1],
    [glaire(al, 1.8, 60, [100, 700]), 0.9, 0.7], [ecrasement(al, 1.2, 1), 2.1, 0.8], [claquettes(al, 1.7, 26, 1200, k => 1.6 * Math.sqrt(k)), 2.2, 0.5]), FORT),

  // Ses petits
  araignee_sort: s(EN, 3, al => couches(0.5, [claquettes(al, 0.42, 12, 2900), 0, 0.8], [strider(al, { duree: 0.25, hz: courbe([0, 1700], [0.25, 2200]), force: cloche(0.25), hache: 50 }), 0.1, 0.4])),
  araignee_frappe: s(EN, 3, al => couches(0.22, [strider(al, { duree: 0.16, hz: courbe([0, 2100], [0.16, 1500]), force: chute(0.01, 0.05), hache: 55 }), 0, 0.7], [claquettes(al, 0.1, 3, 3000), 0.02, 0.8])),
  araignee_touche: s(EN, 4, al => couches(0.2, [carapace(al, 1.7), 0, 1], [glaire(al, 0.12, 3, [500, 1600]), 0, 0.5])),
  araignee_mort: s(EN, 4, al => couches(0.5, [glaire(al, 0.35, 11, [280, 1300]), 0, 1], [carapace(al, 1.4), 0, 0.8], [strider(al, { duree: 0.26, hz: courbe([0, 2200], [0.26, 1000]), force: chute(0.01, 0.09), hache: 44 }), 0, 0.45])),

  ambiance_matriarche: s(AM, 1, al => [0, 1].map(() => boucler(couches(13.5,
    [grave(al, 13.5, 260, 0.3), 0, 0.3], [vent(al, 13.5, 700, 5, 0.6), 0, 0.4], [bourdon(al, 13.5, [49, 73.8, 77.6]), 0, 0.14],
    [semer(vide(13.5), 7, () => 12.5 * al(), () => filtrer(claquettes(al, 0.5, 9, 2300), 'bas', 3400), () => entre(al, 0.2, 1)), 0, 0.12],
    [semer(vide(13.5), 9, () => 13 * al(), () => goutte(al), () => entre(al, 0.2, 1)), 0, 0.22]), 1.5)), BOUCLE),
};
function ploc(al) { return couches(0.16, [coup(al, { de: 340, a: 120, vite: 0.02, tenue: 0.028, claque: 0.5, clair: 1300, duree: 0.15 }), 0, 1], [bulle(al, entre(al, 350, 700), 0.05, 0.8), 0.015, 0.45]); }
function carapace(al, k = 1) { return couches(0.2, [resonne(al, { hz: 420 * k * entre(al, 0.85, 1.2), tenue: 0.016, dur: 0.55, modes: 6, frappe: 1, duree: 0.15 }), 0, 1], [soie(al, 0.06, 90), 0.004, 0.6], [coup(al, { de: 260 * k, a: 100 * k, tenue: 0.03, claque: 0.7 }), 0, 0.7]); }
function goutte(al) { return couches(0.2, [bulle(al, entre(al, 900, 2100), 0.09, 0.35), 0.004, 1], [crepite(al), 0, 0.3]); }

// ---------- Engloutisseuse : rugissements, plaintes graves sous l'eau, gerbes et tentacules ----------
function mugir(al, { duree, hz, force, ouvre, eau = 0.35, chant = 0.4 }) {
  const f = (a, b) => t => a + (b - a) * ouvre(t), va = ondule(al, 3.2);
  let p = 0;
  const grave = voix(al, { duree, hz, force, rauque: 0.5, grain: 17, sous: 0.55, air: 0.25, tremble: 0.035, sature: 2.2, brut: 0.3, gueule: [[f(130, 330), 4, 1], [f(330, 760), 5, 0.8], [f(850, 1500), 6, 0.3]] });
  // Chant de baleine par-dessus : une plainte qui glisse
  const plainte = onde(duree, t => { p += hz(t) * 5.02 * (1 + 0.05 * va() + 0.012 * Math.sin(TOUR * 5.5 * t)) / 44100; return (Math.sin(TOUR * p) + 0.45 * Math.sin(TOUR * 2 * p) + 0.2 * Math.sin(TOUR * 3 * p)) * force(t); });
  return tuyau(couches(duree, [grave, 0, 1], [caler(plainte), 0, chant], [bulles(al, duree, Math.round(26 * duree), [120, 620]), 0, eau]), 15.5, 0.38, 0.6);
}
/**
 * Rugissement de monstre marin : trois gorges désaccordées dont chaque battement tombe au hasard. Rien n'y est régulier, sinon on entend
 * un moteur (retour d'Eymeric). hz : hauteur ; ouvre : gueule de 0 à 1 ; eau : gargouillis
 */
function hurler(al, { duree, hz, force, ouvre, eau = 0.3 }) {
  const f = (a, b) => t => a + (b - a) * ouvre(t), v = ondule(al, 11), l = [1, 1.41, 2.13].map(k => ({ k, p: al(), j: 1, a: 1 }));
  const src = onde(duree, t => {
    let y = 0, g = 0;
    for (const c of l) { c.p += hz(t) * c.k * c.j / 44100; if (c.p >= 1) { c.p -= 1; c.j = entre(al, 0.6, 1.55); c.a = entre(al, 0.25, 1); } y += (1 - 2 * c.p) * c.a; g += c.a * (1 - c.p); }
    return (y * 0.6 + (al() * 2 - 1) * g * 0.9) * (0.75 + 0.25 * v());
  }), x = vide(duree + 0.5);
  for (const [h, q, g] of [[f(260, 560), 2.6, 1], [f(640, 1250), 3.2, 1], [f(1700, 2700), 3, 0.7]]) ajouter(x, filtrer(src.slice(), 'bande', h, q), 0, g);
  saturer(gagner(caler(x), t => (t < duree ? force(t) : 0)), 3.2);
  ajouter(x, bulles(al, duree, Math.round(30 * duree), [180, 900]), 0, eau);
  return caler(filtrer(tuyau(tuyau(x, 61, 0.38, 0.45), 97, 0.3, 0.5), 'haut', 90));      // l'écho de la caverne
}
/** Lanière de chair mouillée qui fend l'air */
const fouet = (al, duree, haut = 1300) => couches(duree, [souffle(al, { duree, hz: courbe([0, 180], [duree * 0.7, haut], [duree, haut * 0.5]), q: 1, forme: cloche(duree, 0.72, 1.5) }), 0, 1], [bulles(al, duree, Math.round(duree * 24), [500, 1900]), 0, 0.12]);

const pieuvre = {
  pieuvre_monte: s(BO, 1, al => couches(1.75, [seisme(al, 1.7, courbe([0, 0], [1.5, 1], [1.7, 0.2])), 0, 0.8], [bulles(al, 1.7, 130, [110, 900], () => Math.sqrt(al())), 0, 0.8], [mugir(al, { duree: 1.6, hz: courbe([0, 34], [1.6, 58]), force: courbe([0, 0], [1.4, 1], [1.6, 0]), ouvre: () => 0.1 }), 0.05, 0.7])),
  pieuvre_gerbe: s(BO, 2, al => couches(2.1, [eclabousse(al, { duree: 2, taille: 1.7, clair: 6000, forme: chute(0.03, 0.42), gouttes: 150 }), 0, 1], [ecrasement(al, 1.1, 0.8), 0, 0.6], [gagner(filtrer(bruit(al, 1.6), 'haut', 2500), t => cloche(1.6, 0.35, 1.5)(t)), 0.3, 0.14]), FORT),
  pieuvre_cri: s(BO, 1, al => couches(3, [hurler(al, { duree: 2.2, hz: courbe([0, 90], [0.3, 175], [1.1, 190], [2.2, 85]), force: courbe([0, 0], [0.07, 1], [1.4, 0.9], [2.2, 0]), ouvre: courbe([0, 0.1], [0.3, 1], [1.4, 0.85], [2.2, 0.1]) }), 0, 1], [impact(al, 0.6), 0, 0.45], [eclabousse(al, { duree: 1.4, taille: 1, clair: 5000 }), 0.05, 0.35]), FORT),
  pieuvre_gronde: s(BO, 3, (al, i) => mugir(al, { duree: 1.5, hz: courbe([0, 46 + i * 6], [0.6, 56 + i * 7], [1.5, 38]), force: cloche(1.5, 0.4, 1), ouvre: cloche(1.5, 0.4, 1), chant: 0.55 })),
  tentacule_sort: s(BO, 3, al => couches(0.8, [eclabousse(al, { duree: 0.75, taille: 0.7, clair: 4600 }), 0, 1], [fouet(al, 0.5, 800), 0.03, 0.6], [glaire(al, 0.4, 9, [150, 700]), 0.05, 0.3])),
  tentacule_abat: s(BO, 3, al => fouet(al, 0.26, 2100)),
  tentacule_claque: s(BO, 3, al => couches(1.1, [coup(al, { de: 230, a: 48, vite: 0.03, tenue: 0.13, claque: 1, clair: 3600, sec: 0.02 }), 0, 1], [gagner(filtrer(bruit(al, 0.2), 'bande', 1500, 0.7), chute(0.001, 0.025)), 0, 0.9], [eclabousse(al, { duree: 0.9, taille: 0.8, clair: 5200 }), 0.02, 0.6], [gravats(al, 0.6, 9, 0.8), 0.06, 0.2]), FORT),
  tentacule_balaye: s(BO, 1, al => boucler(couches(1.7, [gagner(filtrer(bruit(al, 1.7, 'rose'), 'bande', t => 520 + 260 * Math.sin(TOUR * 2.5 * t), 1.1), t => 0.6 + 0.4 * Math.sin(TOUR * 2.5 * t)), 0, 1], [bulles(al, 1.7, 34, [350, 1800]), 0, 0.3], [seisme(al, 1.7, () => 1), 0, 0.35]), 0.3), BOUCLE),
  remous: s(BO, 1, al => boucler(couches(2.4, [bulles(al, 2.4, 170, [150, 1300]), 0, 1], [gagner(filtrer(bruit(al, 2.4, 'rose'), 'bas', 700), balance(al, 7)), 0, 0.5]), 0.3), BOUCLE),
  tentacule_jaillit: s(BO, 2, al => couches(1, [eclabousse(al, { duree: 0.95, taille: 1, clair: 5600, gouttes: 70 }), 0, 1], [fouet(al, 0.35, 1700), 0, 0.8], [coup(al, { de: 160, a: 50, tenue: 0.1, claque: 0.5 }), 0, 0.5])),
  etreinte: s(BO, 1, al => couches(0.9, [glaire(al, 0.6, 20, [120, 700]), 0, 1], [grince(al, { duree: 0.75, rythme: courbe([0, 40], [0.75, 120]), caisse: [240, 560, 1150], q: 8 }), 0.08, 0.8], [coup(al, { de: 180, a: 70, tenue: 0.07 }), 0, 0.6])),
  pieuvre_gonfle: s(BO, 2, al => couches(0.62, [mugir(al, { duree: 0.6, hz: courbe([0, 40], [0.6, 92]), force: courbe([0, 0.2], [0.5, 1], [0.6, 0]), ouvre: courbe([0, 0], [0.6, 0.5]), eau: 0.8 }), 0, 1], [souffle(al, { duree: 0.55, hz: courbe([0, 250], [0.55, 1100]), q: 1.2, forme: courbe([0, 0], [0.5, 1], [0.55, 0]) }), 0, 0.4])),
  pieuvre_crache: s(BO, 2, al => couches(0.75, [coup(al, { de: 240, a: 62, tenue: 0.09, claque: 0.7 }), 0, 0.9], [glaire(al, 0.45, 18, [160, 900]), 0, 1], [souffle(al, { duree: 0.55, hz: courbe([0, 1500], [0.55, 420]), q: 0.8, forme: chute(0.01, 0.13) }), 0, 0.8])),
  encre_tache: s(EN, 3, al => couches(0.4, [ploc(al), 0, 0.9], [glaire(al, 0.33, 9, [200, 1000]), 0.01, 0.9])),
  pieuvre_plonge: s(BO, 1, al => couches(1.3, [eclabousse(al, { duree: 0.9, taille: 1.3, clair: 3600 }), 0, 1], [bulles(al, 1.2, 90, [90, 600], () => al() * al()), 0.1, 0.9], [filtrer(mugir(al, { duree: 1, hz: courbe([0, 80], [1, 34]), force: chute(0.05, 0.35), ouvre: courbe([0, 0.6], [1, 0]) }), 'bas', courbe([0, 1600], [1, 220])), 0, 0.6])),
  pieuvre_bouillonne: s(BO, 1, al => boucler(couches(2.6, [seisme(al, 2.6, () => 1), 0, 0.8], [bulles(al, 2.6, 240, [90, 800]), 0, 1], [gagner(filtrer(bruit(al, 2.6, 'rose'), 'bas', 1500), balance(al, 9)), 0, 0.4]), 0.3), BOUCLE),
  pieuvre_furie: s(BO, 1, al => {      // plus lente et plus lourde que celle du centaure : quatre coups de cuivres saturés, le rugissement, et la vague qui monte
    const x = vide(4.6), sec = d => courbe([0, 0], [0.008, 1], [d * 0.75, 0.85], [d, 0]), A = [82.4, 123.5, 164.8, 246.9, 329.6], B = [87.3, 130.8, 174.6, 261.6, 349.2], C = [98, 146.8, 196, 293.7, 392];
    for (const [notes, t, d, g] of [[A, 0, 0.75, 1], [B, 0.95, 0.75, 1], [C, 1.9, 0.6, 1], [[...A, 493.9, 659.3], 2.65, 1.5, 1.15]]) {
      ajouter(x, fanfare(al, notes, d + 0.05, sec(d), { rage: 4, clair: 4600 }), t, 1.5 * g); ajouter(x, impact(al, g), t, 0.85 * g);
      ajouter(x, eclabousse(al, { duree: 0.9, taille: 1.4, clair: 5200 }), t, 0.5 * g);
    }
    for (const [t, g] of [[0.55, 0.6], [0.75, 0.7], [1.5, 0.6], [1.7, 0.75], [2.25, 0.65], [2.38, 0.75], [2.51, 0.9]]) { ajouter(x, tambour(al, 72, 0.08), t, g * 0.7); ajouter(x, peau(al), t, g * 0.7); }
    ajouter(x, hurler(al, { duree: 1.6, hz: courbe([0, 110], [0.25, 200], [1.6, 120]), force: courbe([0, 0], [0.06, 1], [1.1, 0.8], [1.6, 0]), ouvre: courbe([0, 0.2], [0.25, 1], [1.6, 0.4]) }), 0.05, 0.9);
    ajouter(x, hurler(al, { duree: 1.5, hz: courbe([0, 130], [0.2, 215], [1.5, 95]), force: courbe([0, 0], [0.05, 1], [1, 0.8], [1.5, 0]), ouvre: courbe([0, 0.3], [0.2, 1], [1.5, 0.2]) }), 2.7, 0.9);
    ajouter(x, gagner(filtrer(bruit(al, 2.6), 'bande', courbe([0, 500], [2.6, 3200]), 0.7), courbe([0, 0], [2.5, 1], [2.6, 0])), 0.05, 0.35);      // la vague
    return saturer(caler(x), 2.8);
  }, FORT),
  pieuvre_touche: s(BO, 4, al => chair(al, 1)),
  tentacule_touche: s(BO, 4, al => chair(al, 1.35)),
  tentacule_tranchee: s(BO, 2, al => couches(1.1, [souffle(al, { duree: 0.16, hz: courbe([0, 1500], [0.16, 4200]), q: 1.4 }), 0, 0.6], [chair(al, 0.8), 0.05, 1], [glaire(al, 0.7, 28, [130, 900]), 0.08, 0.8], [mugir(al, { duree: 0.85, hz: courbe([0, 120], [0.12, 142], [0.85, 62]), force: cloche(0.85, 0.2, 1), ouvre: cloche(0.85, 0.2, 1), chant: 0.6 }), 0.08, 0.8]), FORT),
  pieuvre_mort: s(BO, 1, al => {      // le coup fatal, un dernier rugissement qui se brise, puis la masse s'effondre dans l'eau et coule
    const casse = ondule(al, 7), r = hurler(al, { duree: 1.9, hz: courbe([0, 210], [0.3, 180], [1.9, 70]), force: t => courbe([0, 0.5], [0.04, 1], [0.9, 0.85], [1.9, 0])(t) * (t < 0.7 ? 1 : 0.55 + 0.45 * Math.sign(casse())), ouvre: courbe([0, 1], [0.9, 0.7], [1.9, 0]), eau: 0.5 });
    return couches(5, [impact(al, 1), 0, 0.9], [r, 0, 1.7],
      [ecrasement(al, 1.4, 1.1), 1.75, 0.7], [eclabousse(al, { duree: 2.2, taille: 1.8, clair: 5600, forme: chute(0.03, 0.5), gouttes: 160 }), 1.78, 1], [impact(al, 1), 1.75, 0.35],
      [gagner(bulles(al, 2.6, 170, [110, 900], () => Math.pow(al(), 1.4)), courbe([0, 1], [1, 0.8], [2.6, 0.05])), 2.2, 0.7], [filtrer(eclabousse(al, { duree: 1.6, taille: 1, clair: 2600 }), 'bas', 1800), 2.7, 0.35], [glas(al, 123.5), 1.8, 0.35]);
  }, FORT),

  maree_monte: s(AM, 1, al => couches(3.6, [gagner(filtrer(bruit(al, 3.5, 'rose'), 'bas', courbe([0, 350], [2.6, 2600], [3.5, 900])), courbe([0, 0], [0.5, 0.5], [2.6, 1], [3.5, 0])), 0, 1], [bulles(al, 3.3, 170, [130, 1100]), 0.1, 0.6], [seisme(al, 3.4, courbe([0, 0], [0.4, 1], [3.4, 0])), 0, 0.6])),
  maree_descend: s(AM, 1, al => couches(2.9, [gagner(filtrer(bruit(al, 2.8, 'rose'), 'bande', courbe([0, 1300], [2.8, 380]), 0.9), courbe([0, 0], [0.4, 1], [2, 0.7], [2.8, 0])), 0, 0.9], [bulles(al, 2.8, 150, [170, 900], k => 0.2 + 0.8 * al()), 0, 0.9], [grince(al, { duree: 1.1, rythme: courbe([0, 24], [1.1, 60]), caisse: [210, 480, 900], q: 7 }), 1.7, 0.35])),
  noye_sort: s(EN, 3, al => couches(1.1, [eclabousse(al, { duree: 0.7, taille: 0.5, clair: 3200 }), 0, 0.8], [rale(al, 0.95, 82), 0.1, 0.8])),
  noye_agrippe: s(EN, 3, (al, i) => rale(al, 0.7, 104 + i * 8, 1)),
  noye_touche: s(EN, 4, al => chair(al, 1.6)),
  noye_mort: s(EN, 4, al => couches(1.1, [rale(al, 0.7, 116), 0, 0.7], [chair(al, 1.3), 0, 0.8], [eclabousse(al, { duree: 0.7, taille: 0.6, clair: 3000 }), 0.25, 0.8])),

  ambiance_pieuvre: s(AM, 1, al => [0, 1].map(() => boucler(couches(13.5,
    [grave(al, 13.5, 220, 0.3), 0, 0.3], [vent(al, 13.5, 520, 1.2, 0.8), 0, 0.4], [bourdon(al, 13.5, [43.7, 65.4, 87.6]), 0, 0.14],
    [semer(vide(13.5), 26, () => 13 * al(), () => goutte(al), () => 0.1 + 0.9 * al() * al()), 0, 0.4], [bulles(al, 13.5, 46, [180, 700]), 0, 0.16]), 1.5)), BOUCLE),
  clapotis: s(AM, 1, al => boucler(couches(8.4, [vent(al, 8.4, 700, 0.6, 1.4), 0, 0.8], [bulles(al, 8.4, 130, [260, 1500]), 0, 0.5]), 1), BOUCLE),
};
function chair(al, k) { return couches(0.34, [coup(al, { de: 210 * k, a: 75 * k, tenue: 0.045, claque: 0.8, clair: 1800 }), 0, 1], [glaire(al, 0.26, 8, [220 * k, 1000 * k]), 0.005, 0.8]); }
function rale(al, duree, hz, ouvert = 0.5) { return tuyau(couches(duree, [voix(al, { duree, hz: courbe([0, hz * 0.9], [duree * 0.4, hz * 1.12], [duree, hz * 0.7]), force: cloche(duree, 0.35, 1), rauque: 0.9, grain: 21, sous: 0.5, air: 0.7, tremble: 0.06, gueule: [[t => 380 + 260 * ouvert * cloche(duree)(t), 6, 1], [t => 860 + 280 * ouvert * cloche(duree)(t), 7, 0.6], [2300, 7, 0.2]] }), 0, 1], [bulles(al, duree, Math.round(16 * duree), [170, 700]), 0, 0.5]), 9, 0.25, 0.6); }

// ---------- Centaure : sabots, armes, musique de furie et de mort, foule de l'arène ----------
// Pas de voix de cheval : après trois essais, Eymeric l'a trouvée irréaliste. Le centaure n'a que ses naseaux, ses sabots et ses armes.
// Peu de sons, à la demande d'Eymeric : l'arène est déjà bruyante. Rien pour les gestes, les filets ni le début des attaques qui se voient bien.
/** Naseaux : souffle qui claque des lèvres */
const renacler = (al, duree, bat = 26) => { const v = ondule(al, bat * 1.6), c = chute(0.03, duree * 0.3); let p = 0; return caler(gagner(filtrer(filtrer(bruit(al, duree, 'rose'), 'bas', courbe([0, 2600], [duree, 900])), 'haut', 160), t => { p += bat * (1 - 0.4 * t / duree) * (1 + 0.3 * v()) / 44100; return c(t) * Math.pow(0.5 + 0.5 * Math.sin(TOUR * p), 1.6); })); };
/** Voix de guerrier (personnages seulement : au niveau 3, Eymeric y entendait un moteur). voyelle de 0 (o) à 1 (a) */
export function crier(al, { duree, hz, force, voyelle = () => 1, rauque = 0.55, k = 1 }) {
  const f = (a, b) => t => (a + (b - a) * voyelle(t)) * k;
  return couches(duree, ...[1, 0.994].map((d, i) => [voix(al, { duree, hz: t => hz(t) * d, force, rauque, grain: 38, sous: 0.3, air: 0.3, tremble: 0.022, sature: 2.1, brut: 0.08, gueule: [[f(480, 760), 6, 1], [f(880, 1230), 8, 0.7], [2600 * k, 9, 0.35], [3500 * k, 9, 0.2]] }), i * 0.006, 1 - i * 0.4]));
}
const sable = (al, duree, forme, clair = 3200) => { const v = ondule(al, 60); return caler(gagner(filtrer(filtrer(bruit(al, duree), 'bas', clair), 'haut', 500), t => forme(t) * (0.6 + 0.4 * v()))); };
const sabotSable = al => couches(0.2, [coup(al, { de: entre(al, 210, 270), a: 66, vite: 0.018, tenue: 0.03, claque: 1.1, clair: 1500, duree: 0.18 }), 0, 1], [resonne(al, { hz: entre(al, 330, 420), tenue: 0.013, dur: 0.4, modes: 4, duree: 0.08 }), 0, 0.45], [sable(al, 0.12, chute(0.002, 0.025)), 0.005, 0.35]);
/** Foule : une quarantaine de voix qui glissent vers la voyelle « a » (cri) ou « ou » (déception), et des applaudissements */
function foule(al, { duree, force, sens = 1, claps = 0, n = 40 }) {
  const x = vide(duree), groupes = [[730, 1150, 2500], [640, 1040, 2350], [820, 1300, 2700], [560, 900, 2200]];
  groupes.forEach((g, q) => {
    const src = gagner(bruit(al, duree, 'rose'), 0.9);
    for (let i = 0; i < n / 4; i++) {
      const base = entre(al, 120, 340), t0 = entre(al, 0, duree * 0.18), v = ondule(al, 6), k = entre(al, 0.4, 1);
      let p = al();
      ajouter(src, onde(duree - t0, t => { p += base * (1 + sens * 0.28 * Math.min(1, t * 1.5) + 0.035 * v()) / 44100; p -= p | 0; return (1 - 2 * p) * k * Math.min(1, t * 5); }), t0, 0.32);
    }
    const u = sens > 0 ? 1 : 0.62;
    ajouter(x, filtrer(src.slice(), 'bande', g[0] * u, 3.2), 0, 1); ajouter(x, filtrer(src.slice(), 'bande', g[1] * u, 4), 0, 0.8); ajouter(x, filtrer(src, 'bande', g[2], 4), 0, 0.3 * u + q * 0.02);
  });
  caler(gagner(x, force));
  if (claps) ajouter(x, caler(semer(vide(duree), claps, () => duree * 0.95 * al(), () => gagner(filtrer(bruit(al, 0.03), 'bande', entre(al, 900, 2300), 1.6), chute(0.0006, 0.006)), (i, t) => force(t) * entre(al, 0.3, 1))), 0, 0.4);
  return x;
}
const hampe = al => resonne(al, { hz: 520, tenue: 0.018, dur: 0.4, modes: 4, rapports: [1, 2.76, 5.4, 8.9], duree: 0.12 });

const centaure = {
  sabot: s(BO, 6, sabotSable),
  centaure_renacle: s(BO, 3, al => renacler(al, 0.55)),
  centaure_souffle: s(BO, 3, al => couches(0.75, [souffle(al, { duree: 0.28, hz: courbe([0, 700], [0.28, 1300]), q: 1, couleur: 'rose' }), 0, 0.6], [renacler(al, 0.45, 19), 0.27, 1])),      // il est essoufflé : c'est le moment de le frapper
  // Double hache
  centaure_tournoie: s(BO, 2, al => couches(0.9, [epee(al, 1150, 0.2), 0, 0.5], [souffle(al, { duree: 0.16, hz: courbe([0, 2600], [0.16, 6800]), q: 1.6, forme: courbe([0, 0.2], [0.12, 1], [0.16, 0]) }), 0, 0.6], [souffle(al, { duree: 0.6, hz: courbe([0, 380], [0.25, 1500], [0.6, 420]), q: 0.9, forme: cloche(0.6, 0.4, 1.4) }), 0.06, 1])),      // la lame sort et prend son élan
  hache_passe: s(BO, 4, al => couches(0.36, [souffle(al, { duree: 0.32, hz: courbe([0, 240], [0.15, 1050], [0.32, 280]), q: 1.2, forme: cloche(0.32, 0.5, 2) }), 0, 1], [filtrer(epee(al, 900, 0.08), 'haut', 900), 0.1, 0.1])),
  // Arc
  arc_tend: s(BO, 3, al => couches(0.5, [grince(al, { duree: 0.42, rythme: courbe([0, 38], [0.42, 110]), caisse: [330, 760, 1600, 2900], q: 13, forme: courbe([0, 0.2], [0.36, 1], [0.42, 0]) }), 0, 1])),
  arc_lache: s(BO, 4, al => couches(0.5, [corde(al, { hz: entre(al, 92, 106), duree: 0.35, tenue: 0.07, brillance: 0.75 }), 0, 0.9], [coup(al, { de: 260, a: 120, tenue: 0.03, claque: 0.9, clair: 3000 }), 0, 0.6], [souffle(al, { duree: 0.4, hz: courbe([0, 3000], [0.4, 1500]), q: 2.2, forme: chute(0.015, 0.1) }), 0.02, 0.7])),
  fleche_plante: s(EN, 3, al => couches(0.25, [coup(al, { de: 210, a: 110, tenue: 0.022, claque: 0.8, clair: 1900 }), 0, 1], [corde(al, { hz: 130, duree: 0.2, tenue: 0.05, brillance: 0.4 }), 0.005, 0.35], [sable(al, 0.1, chute(0.002, 0.02)), 0, 0.3])),
  // Ruée
  centaure_ruee: s(BO, 2, al => couches(1, [souffle(al, { duree: 0.9, hz: courbe([0, 420], [0.25, 1500], [0.9, 600]), q: 0.8, forme: cloche(0.9, 0.25, 1.2) }), 0, 1], [sable(al, 0.6, chute(0.01, 0.13), 4600), 0, 0.7], [sabotSable(al), 0, 0.8], [sabotSable(al), 0.09, 0.7]), FORT),
  centaure_derape: s(BO, 2, al => couches(0.75, [sable(al, 0.7, courbe([0, 0], [0.05, 1], [0.3, 0.7], [0.7, 0]), 4200), 0, 1], [sabotSable(al), 0, 0.7], [sabotSable(al), 0.09, 0.6], [renacler(al, 0.35), 0.3, 0.3])),
  // Ruade
  ruade: s(BO, 2, al => couches(0.8, [souffle(al, { duree: 0.26, hz: courbe([0, 300], [0.13, 1300], [0.26, 500]), q: 1 }), 0, 0.7], [coup(al, { de: 260, a: 58, tenue: 0.1, claque: 1, clair: 2600 }), 0.05, 1], [coup(al, { de: 240, a: 62, tenue: 0.09, claque: 1, clair: 2400 }), 0.1, 0.8], [sable(al, 0.5, chute(0.01, 0.12), 4000), 0.05, 0.45])),
  // Hache lancée
  hache_arme: s(BO, 2, al => couches(0.95, [hampe(al), 0, 0.6], [epee(al, 1300, 0.14), 0.05, 0.3], [souffle(al, { duree: 0.85, hz: courbe([0, 420], [0.85, 2300]), q: 1.3, forme: courbe([0, 0], [0.75, 1], [0.85, 0]) }), 0.06, 1])),      // il lève la hache : l'air siffle de plus en plus haut
  hache_vol: s(BO, 1, al => boucler(gagner(filtrer(bruit(al, 1.2), 'bande', t => 560 + 460 * Math.pow(0.5 + 0.5 * Math.sin(TOUR * 10 * t), 2), 1.4), t => 0.08 + Math.pow(0.5 + 0.5 * Math.sin(TOUR * 10 * t), 3)), 0.2), BOUCLE),
  hache_ricoche: s(BO, 2, al => couches(1.2, [epee(al, 610, 0.38), 0, 1], [epee(al, 1330, 0.16), 0.004, 0.4], [coup(al, { de: 220, a: 70, tenue: 0.07, claque: 1 }), 0, 0.8], [gravats(al, 0.7, 14, 0.8), 0.03, 0.35])),
  // Lasso
  lasso_tourne: s(BO, 1, al => boucler(gagner(filtrer(bruit(al, 1.4), 'bande', t => 900 + 620 * Math.sin(TOUR * 5 * t), 2.2), t => 0.15 + 0.85 * Math.pow(0.5 + 0.5 * Math.sin(TOUR * 5 * t), 2)), 0.2), BOUCLE),
  traine: s(BO, 1, al => boucler(couches(2.3, [sable(al, 2.3, () => 1, 2600), 0, 1], [filtrer(gravats(al, 2.2, 26, 0.3), 'bas', 1800), 0, 0.3]), 0.3), BOUCLE),
  corde_coup: s(EN, 3, al => couches(0.2, [grince(al, { duree: 0.12, rythme: 240, caisse: [700, 1500, 2800], q: 10, forme: chute(0.002, 0.04) }), 0, 1], [coup(al, { de: 240, a: 130, tenue: 0.02 }), 0, 0.5])),
  corde_casse: s(EN, 1, al => couches(0.6, [corde(al, { hz: 150, duree: 0.35, tenue: 0.06, brillance: 0.8 }), 0, 0.8], [gagner(filtrer(bruit(al, 0.2), 'haut', 1200), chute(0.001, 0.03)), 0, 1], [souffle(al, { duree: 0.3, hz: courbe([0, 2600], [0.3, 900]), q: 1.6 }), 0.03, 0.6])),
  sable_souleve: s(BO, 1, al => boucler(couches(3.4, [gagner(filtrer(bruit(al, 3.4, 'rose'), 'bande', t => 900 + 380 * Math.sin(TOUR * 0.625 * t), 0.9), balance(al, 4)), 0, 1], [sable(al, 3.4, () => 1, 5200), 0, 0.35]), 0.4), BOUCLE),
  centaure_furie: s(BO, 1, al => {      // aucun cri : une charge de guerre. Impact, impact un demi-ton plus haut, roulement, puis le thème (ré, fa, mi bémol, ré) et un coup final sec
    const x = vide(4), sec = d => courbe([0, 0], [0.006, 1], [d * 0.7, 0.8], [d, 0]), D = [73.4, 110, 146.8, 220, 293.7], E = [77.8, 116.5, 155.6, 233.1, 311.1], F = [87.3, 130.8, 174.6, 261.6, 349.2];
    for (const [notes, t, d, g] of [[D, 0, 0.42, 0.9], [E, 0.7, 0.42, 0.9], [D, 1.4, 0.62, 1], [F, 2.1, 0.32, 0.95], [E, 2.45, 0.32, 0.95], [[...D, 440, 587.3], 2.8, 1.05, 1.1]]) ajouter(x, fanfare(al, notes, d + 0.05, sec(d)), t, g * 1.7);
    for (const t of [0.35, 0.525, 1.05, 1.225, 1.75, 1.925]) ajouter(x, fanfare(al, [146.8, 220], 0.13, chute(0.004, 0.05)), t, 0.95);      // relances
    for (const [t, g] of [[0, 1], [0.7, 1], [1.4, 1.2], [2.1, 0.9], [2.45, 0.9], [2.8, 1.4]]) ajouter(x, impact(al, g), t, g * 0.75);
    for (const [t, g] of [[0.35, 0.6], [0.525, 0.7], [1.05, 0.6], [1.137, 0.65], [1.225, 0.75], [1.312, 0.85], [1.75, 0.6], [1.925, 0.7], [2.275, 0.6], [2.625, 0.75], [2.712, 0.85]]) { ajouter(x, tambour(al, 78, 0.07), t, g * 0.7); ajouter(x, peau(al), t, g * 0.8); }
    return saturer(caler(x), 3);
  }, FORT),
  centaure_touche: s(BO, 4, al => couches(0.32, [chair(al, 1.15), 0, 1], [cliquetis(al, 0.12, 2, 1700), 0, 0.25])),
  centaure_mort: s(BO, 1, al => {      // aucun cri : le coup fatal, le corps et la hache qui tombent, puis un glas et un chœur qui s'éteint
    const tient = d => courbe([0, 0], [0.12, 1], [d * 0.45, 0.75], [d, 0]);
    return couches(4.4, [tambour(al, 58, 0.14), 0, 0.7], [peau(al), 0, 0.4], [epee(al, 640, 0.3), 0, 0.3], ...[233.1, 293.7, 349.2].map(hz => [choeur(al, hz, 1.25, tient(1.25), { ouvert: 0.6 }), 0, 0.4]),
      [sabotSable(al), 0.4, 0.5], [sabotSable(al), 0.62, 0.55],
      [coup(al, { de: 190, a: 54, tenue: 0.14, claque: 1.1, clair: 1900, sec: 0.035 }), 1, 0.9], [sable(al, 1.1, chute(0.02, 0.28)), 1, 0.5], [cliquetis(al, 0.5, 9, 900), 1.05, 0.35], [epee(al, 820, 0.25), 1.3, 0.25], [epee(al, 900, 0.12), 1.52, 0.14],
      [glas(al, 146.8), 1, 0.75], ...[220, 293.7, 440].map(hz => [choeur(al, hz, 3.2, tient(3.2), { ouvert: 0.25 }), 1.05, 0.42]));
  }, FORT),
  colonne_brise: s(BO, 1, al => couches(2.8, [ecrasement(al, 0.9, 0.7), 0, 0.8], [gravats(al, 0.7, 26, 1.4), 0.02, 0.5], [grince(al, { duree: 0.55, rythme: courbe([0, 30], [0.55, 90]), caisse: [150, 340, 800], q: 5, forme: courbe([0, 0.3], [0.5, 1], [0.55, 0]) }), 0.12, 0.6], [ecrasement(al, 1.6, 1.4), 0.62, 1], [gravats(al, 2, 70, 2), 0.65, 0.6]), FORT),

  // Gladiateurs
  gladiateur_touche: s(EN, 4, al => couches(0.28, [chair(al, 1.4), 0, 1], [cliquetis(al, 0.1, 2, 1900), 0, 0.3])),
  gladiateur_mort: s(EN, 4, al => { const t = entre(al, 0.2, 0.28); return couches(0.85, [chair(al, 1.4), 0, 0.7], [coup(al, { de: 180, a: 66, tenue: 0.05, claque: 0.9, clair: 1700 }), t, 1], [cliquetis(al, 0.3, 6, 1100), t, 0.35], [sable(al, 0.35, chute(0.008, 0.07)), t, 0.4], [epee(al, entre(al, 1300, 1700), 0.05), t + 0.1, 0.3], [epee(al, entre(al, 1500, 1900), 0.03), t + 0.24, 0.15]); }),      // il tombe, son arme rebondit
  bouclier_bloque: s(EN, 4, al => couches(0.6, [resonne(al, { hz: entre(al, 330, 420), tenue: 0.12, dur: 0.72, modes: 9, frappe: 0.7 }), 0, 1], [coup(al, { de: 250, a: 105, tenue: 0.04, claque: 0.9, clair: 2600 }), 0, 0.7])),
  signal: s(EN, 1, al => { let p = 0; return couches(0.6, [onde(0.5, t => { p += (1750 + 520 * Math.sin(Math.PI * Math.min(1, t / 0.4)) + 22 * Math.sin(TOUR * 30 * t)) / 44100; return Math.sin(TOUR * p) * cloche(0.5, 0.4, 0.7)(t); }), 0, 1], [gagner(filtrer(bruit(al, 0.5), 'bande', 2300, 3), cloche(0.5)), 0, 0.35]); }),      // il siffle un gladiateur

  foule_acclame: s(AM, 3, al => foule(al, { duree: 2.6, force: courbe([0, 0], [0.35, 1], [1.2, 0.75], [2.6, 0]), claps: 420 })),
  foule_rugit: s(AM, 1, al => foule(al, { duree: 4.4, force: courbe([0, 0], [0.5, 1], [2.4, 0.85], [4.4, 0]), claps: 900, n: 52 })),
  foule_plaint: s(AM, 2, al => foule(al, { duree: 1.9, force: courbe([0, 0], [0.3, 1], [1.9, 0]), sens: -1 })),
  ambiance_centaure: s(AM, 1, al => [0, 1].map(() => boucler(couches(11.5, [gagner(foule(al, { duree: 11.5, force: () => 1, sens: 0.01, n: 32 }), balance(al, 0.7)), 0, 0.8], [vent(al, 11.5, 420, 1.4, 0.4), 0, 0.3], [semer(vide(11.5), 34, () => 11.3 * al(), () => gagner(filtrer(bruit(al, 0.03), 'bande', entre(al, 900, 2000), 1.6), chute(0.0006, 0.006)), () => al()), 0, 0.12]), 1.5)), BOUCLE),
};

// ---------- Archiviste : papier, plume, chuchotements, chœur ----------
// Il ne crie jamais : c'est un bibliothécaire. Ses voix sont des chuchotements (du souffle, aucune note grave), pour ne rien laisser qui
// ressemble à un moteur. Les pouvoirs qu'il copie reprennent le son du joueur, en plus grave : voir COPIES dans sons.js.
/** Feuilles qui bruissent : n froissements, du plus sourd (hz[0]) au plus clair (hz[1]) */
const feuilles = (al, duree, n, { hz = [1300, 4200], quand = () => al(), long = [0.03, 0.09] } = {}) => caler(semer(vide(duree), n, k => duree * 0.92 * quand(k), () => {
  const d = entre(al, ...long), f = hz[0] * Math.pow(hz[1] / hz[0], al()), v = ondule(al, 190);
  return gagner(filtrer(bruit(al, d), 'bande', courbe([0, f * 0.7], [d, f * 1.35]), 1.1), t => cloche(d, 0.35, 1.2)(t) * (0.55 + 0.45 * v()));
}, () => entre(al, 0.25, 1)));
/** Une page qu'on tourne d'un geste */
const page = (al, duree = 0.32) => { const v = ondule(al, 75); return caler(couches(duree + 0.06, [gagner(filtrer(filtrer(bruit(al, duree), 'bande', courbe([0, 900], [duree * 0.7, 3600], [duree, 2200]), 0.9), 'haut', 500), t => cloche(duree, 0.68, 1.6)(t) * (0.45 + 0.55 * Math.abs(v()))), 0, 1], [coup(al, { de: 420, a: 230, tenue: 0.012, claque: 1, clair: 3200, duree: 0.06 }), duree * 0.86, 0.35])); };
/** Papier qu'on déchire : des fibres qui lâchent une à une, de plus en plus vite */
const dechire = (al, duree, vite = [130, 620]) => { let p = 0, h = 0; const v = ondule(al, 30); return caler(gagner(filtrer(filtrer(onde(duree, t => { p += courbe([0, vite[0]], [duree, vite[1]])(t) * entre(al, 0.3, 1.7) / 44100; if (p >= 1) { p -= 1; h = entre(al, 0.4, 1); } h *= 0.93; return h * (al() * 2 - 1); }), 'haut', 900), 'cloche', 2700, 0.9, 7), t => courbe([0, 0.35], [duree * 0.8, 1], [duree, 0])(t) * (0.7 + 0.3 * v()))); };
/** Plume qui gratte le parchemin : n traits */
const plume = (al, duree, n) => caler(semer(vide(duree), n, k => k * duree * 0.86, () => { const d = entre(al, 0.05, 0.12), f = entre(al, 2300, 3700), v = ondule(al, 240); return gagner(filtrer(bruit(al, d), 'bande', courbe([0, f], [d, f * entre(al, 0.75, 1.3)]), 3.2), t => cloche(d, 0.4, 0.8)(t) * (0.4 + 0.6 * Math.abs(v()))); }, () => entre(al, 0.5, 1)));
/** Chuchotement : un souffle qui passe d'une voyelle à l'autre, coupé de consonnes sifflées */
function chuchote(al, duree, { rythme = 7, clair = 1, force = cloche(duree, 0.35, 0.7) } = {}) {
  const x = vide(duree), V = [[320, 2300], [480, 1900], [720, 1250], [430, 850], [330, 760]];
  for (let t = 0; t < duree - 0.08;) {
    const d = entre(al, 0.65, 1.4) / rythme, [a, b] = V[Math.floor(al() * V.length)], [c, e] = V[Math.floor(al() * V.length)], src = gagner(bruit(al, d), cloche(d, 0.4, 0.9));
    ajouter(x, filtrer(src.slice(), 'bande', courbe([0, a * clair * 1.25], [d, c * clair * 1.25]), 5), t, 1); ajouter(x, filtrer(src, 'bande', courbe([0, b * clair * 1.1], [d, e * clair * 1.1]), 7), t, 1.1);
    if (al() < 0.55) { const q = entre(al, 0.04, 0.08); ajouter(x, gagner(filtrer(bruit(al, q), 'bande', entre(al, 4200, 6800), 1.6), cloche(q)), t + d * 0.85, 0.35); }
    t += d * 0.92;
  }
  return caler(gagner(x, force));
}
/** « Chut ! » : un « ch » qui se referme, sans voix */
const chuut = (al, duree, k = 1) => caler(gagner(couches(duree, [filtrer(bruit(al, duree), 'bande', courbe([0, 2500 * k], [duree * 0.55, 2900 * k], [duree, 1500 * k]), 1.5), 0, 1], [filtrer(bruit(al, duree), 'bande', 5400 * k, 2), 0, 0.35]), courbe([0, 0], [0.05, 1], [duree * 0.6, 0.8], [duree, 0])));
/** Gros livre qu'on referme ou qu'on ouvre d'un coup */
const livre = (al, poids = 1) => couches(0.6, [coup(al, { de: 250 / poids, a: 88 / poids, vite: 0.02, tenue: 0.06 * poids, claque: 1.2, clair: 2100, sec: 0.02 }), 0, 1], [resonne(al, { hz: 240 / poids, tenue: 0.035, dur: 0.45, modes: 5, rapports: [1, 1.7, 2.6, 3.9, 5.1], duree: 0.3 }), 0, 0.5], [gagner(filtrer(bruit(al, 0.3), 'bande', 1500, 0.7), chute(0.004, 0.05)), 0.01, 0.6]);
/** Meuble de bois plein qui glisse sur un parquet : un frottement qui accroche et repart, sans battement régulier (on y entendrait un moteur) */
const glisse = (al, duree, forme) => { const v = ondule(al, 13), w = ondule(al, 37); return caler(gagner(couches(duree, [caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bande', t => 620 + 260 * v(), 1.6), () => 0.35 + 0.65 * Math.abs(w()))), 0, 1], [semer(vide(duree), Math.round(duree * 14), () => duree * 0.9 * al(), () => resonne(al, { hz: entre(al, 210, 460), tenue: 0.03, dur: 0.45, modes: 5, rapports: [1, 1.7, 2.6, 3.9, 5.1], duree: 0.2 }), () => entre(al, 0.2, 1)), 0, 0.7]), forme)); };
/** Note de verre, comme une boîte à musique */
const verre = (al, hz, tenue = 0.35) => resonne(al, { hz, tenue, dur: 0.4, modes: 5, faux: 0.001, frappe: 0.1, rapports: [1, 2.76, 5.4, 8.93, 13.3] });

const archiviste = {
  // Entrée : les pages se rassemblent, une robe se gonfle, le grand livre s'ouvre
  archiviste_eveil: s(BO, 1, al => couches(3.4, [feuilles(al, 2.2, 150, { quand: k => Math.pow(k, 0.6) }), 0, 0.8], [chuchote(al, 2.4, { rythme: 6, force: courbe([0, 0], [1.6, 1], [2.4, 0]) }), 0, 0.6],
    ...[220, 261.6, 311.1].map((hz, i) => [choeur(al, hz, 3.1, courbe([0, 0], [1.5, 0.8], [2, 1], [3.1, 0]), { ouvert: 0.2 }), 0.1 + i * 0.05, 0.42]), [livre(al, 1.5), 1.95, 1], [verre(al, 1244.5, 0.5), 1.97, 0.18]), FORT),
  // Il te lit : un murmure et une plume qui court, tant que le fil tient
  archiviste_lit: s(BO, 2, al => couches(0.95, [page(al, 0.26), 0, 0.7], [verre(al, 932.3, 0.3), 0.16, 0.4], [verre(al, 880, 0.35), 0.3, 0.4], [chuchote(al, 0.7, { rythme: 8 }), 0.15, 0.7])),
  archiviste_murmure: s(BO, 1, al => boucler(couches(4.6, [chuchote(al, 4.6, { rythme: 8, force: () => 1 }), 0, 1], [chuchote(al, 4.6, { rythme: 6.5, clair: 0.86, force: () => 1 }), 0, 0.6], [plume(al, 4.6, 34), 0, 0.5]), 0.35), BOUCLE),
  page_copiee: s(BO, 2, al => couches(1, [plume(al, 0.3, 3), 0, 0.8], [page(al, 0.3), 0.2, 1], [verre(al, 1174.7, 0.3), 0.4, 0.35], [verre(al, 830.6, 0.4), 0.52, 0.4]), FORT),
  fil_coupe: s(BO, 2, al => couches(0.6, [corde(al, { hz: 330, duree: 0.4, tenue: 0.07, brillance: 0.85 }), 0, 0.9], [gagner(filtrer(bruit(al, 0.12), 'haut', 1600), chute(0.001, 0.018)), 0, 1], [dechire(al, 0.16), 0.03, 0.5])),
  page_arrachee: s(BO, 2, al => couches(0.9, [dechire(al, 0.5), 0, 1], [feuilles(al, 0.45, 12), 0.4, 0.4], [coup(al, { de: 260, a: 110, tenue: 0.03, claque: 0.8 }), 0, 0.4]), FORT),
  // Il prépare un pouvoir copié : il cherche la page, puis la lit
  archiviste_incante: s(BO, 3, al => couches(0.8, [page(al, 0.22), 0, 0.8], [page(al, 0.2), 0.13, 0.6], [chuchote(al, 0.55, { rythme: 9, force: courbe([0, 0.2], [0.45, 1], [0.55, 0]) }), 0.2, 1])),
  archiviste_vise: s(BO, 2, al => couches(0.5, [plume(al, 0.36, 3), 0, 0.7], [souffle(al, { duree: 0.42, hz: courbe([0, 900], [0.42, 3300]), q: 2, forme: courbe([0, 0], [0.36, 1], [0.42, 0]) }), 0.03, 0.7])),
  plume_lancee: s(BO, 4, al => couches(0.34, [souffle(al, { duree: 0.28, hz: courbe([0, 4600], [0.28, 1900]), q: 2, forme: chute(0.008, 0.07) }), 0, 1], [corde(al, { hz: entre(al, 270, 320), duree: 0.18, tenue: 0.03, brillance: 0.7 }), 0, 0.4])),
  plume_plante: s(EN, 3, al => couches(0.2, [coup(al, { de: 320, a: 170, tenue: 0.016, claque: 1, clair: 3000 }), 0, 1], [resonne(al, { hz: entre(al, 620, 820), tenue: 0.02, dur: 0.5, modes: 4 }), 0, 0.4])),
  // Ratures : la plume griffe toute la salle d'un trait
  rature: s(BO, 4, al => couches(0.62, [dechire(al, 0.2, [500, 1500]), 0, 0.8], [souffle(al, { duree: 0.34, hz: courbe([0, 700], [0.13, 3400], [0.34, 900]), q: 1.1, forme: cloche(0.34, 0.35, 1.4) }), 0, 1], [coup(al, { de: 230, a: 78, tenue: 0.05, claque: 0.9, clair: 2400 }), 0.05, 0.7], [glaire(al, 0.35, 9, [260, 1200]), 0.12, 0.45])),
  archiviste_chut: s(BO, 2, al => couches(1, [chuut(al, 0.85), 0, 1], [chuut(al, 0.8, 0.82), 0.03, 0.5])),
  silence_tombe: s(BO, 2, al => couches(1.1, [livre(al, 1.25), 0, 1], [souffle(al, { duree: 0.7, hz: courbe([0, 3200], [0.7, 240]), q: 0.9, forme: chute(0.01, 0.16) }), 0, 0.8], [verre(al, 415.3, 0.3), 0, 0.35])),
  // Il se défait en pages, et se recompose ailleurs
  archiviste_repli: s(BO, 2, al => couches(1, [feuilles(al, 0.9, 70, { quand: () => Math.pow(al(), 1.5) }), 0, 1], [souffle(al, { duree: 0.7, hz: courbe([0, 420], [0.7, 2600]), q: 1, forme: cloche(0.7, 0.35, 1.3) }), 0, 0.7])),
  archiviste_retour: s(BO, 2, al => couches(1, [feuilles(al, 0.75, 60, { quand: () => Math.sqrt(al()) }), 0, 1], [livre(al, 1.1), 0.62, 0.7])),
  // Ses illusions : le même murmure repris par plusieurs voix, une note de verre qui se dédouble ; puis du papier qu'on déchire, et l'encre qui gicle
  archiviste_mirage: s(BO, 1, al => couches(1.9, ...[1, 0.88, 1.13].map((clair, i) => [chuchote(al, 1.3, { rythme: 6 + i, clair, force: courbe([0, 0], [0.5, 1], [1.3, 0]) }), i * 0.16, 0.8]), ...[[659.3, 0], [664, 0.12], [622.3, 0.34], [627, 0.46]].map(([hz, t]) => [verre(al, hz, 0.4), t, 0.3])), FORT),
  illusion_dechiree: s(BO, 3, al => couches(0.6, [dechire(al, 0.28), 0, 1], [feuilles(al, 0.45, 14), 0.08, 0.6])),
  illusion_eclate: s(BO, 2, al => couches(0.8, [glaire(al, 0.45, 14, [220, 1300]), 0, 1], [coup(al, { de: 210, a: 85, tenue: 0.05, claque: 0.8, clair: 1900 }), 0, 0.8], [souffle(al, { duree: 0.4, hz: courbe([0, 1800], [0.4, 420]), q: 0.9, forme: chute(0.005, 0.1) }), 0, 0.6])),
  // Pouvoir volé : trois notes de verre qui descendent et une page qu'on arrache ; rendu : les mêmes, qui remontent
  pouvoir_vole: s(BO, 1, al => couches(1.2, [plume(al, 0.3, 3), 0, 0.7], ...[1174.7, 830.6, 587.3].map((hz, i) => [verre(al, hz, 0.4), 0.05 + i * 0.13, 0.4]), [dechire(al, 0.3), 0.36, 0.8]), FORT),
  pouvoir_rendu: s(BO, 1, al => couches(1, [page(al, 0.28), 0, 0.8], ...[587.3, 830.6, 1174.7].map((hz, i) => [verre(al, hz, 0.4), 0.08 + i * 0.1, 0.42])), FORT),
  // Dernier chapitre : il déchire son livre en deux fois, les pages s'envolent et tout chuchote ; puis le livre tombe, et il n'a plus de souffle
  archiviste_dechire: s(BO, 1, al => couches(2.3, [dechire(al, 0.6), 0, 1], [dechire(al, 0.9, [170, 760]), 0.5, 1], [feuilles(al, 1.7, 120, { quand: k => Math.pow(k, 0.7) }), 0.45, 0.8], [chuchote(al, 1.7, { rythme: 9, force: courbe([0, 0], [1.3, 1], [1.7, 0]) }), 0.4, 0.9]), FORT),
  archiviste_epuise: s(BO, 1, al => couches(1.9, [chuchote(al, 1.3, { rythme: 2.6, clair: 0.82, force: chute(0.05, 0.5) }), 0, 1], [livre(al, 1.8), 0.32, 1], [feuilles(al, 1.3, 30, { quand: () => Math.sqrt(al()) }), 0.35, 0.6]), FORT),
  pages_coupent: s(BO, 2, al => couches(0.6, [feuilles(al, 0.5, 34, { hz: [2200, 6200], quand: () => Math.pow(al(), 1.8) }), 0, 1], [epee(al, 1700, 0.06), 0, 0.2], [coup(al, { de: 230, a: 90, tenue: 0.04, claque: 0.8 }), 0, 0.5])),
  // Les rayonnages changent de place
  archiviste_ordonne: s(BO, 1, al => couches(1.3, [livre(al, 1.3), 0, 1], [livre(al, 1.3), 0.34, 1], [chuchote(al, 0.9, { rythme: 5, clair: 0.85 }), 0.35, 0.8])),
  rayonnages_glissent: s(BO, 1, al => couches(1.9, [glisse(al, 1.3, courbe([0, 0], [0.12, 1], [1, 0.8], [1.3, 0])), 0, 1], [livre(al, 1.8), 1.18, 1], [semer(vide(0.7), 6, k => 0.5 * al(), () => livre(al, entre(al, 0.6, 0.9)), () => entre(al, 0.2, 0.6)), 1.15, 0.6]), FORT),
  archiviste_heurte: s(BO, 2, al => couches(1.4, [livre(al, 1.9), 0, 1], [impact(al, 0.7), 0, 0.5], [semer(vide(1), 9, () => 0.8 * al(), () => livre(al, entre(al, 0.55, 0.9)), () => entre(al, 0.2, 0.7)), 0.12, 0.7], [feuilles(al, 1, 26), 0.1, 0.35]), FORT),
  copie_brisee: s(BO, 1, al => couches(1.1, [semer(vide(0.9), 24, () => 0.7 * Math.pow(al(), 1.8), () => verre(al, entre(al, 1500, 4200), 0.05), () => entre(al, 0.2, 1)), 0, 1], [dechire(al, 0.35), 0.03, 0.7], [coup(al, { de: 260, a: 80, tenue: 0.06, claque: 1, clair: 3600 }), 0, 0.7]), FORT),
  archiviste_touche: s(BO, 4, al => couches(0.26, [coup(al, { de: 270, a: 105, tenue: 0.03, claque: 1, clair: 2300 }), 0, 1], [feuilles(al, 0.18, 4), 0.005, 0.7])),
  archiviste_douleur: s(BO, 3, al => couches(0.7, [chuchote(al, 0.5, { rythme: 5, clair: 1.12, force: chute(0.02, 0.16) }), 0, 1], [dechire(al, 0.28), 0, 0.5], [feuilles(al, 0.6, 14), 0.08, 0.4])),
  // Phase 2 : tous les livres s'ouvrent. Un thème de cuivres et de chœur (la, si bémol, sol dièse, la) sur le glas, porté par une tempête de pages
  archiviste_furie: s(BO, 1, al => {
    const x = vide(4.4), sec = d => courbe([0, 0], [0.008, 1], [d * 0.75, 0.85], [d, 0]), A = [110, 164.8, 220, 329.6, 440], B = [116.5, 174.6, 233.1, 349.2, 466.2], G = [103.8, 155.6, 207.7, 311.1, 415.3];
    for (const [notes, t, d, g] of [[A, 0, 0.55, 1], [B, 0.7, 0.55, 1], [A, 1.4, 0.3, 0.9], [B, 1.75, 0.3, 0.95], [G, 2.1, 0.45, 1], [[...A, 659.3, 880], 2.7, 1.45, 1.15]]) {
      ajouter(x, fanfare(al, notes, d + 0.05, sec(d), { rage: 3.6, clair: 5600 }), t, 1.45 * g); ajouter(x, impact(al, g), t, 0.8 * g);
      for (const hz of notes.slice(2, 5)) ajouter(x, choeur(al, hz * 2, d + 0.2, sec(d + 0.2), { ouvert: 0.8 }), t, 0.4 * g);
    }
    for (const [t, g] of [[0.35, 0.6], [0.525, 0.75], [1.05, 0.6], [1.225, 0.8], [2.4, 0.7], [2.5, 0.8], [2.6, 0.95]]) { ajouter(x, tambour(al, 76, 0.07), t, g * 0.7); ajouter(x, peau(al), t, g * 0.8); }
    for (const [i, hz] of [1760, 1661.2, 1760, 1864.7, 1760, 1661.2, 1568, 1661.2].entries()) ajouter(x, verre(al, hz, 0.14), 0.175 * i, 0.4);      // boîte à musique affolée
    ajouter(x, glas(al, 220), 2.7, 0.7); ajouter(x, feuilles(al, 4.1, 260, { quand: k => Math.pow(k, 0.8) }), 0, 0.75);
    return saturer(caler(x), 2.7);
  }, FORT),
  // Le coup fatal, un dernier soupir, le livre qui se referme, puis les pages qui retombent sous le glas
  archiviste_mort: s(BO, 1, al => { const tient = d => courbe([0, 0], [0.15, 1], [d * 0.45, 0.75], [d, 0]); return couches(5.2, [impact(al, 0.9), 0, 0.8], [dechire(al, 0.7), 0.02, 0.7], [chuchote(al, 1.3, { rythme: 3.5, force: courbe([0, 0.4], [0.15, 1], [1.3, 0]) }), 0.1, 1],
    ...[233.1, 277.2, 349.2].map(hz => [choeur(al, hz, 1.4, tient(1.4), { ouvert: 0.6 }), 0, 0.4]), [livre(al, 2), 1.45, 1.1], [glas(al, 220), 1.45, 0.7], ...[220, 329.6, 440].map(hz => [choeur(al, hz, 3.4, tient(3.4), { ouvert: 0.2 }), 1.5, 0.42]),
    [gagner(feuilles(al, 3.4, 110, { quand: () => Math.pow(al(), 1.4), long: [0.05, 0.14] }), courbe([0, 1], [1.2, 0.7], [3.4, 0.05])), 1.5, 0.6], ...[1318.5, 1046.5, 880].map((hz, i) => [verre(al, hz, 0.6), 2.1 + i * 0.42, 0.22])); }, FORT),

  // Grimoires volants : des livres qui battent des pages et crachent un mot
  grimoire_sort: s(EN, 3, al => couches(0.7, [livre(al, 0.8), 0, 0.6], [feuilles(al, 0.6, 22), 0.03, 0.9])),
  grimoire_crache: s(EN, 4, al => couches(0.45, [page(al, 0.14), 0, 0.5], [chuchote(al, 0.26, { rythme: 9, clair: 1.15, force: chute(0.02, 0.08) }), 0.05, 1], [souffle(al, { duree: 0.28, hz: courbe([0, 2400], [0.28, 900]), q: 1.8, forme: chute(0.01, 0.07) }), 0.05, 0.6])),
  grimoire_touche: s(EN, 4, al => couches(0.24, [livre(al, 0.65), 0, 1], [feuilles(al, 0.18, 5), 0, 0.6])),
  grimoire_mort: s(EN, 4, al => couches(0.75, [dechire(al, 0.24), 0, 1], [feuilles(al, 0.6, 20, { quand: () => al() * al() }), 0.08, 0.7], [livre(al, 0.75), 0.24, 0.8])),

  ambiance_archiviste: s(AM, 1, al => [0, 1].map(() => boucler(couches(13.5, [vent(al, 13.5, 620, 2.2, 0.5), 0, 0.4], [semer(vide(13.5), 5, () => 12.6 * al(), () => page(al, entre(al, 0.3, 0.5)), () => entre(al, 0.3, 1)), 0, 0.3],
    [semer(vide(13.5), 4, () => 11.6 * al(), () => chuchote(al, 1.6, { rythme: 6 }), () => entre(al, 0.4, 1)), 0, 0.28], [semer(vide(13.5), 3, () => 12.4 * al(), () => grince(al, { duree: 0.7, rythme: courbe([0, 22], [0.7, 48]), caisse: [310, 700, 1300], q: 8 }), () => entre(al, 0.3, 1)), 0, 0.14],
    ...[329.6, 349.2].map(hz => [choeur(al, hz, 13.5, balance(al, 0.25), { ouvert: 0 }), 0, 0.09])), 1.5)), BOUCLE),
};

// ---------- Jumeaux du bourreau : fer, chaînes, chair et corde de potence ----------
// Aucun cri : on n'entend que leurs outils, leurs pas et leur souffle sous la cagoule. Les tambours battent la marche au supplice.
/** Chaîne qui bouge : n maillons qui s'entrechoquent. quand(k) dit quand ils sonnent, hz leur taille */
const maillons = (al, duree, n, { hz = 1500, quand = () => al(), sec = 1 } = {}) => caler(semer(vide(duree), n, k => duree * 0.9 * quand(k), () => resonne(al, { hz: hz * entre(al, 0.7, 1.5), tenue: entre(al, 0.012, 0.04) * sec, dur: 0.7, modes: 6, faux: 0.03, duree: 0.2 }), () => entre(al, 0.25, 1)));
/** Lame de couperet : épaisse, elle sonne bas et court */
const couperet = (al, tenue = 0.2) => couches(tenue * 5 + 0.1, [epee(al, 310, tenue), 0, 1], [epee(al, 745, tenue * 0.6), 0, 0.5]);
/** Roulement de tambour voilé, celui des exécutions : de vite[0] à vite[1] coups par seconde */
const roulement = (al, duree, vite, forme) => { const x = vide(duree + 0.2); let t = 0, i = 0; while (t < duree) { ajouter(x, couches(0.2, [peau(al), 0, 0.8], [caler(gagner(filtrer(bruit(al, 0.09), 'bande', 1700, 0.8), chute(0.001, 0.02))), 0, 0.7]), t, forme(t) * (i++ % 2 ? 0.8 : 1) * entre(al, 0.85, 1)); t += 1 / courbe([0, vite[0]], [duree, vite[1]])(t); } return caler(x); };
/** Souffle rauque sous la cagoule : de l'air, aucune note */
const haleter = (al, duree, forme) => { const v = ondule(al, 26); return caler(gagner(couches(duree, [filtrer(bruit(al, duree, 'rose'), 'bande', 520, 2.2), 0, 1], [filtrer(bruit(al, duree, 'rose'), 'bande', 1250, 3), 0, 0.5]), t => forme(t) * (0.6 + 0.5 * v()))); };
/** Chair qu'on déchire : fibres qui lâchent, et le mouillé par-dessous */
const dechirer = (al, duree) => couches(duree + 0.1, [grince(al, { duree, rythme: courbe([0, 70], [duree, 260]), caisse: [380, 820, 1500], q: 4, forme: courbe([0, 0.3], [duree * 0.8, 1], [duree, 0]) }), 0, 0.7], [glaire(al, duree, 26, [140, 700]), 0, 1]);
/** Fil épais tiré à travers la peau */
const tirerFil = al => couches(0.36, [grince(al, { duree: 0.3, rythme: courbe([0, 130], [0.3, 320]), caisse: [900, 1900, 3200], q: 9, forme: cloche(0.3, 0.6, 1) }), 0, 1], [glaire(al, 0.14, 5, [220, 700]), 0, 0.5]);

const jumeaux = {
  // Entrée : des chaînes traînées dans le noir, la herse, deux pas énormes, le glas
  jumeaux_eveil: s(BO, 1, al => couches(3.6, [maillons(al, 2, 60, { hz: 900, quand: k => k }), 0, 0.6], [grince(al, { duree: 0.9, rythme: courbe([0, 24], [0.9, 60]), caisse: [210, 540, 1300], q: 7 }), 0.35, 0.55], [ecrasement(al, 1, 0.9), 1.3, 0.8], [ecrasement(al, 1.2, 1.2), 1.85, 1], [glas(al, 164.8), 1.85, 0.6], [couperet(al, 0.3), 2.05, 0.35]), FORT),
  jumeaux_pas: s(BO, 4, al => couches(0.36, [coup(al, { de: 170, a: 50, vite: 0.03, tenue: 0.05, claque: 0.8, clair: 1200 }), 0, 1], [maillons(al, 0.2, 4, { hz: 1500 }), 0.03, 0.22])),
  // Couperet
  couperet_arme: s(BO, 2, al => couches(0.7, [grince(al, { duree: 0.5, rythme: courbe([0, 110], [0.5, 380]), caisse: [900, 1900, 3300, 5200], q: 12, forme: courbe([0, 0.1], [0.42, 1], [0.5, 0]) }), 0, 0.5], [couperet(al, 0.1), 0.02, 0.3], [haleter(al, 0.55, courbe([0, 0], [0.45, 1], [0.55, 0])), 0.05, 0.7])),
  couperet_fauche: s(BO, 2, al => couches(0.9, [souffle(al, { duree: 0.5, hz: courbe([0, 240], [0.24, 1300], [0.5, 340]), q: 1, forme: cloche(0.5, 0.45, 1.3) }), 0, 1], [couperet(al, 0.16), 0.08, 0.4], [seisme(al, 0.5, cloche(0.5)), 0, 0.3])),
  couperet_billot: s(BO, 2, al => couches(1.6, [ecrasement(al, 1.2, 0.9), 0, 1], [couperet(al, 0.34), 0, 0.55], [resonne(al, { hz: 190, tenue: 0.05, dur: 0.4, modes: 5, frappe: 0.8 }), 0, 0.7], [gravats(al, 1, 24, 1.1), 0.06, 0.35], [onde(0.5, t => Math.sin(TOUR * 310 * t) * Math.sin(TOUR * 17 * t) * Math.exp(-t / 0.14)), 0.05, 0.25]), FORT),      // la lame vibre, plantée dans la dalle
  // Croc
  croc_vise: s(BO, 2, al => couches(0.7, [maillons(al, 0.6, 24, { hz: 1500, quand: k => Math.sqrt(k) }), 0, 1], [souffle(al, { duree: 0.6, hz: courbe([0, 500], [0.6, 1700]), q: 1.8, forme: courbe([0, 0], [0.5, 1], [0.6, 0]) }), 0, 0.5])),
  croc_lance: s(BO, 2, al => couches(0.8, [souffle(al, { duree: 0.35, hz: courbe([0, 2400], [0.35, 700]), q: 1.5, forme: chute(0.01, 0.12) }), 0, 1], [maillons(al, 0.7, 46, { hz: 1900, quand: k => k, sec: 0.7 }), 0.02, 0.7])),
  croc_mord: s(BO, 1, al => couches(0.8, [chair(al, 1), 0, 1], [glaire(al, 0.25, 10, [160, 620]), 0.01, 0.6], [epee(al, 1050, 0.08), 0, 0.3], [maillons(al, 0.35, 12, { hz: 1300 }), 0.12, 0.6], [corde(al, { hz: 98, duree: 0.5, tenue: 0.12, brillance: 0.7 }), 0.14, 0.6])),      // il mord, puis la chaîne se tend
  croc_plante: s(BO, 2, al => couches(1, [coup(al, { de: 300, a: 120, tenue: 0.05, claque: 1.3, clair: 3600 }), 0, 1], [epee(al, 880, 0.22), 0, 0.6], [gravats(al, 0.6, 9, 0.7), 0.03, 0.4], [maillons(al, 0.6, 16, { hz: 1500 }), 0.08, 0.5])),
  croc_libere: s(BO, 1, al => couches(0.8, [epee(al, 1320, 0.12), 0, 0.7], [souffle(al, { duree: 0.3, hz: courbe([0, 900], [0.3, 2600]), q: 1.5 }), 0, 0.7], [maillons(al, 0.55, 20, { hz: 1700, quand: k => k * k }), 0.08, 0.8])),
  chaine_file: s(BO, 1, al => boucler(couches(1.6, [maillons(al, 1.6, 74, { hz: 1500, quand: k => k / 0.9, sec: 0.7 }), 0, 1], [grince(al, { duree: 1.6, rythme: 60, caisse: [300, 720, 1500], q: 5, forme: () => 1 }), 0, 0.35]), 0.2), BOUCLE),
  chaine_tourne: s(BO, 1, al => boucler(couches(1.5, [gagner(filtrer(bruit(al, 1.5), 'bande', t => 640 + 420 * Math.sin(TOUR * 1.3334 * t), 1.7), t => 0.12 + 0.88 * Math.pow(0.5 + 0.5 * Math.sin(TOUR * 1.3334 * t), 2)), 0, 1], [maillons(al, 1.5, 20, { hz: 1400, quand: k => k / 0.9, sec: 0.8 }), 0, 0.22]), 0.15), BOUCLE),
  // Le carcan qui se referme sur la plaie ; et le coup de lame sur le fer par lequel Couperet répond au harpon de son frère
  plaie_couverte: s(BO, 2, al => couches(0.9, [coup(al, { de: 210, a: 90, tenue: 0.04, claque: 1, clair: 1400 }), 0, 1], [chair(al, 0.6), 0.01, 0.5], [epee(al, 340, 0.12), 0.09, 0.8], [maillons(al, 0.4, 12, { hz: 1300, quand: k => k }), 0.1, 0.6])),
  billot_appel: s(BO, 1, al => couches(1, [couperet(al, 0.3), 0, 0.9], [epee(al, 698.5, 0.24), 0.02, 0.8], [couperet(al, 0.2), 0.17, 0.7], [epee(al, 880, 0.26), 0.18, 0.7])),
  // À deux : deux coups d'enclume, un par frère, annoncent chaque attaque commune
  jumeaux_appel: s(BO, 1, al => couches(1.1, [epee(al, 440, 0.28), 0, 0.9], [coup(al, { de: 260, a: 110, tenue: 0.04, claque: 0.9 }), 0, 0.6], [epee(al, 587.3, 0.34), 0.2, 1], [coup(al, { de: 280, a: 120, tenue: 0.04, claque: 0.9 }), 0.2, 0.6], [maillons(al, 0.6, 14, { hz: 1400 }), 0.26, 0.3])),
  jumeaux_ruee: s(BO, 2, al => couches(1.2, [corde(al, { hz: 73.4, duree: 0.7, tenue: 0.2, brillance: 0.8 }), 0, 0.8], [seisme(al, 1.1, courbe([0, 0.4], [0.2, 1], [1.1, 0])), 0, 0.6], [maillons(al, 0.9, 40, { hz: 1500 }), 0.03, 0.5], [haleter(al, 0.6, chute(0.03, 0.2)), 0, 0.6])),      // la chaîne claque, ils partent
  fronde_part: s(BO, 1, al => couches(1.1, [fouet(al, 0.7, 1100), 0, 1], [maillons(al, 0.6, 36, { hz: 1700, quand: k => k }), 0.05, 0.6], [haleter(al, 0.5, chute(0.02, 0.16)), 0, 0.6])),
  corps_ecrase: s(BO, 2, al => couches(1.7, [ecrasement(al, 1.5, 1.2), 0, 1], [chair(al, 0.8), 0, 0.6], [gravats(al, 1.3, 34, 1.3), 0.06, 0.4], [maillons(al, 0.6, 18, { hz: 1300 }), 0.05, 0.35]), FORT),
  jumeaux_cognent: s(BO, 1, al => couches(1.5, [chair(al, 0.7), 0, 1], [ecrasement(al, 1, 1), 0.01, 0.9], [resonne(al, { hz: 240, tenue: 0.05, dur: 0.35, modes: 5, frappe: 0.8, rapports: [1, 2.3, 4.1, 6.2] }), 0, 0.9], [haleter(al, 0.8, chute(0.03, 0.25)), 0.15, 0.7], [couperet(al, 0.3), 0.3, 0.3])),
  jumeaux_recolle: s(BO, 1, al => couches(1.1, [chair(al, 0.8), 0, 0.8], [glaire(al, 0.6, 28, [130, 640]), 0.02, 1], [tirerFil(al), 0.3, 0.6], [tirerFil(al), 0.55, 0.7])),
  jumeaux_separe: s(BO, 1, al => couches(1.4, [dechirer(al, 0.7), 0, 1], [chair(al, 0.8), 0.6, 0.9], [glaire(al, 0.5, 22, [140, 700]), 0.62, 0.7]), FORT),
  // Le fil qui recoud
  fil_recoud: s(BO, 1, al => boucler(semer(vide(1.8), 4, k => k * 2.4, () => tirerFil(al), () => entre(al, 0.7, 1)), 0.2), BOUCLE),
  fil_tranche: s(BO, 1, al => couches(0.6, [corde(al, { hz: 392, duree: 0.4, tenue: 0.08, brillance: 0.9 }), 0, 1], [gagner(filtrer(bruit(al, 0.2), 'haut', 1800), chute(0.001, 0.02)), 0, 0.9], [souffle(al, { duree: 0.3, hz: courbe([0, 3200], [0.3, 1100]), q: 1.6 }), 0.02, 0.5])),
  // L'exécution : les fers se referment, le treuil hisse la lame, les tambours roulent, elle tombe
  fers_ferment: s(BO, 1, al => couches(1.1, [epee(al, 520, 0.16), 0, 1], [coup(al, { de: 230, a: 95, tenue: 0.05, claque: 1 }), 0, 0.8], [maillons(al, 0.8, 30, { hz: 1200, quand: k => k }), 0.08, 0.7], [epee(al, 390, 0.14), 0.55, 0.6])),
  chaine_coup: s(EN, 4, al => couches(0.32, [epee(al, entre(al, 1150, 1500), 0.05), 0, 1], [coup(al, { de: 260, a: 130, tenue: 0.02, claque: 0.9, clair: 3200 }), 0, 0.6], [maillons(al, 0.2, 5, { hz: 1700 }), 0.02, 0.5])),
  chaine_brisee: s(BO, 1, al => couches(1, [epee(al, 980, 0.2), 0, 1], [coup(al, { de: 340, a: 120, tenue: 0.05, claque: 1.4, clair: 4200 }), 0, 0.9], [maillons(al, 0.8, 26, { hz: 1500, quand: k => k * k }), 0.05, 0.8])),
  treuil: s(BO, 1, al => boucler(couches(2, [roulement(al, 1.95, [15, 15], () => 1), 0, 0.55], [semer(vide(2), 8, k => k * 2.28, () => couches(0.2, [epee(al, 610, 0.03), 0, 1], [coup(al, { de: 210, a: 120, tenue: 0.02, claque: 1 }), 0, 0.7])), 0, 0.8], [grince(al, { duree: 2, rythme: 34, caisse: [260, 610, 1250], q: 7, forme: () => 1 }), 0, 0.3]), 0.12), BOUCLE),
  lame_tombe: s(BO, 1, al => couches(2.8, [souffle(al, { duree: 0.16, hz: courbe([0, 2600], [0.16, 500]), q: 1, forme: courbe([0, 0], [0.12, 1], [0.16, 0]) }), 0, 0.5], [impact(al, 1.2), 0.1, 1], [ecrasement(al, 2.2, 1.6), 0.1, 1.2], [couperet(al, 0.55), 0.1, 0.8], [gravats(al, 2, 70, 1.8), 0.16, 0.5], [maillons(al, 1.1, 34, { hz: 1000 }), 0.2, 0.4]), FORT),
  // Pièges de la salle : la trappe grince, bascule, on y tombe ; les rigoles sifflent, s'embrasent, ronflent
  trappe_grince: s(BO, 2, al => couches(0.95, [grince(al, { duree: 0.85, rythme: courbe([0, 22], [0.85, 74]), caisse: [280, 640, 1350], q: 8, forme: courbe([0, 0.25], [0.7, 1], [0.85, 0]) }), 0, 1], [semer(vide(0.8), 5, k => 0.1 + k * 0.7, () => coup(al, { de: 190, a: 120, tenue: 0.015, claque: 1.1, clair: 2400 }), () => entre(al, 0.4, 1)), 0, 0.5])),
  trappe_ouvre: s(BO, 1, al => couches(1.2, [coup(al, { de: 300, a: 120, tenue: 0.03, claque: 1.5, clair: 3600 }), 0, 0.9], [epee(al, 420, 0.1), 0, 0.5], [coup(al, { de: 190, a: 62, tenue: 0.12, claque: 0.9, clair: 1500 }), 0.12, 1], [coup(al, { de: 170, a: 58, tenue: 0.1, claque: 0.8, clair: 1300 }), 0.2, 0.7], [grince(al, { duree: 0.5, rythme: courbe([0, 60], [0.5, 18]), caisse: [240, 560, 1200], q: 8 }), 0.25, 0.35], [gravats(al, 0.7, 8, 0.5), 0.25, 0.25])),
  trappe_chute: s(BO, 1, al => couches(0.8, [coup(al, { de: 200, a: 52, tenue: 0.12, claque: 1, clair: 1600 }), 0, 1], [chair(al, 0.9), 0.02, 0.6], [gravats(al, 0.6, 9, 0.6), 0.06, 0.4])),
  rigole_couve: s(BO, 1, al => { const v = ondule(al, 30); return couches(1.6, [gagner(filtrer(bruit(al, 1.5), 'haut', 2600), t => (0.12 + 0.75 * t / 1.5) * (0.6 + 0.4 * v()) * Math.min(1, (1.5 - t) / 0.08)), 0, 0.7], [caler(gagner(filtrer(bruit(al, 1.5, 'brun'), 'bas', 420), courbe([0, 0], [1.4, 1], [1.5, 0]))), 0, 0.7], [semer(vide(1.5), 40, k => 1.45 * Math.sqrt(k), () => crepite(al), () => entre(al, 0.3, 1)), 0, 0.6]); }),
  rigole_flambe: s(BO, 1, al => { const v = ondule(al, 22); return couches(1.7, [gagner(filtrer(bruit(al, 1.6, 'rose'), 'bas', courbe([0, 500], [0.12, 3400], [1.6, 500])), t => chute(0.03, 0.42)(t) * (0.75 + 0.35 * v())), 0, 1.2], [coup(al, { de: 150, a: 46, tenue: 0.16, claque: 0.5, clair: 900 }), 0, 0.8], [souffle(al, { duree: 0.9, hz: courbe([0, 300], [0.25, 1500], [0.9, 500]), q: 0.8 }), 0, 0.7], [semer(vide(1.6), 30, () => 1.5 * al(), () => crepite(al), () => entre(al, 0.3, 1)), 0.05, 0.4]); }),
  rigole_brule: s(BO, 1, al => boucler(couches(3, [caler(gagner(filtrer(bruit(al, 3, 'rose'), 'bas', 1100), (v => () => 0.55 + 0.45 * v())(ondule(al, 11)))), 0, 1], [caler(gagner(filtrer(bruit(al, 3, 'brun'), 'bas', 240), (v => () => 0.6 + 0.4 * v())(ondule(al, 5)))), 0, 0.6], [semer(vide(3), 70, () => 2.9 * al(), () => crepite(al), () => 0.1 + 0.9 * Math.pow(al(), 2)), 0, 0.5]), 0.25), BOUCLE),
  // Le premier tombe à genoux ; un battement par seconde restante ; puis l'autre le recoud contre lui et grandit
  jumeaux_genoux: s(BO, 1, al => couches(2.6, [impact(al, 0.9), 0, 0.8], [ecrasement(al, 1.3, 1.1), 0.12, 0.9], [maillons(al, 0.8, 26, { hz: 1200 }), 0.16, 0.5], [couperet(al, 0.35), 0.4, 0.35], [glas(al, 220), 0.05, 0.6]), FORT),
  sursis_bat: s(BO, 1, al => couches(0.7, [peau(al), 0, 1], [tambour(al, 66, 0.09), 0, 0.9], [epee(al, 660, 0.08), 0, 0.25])),
  jumeaux_survivant: s(BO, 1, al => { const tient = d => courbe([0, 0], [0.5, 1], [d * 0.6, 0.8], [d, 0]); return couches(3, [glas(al, 146.8), 0, 0.7], ...[146.8, 174.6, 220].map(hz => [choeur(al, hz, 2.8, tient(2.8), { ouvert: 0.15 }), 0.05, 0.4]), [haleter(al, 1.2, cloche(1.2, 0.4, 1)), 0.5, 0.5], [maillons(al, 1.6, 26, { hz: 1100, quand: k => k }), 0.7, 0.35]); }, FORT),
  jumeaux_grandit: s(BO, 1, al => { const sec = d => courbe([0, 0], [0.008, 1], [d * 0.7, 0.85], [d, 0]); return saturer(caler(couches(2.4, [dechirer(al, 0.45), 0, 0.5], [fanfare(al, [82.4, 123.5, 164.8, 246.9, 329.6], 0.42, sec(0.4)), 0.35, 1.3], [impact(al, 0.9), 0.35, 0.8], [fanfare(al, [87.3, 130.8, 174.6, 261.6, 349.2, 523.3], 1.3, sec(1.25)), 0.82, 1.6], [impact(al, 1.2), 0.82, 1], [maillons(al, 0.9, 40, { hz: 1100 }), 0.85, 0.4])), 2.4); }, FORT),
  // Le fléau fraternel
  frere_arrache: s(BO, 1, al => couches(1.5, [dechirer(al, 0.85), 0, 1], [maillons(al, 0.9, 34, { hz: 1200, quand: k => k }), 0.15, 0.6], [chair(al, 0.8), 0.8, 0.8], [haleter(al, 0.7, cloche(0.7, 0.5, 1)), 0.4, 0.6])),
  frere_raccroche: s(BO, 1, al => couches(1, [maillons(al, 0.6, 30, { hz: 1300, quand: k => k }), 0, 0.8], [chair(al, 0.8), 0.45, 0.9], [epee(al, 480, 0.14), 0.52, 0.6])),
  jumeaux_essouffle: s(BO, 1, al => couches(1.9, [haleter(al, 0.75, cloche(0.75, 0.4, 1)), 0, 1], [haleter(al, 0.85, cloche(0.85, 0.4, 1)), 0.95, 0.9], [maillons(al, 0.5, 10, { hz: 1200 }), 0.05, 0.3])),
  // Coups reçus : pleins sur la plaie, étouffés ailleurs (cuir et fer)
  flanc_touche: s(BO, 4, al => couches(0.36, [chair(al, 1.05), 0, 1], [glaire(al, 0.2, 8, [200, 820]), 0.01, 0.7], [gagner(filtrer(bruit(al, 0.2), 'haut', 2600), chute(0.004, 0.05)), 0.01, 0.35])),
  jumeaux_touche: s(BO, 4, al => couches(0.2, [coup(al, { de: 190, a: 88, tenue: 0.025, claque: 0.7, clair: 900 }), 0, 1], [maillons(al, 0.12, 2, { hz: 1500 }), 0, 0.25])),
  // Phase 2 : la marche au supplice. Roulement de tambour voilé, trois coups, puis le thème (mi, fa, ré dièse, mi) sur l'enclume et le glas
  jumeaux_furie: s(BO, 1, al => {
    const x = vide(4.6), sec = d => courbe([0, 0], [0.007, 1], [d * 0.72, 0.85], [d, 0]), Mi = [82.4, 123.5, 164.8, 246.9, 329.6], Fa = [87.3, 130.8, 174.6, 261.6, 349.2], Re = [77.8, 116.5, 155.6, 233.1, 311.1];
    ajouter(x, roulement(al, 0.85, [16, 26], courbe([0, 0.25], [0.85, 1])), 0, 0.9); ajouter(x, roulement(al, 0.5, [20, 28], courbe([0, 0.4], [0.5, 1])), 2.42, 0.9);
    for (const [notes, t, d, g] of [[Mi, 0.9, 0.4, 1], [Mi, 1.4, 0.2, 0.85], [Fa, 1.65, 0.4, 1], [Re, 2.15, 0.26, 0.95], [[...Mi, 493.9, 659.3], 3, 1.35, 1.2]]) { ajouter(x, fanfare(al, notes, d + 0.05, sec(d), { rage: 3.8, clair: 5000 }), t, 1.6 * g); ajouter(x, impact(al, g), t, 0.8 * g); ajouter(x, epee(al, notes[4] * 2, 0.16), t, 0.5 * g); }
    for (const hz of [329.6, 493.9, 659.3]) ajouter(x, choeur(al, hz, 1.5, sec(1.5), { ouvert: 0.8 }), 3, 0.42);
    ajouter(x, glas(al, 164.8), 3, 0.7); ajouter(x, maillons(al, 1.2, 60, { hz: 1200 }), 3.05, 0.4);
    return saturer(caler(x), 2.8);
  }, FORT),
  // Morts : ils tombent l'un après l'autre, les armes rebondissent, deux glas se répondent et la chaîne cesse de bouger
  jumeaux_mort: s(BO, 1, al => { const tient = d => courbe([0, 0], [0.15, 1], [d * 0.45, 0.75], [d, 0]); return couches(5.4, [impact(al, 1), 0, 0.8], [chair(al, 0.8), 0, 0.5], ...[207.7, 246.9, 329.6].map(hz => [choeur(al, hz, 1.4, tient(1.4), { ouvert: 0.6 }), 0, 0.4]),
    [ecrasement(al, 1.3, 1.2), 0.9, 0.9], [couperet(al, 0.4), 1.15, 0.45], [ecrasement(al, 1.5, 1.3), 1.5, 1], [maillons(al, 1.4, 40, { hz: 1200, quand: k => k * k }), 1.55, 0.45], [glas(al, 164.8), 1.5, 0.75], [glas(al, 246.9), 2.3, 0.5], ...[164.8, 246.9, 329.6].map(hz => [choeur(al, hz, 3.5, tient(3.5), { ouvert: 0.2 }), 1.6, 0.42])); }, FORT),

  // Condamnés : fers aux poignets, et le boulet que certains font tourner
  condamne_sort: s(EN, 3, al => couches(0.9, [grince(al, { duree: 0.5, rythme: courbe([0, 40], [0.5, 90]), caisse: [420, 1000, 2100], q: 9 }), 0, 0.7], [epee(al, 560, 0.08), 0.46, 0.4], [maillons(al, 0.4, 10, { hz: 1900 }), 0.45, 0.6])),
  condamne_frappe: s(EN, 3, al => couches(0.34, [souffle(al, { duree: 0.2, hz: courbe([0, 700], [0.1, 1900], [0.2, 900]), q: 1.5 }), 0, 1], [maillons(al, 0.2, 7, { hz: 2100 }), 0.02, 0.6])),
  boulet_tourne: s(EN, 2, al => couches(0.75, [fouet(al, 0.45, 800), 0, 1], [maillons(al, 0.45, 14, { hz: 1500, quand: k => k }), 0, 0.5], [coup(al, { de: 170, a: 62, tenue: 0.06, claque: 0.8 }), 0.36, 0.7])),
  condamne_touche: s(EN, 4, al => couches(0.26, [chair(al, 1.3), 0, 1], [maillons(al, 0.12, 3, { hz: 2000 }), 0, 0.35])),
  condamne_mort: s(EN, 4, al => { const t = entre(al, 0.18, 0.26); return couches(0.85, [chair(al, 1.3), 0, 0.7], [coup(al, { de: 180, a: 72, tenue: 0.045, claque: 0.9, clair: 1600 }), t, 0.9], [maillons(al, 0.5, 14, { hz: 1700, quand: k => k * k }), t, 0.6]); }),

  // Le lieu : air lourd, chaînes qui bougent seules, gouttes, une porte au loin
  ambiance_jumeaux: s(AM, 1, al => [0, 1].map(() => boucler(couches(13.5, [grave(al, 13.5, 170, 0.3), 0, 0.26], [vent(al, 13.5, entre(al, 300, 360), 2.6, 0.4), 0, 0.5], [semer(vide(13.5), 5, () => 12 * al(), () => maillons(al, 0.9, 7, { hz: 1100 }), () => entre(al, 0.2, 0.8)), 0, 0.2],
    [semer(vide(13.5), 9, () => 13 * al(), () => bulle(al, entre(al, 700, 1300), 0.05, 0.7), () => entre(al, 0.3, 1)), 0, 0.12], [semer(vide(13.5), 2, () => 12 * al(), () => grince(al, { duree: 0.9, rythme: courbe([0, 18], [0.9, 40]), caisse: [240, 560, 1100], q: 8 })), 0, 0.14], [semer(vide(13.5), 90, () => 13.2 * al(), () => crepite(al), () => 0.1 + 0.9 * Math.pow(al(), 3)), 0, 0.2]), 1.5)), BOUCLE),
};

// ---------- le Rampant : mains nues sur la pierre, articulations qui craquent, souffle énorme ----------
/** Flamme : un souffle sourd qui gonfle, et des crépitements */
const brasier = (al, duree, forme, n = 40) => couches(duree, [caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bande', courbe([0, 260], [duree * 0.3, 900], [duree, 380]), 0.8), forme)), 0, 1], [semer(vide(duree), n, () => duree * 0.9 * al(), () => crepite(al), () => entre(al, 0.2, 1)), 0, 0.5]);
/** Paume mouillée qui claque sur la dalle, puis les ongles */
const paume = al => couches(0.22, [coup(al, { de: 260, a: 105, vite: 0.018, tenue: 0.022, claque: 1.1, clair: 2100 }), 0, 1], [claquettes(al, 0.06, 4, 1900, k => 0.012 + k * 0.03), 0, 0.5]);
/** Cri sans yeux ni langue : aigu, déchiré, qui se casse */
const huer = (al, { duree, hz, force, dur = 1 }) => tuyau(couches(duree, [strider(al, { duree, hz: t => hz(t) * 1.5, force, hache: 19, siffle: 0.5, dur }), 0, 0.7], [crier(al, { duree, hz, force, rauque: 0.9, k: 1.1 }), 0, 0.9]), 9, 0.35, 0.4);

const rampant = {
  rampant_eveil: s(BO, 1, al => couches(3.4, [claquettes(al, 1.1, 14, 1500, k => k * k), 0, 0.5], [os(al, 0.9, 12), 0.7, 0.6], [huer(al, { duree: 1.7, hz: courbe([0, 210], [0.3, 430], [1, 520], [1.7, 240]), force: courbe([0, 0], [0.25, 0.8], [1, 1], [1.7, 0]) }), 1.4, 1], [seisme(al, 1.6, courbe([0, 0], [0.4, 1], [1.6, 0])), 1.4, 0.5]), FORT),
  rampant_pas: s(BO, 5, al => paume(al)),
  // Revers : ses épaules se déboîtent, puis le bras fauche
  rampant_arme: s(BO, 2, al => couches(0.75, [os(al, 0.5, 8), 0, 1], [grince(al, { duree: 0.5, rythme: courbe([0, 30], [0.5, 95]), caisse: [320, 780, 1600], q: 8 }), 0.05, 0.5], [souffle(al, { duree: 0.6, hz: courbe([0, 500], [0.6, 1300]), q: 2, forme: courbe([0, 0], [0.5, 1], [0.6, 0]) }), 0.05, 0.45])),
  rampant_revers: s(BO, 3, al => couches(0.95, [fouet(al, 0.36, 1100), 0, 1], [coup(al, { de: 230, a: 60, tenue: 0.08, claque: 1.1, clair: 1700 }), 0.12, 0.9], [grince(al, { duree: 0.3, rythme: courbe([0, 260], [0.3, 120]), caisse: [900, 2100, 3700], q: 9 }), 0.1, 0.45], [gravats(al, 0.6, 14), 0.2, 0.3])),
  projete: s(BO, 2, al => couches(0.8, [chair(al, 0.8), 0, 1], [impact(al, 0.7), 0.01, 0.6], [souffle(al, { duree: 0.6, hz: courbe([0, 1500], [0.6, 300]), q: 1, forme: chute(0.02, 0.2) }), 0.04, 0.6])),
  // Souffle : une aspiration qui n'en finit pas, puis le vent
  rampant_inspire: s(BO, 2, al => couches(1.3, [souffle(al, { duree: 1.25, hz: courbe([0, 380], [1.1, 1700], [1.25, 2100]), q: 1.6, forme: courbe([0, 0], [0.3, 0.45], [1.1, 1], [1.25, 0]), couleur: 'rose' }), 0, 1], [os(al, 0.8, 7), 0.25, 0.4])),
  rampant_souffle: s(BO, 2, al => { const v = ondule(al, 17), f = courbe([0, 0], [0.05, 1], [1, 0.85], [1.5, 0]); return couches(1.55, [caler(gagner(filtrer(bruit(al, 1.5, 'rose'), 'bande', courbe([0, 1400], [0.2, 760], [1.5, 380]), 0.8), t => f(t) * (0.7 + 0.35 * v()))), 0, 1.2], [caler(gagner(filtrer(bruit(al, 1.5), 'haut', 2600), t => f(t) * (0.5 + 0.5 * v()))), 0, 0.3], [coup(al, { de: 160, a: 55, tenue: 0.1, claque: 0.5 }), 0, 0.7]); }, FORT),
  // Il a faim : les dents claquent, puis il se jette
  rampant_guette: s(BO, 2, al => couches(1.35, [claquettes(al, 1.2, 22, 2600, k => 1.15 * Math.sqrt(k)), 0, 0.9], [glaire(al, 0.9, 18, [180, 900]), 0.2, 0.7])),
  rampant_avale: s(BO, 1, al => couches(1.9, [chair(al, 0.7), 0, 1], [brasier(al, 0.5, chute(0.02, 0.14), 26), 0, 0.8], [glaire(al, 0.8, 30, [120, 560]), 0.18, 1], [coup(al, { de: 210, a: 62, vite: 0.09, tenue: 0.12, claque: 0.2 }), 0.62, 0.9], [brasier(al, 0.9, cloche(0.9, 0.4, 1), 20), 0.95, 0.5]), FORT),
  rampant_recrache: s(BO, 1, al => couches(1.6, [glaire(al, 0.6, 26, [150, 800]), 0, 0.9], [huer(al, { duree: 0.7, hz: courbe([0, 240], [0.2, 470], [0.7, 200]), force: courbe([0, 0.3], [0.15, 1], [0.7, 0]) }), 0.12, 0.9], [brasier(al, 1, chute(0.03, 0.3), 50), 0.35, 1]), FORT),
  rampant_manque: s(BO, 1, al => couches(1.2, [ecrasement(al, 1, 0.8), 0, 0.9], [os(al, 0.8, 16), 0.02, 0.9], [claquettes(al, 0.4, 7, 2300), 0.4, 0.4])),
  // La main sur la flamme : une paume énorme, puis le feu qui suffoque dessous
  rampant_etouffe: s(BO, 1, al => couches(1.5, [paume(al), 0, 1.2], [coup(al, { de: 200, a: 58, tenue: 0.1, claque: 0.9, clair: 1500 }), 0, 1], [caler(gagner(filtrer(bruit(al, 1.2, 'rose'), 'bas', courbe([0, 2600], [0.25, 500], [1.2, 160])), chute(0.02, 0.35))), 0.03, 0.9], [gravats(al, 0.6, 14), 0.08, 0.35])),
  rampant_lache: s(BO, 2, al => couches(0.9, [huer(al, { duree: 0.65, hz: courbe([0, 620], [0.12, 760], [0.65, 300]), force: courbe([0, 0.4], [0.05, 1], [0.65, 0]) }), 0, 1], [os(al, 0.4, 7), 0.1, 0.5])),
  // Le bond : ses ongles montent le long du mur, la poussière tombe, puis tout son poids
  rampant_grimpe: s(BO, 1, al => couches(1.1, [claquettes(al, 0.95, 20, 2000, k => 0.9 * k ** 0.8), 0, 1], ...[0.05, 0.22, 0.39, 0.56].map((t, i) => [paume(al), t, 0.9 - i * 0.18]), [gravats(al, 0.9, 18), 0.1, 0.5])),
  rampant_poussiere: s(BO, 1, al => couches(1.3, [gravats(al, 1.2, 34), 0, 1], [caler(gagner(filtrer(bruit(al, 1.2), 'haut', 3400), courbe([0, 0], [0.3, 0.7], [1, 1], [1.2, 0]))), 0, 0.35], [claquettes(al, 0.5, 8, 2600), 0.6, 0.5])),
  rampant_retombe: s(BO, 1, al => couches(1.8, [impact(al, 1.2), 0, 1.1], [ecrasement(al, 1.1, 1.1), 0.01, 0.9], [os(al, 0.6, 12), 0.04, 0.6], [gravats(al, 1.2, 30), 0.1, 0.5]), FORT),
  // Les paumes : il se déplie, retient l'air, puis les deux mains et la pierre qui roule
  rampant_dresse: s(BO, 1, al => couches(1.05, [os(al, 0.8, 16), 0, 1], [grince(al, { duree: 0.85, rythme: courbe([0, 24], [0.85, 110]), caisse: [280, 700, 1500], q: 8 }), 0, 0.5], [souffle(al, { duree: 0.9, hz: courbe([0, 420], [0.9, 1500]), q: 1.8, forme: courbe([0, 0], [0.8, 1], [0.9, 0]) }), 0.1, 0.5])),
  rampant_paumes: s(BO, 1, al => couches(1.7, [paume(al), 0, 1], [paume(al), 0.025, 1], [impact(al, 1.1), 0.01, 1.1], [seisme(al, 1.1, courbe([0, 0.4], [0.1, 1], [1.1, 0])), 0.04, 0.8], [gravats(al, 1.1, 34), 0.1, 0.5]), FORT),
  // Le crachat : son ventre se tord, puis le feu
  rampant_contracte: s(BO, 1, al => couches(0.95, [glaire(al, 0.85, 26, [140, 700]), 0, 1], [os(al, 0.6, 7), 0.15, 0.5], [brasier(al, 0.8, courbe([0, 0], [0.7, 0.8], [0.8, 0]), 16), 0.05, 0.6])),
  rampant_crache: s(BO, 2, al => couches(1.2, [glaire(al, 0.35, 16, [200, 1100]), 0, 0.8], [brasier(al, 1, chute(0.03, 0.28), 46), 0.02, 1.1], [coup(al, { de: 210, a: 66, tenue: 0.08, claque: 0.4 }), 0.01, 0.7])),
  // La course à l'envers : toutes ses articulations tournent d'un coup ; au bout, le mur
  rampant_retourne: s(BO, 1, al => couches(1, [os(al, 0.55, 26), 0, 1.1], [chair(al, 0.9), 0.3, 0.6], [claquettes(al, 0.5, 12, 1800, k => 0.5 * k), 0.4, 0.8])),
  rampant_percute: s(BO, 1, al => couches(1.9, [impact(al, 1.2), 0, 1.1], [os(al, 0.7, 20), 0.03, 0.9], [ecrasement(al, 1.1, 1), 0.02, 0.8], [gravats(al, 1.3, 36), 0.12, 0.5], [huer(al, { duree: 0.6, hz: courbe([0, 480], [0.6, 190]), force: chute(0.03, 0.25) }), 0.35, 0.6]), FORT),
  // La grande salle : la cage à feu qui s'écrase, une colonne qui casse, et le vide sous les ponts
  chaine_rompt: s(BO, 1, al => couches(1.2, [epee(al, 520, 0.16), 0, 1], [maillons(al, 1.1, 44, { hz: 1450, quand: k => k ** 0.8 }), 0.03, 0.9], [grince(al, { duree: 0.5, rythme: courbe([0, 60], [0.5, 190]), caisse: [420, 1050, 2300], q: 10 }), 0.05, 0.4])),
  cage_tombe: s(BO, 1, al => couches(3, [impact(al, 1.3), 0, 1.2], [epee(al, 196, 0.5), 0, 0.8], [epee(al, 311, 0.3), 0.02, 0.6], [maillons(al, 0.5, 26, { hz: 1200 }), 0.06, 0.5], [brasier(al, 2.4, courbe([0, 0], [0.05, 1], [0.6, 0.6], [2.4, 0]), 90), 0.03, 1.1], [ecrasement(al, 1, 1), 0.02, 0.7], [gravats(al, 1.2, 30), 0.15, 0.4]), FORT),
  rampant_ecrase: s(BO, 1, al => couches(1.5, [os(al, 0.6, 24), 0, 0.9], [chair(al, 0.8), 0, 0.8], [huer(al, { duree: 1.2, hz: courbe([0, 520], [0.15, 760], [0.7, 640], [1.2, 260]), force: courbe([0, 0.4], [0.06, 1], [0.7, 0.8], [1.2, 0]) }), 0.12, 1])),
  colonne_croule: s(BO, 1, al => couches(2.6, [grince(al, { duree: 0.5, rythme: courbe([0, 34], [0.5, 100]), caisse: [150, 340, 800], q: 5, forme: courbe([0, 0.3], [0.45, 1], [0.5, 0]) }), 0, 0.7], [gravats(al, 0.6, 24, 1.3), 0, 0.5], [impact(al, 1.2), 0.55, 1.2], [ecrasement(al, 1.3, 1.1), 0.55, 0.9], [gravats(al, 1.6, 48, 1.2), 0.65, 0.6]), FORT),
  rampant_glisse: s(BO, 1, al => couches(1.2, [grince(al, { duree: 0.6, rythme: courbe([0, 210], [0.6, 70]), caisse: [900, 2100, 3700], q: 9 }), 0, 0.7], [claquettes(al, 0.6, 18, 2200), 0, 0.8], [gravats(al, 1, 30, 1.2), 0.05, 0.6], [paume(al), 0.42, 1], [paume(al), 0.5, 1], [huer(al, { duree: 0.5, hz: courbe([0, 420], [0.15, 700], [0.5, 380]), force: chute(0.03, 0.2) }), 0.1, 0.6])),
  // Il tombe : le cri descend et s'éloigne ; puis, très loin en bas, un choc
  rampant_precipite: s(BO, 1, al => couches(2, [os(al, 0.3, 10), 0, 0.7], [gravats(al, 0.7, 22), 0, 0.5], [filtrer(huer(al, { duree: 1.7, hz: courbe([0, 560], [0.2, 820], [1.7, 210]), force: courbe([0, 0.4], [0.08, 1], [0.6, 0.6], [1.7, 0]) }), 'bas', courbe([0, 9000], [0.4, 5200], [1.7, 700])), 0.04, 1.2]), FORT),
  rampant_abime: s(BO, 1, al => couches(2.2, [filtrer(impact(al, 1.2), 'bas', 520), 0, 1], [seisme(al, 1.9, courbe([0, 0.6], [0.12, 1], [1.9, 0])), 0.02, 0.7], [filtrer(gravats(al, 1.5, 34), 'bas', 1300), 0.2, 0.5])),
  rampant_touche: s(BO, 4, al => couches(0.24, [chair(al, 1.2), 0, 1], [os(al, 0.1, 2), 0, 0.4])),
  dans_le_noir: s(BO, 3, al => couches(0.2, [coup(al, { de: 130, a: 70, tenue: 0.03, claque: 0.15, clair: 500 }), 0, 1])),      // coup qui ne porte presque pas : mat, sans éclat
  // Phase 2 : tambours qui courent, cuivres qui montent, et son cri par-dessus
  rampant_furie: s(BO, 1, al => {
    const x = vide(4.4), sec = d => courbe([0, 0], [0.007, 1], [d * 0.72, 0.85], [d, 0]), La = [110, 164.8, 220, 261.6, 329.6], Sib = [116.5, 174.6, 233.1, 293.7, 349.2], Sol = [98, 146.8, 196, 233.1, 293.7];
    ajouter(x, claquettes(al, 0.8, 26, 1700, k => 0.75 * Math.sqrt(k)), 0, 0.5); ajouter(x, roulement(al, 0.8, [14, 30], courbe([0, 0.2], [0.8, 1])), 0.05, 0.9);
    for (const [notes, t, d, g] of [[La, 0.85, 0.3, 1], [La, 1.22, 0.14, 0.8], [Sib, 1.42, 0.34, 1], [Sol, 1.86, 0.24, 0.9], [[...La, 440, 659.3], 2.45, 1.5, 1.25]]) { ajouter(x, fanfare(al, notes, d + 0.05, sec(d), { rage: 3.9, clair: 5400 }), t, 1.5 * g); ajouter(x, impact(al, g), t, 0.85 * g); }
    ajouter(x, huer(al, { duree: 1.7, hz: courbe([0, 330], [0.25, 560], [1.1, 620], [1.7, 260]), force: courbe([0, 0.4], [0.1, 1], [1.1, 0.9], [1.7, 0]), dur: 1.2 }), 2.4, 1.1);
    for (const hz of [440, 523.3, 659.3]) ajouter(x, choeur(al, hz, 1.6, sec(1.6), { ouvert: 0.85 }), 2.45, 0.42);
    return saturer(caler(x), 2.8);
  }, FORT),
  // Il s'éteint comme une flamme : le cri se casse, les os lâchent, un dernier souffle
  rampant_mort: s(BO, 1, al => { const tient = d => courbe([0, 0], [0.2, 1], [d * 0.45, 0.75], [d, 0]); return couches(5, [impact(al, 1), 0, 0.8], [huer(al, { duree: 1.5, hz: courbe([0, 520], [0.3, 610], [1.5, 150]), force: courbe([0, 0.7], [0.1, 1], [0.9, 0.7], [1.5, 0]) }), 0, 1], [os(al, 1.2, 34), 1.2, 0.8], [ecrasement(al, 1.4, 1.1), 1.55, 0.9], [brasier(al, 1.8, chute(0.1, 0.6), 70), 1.6, 0.6], ...[220, 277.2, 329.6, 440].map(hz => [choeur(al, hz, 3, tient(3), { ouvert: 0.4 }), 1.9, 0.4])); }, FORT),

  rejeton_reveil: s(EN, 2, al => couches(1, [os(al, 0.6, 10), 0, 0.8], [huer(al, { duree: 0.55, hz: courbe([0, 420], [0.2, 760], [0.55, 420]), force: cloche(0.55, 0.3, 1) }), 0.32, 0.8])),
  rejeton_sort: s(EN, 3, al => couches(0.7, [claquettes(al, 0.6, 12, 2100), 0, 1], [gravats(al, 0.5, 8), 0, 0.5])),
  rejeton_frappe: s(EN, 3, al => couches(0.3, [souffle(al, { duree: 0.2, hz: courbe([0, 900], [0.1, 2400], [0.2, 1100]), q: 1.6 }), 0, 1], [claquettes(al, 0.06, 4, 2500), 0.08, 0.5])),
  rejeton_touche: s(EN, 4, al => couches(0.24, [chair(al, 1.5), 0, 1], [os(al, 0.1, 2), 0, 0.5])),
  rejeton_mort: s(EN, 3, al => couches(0.85, [huer(al, { duree: 0.4, hz: courbe([0, 800], [0.4, 340]), force: chute(0.01, 0.16) }), 0, 0.7], [os(al, 0.6, 13), 0.1, 1])),

  // La torche et le puits
  torche_prise: s(EN, 2, al => couches(0.6, [brasier(al, 0.5, cloche(0.5, 0.35, 1), 14), 0, 1], [resonne(al, { hz: 420, tenue: 0.02, dur: 0.4, modes: 4, frappe: 0.6 }), 0, 0.5])),
  torche_posee: s(EN, 2, al => couches(0.45, [coup(al, { de: 230, a: 100, tenue: 0.03, claque: 0.9, clair: 1700 }), 0, 1], [brasier(al, 0.35, chute(0.02, 0.1), 10), 0.02, 0.6])),
  feu_eteint: s(BO, 1, al => couches(1.4, [souffle(al, { duree: 0.35, hz: courbe([0, 1500], [0.35, 260]), q: 0.9, forme: chute(0.01, 0.1) }), 0, 1], [caler(gagner(filtrer(bruit(al, 1.3), 'haut', courbe([0, 3000], [1.3, 5200])), chute(0.05, 0.35))), 0.12, 0.5], [glas(al, 246.9), 0.05, 0.3])),
  feu_prend: s(EN, 2, al => couches(1.2, [brasier(al, 1.1, courbe([0, 0], [0.06, 1], [0.4, 0.55], [1.1, 0]), 50), 0, 1], [coup(al, { de: 180, a: 80, tenue: 0.07, claque: 0.3 }), 0, 0.6])),
  mains_saisissent: s(EN, 2, al => couches(0.8, [gravats(al, 0.4, 14), 0, 0.7], ...[0, 0.05, 0.11, 0.16].map(t => [paume(al), t, 0.8]), [chuchote(al, 0.55, { rythme: 9, force: chute(0.02, 0.25) }), 0.1, 0.8])),
  noir_murmure: s(EN, 1, al => [0, 1].map(() => boucler(couches(6, [chuchote(al, 5.9, { rythme: 6, clair: 0.9, force: t => 0.55 + 0.45 * Math.sin(t * 1.7) }), 0, 1], [semer(vide(6), 16, () => 5.6 * al(), () => claquettes(al, 0.1, 5, 1700)), 0, 0.35]), 0.8)), BOUCLE),
  pieux: s(EN, 2, al => couches(0.8, [chair(al, 1), 0, 1.1], [epee(al, 640, 0.05), 0, 0.5], [os(al, 0.2, 4), 0.02, 0.5], [gravats(al, 0.5, 10), 0.06, 0.4])),
  vide_chute: s(EN, 1, al => couches(1.9, [gravats(al, 0.5, 16, 1.2), 0, 0.6], [souffle(al, { duree: 1.8, hz: courbe([0, 1500], [0.4, 900], [1.8, 170]), q: 1.2, forme: courbe([0, 0], [0.15, 1], [0.7, 0.6], [1.8, 0]) }), 0, 1])),
  dalle_tremble: s(EN, 2, al => couches(0.7, [gravats(al, 0.65, 18, 0.9), 0, 1], [grince(al, { duree: 0.4, rythme: courbe([0, 40], [0.4, 80]), caisse: [260, 620, 1500], q: 7 }), 0, 0.5])),
  dalle_effondre: s(EN, 2, al => couches(1.5, [coup(al, { de: 190, a: 56, tenue: 0.09, claque: 1, clair: 1500 }), 0, 0.9], [ecrasement(al, 0.7, 0.7), 0, 0.7], [filtrer(gravats(al, 1.3, 34, 1.2), 'bas', courbe([0, 7000], [1.3, 700])), 0.05, 0.7])),
  grille_leve: s(EN, 1, al => couches(1.5, [grince(al, { duree: 1.2, rythme: courbe([0, 26], [1.2, 62]), caisse: [330, 860, 1900, 3200], q: 11 }), 0, 0.8], [maillons(al, 1.2, 26, { hz: 1500, quand: k => k }), 0, 0.6], [epee(al, 330, 0.14), 1.2, 0.7])),
  porte_ouvre: s(EN, 1, al => couches(2.2, [glisse(al, 1.9, courbe([0, 0], [0.25, 1], [1.7, 0.9], [1.9, 0])), 0, 1], [seisme(al, 1.9, courbe([0, 0], [0.3, 1], [1.9, 0])), 0, 0.5], [coup(al, { de: 180, a: 52, tenue: 0.12, claque: 0.9 }), 1.85, 0.9])),
  herse_tombe: s(BO, 1, al => couches(2, [maillons(al, 0.3, 20, { hz: 1700, quand: k => k }), 0, 0.6], [impact(al, 1), 0.26, 1], [epee(al, 230, 0.45), 0.27, 0.6], [gravats(al, 0.9, 20), 0.34, 0.35]), FORT),

  // Le lieu : un air immobile, des gouttes très loin, et parfois une main qui se pose quelque part
  ambiance_rampant: s(AM, 1, al => [0, 1].map(() => boucler(couches(14, [vent(al, 14, entre(al, 420, 520), 2.8, 0.3), 0, 0.45], [semer(vide(14), 7, () => 13 * al(), () => goutte(al), () => entre(al, 0.3, 1)), 0, 0.22], [semer(vide(14), 4, () => 12.6 * al(), () => paume(al), () => entre(al, 0.2, 0.7)), 0, 0.14], [semer(vide(14), 2, () => 11.5 * al(), () => chuchote(al, 1.4, { rythme: 5 })), 0, 0.12]), 1.5)), BOUCLE),
};

/** Une entrée par arène : le boss, ses monstres et l'ambiance du lieu */

// ---------- Mangeur d'astres : du verre, des cloches et du vide. Pas de gorge : sa voix est un chœur de verre qui se fend ----------
/** Note de verre, longue et pure */
const cristal = (al, hz, tenue = 0.4) => resonne(al, { hz, tenue, dur: 0.55, modes: 6, faux: 0.004, frappe: 0.25, rapports: [1, 2.32, 2.76, 4.25, 5.4, 6.63] });
/** Éclats de verre qui retombent */
const eclats = (al, duree, n, hz = 2200, quand = k => k * k) => caler(semer(vide(duree), n, () => duree * 0.8 * quand(al()), () => cristal(al, hz * entre(al, 0.6, 2.1), entre(al, 0.02, 0.09)), (i, t) => entre(al, 0.25, 1) * (1 - t / duree * 0.7)));
/** Aspiration : tout file vers lui */
const happe = (al, duree, hz0, hz1) => couches(duree, [souffle(al, { duree, hz: courbe([0, hz0], [duree, hz1]), q: 1.3, forme: courbe([0, 0], [duree * 0.85, 1], [duree, 0]), couleur: 'rose' }), 0, 1], [souffle(al, { duree, hz: courbe([0, hz0 * 2.6], [duree, hz1 * 2.2]), q: 4, forme: courbe([0, 0], [duree * 0.9, 1], [duree, 0]) }), 0, 0.35]);
/** Plainte du boss : des voix de verre désaccordées, loin au-dessus de 200 Hz */
const plainte = (al, duree, notes, forme, monte = 0) => tuyau(caler(notes.reduce((x, hz, i) => ajouter(x, choeur(al, hz * (1 + 0.006 * i), duree, forme, { n: 4, ouvert: 0.9 }), 0, 1), couches(duree, [souffle(al, { duree, hz: courbe([0, 900], [duree, 900 + monte]), q: 2, forme }), 0, 0.5]))), 5.1, 0.35, 0.3);
const embrase = (al, duree, clair = 5200) => couches(duree, [caler(gagner(filtrer(bruit(al, duree, 'rose'), 'bas', courbe([0, 600], [0.06, clair], [duree, 380])), courbe([0, 0], [0.03, 1], [duree * 0.35, 0.5], [duree, 0]))), 0, 1], [brasier(al, duree, chute(0.03, duree * 0.3), 30 * duree), 0, 0.6]);
const frisson = [392, 415.3, 587.3, 622.3];      // deux paires de notes voisines : elles frottent

const mangeur = {
  mangeur_eveil: s(BO, 1, al => couches(4, [glas(al, 196), 0, 0.8], [eclats(al, 1.6, 34, 1900, k => Math.sqrt(k)), 0, 0.35], [plainte(al, 2.6, frisson, courbe([0, 0], [1.1, 0.9], [1.7, 1], [2.6, 0]), 1600), 0.7, 0.9], [seisme(al, 2, courbe([0, 0], [1, 1], [2, 0])), 0.9, 0.5], [impact(al, 1), 2.5, 0.9]), FORT),
  // Ses planètes : posées, frappées, fendues, brisées
  astre_pose: s(BO, 3, (al, i) => couches(1.3, [cristal(al, [523.3, 622.3, 466.2][i % 3], 0.5), 0, 1], [souffle(al, { duree: 0.5, hz: courbe([0, 1900], [0.5, 500]), q: 1.5, forme: chute(0.05, 0.16) }), 0, 0.5], [coup(al, { de: 190, a: 74, tenue: 0.08, claque: 0.3 }), 0.02, 0.6])),
  astre_touche: s(EN, 4, al => couches(0.3, [resonne(al, { hz: entre(al, 620, 900), tenue: 0.05, dur: 0.6, modes: 7, frappe: 0.7 }), 0, 1], [coup(al, { de: 240, a: 120, tenue: 0.03, claque: 0.8, clair: 2200 }), 0, 0.7])),
  astre_fele: s(BO, 1, al => couches(0.9, [coup(al, { de: 210, a: 74, tenue: 0.08, claque: 1, clair: 1900 }), 0, 1], [grince(al, { duree: 0.5, rythme: courbe([0, 120], [0.5, 30]), caisse: [820, 1900, 3600], q: 9 }), 0.04, 0.6], [eclats(al, 0.7, 14, 1700), 0.04, 0.5])),
  astre_brise: s(BO, 2, al => couches(2.1, [impact(al, 1), 0, 1], [eclats(al, 1.4, 60, 2100), 0.01, 0.8], [gravats(al, 1.1, 26), 0.08, 0.4], [embrase(al, 0.9), 0, 0.6]), FORT),
  mangeur_decouvert: s(BO, 1, al => couches(2, [eclats(al, 1.5, 80, 2700, k => k ** 1.5), 0, 1], [cristal(al, 311.1, 0.5), 0, 0.6], [plainte(al, 1.1, [466.2, 493.9], chute(0.05, 0.4)), 0.12, 0.7], [impact(al, 0.7), 0, 0.5]), FORT),
  // Le lancer : elle gronde dans sa main, puis elle part, et cogne les bords
  astre_empoigne: s(BO, 1, al => couches(1.05, [happe(al, 1, 300, 1500), 0, 1], [grince(al, { duree: 0.9, rythme: courbe([0, 40], [0.9, 170]), caisse: [500, 1200, 2600], q: 8 }), 0.05, 0.5])),
  astre_lance: s(BO, 2, al => couches(1.1, [souffle(al, { duree: 0.7, hz: courbe([0, 420], [0.1, 1700], [0.7, 260]), q: 0.9, forme: chute(0.03, 0.2) }), 0, 1], [embrase(al, 0.9), 0.02, 0.8], [coup(al, { de: 220, a: 60, tenue: 0.1, claque: 0.9 }), 0, 0.9])),
  astre_rebond: s(BO, 2, al => couches(1.3, [ecrasement(al, 0.9, 0.8), 0, 1], [epee(al, 293.7, 0.35), 0, 0.5], [gravats(al, 0.9, 18), 0.06, 0.4], [embrase(al, 0.6), 0, 0.5])),
  // La constellation : chaque étoile tinte, puis tout s'embrase
  etoile_piquee: s(BO, 6, (al, i) => couches(0.9, [cristal(al, [784, 932.3, 1046.5, 1174.7, 1396.9, 1568][i % 6], 0.22), 0, 1], [coup(al, { de: 260, a: 130, tenue: 0.02, claque: 0.9, clair: 3000 }), 0, 0.4])),
  figure_brule: s(BO, 1, al => couches(1.4, [embrase(al, 1.2, 7000), 0, 1.2], [impact(al, 0.8), 0, 0.8], [cristal(al, 1174.7, 0.25), 0, 0.3]), FORT),
  // La marée : des vagues de verre ; le temps s'arrête ; tout revient
  maree_vague: s(BO, 2, al => couches(0.9, [souffle(al, { duree: 0.8, hz: courbe([0, 2400], [0.8, 420]), q: 1, forme: chute(0.03, 0.2) }), 0, 1], [cristal(al, 349.2, 0.16), 0, 0.6], [coup(al, { de: 190, a: 70, tenue: 0.08, claque: 0.4 }), 0, 0.7])),
  temps_gele: s(BO, 1, al => couches(1.2, [cristal(al, 1318.5, 0.35), 0, 1], [cristal(al, 1396.9, 0.35), 0.01, 0.9], [filtrer(souffle(al, { duree: 0.25, hz: courbe([0, 3000], [0.25, 300]), q: 1, forme: chute(0.005, 0.06) }), 'haut', 200), 0, 0.9])),
  temps_reflue: s(BO, 1, al => couches(1.6, [happe(al, 1.4, 240, 2300), 0, 1.1], [impact(al, 0.7), 0, 0.5], [plainte(al, 1.2, [415.3, 440], courbe([0, 0], [1, 1], [1.2, 0])), 0.1, 0.5])),
  // Quatre mains, pluie d'étoiles, ceinture
  mangeur_arme: s(BO, 2, al => couches(0.8, [happe(al, 0.7, 500, 2100), 0, 1], [eclats(al, 0.6, 12, 2600, k => k), 0.05, 0.5])),
  mains_tirent: s(BO, 1, al => boucler(couches(2.4, [semer(vide(2.4), 9, () => 2.1 * al(), () => couches(0.3, [souffle(al, { duree: 0.14, hz: courbe([0, 2600], [0.14, 700]), q: 1.5, forme: chute(0.004, 0.04) }), 0, 1], [cristal(al, entre(al, 700, 1100), 0.04), 0, 0.4]), () => entre(al, 0.5, 1)), 0, 1]), 0.2), BOUCLE),
  mangeur_appelle: s(BO, 1, al => couches(1.9, [plainte(al, 1.5, [523.3, 554.4, 784], courbe([0, 0], [0.4, 1], [1.5, 0]), 1200), 0, 1], [eclats(al, 1.5, 22, 3000, k => k), 0.1, 0.4])),
  etoile_tombe: s(BO, 3, al => couches(0.8, [coup(al, { de: 250, a: 72, tenue: 0.07, claque: 1, clair: 2600 }), 0, 1], [eclats(al, 0.5, 14, 2600), 0, 0.6], [embrase(al, 0.4), 0, 0.4])),
  rochers_levent: s(BO, 1, al => couches(1.8, [seisme(al, 1.6, courbe([0, 0], [0.5, 1], [1.6, 0])), 0, 0.9], [gravats(al, 1.6, 50, 1.3), 0, 0.9], [glisse(al, 1.3, cloche(1.3, 0.5, 1)), 0.05, 0.6])),
  roc_brise: s(EN, 3, al => couches(0.7, [coup(al, { de: 230, a: 90, tenue: 0.05, claque: 1, clair: 1900 }), 0, 1], [gravats(al, 0.6, 16), 0, 0.8])),
  // Le trou noir : le son arrive à l'envers, puis plus rien qu'un bourdon qui tourne ; il avale quelqu'un, et il se referme d'un coup
  trou_nait: s(BO, 1, al => couches(1.65, [happe(al, 1.6, 2600, 240), 0, 1], [plainte(al, 1.5, [466.2, 440], courbe([0, 0], [1.3, 1], [1.5, 0]), -500), 0.05, 0.6], [eclats(al, 1.5, 18, 2400, k => Math.sqrt(k)), 0, 0.35])),
  trou_ouvre: s(BO, 1, al => couches(1.9, [impact(al, 0.9), 0, 1], [glas(al, 220), 0, 0.6], [souffle(al, { duree: 1.5, hz: courbe([0, 2200], [1.5, 260]), q: 1.2, forme: chute(0.02, 0.45) }), 0, 0.8])),
  trou_gronde: s(BO, 1, al => { const v = ondule(al, 3); return boucler(couches(5, [caler(gagner(filtrer(bruit(al, 5, 'rose'), 'bande', t => 430 + 90 * Math.sin(t * TOUR * 0.6), 2.2), t => 0.7 + 0.3 * Math.sin(t * TOUR * 1.2) + 0.1 * v())), 0, 1], [plainte(al, 4.9, [233.1, 236], () => 1), 0, 0.35]), 0.7); }, BOUCLE),
  trou_ferme: s(BO, 1, al => couches(1, [happe(al, 0.45, 300, 3000), 0, 1], [coup(al, { de: 260, a: 76, tenue: 0.06, claque: 1, clair: 2600 }), 0.42, 1], [cristal(al, 622.3, 0.2), 0.42, 0.5])),
  trou_avale: s(BO, 1, al => couches(2.2, [souffle(al, { duree: 1.2, hz: courbe([0, 3200], [1.2, 180]), q: 1.5, forme: courbe([0, 0], [0.1, 1], [0.9, 0.8], [1.2, 0]) }), 0, 1.2], [plainte(al, 1.1, [587.3, 622.3], courbe([0, 0.4], [0.2, 1], [1.1, 0]), -700), 0, 0.8], [impact(al, 1), 0.85, 0.9]), FORT),
  // La gueule du ventre : il aspire, les côtes se referment, il mord
  mangeur_baille: s(BO, 1, al => couches(1.1, [grince(al, { duree: 0.9, rythme: courbe([0, 24], [0.9, 90]), caisse: [420, 1000, 2100], q: 8 }), 0, 0.9], [happe(al, 1, 200, 1100), 0.05, 1])),
  mangeur_aspire: s(BO, 1, al => { const v = ondule(al, 5); return boucler(couches(4, [caler(gagner(filtrer(bruit(al, 4, 'rose'), 'bande', t => 820 + 320 * v(), 1.1), t => 0.8 + 0.2 * Math.sin(t * 3.1))), 0, 1], [eclats(al, 3.9, 26, 2400, k => k), 0, 0.18]), 0.5); }, BOUCLE),
  mangeur_mord: s(BO, 1, al => couches(1.7, [impact(al, 1.2), 0, 1.1], [resonne(al, { hz: 520, tenue: 0.05, dur: 0.6, modes: 8, frappe: 0.9 }), 0, 0.8], [resonne(al, { hz: 430, tenue: 0.05, dur: 0.6, modes: 8, frappe: 0.9 }), 0.035, 0.7], [embrase(al, 1), 0.02, 0.7], [ecrasement(al, 0.9, 0.9), 0.01, 0.7]), FORT),
  // L'alignement
  rayon_charge: s(BO, 1, al => couches(1.95, [happe(al, 1.9, 260, 3100), 0, 1], [cristal(al, 587.3, 0.6), 0, 0.35], [cristal(al, 784, 0.5), 0.6, 0.35], [cristal(al, 1174.7, 0.5), 1.2, 0.4]), FORT),
  rayon_part: s(BO, 1, al => couches(1.6, [impact(al, 1.2), 0, 1.1], [embrase(al, 1.4, 8000), 0, 1.2], [epee(al, 392, 0.3), 0, 0.4]), FORT),
  rayon_brule: s(BO, 1, al => { const v = ondule(al, 21); return boucler(couches(3, [caler(gagner(filtrer(bruit(al, 3, 'rose'), 'bande', t => 1500 + 400 * v(), 0.7), t => 0.75 + 0.2 * v())), 0, 1], [brasier(al, 3, () => 1, 110), 0, 0.6]), 0.4); }, BOUCLE),
  // La supernova, puis il s'éteint
  mangeur_avale: s(BO, 1, al => couches(2.2, [happe(al, 2, 180, 3600), 0, 1.3], [roulement(al, 1.9, [7, 30], courbe([0, 0.1], [1.9, 1])), 0, 0.9], [plainte(al, 1.9, frisson, courbe([0, 0], [1.7, 1], [1.9, 0]), 2600), 0.05, 0.9]), FORT),
  supernova: s(BO, 1, al => {
    const x = vide(4.6), sec = d => courbe([0, 0], [0.007, 1], [d * 0.6, 0.8], [d, 0]);
    for (const [t, g] of [[0, 1.2], [0.16, 0.9], [0.34, 1.1]]) ajouter(x, impact(al, g), t, g);
    ajouter(x, embrase(al, 3.4, 9000), 0, 1.3); ajouter(x, ecrasement(al, 1.4, 1.3), 0, 0.9); ajouter(x, fanfare(al, [98, 146.8, 196, 293.7, 392], 2.6, sec(2.6), { rage: 4, clair: 5600 }), 0.34, 1.5); ajouter(x, eclats(al, 2.6, 70, 2500), 0.1, 0.5);
    return saturer(caler(x), 2.6);
  }, FORT),
  nova_pulse: s(BO, 2, al => couches(1, [tambour(al, 66, 0.14), 0, 1], [embrase(al, 0.7), 0, 0.7], [peau(al), 0, 0.5])),
  mangeur_eteint: s(BO, 1, al => couches(3, [ecrasement(al, 1.3, 1.1), 0.5, 1], [plainte(al, 1.6, [587.3, 554.4, 415.3], courbe([0, 1], [0.5, 0.8], [1.6, 0])), 0, 0.9], [caler(gagner(filtrer(bruit(al, 2.4), 'haut', courbe([0, 2400], [2.4, 5600])), chute(0.1, 0.7))), 0.5, 0.45], [gravats(al, 1.2, 24), 0.7, 0.4]), FORT),
  mangeur_touche: s(BO, 4, al => couches(0.3, [cristal(al, entre(al, 380, 560), 0.06), 0, 1], [coup(al, { de: 220, a: 95, tenue: 0.04, claque: 0.9, clair: 1700 }), 0, 0.9])),
  coque_touche: s(BO, 3, al => couches(0.25, [cristal(al, entre(al, 1500, 1900), 0.05), 0, 1])),      // ses planètes le protègent : un tintement, rien de plus
  tir_rendu: s(BO, 2, al => couches(0.8, [cristal(al, 880, 0.16), 0, 1], [coup(al, { de: 260, a: 84, tenue: 0.07, claque: 1, clair: 2800 }), 0, 1], [embrase(al, 0.4), 0, 0.5])),
  // Phase 2 : la Lune noire. Cuivres et gros tambours, et le verre qui éclate par-dessus
  mangeur_furie: s(BO, 1, al => {
    const x = vide(4.4), sec = d => courbe([0, 0], [0.007, 1], [d * 0.72, 0.85], [d, 0]), Sol = [98, 146.8, 196, 233.1, 293.7], Lab = [103.8, 155.6, 207.7, 261.6, 311.1], Fa = [87.3, 130.8, 174.6, 207.7, 261.6];
    ajouter(x, roulement(al, 0.75, [12, 30], courbe([0, 0.2], [0.75, 1])), 0, 0.9); ajouter(x, happe(al, 0.8, 300, 2600), 0, 0.7);
    for (const [notes, t, d, g] of [[Sol, 0.8, 0.34, 1], [Lab, 1.24, 0.34, 1], [Sol, 1.68, 0.14, 0.85], [Fa, 1.9, 0.3, 0.95], [[...Sol, 392, 587.3], 2.36, 1.6, 1.25]]) { ajouter(x, fanfare(al, notes, d + 0.05, sec(d), { rage: 3.9, clair: 5600 }), t, 1.5 * g); ajouter(x, impact(al, g), t, 0.85 * g); ajouter(x, eclats(al, 0.6, 16, 2400), t, 0.35 * g); }
    for (const hz of [392, 466.2, 587.3]) ajouter(x, choeur(al, hz, 1.7, sec(1.7), { ouvert: 0.9 }), 2.36, 0.5);
    return saturer(caler(x), 2.8);
  }, FORT),
  mangeur_mort: s(BO, 1, al => { const tient = d => courbe([0, 0], [0.25, 1], [d * 0.45, 0.75], [d, 0]); return couches(5.4, [impact(al, 1.1), 0, 1], [plainte(al, 1.6, frisson, courbe([0, 1], [0.8, 0.8], [1.6, 0]), -500), 0, 0.9], [eclats(al, 2.6, 130, 2200, k => k ** 1.3), 0.5, 0.9], [ecrasement(al, 1.4, 1.1), 1.3, 0.8], [glas(al, 196), 1.6, 0.8], ...[293.7, 392, 466.2, 587.3].map(hz => [choeur(al, hz, 3.1, tient(3.1), { ouvert: 0.8 }), 1.7, 0.3])); }, FORT),

  comete_sort: s(EN, 2, al => couches(1, [souffle(al, { duree: 0.9, hz: courbe([0, 500], [0.45, 2300], [0.9, 800]), q: 1.6, forme: cloche(0.9, 0.5, 1.3) }), 0, 1], [eclats(al, 0.8, 10, 2900, k => k), 0.1, 0.4])),
  comete_tir: s(EN, 3, al => couches(0.4, [cristal(al, entre(al, 820, 980), 0.05), 0, 0.8], [souffle(al, { duree: 0.25, hz: courbe([0, 2900], [0.25, 700]), q: 1.7, forme: chute(0.005, 0.07) }), 0, 1])),
  comete_touche: s(EN, 4, al => couches(0.28, [cristal(al, entre(al, 1100, 1500), 0.05), 0, 1], [coup(al, { de: 250, a: 130, tenue: 0.025, claque: 0.9, clair: 2600 }), 0, 0.7])),
  comete_mort: s(EN, 3, al => couches(1.1, [eclats(al, 0.9, 30, 2500), 0, 1], [embrase(al, 0.6), 0, 0.6], [coup(al, { de: 210, a: 80, tenue: 0.07, claque: 0.8 }), 0, 0.8])),
  renvoi: s('joueurs', 2, al => couches(0.7, [epee(al, 740, 0.14), 0, 0.8], [cristal(al, 1318.5, 0.18), 0, 0.7], [souffle(al, { duree: 0.4, hz: courbe([0, 900], [0.4, 3600]), q: 1.5, forme: chute(0.01, 0.12) }), 0, 0.9])),

  // Le lieu : le vide. Un souffle très haut, quelques étoiles qui tintent, un métal qui travaille au loin
  ambiance_mangeur: s(AM, 1, al => [0, 1].map(() => boucler(couches(14, [vent(al, 14, entre(al, 900, 1100), 2.2, 0.25), 0, 0.5], [semer(vide(14), 9, () => 13 * al(), () => cristal(al, entre(al, 900, 2400), 0.35), () => entre(al, 0.15, 0.7)), 0, 0.16], [semer(vide(14), 2, () => 11 * al(), () => filtrer(epee(al, 196, 0.6), 'bas', 900)), 0, 0.14]), 1.5)), BOUCLE),
};
export const BRUITAGES_BOSS = { gardien, matriarche, pieuvre, centaure, archiviste, jumeaux, rampant, mangeur };
