// Mesure, dans un vrai navigateur, le temps entre le clic du barbare et la mort visible d'un squelette,
// et vérifie que le corps s'effondre à l'écran au lieu de disparaître. Variables : CHROME, GPU=1, CAPTURES,
// PERSO=archer pour tirer à l'arc, MONSTRE=petite (ou autre clé de data/episodes.json) pour un autre monstre.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
const p = await nav.newPage(); await p.setViewport({ width: 1280, height: 720 });
let erreurs = 0;
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message); });
const pause = ms => new Promise(r => setTimeout(r, ms));
const PERSO = process.env.PERSO || 'barbare', MONSTRE = process.env.MONSTRE || 'squelette';
await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Ragnar', perso, choix: [], pouvoirs: [], niveau: 1, episode: 1 })), PERSO);
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai');
j.lv.fait = true; await pause(600); P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9; P.mobs = [];
await p.mouse.move(900, 360); await pause(3000);
// Relève à chaque image : squelettes debout, corps en train de tomber
await p.evaluate(() => {
  const s = window.__suivi = { clic: 0, images: [] };
  addEventListener('pointerdown', () => { s.clic = performance.now(); s.images = []; }, true);
  const f = () => { s.images.push([performance.now() - s.clic, window.__jeu.rendu.compte()]); requestAnimationFrame(f); }; requestAnimationFrame(f);
});
const delais = [];
for (let i = 0; i < 8; i++) {
  Object.assign(j, { x: 480, y: 300, hp: 160, inv: 9, res: 100, cd: 0 }); await pause(250);
  P.ajouterMob(MONSTRE, 530, 300).hp = 5; await pause(500);
  await p.mouse.down(); await pause(30); await p.mouse.up();
  await pause(170); if (i === 0) await p.screenshot({ path: `${DOSSIER}/mort_1.png`, clip: { x: 420, y: 170, width: 460, height: 340 } });
  await pause(200); if (i === 0) await p.screenshot({ path: `${DOSSIER}/mort_2.png`, clip: { x: 420, y: 170, width: 460, height: 340 } });
  await pause(300);
  const im = await p.evaluate(() => window.__suivi.images);
  const chute = im.find(([, c]) => c.corps > 0), disparu = im.find(([, c]) => c.debout === 0);
  const trous = im.slice(1).map(([t], k) => [Math.round(im[k][0]), Math.round(t - im[k][0])]).filter(([, d]) => d > 40);
  if (trous.length) console.log(`coup ${i + 1}, images figées [à, durée] :`, JSON.stringify(trous));
  delais.push(chute ? Math.round(chute[0]) : null);
  if (!chute) { erreurs++; console.log('ÉCHEC : le squelette disparaît sans tomber, à', Math.round(disparu?.[0]), 'ms'); }
  if (chute && im.some(([t, c]) => t > chute[0] && c.debout > 0)) { erreurs++; console.log('ÉCHEC : il réapparaît debout après sa mort'); }
  await pause(1800);
}
console.log('clic → chute (ms) :', delais.join(', '));
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
