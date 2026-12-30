// Visite guidée du niveau 7 dans un navigateur headless : le couloir, la grande salle, puis chaque attaque du Rampant,
// avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO, ETAPES (ex. « 05,06 »),
// PARTIES (« abcdefg » par défaut ; a : couloir, b : lumière et obscurité, c : attaques, d : torche avalée et fin, e : main sur la flamme, traîné, bond, paumes, f : braises, course à l'envers, g : grande salle, pieux, gouffre, dalles, cage, colonnes, Rampant suspendu), JOUR=1 (sans l'obscurité, pour vérifier le décor)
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
p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message, (e.stack || '').split('\n').slice(1, 3).join(' ')); });
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text().slice(0, 900)); } });
const pause = ms => new Promise(r => setTimeout(r, ms));
const voulues = process.env.ETAPES?.split(','), partie = l => (process.env.PARTIES || 'abcdefg').includes(l);
const photo = async nom => { if (voulues && !voulues.includes(nom.slice(0, 2))) return; await p.screenshot({ path: `${DOSSIER}/n7_${nom}.png` }); console.log('capture', nom); };
const quand = async (f, max = 9000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > max) throw new Error('attente trop longue : ' + f); await pause(3); } };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 7 })), process.env.PERSO || 'barbare');
// Images trop longues à dessiner (plus de 50 ms), avec ce que faisait le boss : un accroc à la première apparition d'un effet se voit ici
await p.evaluateOnNewDocument(() => { window.__lentes = []; let a = 0; const f = t => { if (a && t - a > 50) { const b = window.__jeu?.etat.dernier?.b; window.__lentes.push(Math.round(t - a) + ' ms ' + (b ? b.st : '-')); } a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(800); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
if (process.env.JOUR) await p.evaluate(async () => { const { noir } = await import('./js/noir.js'); const d = noir.debut; noir.debut = () => d(false); });
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0], q = P.puits, t = q.t;
P.perdu = () => false;      // une chute dans le vide ne doit pas arrêter la visite
const soigner = setInterval(() => { if (j.etat === 'ok') j.hp = j.st.pvMax; }, 20);
const place = (x, y) => Object.assign(j, { x, y, kx: 0, ky: 0, imm: 0, noir: 0, geste: null, solide: null, etat: 'ok' });
const viser = async (x, y) => { const v = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(v.x, v.y); };
const porter = () => { t.par = j.id; t.feu = true; t.avale = false; };
const poser = (x, y) => Object.assign(t, { x, y, par: null, feu: true, avale: false });
const touche = async ms => { await p.keyboard.down('KeyF'); await pause(ms); await p.keyboard.up('KeyF'); };

if (partie('a')) {
  await pause(900); await photo('01_titre'); await pause(2800); await photo('02_depart');
  place(t.x + 24, t.y); await pause(400); await photo('03_prendre'); await touche(330); await photo('04_se_baisse'); await quand(() => t.par === j.id); await viser(480, 1300); await pause(500); await photo('05_porte');
  place(480, 1290); await pause(1100); await photo('06_trous'); for (const [n, x] of [['est', 580], ['ouest', 380]]) { place(x, 1230); await pause(700); await photo('06_mur_' + n); }
  place(480, 1110); await pause(900); await photo('07_rejeton');
  await viser(480, 1000); await p.mouse.down(); await pause(200); await p.mouse.up(); await photo('08_pose'); await quand(() => t.par === null); await pause(300); await photo('09_posee');
  P.mobs[0] && (P.mobs[0].hp = 0); await pause(250); await photo('10_mort'); await pause(700);
  place(480, 960); porter(); await pause(900); await photo('11_grille');
  place(430, 830); await pause(900); await photo('12_brasero'); place(530, 830); await quand(() => P.arene.etape === 2); await pause(700); await photo('13_porte'); await pause(1500); await photo('14_porte_ouverte');
}
P.brisees = 2; P.mobs = []; place(480, 560); porter(); await quand(() => P.arene.etape === 3); await pause(900); P.attenteBoss = 1e9; P.spawnT = 1e9; await photo('15_salle');
if (partie('b')) {
  place(480, 300); await viser(480, 200); await pause(1200); await photo('16_centre'); place(480, 60); await pause(1200); await photo('17_nord'); place(100, 280); await pause(1200); await photo('18_ouest'); place(860, 280); await pause(1200); await photo('18_est'); place(480, 660); await pause(1200); await photo('18_sud');
  poser(480, 280); place(480, 340); await pause(900); await photo('19_torche_posee'); place(700, 330); await pause(1500); await photo('20_dans_le_noir');
  j.noir = 2.6; await pause(150); await photo('21_menace'); await quand(() => j.mains > 0, 12000); await pause(160); await photo('22_mains');
  place(480, 380); t.feu = false; for (const b of q.br) b.feu = 0; await pause(1000); await photo('23_eteinte'); q.br[4].feu = 1e9; await pause(900); await photo('24_brasero');
  P.tirer?.(j, 0); await viser(700, 380); await p.mouse.down(); await pause(700); await photo('25_attaque_dans_le_noir'); await p.mouse.up(); poser(480, 280);
}
P.attenteBoss = 0; await quand(() => P.boss); const b = P.boss;
const etat = (st, tm) => Object.assign(b, { st, tm, td: tm, vr: 0 });
const face = (bx, by, x, y) => { P.mobs = []; P.spawnT = 1e9; place(x, y); Object.assign(b, { x: bx, y: by, z: 0, face: Math.atan2(y - by, x - bx), cible: j.id, sac: [], hp: Math.max(b.hp, b.max * 0.8) }); etat('tourne', 99); };
const lancer = nom => { b.suite = nom; etat('fond', 4); };
if ([...'cdefg'].some(partie)) await quand(() => b.st !== 'entree');
if (partie('c')) {
  poser(480, 300); face(480, 60, 480, 330); b.sens = 1; await pause(900); await photo('30_rode'); await pause(700); await photo('31_rode');
  poser(480, 280); face(480, 200, 480, 330); await viser(480, 200); etat('sonne', 3); await pause(900); await photo('32_eclaire');
  face(400, 270, 500, 280); porter(); lancer('revers'); await quand(() => b.st === 'arme'); await pause(560); await photo('33_arme'); await quand(() => b.st === 'rec'); await pause(120); await photo('34_revers'); await pause(130); await photo('35_projete'); await pause(700); await photo('36_dans_le_noir');
  poser(560, 300); face(400, 290, 520, 330); lancer('souffle'); await quand(() => b.st === 'inspire'); await pause(900); await photo('37_inspire'); await quand(() => b.st === 'souffle'); await pause(280); await photo('38_souffle'); await quand(() => !t.feu); await pause(300); await photo('39_eteinte');
}

if (partie('e')) {
  poser(500, 280); face(400, 270, 480, 340); lancer('couvre'); await quand(() => b.st === 'tend'); await pause(750); await photo('60_tend'); await quand(() => b.st === 'couvre'); await pause(90); await photo('61_couvre'); await pause(1100); await photo('62_noir');
  b.main.hp = b.main.max * 0.3; await pause(300); await photo('63_cede'); b.main.hp = 0; await quand(() => b.st === 'sonne'); await pause(200); await photo('64_decouvre');
  poser(480, 280); face(390, 270, 490, 300); lancer('traine'); await quand(() => b.st === 'tapit'); await pause(650); await photo('65_tapit'); await quand(() => b.st === 'traine', 3000).catch(() => console.log('manqué')); await pause(120); await photo('66_happe'); await pause(380); await photo('67_traine'); await quand(() => b.st === 'serre'); await pause(300); await photo('68_serre');
  poser(b.x + 60, b.y + 40); await pause(450); await photo('69_eclaire'); await quand(() => b.st === 'sonne'); await pause(150); await photo('70_delivre');
  poser(480, 280); face(480, 150, 470, 330); lancer('retombe'); await quand(() => b.st === 'grimpe'); await pause(250); await photo('71_grimpe'); await quand(() => b.st === 'monte'); await pause(330); await photo('72_monte'); await quand(() => b.st === 'plafond' && b.poussiere); await pause(700); await photo('73_poussiere'); await quand(() => b.st === 'chute'); await pause(170); await photo('74_chute'); await quand(() => b.st === 'rec'); await pause(130); await photo('75_retombe');
  poser(480, 280); face(420, 230, 520, 330); q.br[3].feu = 30; lancer('paumes'); await quand(() => b.st === 'dresse'); await pause(850); await photo('76_dresse'); await quand(() => b.onde); await pause(150); await photo('77_onde'); await pause(220); await photo('78_renverse'); await pause(300); await photo('79_au_sol');
}
if (partie('f')) {
  poser(480, 280); b.furie = 1; b.gobeCd = 1e9; face(360, 230, 520, 330); lancer('braises'); await quand(() => b.st === 'contracte'); await pause(700); await photo('80_contracte'); await quand(() => b.st === 'rec'); await pause(300); await photo('81_crache'); place(400, 400); await pause(1100); await photo('82_flaques'); t.feu = false; await pause(700); await photo('83_flaques_seules');
  P.nappes = []; poser(480, 280); face(560, 270, 700, 290); lancer('envers'); await quand(() => b.st === 'retourne'); await pause(700); await photo('84_retourne'); await quand(() => b.st === 'envers'); await pause(180); await photo('85_envers'); await quand(() => b.st !== 'envers'); await pause(150); await photo('86_mur'); console.log(b.st); await pause(700); await photo('87_etourdi');
  b.furie = 0; b.gobeCd = 0;
}
if (partie('g')) {
  const A = P.arene, g = A.gouffre, a = A.tousTrous[8], c = A.colonnes[1], vers = (o, k) => ({ x: o.x + (g.x - o.x) * k, y: o.y + (g.y - o.y) * k }), loin = () => Object.assign(b, { x: 480, y: -600, z: 0, cible: null }); etat('sonne', 1e3); loin(); b.vertige = 0;
  for (const [n, x, y] of [['sud', 480, 300], ['ouest', 60, 40], ['nord', 480, -420], ['est', 900, 60]]) { place(x, y); porter(); await pause(1500); await photo('90_salle_' + n); }
  place(480, g.y + 120); await viser(480, g.y); await pause(1300); await photo('91_pont'); place(480, g.y + 10); await pause(900); await photo('92_croisement'); place(420, g.y - g.r - 25); await pause(1100); await photo('92_paroi');
  place(a.x + a.r + 30, a.y + 20); await pause(1300); await photo('93_pieux'); place(a.x, a.y); await quand(() => j.tombe); await pause(330); await photo('94_empale'); await quand(() => !j.tombe); await pause(200); await photo('95_remonte');
  place(420, g.y + 200); poser(440, g.y + 215); await pause(1000); place(415, g.y + 110); await quand(() => j.etat === 'mort'); await pause(420); await photo('96_gouffre'); await pause(700);
  const d = q.dalles[0].z; place(d.x + 55, d.y + 30); poser(d.x + 60, d.y - 10); await pause(1300); await photo('97_dalle'); place(d.x, d.y); await pause(900); await photo('98_tremble'); await quand(() => q.dalles[0].chute); await pause(330); await photo('99_effondree'); await pause(900); await photo('99_trou');
  place(A.chaine.x - 45, A.chaine.y + 20); poser(A.chaine.x - 60, A.chaine.y - 30); await viser(A.chaine.x, A.chaine.y); await pause(1300); await photo('A0_chaine'); place(A.cage.x + 130, A.cage.y + 60); poser(A.cage.x + 60, A.cage.y + 30); Object.assign(b, { x: A.cage.x, y: A.cage.y, face: 0 }); await pause(1200); await photo('A1_cage');
  const jx = j.x, jy = j.y, tx0 = t.x, ty0 = t.y; place(A.chaine.x - 40, A.chaine.y); await pause(900); await viser(A.chaine.x, A.chaine.y); await p.mouse.down(); await quand(() => q.cage.st > 0); await p.mouse.up(); place(jx, jy); poser(tx0, ty0); await pause(600); await photo('A2_tombe'); await quand(() => q.cage.st === 2); await pause(120); await photo('A3_ecrase'); await pause(900); await photo('A4_brule'); q.cage.feu = 0.05; await pause(900); await photo('A5_eteinte');
  const v = vers(c, 0.55); face(v.x, v.y, c.x, c.y + 60); poser(c.x + 60, c.y + 60); b.furie = 1; b.gobeCd = 1e9; await pause(700); await photo('A6_colonne'); b.face = Math.atan2(c.y - b.y, c.x - b.x); etat('envers', 3); b.reste = 500; b.touches = new Set([j]); await quand(() => b.st === 'etourdi'); await pause(230); await photo('A7_croule'); await pause(900); await photo('A8_gravats');
  b.furie = 0; b.nu = 0; b.vertige = 0; face(480, g.y + 100, 480, g.y + 30); poser(480, g.y); await pause(900); Object.assign(b, { x: 480, y: g.y + 100, sx: 480, sy: g.y + 100, tx: 480, ty: g.y + 100 }); t.y = g.y - 60; etat('bond', 0.05); await quand(() => b.st === 'pend'); poser(490, g.y + 45); await pause(250); await photo('B0_glisse'); await pause(700); await photo('B1_pend'); b.prises.hp = b.prises.max * 0.3; place(470, b.prises.y - 50); await viser(b.prises.x, b.prises.y); await pause(700); await photo('B2_pend');
  b.prises.hp = 0; await quand(() => b.st === 'tombe'); await pause(230); await photo('B3_tombe'); await pause(300); await photo('B4_tombe'); await quand(() => b.st === 'abime'); await pause(200); await photo('B5_abime'); await quand(() => b.st === 'remonte'); poser(b.tx + 50, b.ty + 50); place(b.tx + 90, b.ty + 60); await pause(500); await photo('B6_remonte'); await pause(500); await photo('B7_remonte'); await quand(() => b.st === 'tourne'); await pause(300); await photo('B8_debout');
}
if (partie('d')) {
  poser(480, 280); face(300, 260, 520, 330); b.furie = 1; b.gobeCd = 0; lancer('gobe'); await quand(() => b.st === 'guette'); await pause(800); await photo('40_guette'); await quand(() => b.st === 'bond'); await pause(230); await photo('41_bond'); await quand(() => b.st === 'avale'); await pause(250); await photo('42_avale'); await pause(500); await photo('43_se_retourne');
  await quand(() => b.st === 'tourne'); place(560, 330); await pause(500); await photo('44_ventre'); await pause(900); await photo('45_ventre');
  face(400, 270, 500, 280); lancer('revers'); await quand(() => b.st === 'arme'); await pause(450); await photo('46_revers_ventre');
  b.ventre.reste = 0; await quand(() => b.st === 'vide'); await pause(150); await photo('47_recrache'); await pause(600); await photo('48_sonne');
  b.furie = 0; b.hp = b.max * 0.5; await quand(() => b.st === 'cri'); await pause(900); await photo('49_cri');
  P.ajouterMob('rejeton', 520, 250); await pause(200); b.hp = 0; await pause(700); await photo('50_mort'); await pause(900); await photo('51_victoire');
}
clearInterval(soigner);
console.log('images lentes :', (await p.evaluate(() => window.__lentes)).join(', ') || 'aucune');
console.log(erreurs ? `${erreurs} erreur(s)` : 'aucune erreur de page');
await nav.close(); process.exit(erreurs ? 1 : 0);
