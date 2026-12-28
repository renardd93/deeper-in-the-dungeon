// Visite guidée du niveau 2 dans Chrome headless : le nid, la vague, puis chaque attaque de la Matriarche,
// avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR.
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
const p = await nav.newPage(); await p.setViewport({ width: Number(process.env.LARGEUR || 1280), height: Number(process.env.HAUTEUR || 720) });
let erreurs = 0;
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message); });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text()); } });
const pause = ms => new Promise(r => setTimeout(r, ms));
const photo = async nom => { await p.screenshot({ path: `${DOSSIER}/n2_${nom}.png` }); console.log('capture', nom); };

await p.evaluateOnNewDocument(() => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso: 'archer', choix: [], pouvoirs: [], niveau: 1, episode: 2 })));
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1500); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0];
const soigner = setInterval(() => { j.hp = j.st.pvMax; }, 20);      // le joueur ne meurt pas pendant la visite
await pause(1500); await photo('01_nid');
await pause(3500); await photo('02_debut'); P.boss = null; P.phase = 'entree'; P.attenteBoss = 0.5;      // l'entrée du boss, de nouveau

P.aSpawner = 0; P.mobs = []; P.fleches = [];
while (!P.boss) await pause(30);
await pause(900); await photo('03_descente');
await pause(1300);
const b = P.boss;
const placer = (x, y, jx, jy) => { Object.assign(b, { x, y, z: 0 }); Object.assign(j, { x: jx, y: jy, imm: 0, repit: 0 }); P.mobs = []; P.oeufs = []; P.jets = []; P.nappes = []; };
const forcer = async (st, duree) => { b.st = 'rec'; b.tm = b.td = 0.6; await pause(500); b.st = st; b.tm = b.td = duree; };
const g = P.d.episodes.monstres.matriarche;
placer(520, 280, 380, 300); b.st = 'walk'; b.tm = 1.2; await pause(700); await photo('04_marche');
placer(560, 260, 400, 320); await forcer('oeufs', g.oeufs.preparation); await pause(550); await photo('05_oeufs_ponte');
await pause(500); await photo('06_oeufs_vol'); await pause(1700); b.st = 'rec'; b.tm = 1; await photo('07_oeufs_avant_eclosion'); await pause(900); await photo('08_eclosion');
placer(600, 280, 380, 290); await forcer('jets', g.jets.preparation); await pause(430); await photo('09_jets_preparation'); await pause(270); await photo('10_jets'); await pause(450); await photo('11_englue');
placer(560, 280, 420, 300); Object.assign(b, { tx: 420, ty: 300, ar: g.toile.rayon }); await forcer('toile', g.toile.preparation); await pause(500); await photo('12_toile_preparation'); await pause(1200); b.st = 'rec'; b.tm = 1; await photo('13_toile');
placer(560, 280, 420, 300); Object.assign(b, { tx: 420, ty: 300, ar: g.poison.rayon }); await forcer('poison', g.poison.preparation); await pause(700); await photo('14_poison_preparation'); await pause(1700); b.st = 'rec'; b.tm = 1; await photo('15_poison');
placer(560, 280, 420, 300); await forcer('accroupi', g.plafond.preparation); await pause(650); await photo('16_saut'); await pause(500); await photo('17_plafond');
while (b.st !== 'chute') await pause(5);
await pause(250); await photo('18_chute'); await pause(250); await photo('19_impact');
placer(600, 280, 380, 300); b.st = 'rec'; b.tm = 9; emballer(P, j); await pause(400); await photo('20_cocon');
await p.keyboard.press('Space'); await pause(130); await photo('21_cocon_debat'); j.cocon.pv = 1; await p.keyboard.press('Space'); await pause(300); await photo('22_cocon_ouvert');
placer(700, 330, 340, 330); b.st = 'rec'; b.tm = 9; const v = P.ajouterMob('venimeuse', 480, 250); await pause(350); await photo('23_venimeuse'); v.hp = 0; await pause(900); await photo('24_nuage');
placer(560, 280, 380, 300); b.hp = b.max * 0.49; b.st = 'rec'; b.tm = 1; await pause(900); await photo('25_furie_cri'); await pause(1500); placer(560, 280, 380, 300); b.st = 'walk'; b.tm = 5; await pause(600); await photo('26_furie');
placer(540, 280, 400, 300); P.tuerBoss(); await pause(1200); await photo('27_mort');
clearInterval(soigner);
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur de page');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
