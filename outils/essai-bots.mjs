// Visite guidée des bots alliés dans un navigateur sans fenêtre : salon (ajout, personnage, retrait, ami qui prend une place),
// récompenses, puis un combat à chaque niveau. Une capture par étape (dossier CAPTURES) et un contrôle des erreurs de page.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique au lieu du rendu logiciel).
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
async function page(ctx, qui) {
  const p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: Number(process.env.ZOOM) || 1 });
  p.on('pageerror', e => { erreurs++; console.log(qui, 'ERREUR PAGE', e.message); });
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warn') { erreurs++; console.log(qui, m.type(), m.text()); } });
  return p;
}
const p = await page(nav, 'Alice');
const photo = async nom => { await p.screenshot({ path: `${DOSSIER}/b_${nom}.png` }); console.log('capture', nom); };
const lignes = q => q.$$eval('#s-joueurs li', l => l.map(e => ({ texte: e.querySelector('span').textContent, bot: e.className === 'bot', perso: e.querySelector('select')?.value, couleur: e.style.getPropertyValue('--c') })));
const attendre = (q, n) => q.waitForFunction(n => document.querySelectorAll('#s-joueurs li').length === n, {}, n);

// ---------- salon ----------
await p.goto(`http://localhost:${srv.port}/`);
await p.evaluate(() => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Alice', perso: 'archer', choix: ['arc_long', 'arc_long', 'arc_long'], pouvoirs: [], niveau: 4, episode: 1 })));
await p.reload(); await p.waitForSelector('#creer'); await p.click('#creer');
await p.waitForFunction(() => !document.getElementById('salon').hidden); await attendre(p, 1); await photo('01_salon');
for (let n = 2; n <= 4; n++) { await p.click('#s-bot'); await attendre(p, n); }
let l = await lignes(p); await photo('02_trois_bots');
verifier(l.filter(j => j.bot).map(j => j.perso).sort().join() === 'barbare,mage,paladin', 'un bot de chaque personnage manquant');
verifier(await p.$eval('#s-bot', b => b.hidden), 'pas de cinquième place');
await p.select('#s-joueurs li:nth-child(2) select', 'archer'); await p.waitForFunction(() => document.querySelector('#s-joueurs li:nth-child(2) select').value === 'archer');
await p.click('#s-joueurs li:nth-child(3) .retirer'); await attendre(p, 3); await p.click('#s-bot'); await attendre(p, 4);
l = await lignes(p); verifier(new Set(l.map(j => j.couleur)).size === 4, 'quatre couleurs différentes après un changement');
const q = await page(await nav.createBrowserContext(), 'Bob');
await q.goto(await p.$eval('#s-lien', e => e.value)); await q.type('#nom', 'Bob'); await q.click('#rejoindre');
await q.waitForFunction(() => !document.getElementById('salon').hidden); await attendre(q, 4);
l = await lignes(q); verifier(l.filter(j => j.bot).length === 2 && !l.some(j => j.perso) && await q.$eval('#s-bot', e => e.hidden), 'Bob prend la place d\'un bot et ne peut pas régler les autres');
await q.screenshot({ path: `${DOSSIER}/b_03_vu_par_bob.png` });
await q.click('#s-quitter'); await p.bringToFront(); await attendre(p, 3); await p.click('#s-bot'); await attendre(p, 4); await photo('04_pret');
l = await lignes(p); verifier(new Set(l.map(j => j.couleur)).size === 4, 'toujours quatre couleurs');

// ---------- partie ----------
await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true });
const P = [...srv.salons.salons.values()][0].partie, j = P.joueurs.get('essai'), bots = [...P.joueurs.values()].filter(o => o.bot);
verifier(bots.length === 3 && bots.every(b => b.profil.choix.length >= 3), 'les bots ont les récompenses de l\'hôte');
await pause(300); await p.click('#n-choix button'); await p.waitForFunction(() => document.getElementById('niveau').hidden);
await pause(6000); await photo('05_combat');
P.blesserJoueur(j, 1e4, 500, 300); await pause(700); await photo('06_a_terre');
await p.waitForFunction(() => window.__jeu.etat.dernier.j.find(o => o.id === 'essai').e === 'ok', { timeout: 15000 }).then(() => verifier(true, 'un bot la relève'), () => verifier(false, 'un bot la relève'));
await photo('07_relevee');
for (const { numero, nom } of P.d.episodes.episodes) {
  P.episode = numero; P.mobs = []; P.zones = []; P.boss = null; P.phase = 'niveau';
  for (const o of P.joueurs.values()) { P.genererNiveau(o); P.choisir(o.id, o.lv.choix[0]); }
  while (P.phase !== 'entree') await pause(50);
  j.inv = 1e9; P.aSpawner = 0; P.mobs = [];
  if (P.puits) { P.brisees = 2; [...P.joueurs.values()].forEach((a, i) => Object.assign(a, P.arene.seuil[i])); Object.assign(P.puits.t, { x: 480, y: 555 }); }      // niveau 7 : tout le monde passe le couloir
  for (let i = 0; i < 40 && !(P.boss?.hp < P.boss?.max); i++) await pause(500);
  await pause(1500); await photo(`08_niveau_${numero}`);
  verifier(P.boss && P.boss.hp < P.boss.max, `${nom} : les bots attaquent le boss (${Math.round(P.boss?.hp / P.boss?.max * 100)} % de sa vie)`);
}
await p.keyboard.press('Escape'); await p.click('#m-quitter'); await pause(300);
verifier(srv.salons.stats().joueurs === 0, 'les bots ne restent pas seuls dans le salon');
console.log(erreurs ? `ÉCHEC : ${erreurs} erreur(s)` : 'ok : aucune erreur');
process.exitCode = erreurs ? 1 : 0;
await nav.close(); await srv.fermer();
