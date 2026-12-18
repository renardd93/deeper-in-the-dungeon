// Mesure des performances du rendu : ouvre le banc d'essai (/?banc=auto) dans Chrome,
// attend la fin de la montée automatique (squelettes + Gardiens) et affiche le tableau des paliers.
// Attention : en headless, Chrome dessine avec SwiftShader (processeur, sans carte graphique) :
// les FPS sont bien plus bas que sur une vraie machine. Les colonnes « JS ms » et « appels » restent comparables.
// Variables : SEUIL=0 (tous les paliers), LARGEUR/HAUTEUR (taille de la fenêtre), CHROME (chemin du navigateur), GPU=1 (essayer la carte graphique), SORTIE (capture PNG).
import puppeteer from 'puppeteer-core';
import { demarrer } from '../server/index.js';

const srv = await demarrer(0);
const args = ['--no-sandbox', '--enable-precise-memory-info'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
const p = await nav.newPage(); await p.setViewport({ width: Number(process.env.LARGEUR || 1280), height: Number(process.env.HAUTEUR || 720) });
p.on('pageerror', e => console.log('ERREUR PAGE', e.message));
p.on('console', m => m.type() === 'error' || m.type() === 'warn' ? console.log(m.type(), m.text()) : 0);
await p.goto(`http://localhost:${srv.port}/?banc=auto&seuil=${process.env.SEUIL ?? 15}`);
await p.waitForFunction(() => window.__jeu?.banc);
console.log('GPU :', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }));
let vus = 0;
const debut = Date.now();
while (Date.now() - debut < 15 * 60_000) {
  await new Promise(r => setTimeout(r, 2000));
  const { res, fini } = await p.evaluate(() => ({ res: window.__jeu.banc.resultats, fini: !window.__jeu.banc.enCours() }));
  for (; vus < res.length; vus++) {
    const r = res[vus];
    console.log(`${String(r.squelettes).padStart(4)} squelettes ${String(r.gardiens).padStart(3)} Gardiens : ${String(r.fps).padStart(5)} FPS · ${r.ms} ms (95 % < ${r.p95} ms) · JS ${r.js} ms · ${r.appels} appels · ${Math.round(r.triangles / 1000)} k triangles`);
  }
  if (fini && res.length) break;
}
if (process.env.SORTIE) await p.screenshot({ path: process.env.SORTIE });
console.log(JSON.stringify(await p.evaluate(() => window.__jeu.banc.resultats)));
await nav.close(); await srv.fermer();
