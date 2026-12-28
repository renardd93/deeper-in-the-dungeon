// Test de bout en bout : serveur réel + 2 clients WebSocket (salon, code, lancement, jeu)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { demarrer } from '../server/index.js';

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const recus = [];
  const attentes = [];
  ws.on('message', b => {
    const m = JSON.parse(b);
    recus.push(m);
    for (const a of [...attentes]) if (a.f(m)) { attentes.splice(attentes.indexOf(a), 1); a.ok(m); }
  });
  return {
    ws, recus,
    ouvert: new Promise(ok => ws.on('open', ok)),
    envoyer: m => ws.send(JSON.stringify(m)),
    attendre: (f, ms = 3000) => new Promise((ok, ko) => {
      const deja = recus.find(f); if (deja) return ok(deja);
      const t = setTimeout(() => ko(new Error('délai dépassé : ' + f)), ms);
      attentes.push({ f, ok: m => { clearTimeout(t); ok(m); } });
    }),
  };
}

test('salon avec code, 2 joueurs, level up, combat et états diffusés', async () => {
  const srv = await demarrer(0);
  try {
    const sante = await (await fetch(`http://localhost:${srv.port}/sante`)).json();
    assert.equal(sante.ok, true);
    const page = await fetch(`http://localhost:${srv.port}/`);
    assert.equal(page.status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/modeles/archer.glb`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/vendor/three/build/three.module.js`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/../package.json`)).status, 404);

    const a = client(srv.port), b = client(srv.port);
    await Promise.all([a.ouvert, b.ouvert]);
    a.envoyer({ t: 'creer', profil: { id: 'pa', nom: 'Alice' } });
    const { code } = await a.attendre(m => m.t === 'bienvenue');
    assert.match(code, /^[A-Z2-9]{5}$/);

    b.envoyer({ t: 'rejoindre', code: 'XXXXX', profil: { id: 'pb', nom: 'Bob' } });
    await b.attendre(m => m.t === 'erreur');
    b.envoyer({ t: 'rejoindre', code: code.toLowerCase(), profil: { id: 'pb', nom: 'Bob' } });
    await b.attendre(m => m.t === 'bienvenue');
    const salon = await a.attendre(m => m.t === 'salon' && m.joueurs.length === 2);
    assert.equal(salon.hote, 'pa');

    a.envoyer({ t: 'lancer' });
    await a.attendre(m => m.t === 'erreur' && /prêt/.test(m.m));
    b.envoyer({ t: 'pret', v: true });
    await a.attendre(m => m.t === 'salon' && m.joueurs.find(j => j.id === 'pb')?.pret);
    // Alice prend le barbare dans le salon : profil nettoyé (une récompense d'archer est refusée), visible par Bob
    a.envoyer({ t: 'perso', profil: { id: 'autre', nom: 'X', perso: 'barbare', choix: ['arc_long', 'hache_lourde'] } });
    const vu = await b.attendre(m => m.t === 'salon' && m.joueurs.find(j => j.id === 'pa')?.perso === 'barbare');
    assert.deepEqual(vu.joueurs.map(j => [j.id, j.nom, j.perso, j.niveau]), [['pa', 'Alice', 'barbare', 2], ['pb', 'Bob', 'archer', 1]]);
    a.envoyer({ t: 'lancer' });
    await Promise.all([a.attendre(m => m.t === 'debut'), b.attendre(m => m.t === 'debut')]);

    const sa = await a.attendre(m => m.t === 's' && m.moi?.lv);
    const sb = await b.attendre(m => m.t === 's' && m.moi?.lv);
    assert.equal(sa.ph, 'niveau');
    a.envoyer({ t: 'choix', id: sa.moi.lv.c[0] });
    b.envoyer({ t: 'choix', id: sb.moi.lv.c[1] });
    const prof = await a.attendre(m => m.t === 'profil');
    assert.equal(prof.profil.niveau, 3); assert.equal(prof.profil.perso, 'barbare');
    await a.attendre(m => m.t === 's' && m.ph === 'entree');

    // Alice marche vers l'est pendant ~1 s : le serveur accuse réception et la position change
    const x0 = a.recus.filter(m => m.t === 's').at(-1).j.find(j => j.id === 'pa').x;
    for (let i = 1; i <= 30; i++) { a.envoyer({ t: 'in', seq: i, mx: 1, my: 0, aim: 0 }); await new Promise(r => setTimeout(r, 33)); }
    const s = await a.attendre(m => m.t === 's' && m.moi.ack === 30, 2000);
    const x1 = s.j.find(j => j.id === 'pa').x;
    assert.ok(x1 - x0 > 145, `Alice a avancé (${x0} → ${x1})`);
    // Bob voit Alice au même endroit
    const vuParB = await b.attendre(m => m.t === 's' && m.tick >= s.tick);
    assert.ok(Math.abs(vuParB.j.find(j => j.id === 'pa').x - x1) < 1);
    // Le Gardien et les squelettes apparaissent
    await a.attendre(m => m.t === 's' && m.b, 4000);
    await a.attendre(m => m.t === 's' && m.m.length > 0, 4000);

    // Reconnexion : Bob se déconnecte puis revient avec le même profil et garde sa place
    b.ws.close();
    await a.attendre(m => m.t === 'salon' && m.joueurs.find(j => j.id === 'pb' && !j.connecte));
    const b2 = client(srv.port); await b2.ouvert;
    b2.envoyer({ t: 'rejoindre', code, profil: { id: 'pb', nom: 'Bob' } });
    await b2.attendre(m => m.t === 'debut');
    await b2.attendre(m => m.t === 's' && m.ph === 'boss');

    // Départ volontaire : la place de Bob est libérée tout de suite, Alice continue, puis Bob ouvre un autre salon
    b2.envoyer({ t: 'quitter' });
    const apres = await a.attendre(m => m.t === 'salon' && m.enJeu && m.joueurs.length === 1);
    assert.deepEqual(apres.joueurs.map(j => j.id), ['pa']);
    const n = a.recus.length;
    await new Promise(r => setTimeout(r, 200));
    const suite = a.recus.slice(n).filter(m => m.t === 's').at(-1);
    assert.deepEqual(suite.j.map(j => j.id), ['pa']);
    b2.envoyer({ t: 'creer', profil: { id: 'pb', nom: 'Bob' } });
    await b2.attendre(m => m.t === 'bienvenue' && m.code !== code);

    // L'hôte quitte à son tour : le salon se vide sans erreur
    a.envoyer({ t: 'quitter' });
    a.envoyer({ t: 'creer', profil: { id: 'pa', nom: 'Alice' } });
    await a.attendre(m => m.t === 'bienvenue' && m.code !== code);
    a.ws.close(); b2.ws.close();
  } finally {
    await srv.fermer();
  }
});

test('la partie avance à la vitesse réelle, même avec un minuteur irrégulier', async () => {
  const srv = await demarrer(0);
  try {
    let pas = 0; srv.salons.tick = n => { pas += n; };
    const t0 = performance.now(); await new Promise(ok => setTimeout(ok, 2000));
    const vitesse = pas / 30 / ((performance.now() - t0) / 1000);
    assert.ok(vitesse > 0.95 && vitesse < 1.05, `vitesse ${vitesse.toFixed(3)}`);
  } finally { await srv.fermer(); }
});
