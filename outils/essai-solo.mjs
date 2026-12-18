// Essai rapide à 1 joueur : lance un épisode, attend, capture l'écran et l'état des archers
import puppeteer from 'puppeteer-core';
import { demarrer } from '../server/index.js';
const srv = await demarrer(0);
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await nav.newPage(); await p.setViewport({ width: 1280, height: 720 });
p.on('pageerror', e => console.log('ERREUR PAGE', e.message));
p.on('console', m => m.type() === 'error' || m.type() === 'warn' ? console.log(m.type(), m.text()) : 0);
await p.goto(`http://localhost:${srv.port}/`);
await p.type('#nom', 'Solo'); await p.click('#creer');
await p.waitForFunction(() => !document.getElementById('salon').hidden);
await p.click('#s-lancer');
await p.waitForSelector('#n-choix button', { visible: true });
await p.click('#n-choix button');
await p.waitForFunction(() => document.getElementById('niveau').hidden);
if (process.env.BOSS) for (const s of srv.salons.salons.values()) { s.partie.aSpawner = 0; s.partie.mobs = []; }
await new Promise(r => setTimeout(r, Number(process.env.ATTENTE || 1500)));
await p.screenshot({ path: process.env.SORTIE || '/tmp/shots/solo.png' });
console.log(await p.evaluate(() => JSON.stringify(window.__jeu.etat.dernier.j)));
await nav.close(); await srv.fermer();
