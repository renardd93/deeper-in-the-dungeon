// Point d'entrée : serveur HTTP (fichiers du client, modèles, données) + WebSocket (/ws) pour le jeu.

import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { join, normalize, extname, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { chargerDonnees, RACINE } from './donnees.js';
import { Salons } from './salons.js';

const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};

// Préfixe d'URL → dossier servi
const DOSSIERS = [
  ['/vendor/three/', join(RACINE, 'node_modules', 'three')],
  ['/shared/', join(RACINE, 'shared')],
  ['/data/', join(RACINE, 'data')],
  ['/', join(RACINE, 'client')],
];

function fichier(url) {
  const chemin = decodeURIComponent(url.split('?')[0]);
  for (const [prefixe, dossier] of DOSSIERS) {
    if (!chemin.startsWith(prefixe)) continue;
    let rel = chemin.slice(prefixe.length) || 'index.html';
    const complet = normalize(join(dossier, rel));
    if (!complet.startsWith(dossier + sep) && complet !== dossier) return null;
    try {
      const st = statSync(complet);
      if (st.isFile()) return { complet, st };
    } catch { /* suivant */ }
    return null;
  }
  return null;
}

export function demarrer(port = PORT) {
  const donnees = chargerDonnees();
  const salons = new Salons(donnees);

  const http = createServer((req, res) => {
    if (req.url === '/sante') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, ...salons.stats() }));
    }
    const f = req.method === 'GET' || req.method === 'HEAD' ? fichier(req.url) : null;
    if (!f) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
    const ext = extname(f.complet);
    res.writeHead(200, {
      'content-type': TYPES[ext] || 'application/octet-stream', 'content-length': f.st.size,
      'cache-control': ext === '.glb' || req.url.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(f.complet).pipe(res);
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });
  wss.on('connection', ws => salons.connexion(ws));

  // Garde les connexions vivantes derrière le proxy de Render
  const battement = setInterval(() => { for (const ws of wss.clients) ws.ping(); }, 25_000);
  battement.unref();

  return new Promise(ok => http.listen(port, () => {
    const fermer = () => new Promise(f => { salons.arreter(); clearInterval(battement); for (const ws of wss.clients) ws.terminate(); wss.close(); http.close(() => f()); });
    ok({ http, salons, port: http.address().port, fermer });
  }));
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  demarrer().then(({ port }) => console.log(`Deeper in the dungeon : http://localhost:${port}`));
}
