// Parade parfaite dans un navigateur sans fenêtre : chaque personnage esquive au clavier juste avant un coup de squelette,
// puis le saut du Gardien et un jet de la Matriarche. Une capture par étape (dossier CAPTURES) et contrôle des erreurs de page.
// Arguments : les personnages à essayer (tous par défaut). Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { demarrer } from '../server/index.js';

const DOSSIER = process.env.CAPTURES || '/tmp/shots';
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
let erreurs = 0;
const verifier = (ok, quoi) => { console.log(ok ? 'ok' : 'ÉCHEC', quoi); if (!ok) erreurs++; };
const pause = ms => new Promise(r => setTimeout(r, ms));

const PERSOS = process.argv.length > 2 ? process.argv.slice(2) : ['archer', 'barbare', 'mage', 'paladin'];
for (const perso of PERSOS) {
  const ctx = await nav.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on('pageerror', e => { erreurs++; console.log(perso, 'ERREUR PAGE', e.message); });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(perso, m.type(), m.text()); } });
  await p.goto(`http://localhost:${srv.port}/`);
  await p.evaluate(perso => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'e_' + perso, nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode: 1 })), perso);
  await p.reload(); await p.waitForSelector('#persos button');
  await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
  await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
  const P = [...srv.salons.salons.values()].map(s => s.partie).find(P => P?.joueurs.has('e_' + perso)), j = P.joueurs.get('e_' + perso);
  P.choisir(j.id, j.lv.choix[0]); await p.waitForFunction(() => document.getElementById('niveau').hidden);
  P.aSpawner = 99; P.attenteBoss = 1e9; P.spawnT = 1e9; P.tuerBoss = () => {};
  await p.evaluate(() => { const t = window.__textes = []; new MutationObserver(() => t.push(document.getElementById('parfait').textContent)).observe(document.getElementById('parfait'), { childList: true }); });
  await p.mouse.move(850, 390); await pause(3500);
  const placer = () => { P.mobs = []; Object.assign(j, { x: 480, y: 300, roll: 0, rollCd: 0, kx: 0, ky: 0, inv: 0, hp: j.st.pvMax, res: 60, imm: 0, parade: null }); };
  const photo = async nom => p.screenshot({ path: `${DOSSIER}/parade_${perso}_${nom}.png` });
  const parer = async (nom, ennemi) => {
    const hp = j.hp, avant = await p.evaluate(() => window.__textes.length);
    await p.keyboard.down('KeyD'); await p.keyboard.press('Space'); await pause(170); await photo(nom); await pause(120); await p.keyboard.up('KeyD'); await photo(nom + '_2');
    const lent = ennemi().fige > 0; await pause(400);
    const txt = await p.evaluate(n => window.__textes.slice(n), avant);
    verifier(lent && j.hp === hp && txt.length === 1 && /^Parade parfaite/.test(txt[0]), `${perso}, ${nom} : ${txt} (PV ${hp} → ${j.hp})`);
  };
  placer(); await pause(300);
  const m = P.ajouterMob('squelette', 452, 300); m.hp = m.max = 1e4; m.cd = 0.5; P.ajouterMob('squelette', 600, 420).hp = 1e4; await pause(370); await parer('squelette', () => m);
  placer(); await pause(300); P.creerBoss(P.confEpisode(), 1); P.spawnT = 1e9; j.inv = 0;
  Object.assign(P.boss, { x: 300, y: 300, sx: 300, sy: 300, tx: 470, ty: 300, ar: 95, st: 'wind', tm: 0.3, td: 0.65 }); await pause(510); await parer('gardien', () => P.boss);
  P.episode = 2; P.boss = null; placer(); Object.assign(j, { x: 440, y: 470 }); await pause(1200); P.creerBoss(P.confEpisode(), 1);
  Object.assign(P.boss, { x: 250, y: 330, z: 0, st: 'rec', tm: 9, td: 9 }); j.inv = 0; await pause(500);
  P.jets.push({ id: P.nid++, x: 440 - 200, y: 470, vx: 580, vy: 0, ang: 0, mult: 1, salve: 1 }); await pause(170); await parer('jet', () => P.boss);
  await ctx.close();
}
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
