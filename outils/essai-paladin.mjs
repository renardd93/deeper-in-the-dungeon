// Visite guidée du paladin dans un navigateur sans fenêtre : choix du personnage, chaque geste et chaque pouvoir, avec un
// archer à côté de lui, puis le nid. Une capture par étape (dossier CAPTURES) et un contrôle des erreurs de page.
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
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: Number(process.env.ZOOM) || 1 });
  p.on('pageerror', e => { erreurs++; console.log(qui, 'ERREUR PAGE', e.message); });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(qui, m.type(), m.text()); } });
  return p;
}
const p = await page(nav, 'paladin');
const photo = async (nom, clip) => { await p.screenshot({ path: `${DOSSIER}/p_${nom}.png`, clip }); console.log('capture', nom); };
const viser = async (x, y) => { const c = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(c.x, c.y); await pause(80); };
const profil = () => p.evaluate(() => JSON.parse(localStorage.getItem('deeper-profil')));

// ---------- accueil, salon, récompenses ----------
await p.goto(`http://localhost:${srv.port}/`);
await p.evaluate(() => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Aldric', perso: 'mage', choix: ['baton_ebene'], pouvoirs: [], niveau: 2, episode: 2 })));
await p.reload(); await p.waitForSelector('#persos button');
await p.click('#persos [data-perso=paladin]'); await photo('01_accueil');
let s = await profil();
verifier(s.perso === 'paladin' && s.choix.length === 0 && s.persos.mage.choix.length === 1, 'le paladin commence à zéro, le mage garde sa progression');
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
const q = await page(await nav.createBrowserContext(), 'archer');
await q.goto(await p.$eval('#s-lien', e => e.value)); await q.type('#nom', 'Robin'); await q.click('#rejoindre');
await q.waitForFunction(() => !document.getElementById('salon').hidden); await q.click('#s-pret');
await p.waitForFunction(() => !document.getElementById('s-lancer').disabled); await p.bringToFront(); await photo('02_salon');
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai'), a = [...P.joueurs.values()].find(o => o !== j);
j.lv.choix = ['fiole_endurance', 't_endurant', 'p_defi', 't_rempart']; await pause(400); await photo('03_niveau');
verifier(await p.$eval('#n-choix', e => /mana/i.test(e.textContent) && !/endurance/i.test(e.textContent)), 'les récompenses parlent de mana');
P.choisir(j.id, 'fiole_endurance'); P.choisir(a.id, a.lv.choix[0]);
await p.waitForFunction(() => document.getElementById('niveau').hidden);
j.profil.pouvoirs = ['sol_consacre', 'bouclier_sacre', 'marteau_de_lumiere', 'defi']; P.recalculer(j);
P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;

// ---------- gestes et pouvoirs ----------
const pres = { x: 420, y: 170, width: 460, height: 340 };
const placer = (hp = 60) => { Object.assign(j, { x: 470, y: 300, roll: 0, kx: 0, ky: 0, inv: 0, hp: 100, res: j.st.ressourceMax, bouclier: null }); Object.assign(a, { x: 390, y: 340, kx: 0, ky: 0, hp, inv: 0, bouclier: null }); j.cds.fill(0); P.mobs = []; P.fleches = []; P.zones = []; };
const poser = (...l) => { for (const [x, y] of l) { const m = P.ajouterMob('squelette', x, y); m.hp = m.max = 1000; m.cd = 1e9; } };
placer(); await p.mouse.move(850, 390); await pause(4300); await photo('04_repos', pres); await photo('04_ensemble');
await p.keyboard.down('KeyD'); await pause(330); await photo('05_marche', pres); await p.keyboard.up('KeyD');
await p.keyboard.down('KeyS'); await pause(330); await photo('05_marche_2', pres); await p.keyboard.up('KeyS');
placer(); poser([520, 300]); await pause(300); await viser(620, 300);
await p.mouse.down(); await pause(130); await photo('06_coup_1', pres); await pause(80); await photo('06_coup_2', pres); await pause(700); await photo('06_coup_3', pres); await p.mouse.up(); await pause(300);
verifier(P.mobs[0].hp < 1000 && a.hp >= 63 && j.hp === 100, `le marteau touche et soigne l'archer (${a.hp})`);

// Charge : prédite sans retour en arrière, et parade d'une flèche de face
placer(); await pause(400); const x0 = j.x;
await p.evaluate(() => { const f = window.__sauts = []; const t = () => { const d = window.__jeu.etat.pred; if (d) f.push(d.x); if (f.length < 120) requestAnimationFrame(t); }; t(); });
P.fleches.push({ id: P.nid++, x: 720, y: 300, vx: -400, vy: 0, ang: Math.PI, life: 2, dist: 0, r: 4, own: a.id, dmg: 12, k: 'n', perce: null });
await pause(150); const hp0 = j.hp;
await p.keyboard.down('KeyD'); await p.keyboard.press('Space'); await pause(110); await photo('07_charge', pres); await pause(70); await photo('07_charge_2'); await p.keyboard.up('KeyD'); await pause(400);
verifier(j.x - x0 > 130 && j.hp === hp0 && !P.fleches.length, `il charge de ${Math.round(j.x - x0)} px et pare la flèche`);
const recul = await p.evaluate(() => { const f = window.__sauts; let pire = 0; for (let i = 1; i < f.length; i++) pire = Math.min(pire, f[i] - f[i - 1]); return pire; });
verifier(recul > -8, `pas de retour en arrière à l'écran (${recul.toFixed(1)} px)`);

placer(); Object.assign(a, { x: 420, y: 340 }); poser([520, 280], [500, 350]); await pause(400);
await p.keyboard.press('KeyQ'); await pause(200); await photo('08_sol'); await pause(900); await photo('08_sol_2', pres);
verifier(a.hp > 62 && P.mobs.every(m => m.hp < 1000), `le sol soigne (${a.hp.toFixed(1)}) et brûle`);
placer(); await pause(300); await viser(390, 340); await p.keyboard.press('KeyE'); await pause(250); await photo('09_bouclier', pres); await pause(300);
verifier(a.bouclier && !j.bouclier, 'le bouclier va sur l\'archer visé');
const ha = a.hp; P.blesserJoueur(a, 20, 0, 0, true); await pause(150); await photo('09_bouclier_choc'); verifier(a.hp === ha, 'il absorbe le tir ami');
await q.bringToFront(); await pause(400); await q.screenshot({ path: `${DOSSIER}/p_10_vu_par_archer.png` }); await p.bringToFront();
placer(); Object.assign(a, { x: 560, y: 300 }); poser([620, 300], [680, 310]); await pause(400); await viser(680, 303);
await p.keyboard.press('KeyR'); await pause(220); await photo('11_marteau'); await pause(150); await photo('11_marteau_2'); await pause(700);
verifier(a.hp >= 70 && P.mobs.every(m => m.hp < 1000), `le marteau de lumière soigne (${a.hp}) et blesse`);
placer(); poser([400, 380], [380, 300]); await pause(400); await p.keyboard.press('KeyC'); await pause(170); await photo('12_defi'); await pause(200); await photo('12_defi_2', pres);
verifier(P.mobs.every(m => m.defi) && j.st.armure >= 40, 'le défi attire les monstres');
placer(); await pause(400); j.inv = 0; P.blesserJoueur(j, 1e4, 500, 300); await pause(500); await photo('13_chute', pres); await pause(1200); await photo('13_a_terre', pres);
j.etat = 'ok';

// ---------- le nid ----------
P.tuerBoss = () => {}; P.episode = 2; P.boss = null; placer(); Object.assign(j, { x: 420, y: 460 }); Object.assign(a, { x: 480, y: 465 }); await pause(1800);
P.oeufs.push({ id: P.nid++, x: 450, y: 420, sx: 480, sy: 280, r: 13, hp: 10, vol: 0, volT: 1, t: 99, mult: 1 });
emballer(P, a); await pause(300); await viser(480, 465); await p.keyboard.press('KeyQ'); await pause(400); await photo('14_nid');
await p.mouse.down(); await pause(1800); await p.mouse.up(); verifier(!a.cocon && !P.oeufs.length, 'il casse l\'œuf et ouvre le cocon');
await p.keyboard.press('Escape'); await p.click('#m-quitter'); await pause(300);
s = await profil(); verifier(s.perso === 'paladin' && s.choix.length === 1 && s.persos.mage.choix.length === 1, 'progressions séparées après la partie');
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
