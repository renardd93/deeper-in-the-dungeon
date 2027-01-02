// Visite guidée du niveau 3 dans Chrome headless : l'amphithéâtre, les trois gladiateurs, puis chaque attaque du centaure,
// avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO, ETAPES (ex. « 05,06 »),
// PARTIES (« abcdef » par défaut ; a : arène et gladiateurs, b : galop et double hache, c : arc, ruée, tour de la piste et fin, d : ruade, lasso, nuage de sable, hache lancée et phase 2, e : colonnes brisées, gladiateurs complices et attaques combinées, f : furie — on peut les lancer en parallèle).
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
let factice = false;      // allié ajouté côté serveur seulement : le salon ne lui a pas donné de couleur
p.on('console', m => { if (factice && m.text().includes("'color' parameter")) return; if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text()); } });
const pause = ms => new Promise(r => setTimeout(r, ms));
const voulues = process.env.ETAPES?.split(','), partie = l => (process.env.PARTIES || 'abcdef').includes(l);
const photo = async nom => { if (voulues && !voulues.includes(nom.slice(0, 2))) return; await p.screenshot({ path: `${DOSSIER}/n3_${nom}.png` }); console.log('capture', nom); };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 3 })), process.env.PERSO || 'archer');
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1500); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0];
const soigner = setInterval(() => { j.hp = j.st.pvMax; }, 20);      // le joueur ne meurt pas pendant la visite
if (partie('a')) { await pause(1500); await photo('01_arene'); await pause(3500); await photo('02_debut'); }
if (partie('a')) { P.boss = null; P.phase = 'entree'; P.attenteBoss = 1e9; }      // gladiateurs seuls d'abord

const place = (x, y) => { Object.assign(j, { x, y, kx: 0, ky: 0, imm: 0, repit: 0, inv: 0 }); P.mobs = []; P.traits = []; P.aSpawner = 0; };
const viser = async (x, y) => { const q = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(q.x, q.y); };
if (partie('a')) {
for (const [i, k] of ['retiaire', 'hoplomaque', 'mirmillon'].entries()) {
  place(480, 330); await pause(250); const m = P.ajouterMob(k, 570, 330); if (m.g) m.g.filet = 9; await viser(570, 330); await pause(700); await photo(`0${i * 2 + 3}_${k}`);
  while (!(m.geste > 0) || m.geste > 0.2) await pause(3); await photo(`0${i * 2 + 4}_${k}_coup`); await pause(150); await photo(`0${i * 2 + 4}b_${k}_porte`);
}
place(440, 330); const r = P.ajouterMob('retiaire', 610, 330); await pause(300); r.g.filet = 0; r.cd = 0;
while (!(r.geste > 0)) { r.cd = 0; await pause(3); } await pause(330); await photo('09_filet_prepare'); while (!P.traits.length) await pause(3); await pause(130); await photo('10_filet_vole'); while (!(j.imm > 0)) { j.inv = 0; await pause(3); } await pause(260); await photo('11_pris_au_filet');
r.hp = 0; await pause(420); await photo('12_retiaire_mort');
}

place(480, 420);
P.attenteBoss = 0;
while (!P.boss) await pause(30);
await pause(500); await photo('13_entree'); await pause(500); await photo('14_entree');
const b = P.boss;
const libre = async () => { place(480, 430); Object.assign(b, { st: 'galop', tm: 99, td: 99, x: 480, y: 160, face: 0 }); await pause(250); };
const attaque = async (nom, x, y, bx = 480, by = 200) => { place(x, y); Object.assign(b, { x: bx, y: by, face: Math.atan2(y - by, x - bx), st: 'galop', tm: 0.01, td: 0.01, suite: 1, sac: [nom], derniere: '', cible: j.id }); };
if (partie('b')) {
await libre(); for (const n of ['15', '16', '17']) { await photo(n + '_galop'); await pause(170); }
await attaque('hache', 480, 380); await pause(420); await photo('18_hache_sort'); await pause(330); await photo('19_hache_prete'); while (b.st !== 'tournoie') await pause(3); for (const n of ['20', '21', '22']) { await pause(180); await photo(n + '_tournoie'); }
while (b.st !== 'trot') await pause(5); await pause(500); await photo('23_souffle'); await pause(180); await photo('24_souffle');
}
if (partie('d')) {
const quand = async f => { while (!f()) await pause(3); };
// Ruade : le joueur reste collé derrière lui
await libre(); Object.assign(b, { st: 'trot', tm: 99, td: 99, ruadeCd: 0 }); const suivre = setInterval(() => { Object.assign(j, { x: b.x - Math.cos(b.face) * 66, y: b.y - Math.sin(b.face) * 66 }); }, 8);
await quand(() => b.ruade > 0); await pause(260); await photo('41_ruade_annonce'); await quand(() => !(b.ruade > 0)); clearInterval(suivre); await pause(130); await photo('42_ruade'); await pause(160); await photo('43_ruade_projete');
// Lasso, seul puis avec un allié au bout de la corde
await attaque('lasso', 480, 430); await pause(620); await photo('44_moulinet'); await quand(() => P.traits.length); await pause(120); await photo('45_lasso_vole'); await quand(() => j.prise); await pause(500); await photo('46_traine'); await pause(900); await photo('47_traine');
factice = true; P.ajouterJoueur('allie', 'Allié', { perso: 'mage', niveau: 1, choix: [] }); const a2 = P.joueurs.get('allie'); a2.lv = { fait: true }; P.placer(a2, 1); a2.etat = 'ok'; a2.hp = a2.st.pvMax; const tenir = setInterval(() => { a2.hp = a2.st.pvMax; }, 20);
await quand(() => !j.prise); await attaque('lasso', 300, 480); Object.assign(a2, { x: 520, y: 400, repit: 0 }); b.cible = 'allie'; while (!a2.prise) { b.cible = 'allie'; await pause(3); } await pause(700); await photo('48_allie_traine');
clearInterval(tenir); P.retirerJoueur('allie');
await attaque('sable', 480, 330); await pause(900); await photo('49_nuage'); await pause(900); await photo('50_nuage'); await quand(() => b.st === 'tir' && b.vr); await pause(140); await photo('51_eclat'); await quand(() => P.traits.length); await pause(60); await photo('52_fleche_voilee'); await pause(170); await photo('53_fleche_sort');
await attaque('jet', 480, 400); P.nuages = []; await pause(620); await photo('54_hache_armee'); await quand(() => P.traits.length); await pause(170); await photo('55_hache_vole'); await quand(() => P.traits[0]?.retour); await pause(330); await photo('56_hache_revient'); await quand(() => b.st === 'trot'); await photo('57_rattrapee');
await libre(); b.hp = b.max * 0.5; await quand(() => b.st === 'cri'); await pause(450); await photo('58_phase2'); await pause(700); await photo('59_phase2'); P.spawnT = 99; await attaque('ruee', 700, 280, 250, 280); await quand(() => b.st === 'tir'); await pause(420); await photo('60_combo'); await quand(() => b.st === 'elan' && b.vr); await photo('61_phase2_couloir'); await attaque('hache', 480, 300); await pause(500); await photo('62_phase2_hache');
}
if (partie('c')) {
await attaque('arc', 480, 430); await pause(550); await photo('25_arc'); while (b.st !== 'tir') await pause(3); await pause(200); await photo('26_vise'); await pause(230); await photo('27_vise'); while (!P.traits.length) await pause(3); await pause(110); await photo('28_fleche'); await pause(300); await photo('29_tir');
await attaque('ruee', 700, 280, 250, 280); await pause(400); await photo('30_elan'); while (!b.vr) await pause(3); await pause(150); await photo('31_elan_verrou'); while (b.st !== 'ruee') await pause(3); await pause(120); await photo('32_ruee'); await pause(160); await photo('33_ruee');
// La salle, d'un bord à l'autre
b.st = 'galop'; b.tm = 99; for (const [n, x, y] of [['34_nord', 480, 10], ['35_ouest', 80, 280], ['36_sud', 480, 580], ['37_est', 880, 280]]) { place(x, y); await pause(1500); await photo(n); }
place(480, 400); b.x = 480; b.y = 280; await pause(100); P.tuerBoss(); await pause(700); await photo('38_mort'); await pause(900); await photo('39_mort'); await pause(1500); await photo('40_victoire');
}
if (partie('e')) {
const quand = async f => { while (!f()) await pause(3); };
P.spawnT = 1e9;
// Une ruée puis la hache brisent des colonnes
await attaque('ruee', 325, 480, 325, 230); Object.assign(b, { st: 'elan', ruees: 1, premiere: false, tm: 0.8, td: 0.8, recule: false, face: Math.PI / 2 }); await quand(() => b.vr); await pause(120); await photo('62_couloir_colonne');
await quand(() => P.brisees); await pause(150); await photo('63_colonne_tombe'); await pause(170); await photo('64_colonne_tombe'); await pause(900); await photo('65_gravats');
await libre(); await attaque('ruee', 200, 185, 560, 185); Object.assign(b, { st: 'elan', ruees: 1, premiere: false, tm: 0.8, td: 0.8, recule: false, face: Math.PI }); await quand(() => P.brisees & 1); await pause(200); await photo('66_colonne_nord'); await pause(130); await photo('67_colonne_nord'); await pause(180); await photo('68_colonne_nord'); await pause(1100); await photo('69_gravats_nord');
// Complices : le filet avant la ruée, puis le bouclier pendant qu'il souffle
await libre(); let m = P.ajouterMob('retiaire', 640, 440); m.cd = 9; await pause(250); await attaque('ruee', 480, 420, 420, 150); P.mobs = [m]; await quand(() => b.signal || b.st === 'elan'); await pause(200); await photo('70_signal'); await quand(() => P.traits.length); await pause(180); await photo('71_filet_et_ruee'); await quand(() => b.vr); await pause(120); await photo('72_pris_couloir');
await libre(); m = P.ajouterMob('mirmillon', 590, 300); m.hp = 1e5; m.cd = 9; await pause(250); Object.assign(b, { st: 'tournoie', tm: 0.01, td: 1, suite: 1, x: 480, y: 250, face: 0 }); Object.assign(j, { x: 480, y: 400 }); await viser(500, 230); await p.mouse.down(); await pause(520); await photo('73_garde'); await quand(() => P.ev.some(e => e.k === 'bloque') || b.st !== 'trot'); await pause(160); await photo('74_bloque'); await p.mouse.up();
// Attaques combinées
await libre(); P.alea = () => 0.6; await attaque('jet', 480, 420, 480, 130); await quand(() => b.st === 'elan' && b.vr); await pause(110); await photo('75_hache_et_ruee'); await quand(() => b.st === 'ruee'); await pause(120); await photo('76_hache_et_ruee');
await libre(); P.alea = () => 0.4; await attaque('jet', 480, 420, 480, 130); await quand(() => b.st === 'moulinet'); await pause(380); await photo('77_hache_et_lasso'); await quand(() => P.traits.some(a => a.k === 'lasso')); await pause(100); await photo('78_hache_et_lasso');
P.alea = Math.random;
// Un nouvel épisode relève les colonnes
P.debutEpisode(); P.aSpawner = 0; P.spawnT = 1e9; await pause(700); await photo('79_relevees');
}
if (partie('f')) {      // la furie : son début, puis ce qu'on voit pendant le reste du combat
const quand = async f => { while (!f()) await pause(3); };
P.debutEpisode(); P.aSpawner = 0; P.spawnT = 1e9; P.attenteBoss = 0; await quand(() => P.boss); const b = P.boss; await quand(() => b.st !== 'entree'); await pause(1100);
place(480, 430); Object.assign(b, { st: 'galop', tm: 99, td: 99, x: 480, y: 230, face: 0 }); await pause(300); await photo('80_avant_furie');
b.hp = b.max * 0.5; await quand(() => b.st === 'cri'); await pause(130); await photo('81_furie'); await pause(300); await photo('82_furie'); await pause(500); await photo('83_furie'); await quand(() => b.st !== 'cri');
Object.assign(b, { st: 'galop', tm: 99, td: 99 }); await pause(600); await photo('84_furie_galop');
for (const [n, k, etat] of [['85_furie_hache', 'hache', 'tournoie'], ['86_furie_arc', 'arc', 'tir'], ['87_furie_ruee', 'ruee', 'elan']]) { Object.assign(j, { x: 480, y: 430 }); P.mobs = []; Object.assign(b, { x: 480, y: 230, face: Math.PI / 2, st: 'galop', tm: 0.01, td: 0.01, suite: 1, sac: [k], derniere: '', cible: j.id }); await quand(() => b.st === etat); await pause(320); await photo(n); }
b.hp = 0; P.tuerBoss(); await pause(1100); await photo('88_furie_mort');
}
clearInterval(soigner);
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur de page');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
