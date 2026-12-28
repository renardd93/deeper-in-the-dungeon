// Boîte à outils des bruitages : tout est calculé en JavaScript, échantillon par échantillon, sans fichier audio ni API du
// navigateur. Le même code tourne dans l'atelier (atelier-sons.js, en tâche de fond) et dans les tests.
// Les recettes sont dans bruitages.js. Un son est un Float32Array ; un temps est en secondes, une fréquence en hertz.
// Partout où une valeur peut varier, on accepte un nombre ou une fonction du temps (voir courbe).

export const TAUX = 44100;
const TOUR = Math.PI * 2;
const val = (v, t) => (typeof v === 'function' ? v(t) : v);

/** Tirage au hasard reproductible, de 0 à 1 */
export function hasard(graine) {
  let a = graine >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const entre = (al, a, b) => a + al() * (b - a);

/** Points [[temps, valeur], …] → fonction du temps, en ligne droite d'un point au suivant */
export function courbe(...points) {
  let i = 0;
  return t => {
    if (i && t < points[i][0]) i = 0;
    while (i < points.length - 2 && t >= points[i + 1][0]) i++;
    const [t0, v0] = points[i], [t1, v1] = points[Math.min(i + 1, points.length - 1)];
    return t <= t0 ? v0 : t >= t1 ? v1 : v0 + (v1 - v0) * (t - t0) / (t1 - t0);
  };
}
/** Attaque rapide puis extinction naturelle */
export const chute = (attaque, tenue) => t => (t < attaque ? t / attaque : Math.exp(-(t - attaque) / tenue));
/** Cloche : monte puis redescend, sommet à la part « ou » de la durée */
export const cloche = (duree, ou = 0.5, force = 2) => t => { const k = t / duree; return k <= 0 || k >= 1 ? 0 : Math.pow(Math.sin(Math.PI * (k < ou ? k / ou / 2 : 0.5 + (k - ou) / (1 - ou) / 2)), force); };

/** Balancement lent et irrégulier entre -1 et 1, renouvelé hz fois par seconde */
export function ondule(al, hz) {
  let a = al() * 2 - 1, b = al() * 2 - 1, p = al();
  return () => { p += hz / TAUX; if (p >= 1) { p -= 1; a = b; b = al() * 2 - 1; } return a + (b - a) * p * p * (3 - 2 * p); };
}

// ---------- assemblage ----------
export const vide = duree => new Float32Array(Math.ceil(duree * TAUX));
export function onde(duree, f) { const x = vide(duree); for (let i = 0; i < x.length; i++) x[i] = f(i / TAUX, i); return x; }
/** Mélange src dans x à partir du temps t. @returns x */
export function ajouter(x, src, t = 0, g = 1) {
  const d = Math.round(t * TAUX), n = Math.min(src.length, x.length - d);
  for (let i = Math.max(0, -d); i < n; i++) x[i + d] += src[i] * g;
  return x;
}
/** Superpose des couches [son, temps, volume] dans un son de cette durée */
export function couches(duree, ...l) { const x = vide(duree); for (const [src, t, g] of l) ajouter(x, src, t, g); return x; }
export function gagner(x, g) { for (let i = 0; i < x.length; i++) x[i] *= val(g, i / TAUX); return x; }
/** Sature : épaissit le son et arrondit les pointes */
export function saturer(x, k) { const m = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / m; return x; }
export function crete(x) { let m = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; }
/** Ramène la crête à 1 */
export function caler(x) { const m = crete(x); return m > 1e-9 ? gagner(x, 1 / m) : x; }
/** n sons éparpillés : quand(k, i) donne le temps du i-ème (k de 0 à 1), quoi(i, t) le son, fort(i, t) son volume */
export function semer(x, n, quand, quoi, fort = () => 1) {
  for (let i = 0; i < n; i++) { const t = quand(n > 1 ? i / (n - 1) : 0, i); ajouter(x, quoi(i, t), t, fort(i, t)); }
  return x;
}
/** Boucle sans couture : la fin se fond dans le début */
export function boucler(x, fondu = 0.4) {
  const f = Math.round(fondu * TAUX), n = x.length - f, y = x.slice(0, n);
  for (let i = 0; i < f; i++) { const k = i / f; y[i] = x[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k); }
  return y;
}

// ---------- filtres ----------
/** type : bas, haut, bande, cloche ou plateau (aigus) ; f : fréquence ; q : étroitesse ; gain en décibels (cloche, plateau). Modifie x */
export function filtrer(x, type, f, q = 0.707, gain = 0) {
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const mobile = typeof f === 'function', A = Math.pow(10, gain / 40);
  const regler = t => {
    const w = TOUR * Math.min(TAUX * 0.46, Math.max(12, val(f, t))) / TAUX, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let a0 = 1 + al;
    a1 = -2 * c; a2 = 1 - al;
    if (type === 'bas') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'haut') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (type === 'bande') { b0 = al; b1 = 0; b2 = -al; }
    else if (type === 'cloche') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    else { const s = 2 * Math.sqrt(A) * al; b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s); a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  };
  regler(0);
  for (let i = 0; i < x.length; i++) {
    if (mobile && !(i & 31)) regler(i / TAUX);
    const v = x[i] + 1e-20, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}
/** Résonance de tuyau, de heaume ou de caverne : le son revient toutes les ms millisecondes */
export function tuyau(x, ms, retour, sourd = 0.4) {
  const d = Math.max(1, Math.round(ms * TAUX / 1000)), m = new Float32Array(d);
  let j = 0, l = 0;
  for (let i = 0; i < x.length; i++) { l += (m[j] - l) * (1 - sourd); const y = x[i] + l * retour; m[j] = y; x[i] = y; j = (j + 1) % d; }
  return x;
}

// ---------- matières premières ----------
/** couleur : blanc, rose (plus doux) ou brun (grondement) */
export function bruit(al, duree, couleur = 'blanc') {
  const x = vide(duree);
  if (couleur === 'blanc') { for (let i = 0; i < x.length; i++) x[i] = al() * 2 - 1; return x; }
  if (couleur === 'brun') { let v = 0; for (let i = 0; i < x.length; i++) { v = v * 0.996 + (al() * 2 - 1) * 0.09; x[i] = v; } return x; }
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < x.length; i++) { const w = al() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; x[i] = (a + b + c + w * 0.1848) * 0.22; }
  return x;
}

/** Air fendu : bruit passé dans un filtre qui se déplace. forme : volume dans le temps */
export function souffle(al, { duree, hz, q = 1.4, forme = cloche(duree), couleur = 'blanc' }) {
  const x = filtrer(filtrer(bruit(al, duree, couleur), 'bande', hz, q), 'bande', hz, q * 0.6);
  return caler(gagner(x, forme));
}

/** Choc sourd : une note grave qui tombe de « de » à « a », et le claquement du contact */
export function coup(al, { de = 150, a = 48, vite = 0.03, tenue = 0.12, claque = 0.5, clair = 1400, sec = 0.018, duree = Math.min(3, tenue * 6 + 0.05) }) {
  let p = 0;
  const x = onde(duree, t => { p += (a + (de - a) * Math.exp(-t / vite)) / TAUX; return Math.sin(TOUR * p) * Math.exp(-t / tenue) * Math.min(1, t / 0.0015); });
  if (claque) ajouter(x, gagner(filtrer(bruit(al, Math.min(duree, sec * 8)), 'bas', clair), chute(0.0005, sec)), 0, claque * 2.2);
  return caler(x);
}

const PLAQUE = [1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.2, 6.13, 7.31, 8.9, 10.6];
/** Objet qui résonne (métal, os, pierre, verre). tenue : durée de la note ; dur : part des aigus ; rapports : ses notes propres */
export function resonne(al, { hz, tenue = 0.3, dur = 0.6, modes = 8, faux = 0.02, frappe = 0.4, rapports = PLAQUE, duree = Math.min(4, tenue * 6 + 0.02) }) {
  const x = vide(duree), n = Math.min(modes, rapports.length);
  for (let k = 0; k < n; k++) {
    const f = hz * rapports[k] * (1 + (al() - 0.5) * 2 * faux);
    if (f > 17000) continue;
    const r = Math.exp(-1 / (TAUX * tenue / (1 + k * 0.45))), w = TOUR * f / TAUX, c = 2 * r * Math.cos(w), r2 = r * r, g = Math.pow(dur, k * 0.55) * entre(al, 0.6, 1);
    let y1 = Math.sin(w) * g, y2 = 0;
    for (let i = 0; i < x.length; i++) { x[i] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
  }
  caler(x);
  if (frappe) ajouter(x, gagner(filtrer(bruit(al, 0.03), 'haut', Math.min(6000, hz * 2)), chute(0.0003, 0.004)), 0, frappe);
  return caler(x);
}

/** Corde pincée ou fouettée. brillance de 0 à 1 */
export function corde(al, { hz, duree = 0.5, tenue = 0.2, brillance = 0.6 }) {
  const n = Math.max(2, Math.round(TAUX / hz)), m = new Float32Array(n), k = Math.pow(0.001, 1 / (tenue * hz * 3));
  let l = 0; for (let i = 0; i < n; i++) { l += (al() * 2 - 1 - l) * brillance; m[i] = l; }
  let j = 0;
  return caler(onde(duree, () => { const v = m[j], s = (j + 1) % n; m[j] = (v * (0.5 + brillance * 0.4) + m[s] * (0.5 - brillance * 0.4)) * k; j = s; return v; }));
}

/** Une bulle : petite note qui monte en s'éteignant */
export function bulle(al, hz, duree = 0.06, monte = 0.6) {
  let p = 0;
  return onde(duree, t => { p += hz * (1 + monte * t / duree) / TAUX; return Math.sin(TOUR * p) * Math.min(1, t / 0.003) * Math.exp(-t / duree * 4.5); });
}
/** Bouillonnement : n bulles de hz[0] à hz[1] ; dense(k) dit quand elles sortent ; long : durée de chacune */
export function bulles(al, duree, n, hz, dense = () => al(), long = 1) {
  return semer(vide(duree), n, k => dense(k) * duree * 0.94, () => { const f = hz[0] * Math.pow(hz[1] / hz[0], al()); return bulle(al, f, Math.min(0.2, entre(al, 18, 40) * long / f), entre(al, 0.2, 0.9)); }, () => entre(al, 0.25, 1));
}

/** Gerbe d'eau : masse grave, nappe claire qui retombe, gouttes. taille 1 : une grosse gerbe */
export function eclabousse(al, { duree, taille = 1, clair = 5200, forme = chute(0.012, duree * 0.24), gouttes = 40 * duree }) {
  const v = ondule(al, 55), x = filtrer(filtrer(bruit(al, duree, 'rose'), 'bas', t => clair * (0.25 + 0.75 * Math.exp(-t / duree * 2.2))), 'haut', 170 / taille);
  gagner(x, t => forme(t) * (0.75 + 0.25 * v()));
  caler(x);
  if (taille > 0.4) ajouter(x, coup(al, { de: 130 / taille, a: 42, vite: 0.05, tenue: 0.1 * taille, claque: 0.3, clair: 900 }), 0, 0.75);
  return ajouter(x, bulles(al, duree, Math.round(gouttes), [420, 2600], () => 0.06 + 0.9 * Math.pow(al(), 0.8)), 0, 0.28);
}

/** Matière qui grince (bois, cuir, soie tendue, articulations) : petits à-coups de plus en plus serrés dans une caisse qui résonne */
export function grince(al, { duree, rythme, caisse = [420, 980, 1900, 3300], q = 9, forme = cloche(duree) }) {
  let p = 0, h = 0;
  const v = ondule(al, 18), src = onde(duree, t => { p += val(rythme, t) * (1 + 0.35 * v()) / TAUX; if (p >= 1) { p -= 1; h = entre(al, 0.5, 1); return h; } h *= 0.9; return h * (al() - 0.3); });
  const x = vide(duree);
  caisse.forEach((f, i) => ajouter(x, filtrer(src.slice(), 'bande', f * entre(al, 0.94, 1.06), q), 0, 1 / (1 + i * 0.5)));
  return caler(gagner(x, forme));
}

/**
 * Voix de créature : des impulsions de gorge, plus ou moins rauques, passées dans des résonances qui dessinent la gueule.
 * hz : hauteur ; force : volume ; gueule : [[fréquence, étroitesse, volume], …] ; rauque : irrégularité de la gorge ; grain : battement du râle ;
 * sous : une impulsion sur deux s'affaiblit, la voix paraît une octave plus bas ; air : part de souffle ; tremble : instabilité de la hauteur ; brut : part qui passe à côté de la gueule
 */
export function voix(al, { duree, hz, force = cloche(duree, 0.3, 1), gueule, rauque = 0.4, grain = 30, sous = 0.3, air = 0.25, tremble = 0.03, brut = 0.12, sature = 1.6 }) {
  const j = ondule(al, 26), l = ondule(al, 5), w = ondule(al, 14);
  let p = 0, g = 0, a = 1, pair = false;
  const src = onde(duree, t => {
    const f = Math.max(8, val(hz, t) * (1 + tremble * (j() + l()))), d = f / TAUX;
    p += d;
    if (p >= 1) { p -= 1; pair = !pair; a = (1 - rauque * 0.75 * al()) * (pair ? 1 - sous : 1); }
    // Dent de scie adoucie à la cassure : sans cela, les voix aiguës grésillent
    let s = 1 - 2 * p;
    if (p < d) { const q = p / d; s += q + q - q * q - 1; } else if (p > 1 - d) { const q = (p - 1) / d; s += q * q + q + q + 1; }
    g += grain * (1 + 0.35 * w()) / TAUX;
    const rale = 1 - rauque * 0.55 * (0.5 + 0.5 * Math.sin(TOUR * g));
    return (s * a + (al() * 2 - 1) * air * (0.35 + 0.9 * (1 - p))) * rale * val(force, t);
  });
  const x = gagner(filtrer(src.slice(), 'bas', 2600), brut);
  for (const [f, q, v] of gueule) ajouter(x, filtrer(src.slice(), 'bande', f, q), 0, v);
  return saturer(caler(x), sature);
}

// ---------- instruments ----------
/** Note de cuivre ou de cordes graves : harmoniques qui s'ouvrent avec le volume */
export function cuivre(al, hz, duree, forme, eclat = 5) {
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
/** Cuivres à pleine puissance, saturés : l'attaque claque puis l'accord reste ouvert. notes : quintes et octaves de préférence. rage : saturation */
export function fanfare(al, notes, duree, forme, { rage = 3.5, clair = 5200 } = {}) {
  const l = notes.flatMap(hz => [1, 1.0035, 0.9962].map(k => ({ d: hz * k / TAUX, p: al() })));
  const x = onde(duree, t => {
    const g = 1 - 0.035 * Math.exp(-t / 0.03); let y = 0;      // la note est attaquée un peu par en dessous
    for (const c of l) {
      const d = c.d * g; c.p += d; if (c.p >= 1) c.p -= 1;
      let s = 1 - 2 * c.p; if (c.p < d) { const q = c.p / d; s += q + q - q * q - 1; } else if (c.p > 1 - d) { const q = (c.p - 1) / d; s += q * q + q + q + 1; }
      y += s;
    }
    return y;
  });
  saturer(caler(filtrer(x, 'bas', t => 700 + (clair - 700) * Math.min(1, t / 0.035) * (0.55 + 0.45 * Math.exp(-t / 0.35)), 0.9)), rage);
  filtrer(filtrer(x, 'cloche', 1300, 0.9, 5), 'cloche', 2600, 1.1, 4);      // le pavillon
  return caler(gagner(filtrer(x, 'haut', 65), forme));
}
/** Grand tambour de guerre */
export const tambour = (al, hz = 62, tenue = 0.22) => couches(tenue * 6, [coup(al, { de: hz * 2.6, a: hz, vite: 0.03, tenue, claque: 0.7, clair: 900 }), 0, 1], [caler(gagner(filtrer(bruit(al, 0.3, 'rose'), 'bande', 260, 1.2), chute(0.002, 0.06))), 0, 0.5]);
/** Chœur sur une note : n voix à peine décalées, chacune avec son vibrato. Sous 200 Hz, il ronronne comme un moteur. ouvert : de « o » (0) à « a » (1) */
export function choeur(al, hz, duree, forme, { n = 6, ouvert = 0.35 } = {}) {
  const l = Array.from({ length: n }, () => ({ p: al(), d: hz * (1 + (al() - 0.5) * 0.013), v: entre(al, 4.5, 5.9), q: al() * TOUR, r: al() * 0.08 }));
  const src = onde(duree, t => {
    let y = (al() * 2 - 1) * 0.5;
    for (const c of l) {
      const d = c.d * (1 + 0.008 * Math.min(1, t * 2) * Math.sin(TOUR * c.v * t + c.q)) / TAUX;
      c.p += d; if (c.p >= 1) c.p -= 1;
      let s = 1 - 2 * c.p;      // dent de scie adoucie, comme dans voix
      if (c.p < d) { const q = c.p / d; s += q + q - q * q - 1; } else if (c.p > 1 - d) { const q = (c.p - 1) / d; s += q * q + q + q + 1; }
      y += s * Math.min(1, Math.max(0, t - c.r) / 0.1);
    }
    return y;
  });
  const x = vide(duree), f = (a, b) => a + (b - a) * ouvert;
  for (const [h, q, v] of [[f(420, 720), 4, 1], [f(780, 1150), 6, 0.6], [2650, 8, 0.2]]) ajouter(x, filtrer(src.slice(), 'bande', h, q), 0, v);
  return caler(gagner(x, forme));
}

// ---------- finition ----------
// Volume ressenti le plus fort (pondération K, celle des mesures de sonie) sur une fenêtre de 60 ms
export function sonie(x) {
  const y = filtrer(filtrer(x.slice(), 'haut', 55, 0.5), 'plateau', 1700, 0.7, 4), f = Math.min(y.length, Math.round(0.06 * TAUX));
  let s = 0, m = 0;
  for (let i = 0; i < y.length; i++) { s += y[i] * y[i]; if (i >= f) s -= y[i - f] * y[i - f]; if (s > m) m = s; }
  return Math.sqrt(m / f);
}
/** Met un son au même volume ressenti que les autres, sans clic au début ni à la fin. Accepte une ou deux voies (gauche, droite) */
export function finir(voies, boucle = false) {
  const l = Array.isArray(voies) ? voies : [voies];
  for (const x of l) if (!boucle) {
    filtrer(x, 'haut', 24);
    const a = Math.min(44, x.length >> 2), z = Math.min(Math.round(0.03 * TAUX), x.length >> 2);
    for (let i = 0; i < a; i++) x[i] *= i / a;
    for (let i = 0; i < z; i++) x[x.length - 1 - i] *= i / z;
  }
  const g = 0.22 / Math.max(1e-6, ...l.map(sonie));
  for (const x of l) for (let i = 0; i < x.length; i++) { const v = x[i] * g, a = Math.abs(v); x[i] = a < 0.6 ? v : Math.sign(v) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }      // les pointes sont arrondies au-dessus de 0,6
  return l;
}

/** Écho d'un lieu (réponse d'une salle), sur deux voies. clair : aigus qui restent ; murs : premiers rebonds en secondes */
export function salle(al, { duree, clair = 4000, murs = [], retard = 0.012, flou = 1 }) {
  const tic = () => { const x = new Float32Array(200); x[0] = 1; return filtrer(x, 'bas', clair); };
  return [0, 1].map(v => {
    const x = gagner(filtrer(bruit(al, duree + retard), 'bas', t => 300 + clair * Math.exp(-t / duree * 2.4), 0.6), t => (t < retard ? 0 : Math.exp(-(t - retard) / duree * 5.5)) * 0.5 * flou);
    for (const [t, g] of murs) ajouter(x, tic(), t * (v ? 1.09 : 0.94), g * 3);
    return x;
  });
}
