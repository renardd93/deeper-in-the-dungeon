// Essai de bout en bout dans Chrome headless : 2 joueurs (le 2e dans un contexte privé) créent/rejoignent un salon, choisissent un level up et jouent.
import puppeteer from 'puppeteer-core';
import { demarrer } from '../server/index.js';
const srv = await demarrer(0);
import { mkdirSync } from 'node:fs'; mkdirSync(process.env.CAPTURES || '/tmp/shots', { recursive: true });
const url = `http://localhost:${srv.port}/`;
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ouvrir = async nom => {
  const p = await nav.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on('console', m => { if (m.type() !== 'debug') console.log(nom, m.type(), m.text()); });
  p.on('pageerror', e => console.log(nom, 'ERREUR PAGE', e.message));
  await p.goto(url); await p.waitForSelector('#creer'); return p;
};
const pause = ms => new Promise(r => setTimeout(r, ms));
const a = await ouvrir('A');
await a.type('#nom', 'Alice'); await a.click('#creer');
await a.waitForFunction(() => !document.getElementById('salon').hidden);
const lien = await a.$eval('#s-lien', e => e.value);
console.log('lien', lien);
await a.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/1_salon.png' });
const b = await (await nav.createBrowserContext()).newPage(); await b.setViewport({ width: 1280, height: 720 });
b.on('pageerror', e => console.log('B ERREUR PAGE', e.message));
await b.goto(lien); await b.waitForSelector('#nom'); await b.type('#nom', 'Bob'); await b.click('#rejoindre');
await b.waitForFunction(() => !document.getElementById('salon').hidden);
await b.click('#s-pret');
await a.waitForFunction(() => !document.getElementById('s-lancer').disabled);
await a.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/2_salon2.png' });
await a.click('#s-lancer');
await a.waitForFunction(() => !document.getElementById('niveau').hidden && document.querySelectorAll('#n-choix button').length === 4, { timeout: 10000 });
await pause(1500);
await a.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/3_niveau.png' });
await a.click('#n-choix button'); await b.waitForSelector('#n-choix button'); await b.click('#n-choix button:nth-child(2)');
await a.waitForFunction(() => document.getElementById('niveau').hidden, { timeout: 5000 });
// Alice marche à droite en tirant
await a.mouse.move(900, 380);
await a.keyboard.down('KeyD'); await a.mouse.down();
await pause(1200);
await a.keyboard.up('KeyD');
await pause(2500);
await a.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/4_jeu.png' });
await a.mouse.up();
const info = await a.evaluate(() => { const e = window.__jeu.etat; return { ph: e.dernier.ph, pred: e.pred && [e.pred.x, e.pred.y], srv: e.dernier.j.map(j => [j.id, j.x, j.y, j.e]), mobs: e.dernier.m.length, attente: e.enAttente.length }; });
console.log(JSON.stringify(info));
await pause(3000);
await b.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/5_bob.png' });
// Menu Échap : Bob l'ouvre, le referme, puis quitte ; Alice reste en jeu
const verifier = (ok, quoi) => { console.log(ok ? 'ok' : 'ÉCHEC', quoi); if (!ok) process.exitCode = 1; };
const cache = (p, id) => p.$eval('#' + id, e => e.hidden);
await b.bringToFront();
await b.keyboard.down('KeyD');
await b.keyboard.press('Escape');
verifier(!(await cache(b, 'menu')), 'Échap ouvre le menu');
const envois = await b.evaluate(() => new Promise(r => {
  const recu = [], envoi = WebSocket.prototype.send;
  WebSocket.prototype.send = function (m) { const e = JSON.parse(m); if (e.t === 'in') recu.push(e); return envoi.call(this, m); };
  // le rendu logiciel est lent : on attend 5 entrées (10 s au plus)
  const t0 = Date.now(), i = setInterval(() => {
    if (recu.length < 5 && Date.now() - t0 < 10000) return;
    clearInterval(i); WebSocket.prototype.send = envoi; r(recu);
  }, 50);
}));
verifier(envois.length > 0 && envois.every(e => e.mx === 0 && e.my === 0 && !e.fire), `les commandes sont relâchées (${envois.length} envois)`);
await b.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/6_menu.png' });
await b.keyboard.up('KeyD');
await b.keyboard.press('Escape');
verifier(await cache(b, 'menu') && !(await cache(b, 'hud')), 'Échap referme le menu');
await b.keyboard.press('Escape'); await b.click('#m-reprendre');
verifier(await cache(b, 'menu') && !(await cache(b, 'hud')), 'Reprendre referme le menu');
await b.keyboard.press('Escape'); await b.click('#m-quitter');
await pause(1000);
verifier(!(await cache(b, 'accueil')) && await cache(b, 'hud') && await cache(b, 'niveau') && await cache(b, 'menu'), 'Quitter ramène à l\'accueil');
verifier(!new URL(b.url()).search, 'le lien du salon est retiré de l\'adresse');
verifier(await b.$eval('#noms', e => e.children.length === 0), 'plus de noms affichés');
await b.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/7_accueil.png' });
verifier(await a.evaluate(() => { const e = window.__jeu.etat; return e.enJeu && e.dernier.j.length === 1 && e.salon.joueurs.length === 1; }), 'Alice continue sans Bob');
// Bob relance une nouvelle partie dans la foulée, puis ouvre et quitte le menu pendant le choix de niveau
await b.click('#creer'); await b.waitForFunction(() => !document.getElementById('salon').hidden);
await b.click('#s-lancer'); await b.waitForSelector('#n-choix button:not(:disabled)', { visible: true });
await b.keyboard.press('Escape');
verifier(!(await cache(b, 'menu')), 'le menu s\'ouvre aussi pendant le choix de niveau');
await b.screenshot({ path: (process.env.CAPTURES || '/tmp/shots') + '/8_menu_niveau.png' });
await b.click('#m-quitter'); await pause(500);
verifier(!(await cache(b, 'accueil')) && await cache(b, 'niveau'), 'Quitter pendant le choix de niveau');
await nav.close(); await srv.fermer();
