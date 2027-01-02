// Visite guidée du mage dans un navigateur sans fenêtre : choix du personnage, chaque geste et chaque pouvoir, avec un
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
const p = await page(nav, 'mage');
const photo = async (nom, clip) => { await p.screenshot({ path: `${DOSSIER}/m_${nom}.png`, clip }); console.log('capture', nom); };
const url = `http://localhost:${srv.port}/`;

const viser = async (x, y) => { const c = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(c.x, c.y); await pause(80); };
const profil = () => p.evaluate(() => JSON.parse(localStorage.getItem('deeper-profil')));

// ---------- accueil, salon, récompenses ----------
await p.goto(url);
await p.evaluate(() => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Merlin', perso: 'barbare', choix: ['hache_lourde'], pouvoirs: [], niveau: 2, episode: 2, persos: { archer: { choix: ['arc_long'], pouvoirs: [], niveau: 2, episode: 1 } } })));
await p.reload(); await p.waitForSelector('#persos button');
await p.click('#persos [data-perso=mage]'); await photo('01_accueil');
let s = await profil();
verifier(s.perso === 'mage' && s.choix.length === 0 && s.persos.barbare.choix.length === 1 && s.persos.archer.choix.length === 1, 'le mage commence à zéro, les autres gardent leur progression');
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
const q = await page(await nav.createBrowserContext(), 'archer');
await q.goto(await p.$eval('#s-lien', e => e.value)); await q.type('#nom', 'Robin'); await q.click('#rejoindre');
await q.waitForFunction(() => !document.getElementById('salon').hidden); await q.click('#s-pret');
await p.waitForFunction(() => !document.getElementById('s-lancer').disabled); await p.bringToFront(); await photo('02_salon');
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai'), a = [...P.joueurs.values()].find(o => o !== j);
j.lv.choix = ['fiole_endurance', 't_endurant', 'p_meteore', 't_ether']; await pause(500); await photo('03_niveau');
verifier(await p.$eval('#n-choix', e => /mana/i.test(e.textContent) && !/endurance/i.test(e.textContent)), 'les récompenses parlent de mana');
P.choisir(j.id, 'fiole_endurance'); P.choisir(a.id, a.lv.choix[0]);
await p.waitForFunction(() => document.getElementById('niveau').hidden);
j.profil.pouvoirs = ['boule_de_feu', 'nova_de_givre', 'chaine_eclairs', 'meteore']; P.recalculer(j);
P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;

// ---------- gestes et pouvoirs ----------
let soin = true;
const soigner = setInterval(() => { if (soin) for (const o of [j, a]) { o.hp = o.st.pvMax; o.res = o.st.ressourceMax; } }, 20);
const placer = () => { Object.assign(j, { x: 470, y: 300, roll: 0, kx: 0, ky: 0, inv: 0 }); Object.assign(a, { x: 390, y: 380, kx: 0, ky: 0 }); j.cds.fill(0); P.mobs = []; P.fleches = []; };
const pres = { x: 420, y: 170, width: 460, height: 340 };
const poser = (...l) => { for (const [x, y] of l) { const m = P.ajouterMob('squelette', x, y); m.hp = m.max = 1000; m.cd = 1e9; } };
placer(); await p.mouse.move(850, 390); await pause(4500); await photo('04_repos', pres); await photo('04_ensemble');
await p.keyboard.down('KeyD'); await pause(330); await photo('05_marche', pres); await pause(200); await photo('05_marche_2', pres); await p.keyboard.up('KeyD');
await p.keyboard.down('KeyS'); await pause(330); await photo('05_marche_3', pres); await p.keyboard.up('KeyS');
placer(); poser([640, 300]); await pause(400); await viser(640, 300);
await p.mouse.down(); await pause(90); await photo('06_tir_1', pres); await pause(60); await photo('06_tir_2'); await pause(700); await photo('06_tir_3'); await p.mouse.up();
await pause(500); verifier(P.mobs[0].hp < 1000 && P.mobs[0].feu, 'le projectile touche et enflamme'); await photo('06_brulure');

placer(); await pause(400); const x0 = j.x;
await p.keyboard.down('KeyD'); await p.keyboard.press('Space'); await pause(50); await photo('07_teleportation'); await pause(60); await photo('07_teleportation_2'); await p.keyboard.up('KeyD'); await pause(500);
verifier(j.x - x0 > 140, `il se téléporte de ${Math.round(j.x - x0)} px`);
placer(); poser([640, 300], [670, 330], [640, 350]); await pause(400); await viser(640, 300);
await p.keyboard.press('KeyQ'); await pause(130); await photo('08_boule'); for (let i = 0; i < 80 && P.mobs[0].hp === 1000; i++) await pause(10); await pause(110); await photo('08_boule_explosion');
verifier(P.mobs.filter(m => m.hp < 1000).length >= 2, 'la boule de feu touche plusieurs ennemis');
await pause(400); placer(); poser([520, 280], [430, 330], [480, 240]); await pause(500);
await p.keyboard.press('KeyE'); await pause(120); await photo('09_nova'); await pause(300); await photo('09_nova_2');
verifier(P.mobs.every(m => m.lent > 0), 'la nova ralentit tout autour');
await pause(400); placer(); poser([620, 300], [700, 250], [760, 320], [680, 390], [590, 420]); await pause(500); await viser(620, 300);
await p.keyboard.press('KeyR'); await pause(60); await photo('10_eclairs'); await pause(500);
verifier(P.mobs.every(m => m.hp < 1000), 'la foudre saute sur les cinq');
placer(); poser([640, 340], [660, 300]); await pause(500); await viser(650, 320);
await p.keyboard.press('KeyC'); await pause(250); await photo('11_meteore'); await pause(300); await photo('11_meteore_2'); await pause(480); await photo('11_meteore_impact'); await pause(800);
verifier(P.mobs.some(m => m.hp < 1000), 'le météore s\'écrase');

// La mana descend vraiment, et la téléportation est prédite sans retour en arrière
placer(); soin = false; await pause(300); const res = j.res;
await p.evaluate(() => { const f = window.__sauts = []; const t = () => { const d = window.__jeu.etat.pred; if (d) f.push(d.x); if (f.length < 400) requestAnimationFrame(t); }; t(); });
await p.keyboard.down('KeyD'); for (let i = 0; i < 3; i++) { await p.keyboard.press('Space'); await pause(420); } await p.keyboard.up('KeyD');
await photo('12_mana');
verifier(Math.abs(res - j.res) >= 60, `mana : ${Math.round(res)} → ${Math.round(j.res)}`);
const recul = await p.evaluate(() => { const f = window.__sauts; let pire = 0; for (let i = 1; i < f.length; i++) pire = Math.min(pire, f[i] - f[i - 1]); return pire; });
verifier(recul > -8, `pas de retour en arrière à l'écran (${recul.toFixed(1)} px)`);
soin = true; await q.bringToFront(); placer(); await pause(500);
await q.screenshot({ path: `${DOSSIER}/m_13_vu_par_archer.png` });
await p.bringToFront(); placer(); await pause(300); soin = false; j.inv = 0; P.blesserJoueur(j, 1e4, 500, 300); await pause(500); await photo('14_chute', pres); await pause(1200); await photo('14_a_terre', pres);
j.etat = 'ok'; soin = true;

// ---------- le nid ----------
P.tuerBoss = () => {}; P.episode = 4; P.boss = null; placer(); Object.assign(j, { x: 420, y: 460 }); Object.assign(a, { x: 560, y: 470 }); await pause(1800);
for (const [x, y] of [[520, 430], [645, 465], [500, 380]]) P.oeufs.push({ id: P.nid++, x, y, sx: 480, sy: 280, r: 13, hp: 10, vol: 0, volT: 1, t: 99, mult: 1 });
emballer(P, a); await pause(400); await viser(520, 430); await photo('15_nid');
await p.keyboard.press('KeyR'); await pause(60); await photo('15_nid_eclairs'); await pause(400); verifier(P.oeufs.length === 0, 'les éclairs cassent les œufs');
await viser(560, 470); await p.mouse.down(); await pause(2500); await p.mouse.up(); verifier(!a.cocon, 'le feu ouvre le cocon');
P.mobs = []; for (const [x, y] of [[560, 420], [600, 460]]) { const m = P.ajouterMob('araignee', x, y); m.hp = 900; m.cd = 1e9; } j.imm = 1.5; j.cds.fill(0); await pause(300); const xi = j.x;
await p.keyboard.press('Space'); await pause(200); verifier(Math.abs(j.x - xi) < 1, 'englué, il ne peut pas se téléporter'); await photo('16_englue');
clearInterval(soigner);
await p.keyboard.press('Escape'); await p.click('#m-quitter'); await pause(300);
s = await profil(); verifier(s.perso === 'mage' && s.choix.length === 1 && s.persos.barbare.choix.length === 1, 'progressions séparées après la partie');
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
