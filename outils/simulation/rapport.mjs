// Rapport d'un lot de parties : une page HTML autonome, à ouvrir d'un double-clic.
import { ecart } from './resume.mjs';

const e = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const nombre = v => (Math.round(v * 10) / 10).toLocaleString('fr-FR');
export const duree = v => { const s = Math.round(v); return s < 60 ? s + ' s' : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`; };
const entier = v => Math.round(v).toLocaleString('fr-FR'), pourcent = v => Math.round(v) + ' %', pv = v => entier(v) + ' PV';
const pluriel = (n, mot) => `${nombre(n)} ${mot}${n >= 2 ? 's' : ''}`;

// Mesures du tableau principal (avec une barre), puis celles du second tableau : [clé, titre, mise en forme, explication]
const BARRES = [
  ['premier', 'Réussi du premier coup', pourcent, 'Part des parties où le groupe gagne l\'épisode à sa première tentative'],
  ['morts', 'Morts', nombre, 'Joueurs tombés que personne n\'a relevés. Un groupe vaincu compte pour quatre morts'],
  ['temps', 'Temps de jeu', duree, 'Toutes les tentatives, attente après une défaite comprise'],
  ['perdus', 'PV perdus', entier, 'Les quatre joueurs ensemble, toutes tentatives comprises'],
];
const DETAILS = [
  ['combats', 'Tentatives', nombre, 'Combats nécessaires pour gagner l\'épisode'],
  ['victoire', 'Combat gagné', duree, 'Durée de la tentative réussie'],
  ['intensite', 'PV perdus par minute', entier, 'Violence du combat, quel que soit le nombre de tentatives'],
  ['amis', 'dont tir ami', entier, 'PV perdus sous les coups des alliés'],
  ['soins', 'PV soignés', entier, 'Paladin, potions, régénération et soif de sang'],
  ['chutes', 'Mises à terre', nombre, 'Joueurs tombés à 0 PV, relevés ou non'],
  ['releves', 'Relevés', nombre, 'Joueurs remis debout par un allié'],
  ['parades', 'Parades parfaites', nombre, 'Esquives au dernier moment'],
];

const STYLE = `:root{color-scheme:light dark;--fond:light-dark(#fff,#170e13);--encre:light-dark(#22131b,#f3e9ec);--doux:light-dark(#6f5a64,#b09aa4);--trait:light-dark(#eadfe3,#3a2831);--barre:light-dark(#c42a45,#e2566c);--piste:light-dark(#f7edf0,#291a21);--bande:#4a1029;--sur:#fff}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--fond);color:var(--encre);font:16px/1.5 "Alegreya Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow-x:clip}
header{background:var(--bande);color:var(--sur)}header>div,section{max-width:1240px;margin:auto;padding:28px 20px}header>div{padding-block:40px 34px}
h1,h2{font-family:"Grenze Gotisch","Alegreya Sans",serif;line-height:1.05;margin:0;font-weight:700}h1{font-size:clamp(34px,5.4vw,52px);max-width:22ch;text-wrap:balance}h2{font-size:32px;margin-bottom:6px}h3{margin:0;font-size:19px;line-height:1.2}p{max-width:70ch;margin:8px 0}
.chiffres{display:flex;flex-wrap:wrap;gap:18px 44px;margin:26px 0 0}.chiffres b{display:block;font-size:30px;line-height:1.1}.chiffres span{opacity:.85}
.note{color:var(--doux)}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:10px 14px 10px 0;border-top:1px solid var(--trait);vertical-align:top;font-weight:400}thead th{border:0;color:var(--doux);font-size:15px;vertical-align:bottom;line-height:1.25}.name{font-weight:700;min-width:150px}.name small{display:block;font-weight:400;color:var(--doux);font-size:14px}
.n{text-align:right;white-space:nowrap}.v{font-weight:700;white-space:nowrap}.b{height:10px;background:var(--piste);border-radius:0 4px 4px 0;margin-top:5px;min-width:90px}.b i{display:block;height:100%;background:var(--barre);border-radius:0 4px 4px 0;min-width:0}
.d{display:block;font-size:14px;color:var(--doux);font-weight:400;white-space:nowrap}.d b{color:var(--encre)}
.cartes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:36px 44px;margin-top:20px}.cartes article{border-top:3px solid var(--encre);padding-top:12px}.cause{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;margin-top:9px}.cause .b{grid-column:1/-1;margin-top:3px}.cartes table{margin-top:16px}.cartes td,.cartes th{padding-block:5px}
code{font-size:14px;overflow-wrap:anywhere}li{margin:5px 0;max-width:80ch}[data-t]{cursor:help}#bulle{position:fixed;z-index:9;max-width:280px;padding:8px 11px;border-radius:6px;background:var(--encre);color:var(--fond);font-size:14px;line-height:1.35;pointer-events:none}
@media(max-width:600px){table{font-size:14px}th,td{padding-right:8px}.b{min-width:0}thead th{font-size:13px}.scroll .name{position:sticky;left:0;min-width:0;width:29vw;background:var(--fond)}.scroll .name small{font-size:12.5px}}`;

const SCRIPT = `{const B=document.getElementById('bulle');const voir=(c,x,y)=>{B.textContent=c.dataset.t;B.hidden=false;const r=B.getBoundingClientRect();B.style.left=Math.max(8,Math.min(innerWidth-r.width-8,x+12))+'px';B.style.top=(y+18+r.height>innerHeight?y-r.height-10:y+18)+'px'};
addEventListener('pointermove',e=>{const c=e.target.closest?.('[data-t]');c?voir(c,e.clientX,e.clientY):B.hidden=true});addEventListener('focusin',e=>{const c=e.target.closest('[data-t]');if(c){const r=c.getBoundingClientRect();voir(c,r.left,r.bottom-14)}else B.hidden=true});addEventListener('scroll',()=>{B.hidden=true},true)}`;

/** Écrit le rapport. R : resumer(lot) ; C : lot auquel on compare { nom, date, parties, resume, reglages, code }, ou null */
export function ecrireRapport(lot, R, C) {
  const avant = (k, ep) => C?.resume.episodes.find(q => q.numero === ep.numero)?.mesures[k];
  const marge = (m, f) => (m.n > 1 ? `En général entre ${f(Math.max(0, m.m - 2 * m.e))} et ${f(m.m + 2 * m.e)}, d'après ${m.n} parties` : '');
  const delta = (k, ep, f) => {
    if (!C) return '';
    const a = avant(k, ep), d = ecart(ep.mesures[k], a);
    if (!d) return '';
    return `<span class="d">${d.net ? `<b>${d.d > 0 ? '+' : '−'}${f(Math.abs(d.d))}</b>, avant ${f(a.m)}` : 'pas d\'écart net'}</span>`;
  };
  const max = Object.fromEntries(BARRES.map(([k]) => [k, k === 'premier' ? 100 : Math.max(...R.episodes.map(q => q.mesures[k].m)) || 1]));
  const pire = [...R.episodes].sort((a, b) => b.mesures.morts.m - a.mesures.morts.m)[0], P = R.partie, noms = lot.reglages.personnages;
  const titre = pire.mesures.morts.m > 0.05 ? `Le niveau ${pire.numero} est le plus meurtrier : ${pluriel(pire.mesures.morts.m, 'mort')} par partie` : 'Aucun niveau ne fait de morts';
  const jour = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  const ligne = ep => `<tr><th class="name" scope="row">${ep.numero}. ${e(ep.boss)}<small>${e(ep.nom)}</small></th>${BARRES.map(([k, , f]) => { const m = ep.mesures[k]; return `<td tabindex="0" data-t="${e(marge(m, f))}"><span class="v">${f(m.m)}</span><div class="b"><i style="width:${(m.m / max[k] * 100).toFixed(1)}%"></i></div>${delta(k, ep, f)}</td>`; }).join('')}</tr>`;
  const ligne2 = ep => `<tr><th class="name" scope="row">${ep.numero}. ${e(ep.boss)}</th>${DETAILS.map(([k, , f]) => { const m = ep.mesures[k]; return `<td class="n">${m.m === null ? '–' : f(m.m)}${m.m === null ? '' : delta(k, ep, f)}</td>`; }).join('')}<td class="n">${ep.reste.n ? pourcent(ep.reste.m) : '–'}</td></tr>`;
  const carte = ep => {
    const l = ep.causes.slice(0, 7), autres = ep.causes.slice(7);
    if (autres.length) l.push({ nom: `${autres.length} autre${autres.length > 1 ? 's' : ''}`, part: autres.reduce((n, c) => n + c.part, 0), pv: autres.reduce((n, c) => n + c.pv, 0), chutes: autres.reduce((n, c) => n + c.chutes, 0) });
    const haut = Math.max(...l.map(c => c.part)) || 1;
    return `<article><h3>${ep.numero}. ${e(ep.boss)}</h3>${l.map(c => `<div class="cause" tabindex="0" data-t="${e(`${pv(c.pv)} et ${pluriel(c.chutes, 'mise')} à terre par partie`)}"><span>${e(c.nom)}</span><span class="v">${pourcent(c.part)}</span><div class="b"><i style="width:${(c.part / haut * 100).toFixed(1)}%"></i></div></div>`).join('')}
<table><thead><tr><th>Personnage</th><th class="n">PV perdus</th><th class="n">Mises à terre</th><th class="n">Morts</th><th class="n">Part des dégâts au boss</th></tr></thead><tbody>${R.persos.map(p => { const j = ep.joueurs[p]; return `<tr><td>${e(noms[p].nom)}</td><td class="n">${entier(j.perdus.m)}</td><td class="n">${nombre(j.chutes.m)}</td><td class="n">${nombre(j.morts.m)}</td><td class="n">${pourcent(j.degats.m)}</td></tr>`; }).join('')}</tbody></table></article>`;
  };
  const valeur = v => (v === undefined ? 'absent' : JSON.stringify(v));
  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Parties simulées</title>
<meta name="claude:search" content="Statistiques d'équilibrage du jeu Deeper in the dungeon, tirées de parties entières simulées avec quatre bots : réussite, morts, temps de jeu et PV perdus à chaque épisode, origine des dégâts et rôle de chaque personnage.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;700&family=Grenze+Gotisch:wght@700&display=swap"><style>${STYLE}</style></head><body>
<header><div><h1>${e(titre)}</h1><p>${R.parties} parties simulées à quatre (${R.persos.map(p => e(noms[p].nom.toLowerCase())).join(', ')}), du niveau 1 à la fin du jeu. ${jour(lot.date)}${lot.nom ? `, « ${e(lot.nom)} »` : ''}${lot.vifs ? ', bots vifs' : ''}.</p>
<div class="chiffres">${[[duree(P.temps.m ?? 0), 'de combat pour finir le jeu'], [nombre(P.morts.m ?? 0), 'morts par partie'], [nombre((P.combats.m ?? 0) - R.episodes.length), 'défaites du groupe par partie'], [entier(P.perdus.m ?? 0), 'PV perdus par partie'], [`${R.finies} sur ${R.parties}`, 'parties menées jusqu\'au bout']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div></div></header>
<section><h2>Épisode par épisode</h2><p class="note">Moyennes par partie, toutes tentatives comprises : un groupe vaincu recommence le même épisode.${C ? ` Comparé à « ${e(C.nom)} » (${jour(C.date)}, ${C.parties} parties) : un écart n'est donné que s'il est trop grand pour venir du hasard.` : ''}</p>
<div class="scroll"><table><thead><tr><th class="name">Épisode</th>${BARRES.map(([, t, , x]) => `<th data-t="${e(x)}">${t}</th>`).join('')}</tr></thead><tbody>${R.episodes.map(ligne).join('')}</tbody></table></div></section>
${C ? `<section><h2>Ce qui a changé depuis « ${e(C.nom)} »</h2>${C.code ? '<p>Le code du jeu (server ou shared) a changé aussi.</p>' : ''}${C.reglages.length ? `<ul>${C.reglages.slice(0, 60).map(([k, a, b]) => `<li><code>${e(k)}</code> : ${e(valeur(a))} → <b>${e(valeur(b))}</b></li>`).join('')}</ul>${C.reglages.length > 60 ? `<p>Et ${C.reglages.length - 60} autres.</p>` : ''}` : `<p>Aucun réglage de data/*.json.</p>`}</section>` : ''}
<section><h2>D'où viennent les PV perdus</h2><p class="note">Part de chaque attaque dans les PV perdus à cet épisode, et ce que subit et inflige chaque personnage, en moyenne par partie.</p><div class="cartes">${R.episodes.map(carte).join('')}</div></section>
<section><h2>Les autres mesures</h2><div class="scroll"><table><thead><tr><th class="name">Épisode</th>${DETAILS.map(([, t, , x]) => `<th class="n" data-t="${e(x)}">${t}</th>`).join('')}<th class="n" data-t="Vie qui restait au boss quand le groupe a été vaincu">Vie du boss aux défaites</th></tr></thead><tbody>${R.episodes.map(ligne2).join('')}</tbody></table></div></section>
<section><h2>Comment lire ces chiffres</h2><ul><li>Ce sont des bots qui jouent. Ils voient chaque danger dessiné au sol après ${lot.reglages.bots.reaction.map(nombre).join(' à ')} s, calculent leur trajet au pixel près et ne se découragent jamais. Un niveau qui se joue aux réflexes leur paraît plus dur qu'à un bon joueur, un niveau rempli de projectiles leur paraît plus facile.</li>
<li>Le plus fiable est la comparaison entre deux lots : mêmes bots, mêmes graines, seules tes modifications changent.</li>
<li>Chaque personnage reçoit une récompense au lancement, puis une après chaque victoire, comme dans une vraie partie. Il arrive donc au niveau 1 avec une amélioration et au dernier avec ${R.episodes.at(-1).niveau - 1}. Les bots prennent d'abord les pouvoirs, puis ce qui les améliore.</li>
<li>Une mort est un joueur tombé que personne n'a relevé. Quand le groupe est vaincu, cela fait quatre morts.</li></ul></section>
<div id="bulle" hidden></div><script>${SCRIPT}</script></body></html>`;
  return html;
}
