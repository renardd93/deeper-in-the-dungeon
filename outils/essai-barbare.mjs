// Visite guidée du barbare dans Chrome headless : choix du personnage, chaque geste et chaque pouvoir, avec un archer
// à côté de lui. Une capture par étape (dossier CAPTURES) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';
import { emballer } from '../server/matriarche.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
let erreurs = 0;
const verifier = (ok, quoi) => { console.log(ok ? 'ok' : 'ÉCHEC', quoi); if (!ok) erreurs++; };
const pause = ms => new Promise(r => setTimeout(r, ms));
async function page(ctx, qui) {
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on('pageerror', e => { erreurs++; console.log(qui, 'ERREUR PAGE', e.message); });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(qui, m.type(), m.text()); } });
  return p;
}
const p = await page(nav, 'barbare');
const photo = async (nom, clip) => { await p.screenshot({ path: `${DOSSIER}/b_${nom}.png`, clip }); console.log('capture', nom); };
const url = `http://localhost:${srv.port}/`;
const profil = () => p.evaluate(() => JSON.parse(localStorage.getItem('deeper-profil')));

// Une sauvegarde d'archer d'avant le barbare, avec sa progression
await p.goto(url);
await p.evaluate(() => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Ragnar', perso: 'archer', choix: ['arc_long', 'p_pluie'], pouvoirs: ['volee', 'fleche_percante', 'pluie_de_fleches'], niveau: 3, episode: 2 })));
await p.reload(); await p.waitForSelector('#persos button');
await photo('01_accueil');
await p.click('#persos [data-perso=barbare]');
let s = await profil();
verifier(s.perso === 'barbare' && s.choix.length === 0 && s.episode === 1, 'le barbare commence à zéro');
verifier(s.persos.archer.choix.length === 2 && s.persos.archer.episode === 2 && s.persos.archer.niveau === 3, 'la progression de l\'archer est gardée');
await p.click('#persos [data-perso=archer]'); s = await profil();
verifier(s.perso === 'archer' && s.choix.join() === 'arc_long,p_pluie' && s.episode === 2, 'on la retrouve en revenant à l\'archer');
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-persos [data-perso=barbare]');
await p.waitForFunction(() => /Barbare/.test(document.getElementById('s-joueurs').textContent));

// Un archer rejoint le salon
const q = await page(await nav.createBrowserContext(), 'archer');
await q.goto(await p.$eval('#s-lien', e => e.value)); await q.type('#nom', 'Robin'); await q.click('#rejoindre');
await q.waitForFunction(() => !document.getElementById('salon').hidden); await q.click('#s-pret');
await p.waitForFunction(() => !document.getElementById('s-lancer').disabled); await p.bringToFront();
await photo('02_salon');
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai'), a = [...P.joueurs.values()].find(o => o !== j);
await pause(500); await photo('03_niveau');
P.choisir(j.id, j.lv.choix[0]); P.choisir(a.id, a.lv.choix[0]);
await p.waitForFunction(() => document.getElementById('niveau').hidden);
j.profil.choix = ['p_fracas', 'p_cri']; j.profil.pouvoirs = ['tourbillon', 'charge', 'fracas', 'cri_de_guerre']; P.recalculer(j);
P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
const soigner = setInterval(() => { for (const o of [j, a]) { o.hp = o.st.pvMax; o.res = 100; } }, 20);
const placer = () => { Object.assign(j, { x: 470, y: 300, roll: 0, charge: 0, kx: 0, ky: 0, rollCd: 0 }); Object.assign(a, { x: 400, y: 350 }); j.cds.fill(0); P.mobs = []; };
const pres = { x: 420, y: 170, width: 460, height: 340 };
placer(); await p.mouse.move(850, 390); await pause(3200); await photo('04_repos', pres); await photo('04_ensemble');
await p.keyboard.down('KeyD'); await pause(450); await photo('05_marche', pres); await p.keyboard.up('KeyD');

const cibles = () => { for (const [x, y] of [[530, 280], [535, 325], [500, 355]]) P.ajouterMob('squelette', x, y).hp = 1000; };
placer(); cibles(); await pause(400);
await p.mouse.down(); await pause(90); for (const i of [1, 2, 3, 4]) { await photo('06_coup_' + i, pres); await pause(20); }
await pause(500); await photo('06_coup_5', pres); await p.mouse.up();
verifier(P.mobs.filter(m => m.hp < 1000).length >= 2, 'un coup touche plusieurs squelettes');
placer(); cibles(); await pause(700);
await p.keyboard.press('KeyQ'); await pause(250); await photo('07_tourbillon', pres); await pause(300); await photo('07_tourbillon_2', pres); await pause(900);
placer(); P.ajouterMob('squelette', 580, 300).hp = 1000; await pause(300); const x0 = j.x;
await p.keyboard.press('KeyE'); await pause(130); await photo('08_charge'); await pause(600);
verifier(j.x - x0 > 150 && P.mobs[0].hp < 1000, `la charge avance de ${Math.round(j.x - x0)} px et touche`);
placer(); cibles(); await pause(400);
await p.keyboard.press('KeyR'); await pause(170); await photo('09_fracas_leve', pres); await pause(80); await photo('09_fracas_impact'); await pause(700);
placer(); await pause(300); await p.keyboard.press('KeyC'); await pause(230); await photo('10_cri'); await pause(800);
verifier(a.boosts.criDegats && j.boosts.criDegats, 'le cri renforce aussi l\'archer');
placer(); await pause(300); await p.keyboard.press('Space'); await pause(120); await photo('11_roulade'); await pause(400);
await p.keyboard.press('Space'); await pause(150);
verifier(j.roll <= 0 && j.rollCd > 0 && j.res === 100, 'la roulade se recharge et ne coûte pas d\'endurance');
P.spawnT = 1e9; emballer(P, a); placer(); Object.assign(a, { x: 530, y: 300 }); await pause(500); await photo('12_cocon');
await p.mouse.down(); await pause(1500); await p.mouse.up(); verifier(!a.cocon, 'la hache ouvre le cocon d\'un allié');
placer(); a.cocon = null; clearInterval(soigner); j.inv = 0; P.blesserJoueur(j, 1e4, 500, 300); await pause(1700); await photo('13_a_terre', pres);
j.etat = 'ok'; j.hp = 160; Object.assign(a, { x: 440, y: 330 }); await q.bringToFront(); await pause(800);
await q.screenshot({ path: `${DOSSIER}/b_14_vu_par_archer.png` });
await p.bringToFront(); await p.keyboard.press('Escape'); await p.click('#m-quitter'); await pause(300);
s = await profil();
verifier(s.perso === 'barbare' && s.choix.length === 1 && s.persos.archer.choix.length === 2, 'progressions séparées après la partie');
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
