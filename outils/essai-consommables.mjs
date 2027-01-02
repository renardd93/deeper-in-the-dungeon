// Visite guidée des consommables dans un navigateur sans fenêtre : chaque objet servi par sa touche, une capture par étape
// (dossier CAPTURES) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';
import { lancerTrait } from '../server/gladiateurs.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
let erreurs = 0;
const verifier = (ok, quoi) => { console.log(ok ? 'ok' : 'ÉCHEC', quoi); if (!ok) erreurs++; };
const pause = ms => new Promise(r => setTimeout(r, ms));
const p = await nav.newPage(); await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: Number(process.env.ZOOM) || 1 });
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message); });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text()); } });
const photo = async (nom, clip) => { await p.screenshot({ path: `${DOSSIER}/o_${nom}.png`, clip }); console.log('capture', nom); };
const viser = async (x, y) => { const c = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(c.x, c.y); await pause(80); };
const aide = () => p.$eval('#aide-jeu', e => e.textContent);
const cases = () => p.$$eval('#inventaire .slot', l => l.map(d => [d.querySelector('kbd').textContent, d.className.replace('slot cons', '').trim()]));
const pres = { x: 330, y: 130, width: 620, height: 420 };

// Un mage et un bot archer, dans la première salle, sans monstre
const choix = ['parchemin_diablotin', 'potion_hate', 'luciole', 'sablier_fele', 'miroir_poche', 'fleche_grappin', 'hydromel_enrage', 'banniere_sacree'];
await p.goto(`http://localhost:${srv.port}/`);
await p.evaluate(choix => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Merlin', perso: 'mage', choix, pouvoirs: [], niveau: 9, episode: 1, persos: {} })), choix);
await p.reload(); await p.waitForSelector('#creer'); await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-bot'); await pause(300); await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai'), a = [...P.joueurs.values()].find(o => o !== j);
a.bot = false; j.lv.choix = ['parchemin_diablotin', 'luciole', 'miroir_poche', 'sablier_fele']; await pause(400); await photo('00_choix');
j.lv.fait = a.lv.fait = true; j.profil.choix = choix; P.recalculer(j);
await p.waitForFunction(() => document.getElementById('niveau').hidden);
P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9;
let soin = true; const soigner = setInterval(() => { if (soin) j.hp = j.st.pvMax; a.hp = a.etat === 'ok' ? a.st.pvMax : 0; a.saigne = 20; j.res = j.st.ressourceMax; }, 20);
const placer = (perso = 'mage') => { soin = true; j.profil.perso = perso; P.recalculer(j); j.conso.clear(); j.miroir = null; Object.assign(j, { x: 470, y: 290, roll: 0, kx: 0, ky: 0, inv: 0, etat: 'ok', hp: j.st.pvMax }); Object.assign(a, { x: 330, y: 360, kx: 0, ky: 0, etat: 'ok' }); P.mobs = []; P.fleches = []; P.zones = []; P.familiers = []; };
const poser = (...l) => { for (const [x, y] of l) { const m = P.ajouterMob('squelette', x, y); m.hp = m.max = 1000; m.cd = 1e9; } };
await p.addStyleTag({ content: '.grand { display: none !important; }' });
placer(); await p.mouse.move(850, 390); await pause(3600); await photo('01_inventaire', { x: 0, y: 520, width: 1280, height: 200 });
verifier(JSON.stringify((await cases())[2]) === '["Auto","auto"]', 'la luciole est marquée « Auto »');

// Diablotin
poser([640, 290], [620, 250]); await p.keyboard.press('Digit1'); await pause(140); await photo('02_diablotin_apparait', pres); await pause(700); await photo('03_diablotin_tire'); await pause(120); await photo('03_diablotin_tire_2');
await pause(1200); verifier(P.mobs.some(m => m.hp < 1000), 'le diablotin touche'); verifier((await cases())[0][1] === 'vide', 'parchemin servi');
P.familiers[0].hp = 0; await pause(160); await photo('04_diablotin_meurt');
// Hâte
placer(); await pause(200); await p.keyboard.press('Digit2'); await p.keyboard.down('KeyD'); await pause(700); await photo('05_hate', pres); const x0 = j.x; await pause(300); verifier(j.x - x0 > 60, `il court : ${Math.round((j.x - x0) / 0.3)} px/s`); await p.keyboard.up('KeyD');
// Sablier : il revient où il était
await pause(150); placer(); await pause(4200); const la = { x: j.x, y: j.y }; Object.assign(j, { x: 680, y: 400 }); soin = false; j.hp = 20; await pause(300); await p.keyboard.press('Digit4'); await pause(110); await photo('06_sablier'); await pause(200);
verifier(Math.hypot(j.x - la.x, j.y - la.y) < 5 && j.hp > 60, 'le sablier rend la place et les PV'); const vu = await p.evaluate(() => window.__jeu.etat.pred.x); verifier(Math.abs(vu - j.x) < 3, 'l\'écran suit le retour');
// Luciole
j.inv = 0; P.blesserJoueur(j, 1e4, 0, 0); await pause(900); await photo('07_luciole', pres); verifier(/luciole/.test(await aide()), await aide()); await pause(1150); await photo('08_luciole_releve', pres); verifier(j.etat === 'ok', 'il s\'est relevé');
// Miroir
placer(); await pause(200); await p.keyboard.press('Digit5'); await pause(200); verifier(JSON.stringify((await cases())[4]) === '["Prêt","arme"]', 'le miroir est armé'); await photo('09_miroir_arme', { x: 0, y: 520, width: 1280, height: 200 });
poser([700, 290]); const m = P.mobs[0]; lancerTrait(P, 'filet', m, Math.PI, 20, { vitesse: 360, portee: 400, rayon: 14, degats: 4 }, 1); for (let i = 0; i < 60 && !P.renvoyes.length; i++) await pause(15); await pause(150); await photo('10_miroir_renvoie', pres); await pause(600); verifier(m.hp < 1000 && j.hp === j.st.pvMax, 'le projectile revient sur son tireur');
// Grappin
placer('archer'); await pause(700); await viser(720, 330); await p.keyboard.press('Digit6'); await pause(130); await photo('11_grappin'); await pause(500); verifier(Math.hypot(j.x - 720, j.y - 330) < 12, `grappin : arrivé en ${Math.round(j.x)}, ${Math.round(j.y)}`);
placer('archer'); Object.assign(a, { x: 640, y: 330, inv: 0 }); P.blesserJoueur(a, 1e4, 0, 0); await pause(400); console.log('aide :', await aide()); await viser(640, 330); await p.keyboard.press('Digit6'); await pause(160); await photo('12_grappin_allie', pres); await pause(600); verifier(Math.hypot(a.x - j.x, a.y - j.y) < 45, 'l\'allié est ramené');
// Hydromel
placer('barbare'); await pause(700); await p.keyboard.press('Digit7'); await pause(200); soin = false; j.inv = 0; P.blesserJoueur(j, 1e4, 0, 0); await pause(120); await photo('13_hydromel', pres); verifier(j.etat === 'ok' && j.hp >= 1, 'il tient à 1 PV'); j.increvable.t = 0.05; await pause(450); await photo('14_etourdi', pres); verifier(/tourdi/.test(await aide()), await aide());
// Bannière
placer('paladin'); await pause(700); await p.keyboard.press('Digit8'); await pause(900); await photo('15_banniere'); Object.assign(j, { x: 540, y: 330 }); await pause(500); await photo('15_banniere_pres', pres); verifier(P.zones.some(z => z.k === 'd'), 'la bannière est plantée');
clearInterval(soigner);
console.log(erreurs ? `${erreurs} problème(s)` : 'Tout va bien'); await nav.close(); srv.fermer?.(); process.exit(erreurs ? 1 : 0);
