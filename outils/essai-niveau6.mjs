// Visite guidée du niveau 6 dans un navigateur headless : la place d'exécution, les condamnés, puis chaque attaque des jumeaux et du
// survivant, avec une capture par étape (dossier CAPTURES, /tmp/shots par défaut) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel), LARGEUR / HAUTEUR, PERSO, ETAPES (ex. « 05,06 »),
// PARTIES (« abcd » par défaut ; a : salle et condamnés, b : attaques de chacun, c : attaques à deux et exécution, d : genoux, survivant et fin, e : plaie couverte, harpon servi et condamnés ameutés, f : exécution avec deux bots, g : pièges de la salle — on peut les lancer en parallèle).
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
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(m.type(), m.text()); } });
const pause = ms => new Promise(r => setTimeout(r, ms));
const voulues = process.env.ETAPES?.split(','), partie = l => (process.env.PARTIES || 'abcd').includes(l);
const photo = async nom => { if (voulues && !voulues.includes(nom.slice(0, 2))) return; await p.screenshot({ path: `${DOSSIER}/n6_${nom}.png` }); console.log('capture', nom); };
const quand = async (f, max = 9000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > max) throw new Error('attente trop longue : ' + f); await pause(3); } };

await p.evaluateOnNewDocument(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 6 })), process.env.PERSO || 'barbare');
// Images trop longues à dessiner (plus de 50 ms) : avec ce que faisait le boss, pour repérer un accroc à la première apparition d'un effet
await p.evaluateOnNewDocument(() => { window.__lentes = []; let a = 0; const f = t => { if (a && t - a > 50) { const b = window.__jeu?.etat.dernier?.b; window.__lentes.push(Math.round(t - a) + ' ms ' + (b ? b.st + '/' + (b.sc || (b.fr || []).map(f => f.st).join('+')) : 'sans boss')); } a = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await p.goto(`http://localhost:${srv.port}/`);
await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
if (partie('f') || partie('g')) { const s = [...srv.salons.salons.values()][0]; for (const q of ['paladin', 'mage']) srv.salons.ajouterBot(s, q); await pause(300); }      // deux alliés pour l'exécution
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1200); await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
const P = [...srv.salons.salons.values()][0].partie, j = [...P.joueurs.values()][0], g = P.d.episodes.monstres.jumeaux;
const soigner = setInterval(() => { if (j.etat === 'ok') j.hp = j.st.pvMax; }, 20);      // le joueur ne meurt pas pendant la visite
const place = (x, y) => { Object.assign(j, { x, y, kx: 0, ky: 0, imm: 0, lent: 0, repit: 0, inv: 0, lien: null, prise: null, etat: 'ok' }); P.mobs = []; P.traits = []; P.spawnT = 1e9; P.aSpawner = 0; };
const viser = async (x, y) => { const q = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), x, y); await p.mouse.move(q.x, q.y); };

if (partie('a')) {
  await pause(700); await photo('01_entree'); await pause(1200); await photo('02_debut');
  P.boss = null; P.phase = 'entree'; P.attenteBoss = 1e9; P.traits = [];
  for (const [n, x, y] of [['03_nord', 480, 40], ['04_ouest', 110, 280], ['05_sud', 480, 560], ['06_est', 850, 280], ['07_centre', 480, 330]]) { place(x, y); await pause(1300); await photo(n); }
  for (const [k, x, y] of [['condamne', 400, 250], ['boulet', 560, 270], ['condamne', 470, 190], ['boulet', 330, 330]]) P.ajouterMob(k, x, y); await pause(500); await photo('08_condamnes');
  await quand(() => P.mobs.some(m => m.k === 'boulet' && m.geste)); await pause(350); await photo('09_boulet_arme'); await quand(() => P.mobs.some(m => m.k === 'boulet' && m.atk > 0)); await pause(170); await photo('10_boulet_tourne');
  for (const m of P.mobs) m.hp = 0; await pause(350); await photo('11_morts');
}
P.attenteBoss = 0; P.phase === 'entree' && (P.phaseT = 99); await quand(() => P.boss); const b = P.boss, [A, B] = b.freres;
const libre = (x, y, ax, ay, bx, by) => {      // chacun à sa place, sans rien faire
  place(x, y); b.scene = null; b.avant = 1e9; b.soinCd = b.execCd = 1e9; b.sursis = 0;
  for (const [f, fx, fy] of [[A, ax, ay], [B, bx, by]]) Object.assign(f, { x: fx, y: fy, z: 0, st: 'marche', tm: 1, td: 1, cd: 1e9, face: Math.atan2(y - fy, x - fx), cible: j.id, cibleT: 99, tire: null, croc: null, plat: null, usure: 0, couvert: 0, lent: 0, fige: 0, hp: f.max * 0.9 });
};
const agir = (f, nom) => { f.sac = [nom]; f.derniere = ''; f.cd = 0; };
const duo = nom => { b.avant = nom === 'execution' || nom === 'couture' ? 1 : 0; if (nom === 'execution') { b.furie = 1; b.execCd = 0; } else if (nom === 'couture') { b.soinCd = 0; A.hp = A.max * 0.5; B.hp = B.max * 0.47; } else { b.sac = [nom]; b.derniere = ''; } };
if (partie('b') || partie('c') || partie('d') || partie('e') || partie('f') || partie('g')) { P.mobs = []; await quand(() => A.st !== 'entree'); }
if (partie('b')) {
  libre(480, 400, 400, 250, 570, 250); await viser(480, 250); await pause(700); await photo('12_face'); libre(480, 330, 330, 280, 640, 300); await pause(700); await photo('13_marche');
  libre(480, 360, 400, 300, 760, 100); agir(A, 'taille'); await quand(() => A.st === 'arme'); await pause(550); await photo('14_taille'); await quand(() => A.st === 'fauche'); await pause(150); await photo('15_taille'); await pause(130); await photo('16_taille');
  libre(480, 400, 480, 250, 800, 100); agir(A, 'billot'); await quand(() => A.st === 'leve'); await pause(600); await photo('17_billot'); await quand(() => A.st === 'plante'); await pause(220); await photo('18_plante'); await pause(600); await photo('19_plante');
  libre(600, 420, 120, 60, 400, 240); agir(B, 'harpon'); await quand(() => B.st === 'vise'); await pause(450); await photo('20_harpon'); await quand(() => B.st === 'lance'); await pause(190); await photo('21_lance'); await quand(() => B.st === 'hisse'); await pause(230); await photo('22_hisse');
  libre(600, 420, 120, 60, 400, 240); agir(B, 'harpon'); await quand(() => B.st === 'lance'); Object.assign(j, { x: 300, y: 420 }); await quand(() => B.st === 'coince'); await pause(300); await photo('23_coince');
  libre(480, 420, 120, 60, 480, 260); agir(B, 'moulinet'); await quand(() => B.st === 'amorce'); await pause(400); await photo('24_moulinet'); await quand(() => B.st === 'moulinet'); await pause(500); await photo('25_moulinet'); await pause(200); await photo('26_moulinet');
}
if (partie('c')) {
  libre(480, 420, 330, 200, 630, 200); duo('chaine'); await quand(() => b.scene?.ph === 'place'); await pause(350); await photo('30_chaine_place'); await quand(() => b.scene?.ph === 'tend'); await pause(450); await photo('31_chaine_tend'); await quand(() => b.scene?.ph === 'court'); await pause(220); await photo('32_chaine_court');
  libre(700, 380, 400, 260, 480, 260); duo('fronde'); await quand(() => b.scene?.ph === 'tourne'); await pause(550); await photo('33_fronde_tourne'); await pause(400); await photo('34_fronde_tourne'); await quand(() => b.scene?.ph === 'vol'); await pause(200); await photo('35_fronde_vol'); await quand(() => !b.scene || b.scene.ph !== 'vol'); await pause(120); await photo('36_fronde_impact');
  libre(480, 300, 300, 200, 660, 200); duo('tenaille'); await quand(() => b.scene?.ph === 'vise'); await pause(380); await photo('37_tenaille'); await quand(() => b.scene?.ph === 'ruent'); await pause(130); await photo('38_tenaille'); Object.assign(j, { x: 480, y: 520 }); await quand(() => A.st === 'sonne'); await pause(250); await photo('39_cogne');
  libre(480, 440, 420, 220, 540, 220); duo('recolles'); await quand(() => b.scene?.ph === 'toupie'); await pause(500); await photo('40_recolles'); b.scene.recus.push({ a: 1.5, d: 60, t: P.temps + 1 }, { a: -1.6, d: 26, t: P.temps + 1 }); await pause(200); await photo('41_jauges'); await quand(() => b.scene?.ph === 'gronde' || !b.scene); await pause(400); await photo('42_gronde');
  libre(480, 420, 380, 260, 580, 260); duo('couture'); await quand(() => b.scene?.ph === 'coud'); await pause(500); await photo('43_couture'); if (b.scene?.fil) b.scene.fil.hp *= 0.3; await pause(300); await photo('44_couture'); if (b.scene?.fil) b.scene.fil.hp = 0; await pause(250); await photo('45_fil_coupe');
  libre(700, 470, 380, 260, 580, 260); duo('execution'); await quand(() => b.scene?.nom === 'execution'); await pause(300); await photo('46_execution'); await quand(() => b.scene?.ph === 'tire'); await pause(700); await photo('47_enchaine'); await pause(1600); await photo('48_tire'); if (j.lien) j.lien.hp *= 0.3; await pause(1500); await photo('49_tire'); j.lien = null; Object.assign(j, { x: 480, y: 480 }); await quand(() => b.scene?.tm < 0.06); await pause(110); await photo('50_lame'); await pause(500); await photo('51_lame');
}
if (partie('e')) {      // plaie couverte, harpon servi, condamnés ameutés
  const plaie = f => { f.usure = 1e6; };
  libre(480, 420, 400, 250, 570, 250); await viser(480, 250); await pause(600); A.usure = 55; await pause(350); await photo('80_vacille'); plaie(A); await pause(150); await photo('81_couvre'); await pause(250); await photo('82_couvre'); await pause(900); await photo('83_couvert');
  plaie(B); await pause(900); await photo('84_autre'); A.x = 330; B.x = 640; A.y = B.y = 330; A.face = B.face = -Math.PI / 2; A.st = B.st = 'rec'; A.tm = B.tm = 5; plaie(A); await pause(1000); await photo('85_dos');
  b.furie = 1; libre(660, 460, 250, 330, 420, 220); agir(B, 'harpon'); await quand(() => A.st === 'sert'); await pause(250); await photo('86_sert'); await quand(() => A.st === 'leve'); await pause(120); await photo('87_leve'); await quand(() => B.st === 'tient'); await pause(300); await photo('88_tient'); await quand(() => A.st === 'plante'); await pause(120); await photo('89_tombe'); await pause(500); await photo('90_apres');
  libre(620, 480, 380, 260, 580, 260); duo('execution'); await pause(900); await photo('91_cachots'); await quand(() => b.scene?.ph === 'tire'); for (let i = 0; i < 4; i++) P.apparaitre('condamne', 1); for (const m of P.mobs) m.hargne = 1.9; await pause(1700); await photo('92_ameutes'); await pause(1200); await photo('93_ameutes'); await quand(() => !b.scene); await pause(200); await photo('94_lame');
}
if (partie('f')) {      // l'exécution à trois : un seul enchaîné, tout le groupe sur sa chaîne
  const [k, m] = [...P.joueurs.values()].filter(o => o !== j);
  const aTrois = async lie => { b.lie = null; libre(560, 480, 380, 260, 580, 260); Object.assign(k, { x: 400, y: 470 }); Object.assign(m, { x: 660, y: 420 }); for (const q of [j, k, m]) { q.etat = 'ok'; q.hp = q.st.pvMax; } P.alea = () => lie; duo('execution'); await quand(() => b.scene?.nom === 'execution'); await pause(500); };
  const vrai = P.alea; await aTrois(0.5); await photo('95_designe'); await quand(() => b.scene?.ph === 'tire'); P.alea = vrai; await pause(1000); await photo('96_allie'); const q = [...P.joueurs.values()].find(o => o.lien); await pause(500); await photo('97_chaine'); await quand(() => !q?.lien || !b.scene); await pause(120); await photo('98_brisee'); await quand(() => !b.scene); await pause(300);
  P.mobs = []; await aTrois(0); await photo('99_moi_designe'); await quand(() => b.scene?.ph === 'tire'); P.alea = vrai; await pause(1300); await photo('99b_moi'); console.log('enchaîné', [...P.joueurs.values()].filter(o => o.lien).map(o => o.nom));
}
if (partie('g')) {      // pièges de la salle : trappe, rigoles en feu, corde du gibet
  const e = P.pieges, bots = [...P.joueurs.values()].filter(q => q !== j), ranger = () => bots.forEach((q, i) => Object.assign(q, { x: 420 + i * 120, y: 560, bot: false }));
  libre(330, 200, 700, 100, 800, 200); ranger(); b.furie = 0; await viser(265, 125); await pause(900); await photo('T1_trappe');
  place(275, 135); await quand(() => e.trappes[0].st === 'grince'); await pause(600); await photo('T2_grince'); await quand(() => j.trou); await pause(450); await photo('T3_tombe'); await quand(() => !j.trou); place(330, 200); await pause(500); await photo('T4_ouverte');
  libre(330, 330, 700, 100, 800, 200); ranger(); b.furie = 1; e.noeud.repos = 1e9; await pause(60); e.rigoles.t = 0; await quand(() => e.rigoles.st === 'couve'); e.rigoles.l = [0, 4, 5]; await pause(900); await photo('R1_couve');
  await quand(() => e.rigoles.st === 'brule'); await pause(250); await photo('R2_flambe'); await pause(900); await photo('R3_brule'); place(300, 280); await pause(120); await photo('R4_brulure'); e.rigoles.t = 0.1; await pause(400); await photo('R5_eteint');
  libre(330, 480, 700, 100, 800, 200); ranger(); e.rigoles.t = 1e9; e.noeud.repos = 0; await pause(900); await photo('G1_cercle'); place(270, 480); await pause(700); await photo('G2_menace');
  await quand(() => j.prise); await pause(120); await photo('G3_saisi'); await pause(700); await photo('G4_pendu'); Object.assign(bots[0], { x: 330, y: 480 }); await pause(300); P.liens(330, 480, bots[0].id)[0].couper(1e9); await pause(180); await photo('G5_libre'); await pause(700); await photo('G6_apres');
  Object.assign(bots[0], { x: 225, y: 440, repit: 0 }); place(330, 470); e.noeud.repos = 0; await quand(() => bots[0].prise); await pause(600); await photo('G7_allie');
}
if (partie('d')) {
  libre(480, 400, 380, 250, 590, 250); await pause(400); A.hp = 0; B.hp = B.max * 0.2; await pause(500); await photo('60_genoux'); await pause(1500); await photo('61_genoux');
  await quand(() => b.scene?.ph === 'recoud'); await pause(500); await photo('62_recoud'); await pause(1300); await photo('63_recoud'); await quand(() => B.grand); await pause(180); await photo('64_grandit'); await pause(900); await photo('65_survivant');
  const seul = (x, y, bx, by) => { place(x, y); Object.assign(B, { x: bx, y: by, st: 'marche', tm: 1, td: 1, cd: 1e9, face: Math.atan2(y - by, x - bx), cible: j.id, cibleT: 99, ouvert: false, fl: null, but: null, hp: B.max * 0.4 }); };
  seul(480, 420, 480, 270); await pause(700); await photo('66_survivant'); agir(B, 'taille'); await quand(() => B.st === 'arme'); await pause(500); await photo('67_taille'); await quand(() => B.st === 'fauche'); await pause(170); await photo('68_taille');
  seul(480, 440, 480, 270); agir(B, 'moulinet'); await quand(() => B.st === 'moulinet'); await pause(400); await photo('69_moulinet');
  seul(620, 420, 400, 260); agir(B, 'fleau'); await quand(() => B.st === 'arrache'); await pause(500); await photo('70_arrache'); await quand(() => B.st === 'fleau'); await pause(330); await photo('71_fleau'); await quand(() => B.coups === 2); await pause(150); await photo('72_fleau'); await pause(300); await photo('73_fleau'); await quand(() => B.st === 'epuise'); await pause(500); await photo('74_epuise');
  await quand(() => B.st === 'marche'); await pause(500); B.hp = 0; await pause(600); await photo('75_mort'); await pause(900); await photo('76_victoire');
}
clearInterval(soigner);
const joues = await p.evaluate(() => window.__jeu.sons?.joues || {}); console.log('sons joués : ' + Object.entries(joues).filter(([n]) => !n.startsWith('pas_')).map(([n, v]) => n + ' ' + v).join(', '));
console.log('images lentes : ' + ((await p.evaluate(() => window.__lentes)).join(', ') || 'aucune'));
console.log(erreurs ? erreurs + ' erreur(s)' : 'aucune erreur de page');
await nav.close(); await srv.fermer?.(); process.exit(erreurs ? 1 : 0);
