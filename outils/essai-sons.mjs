// Écoute automatique d'une partie dans Chrome headless : pour chaque niveau, un joueur et trois bots affrontent le boss (phase 1, phase 2,
// puis sa mort), le son du jeu est enregistré et mesuré, et la liste des bruitages joués ou jamais entendus est affichée.
// Variables : CHROME (chemin du navigateur), GPU=1 (carte graphique), NIVEAUX (« 12345678 » par défaut), DUREE (secondes par phase, 35),
// PERSO (archer), CAPTURES (dossier où écrire niveau1.wav, …), SEUL=1 (sans bots, et le joueur est tenu loin du boss : le Gardien saute et charge au lieu de tourbillonner),
// PRESSE=1 (niveau 4 : le centaure enchaîne ses attaques sans souffler, rue au début de chaque phase, et un bot tombe).
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { demarrer } from '../server/index.js';
import { BRUITAGES } from '../client/js/bruitages.js';
import { ARENES } from '../client/js/sons.js';

const DOSSIER = process.env.CAPTURES || '/tmp/sons', DUREE = Number(process.env.DUREE || 35) * 1000;
mkdirSync(DOSSIER, { recursive: true });
const srv = await demarrer(0);
const args = ['--no-sandbox', '--ignore-gpu-blocklist', '--mute-audio'];      // rien ne sort des haut-parleurs : le son est relevé dans la page
if (!process.env.GPU) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args });
const pause = ms => new Promise(r => setTimeout(r, ms));
let erreurs = 0;

for (const n of [...(process.env.NIVEAUX || '12345678')].map(Number)) {
  const ctxNav = await nav.createBrowserContext(), p = await ctxNav.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on('pageerror', e => { erreurs++; console.log('ERREUR PAGE', e.message); });
  p.on('console', m => { if (['error', 'warn'].includes(m.type()) && !m.text().includes('ScriptProcessorNode')) { erreurs++; console.log(m.type(), m.text()); } });
  await p.evaluateOnNewDocument((perso, episode) => localStorage.setItem('deeper-profil', JSON.stringify({ id: 'essai', nom: 'Essai', perso, choix: [], pouvoirs: [], niveau: 1, episode })), process.env.PERSO || 'archer', n);
  const t0 = Date.now();
  await p.goto(`http://localhost:${srv.port}/`);
  await p.click('#creer'); await p.waitForFunction(() => !document.getElementById('salon').hidden);
  if (!process.env.SEUL) for (let i = 1; i <= 3; i++) { await p.click('#s-bot'); await p.waitForFunction(k => document.querySelectorAll('#s-joueurs li').length > k, {}, i); }
  await p.waitForFunction(() => window.__jeu.sons.banque.size > 60, { timeout: 60000 }); console.log(`\nNiveau ${n} : sons communs prêts en ${Date.now() - t0} ms`);
  // Enregistreur branché sur la sortie du jeu
  await p.evaluate(() => {
    const a = window.__jeu.sons.audio, s = a.ctx.createScriptProcessor(4096, 2, 2), l = window.__piste = [];
    s.onaudioprocess = e => l.push([e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()]);
    a.sortie.connect(s); s.connect(a.ctx.destination);
    const f = window.__jeu.sons.image; window.__cout = { t: 0, n: 0, pire: 0 };      // temps pris par le moteur de sons à chaque image
    window.__jeu.sons.image = (...x) => { const t = performance.now(), c = window.__cout; f(...x); const d = performance.now() - t; c.t += d; c.n++; c.pire = Math.max(c.pire, d); };
  });
  await p.click('#s-lancer'); await p.waitForSelector('#n-choix button', { visible: true }); await pause(1200); await p.click('#n-choix button');
  await p.waitForFunction(() => document.getElementById('niveau').hidden);
  const P = [...srv.salons.salons.values()].at(-1).partie, j = [...P.joueurs.values()].find(j => !j.bot);
  let fond = 1;      // vie du boss tenue au-dessus de ce seuil
  const tenir = setInterval(() => { for (const q of P.joueurs.values()) if (q.etat === 'ok') q.hp = Math.max(q.hp, q.st.pvMax * 0.35); if (P.boss && fond) P.boss.hp = Math.max(P.boss.hp, P.boss.max * fond); }, 20);
  if (P.puits) { P.mobs = []; P.brisees = 2; P.arene.seuil.forEach((q, i) => { const a = [...P.joueurs.values()][i]; if (a) Object.assign(a, q); }); Object.assign(P.puits.t, { x: 480, y: 555 }); }      // niveau 7 : tout le monde passe le couloir
  while (!P.boss) await pause(30);
  await p.mouse.move(640, 300); await p.mouse.down();
  const touches = ['w', 'd', 's', 'a'];
  let presse = null;
  const jouer = async duree => {
    const fin = Date.now() + duree, debut = Date.now(); let i = 0;
    if (process.env.PRESSE && duree > 3000) {
      clearInterval(presse); const tombe = [...P.joueurs.values()].find(q => q.bot && q.etat === 'ok'); if (tombe) P.tomber(tombe);
      presse = setInterval(() => { const b = P.boss; if (!b) return; if (Date.now() - debut < 3000) { if (b.st === 'galop' || b.st === 'trot') { b.st = 'trot'; b.tm = 1; b.ruadeCd = 0; Object.assign(j, { x: b.x - Math.cos(b.face) * 66, y: b.y - Math.sin(b.face) * 66 }); } } else if (b.st === 'galop' || b.st === 'trot') b.tm = Math.min(b.tm, 0.25); }, 10);
    }
    while (Date.now() < fin) {
      const t = touches[i++ % 4]; await p.keyboard.down(t);
      const b = P.boss;
      if (process.env.SEUL && b && Math.hypot(b.x - j.x, b.y - j.y) < 230) { const M = P.arene.murs; Object.assign(j, { x: b.x > P.arene.centre.x ? M.x0 + 60 : M.x1 - 60, y: P.arene.centre.y }); }
      if (b) { const q = await p.evaluate((x, y) => window.__jeu.rendu.versEcran(x, y, 1.1), b.x, b.y); await p.mouse.move(Math.max(5, Math.min(1275, q.x)), Math.max(5, Math.min(715, q.y))); }
      if (i % 3 === 0) await p.keyboard.press('Space'); if (i % 4 === 0) await p.keyboard.press(['q', 'e', 'r'][i / 4 % 3 | 0]);
      await pause(450); await p.keyboard.up(t);
    }
  };
  fond = 0.8; await jouer(DUREE);
  fond = 0; P.boss.hp = P.boss.max * 0.5; fond = 0.4; await jouer(DUREE);
  fond = 0; P.boss.hp = 1; const fin = Date.now() + 15000;
  while (P.phase === 'boss' && Date.now() < fin) { if (P.boss.nova) P.boss.nova.t = Math.min(P.boss.nova.t, 4); else if (P.boss.novaFaite) P.boss.hp = 1; await jouer(500); }      // niveau 8 : sa supernova, écourtée
  await pause(5500); await p.mouse.up(); clearInterval(tenir); clearInterval(presse);

  const r = await p.evaluate(() => {
    const s = window.__jeu.sons, l = window.__piste, N = l.length * 4096, taux = s.audio.ctx.sampleRate, o = new Int16Array(N * 2);
    let m = 0, haut = 0; const forts = [];
    l.forEach((b, k) => { let e = 0; for (let i = 0; i < 4096; i++) for (let v = 0; v < 2; v++) { const x = b[v][i]; m = Math.max(m, Math.abs(x)); if (Math.abs(x) > 0.99) haut++; e += x * x; o[(k * 4096 + i) * 2 + v] = Math.max(-1, Math.min(1, x)) * 32767; } forts.push(Math.sqrt(e / 8192)); });
    let t = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
    return { taux, cout: window.__cout, joues: s.joues, crete: m, haut, forts, son: btoa(t), fps: document.getElementById('fps').textContent, etat: s.audio.ctx.state };
  });
  const pcm = Buffer.from(r.son, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(r.taux, 24); h.writeUInt32LE(r.taux * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  writeFileSync(`${DOSSIER}/niveau${n}.wav`, Buffer.concat([h, pcm]));
  const tri = [...r.forts].sort((a, b) => a - b), db = v => (20 * Math.log10(v + 1e-9)).toFixed(1);
  console.log(`${(pcm.length / 4 / r.taux).toFixed(0)} s enregistrées (${r.fps.replaceAll('\n', ' · ')}), crête ${db(r.crete)} dB, échantillons écrêtés ${r.haut}, volume moyen ${db(Math.sqrt(tri.reduce((s, v) => s + v * v, 0) / tri.length))} dB, moments forts (95 %) ${db(tri[tri.length * 0.95 | 0])} dB, calmes (10 %) ${db(tri[tri.length * 0.1 | 0])} dB`);
  console.log(`moteur de sons : ${(r.cout.t / r.cout.n).toFixed(3)} ms par image en moyenne, pire ${r.cout.pire.toFixed(1)} ms`);
  const g = BRUITAGES[Object.values(ARENES)[n - 1]];
  console.log('joués :', Object.entries(r.joues).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log('jamais entendus à ce niveau :', Object.keys(g).filter(k => !r.joues[k]).join(', ') || 'aucun');
  await ctxNav.close();
}
await nav.close(); await srv.fermer();
console.log(erreurs ? `\n${erreurs} erreur(s) de page` : '\nAucune erreur de page');
process.exit(erreurs ? 1 : 0);
