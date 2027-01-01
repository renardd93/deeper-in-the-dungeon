// Photos des propositions : node photo.mjs planetaire,longuevue,porteciel,mangeur pres,astre 2216 1424, puis jeu,jeu2 2560 1440, puis node planche.mjs
// Images dans img/. Variables : JEU (dossier du jeu, deux niveaux plus haut par défaut), CHROME (chemin du navigateur).
import { createServer } from 'node:http'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { join, extname } from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
const ICI = fileURLToPath(new URL('.', import.meta.url)), JEU = process.env.JEU || fileURLToPath(new URL('../..', import.meta.url)), puppeteer = (await import(pathToFileURL(createRequire(JEU + '/package.json').resolve('puppeteer-core')))).default;
mkdirSync(join(ICI, 'img'), { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' }, D = [['/proto/', ICI], ['/aveugle/', JEU + '/outils/visuels-aveugle/'], ['/vendor/three/', JEU + '/node_modules/three/'], ['/shared/', JEU + '/shared/'], ['/', JEU + '/client/']];
const srv = createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]), [p, d] = D.find(([p]) => u.startsWith(p)); try { const b = readFileSync(join(d, u.slice(p.length))); s.writeHead(200, { 'content-type': T[extname(u)] || 'text/plain', 'cache-control': 'no-store' }); s.end(b); } catch { s.writeHead(404); s.end(); } });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const nav = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: 'new', args: ['--ignore-gpu-blocklist'] });
const p = await nav.newPage(); p.on('pageerror', e => console.log('ERREUR', e.message)); p.on('console', m => ['error', 'warn', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
await p.goto(`http://127.0.0.1:${srv.address().port}/proto/vue.html`); await p.waitForFunction('window.pret', { timeout: 60000 });
const [, , vs, plans, w = 1280, h = 720] = process.argv;
for (const v of vs.split(',')) for (const pl of plans.split(',')) { const n = await p.evaluate((v, pl, w, h) => window.prendre(v, pl, w, h), v, pl, Number(w), Number(h)); const d = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/png')); writeFileSync(join(ICI, 'img', `${v}_${pl}.png`), Buffer.from(d.split(',')[1], 'base64')); console.log(v, pl, n, 'triangles'); }
await nav.close(); srv.close();
