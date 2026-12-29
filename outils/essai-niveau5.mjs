// Visite guidée du niveau 5 dans un navigateur headless : la bibliothèque, les grimoires, puis chaque attaque de l'Archiviste et chacun
// des seize pouvoirs copiés, avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO, ETAPES (ex. « 05,06 »),
// PARTIES (« abcdef » par défaut ; a : salle et grimoires, b : boss et ses propres attaques, c : pouvoirs copiés, d : rangement, phase 2 et fin, e : ses illusions, f : vol d'un pouvoir et dernier chapitre — on peut les lancer en parallèle).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';
import { pouvoirsJoueur } from '../shared/stats.js';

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
const photo = async nom => { if (voulues && !voulues.includes(nom.slice(0, 2))) return; await p.screenshot({ path: `${DOSSIER}/n5_${nom}.png` }); console.log('capture', nom); };
const quand = async (f, max = 9000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > max) throw new Error('attente trop longue : ' + f); await pause(3); } };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 5 })), process.env.PERSO || 'archer');
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1200); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0];
const soigner = setInterval(() => { j.hp = j.st.pvMax; }, 20);      // le joueur ne meurt pas pendant la visite
const place = (x, y) => { Object.assign(j, { x, y, kx: 0, ky: 0, imm: 0, lent: 0, silence: 0, repit: 0, inv: 0 }); P.mobs = []; P.traits = []; P.sorts = []; P.spawnT = 1e9; P.aSpawner = 0; };
const viser = async (x, y) => { const q = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(q.x, q.y); };

if (partie('a')) {
  await pause(700); await photo('01_entree'); await pause(2200); await photo('02_debut');
  P.boss = null; P.phase = 'entree'; P.attenteBoss = 1e9; P.traits = []; P.sorts = [];
  for (const [n, x, y] of [['03_nord', 480, 20], ['04_ouest', 90, 280], ['05_sud', 480, 565], ['06_est', 870, 280]]) { place(x, y); await pause(1300); await photo(n); }
  place(480, 380); for (const [k, x, y] of [['grimoire', 380, 250], ['scelle', 570, 260], ['grimoire', 470, 180]]) P.ajouterMob(k, x, y); await pause(500); await photo('07_grimoires'); await pause(300); await photo('08_grimoires');
  await quand(() => P.mobs.some(m => m.geste > 0)); await pause(250); await photo('09_vont_tirer'); await quand(() => P.traits.length); await pause(180); await photo('10_mots'); await pause(250); await photo('11_mots');
  const s = P.mobs.find(m => m.k === 'scelle'); Object.assign(j, { x: s.x, y: s.y + 60 }); s.hp = 0; await pause(200); await photo('12_malediction'); await quand(() => j.silence > 0 || !P.sorts.length); await pause(200); await photo('13_muet');
}
P.attenteBoss = 0; await quand(() => P.boss); let b = P.boss;
const libre = (x, y, bx, by) => { place(x, y); Object.assign(b, { st: 'flotte', tm: 99, td: 99, x: bx, y: by, z: 0, face: Math.atan2(y - by, x - bx), cible: j.id, bouclier: null, cri: 0, ancre: null, repliCd: 99, pres: 0, cache: 0, apres: null, salve: null, chapitre: b.furie ? 9 : 1 }); b.hp = b.max * (b.furie ? 0.45 : 0.9); };
const agir = nom => Object.assign(b, { tm: 0.01, td: 0.01, sac: [nom], derniere: '', copies: 1 });
if (partie('b')) {
  await quand(() => b.st !== 'entree'); libre(480, 400, 480, 220); b.livre = []; await pause(400); await photo('14_flotte'); libre(620, 420, 420, 250); await pause(400); await photo('15_flotte');
  agir('lecture'); await quand(() => b.st === 'lecture'); await pause(500); await photo('16_lecture'); await pause(800); await photo('17_lecture'); await quand(() => b.livre.length); await pause(200); await photo('18_page_copiee');
  libre(480, 400, 480, 220); b.livre = []; agir('lecture'); await quand(() => b.st === 'lecture'); await pause(600); Object.assign(j, { x: 480, y: 580 }); Object.assign(b, { x: 200, y: 20 }); await quand(() => b.st === 'rate'); await pause(350); await photo('19_lecture_coupee');
  libre(480, 420, 480, 220); agir('plumes'); await quand(() => b.st === 'vise'); await pause(350); await photo('20_vise'); await quand(() => P.traits.length > 1); await pause(90); await photo('21_plumes');
  libre(480, 420, 480, 220); agir('silence'); await quand(() => b.st === 'chut'); await pause(500); await photo('22_chut'); await quand(() => j.silence > 0); await pause(150); await photo('23_silence');
  libre(480, 420, 480, 220); agir('ratures'); await quand(() => b.st === 'biffe'); await pause(300); await photo('24_biffe'); await quand(() => P.sorts.length); await pause(700); await photo('25_ratures'); await pause(250); await photo('26_ratures');
  libre(480, 300, 480, 220); Object.assign(b, { repliCd: 0, pres: 9, tm: 9 }); await quand(() => b.st === 'repli'); await pause(300); await photo('27_repli'); await quand(() => b.st === 'absent'); await pause(150); await photo('28_pages'); await quand(() => b.st === 'retour'); await pause(120); await photo('29_retour');
}
const TOUS = { archer: ['volee', 'fleche_percante', 'pluie_de_fleches', 'fleche_glacante'], barbare: ['tourbillon', 'charge', 'fracas', 'cri_de_guerre'], mage: ['boule_de_feu', 'nova_de_givre', 'chaine_eclairs', 'meteore'], paladin: ['sol_consacre', 'bouclier_sacre', 'marteau_de_lumiere', 'defi'] };
if (partie('c')) {
  await quand(() => b.st !== 'entree'); let n = 30;
  for (const [perso, l] of Object.entries(TOUS)) for (const id of l) {
    const v = pouvoirsJoueur(P.d, { perso, choix: [], pouvoirs: [id] }).find(q => q.id === id) || pouvoirsJoueur(P.d, { perso, choix: [] }).find(q => q.id === id);
    const pres = ['tourbillon', 'nova_de_givre', 'fracas', 'defi', 'marteau_de_lumiere', 'sol_consacre'].includes(id);
    libre(480, pres ? 340 : 420, 480, 235); b.livre = [{ p: id, de: j.id, v }]; b.tirage = []; b.page = null; await pause(180); agir('copie');
    await quand(() => b.st === 'incante'); await quand(() => b.tm < 0.18); await photo(`${n}_${id}_prepare`);
    await quand(() => b.st !== 'incante'); await pause(id === 'chaine_eclairs' ? 60 : 170); await photo(`${n}_${id}_part`); await pause(280); await photo(`${n}_${id}_suite`); await pause(420); await photo(`${n}_${id}_fin`); n++;
  }
}
if (partie('e')) {
  await quand(() => b.st !== 'entree'); libre(480, 400, 480, 240); b.furie = 1; b.chapitre = 9; b.livre = [];
  for (const [perso, p] of [['archer', 'volee'], ['mage', 'meteore'], ['barbare', 'tourbillon'], ['mage', 'boule_de_feu']]) b.livre.push({ p, de: j.id, v: { id: p, ...P.d.pouvoirs.pouvoirs[p], perso } });
  await pause(500); await photo('70_avant'); Object.assign(b, { mirageCd: 0, tm: 0.01 });
  await quand(() => b.st === 'repli'); await pause(250); await photo('71_disparait'); await quand(() => P.mobs.some(m => m.illusion)); await pause(120); await photo('72_reviennent'); await pause(700); await photo('73_illusions');
  const l = () => P.mobs.filter(m => m.illusion); console.log('vrai', Math.round(b.x), Math.round(b.y), 'illusions', l().map(m => [Math.round(m.x), Math.round(m.y), m.livre[0].p].join(' ')).join(' | '));
  for (let i = 0; i < 4; i++) { await quand(() => l().some(m => m.st === 'incante')); await pause(420); await photo(`74_sort${i}`); await quand(() => !l().some(m => m.st === 'incante')); await pause(120); await photo(`75_part${i}`); }
  const m = l()[0]; Object.assign(j, { x: m.x, y: Math.min(m.y + 75, 560) }); await pause(300); await photo('76_devant'); m.hp = 0; await pause(140); await photo('77_effacee'); await pause(250); await photo('78_encre'); await pause(330); await photo('79_eclat'); await pause(400); await photo('80_reste');
}
if (partie('f')) {
  await quand(() => b.st !== 'entree'); libre(480, 420, 480, 240); b.furie = 1; b.chapitre = 9; b.mirageCd = 1e9; b.livre = [];
  for (const id of j.pv.map(v => v.id)) b.livre.push({ p: id, de: j.id, v: j.pv.find(v => v.id === id) });
  Object.assign(b, { volCd: 0, tm: 0.01 }); await quand(() => b.st === 'lecture'); await pause(900); await photo('81_va_voler'); await quand(() => j.vole); await pause(130); await photo('82_vole'); await pause(700); await photo('83_case_volee');
  P.sorts = []; P.traits = []; libre(480, 420, 480, 240); b.volCd = 1e9; j.vole.t = 0; await pause(150); await photo('84_rendu');
  for (const [perso, p] of [['mage', 'meteore'], ['barbare', 'charge'], ['mage', 'nova_de_givre'], ['paladin', 'marteau_de_lumiere']]) b.livre.push({ p, de: j.id, v: { id: p, ...P.d.pouvoirs.pouvoirs[p], perso } });
  P.sorts = []; P.traits = []; b.fin = 0; b.hp = b.max * 0.19; Object.assign(b, { st: 'rec', tm: 9 }); await quand(() => b.st === 'dechire'); await pause(350); await photo('85_dechire'); await pause(700); await photo('86_dechire');
  for (let i = 0; i < 6; i++) { await pause(i ? 1300 : 900); if (b.st !== 'epuise') await photo('87_rafale' + i); }
  await quand(() => b.st === 'epuise', 30000); Object.assign(j, { x: b.x + 70, y: b.y + (b.y > 300 ? -80 : 80) }); await pause(200); await photo('88_epuise'); await pause(1200); await photo('89_epuise'); await quand(() => b.st !== 'epuise'); await pause(500); await photo('90_reprend');
}
if (partie('d')) {
  await quand(() => b.st !== 'entree'); libre(480, 420, 480, 250); b.chapitre = 0; b.hp = b.max * 0.74; Object.assign(b, { st: 'rec', tm: 9 }); await quand(() => b.st === 'range'); await pause(900); await photo('50_range'); await quand(() => b.st !== 'range'); await pause(230); await photo('51_glisse'); await pause(500); await photo('52_plan2');
  for (const [i, x, y] of [[2, 480, 300], [3, 480, 300]]) { P.brisees = i; place(x, y); b.st = 'flotte'; b.tm = 99; b.x = 480; b.y = 200; await pause(900); await photo(`5${i + 1}_plan${i + 1}`); }
  libre(480, 420, 480, 250); b.hp = b.max * 0.49; Object.assign(b, { st: 'rec', tm: 9 }); await quand(() => b.st === 'cri'); await pause(500); await photo('55_cri'); await pause(600); await photo('56_cri'); await quand(() => b.st !== 'cri'); await pause(400); await photo('57_furie'); await pause(2200); await photo('58_furie'); await pause(1800); await photo('59_furie');
  factice = true; P.ajouterJoueur('allie', 'Allié', { perso: 'mage', niveau: 1, choix: [] }); const a2 = P.joueurs.get('allie'); a2.lv = { fait: true }; P.placer(a2, 1); a2.etat = 'ok'; a2.hp = a2.st.pvMax; const tenir = setInterval(() => { a2.hp = a2.st.pvMax; }, 20);
  libre(400, 430, 480, 230); Object.assign(a2, { x: 560, y: 430, repit: 0 }); const vf = pouvoirsJoueur(P.d, { perso: 'mage', choix: [] }).find(q => q.id === 'boule_de_feu'); b.livre = [{ p: 'boule_de_feu', de: 'allie', v: vf }, ...b.livre.filter(q => q.p !== 'boule_de_feu').slice(0, 5)]; b.tirage = [b.livre[0]]; agir('copie'); await quand(() => b.st === 'incante'); await pause(450); await photo('60_deux_joueurs'); await quand(() => b.st !== 'incante'); await pause(350); await photo('61_deux_joueurs');
  clearInterval(tenir); P.retirerJoueur('allie'); await pause(200);
  libre(480, 420, 480, 250); await pause(100); P.tuerBoss(); await pause(300); await photo('62_mort'); await pause(700); await photo('63_mort'); await pause(900); await photo('64_victoire');
}
clearInterval(soigner);
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur de page');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
