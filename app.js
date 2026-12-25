/* Sillage : collection de parfums, présentée comme l'orgue d'un parfumeur.
   Données sur l'appareil + synchro dans un dépôt GitHub privé. Aucune clé dans ce code. */
'use strict';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
const url = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const euro = n => Number(n).toLocaleString('fr-FR', {style: 'currency', currency: 'EUR'});
const jourISO = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dateFR = t => new Date(t).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'});

/* ---------- réglages et état ---------- */
const DEFAUTS = {geminiKey: '', ghToken: '', ghOwner: 'thomasdossantos20-coder', ghRepo: 'sillage-data', lieu: 'Paris', lat: 48.85, lon: 2.35};
let S = {...DEFAUTS};
try { S = {...DEFAUTS, ...JSON.parse(localStorage.getItem('sg_reglages') || '{}')}; } catch {}
const garderReglages = () => { try { localStorage.setItem('sg_reglages', JSON.stringify(S)); } catch {} };

let etat = {items: [], tomb: {}, gouts: {}, gAt: 0, exclus: [], updatedAt: 0};
const ui = {vue: 'etagere', liste: 'col', filtre: 'tous', tri: 'ajout', q: '', res: null, mode: 'proche', conseils: {}, chat: [], occupe: false, meteo: null};
try { ui.chat = JSON.parse(localStorage.getItem('sg_chat') || '[]'); } catch {}
let minuteur;
async function garder(sync = true) {
  etat.updatedAt = now();
  await idb.set('etat', etat).catch(() => dire1("L'appareil refuse d'enregistrer (navigation privée ?)"));
  if (sync) { clearTimeout(minuteur); minuteur = setTimeout(() => synchro(), 3000); }
}
const collection = () => etat.items.filter(p => p.list === 'col');
const envies = () => etat.items.filter(p => p.list === 'env');
const parId = id => etat.items.find(p => p.id === id);
const possede = p => etat.items.find(x => memeParfum(x, p));
const monProfil = () => profil(collection(), etat.gouts);

let tToast;
function dire1(t, ms = 3200) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => e.classList.remove('on'), ms); }

/* ---------- navigation ---------- */
const VUES = {etagere: vEtagere, chercher: vChercher, orgue: vOrgue, nez: vNez};
function aller(v) {
  if (!VUES[v]) v = 'etagere';
  ui.vue = v; if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  rendre(); scrollTo(0, 0);
}
function rendre() {
  $$('nav [data-vue]').forEach(b => b.toggleAttribute('aria-current', b.dataset.vue === ui.vue));
  $('#vue').innerHTML = VUES[ui.vue](); guetter($('#vue'));
  if (ui.vue === 'etagere') duJour();
  if (ui.vue === 'nez' && ui.conseils[ui.mode] === undefined && collection().length) lancerConseils();
}

/* ---------- étagère ---------- */
const FILTRES = {tous: 'Tous', original: 'Originaux', dupe: 'Dupes', winter: 'Hiver', autumn: 'Automne', spring: 'Printemps', summer: 'Été'};
const TRIS = {ajout: 'Ajout récent', nom: 'Nom', note: 'Mes préférés', porte: 'Moins portés', famille: 'Famille'};
function vEtagere() {
  const col = collection(), env = envies(), src = ui.liste === 'col' ? col : env;
  if (!etat.items.length) return `<section class="vide"><div class="vide-fl">${['apothicaire', 'cylindre', 'carre'].map((s, i) => flaconSVG({name: '', house: 'x' + i, level: 0, look: {s, sansEtiquette: true}})).join('')}</div>
    <h1>Ton étagère est vide</h1><p>Récupère ta collection depuis ton dépôt privé, ou ajoute un premier parfum.</p>
    <div class="rang"><button class="b plein" data-a="reglages">Récupérer ma collection</button><button class="b" data-vue="chercher">Chercher un parfum</button></div></section>`;
  return `<section class="tete"><h1>${ui.liste === 'col' ? 'Mon étagère' : 'Mes envies'}</h1>
      <div class="onglets" role="group" aria-label="Liste affichée">${[['col', 'Mes parfums', col.length], ['env', 'Envies', env.length]].map(([k, l, n]) => `<button data-a="liste" data-k="${k}" aria-pressed="${ui.liste === k}">${l} <b>${n}</b></button>`).join('')}</div></section>
    ${ui.liste === 'col' ? '<div id="jour"></div>' : ''}
    ${src.length ? `<div class="outils"><div class="puces" role="group" aria-label="Filtrer">${Object.entries(FILTRES).map(([k, l]) => `<button data-a="filtre" data-k="${k}" aria-pressed="${ui.filtre === k}">${l}</button>`).join('')}</div>
      <label class="tri">Trier <select data-c="tri">${Object.entries(TRIS).map(([k, l]) => `<option value="${k}"${ui.tri === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
      ${etageres(src)}` : `<p class="note-vide">Rien ici pour l'instant. Ajoute une envie depuis la recherche ou les conseils du Nez.</p>`}`;
}
function trier(l) {
  const f = {ajout: (a, b) => b.addedAt - a.addedAt, nom: (a, b) => a.name.localeCompare(b.name, 'fr'), note: (a, b) => (b.rating || 0) - (a.rating || 0),
    porte: (a, b) => (a.worn || []).length - (b.worn || []).length, famille: (a, b) => famille(a).localeCompare(famille(b))}[ui.tri];
  return [...l].sort(f);
}
function etageres(l) {
  const v = trier(l.filter(p => ui.filtre === 'tous' || p.kind === ui.filtre || (p.seasons || []).includes(ui.filtre)));
  if (!v.length) return `<p class="note-vide">Aucun parfum pour ce filtre.</p>`;
  return `<ul class="etageres">${v.map(p => `<li><button class="case" data-a="fiche" data-id="${esc(p.id)}"><span class="fl">${visuel(p)}</span>
    <span class="carton"><strong>${esc(p.name)}</strong><span>${esc(p.house)}</span>${p.kind === 'dupe' ? '<em>Dupe</em>' : ''}${p.rating ? `<i aria-label="${p.rating} sur 5">${'●'.repeat(p.rating)}</i>` : ''}</span></button></li>`).join('')}</ul>`;
}

/* ---------- parfum du jour ---------- */
async function meteo() {
  if (ui.meteo && now() - ui.meteo.t < 36e5) return ui.meteo;
  const d = await enCache(`meteo:${S.lat},${S.lon}`, 36e5, async () => {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat}&longitude=${S.lon}&current=temperature_2m,precipitation`, {signal: AbortSignal.timeout(8000)});
    if (!r.ok) throw new Error('météo'); return (await r.json()).current;
  });
  return ui.meteo = {t: now(), temp: Math.round(d.temperature_2m), pluie: d.precipitation > 0};
}
function choixDuJour(m) {
  const h = new Date().getHours(), mom = h >= 18 || h < 5 ? 'evening' : 'day', mois = new Date().getMonth();
  const s = m ? (m.temp >= 23 ? 'summer' : m.temp >= 14 ? (mois < 6 ? 'spring' : 'autumn') : m.temp >= 9 ? 'autumn' : 'winter') : ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][mois];
  const recents = new Set([1, 2, 3].map(i => jourISO(new Date(now() - i * JOUR))));
  const auj = collection().find(p => (p.worn || []).includes(jourISO()));
  if (auj) return {p: auj, porte: true};
  const v = collection().filter(p => p.level !== 0).map(p => ({p, x: (p.seasons?.includes(s) ? 3 : 0) + (p.hours?.includes(mom) ? 1.5 : 0) + (p.rating || 3) * .5 - ((p.worn || []).some(d => recents.has(d)) ? 3 : 0) - (p.worn || []).length * .05 + (hacher(p.id + jourISO()) % 100) / 80}));
  v.sort((a, b) => b.x - a.x);
  return v[0] && {p: v[0].p, s, mom};
}
async function duJour() {
  const z = $('#jour'); if (!z || !collection().length) return;
  const m = await meteo().catch(() => null), c = choixDuJour(m);
  if (!c || !$('#jour')) return;
  const p = c.p, temps = m ? `${m.temp} °C à ${esc(S.lieu)}${m.pluie ? ', il pleut' : ''}` : '';
  $('#jour').innerHTML = `<section class="jour"><button class="jour-fl" data-a="fiche" data-id="${esc(p.id)}" aria-label="Ouvrir ${esc(p.name)}">${visuel(p)}</button><div>
    <h2>${c.porte ? "Tu portes aujourd'hui" : c.mom === 'evening' ? 'Pour ce soir' : "Pour aujourd'hui"}</h2><p class="gros">${esc(p.name)}</p>
    <p>${c.porte ? 'Bon choix. Reviens le noter ce soir, tes conseils seront plus justes.' : `${temps ? temps + '. ' : ''}${p.seasons?.includes(c.s) ? `Ses notes ${famillesTexte(p)} vont bien avec ce temps.` : `Ses notes ${famillesTexte(p)} changeront un peu.`}`}</p>
    ${c.porte ? '' : `<button class="b plein" data-a="porter" data-id="${esc(p.id)}">Je le porte</button>`}</div></section>`;
  guetter(z);
}
const ADJ = {agrumes: "d'agrumes", fruite: 'fruitées', vert: 'vertes', floral: 'florales', fleurblanche: 'de fleurs blanches', poudre: 'poudrées', epice: 'épicées', bois: 'boisées', cuirfume: 'cuirées', ambre: 'ambrées', gourmand: 'gourmandes', musc: 'musquées', marin: 'marines', oud: "d'oud"};
const famillesTexte = p => liste(Object.keys(familles(p)).slice(0, 2).map(f => ADJ[f]));

/* ---------- recherche ---------- */
function vChercher() {
  return `<section class="tete"><h1>Chercher un parfum</h1></section>
    <form class="cherche" data-f="chercher" role="search"><input type="search" name="q" value="${esc(ui.q)}" placeholder="Nom, marque ou note" aria-label="Parfum, marque ou note" autocomplete="off" enterkeyhint="search"><button class="b plein">Chercher</button></form>
    <div class="rang"><label class="b"><input type="file" accept="image/*" data-c="photo" hidden>Reconnaître sur une photo</label><button class="b" data-a="manuel">Remplir à la main</button></div>
    <div id="res" aria-live="polite">${ui.res ? resultats() : `<h2 class="petit">Essaie une note</h2><div class="puces">${['vanilla', 'praline', 'caramel', 'tonka bean', 'cherry', 'coffee', 'coconut', 'honey', 'saffron', 'oud'].filter(n => NOTES[n]).map(n => `<button data-a="q" data-q="${esc(NOTES[n].n)}"><s style="background:${FAMILLES[NOTES[n].f].c}"></s>${esc(NOTES[n].n)}</button>`).join('')}</div>`}</div>`;
}
const ligneHTML = (p, sous = '', plus = '') => {
  const a = possede(p);
  return `<li><button class="ligne" data-a="ouvrir" data-n="${esc(p.name)}" data-h="${esc(p.house)}">${visuel(a || {...p, level: 92})}<span><strong>${esc(p.name)}</strong><span>${esc(p.house)}</span>${sous ? `<small>${sous}</small>` : ''}</span>${a ? `<em>${a.list === 'col' ? 'Tu l’as' : 'Envie'}</em>` : p.family && FAMILLES[p.family] ? `<em><s style="background:${FAMILLES[p.family].c}"></s>${esc(FAMILLES[p.family].n)}</em>` : ''}</button>${plus}</li>`;
};
function resultats() {
  const r = ui.res;
  if (r.charge) return `<p class="charge">Je cherche « ${esc(ui.q)} »…</p>`;
  const vide = !r.miens.length && !r.dupes.length && !r.base.length && !r.note;
  return `${r.err ? `<p class="err">${esc(r.err)}</p>` : ''}
    ${r.miens.length ? `<h2 class="petit">Chez toi</h2><ul class="lignes">${r.miens.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.note ? `<h2 class="petit">Avec la note ${esc(bas(NOTES[r.note.k].n))}</h2><p class="def">${esc(NOTES[r.note.k].d)}</p><ul class="lignes">${r.note.l.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.base.length ? `<h2 class="petit">Parfums</h2><ul class="lignes">${r.base.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.dupes.length ? `<h2 class="petit">Dupes et originaux</h2><ul class="lignes">${r.dupes.map(p => ligneHTML(p, p.sous)).join('')}</ul>` : ''}
    <div class="secours"><p>${vide ? `Je n'ai pas trouvé « ${esc(ui.q)} » dans la base.` : 'Ce n’est pas celui que tu cherches ?'} Le Nez peut chercher sa composition sur le web.</p><button class="b" data-a="demander-fiche">Demander au Nez</button></div>`;
}
let nRech = 0;
async function rechercher(q) {
  q = q.trim(); if (!q) return;
  const n = ++nRech, m = mots(q), ok = p => { const t = mots(p.name + ' ' + p.house).join(' '); return m.every(x => t.includes(x)); };
  ui.q = q; ui.res = {charge: true}; if (ui.vue !== 'chercher') aller('chercher'); else $('#res').innerHTML = resultats();
  const vus = new Set(), dupes = [];
  for (const d of DUPES) for (const [x, sous] of [[enPaire(d.d), 'Rappelle ' + d.o.join(', ')], [enPaire(d.o), 'Existe en version moins chère']])
    if (ok(x) && !vus.has(cleParfum(x)) && !possede(x)) { vus.add(cleParfum(x)); dupes.push({...x, sous: esc(sous)}); }
  const k = canon(q), res = {miens: etat.items.filter(ok), dupes: dupes.slice(0, 8), base: [], note: null, err: ''};
  const [b, nt] = await Promise.allSettled([chercher(q), NOTES[k] ? parNotes([k]) : Promise.resolve(null)]);
  if (n !== nRech) return;
  if (b.status === 'fulfilled') {
    /* la base renvoie aussi des rapprochements lointains : on garde ce qui contient un mot cherché, les meilleurs d'abord */
    const pts = p => { const t = mots(p.name + ' ' + p.house); return m.filter(x => t.some(y => y.startsWith(x))).length; };
    res.base = b.value.filter(p => !possede(p) && pts(p) >= Math.ceil(m.length / 2)).sort((x, y) => pts(y) - pts(x));
    res.dupes = res.dupes.filter(d => !res.base.some(x => memeParfum(x, d)));
  } else res.err = b.reason.message;
  if (nt.status === 'fulfilled' && nt.value?.liste.length) res.note = {k, l: nt.value.liste.filter(p => !res.base.some(x => memeParfum(x, p)))};
  if (res.note && !res.note.l.length) res.note = null;
  ui.res = res; if ($('#res')) { $('#res').innerHTML = resultats(); guetter($('#res')); }
}

/* ---------- mon orgue ---------- */
function vOrgue() {
  const col = collection();
  if (!col.length) return `<section class="tete"><h1>Mon orgue</h1></section><p class="note-vide">Ajoute des parfums à ton étagère : leurs notes viendront se ranger ici.</p>`;
  const prof = monProfil(), rangs = [['top', 'Tête', 'ce que tu sens tout de suite, une quinzaine de minutes'], ['heart', 'Cœur', 'le caractère du parfum, pendant quelques heures'], ['base', 'Fond', 'ce qui reste sur la peau et les vêtements']];
  const max = {}; const parRang = {};
  for (const [r] of rangs) {
    const c = {}; for (const p of col) for (const n of p[r] || []) { const k = canon(n); (c[k] = c[k] || new Set()).add(p.id); }
    parRang[r] = Object.entries(c).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    max[r] = parRang[r][0]?.[1] || 1;
  }
  const libres = [...new Set(col.flatMap(p => p.notes || []).map(canon))];
  return `<section class="tete"><h1>Mon orgue</h1><p>Un parfumeur range ses matières en gradins autour de lui. Voici les tiennes : plus une fiole est pleine, plus la note revient dans tes parfums. Touche-la pour savoir ce qu'elle sent.</p></section>
    ${portraitGout(prof)}
    <div class="orgue">${rangs.map(([r, n, d]) => `<section class="gradin"><h2>${n} <span>${d}</span></h2><div class="fioles" tabindex="0" role="group" aria-label="Notes de ${bas(n)}">${parRang[r].map(([k, x]) => fiole(k, x / max[r], x)).join('')}</div></section>`).join('')}
    ${libres.length ? `<section class="gradin"><h2>Hors pyramide <span>la marque ne dit pas à quel moment on les sent</span></h2><div class="fioles" tabindex="0" role="group" aria-label="Notes hors pyramide">${libres.map(k => fiole(k, .5, 1)).join('')}</div></section>` : ''}</div>`;
}
const fiole = (k, plein, n) => { const i = noteInfo(k), g = etat.gouts[k]; return `<button class="fio${g > 0 ? ' aime' : g < 0 ? ' fuit' : ''}" data-a="note" data-k="${esc(k)}" aria-label="${esc(i.n)}, dans ${n} parfum${n > 1 ? 's' : ''}">${fioleSVG(FAMILLES[i.f]?.c || '#9AA8A1', plein)}<span>${esc(i.n)}</span></button>`; };
function portraitGout(prof) {
  const f = prof.familles.filter(x => x[1] >= .03).slice(0, 7), t = f.slice(0, 2).map(x => FAMILLES[x[0]]);
  if (!t.length) return '';
  const n = prof.notes.filter(x => x[1] > 0 && NOTES[x[0]] && !BANALES[x[0]]).slice(0, 4).map(x => bas(NOTES[x[0]].n));
  const sucre = Math.round(100 * prof.familles.filter(x => ['gourmand', 'fruite', 'ambre'].includes(x[0])).reduce((a, b) => a + b[1], 0));
  return `<section class="portrait"><h2>Ton goût, d'après ${prof.n} parfum${prof.n > 1 ? 's' : ''}</h2>
    <p>Tu vas surtout vers le <b>${esc(bas(t[0].n))}</b>${t[1] ? ` et le <b>${esc(bas(t[1].n))}</b>` : ''}. Tes notes repères : ${esc(liste(n))}. Le côté doux et sucré (gourmand, fruité, ambré) pèse ${sucre} % de ta collection.</p>
    ${barre(f)}</section>`;
}
function barre(f) {
  const t = f.reduce((a, b) => a + b[1], 0) || 1;
  return `<div class="barre" aria-hidden="true">${f.map(([k, x]) => `<i style="flex:${(x / t).toFixed(3)};background:${FAMILLES[k].c}"></i>`).join('')}</div><ul class="legende">${f.map(([k, x]) => `<li><s style="background:${FAMILLES[k].c}"></s>${esc(FAMILLES[k].n)} <b>${Math.round(x * 100)} %</b></li>`).join('')}</ul>`;
}
function ouvrirNote(k) {
  const i = noteInfo(k), f = FAMILLES[i.f], g = etat.gouts[k] || 0, l = etat.items.filter(p => toutes(p).some(n => canon(n) === k));
  feuille(`<div class="note-t">${fioleSVG(f?.c || '#9AA8A1', .8)}<div><h2>${esc(i.n)}</h2>${f ? `<p class="fam"><s style="background:${f.c}"></s>${esc(f.n)}</p>` : ''}</div></div>
    <p class="gros-d">${esc(i.d || "Je n'ai pas encore de description pour cette note.")}</p>${f ? `<p class="def">${esc(f.n)} : ${esc(bas(f.d))}</p>` : ''}
    <div class="rang" role="group" aria-label="Ton avis sur cette note"><button class="b${g > 0 ? ' plein' : ''}" data-a="gout" data-k="${esc(k)}" data-v="1" aria-pressed="${g > 0}">J'aime cette note</button><button class="b${g < 0 ? ' plein' : ''}" data-a="gout" data-k="${esc(k)}" data-v="-1" aria-pressed="${g < 0}">Je n'aime pas</button></div>
    ${l.length ? `<h3>Tu la sens dans</h3><ul class="lignes">${l.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${NOTES[k] ? `<button class="b large" data-a="q" data-q="${esc(i.n)}">Voir d'autres parfums avec cette note</button>` : ''}`);
}

/* ---------- le Nez ---------- */
const MODES = {proche: ['Dans mon style', 'Des parfums construits comme ceux que tu as.'], decale: ['Un pas de côté', 'Une note que tu aimes, dans un autre univers.'], loin: ['Dépaysement', 'Des familles que tu connais peu, pour découvrir ce que tu aimes.']};
const IDEES = ['Explique-moi mes goûts comme si je débutais', 'Un parfum sucré mais pas écœurant pour l’été', 'Lequel de mes parfums pour un rendez-vous ?', 'Quels parfums superposer dans ma collection ?', 'Que manque-t-il à ma collection ?'];
function vNez() {
  const c = ui.conseils[ui.mode];
  return `<section class="tete"><h1>Les conseils du Nez</h1></section>
    <div class="onglets large" role="group" aria-label="Type de conseil">${Object.entries(MODES).map(([k, [l]]) => `<button data-a="mode" data-k="${k}" aria-pressed="${ui.mode === k}">${l}</button>`).join('')}</div>
    <p class="def">${MODES[ui.mode][1]}</p>
    <div id="cons" aria-live="polite">${!collection().length ? '<p class="note-vide">Ajoute quelques parfums à ton étagère pour recevoir des conseils.</p>' : c?.err ? `<p class="err">${esc(c.err)}</p><button class="b" data-a="relancer">Réessayer</button>` : c?.l ? cartes(c.l) : '<p class="charge">Je compare tes parfums à la base, quelques secondes…</p>'}</div>
    <section class="discute"><h2>Parler au Nez</h2>${S.geminiKey ? '' : '<p class="def">La discussion utilise Gemini : il faut une clé dans les réglages. Les conseils ci-dessus marchent sans.</p>'}
    <div id="fil">${fil()}</div>${ui.chat.length ? '' : `<div class="puces">${IDEES.map(t => `<button data-a="idee" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    <form data-f="chat" class="cherche"><input name="t" aria-label="Ta question" placeholder="Pose ta question" autocomplete="off" enterkeyhint="send"><button class="b plein">Envoyer</button></form>
    ${ui.chat.length ? '<button class="lien" data-a="vider">Effacer la discussion</button>' : ''}</section>`;
}
function cartes(l) {
  if (!l.length) return '<p class="note-vide">Rien de nouveau dans ce style. Essaie un autre onglet.</p>';
  return `<ul class="cartes">${l.map(c => {
    const alt = dupesDe(c)[0], orig = originauxDe(c)[0], part = c.partage.filter(n => NOTES[n]).slice(0, 4);
    return `<li><button class="carte" data-a="ouvrir" data-n="${esc(c.name)}" data-h="${esc(c.house)}">${visuel({...c, page: c.page || c.fiche?.page, level: 92})}<span><strong>${esc(c.name)}</strong><span class="mais">${esc(c.house)}</span><small>${esc(c.raisons.slice(0, 2).join(' · '))}</small>
      ${part.length ? `<span class="pts">${part.map(n => `<span><s style="background:${FAMILLES[NOTES[n].f].c}"></s>${esc(NOTES[n].n)}</span>`).join('')}</span>` : ''}</span></button>
      ${alt ? `<button class="alt" data-a="ouvrir" data-n="${esc(alt.name)}" data-h="${esc(alt.house)}">Moins cher : <b>${esc(alt.name)}</b>, ${esc(alt.house)}</button>` : orig ? `<button class="alt" data-a="ouvrir" data-n="${esc(orig.name)}" data-h="${esc(orig.house)}">L'original : <b>${esc(orig.name)}</b>, ${esc(orig.house)}</button>` : ''}
      <div class="rang"><button class="b" data-a="envie" data-n="${esc(c.name)}" data-h="${esc(c.house)}">Ajouter aux envies</button><button class="lien" data-a="exclure" data-n="${esc(c.name)}" data-h="${esc(c.house)}">Pas pour moi</button></div></li>`;
  }).join('')}</ul>`;
}
async function lancerConseils() {
  const m = ui.mode; ui.conseils[m] = null;
  try { ui.conseils[m] = {l: await conseils(m, etat.items, monProfil(), etat.exclus || [])}; }
  catch (e) { ui.conseils[m] = {err: e.message}; }
  if (ui.vue === 'nez' && ui.mode === m) { const t = $('.discute input')?.value; rendre(); if (t) $('.discute input').value = t; }
}
/* **gras** et retours à la ligne, rien d'autre */
const texteIA = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(x => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');
const fil = () => ui.chat.map(m => m.moi ? `<div class="moi">${esc(m.t)}</div>` : `<div class="lui${m.err ? ' err' : ''}">${texteIA(m.t)}${m.p?.length ? `<ul class="lignes">${m.p.map(p => ligneHTML(p, esc(p.pq || ''))).join('')}</ul>` : ''}</div>`).join('') + (ui.occupe ? '<p class="charge">Le Nez réfléchit…</p>' : '');
function brief() {
  const l = p => `- ${p.name} (${p.house})${p.kind === 'dupe' ? ` [dupe${p.ref?.name ? ' de ' + p.ref.name : ''}]` : ''} : ${toutes(p).map(nomNote).join(', ') || 'notes inconnues'}${p.rating ? ` ; noté ${p.rating}/5` : ''}${p.worn?.length ? ` ; porté ${p.worn.length} fois` : ''}${p.level != null ? ` ; reste ${p.level} %` : ''}${p.comment ? ` ; « ${p.comment} »` : ''}`;
  const g = Object.entries(etat.gouts), prof = monProfil();
  return `Sa collection :\n${collection().map(l).join('\n') || 'vide'}\nSes envies : ${envies().map(p => `${p.name} (${p.house})`).join(', ') || 'aucune'}\nFamilles dominantes : ${prof.familles.slice(0, 5).map(([k, x]) => `${FAMILLES[k].n} ${Math.round(x * 100)} %`).join(', ')}\nNotes aimées : ${g.filter(x => x[1] > 0).map(x => nomNote(x[0])).join(', ') || 'non précisé'} ; notes refusées : ${g.filter(x => x[1] < 0).map(x => nomNote(x[0])).join(', ') || 'non précisé'}\nAime les parfums sucrés, débute, connaît peu les notes. Pour chaque original cher conseillé, cite une alternative moins chère si elle existe vraiment.${ui.meteo ? `\nMétéo : ${ui.meteo.temp} °C à ${S.lieu}.` : ''}`;
}
async function discuter(t) {
  t = t.trim(); if (!t || ui.occupe) return;
  if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
  ui.chat.push({moi: 1, t}); ui.occupe = true; rendre(); $('.discute form')?.scrollIntoView({block: 'end'});
  try {
    const hist = ui.chat.filter(m => !m.err).slice(-10), debut = hist.findIndex(m => m.moi);
    const {v} = await gemini(hist.slice(debut).map(m => ({role: m.moi ? 'user' : 'model', parts: [{text: m.moi ? m.t : JSON.stringify({reponse: m.t})}]})),
      {systeme: `${NEZ}\n${brief()}\nRéponds en JSON : {"reponse":"texte court, 120 mots maximum, **gras** permis","parfums":[{"nom":"","maison":"","pourquoi":"12 mots maximum"}]}. "parfums" liste 0 à 5 parfums cités, nom exact.`, temperature: .7});
    ui.chat.push({t: String(v.reponse || 'Je n’ai pas de réponse à ça.'), p: (Array.isArray(v.parfums) ? v.parfums : []).filter(p => p?.nom).slice(0, 5).map(p => ({name: String(p.nom), house: String(p.maison || ''), pq: String(p.pourquoi || '')}))});
  } catch (e) { ui.chat.push({t: e.message, err: 1}); }
  ui.occupe = false; try { localStorage.setItem('sg_chat', JSON.stringify(ui.chat.slice(-30))); } catch {}
  if (ui.vue === 'nez') { rendre(); $('#fil').lastElementChild?.scrollIntoView({block: 'nearest'}); }
}

/* ---------- feuille (panneau) ---------- */
let courant = null;
function feuille(html) {
  const d = $('#feuille'); d.innerHTML = `<button class="fermer" data-a="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="contenu">${html}</div>`;
  guetter(d); if (!d.open) d.showModal(); d.scrollTop = 0; d.focus();
}
const fermer = () => { const d = $('#feuille'); if (d.open) d.close(); };

/* ---------- fiche ---------- */
async function ouvrir(name, house) {
  const a = possede({name, house}); if (a) return fiche(a);
  feuille(`<p class="charge">J'ouvre la fiche de ${esc(name)}…</p>`);
  const jeton = courant = {};
  try {
    const p = await portrait(name, house);
    if (courant !== jeton || !$('#feuille').open) return;
    if (p) return fiche(completer(p));
    inconnu(name, house);
  } catch (e) { if (courant === jeton) feuille(`<h2>${esc(name)}</h2><p class="err">${esc(e.message)}</p><button class="b" data-a="ouvrir" data-n="${esc(name)}" data-h="${esc(house)}">Réessayer</button>`); }
}
function completer(p) {
  const o = originauxDe(p)[0];
  return {kind: o ? 'dupe' : 'original', ...(o ? {ref: {name: o.name, house: o.house}} : {}), top: [], heart: [], base: [], notes: [], words: [], seasons: [], hours: [], sources: [], worn: [], rating: 0, level: null, ...p};
}
function inconnu(name, house) {
  const o = originauxDe({name, house}), d = dupesDe({name, house});
  feuille(`<h2>${esc(name)}</h2><p class="mais">${esc(house)}</p><p>Sa composition n'est pas dans la base. Tu peux demander au Nez de la chercher sur le web, ou l'ajouter tel quel et compléter plus tard.</p>
    ${o.length ? blocDupes('Il rappelle', o) : ''}${d.length ? blocDupes('Alternatives moins chères', d) : ''}
    <div class="rang"><button class="b plein" data-a="fiche-ia" data-n="${esc(name)}" data-h="${esc(house)}">Demander au Nez</button><button class="b" data-a="manuel" data-n="${esc(name)}" data-h="${esc(house)}">Remplir à la main</button></div>`);
}
async function ficheParIA(name, house) {
  if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
  const jeton = courant = {};
  feuille(`<p class="charge">Le Nez cherche la composition de ${esc(name)}…</p>`);
  try {
    const p = await ficheIA(name, house); if (courant !== jeton || !$('#feuille').open) return;
    if (p) fiche(completer(p)); else feuille(`<h2>${esc(name)}</h2><p>Le Nez ne connaît pas ce parfum. Vérifie l'orthographe, ou recopie les notes depuis la boîte.</p><button class="b" data-a="manuel" data-n="${esc(name)}" data-h="${esc(house || '')}">Remplir à la main</button>`);
  } catch (e) { if (courant === jeton) feuille(`<h2>${esc(name)}</h2><p class="err">${esc(e.message)}</p><div class="rang"><button class="b" data-a="fiche-ia" data-n="${esc(name)}" data-h="${esc(house || '')}">Réessayer</button><button class="b" data-a="reglages">Réglages</button></div>`); }
}
const PROV = {base: 'Notes publiées par la marque ou un revendeur agréé', boutique: 'Notes relevées chez la marque ou en boutique', 'ia-web': "Notes trouvées sur le web par l'IA, à vérifier", ia: "Notes proposées par l'IA de mémoire, à vérifier", manuel: 'Notes saisies par toi'};
const blocDupes = (t, l) => `<h3>${t}</h3><ul class="lignes">${l.slice(0, 5).map(x => ligneHTML({name: x.name, house: x.house}, `${PROXIMITE[x.p] ? PROXIMITE[x.p] + '. ' : ''}${esc(x.t || '')}`)).join('')}</ul>`;
const etage = (n, t, l) => l?.length ? `<div class="et"><dt>${n}<span>${t}</span></dt><dd>${l.map(x => { const i = noteInfo(x); return `<button class="nt" data-a="note" data-k="${esc(i.k)}"><s style="background:${FAMILLES[i.f]?.c || '#9AA8A1'}"></s>${esc(i.n)}</button>`; }).join('')}</dd></div>` : '';
let ouverte = null;
function fiche(p) {
  ouverte = p; courant = p;
  const mien = !!p.id, col = p.list === 'col', prof = monProfil(), aff = !col && toutes(p).length && collection().length ? affinite(p, prof) : null;
  const pr = collection().filter(x => x !== p).map(x => [x, ressemblance(p, x)]).filter(x => x[1] >= 30).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const vraie = p.kind === 'dupe' && p.ref?.name ? p.ref : null;
  const orig = originauxDe(p).filter(o => !vraie || !memeParfum(o, vraie)), alts = [...dupesDe(p), ...(vraie && !memeParfum(vraie, p) ? dupesDe(vraie).filter(d => !memeParfum(d, p)) : [])];
  feuille(`<div class="f-haut"><div class="f-img"><div class="f-fl" id="ffl">${flaconSVG(p)}</div><div id="fvues"></div></div><div><h2>${esc(p.name)}</h2><p class="mais">${esc(p.house)}</p>
      <p class="faits">${[p.conc, p.size && p.size + ' ml', p.year, p.perfumer && 'par ' + p.perfumer].filter(Boolean).map(esc).join(' · ')}</p>
      ${p.kind === 'dupe' ? `<p class="tampon">Dupe${vraie ? ` ${esc(de(vraie.name))}${memeParfum(vraie, p) ? '' : ', ' + esc(vraie.house)}` : ''}</p>` : ''}
      ${aff != null ? `<p class="aff"><b>${aff} %</b> dans tes goûts</p>` : ''}</div></div>
    ${mien ? '' : `<div class="rang"><button class="b plein" data-a="ajouter" data-l="col">Je l'ai</button><button class="b" data-a="ajouter" data-l="env">Ajouter aux envies</button></div>`}
    ${p.list === 'env' ? `<div class="rang"><button class="b plein" data-a="acquis">Je l'ai acheté</button></div>` : ''}
    ${toutes(p).length ? `<p class="recit">${esc(raconte(p))}</p>
      <dl class="pyr">${etage('Tête', '0 à 15 min', p.top)}${etage('Cœur', '15 min à 3 h', p.heart)}${etage('Fond', '3 h et plus', p.base)}${etage('Notes', p.top?.length ? 'autres' : 'sans pyramide publiée', p.notes)}</dl>
      ${barre(Object.entries(familles(p)).slice(0, 6))}
      <p class="prov">${PROV[p.src] || ''}${(p.sources || []).length ? ' : ' + p.sources.map(s => `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join(', ') : ''}.</p>` : `<p>Notes inconnues pour l'instant.</p><button class="b" data-a="fiche-ia" data-n="${esc(p.name)}" data-h="${esc(p.house)}">Demander au Nez</button>`}
    ${(p.seasons || []).length ? `<p class="quand"><b>Quand le porter</b> ${[...p.seasons.map(s => SAISONS[s]), ...(p.hours || []).map(h => MOMENTS[h])].filter(Boolean).map((x, i) => i ? bas(x) : x).join(', ')}</p>` : ''}
    ${col ? suivi(p) : ''}
    ${vraie && !memeParfum(vraie, p) ? blocDupes("L'original", [{...vraie, ...(originauxDe(p).find(o => memeParfum(o, vraie)) || {})}]) : ''}${orig.length ? blocDupes('Il rappelle aussi', orig) : ''}
    ${alts.length ? blocDupes(vraie ? 'Autres versions' : 'Versions moins chères', alts) : ''}
    ${pr.length ? `<h3>Proche de ce que tu as</h3><ul class="lignes">${pr.map(([x, r]) => ligneHTML(x, `${r} % de ressemblance${enCommun(p, x).length ? ' : ' + esc(liste(enCommun(p, x).slice(0, 4).map(n => bas(nomNote(n))))) : ''}`)).join('')}</ul>` : ''}
    <h3>Où l'acheter</h3><div id="prix"><button class="b large" data-a="prix">Chercher les prix</button></div>
    <p class="bout">${BOUTIQUES.map(([n, f]) => `<a href="${esc(f(encodeURIComponent(p.name + ' ' + p.house)))}" target="_blank" rel="noopener">${n}</a>`).join('')}</p>
    ${mien ? `<div class="rang bas"><button class="b" data-a="modifier">Modifier la fiche</button><button class="lien danger" data-a="retirer">Retirer de ${col ? 'mon étagère' : 'mes envies'}</button></div>` : ''}`);
  if (p.prix?.length) montrerPrix(p, {t: p.prixAt, l: p.prix}, false);
  images(p);
}
/* dans la fiche : la photo trouvée en ligne, ou la mienne, au choix */
async function images(p, voulu) {
  const la = () => ouverte === p && $('#ffl'), pose = (d, c, alt) => { $('#ffl').innerHTML = `<img src="${d}" class="${c ? 'coupe' : 'photo'}" alt="${esc(alt)}">`; };
  const b = await photoBoutique(p), d = p.photoAt ? await photoDe(p) : null; if (!la()) return;
  const moi = voulu ? voulu === 'moi' : p.photoMoi || !b;
  if (moi && d) pose(d, p.photoCoupe, 'Mon flacon de ' + p.name); else if (b) pose(b.d, b.coupe, 'Flacon de ' + p.name);
  $('#fvues').innerHTML = moi && d ? (p.photoSrc ? `<small>Photo : <a href="${url(p.photoSrc.l)}" target="_blank" rel="noopener">${esc(p.photoSrc.s)}</a></small>` : '') : b ? `<small>Photo : <a href="${url(b.l)}" target="_blank" rel="noopener">${esc(b.s)}</a></small>${p.id ? '<button class="lien" data-a="autre">Autre photo</button>' : ''}` : `<small>Pas de photo trouvée, voici un dessin.</small>${p.id ? '<button class="lien" data-a="modifier">Ajouter une photo</button>' : ''}`;
  if (b && d && !p.photoSrc) $('#fvues').insertAdjacentHTML('beforeend', `<button class="lien" data-a="vue" data-k="${moi ? 'bout' : 'moi'}">${moi ? 'Photo officielle' : 'Ma photo'}</button>`);
}
function suivi(p) {
  const auj = (p.worn || []).includes(jourISO()), n = (p.worn || []).length;
  return `<section class="suivi"><fieldset class="avis"><legend>Mon avis</legend>${[1, 2, 3, 4, 5].map(i => `<button data-a="noter" data-v="${i}" aria-pressed="${p.rating === i}" class="${i <= p.rating ? 'on' : ''}" aria-label="${i} sur 5">${i}</button>`).join('')}<span>${['Pas encore noté', 'Je n’aime pas', 'Bof', 'Bien', 'J’adore', 'Ma signature'][p.rating || 0]}</span></fieldset>
    <div class="porte"><button class="b${auj ? '' : ' plein'}" data-a="porter" data-id="${esc(p.id)}">${auj ? 'Porté aujourd’hui (annuler)' : 'Je le porte aujourd’hui'}</button><span>${n ? `Porté ${n} fois, dernière le ${dateFR([...p.worn].sort().pop())}` : 'Jamais noté comme porté'}</span></div>
    <label class="niv">Niveau restant <output>${p.level == null ? 'non renseigné' : p.level + ' %'}</output><input type="range" min="0" max="100" step="5" value="${p.level ?? 100}" data-c="niveau"></label>
    <label class="com">Mes impressions<textarea data-c="comment" rows="2" placeholder="Compliments reçus, tenue, souvenir…">${esc(p.comment)}</textarea></label></section>`;
}
function montrerPrix(p, r, frais = true) {
  const z = $('#prix'); if (!z || ouverte !== p) return;
  z.innerHTML = `${r.l.length ? `<ul class="prix">${r.l.map(o => `<li>${o.u ? `<a href="${url(o.u)}" target="_blank" rel="noopener">` : '<span>'}${/^https:\/\/www\.tendance-parfums\.com\//.test(o.img || '') ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : ''}<span>${esc(o.titre || o.boutique)}<small>${esc(o.contenance || 'Tendance Parfums')}</small></span><b>${o.des ? 'dès ' : ''}${euro(o.prix)}</b>${o.u ? '</a>' : '</span>'}</li>`).join('')}</ul><p class="prov">Prix relevés le ${dateFR(r.t)}, à confirmer sur le site.${(r.sources || []).length ? ' Sources : ' + r.sources.map(s => `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join(', ') : ''}</p>` : `<p class="def">Pas trouvé chez Tendance Parfums, la boutique que l'appli sait lire. Essaie les liens ci-dessous${S.geminiKey ? ' ou la recherche du Nez' : ''}.</p>`}
    <div class="rang">${frais ? '' : '<button class="b" data-a="prix">Actualiser les prix</button>'}${S.geminiKey ? '<button class="b" data-a="prix-ia">Comparer avec le Nez</button>' : ''}</div>`;
}
async function lancerPrix(ia) {
  const p = ouverte, z = $('#prix'); z.innerHTML = '<p class="charge">Je regarde les prix…</p>';
  try {
    const r = await (ia ? prixIA(p) : prixBoutique(p));
    if (r.l.length && p.id) { p.prix = r.l.map(({reste, ...o}) => o); p.prixAt = r.t; p.updatedAt = now(); garder(); }
    montrerPrix(p, r);
  } catch (e) { if (ouverte === p && $('#prix')) $('#prix').innerHTML = `<p class="err">${esc(e.message)}</p><button class="b" data-a="prix">Réessayer</button>`; }
}

/* ---------- ajouter, modifier ---------- */
function ajouter(p, list) {
  const deja = possede(p); if (deja) { if (deja.list !== list) { deja.list = list; deja.updatedAt = now(); garder(); } return deja; }
  const x = {...completer(p), id: uid(), list, photoAt: 0, addedAt: now(), updatedAt: now(), comment: p.comment || '', size: p.size || '', price: ''};
  etat.items.push(x); ui.conseils = {}; garder(); return x;
}
const MODELE_NOTES = {top: 'Notes de tête', heart: 'Notes de cœur', base: 'Notes de fond', notes: 'Autres notes'};
function formulaire(p) {
  const champ = (n, l, v, x = '') => `<label>${l}<input name="${n}" value="${esc(v ?? '')}" ${x}></label>`;
  feuille(`<h2>${p.id ? 'Modifier la fiche' : 'Nouveau parfum'}</h2><form data-f="fiche" class="form">
    ${champ('name', 'Nom', p.name, 'required')}${champ('house', 'Marque', p.house, 'required')}
    <div class="deux">${champ('conc', 'Concentration', p.conc, 'list="concs"')}${champ('size', 'Contenance (ml)', p.size, 'inputmode="numeric"')}</div><datalist id="concs"><option>Eau de toilette<option>Eau de parfum<option>Parfum<option>Extrait de parfum</datalist>
    <fieldset class="choix"><legend>C'est</legend><label><input type="radio" name="kind" value="original"${p.kind !== 'dupe' ? ' checked' : ''}>Un original</label><label><input type="radio" name="kind" value="dupe"${p.kind === 'dupe' ? ' checked' : ''}>Un dupe</label></fieldset>
    <div class="deux siDupe">${champ('refn', "Parfum d'origine", p.ref?.name)}${champ('refh', "Marque d'origine", p.ref?.house)}</div>
    <p class="def">Notes séparées par des virgules, en français.</p>${Object.entries(MODELE_NOTES).map(([k, l]) => champ(k, l, (p[k] || []).map(nomNote).join(', '))).join('')}
    <label>Famille<select name="family"><option value="">D'après les notes</option>${Object.entries(FAMILLES).map(([k, f]) => `<option value="${k}"${p.family === k ? ' selected' : ''}>${esc(f.n)}</option>`).join('')}</select></label>
    <fieldset class="choix"><legend>Saisons</legend>${Object.entries(SAISONS).map(([k, l]) => `<label><input type="checkbox" name="s_${k}"${(p.seasons || []).includes(k) ? ' checked' : ''}>${l}</label>`).join('')}</fieldset>
    <label class="b">${p.photoAt ? 'Changer ma photo' : 'Ajouter ma photo'}<input type="file" accept="image/*" name="photo" hidden data-c="nomfichier"></label>
    <label>Ou l'adresse d'une photo, ou de la fiche en boutique<input name="lienphoto" type="url" inputmode="url" placeholder="https://"></label>
    <button class="b plein large">Enregistrer</button></form>`);
  ouverte = p;
}
async function enregistrerFiche(f) {
  const p = ouverte, d = new FormData(f), v = k => String(d.get(k) || '').trim(), avant = JSON.stringify(Object.keys(MODELE_NOTES).map(k => (p[k] || []).map(canon)));
  const c = {name: v('name'), house: v('house'), conc: v('conc'), size: v('size').replace(/[^\d.,]/g, ''), kind: v('kind'), family: v('family'), seasons: Object.keys(SAISONS).filter(k => d.get('s_' + k))};
  for (const k of Object.keys(MODELE_NOTES)) c[k] = v(k).split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(canon);
  if (c.kind === 'dupe' && v('refn')) c.ref = {name: v('refn'), house: v('refh')};
  if (JSON.stringify(Object.keys(MODELE_NOTES).map(k => c[k])) !== avant) { c.src = 'manuel'; c.sources = []; }
  let x;
  if (p.id) { x = p; if (c.kind !== 'dupe' || !c.ref) delete x.ref; Object.assign(x, c, {updatedAt: now()}); } else x = ajouter({...p, ...c}, p.list || 'col');
  const ph = d.get('photo'); let souci = '';
  if (ph?.size) await poserPhoto(x, ph).catch(() => { souci = 'Photo illisible'; });
  else if (v('lienphoto')) { f.querySelector('.plein').textContent = 'Je récupère la photo…'; await imageDepuis(v('lienphoto')).then(async i => { await rangerPhoto(x, i.d, i.coupe); x.photoSrc = {s: new URL(v('lienphoto')).hostname.replace('www.', ''), l: v('lienphoto')}; }).catch(e => { souci = e.message; }); }
  ui.conseils = {}; await garder(); rendre(); fiche(x); dire1(souci || 'Fiche enregistrée', souci ? 8000 : 3200);
}

/* ---------- photos ---------- */
async function reduire(fichier, max = 900) {
  const b = await createImageBitmap(fichier), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .84);
}
const poserPhoto = async (p, fichier) => rangerPhoto(p, await reduire(fichier), false);
async function rangerPhoto(p, d, coupe) { p.photoAt = p.updatedAt = now(); p.photoCoupe = coupe; p.photoMoi = true; delete p.photoSrc; await idb.set('img:' + p.id, {at: p.photoAt, d}); }
async function photoDe(p) {
  const l = await idb.get('img:' + p.id).catch(() => null);
  if (l && l.at >= p.photoAt) return l.d;
  if (!S.ghToken || p.photoUp !== p.photoAt) return l?.d || null;
  const f = await gh(`img/${p.id}.jpg`).catch(() => null);
  if (!f?.content) return l?.d || null;
  const b = f.content.replace(/\s/g, ''), d = `data:image/${b.startsWith('UklG') ? 'webp' : 'jpeg'};base64,${b}`; idb.set('img:' + p.id, {at: p.photoAt, d}).catch(() => {}); return d;
}
async function surPhoto(fichier) {
  if (!S.geminiKey) { dire1('La reconnaissance a besoin de ta clé Gemini'); return reglages(); }
  feuille('<p class="charge">Je lis les étiquettes…</p>');
  try {
    const l = await lirePhoto(await reduire(fichier, 1600)); ui.lus = l;
    feuille(l.length ? `<h2>${l.length} parfum${l.length > 1 ? 's' : ''} sur la photo</h2><p class="def">Décoche ce qui est faux. Les notes seront cherchées dans la base.</p><form data-f="lus" class="form lus">${l.map((x, i) => { const a = possede({name: x.nom, house: x.maison}); return `<label><input type="checkbox" name="i${i}"${a ? ' disabled' : ' checked'}><span><b>${esc(x.nom)}</b> ${esc(x.maison || '')}${x.dupe ? ', dupe' : ''}${a ? ' (déjà là)' : x.sur === false ? ' (à vérifier)' : ''}</span></label>`; }).join('')}<button class="b plein large">Ajouter à mon étagère</button></form>`
      : '<h2>Rien de lisible</h2><p>Reprends la photo de face, avec les étiquettes bien nettes.</p>');
  } catch (e) { feuille(`<h2>La photo n'a pas pu être lue</h2><p class="err">${esc(e.message)}</p>`); }
}
async function ajouterLus(f) {
  const l = ui.lus.filter((x, i) => f.elements['i' + i]?.checked && !f.elements['i' + i].disabled); f.querySelector('button').disabled = true; f.querySelector('button').textContent = 'Je cherche les notes…';
  await Promise.all(l.map(async x => { const p = await portrait(x.nom, x.maison).catch(() => null); ajouter({...(p || {name: x.nom, house: x.maison || '', src: ''}), ...(x.dupe ? {kind: 'dupe'} : {}), ...(x.niveau != null ? {level: Math.max(0, Math.min(100, Math.round(+x.niveau) || 0))} : {})}, 'col'); }));
  fermer(); ui.liste = 'col'; aller('etagere'); dire1(`${l.length} parfum${l.length > 1 ? 's ajoutés' : ' ajouté'}`);
}

/* ---------- synchro GitHub ---------- */
async function gh(chemin, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(S.ghOwner)}/${encodeURIComponent(S.ghRepo)}/contents/${chemin}`, {
    method: opts.method || 'GET', cache: 'no-store', body: opts.body ? JSON.stringify(opts.body) : undefined,
    headers: {Authorization: 'Bearer ' + S.ghToken, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.message || 'GitHub ' + r.status); e.status = r.status; throw e; }
  return d;
}
const versB64 = s => { const b = new TextEncoder().encode(s); let x = ''; for (let i = 0; i < b.length; i += 32768) x += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(x); };
const deB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
function fusion(a, b) {
  const tomb = {...(b.tomb || {})}; for (const [k, v] of Object.entries(a.tomb || {})) tomb[k] = Math.max(tomb[k] || 0, v);
  const m = new Map((a.items || []).map(x => [x.id, x]));
  for (const y of b.items || []) {
    const x = m.get(y.id); if (!x) { m.set(y.id, y); continue; }
    const worn = [...new Set([...(x.worn || []), ...(y.worn || [])])].filter(d => !(x.nonPorte || []).includes(d) && !(y.nonPorte || []).includes(d)).sort();
    if ((y.updatedAt || 0) > (x.updatedAt || 0)) { for (const k of Object.keys(x)) if (!(k in y)) delete x[k]; Object.assign(x, y); }
    x.worn = worn;
  }
  /* même parfum ajouté sur deux appareils : on garde la fiche la plus ancienne */
  const vus = new Map();
  for (const x of [...m.values()].sort((p, q) => p.addedAt - q.addedAt)) { const k = cleParfum(x); if (vus.has(k) && !tomb[vus.get(k)]) { tomb[x.id] = Math.max(now(), x.updatedAt || 0); } else if (!(tomb[x.id] >= (x.updatedAt || 0))) vus.set(k, x.id); }
  return {...a, tomb, items: [...m.values()].filter(x => !(tomb[x.id] >= (x.updatedAt || 0))), exclus: [...new Set([...(a.exclus || []), ...(b.exclus || [])])],
    gouts: (a.gAt || 0) >= (b.gAt || 0) ? a.gouts || {} : b.gouts || {}, gAt: Math.max(a.gAt || 0, b.gAt || 0)};
}
const point = c => { $('#point').className = c; $('#point').title = {ok: 'Collection synchronisée', va: 'Synchronisation…', ko: 'Synchronisation en échec'}[c] || 'Pas de synchronisation'; };
const stable = e => JSON.stringify({items: [...(e.items || [])].sort((a, b) => a.id < b.id ? -1 : 1), tomb: e.tomb, gouts: e.gouts, exclus: e.exclus});
let enSynchro = false, encore = false;
async function synchro(manuel = false, essai = 0) {
  if (!S.ghToken) { if (manuel) dire1('Ajoute ton jeton GitHub'); return false; }
  if (enSynchro) { encore = true; return false; }
  enSynchro = true; point('va'); let ok = false;
  try {
    let f = null; try { f = await gh('data.json'); } catch (e) { if (e.status !== 404) throw e; await fetch(`https://api.github.com/repos/${S.ghOwner}/${S.ghRepo}`, {headers: {Authorization: 'Bearer ' + S.ghToken}}).then(r => { if (!r.ok) throw Object.assign(new Error('introuvable'), {status: 404}); }); }
    const dist = f?.content ? JSON.parse(deB64(f.content)) : null, avant = stable(etat);
    if (dist) etat = fusion(etat, dist);
    for (const p of etat.items) if (p.photoAt && p.photoUp !== p.photoAt) {
      const l = await idb.get('img:' + p.id).catch(() => null); if (!l || l.at !== p.photoAt) continue;
      const ex = await gh(`img/${p.id}.jpg`).catch(() => null);
      await gh(`img/${p.id}.jpg`, {method: 'PUT', body: {message: 'photo ' + p.name, content: l.d.split(',')[1], ...(ex?.sha ? {sha: ex.sha} : {})}}); p.photoUp = p.photoAt;
    }
    if (!dist || stable(dist) !== stable(etat)) await gh('data.json', {method: 'PUT', body: {message: 'synchro', content: versB64(JSON.stringify({v: 1, ...etat})), ...(f?.sha ? {sha: f.sha} : {})}});
    await idb.set('etat', etat); point('ok'); ok = true;
    if (avant !== stable(etat)) { ui.conseils = {}; if (!$('#feuille').open) rendre(); }
    if (manuel) dire1('Collection synchronisée');
  } catch (e) {
    if ((e.status === 409 || e.status === 422) && essai < 3) { enSynchro = false; return synchro(manuel, essai + 1); }
    point('ko'); if (manuel || e.status === 401) dire1(e.status === 401 ? 'Jeton GitHub refusé ou expiré' : e.status === 404 || e.status === 403 ? `Ce jeton n'a pas accès au dépôt ${S.ghRepo}` : 'Synchronisation impossible : ' + e.message, 6000);
  }
  enSynchro = false; if (encore) { encore = false; clearTimeout(minuteur); minuteur = setTimeout(() => synchro(), 1500); }
  return ok;
}

/* ---------- réglages ---------- */
function reglages() {
  let vest = false; try { vest = !!JSON.parse(localStorage.getItem('vs_settings') || '{}').geminiKey; } catch {}
  feuille(`<h2>Réglages</h2><form data-f="reglages" class="form">
    ${vest && !S.geminiKey ? '<p class="astuce">Ton Vestiaire a déjà une clé Gemini sur cet appareil. <button type="button" class="b" data-a="vestiaire">La reprendre ici</button></p>' : ''}
    <h3>Ma collection</h3><p class="def">Elle vit dans ton dépôt privé <b>${esc(S.ghRepo)}</b>. Crée un <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">jeton GitHub</a> limité à ce dépôt, avec « Contents : Read and write ».</p>
    <label>Jeton GitHub<input type="password" name="ghToken" value="${esc(S.ghToken)}" autocomplete="off" placeholder="github_pat_…"></label>
    <h3>L'IA du Nez</h3><p class="def">Pour la discussion, la photo et les parfums introuvables. Clé gratuite sur <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.</p>
    <label>Clé Gemini<input type="password" name="geminiKey" value="${esc(S.geminiKey)}" autocomplete="off"></label>
    <label>Ville, pour le parfum du jour<input name="lieu" value="${esc(S.lieu)}"></label>
    <p class="def">Les clés restent sur cet appareil.</p><button class="b plein large">Enregistrer</button></form>
    <h3>Sauvegarde</h3><div class="rang"><button class="b" data-a="synchro">Synchroniser</button><button class="b" data-a="exporter">Exporter</button><label class="b">Importer<input type="file" accept="application/json,.json" data-c="importer" hidden></label></div>
    <p class="prov">Compositions : <a href="https://www.scento.com/developers/perfume-api" target="_blank" rel="noopener">Scento Perfume API</a>. Photos : Scento, parfumeries en ligne et Open Beauty Facts. Prix : Tendance Parfums. Les rapprochements dupe et original viennent d'avis publiés, pas des marques.</p>`);
}
async function garderForm(f) {
  const d = new FormData(f), v = k => String(d.get(k) || '').trim(), lieu = v('lieu');
  S.ghToken = v('ghToken'); S.geminiKey = v('geminiKey');
  if (lieu && lieu !== S.lieu) try {
    const g = (await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(lieu))).json()).results?.[0];
    if (g) { Object.assign(S, {lieu: g.name, lat: +g.latitude.toFixed(2), lon: +g.longitude.toFixed(2)}); ui.meteo = null; } else dire1('Ville introuvable');
  } catch { dire1('Ville non vérifiée, réessaie plus tard'); }
  garderReglages();
  if (S.ghToken) { f.querySelector('.plein').textContent = 'Connexion…'; if (!await synchro(true)) { f.querySelector('.plein').textContent = 'Enregistrer'; return; } } else dire1('Réglages enregistrés');
  fermer(); rendre();
}

/* ---------- actions ---------- */
const A = {
  fermer, reglages, synchro: () => synchro(true), fiche: b => fiche(parId(b.dataset.id)), ouvrir: b => ouvrir(b.dataset.n, b.dataset.h), note: b => ouvrirNote(b.dataset.k),
  liste: b => { ui.liste = b.dataset.k; ui.filtre = 'tous'; rendre(); }, filtre: b => { ui.filtre = b.dataset.k; rendre(); },
  q: b => { fermer(); rechercher(b.dataset.q); const i = $('.cherche input'); if (i) i.value = b.dataset.q; },
  manuel: b => formulaire({name: b.dataset.n || '', house: b.dataset.h || '', list: 'col'}), modifier: () => formulaire(ouverte),
  'demander-fiche': () => ficheParIA(ui.q, ''), 'fiche-ia': async b => {
    const p = ouverte?.id && ouverte.name === b.dataset.n ? ouverte : null;
    if (!p) return ficheParIA(b.dataset.n, b.dataset.h);
    if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
    b.disabled = true; b.textContent = 'Le Nez cherche…';
    try { const n = await ficheIA(p.name, p.house); if (!n) throw new Error('Le Nez ne connaît pas ce parfum'); for (const k of ['conc', 'family', 'top', 'heart', 'base', 'notes', 'seasons', 'hours', 'src', 'sources']) p[k] = n[k]; p.updatedAt = now(); garder(); if (ouverte === p) fiche(p); } catch (e) { dire1(e.message); b.disabled = false; b.textContent = 'Demander au Nez'; }
  },
  ajouter: b => { const l = b.dataset.l, p = ajouter(ouverte, l); rendre(); fiche(p); dire1(l === 'col' ? 'Rangé sur ton étagère' : 'Ajouté à tes envies'); },
  acquis: () => { const p = ouverte; p.list = 'col'; p.addedAt = p.updatedAt = now(); p.level = 100; ui.conseils = {}; garder(); rendre(); fiche(p); dire1('Rangé sur ton étagère'); },
  retirer: b => { if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Toucher encore pour confirmer'; return; } const p = ouverte; etat.tomb[p.id] = now(); etat.items = etat.items.filter(x => x !== p); idb.del('img:' + p.id).catch(() => {}); ui.conseils = {}; garder(); fermer(); rendre(); dire1(p.name + ' retiré'); },
  vue: b => { const p = ouverte; p.photoMoi = b.dataset.k === 'moi'; p.updatedAt = now(); images(p, b.dataset.k); garder(); rendre(); },
  autre: b => { const p = ouverte; b.disabled = true; b.textContent = 'Je cherche…'; p.photoSaut = (p.photoSaut || 0) + 1; p.updatedAt = now(); images(p, 'bout').then(() => rendre()); garder(); },
  noter: b => { const p = ouverte, v = +b.dataset.v; p.rating = p.rating === v ? 0 : v; p.updatedAt = now(); ui.conseils = {}; garder(); majSuivi(p); },
  porter: b => { const p = parId(b.dataset.id), j = jourISO(), on = (p.worn || []).includes(j); p.worn = on ? p.worn.filter(x => x !== j) : [...(p.worn || []), j]; p.nonPorte = on ? [...(p.nonPorte || []), j] : (p.nonPorte || []).filter(x => x !== j); p.updatedAt = now(); garder(); if ($('#feuille').open) majSuivi(p); rendre(); dire1(on ? 'Annulé' : `Bonne journée avec ${p.name}`); },
  gout: b => { const k = b.dataset.k, v = +b.dataset.v; if (etat.gouts[k] === v) delete etat.gouts[k]; else etat.gouts[k] = v; etat.gAt = now(); ui.conseils = {}; garder(); ouvrirNote(k); rendre(); },
  mode: b => { ui.mode = b.dataset.k; rendre(); }, relancer: () => { delete ui.conseils[ui.mode]; rendre(); },
  envie: async b => { b.disabled = true; const {n, h} = b.dataset, p = await portrait(n, h).catch(() => null); ajouterSansRelancer(p || {name: n, house: h, src: ''}); b.textContent = 'Dans tes envies'; },
  exclure: b => { const c = {name: b.dataset.n, house: b.dataset.h}; etat.exclus = [...new Set([...(etat.exclus || []), cleParfum(c)])]; for (const x of Object.values(ui.conseils)) if (x?.l) x.l = x.l.filter(y => !memeParfum(y, c)); garder(); rendre(); dire1("Je ne te le proposerai plus"); },
  idee: b => discuter(b.dataset.t), vider: () => { ui.chat = []; localStorage.removeItem('sg_chat'); rendre(); },
  prix: () => lancerPrix(false), 'prix-ia': () => lancerPrix(true),
  vestiaire: () => { try { S.geminiKey = JSON.parse(localStorage.getItem('vs_settings')).geminiKey; garderReglages(); rendre(); reglages(); dire1('Clé Gemini reprise'); } catch { dire1('Clé introuvable'); } },
  exporter: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({v: 1, ...etat}, null, 1)], {type: 'application/json'})); a.download = `sillage-${jourISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
};
function ajouterSansRelancer(p) { const c = ui.conseils; ajouter(p, 'env'); ui.conseils = c; }
function majSuivi(p) { const z = $('.suivi'); if (z && ouverte === p) z.outerHTML = suivi(p); const f = $('#ffl svg'); if (f) f.outerHTML = flaconSVG(p); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-vue]');
  if (b) { if (b.dataset.vue) { fermer(); aller(b.dataset.vue); } else A[b.dataset.a]?.(b); return; }
  if (e.target.id === 'feuille') fermer();
});
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.f; if (!k) return; e.preventDefault();
  ({chercher: () => rechercher(f.elements.q.value), chat: () => { const t = f.elements.t.value; f.elements.t.value = ''; discuter(t); }, fiche: () => enregistrerFiche(f), reglages: () => garderForm(f), lus: () => ajouterLus(f)})[k]();
});
document.addEventListener('change', async e => {
  const t = e.target, k = t.dataset.c, p = ouverte;
  if (k === 'tri') { ui.tri = t.value; rendre(); }
  if (k === 'photo' && t.files[0]) { surPhoto(t.files[0]); t.value = ''; }
  if (k === 'nomfichier' && t.files[0]) t.parentElement.firstChild.textContent = 'Photo prête : ' + t.files[0].name;
  if (k === 'niveau') { p.level = +t.value; p.updatedAt = now(); garder(); rendre(); }
  if (k === 'comment') { p.comment = t.value.trim(); p.updatedAt = now(); garder(); }
  if (k === 'importer' && t.files[0]) try {
    const d = JSON.parse(await t.files[0].text()); if (!Array.isArray(d.items) || d.items.some(x => !x.id || !x.name)) throw 0;
    etat = fusion(etat, d); ui.conseils = {}; await garder(); fermer(); rendre(); dire1(`${d.items.length} parfums importés`);
  } catch { dire1("Ce fichier n'est pas une sauvegarde de Sillage"); }
});
document.addEventListener('input', e => { if (e.target.dataset.c === 'niveau') { $('.niv output').textContent = e.target.value + ' %'; const f = $('#ffl svg'); if (f) f.outerHTML = flaconSVG({...ouverte, level: +e.target.value}); } });
$('#feuille').addEventListener('close', () => { ouverte = courant = null; });
addEventListener('hashchange', () => aller(location.hash.slice(1)));
document.addEventListener('visibilitychange', () => { if (document.hidden) idb.set('etat', etat).catch(() => {}); else synchro(); });

(async () => {
  const e = await idb.get('etat').catch(() => null); if (e) etat = {...etat, ...e};
  navigator.storage?.persist?.().catch(() => {});
  aller(location.hash.slice(1) || 'etagere'); synchro();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
