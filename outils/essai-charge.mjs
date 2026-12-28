// Charge du Gardien dans un navigateur sans fenêtre : préparation, direction verrouillée, ruée, choc contre un mur, puis charge sans obstacle.
// Une capture par étape (dossier CAPTURES) et contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
let erreurs = 0;
const verifier = (ok, quoi) => { console.log(ok ? 'ok' : 'ÉCHEC', quoi); if (!ok) erreurs++; };
const p = await nav.newPage(); await p.setViewport({ width: 1280, height: 720 });
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message); });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text()); } });
await p.goto(`http://localhost:${srv.port}/`);
await p.type('#nom', 'Essai'); await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
await p.click('#n-choix button'); await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0], g = P.d.episodes.monstres.gardien.charge;
P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9; P.mobs = []; await new Promise(r => setTimeout(r, 3500));

// On arrête le temps de la partie à chaque étape voulue, le temps de prendre la photo
const step = P.step.bind(P); let stop = null;
P.step = dt => { if (stop && stop()) return; step(dt); };
const jusqua = async (nom, cond) => {
  stop = null; let vu = false; stop = () => (vu ||= cond());
  for (let i = 0; i < 200 && !vu; i++) await new Promise(r => setTimeout(r, 30));
  await new Promise(r => setTimeout(r, 500));      // l'image a un peu de retard sur le serveur
  verifier(vu, nom); await p.screenshot({ path: `${DOSSIER}/charge_${nom}.png` });
};
const lancer = (boss, joueur) => {
  P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; Object.assign(j, joueur, { inv: 0, hp: j.st.pvMax, kx: 0, ky: 0 });
  Object.assign(P.boss, boss, { st: 'cwind', tm: g.preparation, td: g.preparation, ar: P.boss.r, vr: 0 });
  P.boss.face = Math.atan2(j.y - P.boss.y, j.x - P.boss.x);
};
const b = () => P.boss;
lancer({ x: 640, y: 280 }, { x: 200, y: 290 });
await jusqua('1_preparation', () => b().tm < g.preparation * 0.6);
await jusqua('2_verrouillee', () => b().vr && b().tm < 0.1);
await jusqua('3_ruee', () => b().st === 'charge' && b().x < 430);
await jusqua('4_choc', () => b().st === 'sonne' && b().tm < g.etourdi - 0.1);
verifier(j.hp < j.st.pvMax, `joueur immobile touché (${Math.ceil(j.hp)} PV)`);
await jusqua('5_etourdi', () => b().st === 'sonne' && b().tm < g.etourdi / 2);
lancer({ x: 250, y: 290 }, { x: 500, y: 290 });
await jusqua('6_sans_obstacle', () => b().st === 'rec');
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
