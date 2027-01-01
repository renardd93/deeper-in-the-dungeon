// Visite guidée du niveau 8 dans un navigateur headless : la salle, puis chaque attaque du Mangeur d'astres, avec une capture par étape
// (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page et des images lentes.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO,
// PARTIES (« abcdefg » par défaut ; a : arrivée et planètes, b : lancer, constellation, marée, c : quatre mains, pluie, gueule, d : ceinture, alignement, comètes, e : supernova et fin, f : renvoi et charge du paladin, g : trou noir)
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';
import { semer } from '../server/astres.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
const p = await nav.newPage(); await p.setViewport({ width: Number(process.env.LARGEUR || 1280), height: Number(process.env.HAUTEUR || 720) });
let erreurs = 0;
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message, (e.stack || '').split('\n').slice(1, 3).join(' ')); });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text().slice(0, 900)); } });
const pause = ms => new Promise(r => setTimeout(r, ms)), partie = l => (process.env.PARTIES || 'abcdefg').includes(l);
const photo = async nom => { await p.screenshot({ path: `${DOSSIER}/n8_${nom}.png` }); console.log('capture', nom); };
const quand = async (f, max = 12000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > max) throw new Error(`attente trop longue (boss : ${P.boss?.st}, ${P.boss?.planetes.length} planètes, phase ${P.phase}) : ${f}`); await pause(3); } };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 8 })), process.env.PERSO || 'paladin');
await p.evaluateOnNewDocument(() => { window.__lentes = []; let a = 0; const f = t => { if (a && t - a > 50) { const b = window.__jeu?.etat.dernier?.b; window.__lentes.push(Math.round(t - a) + ' ms ' + (b ? b.st : '-')); } a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(800); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0];
const soigner = setInterval(() => { if (j.etat === 'ok') j.hp = j.st.pvMax; }, 20);
const place = (x, y) => Object.assign(j, { x, y, kx: 0, ky: 0 });
const viser = async (x, y) => { const v = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(v.x, v.y); };
await quand(() => P.boss, 20000); const b = P.boss;
const attaque = nom => { b.sac = [nom]; b.derniere = ''; if (b.st !== 'veille') Object.assign(b, { st: 'veille', td: 0.1 }); b.tm = 0.05; };
const repos = () => Object.assign(b, { st: 'veille', tm: 1e3, td: 1e3, hp: Math.max(b.hp, b.max * 0.8) });

if (partie('a')) {
  await pause(700); await photo('01_entree'); await pause(1300); await photo('02_entree'); await quand(() => b.planetes.length); await pause(350); await photo('03_pose'); place(480, 470);
  await quand(() => b.planetes.length >= 2); repos(); await pause(2500); await photo('04_planetes'); await pause(1500); await photo('05_planetes'); place(700, 330); await pause(1500); await photo('06_est'); place(300, 120); await pause(1500); await photo('07_nord_ouest');
}
await quand(() => b.st !== 'entree'); P.mobs.length && await pause(10);
const planetes = async n => { b.nu = 0; await quand(() => { if (!b.planetes.length && !['pose', 'rec'].includes(b.st)) { b.aPoser = []; Object.assign(b, { st: 'rec', tm: 0, td: 1 }); } for (const q of b.planetes) q.hp = q.max; return b.planetes.filter(q => q.st === 'tourne').length >= n; }, 15000); };
if (partie('b')) {
  await planetes(2); place(520, 480); attaque('lancer'); await quand(() => b.st === 'vise'); await pause(700); await photo('10_vise'); await quand(() => b.planetes.some(q => q.st === 'lance')); await pause(350); await photo('11_lance'); await pause(600); await photo('12_rebond'); await quand(() => b.planetes.some(q => q.st === 'felee'), 9000).catch(() => {}); await pause(400); await photo('13_felee');
  attaque('figure'); await quand(() => b.figure?.st === 'trace'); await pause(900); await photo('14_trace'); await quand(() => b.figure?.st === 'brule'); await pause(200); await photo('15_brule'); await pause(900);
  attaque('maree'); await quand(() => b.st === 'maree'); await pause(1300); await photo('16_maree'); await quand(() => b.st === 'retient'); await pause(400); await photo('17_gele'); await quand(() => b.st === 'reflue'); await pause(600); await photo('18_reflue');
}
if (partie('c')) {
  place(620, 450); attaque('mains'); await quand(() => b.st === 'leve'); await pause(400); await photo('20_leve'); await quand(() => b.st === 'mains'); for (let i = 0; i < 12; i++) { place(620 - i * 18, 450 + i * 4); await pause(120); } await photo('21_mains');
  attaque('pluie'); await quand(() => b.st === 'pluie'); await pause(1500); await photo('22_pluie'); await pause(900); await photo('23_pluie');
  place(560, 420); attaque('gueule'); await quand(() => b.st === 'inspire'); await pause(600); await photo('24_inspire'); await quand(() => b.st === 'gueule'); await pause(1200); await photo('25_gueule'); await quand(() => b.st === 'mord'); await pause(500); await photo('26_mord'); await quand(() => b.st !== 'mord'); await pause(80); await photo('27_mordu');
}
if (partie('d')) {
  place(480, 480); attaque('ceinture'); await quand(() => b.st === 'invoque'); await pause(1600); await photo('30_ceinture'); repos(); await pause(1800); await photo('31_ceinture'); b.ceinture = null;
  for (let i = 0; i < 2; i++) P.ajouterMob('comete', 480 + (i ? 500 : -500), 300); await pause(3500); await photo('32_cometes'); await quand(() => P.mobs.some(m => m.geste > 0), 9000).catch(() => {}); await pause(450); await photo('33_comete_charge'); for (const m of P.mobs) m.hp = 0; await pause(200); await photo('34_comete_morte');
  await planetes(1); b.furie = 1; b.sac = []; attaque('aligne'); await quand(() => b.st === 'aligne'); await pause(1500); await photo('35_aligne'); await quand(() => b.st === 'rayon'); await pause(500); await photo('36_rayon'); await pause(1500); await photo('37_rayon');
  for (const q of b.planetes) q.hp = 0; await pause(500); await photo('38_decouvert'); repos(); await pause(700); await photo('39_decouvert');
}
if (partie('e')) {
  clearInterval(soigner); const s2 = setInterval(() => { if (j.etat === 'ok') j.hp = j.st.pvMax; }, 20); place(480, 470);
  b.furie = 0; b.hp = b.max * 0.49; await quand(() => b.st === 'cri'); await pause(700); await photo('40_cri'); await quand(() => b.st !== 'cri'); b.nu = 9; b.hp = b.max * 0.11; await quand(() => b.st === 'avaleTout'); await pause(1200); await photo('41_avale'); await quand(() => b.st === 'nova'); await pause(150); await photo('42_supernova'); await pause(2500); await photo('43_nova'); await pause(4000); await photo('44_nova'); await pause(3000); await photo('45_nova');
  await quand(() => b.st === 'effondre', 20000); await pause(900); await photo('46_effondre'); await quand(() => b.st === 'epuise'); await pause(1500); await photo('47_epuise'); await viser(480, 280); b.hp = 0; await pause(600); await photo('48_mort'); await pause(900); await photo('49_mort'); clearInterval(s2);
}
if (partie('f')) {
  repos(); b.planetes = []; b.nu = 9; place(480, 440); await viser(480, 280); await pause(1200); for (let i = -4; i <= 4; i++) semer(P, 480 + i * 24, 330, Math.PI / 2, 150, i % 2 ? 3 : 1); await pause(330); await photo('50_face'); await pause(300); await photo('51_apres');
}
if (partie('g')) {      // le trou noir : annonce, abri, puis il avale le joueur
  await planetes(2); place(480, 480); attaque('trou'); await quand(() => b.trou); await pause(900); await photo('60_trou_annonce'); const T = b.trou; await quand(() => T.ouvert); repos(); T.t = 1e9; await pause(900); await photo('61_trou');
  for (let i = 0; i < 20; i++) { place(480 + Math.cos(T.a) * (300 + T.r + 32), 280 + Math.sin(T.a) * (300 + T.r + 32)); await pause(50); } await photo('62_abri'); T.t = 0; await quand(() => !b.trou); await pause(120); await photo('63_ferme');
  attaque('trou'); await quand(() => b.trou?.ouvert); repos(); await quand(() => { if (j.etat === 'ok') place(b.trou.x - b.trou.r, b.trou.y); return j.etat === 'mort'; }); await pause(300); await photo('64_avale');
}
console.log('images lentes :', (await p.evaluate(() => window.__lentes)).join(' | ')); console.log('rendu :', JSON.stringify(await p.evaluate(() => window.__jeu.rendu.infos())));
console.log(erreurs ? erreurs + ' erreur(s)' : 'aucune erreur'); clearInterval(soigner); await nav.close(); await srv.fermer?.(); process.exit(erreurs ? 1 : 0);
