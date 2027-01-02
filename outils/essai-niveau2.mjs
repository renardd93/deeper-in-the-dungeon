// Visite guidée du niveau 2 dans Chrome headless : la crypte, la marée, les noyés, puis chaque attaque de l'Engloutisseuse,
// avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO, ETAPES (ex. « 05,06 »),
// PARTIES (« abc » par défaut ; a : crypte et noyés, b : attaques, c : plongée, furie et fin — on peut les lancer en parallèle).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';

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
const voulues = process.env.ETAPES?.split(','), partie = l => (process.env.PARTIES || 'abc').includes(l);
const photo = async nom => { if (voulues && !voulues.includes(nom.slice(0, 2))) return; await p.screenshot({ path: `${DOSSIER}/n2_${nom}.png` }); console.log('capture', nom); };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 2 })), process.env.PERSO || 'archer');
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1500); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0];
const soigner = setInterval(() => { j.hp = j.st.pvMax; }, 20);      // le joueur ne meurt pas pendant la visite
if (partie('a')) { await pause(1500); await photo('01_crypte'); await pause(3500); await photo('02_debut'); P.boss = null; P.phase = 'entree'; P.attenteBoss = 1e9; }      // les noyés seuls d'abord

// Marée haute, puis un noyé qui agrippe
const maree = (n, st = n > 0.5 ? 'haut' : 'bas') => { P.eau.n = n; P.eau.st = st; P.eau.t = 99; };
const place = (x, y) => { Object.assign(j, { x, y, imm: 0, repit: 0, encre: 0, prise: null, inv: 0 }); P.mobs = []; P.tentacules = []; P.encres = []; };
if (partie('a')) {
P.eau.st = 'monte'; await pause(1300); await photo('03_eau_monte'); await pause(2200); maree(1); await photo('04_maree_haute');
P.aSpawner = 0; place(330, 330); const n = P.ajouterMob('noye', 385, 330); n.cd = 0;
while (!n.geste) await pause(5); await pause(250); await photo('05_noye_bras');
await pause(700); await photo('06_agrippe'); n.hp = 0; await pause(350); await photo('07_noye_mort');
}

place(480, 330); maree(0); P.aSpawner = 0; P.attenteBoss = 0;
while (!P.boss) await pause(30);
await pause(1000); await photo('08_surgit'); await pause(900); await photo('09_guette');
const b = P.boss;
// Lance une attaque par le chemin normal du jeu
const attaque = (nom, x, y, fosse = 0) => { place(x, y); const f = P.arene.fosses[fosse]; Object.assign(b, { x: f.x, y: f.y, fosse, z: 0, sac: [nom], derniere: '', cible: j.id, st: 'guette', tm: 0.01, td: 0.01, suite: 0 }); };
const repos = () => { b.st = 'guette'; b.tm = b.td = 99; };
if (partie('b')) {
attaque('frappe', 470, 330); await pause(500); await photo('10_frappe_leve'); await pause(350); await photo('11_frappe_verrou'); await pause(420); repos(); await photo('12_frappe_pose');
maree(1); attaque('frappe', 330, 360); await pause(550); await photo('13_frappe_eau'); await pause(800); repos(); await photo('14_frappe_eau_pose');
maree(0); attaque('balaye', 480, 250); await pause(600); await photo('15_balaye_arme'); await pause(500); await photo('16_balaye'); await pause(400); await photo('17_balaye'); repos();
await pause(1200); maree(1); attaque('etreinte', 350, 300); await pause(700); await photo('18_remous'); await pause(700); repos(); await photo('19_etreinte'); await pause(900); await photo('20_etreinte');
await p.keyboard.press('Space'); await pause(100); P.tentacules.forEach(T => { T.hp = 1; }); await pause(200);
maree(0); attaque('encre', 480, 320); await pause(450); await photo('21_encre_gonfle'); await pause(320); await photo('22_encre'); await pause(500); repos(); await photo('23_aveugle');
}
if (partie('c')) {
attaque('plonge', 560, 330); await pause(450); await photo('24_plonge'); while (b.st !== 'sous') await pause(5); await pause(900); Object.assign(j, { x: b.x < 480 ? 350 : 610, y: 398 }); await pause(250); await photo('25_bouillonne'); while (b.st === 'sous') await pause(5); await pause(280); await photo('26_surgit'); await pause(500); await photo('27_surgie'); repos();
maree(1); attaque('frappe', 480, 340); b.hp = b.max * 0.49; b.st = 'rec'; b.tm = 0.5; await pause(1000); await photo('28_furie_cri'); await pause(3200); await photo('29_furie'); await pause(2500); await photo('30_furie');
place(480, 300); b.st = 'guette'; b.tm = 9; b.z = 0; P.tuerBoss(); await pause(1300); await photo('31_mort'); await pause(1500); await photo('32_victoire');
}
clearInterval(soigner);
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur de page');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
