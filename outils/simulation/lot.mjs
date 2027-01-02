// Répartit les parties entre les cœurs de l'ordinateur. Chaque partie garde sa graine : le résultat ne dépend pas du nombre de cœurs.
import './rapide.mjs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { chargerDonnees } from '../../server/donnees.js';
import { jouerPartie } from './mesure.mjs';

/** Les données du jeu ; vifs : avec des bots qui réagissent presque deux fois plus vite, rarement distraits */
export function donneesDe(vifs) {
  const d = chargerDonnees();
  if (vifs) Object.assign(d.bots, { reaction: [0.18, 0.32], inattention: 0.05, visee: 0.05 });
  return d;
}

if (!isMainThread) {
  const d = donneesDe(workerData.vifs);
  parentPort.on('message', graine => {
    let partie;
    try { partie = jouerPartie(d, graine); } catch (e) { partie = { graine, fini: false, erreur: e.stack, episodes: [], choix: {} }; }
    parentPort.postMessage(partie);
  });
}

/** @returns les parties dans l'ordre de leurs graines (1 à nombre). avance(faites) est appelée après chacune */
export async function jouerLot(nombre, vifs = false, avance = () => {}) {
  const parties = []; let suivante = 1, faites = 0;
  // Un quart des cœurs reste libre, pour que l'ordinateur ne se fige pas pendant ce temps
  const coeurs = Math.min(nombre, Math.max(1, Math.floor(availableParallelism() * 0.75)));
  await Promise.all(Array.from({ length: coeurs }, () => new Promise((ok, rate) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { vifs } });
    const donner = () => { if (suivante <= nombre) w.postMessage(suivante++); else { w.terminate(); ok(); } };
    w.on('message', partie => { parties[partie.graine - 1] = partie; avance(++faites); donner(); });
    w.on('error', rate);
    donner();
  })));
  return parties;
}
