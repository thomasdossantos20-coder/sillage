/* Sillage : collection de parfums, présentée comme l'orgue d'un parfumeur.
   Données sur l'appareil + synchro dans un dépôt GitHub privé. Aucune clé dans ce code. */
'use strict';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => Date.now();
/* une modification est toujours postérieure à la précédente, même si l'autre appareil a une horloge en avance */
const apres = t => Math.max(now(), (t || 0) + 1);
const url = u => /^https:\/\//.test(u || '') ? esc(u) : '#';
const euro = n => Number(n).toLocaleString('fr-FR', {style: 'currency', currency: 'EUR'});
const jourISO = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dateFR = t => new Date(t).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'});

/* ---------- réglages et état ---------- */
const DEFAUTS = {geminiKey: '', ghToken: '', ghOwner: 'thomasdossantos20-coder', ghRepo: 'sillage-data', lieu: 'Paris', lat: 48.85, lon: 2.35};
let S = {...DEFAUTS};
try { S = {...DEFAUTS, ...JSON.parse(localStorage.getItem('sg_reglages') || '{}')}; } catch {}
const garderReglages = () => { try { localStorage.setItem('sg_reglages', JSON.stringify(S)); } catch {} };

/* journal : un port par entrée {id, p: parfum, avec: second parfum, d: jour, h: 'jour'|'soir', occ, sprays, tenue, fort, compl, at}
   accords : superpositions essayées {id: 'a+b', a, b, avis: 1|-1, note, at} */
let etat = {items: [], tomb: {}, gouts: {}, gAt: 0, exclus: [], exAt: 0, journal: [], accords: [], vers: {}, updatedAt: 0};
const ui = {vue: 'porter', liste: 'col', f: null, bilan: false, tri: 'ajout', toutVoir: false, q: '', res: null, mode: 'proche', conseils: {}, chat: [], occupe: false, meteo: null};
try { ui.chat = JSON.parse(localStorage.getItem('sg_chat') || '[]'); } catch {}
let minuteur;
async function garder(sync = true) {
  etat.updatedAt = now();
  await idb.set('etat', etat).catch(() => dire1("L'appareil refuse d'enregistrer (navigation privée ?)"));
  if (sync) { clearTimeout(minuteur); minuteur = setTimeout(() => synchro(), 3000); }
}
const collection = () => etat.items.filter(p => p.list === 'col');
const envies = () => etat.items.filter(p => p.list === 'env');
const essais = () => etat.items.filter(p => p.list === 'ess');
const parId = id => etat.items.find(p => p.id === id);
/* un dupe étiqueté du nom exact de l'original : ce n'est pas le même flacon que le vrai */
const jumeau = p => p.kind === 'dupe' && !!p.ref?.name && memeParfum(p.ref, p);
const cleItem = p => cleParfum(p) + (jumeau(p) ? '|dupe' : '') + '|' + plat(p.conc);
const possede = p => { const l = etat.items.filter(x => memeParfum(x, p)); return l.find(x => x.list === 'col') || l[0]; };

/* ces champs ont leur propre date : un commentaire écrit sur le téléphone survit à un prix saisi sur le Mac */
const CHAMPS_DATES = ['comment', 'rating', 'level', 'list', 'price', 'size', 'essai'];
function changer(p, champs) {
  p.maj = {...p.maj}; Object.assign(p, champs); p.updatedAt = apres(p.updatedAt);
  for (const k of CHAMPS_DATES) if (k in champs) p.maj[k] = Math.max(p.updatedAt, (p.maj[k] || 0) + 1);
}

/* ---------- ports : le journal fait foi, p.worn en est tiré ---------- */
/* la nuit appartient à la veille jusqu'à 5 h */
const jourPort = (t = now()) => jourISO(new Date(t - 5 * 36e5));
function migrer(e, connus = []) {
  /* une ancienne version de l'appli peut avoir réécrit le dépôt sans journal : le nôtre fait alors foi */
  if (!Array.isArray(e.journal)) e.journal = connus.length ? [] : (e.items || []).flatMap(p => (p.worn || []).map(d => ({id: 'm' + p.id + d, p: p.id, d, h: 'jour', at: p.updatedAt || 1})));
  if (!Array.isArray(e.accords)) e.accords = [];
  return e;
}
function recalculer() {
  const par = {};
  for (const j of etat.journal) for (const id of [j.p, j.avec]) if (id) (par[id] = par[id] || new Set()).add(j.d);
  for (const p of etat.items) { p.worn = [...(par[p.id] || [])].sort(); delete p.nonPorte; }
}
const portsDuJour = (d = jourPort()) => etat.journal.filter(j => j.d === d).sort((x, y) => x.at - y.at);
const portsDe = p => etat.journal.filter(j => j.p === p.id || j.avec === p.id).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : x.at - y.at);
const SPRAYS_ML = 10;
/* un port entame le flacon quand on connaît sa contenance ; annuler le remplit d'autant */
function entamer(p, sprays) {
  const ml = parseFloat(String(p?.size || '').replace(',', '.'));
  if (!p || p.level == null || !(ml > 0) || !sprays) return 0;
  const avant = p.level; changer(p, {level: Math.max(0, Math.round(10 * (avant - 100 * sprays / SPRAYS_ML / ml)) / 10)});
  return Math.round(10 * (avant - p.level)) / 10;
}
const rendreNiveau = (p, pris) => { if (p && pris > 0 && p.level != null) changer(p, {level: Math.min(100, Math.round(10 * (p.level + pris)) / 10)}); };
function porter(p, o = {}) {
  const h = new Date().getHours(), j = {id: uid(), p: p.id, d: jourPort(), h: h >= 17 || h < 5 ? 'soir' : 'jour', sprays: 3, ...o, at: now()};
  etat.journal.push(j);
  j.pris = entamer(p, j.sprays); if (j.avec) j.pris2 = entamer(parId(j.avec), 1);
  recalculer(); garder(); return j;
}
function modifierPort(j, champs) { Object.assign(j, champs, {at: apres(j.at)}); recalculer(); garder(); }
function oterPort(j) {
  etat.tomb[j.id] = apres(j.at); etat.journal = etat.journal.filter(x => x !== j);
  rendreNiveau(parId(j.p), j.pris); if (j.avec) rendreNiveau(parId(j.avec), j.pris2);
  recalculer(); garder();
}
const monProfil = () => profil(collection(), etat.gouts);

let tToast;
const TOAST = $('#toast');
/* une feuille ouverte passe devant tout le reste : le message doit s'afficher dedans */
function dire1(t, ms = 3200) { const e = TOAST, d = $('#feuille'); if (d.append) (d.open ? d : document.body).append(e); e.textContent = t; e.classList.add('on'); clearTimeout(tToast); tToast = setTimeout(() => e.classList.remove('on'), ms); }

/* ---------- navigation ---------- */
const VUES = {etagere: vEtagere, chercher: vChercher, orgue: vOrgue, nez: vNez, apprendre: vApprendre};
/* les pages rangées sous un onglet : le geste retour y ramène */
const RACINE = 'porter', PARENT = {nez: 'chercher', apprendre: 'orgue', melanger: 'porter', carnet: 'orgue'};
const remonter = (v, t) => `<button class="retour" data-a="remonter" data-k="${v}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>${t}</button>`;
/* points d'accroche des modules porter.js, achat.js et apprendre.js.
   BLOCS : fonctions qui rendent du HTML. APRES : fonctions appelées une fois la vue affichée. FORMS, CHAMPS : envois et changements. */
const BLOCS = {etagere: [], envies: [], essais: [], orgue: [], fiche: [], ficheBas: []};
const APRES = {etagere: [], porter: [], chercher: [], orgue: [], nez: [], fiche: []};
const FORMS = {}, CHAMPS = {};
const blocs = (k, ...x) => BLOCS[k].map(f => f(...x) || '').join('');
function aller(v) {
  if (!VUES[v]) v = RACINE;
  /* retour ramène à l'accueil, puis quitte ; sans empiler tous les onglets visités */
  if (location.hash !== '#' + v) {
    if (PARENT[v]) history[history.state?.feuille ? 'replaceState' : 'pushState']({onglet: 1, sous: 1}, '', '#' + v);
    else if (location.hash === '#' + RACINE && !history.state) history.pushState({onglet: 1}, '', '#' + v);
    else history.replaceState(history.state ? {onglet: 1} : null, '', '#' + v);
  }
  ui.vue = v;
  rendre(); scrollTo(0, 0);
}
function rendre() {
  $$('nav [data-vue]').forEach(b => b.dataset.vue === (PARENT[ui.vue] || ui.vue) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  /* la page peut se redessiner pendant qu'on écrit (synchro, réponse du Nez) : on rend le texte et le curseur */
  const z = $('#vue'), champs = () => $$('form [name="q"], form [name="t"]', z), saisie = z.dataset.v === ui.vue && champs().map(c => [c.form.dataset.f, c.value, c === document.activeElement]);
  z.innerHTML = VUES[ui.vue](); z.dataset.v = ui.vue; guetter(z);
  for (const [f, t, ici] of saisie || []) { const c = champs().find(x => x.form.dataset.f === f); if (!c) continue; if (t) c.value = t; if (ici && document.activeElement !== c) { c.focus({preventScroll: true}); c.setSelectionRange?.(c.value.length, c.value.length); } }
  for (const f of APRES[ui.vue] || []) f();
  if (ui.vue === 'chercher' && !ui.res && ui.conseils[ui.mode] === undefined && collection().length) lancerConseils();
}

/* ---------- étagère ---------- */
const TRIS = {ajout: 'Ajout récent', nom: 'Nom', note: 'Mes préférés', famille: 'Ambiance'};
/* filtres qui se combinent : une saison, une ambiance, une note, original ou dupe */
const VIDE = {saison: '', fam: '', note: '', kind: ''};
const filtre = () => ui.f || (ui.f = {...VIDE});
/* un parfum compte dans une ambiance dès qu'elle fait un cinquième de ses notes, pas seulement dans sa dominante */
const ambiances = p => { const F = familles(p), l = Object.keys(F).filter(f => F[f] >= .2); return l.length ? l : Object.keys(F).slice(0, 1); };
/* « musc » et « musc blanc », « rose » et « rose de Damas » : pour un débutant c'est la même odeur */
const GROUPES = {'white musk': 'musk', 'damask rose': 'rose', 'turkish rose': 'rose', 'bulgarian rose': 'rose', 'may rose': 'rose', 'jasmine sambac': 'jasmine', 'cedar': 'cedarwood', 'pink pepper': 'pepper', 'black pepper': 'pepper', 'peru balsam': 'balsam of peru'};
const groupe = n => { const k = canon(n); return NOTES[GROUPES[k]] ? GROUPES[k] : k; };
const passe = (p, f = filtre()) => (!f.kind || p.kind === f.kind) && (!f.saison || saisonsDe(p).includes(f.saison)) && (!f.fam || ambiances(p).includes(f.fam)) && (!f.note || toutes(p).some(n => groupe(n) === f.note));
function filtresHTML(l) {
  const f = filtre(), actif = Object.values(f).some(Boolean);
  /* le nombre tient compte des autres filtres déjà choisis */
  const puce = (k, v, t, c) => { const n = l.filter(p => passe(p, {...f, [k]: v})).length; return n || f[k] === v ? `<button data-a="filtre" data-k="${k}" data-v="${v}" aria-pressed="${f[k] === v}">${c ? `<s style="background:${c}"></s>` : ''}${esc(t)} <b>${n}</b></button>` : ''; };
  const fams = Object.keys(FAMILLES).map(k => [k, l.filter(p => ambiances(p).includes(k)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  return `<div class="filtres"><div class="puces" role="group" aria-label="Saison">${['summer', 'winter', 'spring', 'autumn'].map(k => puce('saison', k, SAISONS[k])).join('')}</div>
    <div class="puces" role="group" aria-label="Ambiance">${fams.map(([k]) => puce('fam', k, FAMILLES[k].n, FAMILLES[k].c)).join('')}</div>
    <div class="filtres-bas"><div class="puces" role="group" aria-label="Type">${puce('kind', 'original', 'Originaux')}${puce('kind', 'dupe', 'Dupes')}${f.note ? `<button data-a="filtre" data-k="note" data-v="${esc(f.note)}" aria-pressed="true">${esc(nomNote(f.note))}</button>` : ''}${actif ? '<button class="raz" data-a="filtre-raz">Tout voir</button>' : ''}</div>
    <label class="tri">Trier <select data-c="tri">${Object.entries(TRIS).map(([k, t]) => `<option value="${k}"${ui.tri === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div></div>`;
}
/* ---------- bilan : ce qui revient dans la collection ---------- */
function bilan(l = collection()) {
  const par = {}, moy = x => { const n = x.filter(p => p.rating); return n.length ? n.reduce((s, p) => s + p.rating, 0) / n.length : null; };
  for (const p of l) for (const k of new Set(toutes(p).map(groupe))) if (NOTES[k]) (par[k] = par[k] || []).push(p);
  const notes = Object.entries(par).filter(([k, x]) => x.length >= 2 && !PO_TECHNIQUES.has(k)).map(([k, x]) => ({k, l: x, n: x.length, m: moy(x)})).sort((a, b) => b.n - a.n || (b.m || 0) - (a.m || 0));
  return {n: l.length, notes, dupes: l.filter(p => p.kind === 'dupe').length, moy: moy(l), saisons: Object.keys(SAISONS).map(s => [s, l.filter(p => saisonsDe(p).includes(s)).length]), fams: Object.keys(FAMILLES).map(k => { const x = l.filter(p => ambiances(p).includes(k)); return {k, n: x.length, m: moy(x)}; }).filter(x => x.n).sort((a, b) => b.n - a.n)};
}
const virgule = x => x.toLocaleString('fr-FR', {maximumFractionDigits: 1});
function bilanHTML() {
  const b = bilan(); if (b.n < 3 || !b.notes.length) return '';
  const max = b.notes[0].n, haut = b.notes.filter(x => x.m != null && b.moy != null && x.m >= b.moy + .4 && x.l.filter(p => p.rating).length >= 2).sort((x, y) => y.m - x.m)[0], bas_ = b.notes.filter(x => x.m != null && b.moy != null && x.m <= b.moy - .4 && x.l.filter(p => p.rating).length >= 2).sort((x, y) => x.m - y.m || y.n - x.n)[0];
  const sais = Object.fromEntries(b.saisons), un = b.notes[0];
  return `<section class="bilan"><h2>Ton bilan</h2><p>Tu as ${un.n} parfums avec ${avecArticle(un.k)}${b.notes[1] ? ` et ${b.notes[1].n} avec ${avecArticle(b.notes[1].k)}` : ''} : c’est ce qui revient le plus chez toi.${haut ? ` Ceux que tu notes le mieux contiennent souvent ${avecArticle(haut.k)} (${virgule(haut.m)} sur 5).` : ''}${bas_ ? ` Ceux avec ${avecArticle(bas_.k)} te plaisent moins (${virgule(bas_.m)} sur 5).` : ''}</p>
    <ul class="bilan-l">${b.notes.slice(0, ui.bilan ? 20 : 6).map(x => `<li><button data-a="bilan-note" data-v="${esc(x.k)}"><span>${esc(nomNote(x.k))}</span><i style="--l:${x.n / max};background:${FAMILLES[NOTES[x.k].f]?.c || '#9AA8A1'}"></i><b>${x.n}</b><small>${x.m != null ? `${virgule(x.m)} / 5` : ''}</small></button></li>`).join('')}</ul>
    ${b.notes.length > 6 ? `<button class="lien" data-a="bilan-plus">${ui.bilan ? 'Voir moins' : `Voir les ${Math.min(20, b.notes.length)} notes`}</button>` : ''}
    <p>Pour l’hiver, tu as ${sais.winter} parfum${sais.winter > 1 ? 's' : ''} ; pour l’été, ${sais.summer ? 'tu en as ' + sais.summer : 'aucun'}. ${b.dupes ? `Côté flacons : ${b.dupes} dupe${b.dupes > 1 ? 's' : ''} et ${b.n - b.dupes} ${b.n - b.dupes > 1 ? 'originaux' : 'original'}.` : ''}</p>
    <p class="prov">Touche une note pour voir les parfums qui la contiennent. Les notes sur 5 sont la moyenne de tes avis.</p></section>`;
}
const FEMININ = /^(vanille|rose|fève|cannelle|bergamote|framboise|cerise|pêche|poire|pomme|mangue|fraise|prune|figue|noix|lavande|violette|menthe|sauge|mousse|myrrhe|cardamome|tubéreuse|praline|baie|fleur|feuille|datte|noisette|pistache|mandarine|pivoine|fumée|mûre)/i;
const avecArticle = k => { const n = bas(nomNote(k)); return /^(notes?|fruits|fleurs|épices|résines|dattes|muscs|bois |herbes|agrumes)/.test(n) ? (/^bois /.test(n) ? 'du ' : 'des ') + n : /^[aeiouhàâéèêîôû]/i.test(n) ? 'de l’' + n : (FEMININ.test(n) ? 'de la ' : 'du ') + n; };
function vEtagere() {
  const col = collection(), env = envies(), ess = essais(), src = {col, env, ess}[ui.liste];
  if (!etat.items.length) return `<section class="vide"><div class="vide-fl">${['apothicaire', 'cylindre', 'carre'].map((s, i) => flaconSVG({name: '', house: 'x' + i, level: 0, look: {s, sansEtiquette: true}})).join('')}</div>
    <h1>Ton étagère est vide</h1>${teAInstaller() && !S.ghToken ? '<p class="astuce"><b>D’abord sur iPhone :</b> touche Partager, puis « Sur l’écran d’accueil », et rouvre Sillage depuis son icône. Une connexion faite ici, dans Safari, ne suivrait pas.</p>' : ''}${S.ghToken ? '<p>Ajoute un premier parfum.</p>' : `<h2 class="petit">Ta collection est déjà sur un autre appareil ?</h2><p>Sur le Mac, ouvre les réglages de Sillage et touche « Brancher mon téléphone ». Un code s’affiche.</p><div class="rang">${teAccueil()}</div><p><button class="lien" data-a="reglages">Mettre le jeton et la clé à la main</button></p><h2 class="petit">Sinon</h2>`}
    <div class="rang"><button class="b${S.ghToken ? ' plein' : ''}" data-vue="chercher">Chercher un parfum</button></div></section>`;
  return `<section class="tete"><h1>${{col: 'Ma collection', env: 'Mes envies', ess: 'Mes essais'}[ui.liste]}</h1>
      <div class="onglets" role="group" aria-label="Liste affichée">${[['col', 'Mes parfums', col.length], ['env', 'Envies', env.length], ['ess', 'Essais', ess.length]].filter(([k, , n]) => k !== 'ess' || n || ui.liste === 'ess').map(([k, l, n]) => `<button data-a="liste" data-k="${k}" aria-pressed="${ui.liste === k}">${l} <b>${n}</b></button>`).join('')}</div></section>
    ${ui.liste === 'col' ? '' : blocs({env: 'envies', ess: 'essais'}[ui.liste])}
    ${src.length ? `${src.length >= 4 ? filtresHTML(src) : ''}
      ${etageres(src)}` : `<p class="note-vide">${ui.liste === 'ess' ? "Rien à l'essai. En boutique, cherche le parfum ou prends-le en photo, puis touche « Mettre à l'essai »." : "Rien ici pour l'instant. Ajoute une envie depuis la recherche ou les idées de l’onglet Découvrir."}</p>`}${ui.liste === 'col' ? bilanHTML() : ''}`;
}
function trier(l) {
  const f = {ajout: (a, b) => b.addedAt - a.addedAt, nom: (a, b) => a.name.localeCompare(b.name, 'fr'), note: (a, b) => (b.rating || 0) - (a.rating || 0),
    famille: (a, b) => famille(a).localeCompare(famille(b))}[ui.tri];
  return [...l].sort(f);
}
function etageres(l) {
  const v = trier(l.length >= 4 ? l.filter(p => passe(p)) : l);
  if (!v.length) return `<p class="note-vide">Aucun parfum avec tous ces choix à la fois.</p>`;
  return `<ul class="etageres">${v.map(p => `<li><button class="case" data-a="fiche" data-id="${esc(p.id)}"><span class="fl">${visuel(p)}</span>
    <span class="carton"><strong>${esc(p.name)}</strong><span>${esc(p.house)}</span>${p.kind === 'dupe' ? '<em>Dupe</em>' : ''}${p.rating ? `<i aria-label="${p.rating} sur 5">${'●'.repeat(p.rating)}</i>` : ''}${p.list === 'col' && p.level != null ? `<u class="jauge${p.level <= 20 ? ' bas' : ''}" title="${p.level > 0 ? `Il reste environ ${Math.round(p.level)} %` : 'Flacon fini'}"><b style="width:${Math.round(p.level)}%"></b></u>` : ''}</span></button></li>`).join('')}</ul>`;
}

/* ---------- parfum du jour ---------- */
async function meteo() {
  if (ui.meteo && now() - ui.meteo.t < 36e5) return ui.meteo;
  const d = await enCache(`mt2:${S.lat},${S.lon}`, 36e5, async () => {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat}&longitude=${S.lon}&current=temperature_2m,precipitation&hourly=temperature_2m,precipitation_probability&forecast_days=2&timezone=auto`, {signal: AbortSignal.timeout(8000)});
    if (!r.ok) throw new Error('météo'); return {...(await r.json()), t: now()};
  });
  /* hors ligne, une météo de la veille ne vaut rien */
  if (now() - d.t > 3 * 36e5) throw new Error('météo trop ancienne');
  return ui.meteo = {t: d.t, temp: Math.round(d.current.temperature_2m), pluie: d.current.precipitation > 0, heures: d.hourly || {time: []}};
}
/* le temps qu'il fera tant que le parfum est sur la peau, pas à l'instant où on ouvre l'appli : à 8 h, on regarde jusqu'à 20 h.
   temp : la moyenne de ces heures ; min et max : ce qu'on affiche */
function meteoA(m, quand = 'maintenant') {
  if (!m) return m;
  const d = new Date(now()), h = d.getHours(), demain = quand.startsWith('demain'), j = jourISO(new Date(now() + (demain ? JOUR : 0))), soir = quand === 'soir' || quand === 'demainsoir' || (quand === 'maintenant' && (h >= 17 || h < 5));
  const [de, a] = soir ? [demain || (h >= 5 && h < 19) ? 19 : h, demain || h >= 5 ? 23 : Math.max(h, 4)] : [demain ? 8 : h, 20], T = m.heures.temperature_2m || [], l = [];
  let pluie = false;
  (m.heures.time || []).forEach((t, k) => { const x = +t.slice(11, 13); if (t.slice(0, 10) === j && x >= de && x <= a && Number.isFinite(T[k])) { l.push(T[k]); pluie = pluie || (m.heures.precipitation_probability?.[k] || 0) >= 50; } });
  if (!l.length) return {temp: m.temp, min: m.temp, max: m.temp, pluie: m.pluie};
  if (!demain && de === h) l[0] = m.temp;
  return {temp: Math.round(l.reduce((x, y) => x + y, 0) / l.length), min: Math.round(Math.min(...l)), max: Math.round(Math.max(...l)), pluie: pluie || (quand === 'maintenant' && m.pluie)};
}
const meteoTexte = t => t.max - t.min >= 2 ? `${t.min} à ${t.max} °C` : `${t.temp} °C`;
const saisonDe = m => {
  const mois = new Date().getMonth();
  return m ? (m.temp >= 23 ? 'summer' : m.temp >= 14 ? (mois < 6 ? 'spring' : 'autumn') : m.temp >= 9 ? 'autumn' : 'winter') : ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][mois];
};
const ADJ = {agrumes: "d'agrumes", fruite: 'fruitées', vert: 'vertes', floral: 'florales', fleurblanche: 'de fleurs blanches', poudre: 'poudrées', epice: 'épicées', bois: 'boisées', cuirfume: 'cuirées', ambre: 'ambrées', gourmand: 'gourmandes', musc: 'musquées', marin: 'marines', oud: "d'oud"};
const famillesTexte = p => liste(Object.keys(familles(p)).slice(0, 2).map(f => ADJ[f]));

/* ---------- recherche ---------- */
function vChercher() {
  const tete = `<section class="tete"><h1>Découvrir</h1></section>
    <form class="cherche" data-f="chercher" role="search"><input type="search" name="q" value="${esc(ui.q)}" placeholder="Parfum, marque ou note" aria-label="Parfum, marque ou note" autocomplete="off" enterkeyhint="search"><button class="b plein">Chercher</button></form>`;
  if (ui.res) return `${tete}<div id="res" aria-live="polite">${resultats()}</div>`;
  const c = ui.conseils[ui.mode];
  return `${tete}<div class="duo"><label class="b"><input type="file" accept="image/*" data-c="photo" class="cache">Avec une photo</label><button class="b" data-vue="nez">Demander au Nez</button></div>
    ${bsBloc()}
    <section class="idees"><h2>Des idées pour toi</h2><div class="puces" role="group" aria-label="Type d’idée">${Object.entries(MODES).map(([k, [l]]) => `<button data-a="mode" data-k="${k}" aria-pressed="${ui.mode === k}">${l}</button>`).join('')}</div>
    <div id="cons" aria-live="polite">${!collection().length ? '<p class="note-vide">Ajoute quelques parfums à ta collection pour recevoir des idées.</p>' : c?.err ? `<p class="err">${esc(c.err)}</p><button class="b" data-a="relancer">Réessayer</button>` : c?.l ? cartes(c.l) : '<p class="charge">Je compare tes parfums à la base, quelques secondes…</p>'}</div></section>
`;
}
/* « frais », « sucré », « boisé » : des mots de tous les jours vers une famille */
const MOTS_FAMILLE = {gourmand: 'sucre gourmand sucree gourmande dessert', agrumes: 'frais fraiche fraicheur agrume agrumes citronne', musc: 'propre musc musque linge savon', bois: 'boise boisee bois', fruite: 'fruite fruitee fruit fruits', epice: 'epice epicee epices', poudre: 'poudre poudree talc', marin: 'marin marine mer iode', floral: 'floral florale fleuri fleurs', fleurblanche: 'solaire', cuirfume: 'cuir fume fumee', ambre: 'ambre ambree oriental orientale chaud resine', vert: 'vert verte aromatique herbe', oud: ''};
const famCherchee = q => { const m = mots(q).join(' '); return Object.keys(MOTS_FAMILLE).find(k => MOTS_FAMILLE[k].split(' ').includes(m)); };
const ligneHTML = (p, sous = '', plus = '') => {
  const a = (p.id && parId(p.id)) || possede(p);
  return `<li><button class="ligne" data-a="ouvrir"${a ? ` data-id="${esc(a.id)}"` : ''} data-n="${esc(p.name)}" data-h="${esc(p.house)}">${visuel(a || {...p, level: 92})}<span><strong>${esc(p.name)}</strong><span>${esc(p.house)}</span>${sous ? `<small>${sous}</small>` : ''}${a?.list === 'col' ? '' : ctLigne(p)}</span>${a ? `<em>${{col: 'Tu l’as', env: 'Envie', ess: 'À l’essai'}[a.list]}</em>` : ''}</button>${plus}</li>`;
};
function resultats() {
  const r = ui.res;
  if (r.charge) return `<p class="charge">Je cherche « ${esc(ui.q)} »…</p>`;
  const vide = !r.miens.length && !r.dupes.length && !r.base.length && !r.note && !r.fam;
  return `<button class="retour" data-a="effacer"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Revenir aux idées</button>${r.err ? `<p class="err">${esc(r.err)}</p>` : ''}
    ${r.miens.length ? `<h2 class="petit">Chez toi</h2><ul class="lignes">${r.miens.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.fam ? `<h2 class="petit">${esc(FAMILLES[r.fam.k].n)}</h2><p class="def">${esc(FAMILLES[r.fam.k].d)}</p><button class="b" data-a="bs-affiner" data-k="fam" data-v="${r.fam.k}">Affiner par saison ou par prix</button><ul class="lignes">${r.fam.l.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.note ? `<h2 class="petit">Avec la note ${esc(bas(NOTES[r.note.k].n))}</h2><p class="def">${esc(NOTES[r.note.k].d)}</p><button class="b" data-a="bs-affiner" data-k="note" data-v="${esc(r.note.k)}">Affiner par saison ou par prix</button><ul class="lignes">${r.note.l.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.base.length ? `<h2 class="petit">Parfums</h2><ul class="lignes">${r.base.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${r.dupes.length ? `<h2 class="petit">Dupes et originaux</h2><ul class="lignes">${r.dupes.map(p => ligneHTML(p, p.sous)).join('')}</ul>` : ''}
    <div class="secours"><p>${vide ? `Je n'ai pas trouvé « ${esc(ui.q)} » dans la base.` : 'Ce n’est pas celui que tu cherches ?'} Le Nez peut chercher sa composition sur le web.</p><button class="b" data-a="demander-fiche">Demander au Nez</button><button class="lien" data-a="manuel">Remplir à la main</button></div>`;
}
let nRech = 0;
async function rechercher(q) {
  q = q.trim(); if (!q) return;
  const n = ++nRech, m = mots(q), ok = p => { const t = mots(p.name + ' ' + p.house).join(' '); return m.every(x => t.includes(x)); };
  ui.q = q; ui.res = {charge: true}; if (ui.vue !== 'chercher') aller('chercher'); else rendre();
  const vus = new Set(), dupes = [];
  for (const d of DUPES) for (const [x, sous] of [[enPaire(d.d), 'Rappelle ' + d.o.join(', ')], [enPaire(d.o), 'Existe en version moins chère']])
    if (ok(x) && !vus.has(cleParfum(x)) && !possede(x)) { vus.add(cleParfum(x)); dupes.push({...x, sous: esc(sous)}); }
  const k = canon(q), res = {miens: etat.items.filter(ok), dupes: dupes.slice(0, 8), base: [], note: null, fam: null, err: ''}, fam = famCherchee(q);
  const [b, nt, fa, lo] = await Promise.allSettled([chercher(q), NOTES[k] ? bsPar({note: k}).then(liste => ({liste})) : Promise.resolve(null), fam ? bsPar({fam}) : Promise.resolve(null), bsChercher(q)]);
  if (n !== nRech) return;
  if (b.status === 'fulfilled') {
    /* la base renvoie aussi des rapprochements lointains : on garde ce qui contient un mot cherché, les meilleurs d'abord */
    const pts = p => { const t = mots(p.name + ' ' + p.house); return m.filter(x => t.some(y => y.startsWith(x))).length; };
    res.base = b.value.filter(p => !possede(p) && pts(p) >= Math.ceil(m.length / 2)).sort((x, y) => pts(y) - pts(x));
    res.dupes = res.dupes.filter(d => !res.base.some(x => memeParfum(x, d)));
  } else if (lo.status !== 'fulfilled') res.err = b.reason.message;
  if (lo.status === 'fulfilled') { const l = lo.value.filter(p => !possede(p)), vusB = new Set(l.map(cleParfum)); res.base = [...l, ...res.base.filter(p => !vusB.has(cleParfum(p)))]; res.dupes = res.dupes.filter(d => !res.base.some(x => memeParfum(x, d))); }
  if (fa.status === 'fulfilled' && fa.value?.length) { res.fam = {k: fam, l: fa.value}; res.miens = etat.items.filter(p => ok(p) || famille(p) === fam); }
  if (nt.status === 'fulfilled' && nt.value?.liste.length) res.note = {k, l: nt.value.liste.filter(p => !res.base.some(x => memeParfum(x, p)))};
  if (res.note && !res.note.l.length) res.note = null;
  ui.res = res; if ($('#res')) { $('#res').innerHTML = resultats(); guetter($('#res')); }
}

/* ---------- mon orgue ---------- */
function vOrgue() {
  const col = collection();
  if (!col.length) return `<section class="tete"><h1>Mes goûts</h1></section><p class="note-vide">Ajoute des parfums à ta collection : tes goûts et leurs notes viendront se ranger ici.</p>`;
  const prof = monProfil(), rangs = [['top', 'Tête', 'ce que tu sens tout de suite, une quinzaine de minutes'], ['heart', 'Cœur', 'le caractère du parfum, pendant quelques heures'], ['base', 'Fond', 'ce qui reste sur la peau et les vêtements']];
  const max = {}; const parRang = {};
  for (const [r] of rangs) {
    const c = {}; for (const p of col) for (const n of p[r] || []) { const k = canon(n); (c[k] = c[k] || new Set()).add(p.id); }
    parRang[r] = Object.entries(c).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    max[r] = parRang[r][0]?.[1] || 1;
  }
  const libres = [...new Set(col.flatMap(p => p.notes || []).map(canon))];
  return `<section class="tete"><h1>Mes goûts</h1></section>${portraitGout(prof)}${blocs('orgue', 'gouts')}
    <section class="tete orgue-t"><h2>Mon orgue à parfums</h2><p>Toutes les notes de ta collection. Plus une fiole est pleine, plus la note revient. Touche-la pour savoir ce qu'elle sent.</p></section>
    <div class="orgue">${rangs.map(([r, n, d]) => `<section class="gradin"><h2>${n} <span>${d}</span></h2><div class="fioles" tabindex="0" role="group" aria-label="Notes de ${bas(n)}">${parRang[r].map(([k, x]) => fiole(k, x / max[r], x)).join('')}</div></section>`).join('')}
    ${libres.length ? `<section class="gradin"><h2>Hors pyramide <span>la marque ne dit pas à quel moment on les sent</span></h2><div class="fioles" tabindex="0" role="group" aria-label="Notes hors pyramide">${libres.map(k => fiole(k, .5, 1)).join('')}</div></section>` : ''}</div>
    <ul class="menus"><li><button data-vue="apprendre"><b>Apprendre les notes</b><span>Un quiz sur tes flacons, et les réponses à tes doutes</span></button></li><li><button data-vue="carnet"><b>Mon carnet</b><span>Les jours où tu as touché « Je le porte »</span></button></li></ul>`;
}
function vApprendre() { return `<section class="tete">${remonter('orgue', 'Mes goûts')}<h1>Apprendre</h1></section>${blocs('orgue', 'apprendre')}`; }
const fiole = (k, plein, n) => { const i = noteInfo(k), g = etat.gouts[k]; return `<button class="fio${g > 0 ? ' aime' : g < 0 ? ' fuit' : ''}" data-a="note" data-k="${esc(k)}" aria-label="${esc(i.n)}, dans ${n} parfum${n > 1 ? 's' : ''}">${fioleSVG(FAMILLES[i.f]?.c || '#9AA8A1', plein)}<span>${esc(i.n)}</span></button>`; };
function portraitGout(prof) {
  const f = prof.familles.filter(x => x[1] >= .03).slice(0, 7), t = f.slice(0, 2).map(x => FAMILLES[x[0]]);
  if (!t.length) return '';
  const n = prof.notes.filter(x => x[1] > 0 && NOTES[x[0]] && !BANALES[x[0]]).slice(0, 4).map(x => bas(NOTES[x[0]].n));
  const sucre = Math.round(100 * prof.familles.filter(x => ['gourmand', 'fruite', 'ambre'].includes(x[0])).reduce((a, b) => a + b[1], 0));
  return `<section class="portrait"><h2>Ton goût, d'après ${prof.n} parfum${prof.n > 1 ? 's' : ''}</h2>
    <p>${t[1] ? 'Tes familles principales' : 'Ta famille principale'} : <b>${esc(bas(t[0].n))}</b>${t[1] ? ` et <b>${esc(bas(t[1].n))}</b>` : ''}. Tes notes repères : ${esc(liste(n))}. Le côté doux et sucré (gourmand, fruité, ambré) pèse ${sucre} % de ce portrait.</p>
    ${barre(f)}</section>`;
}
function barre(f) {
  const t = f.reduce((a, b) => a + b[1], 0) || 1;
  return `<div class="barre" aria-hidden="true">${f.map(([k, x]) => `<i style="flex:${(x / t).toFixed(3)};background:${FAMILLES[k].c}"></i>`).join('')}</div><ul class="legende">${f.map(([k, x]) => `<li><s style="background:${FAMILLES[k].c}"></s>${esc(FAMILLES[k].n)} <b>${Math.round(x * 100)} %</b></li>`).join('')}</ul>`;
}
function ouvrirNote(k) {
  const i = noteInfo(k), f = FAMILLES[i.f], g = etat.gouts[k] || 0, l = etat.items.filter(p => toutes(p).some(n => canon(n) === k));
  feuille(`${ouverte ? `<button class="lien" data-a="retour-fiche">Retour à ${esc(ouverte.name)}</button>` : ''}<div class="note-t">${fioleSVG(f?.c || '#9AA8A1', .8)}<div><h2>${esc(i.n)}</h2>${f ? `<p class="fam"><s style="background:${f.c}"></s>${esc(f.n)}</p>` : ''}</div></div>
    <p class="gros-d">${esc(i.d || "Je n'ai pas encore de description pour cette note.")}</p>${f ? `<p class="def">${esc(f.n)} : ${esc(bas(f.d))}</p>` : ''}
    <div class="rang" role="group" aria-label="Ton avis sur cette note"><button class="b${g > 0 ? ' plein' : ''}" data-a="gout" data-k="${esc(k)}" data-v="1" aria-pressed="${g > 0}">J'aime cette note</button><button class="b${g < 0 ? ' plein' : ''}" data-a="gout" data-k="${esc(k)}" data-v="-1" aria-pressed="${g < 0}">Je n'aime pas</button></div>
    ${l.length ? `<h3>Cette note est dans</h3><ul class="lignes">${l.map(p => ligneHTML(p)).join('')}</ul>` : ''}
    ${NOTES[k] ? `<button class="b large" data-a="q" data-q="${esc(i.n)}">Voir d'autres parfums avec cette note</button>` : ''}`);
}

/* ---------- le Nez ---------- */
const MODES = {proche: ['Proche de mes goûts'], decale: ['Un peu différent'], loin: ['Très différent']};
const IDEES = ['Explique-moi mes goûts comme si je débutais', 'Un parfum sucré mais pas écœurant pour l’été', 'Lequel de mes parfums pour un rendez-vous ?', 'Quels parfums superposer dans ma collection ?', 'Que manque-t-il à ma collection ?'];
function vNez() {
  return `<section class="tete">${remonter('chercher', 'Découvrir')}<h1>Demander au Nez</h1></section>
    <section class="discute"><p class="def">${S.geminiKey ? 'Il connaît ta collection et tes avis. Pose-lui n’importe quelle question sur les parfums.' : 'La discussion utilise Gemini : il faut une clé dans les réglages.'}</p>
    <div id="fil">${fil()}</div>${ui.chat.length ? '' : `<div class="puces plie">${IDEES.map(t => `<button data-a="idee" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
    <form data-f="chat" class="cherche"><input name="t" aria-label="Ta question" placeholder="Pose ta question" autocomplete="off" enterkeyhint="send"><button class="b plein">Envoyer</button></form>
    ${ui.chat.length ? '<button class="lien" data-a="vider">Effacer la discussion</button>' : ''}</section>`;
}
function cartes(l) {
  if (!l.length) return '<p class="note-vide">Rien de nouveau dans ce style. Essaie un autre choix au-dessus.</p>';
  const vus = ui.toutVoir ? l : l.slice(0, 4);
  return `<ul class="cartes">${vus.map(c => {
    const alt = dupesDe(c)[0], orig = originauxDe(c)[0];
    return `<li><button class="carte" data-a="ouvrir" data-n="${esc(c.name)}" data-h="${esc(c.house)}">${visuel({...c, page: c.page || c.fiche?.page, level: 92})}<span><strong>${esc(c.name)}</strong><span class="mais">${esc(c.house)}</span><small>${esc(c.raisons[0])}</small>${ctLigne(c)}</span></button>
      ${alt ? `<button class="alt" data-a="ouvrir" data-n="${esc(alt.name)}" data-h="${esc(alt.house)}">Moins cher : <b>${esc(alt.name)}</b>, ${esc(alt.house)}${ctLigne(alt)}</button>` : orig ? `<button class="alt" data-a="ouvrir" data-n="${esc(orig.name)}" data-h="${esc(orig.house)}">L'original : <b>${esc(orig.name)}</b>, ${esc(orig.house)}${ctLigne(orig)}</button>` : ''}
      <div class="rang"><button class="b" data-a="envie" data-n="${esc(c.name)}" data-h="${esc(c.house)}">Ajouter aux envies</button><button class="lien" data-a="exclure" data-n="${esc(c.name)}" data-h="${esc(c.house)}">Pas pour moi</button></div></li>`;
  }).join('')}</ul>${l.length > vus.length ? `<button class="b large tout" data-a="tout-voir">Voir ${l.length - vus.length} autre${l.length - vus.length > 1 ? 's' : ''} idée${l.length - vus.length > 1 ? 's' : ''}</button>` : ''}`;
}
async function lancerConseils() {
  const m = ui.mode; ui.conseils[m] = null;
  try { ui.conseils[m] = {l: await conseils(m, etat.items, monProfil(), etat.exclus || [])}; }
  catch (e) { ui.conseils[m] = {err: e.message}; }
  if (ui.vue === 'chercher' && !ui.res && ui.mode === m) rendre();
}
/* **gras** et retours à la ligne, rien d'autre */
const texteIA = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split(/\n{2,}/).map(x => `<p>${x.replace(/\n/g, '<br>')}</p>`).join('');
const fil = () => ui.chat.map(m => m.moi ? `<div class="moi">${esc(m.t)}</div>` : `<div class="lui${m.err ? ' err' : ''}">${texteIA(m.t)}${m.p?.length ? `<ul class="lignes">${m.p.map(p => ligneHTML(p, esc(p.pq || ''))).join('')}</ul>` : ''}</div>`).join('') + (ui.occupe ? '<p class="charge">Le Nez réfléchit…</p>' : '');
function brief() {
  const nt = (t, x) => x?.length ? `${t} ${x.map(nomNote).join(', ')}` : '', l = p => `- ${p.name} (${p.house})${p.conc ? ', ' + bas(p.conc) : ''}${p.kind === 'dupe' ? ` [dupe${p.ref?.name ? ' de ' + p.ref.name : ''}${jumeau(p) ? ", notes de l'original" : ''}]` : ''} : ${[nt('tête', p.top), nt('cœur', p.heart), nt('fond', p.base), nt('notes', p.notes)].filter(Boolean).join(' / ') || 'notes inconnues'}${p.seasons?.length ? ` ; saisons : ${p.seasons.map(s => bas(SAISONS[s] || '')).join(', ')}` : ''}${p.hours?.length ? ` ; moments : ${p.hours.map(h => bas(MOMENTS[h] || '')).join(', ')}` : ''}${p.rating ? ` ; noté ${p.rating}/5` : ''}${p.worn?.length ? ` ; porté ${p.worn.length} fois` : ''}${p.level != null ? ` ; reste ${Math.round(p.level)} %` : ''}${p.comment ? ` ; « ${p.comment} »` : ''}`;
  const g = Object.entries(etat.gouts), prof = monProfil(), d = new Date(), nom = id => parId(id)?.name;
  const ports = [...etat.journal].sort((x, y) => x.d < y.d ? 1 : -1).filter(j => nom(j.p)).slice(0, 12).map(j => `${j.d} ${j.h === 'soir' ? 'soir' : 'journée'} : ${nom(j.p)}${j.avec && nom(j.avec) ? ' + ' + nom(j.avec) : ''}${j.occ && OCCASIONS[j.occ] ? ` (${OCCASIONS[j.occ].nom})` : ''}${j.fort > 0 ? ', trop fort' : ''}${j.tenue === 1 ? ', a bien tenu' : j.tenue === -1 ? ', a peu tenu' : ''}${j.compl ? ', compliment reçu' : ''}`);
  const acc = etat.accords.filter(x => nom(x.a) && nom(x.b)).map(x => `${nom(x.a)} + ${nom(x.b)} : ${x.avis > 0 ? 'réussi' : 'raté'}`);
  return `Nous sommes le ${d.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'})}, il est ${d.getHours()} h.${ui.meteo ? ` À ${S.lieu} : ${meteoTexte(meteoA(ui.meteo))} d'ici la fin de la journée, ${meteoTexte(meteoA(ui.meteo, 'soir'))} ce soir.` : ''}\nSa collection :\n${collection().map(l).join('\n') || 'vide'}\nSes envies : ${envies().map(p => `${p.name} (${p.house})`).join(', ') || 'aucune'}\nÀ l'essai : ${essais().map(p => `${p.name} (${p.house})`).join(', ') || 'rien'}\nPortés récemment : ${ports.join(' ; ') || 'rien de noté'}\nSuperpositions essayées : ${acc.join(' ; ') || 'aucune'}\nFamilles dominantes : ${prof.familles.slice(0, 5).map(([k, x]) => `${FAMILLES[k].n} ${Math.round(x * 100)} %`).join(', ')}\nNotes aimées : ${g.filter(x => x[1] > 0).map(x => nomNote(x[0])).join(', ') || 'non précisé'} ; notes refusées : ${g.filter(x => x[1] < 0).map(x => nomNote(x[0])).join(', ') || 'non précisé'}${typeof poPourNez === 'function' ? '\n' + poPourNez() : ''}\nDébute et connaît peu les notes${prof.familles.slice(0, 2).some(x => x[0] === 'gourmand') ? ', aime les parfums sucrés' : ''}. Pour chaque original cher conseillé, cite une alternative moins chère si elle existe vraiment.`;
}
async function discuter(t) {
  t = t.trim(); if (!t || ui.occupe) return false;
  if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); reglages(); return false; }
  const champ = $('.discute input'); if (champ) champ.value = '';
  ui.chat.push({moi: 1, t}); ui.occupe = true; rendre(); $('.discute form')?.scrollIntoView({block: 'end'});
  try {
    await meteo().catch(() => null);
    const hist = ui.chat.filter(m => !m.err).slice(-10), debut = hist.findIndex(m => m.moi);
    const {v} = await gemini(hist.slice(debut).map(m => ({role: m.moi ? 'user' : 'model', parts: [{text: m.moi ? m.t : JSON.stringify({reponse: m.t})}]})),
      {systeme: `${NEZ}\n${brief()}\nRéponds en JSON : {"reponse":"texte court, 120 mots maximum, **gras** permis","parfums":[{"nom":"","maison":"","pourquoi":"12 mots maximum"}]}. "parfums" liste 0 à 5 parfums cités, nom exact. « Mes parfums » veut dire uniquement sa collection. S'il hésite entre deux, tranche : un seul nom d'abord, la raison, puis quand l'autre serait mieux. L'appli a fait un calcul local : si tu t'en écartes, dis pourquoi. Ne repropose jamais une superposition ratée.`, temperature: .7});
    ui.chat.push({t: String(v.reponse || 'Je n’ai pas de réponse à ça.'), p: (Array.isArray(v.parfums) ? v.parfums : []).filter(p => p?.nom).slice(0, 5).map(p => ({name: String(p.nom), house: String(p.maison || ''), pq: String(p.pourquoi || '')}))});
  } catch (e) { ui.chat.push({t: e.message, err: 1}); }
  ui.occupe = false; try { localStorage.setItem('sg_chat', JSON.stringify(ui.chat.slice(-30))); } catch {}
  if (ui.vue === 'nez') { rendre(); $('#fil').lastElementChild?.scrollIntoView({block: 'nearest'}); }
}

/* ---------- feuille (panneau) ---------- */
let courant = null;
function feuille(html) {
  const d = $('#feuille'); d.innerHTML = `<button class="fermer" data-a="fermer" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="contenu">${html}</div>`; if (TOAST.classList.contains?.('on')) d.append(TOAST);
  guetter(d);
  /* le geste retour du téléphone ferme la fiche au lieu de quitter l'appli */
  if (!d.open) { d.showModal(); if (!history.state?.feuille) history.pushState({feuille: 1}, ''); }
  d.scrollTop = 0; d.focus();
}
const fermer = () => { const d = $('#feuille'); if (d.open) d.close(); };

/* ---------- fiche ---------- */
async function ouvrir(name, house, id) {
  const a = parId(id) || possede({name, house}); if (a) return fiche(a);
  feuille(`<p class="charge">J'ouvre la fiche de ${esc(name)}…</p>`);
  const jeton = courant = {};
  try {
    const p = await bsPortrait(name, house);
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
    ${o.length ? blocDupes('Il rappelle', o) : ''}${d.length ? blocDupes('Alternatives moins chères', d) : ''}${(x => x ? `<p><b>À savoir :</b> tu as déjà un parfum inspiré du même original, ${esc(x.name)}.</p>` : '')(acFrere(completer({name, house})))}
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
const PROV = {base: 'Notes publiées par la marque ou un revendeur agréé', boutique: 'Notes relevées chez la marque ou en boutique', 'ia-web': "Notes trouvées sur le web par l'IA, à vérifier", ia: "Notes proposées par l'IA de mémoire, à vérifier", manuel: 'Notes saisies par toi', catalogue: 'Notes relevées dans des parfumeries en ligne'};
const blocDupes = (t, l) => `<h3>${t}</h3><ul class="lignes">${l.slice(0, 5).map(x => ligneHTML({name: x.name, house: x.house}, `${PROXIMITE[x.p] ? PROXIMITE[x.p] + '. ' : ''}${esc(x.t || '')}`)).join('')}</ul>`;
const etage = (n, t, l) => l?.length ? `<div class="et"><dt>${n}<span>${t}</span></dt><dd>${l.map(x => { const i = noteInfo(x); return `<button class="nt" data-a="note" data-k="${esc(i.k)}"><s style="background:${FAMILLES[i.f]?.c || '#9AA8A1'}"></s>${esc(i.n)}</button>`; }).join('')}</dd></div>` : '';
let ouverte = null;
function fiche(p) {
  if (ouverte !== p) for (const k of ['reste', 'fnotes', 'favis', 'favec', 'fachat']) delete apUi.ouverts[k];
  ouverte = p; courant = p;
  const mien = !!p.id, col = p.list === 'col', prof = monProfil(), aff = !col && toutes(p).length && collection().length ? affinite(p, prof) : null;
  const pr = collection().filter(x => x !== p).map(x => [x, ressemblance(p, x)]).filter(x => x[1] >= 30).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const vraie = p.kind === 'dupe' && p.ref?.name ? p.ref : null;
  const orig = originauxDe(p).filter(o => !vraie || !memeParfum(o, vraie)), alts = [...dupesDe(p), ...(vraie && !memeParfum(vraie, p) ? dupesDe(vraie).filter(d => !memeParfum(d, p)) : [])];
  const plie = k => apUi.ouverts[k] ? ' open' : '', bas2 = blocs('ficheBas', p), quand = saisonsDe(p).length ? `<p class="quand"><b>Quand le porter</b> ${[...saisonsDe(p).map(s => SAISONS[s]), ...(p.hours || []).map(h => MOMENTS[h])].filter(Boolean).map((x, i) => i ? bas(x) : x).join(', ')}${p.seasons?.length ? '' : ' (estimé d’après ses notes)'}</p>` : '';
  feuille(`<div class="f-haut"><div class="f-img"><div class="f-fl" id="ffl">${flaconSVG(p)}</div><div id="fvues"></div></div><div><h2>${esc(p.name)}</h2><p class="mais">${esc(p.house)}</p>
      <p class="faits">${[p.conc, p.size && p.size + ' ml', p.year, p.perfumer && 'par ' + p.perfumer].filter(Boolean).map(esc).join(' · ')}</p>
      ${p.kind === 'dupe' ? `<p class="tampon">Dupe${vraie ? ` ${esc(de(vraie.name))}${memeParfum(vraie, p) ? '' : ', ' + esc(vraie.house)}` : ''}</p>` : ''}
      <p class="cote" id="fcote"></p><p class="repere" id="frepere"></p>${aff != null ? `<p class="aff">Dans tes goûts à <b>${aff} %</b>, d'après ses notes</p>` : ''}</div></div>
    ${mien ? '' : `<div class="trio"><button class="b plein" data-a="ajouter" data-l="col">Je l’ai</button><button class="b" data-a="ajouter" data-l="env">J’en ai envie</button><button class="b" data-a="ajouter" data-l="ess">Je l’essaie</button></div>`}
    ${p.list === 'env' || p.list === 'ess' ? `<div class="rang"><button class="b plein" data-a="acquis">Je l'ai acheté</button>${p.list === 'env' ? '<button class="b" data-a="ranger" data-l="ess">Mettre à l\'essai</button>' : '<button class="b" data-a="ranger" data-l="env">Garder en envie</button>'}</div>` : ''}
    ${col ? suivi(p) : ''}
    ${mien && jumeau(p) ? `<button class="lien" data-a="original">Voir le vrai ${esc(p.name)}</button>` : ''}
    ${blocs('fiche', p)}
    ${toutes(p).length ? `<p class="recit">${esc(raconte(p))}</p>
      ${barre(Object.entries(familles(p)).slice(0, 6))}
      ${quand}
      <details class="plus" data-ap="fnotes"${plie('fnotes')}><summary>Toutes ses notes</summary><dl class="pyr">${etage('Tête', 'premières minutes', p.top)}${etage('Cœur', 'quelques heures', p.heart)}${etage('Fond', 'ce qui reste', p.base)}${etage('Notes', p.top?.length ? 'autres' : 'ordre non publié', p.notes)}</dl>
      <p class="prov">${PROV[p.src] || ''}${(p.sources || []).length ? ' : ' + p.sources.map(s => `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join(', ') : ''}.</p></details>` : `<p>Notes inconnues pour l'instant.</p><div class="rang">${mien ? '<button class="b plein" data-a="completer">Chercher dans la base</button>' : ''}<button class="b" data-a="fiche-ia" data-n="${esc(p.name)}" data-h="${esc(p.house)}">Demander au Nez</button></div>`}
    ${vraie && !memeParfum(vraie, p) ? blocDupes("L'original", [{...vraie, ...(originauxDe(p).find(o => memeParfum(o, vraie)) || {})}]) : ''}${orig.length ? blocDupes('Il rappelle aussi', orig) : ''}
    ${alts.length ? blocDupes(vraie ? 'Autres versions' : 'Versions moins chères', alts) : ''}
    <details class="plus" data-ap="favis"${plie('favis')}><summary>Ce que les gens en disent</summary><div id="favis">${bsAvisHTML(p)}</div></details>
    <div id="fproches"></div>
    ${col ? reste(p) : ''}
    ${bas2 || pr.length ? `<details class="plus" data-ap="favec"${plie('favec')}><summary>${col ? 'Le mélanger ou le comparer' : 'Le comparer aux miens'}</summary>${pr.length ? `<h3>Ce qui s'en rapproche chez toi</h3><ul class="lignes">${pr.map(([x, r]) => ligneHTML(x, `${r} % de ressemblance sur le papier${enCommun(p, x).length ? ' : ' + esc(liste(enCommun(p, x).slice(0, 4).map(n => bas(nomNote(n))))) : ''}`)).join('')}</ul>` : ''}${bas2}</details>` : ''}
    <details class="plus" data-ap="fachat"${plie('fachat')}><summary>${col ? 'Où le racheter' : 'Où l’acheter'}</summary><div id="prix"><button class="b large" data-a="prix">Chercher les prix</button></div>
    <p class="bout">${BOUTIQUES.map(([n, f]) => `<a href="${esc(f(encodeURIComponent(p.name + ' ' + p.house)))}" target="_blank" rel="noopener">${n}</a>`).join('')}</p></details>
    ${mien ? `<div class="rang bas"><button class="b" data-a="modifier">Modifier la fiche</button><button class="lien danger" data-a="retirer">Retirer de ${{col: 'mon étagère', env: 'mes envies', ess: 'mes essais'}[p.list]}</button></div>` : ''}`);
  if (p.prix?.length) montrerPrix(p, {t: p.prixAt, l: p.prix}, false);
  images(p); ctApresFiche(p); for (const f of APRES.fiche) f(p);
}
/* dans la fiche : la photo trouvée en ligne, ou la mienne, au choix */
async function images(p, voulu) {
  const la = () => ouverte === p && $('#ffl'), pose = (d, c, alt) => { $('#ffl').innerHTML = `<img src="${d}" class="${c ? 'coupe' : 'photo'}" alt="${esc(alt)}">`; };
  const d = p.photoAt ? await photoDe(p) : null;
  /* ma photo est déjà sur l'appareil : inutile d'attendre le réseau pour la montrer */
  if (d && !voulu && la()) pose(d, p.photoCoupe, 'Mon flacon de ' + p.name);
  const b = await photoBoutique(p); if (!la()) return;
  const moi = voulu ? voulu === 'moi' : p.photoMoi || !b || (!!d && mieuxChezMoi(p, b));
  if (moi && d) pose(d, p.photoCoupe, 'Mon flacon de ' + p.name); else if (b) pose(b.d, b.coupe, 'Flacon de ' + p.name);
  $('#fvues').innerHTML = moi && d ? (p.photoSrc ? `<small>Photo : <a href="${url(p.photoSrc.l)}" target="_blank" rel="noopener">${esc(p.photoSrc.s)}</a></small>` : '') : b ? `<small>Photo : <a href="${url(b.l)}" target="_blank" rel="noopener">${esc(b.s)}</a></small>${p.id ? '<button class="lien" data-a="autre">Autre photo</button>' : ''}` : `<small>Pas de photo trouvée, voici un dessin.</small>${p.id ? '<button class="lien" data-a="modifier">Ajouter une photo</button>' : ''}`;
  if (b && d && !p.photoSrc) $('#fvues').insertAdjacentHTML('beforeend', `<button class="lien" data-a="vue" data-k="${moi ? 'bout' : 'moi'}">${moi ? 'Photo officielle' : 'Ma photo'}</button>`);
}
/* ce que le flacon a donné et ce qu'il lui reste, en gros */
function usure(p) {
  const n = portsDe(p), ml = parseFloat(String(p.size || '').replace(',', '.')), prix = parseFloat(String(p.price || '').replace(',', '.'));
  const moy = n.length ? n.reduce((s, j) => s + (j.p === p.id ? j.sprays || 3 : 1), 0) / n.length : 3;
  return {ports: n.length, reste: ml > 0 && p.level != null ? Math.floor(ml * p.level / 100 * SPRAYS_ML / Math.max(1, moy)) : null, parPort: prix > 0 && n.length ? prix / n.length : null};
}
function suivi(p) {
  const auj = portsDuJour().some(j => j.p === p.id), n = (p.worn || []).length;
  return `<section class="suivi"><fieldset class="avis"><legend>Mon avis</legend>${[1, 2, 3, 4, 5].map(i => `<button data-a="noter" data-v="${i}" aria-pressed="${p.rating === i}" class="${i <= p.rating ? 'on' : ''}" aria-label="${i} sur 5">${i}</button>`).join('')}<span>${['Pas encore noté', 'Je n’aime pas', 'Bof', 'Bien', 'J’adore', 'Ma signature'][p.rating || 0]}</span></fieldset>
    <div class="porte"><button class="b${auj ? '' : ' plein'}" data-a="porter" data-id="${esc(p.id)}">${auj ? 'Porté aujourd’hui (annuler)' : 'Je le porte aujourd’hui'}</button><span>${n ? `Porté ${n} jour${n > 1 ? 's' : ''}, le dernier le ${dateFR(p.worn[n - 1] + 'T12:00')}` : ''}</span></div></section>`;
}
function reste(p) {
  const u = usure(p), ouvert = apUi.ouverts.reste ?? (p.level != null && p.level <= 20);
  return `<details class="plus reste" data-ap="reste"${ouvert ? ' open' : ''}><summary>Mon flacon${p.level == null ? '' : ` : il en reste ${Math.round(p.level)} %`}</summary><label class="com">Mes impressions<textarea data-c="comment" rows="2" placeholder="Compliments reçus, tenue, souvenir…">${esc(p.comment)}</textarea></label>
    <label class="niv">Niveau restant <output>${p.level == null ? 'fais glisser pour l’indiquer' : Math.round(p.level) + ' %'}</output><input type="range" min="0" max="100" step="1" value="${p.level ?? 100}" data-c="niveau" aria-label="Niveau restant"></label>
    ${p.level === 0 ? '<p>Flacon fini : je ne te le propose plus. Remonte le niveau si tu le rachètes.</p>' : p.level != null && p.level <= 20 ? '<p><b>Bientôt vide.</b> Regarde les prix plus bas si tu veux le racheter.</p>' : ''}
    <div class="deux"><label class="com">Contenance (ml)<input data-c="contenance" inputmode="decimal" value="${esc(p.size)}" placeholder="50"></label><label class="com">Prix payé (€)<input data-c="paye" inputmode="decimal" value="${esc(p.price)}" placeholder="30"></label></div>
    ${u.reste != null || u.parPort != null ? `<p class="def">${[u.reste != null ? `Tu peux encore le porter environ ${u.reste} jour${u.reste > 1 ? 's' : ''}` : '', u.parPort != null ? `Chaque utilisation te revient pour l'instant à ${euro(u.parPort)}` : ''].filter(Boolean).join('. ')}.</p>` : '<p class="def">Règle le niveau et indique la contenance : j’estimerai ce qu’il te reste, et le niveau baissera chaque fois que tu le portes.</p>'}</details>`;
}
function montrerPrix(p, r, frais = true) {
  const z = $('#prix'); if (!z || ouverte !== p) return;
  z.innerHTML = `${r.l.length ? `<ul class="prix">${r.l.map(o => `<li>${o.u ? `<a href="${url(o.u)}" target="_blank" rel="noopener">` : '<span>'}${/^https:\/\/www\.tendance-parfums\.com\//.test(o.img || '') ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : ''}<span>${esc(o.titre || o.boutique)}<small>${esc(o.contenance || 'Tendance Parfums')}</small></span><b>${o.des ? 'dès ' : ''}${euro(o.prix)}</b>${o.u ? '</a>' : '</span>'}</li>`).join('')}</ul><p class="prov">Prix relevés le ${dateFR(r.t)}, à confirmer sur le site.${(r.sources || []).length ? ' Sources : ' + r.sources.map(s => `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join(', ') : ''}</p>` : `<p class="def">Pas trouvé chez Tendance Parfums, la boutique que l'appli sait lire. Essaie les liens ci-dessous${S.geminiKey ? ' ou la recherche du Nez' : ''}.</p>`}
    <div class="rang">${frais ? '' : '<button class="b" data-a="prix">Actualiser les prix</button>'}${S.geminiKey ? '<button class="b" data-a="prix-ia">Chercher ailleurs avec le Nez</button>' : ''}</div>`;
}
async function lancerPrix(ia) {
  const p = ouverte, z = $('#prix'); z.innerHTML = '<p class="charge">Je regarde les prix…</p>';
  try {
    const r = await (ia ? prixIA(p) : prixBoutique(p));
    if (r.l.length && p.id) { p.prix = r.l.map(({reste, ...o}) => o); p.prixAt = r.t; garder(false); }
    montrerPrix(p, r);
  } catch (e) { if (ouverte === p && $('#prix')) $('#prix').innerHTML = `<p class="err">${esc(e.message)}</p><button class="b" data-a="prix">Réessayer</button>`; }
}

/* ---------- ajouter, modifier ---------- */
function ajouter(p, list) {
  const deja = etat.items.find(x => memeParfum(x, p) && jumeau(x) === jumeau(p) && (!x.conc || !p.conc || plat(x.conc) === plat(p.conc)));
  if (deja) {
    /* un flacon possédé ne redescend jamais dans les envies ou les essais */
    if (deja.list === 'col' || deja.list === list) return deja;
    changer(deja, {list, ...(list === 'col' ? {level: 100} : {})}); if (list === 'col') deja.addedAt = now();
    ui.conseils = {}; garder(); return deja;
  }
  const x = {...completer(p), id: uid(), list, photoAt: 0, addedAt: now(), updatedAt: now(), comment: p.comment || '', size: p.size || '', price: '', worn: []};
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
    <label class="b">${p.photoAt ? 'Changer ma photo' : 'Ajouter ma photo'}<input type="file" accept="image/*" name="photo" class="cache" data-c="nomfichier"></label>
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
  if (etat.items.some(x => x !== p && cleItem(x) === cleItem({...p, ref: undefined, ...c}))) return dire1('Tu as déjà une fiche avec ce nom, cette marque et cette concentration', 6000);
  let x;
  if (p.id) { x = p; if (c.kind !== 'dupe' || !c.ref) delete x.ref; changer(x, c); }
  else { const avant = etat.items.length; x = ajouter({...p, ...c}, p.list || 'col'); if (etat.items.length === avant) { rendre(); fiche(x); return dire1('Tu avais déjà ce parfum, voici sa fiche. Précise la concentration pour en ajouter un second.', 7000); } }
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
async function rangerPhoto(p, d, coupe) { p.photoAt = p.updatedAt = now(); p.photoCoupe = coupe; p.photoMoi = true; p.photoOff = false; delete p.photoSrc; await idb.set('img:' + p.id, {at: p.photoAt, d}); }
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
    feuille(l.length ? `<h2>${l.length} parfum${l.length > 1 ? 's' : ''} sur la photo</h2><p class="def">Décoche ce qui est faux. Les notes seront cherchées dans la base.</p><form data-f="lus" class="form lus"><fieldset class="choix"><legend>Je les range dans</legend>${[['col', 'Mon étagère'], ['ess', 'Mes essais'], ['env', 'Mes envies']].map(([k, t], i) => `<label><input type="radio" name="ou" value="${k}"${i ? '' : ' checked'}>${t}</label>`).join('')}</fieldset>${l.map((x, i) => { const a = possede({name: x.nom, house: x.maison}); return `<label><input type="checkbox" name="i${i}"${a?.list === 'col' ? ' disabled' : ' checked'}><span><b>${esc(x.nom)}</b> ${esc(x.maison || '')}${x.dupe ? ', dupe' : ''}${a ? ` (${{col: 'déjà sur ton étagère', env: 'dans tes envies', ess: 'dans tes essais'}[a.list]})` : x.sur === false ? ' (à vérifier)' : ''}</span></label><button type="button" class="lien" data-a="ouvrir" data-n="${esc(x.nom)}" data-h="${esc(x.maison || '')}">Voir sa fiche</button>`; }).join('')}<button class="b plein large">Ajouter</button></form>`
      : '<h2>Rien de lisible</h2><p>Reprends la photo de face, avec les étiquettes bien nettes.</p>');
  } catch (e) { feuille(`<h2>La photo n'a pas pu être lue</h2><p class="err">${e.name === 'InvalidStateError' || /decod/i.test(e.message) ? 'Ce format de photo ne s’ouvre pas ici. Choisis un JPEG, ou fais une capture d’écran de la photo.' : esc(e.message)}</p>`); }
}
async function ajouterLus(f) {
  const l = ui.lus.filter((x, i) => f.elements['i' + i]?.checked && !f.elements['i' + i].disabled), ou = f.elements.ou.value, bt = f.querySelector('.plein'); bt.disabled = true; bt.textContent = 'Je cherche les notes…';
  await Promise.all(l.map(async x => { const p = await portrait(x.nom, x.maison).catch(() => null); ajouter({...(p || {name: x.nom, house: x.maison || '', src: ''}), ...(x.dupe ? {kind: 'dupe'} : {}), ...(x.niveau != null ? {level: Math.max(0, Math.min(100, Math.round(+x.niveau) || 0))} : {})}, ou); }));
  fermer(); ui.liste = ou; aller('etagere'); dire1(`${l.length} parfum${l.length > 1 ? 's ajoutés' : ' ajouté'}`);
}

/* ---------- synchro GitHub ---------- */
async function gh(chemin, opts = {}) {
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(S.ghOwner)}/${encodeURIComponent(S.ghRepo)}/contents/${chemin}`, {
    method: opts.method || 'GET', cache: 'no-store', signal: AbortSignal.timeout(25000), body: opts.body ? JSON.stringify(opts.body) : undefined,
    headers: {Authorization: 'Bearer ' + S.ghToken, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.message || 'GitHub ' + r.status); e.status = r.status; throw e; }
  return d;
}
const versB64 = s => { const b = new TextEncoder().encode(s); let x = ''; for (let i = 0; i < b.length; i += 32768) x += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(x); };
const deB64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
/* deux moitiés d'une même réponse : la plus récente gagne, l'autre comble ses trous */
const vide = v => v == null || v === '';
const completerPar = (neuf, vieux) => { const o = {...neuf}; for (const k in vieux) if (vide(o[k])) o[k] = vieux[k]; return o; };
const plusRecent = (x, y, tx, ty) => tx !== ty ? tx > ty : JSON.stringify(range(x)) >= JSON.stringify(range(y));
/* listes datées (journal, accords) : on garde chaque entrée */
function unir(x, y, tomb, definitif = false) {
  const m = new Map();
  for (const e of [...(x || []), ...(y || [])]) if (e?.id) { const f = m.get(e.id); m.set(e.id, !f ? e : plusRecent(e, f, e.at || 0, f.at || 0) ? completerPar(e, f) : completerPar(f, e)); }
  /* un port annulé l'est pour de bon, même si l'autre appareil l'a complété entre-temps */
  return [...m.values()].filter(e => definitif ? !tomb[e.id] : !(tomb[e.id] >= (e.at || 0)));
}
/* même flacon ajouté sur deux appareils : la fiche gardée reprend ce que l'autre savait de plus */
function absorber(g, x) {
  const dg = g.maj || {}, dx = x.maj || {}; g.maj = {...dg};
  for (const k of CHAMPS_DATES) if (k !== 'list' && !vide(x[k]) && (vide(g[k]) || g[k] === 0 && k === 'rating' || (dx[k] || 0) > (dg[k] || 0))) { g[k] = x[k]; const d = Math.max(dg[k] || 0, dx[k] || 0); if (d) g.maj[k] = d; }
  if (x.list === 'col' && g.list !== 'col') { g.list = 'col'; g.maj.list = Math.max(dg.list || 0, dx.list || 0, x.addedAt || 0) + 1; }
  for (const k of Object.keys(x)) if (!k.startsWith('photo') && (vide(g[k]) || Array.isArray(g[k]) && !g[k].length)) g[k] = x[k];
  if (!Object.keys(g.maj).length) delete g.maj;
  g.updatedAt = Math.max(g.updatedAt || 0, x.updatedAt || 0) + 1;
}
function fusion(a, b) {
  const tomb = {...(b.tomb || {})}; for (const [k, v] of Object.entries(a.tomb || {})) tomb[k] = Math.max(tomb[k] || 0, v);
  const m = new Map((a.items || []).map(x => [x.id, x]));
  for (const y of b.items || []) {
    const x = m.get(y.id); if (!x) { m.set(y.id, y); continue; }
    const dx = x.maj || {}, dy = y.maj || {}, garde = {}, maj = {...dx};
    for (const k of CHAMPS_DATES) { if ((dx[k] || 0) !== (dy[k] || 0)) garde[k] = (dx[k] || 0) > (dy[k] || 0) ? x[k] : y[k]; if (dy[k]) maj[k] = Math.max(dx[k] || 0, dy[k]); }
    if (x.essai && y.essai && x.essai.t === y.essai.t) garde.essai = plusRecent(x.essai, y.essai, dx.essai || 0, dy.essai || 0) ? completerPar(x.essai, y.essai) : completerPar(y.essai, x.essai);
    if ((y.updatedAt || 0) > (x.updatedAt || 0)) { for (const k of Object.keys(x)) if (!(k in y)) delete x[k]; Object.assign(x, y); }
    Object.assign(x, garde); if (Object.keys(maj).length) x.maj = maj;
  }
  /* vers : fiche en double -> fiche gardée, pour que les ports suivent, même ceux d'un appareil resté longtemps hors ligne */
  const vus = new Map(), vers = {...(b.vers || {}), ...(a.vers || {})};
  for (const x of [...m.values()].sort((p, q) => p.addedAt - q.addedAt || (p.id < q.id ? -1 : 1))) {
    if (tomb[x.id] >= (x.updatedAt || 0)) continue;
    const k = cleItem(x), g = vus.get(k);
    if (g) { absorber(g, x); tomb[x.id] = apres(x.updatedAt); vers[x.id] = g.id; } else vus.set(k, x);
  }
  const suit = id => { for (let i = 0; vers[id] && i < 5; i++) id = vers[id]; return id; };
  const journal = unir(a.journal, b.journal, tomb, true).map(j => ({...j, p: suit(j.p), ...(j.avec ? {avec: suit(j.avec)} : {})}));
  const accords = unir(unir(a.accords, b.accords, tomb).map(c => { const [p, q] = [suit(c.a), suit(c.b)]; return p === c.a && q === c.b ? c : {...c, a: p, b: q, id: [p, q].sort().join('+')}; }), [], tomb).filter(c => c.a !== c.b);
  const ea = a.exAt || 0, eb = b.exAt || 0;
  return {...a, tomb, items: [...m.values()].filter(x => !(tomb[x.id] >= (x.updatedAt || 0))), journal, accords, vers,
    exclus: ea === eb ? [...new Set([...(a.exclus || []), ...(b.exclus || [])])] : (ea > eb ? a : b).exclus || [], exAt: Math.max(ea, eb),
    gouts: (a.gAt || 0) >= (b.gAt || 0) ? a.gouts || {} : b.gouts || {}, gAt: Math.max(a.gAt || 0, b.gAt || 0)};
}
const point = c => { $('#point').className = c; $('#point').title = {ok: 'Collection synchronisée', va: 'Synchronisation…', ko: 'Synchronisation en échec'}[c] || 'Pas de synchronisation'; };
/* même contenu, quel que soit l'ordre des clés ; ports calculés et prix relevés ne comptent pas */
const range = x => Array.isArray(x) ? x.map(range) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, range(x[k])])) : x;
const parIdent = l => [...(l || [])].sort((a, b) => a.id < b.id ? -1 : 1);
const stable = e => JSON.stringify(range({items: parIdent(e.items).map(({worn, prix, prixAt, ...x}) => x), tomb: e.tomb || {}, gouts: e.gouts || {}, exclus: [...(e.exclus || [])].sort(), exAt: e.exAt || 0, vers: e.vers || {}, journal: parIdent(e.journal), accords: parIdent(e.accords)}));
let enSynchro = false, encore = false;
async function synchro(manuel = false, essai = 0) {
  if (!S.ghToken) { if (manuel) dire1('Ajoute ton jeton GitHub'); return false; }
  if (enSynchro) { encore = true; return false; }
  enSynchro = true; point('va'); let ok = false;
  try {
    let f = null; try { f = await gh('data.json'); } catch (e) { if (e.status !== 404) throw e; await fetch(`https://api.github.com/repos/${S.ghOwner}/${S.ghRepo}`, {signal: AbortSignal.timeout(25000), headers: {Authorization: 'Bearer ' + S.ghToken}}).then(r => { if (!r.ok) throw Object.assign(new Error('introuvable'), {status: 404}); }); }
    /* au-delà de 1 Mo GitHub ne renvoie plus le contenu : mieux vaut s'arrêter que l'écraser */
    if (f && !f.content) throw new Error('la collection est devenue trop lourde pour GitHub');
    const dist = f ? migrer(JSON.parse(deB64(f.content)), etat.journal) : null, avant = stable(etat);
    if (dist) { etat = fusion(etat, dist); recalculer(); }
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
    point('ko'); if (manuel || e.status === 401) dire1(e.status === 401 ? 'Jeton GitHub refusé ou expiré' : e.status === 404 || e.status === 403 ? `Ce jeton n'a pas accès au dépôt ${S.ghRepo}` : /Timeout|Abort|Failed to fetch|Load failed|NetworkError/i.test(e.name + e.message) ? 'GitHub ne répond pas. Vérifie ta connexion, puis réessaie.' : 'Synchronisation impossible : ' + e.message, 6000);
  }
  enSynchro = false; if (encore) { encore = false; clearTimeout(minuteur); minuteur = setTimeout(() => synchro(), 1500); }
  return ok;
}

/* ---------- réglages ---------- */
function reglages() {
  let vest = false; try { vest = !!JSON.parse(localStorage.getItem('vs_settings') || '{}').geminiKey; } catch {}
  feuille(`<h2>Réglages</h2>${S.ghToken ? '<button class="b large te-lien" data-a="te-montrer">Brancher mon téléphone</button>' : `<p class="def">Ta collection est déjà sur un autre appareil ?</p><div class="rang">${teAccueil()}</div>`}<form data-f="reglages" class="form">
    ${vest && !S.geminiKey ? '<p class="astuce">Ton Vestiaire a déjà une clé Gemini sur cet appareil. <button type="button" class="b" data-a="vestiaire">La reprendre ici</button></p>' : ''}
    <h3>Ma collection</h3><p class="def">Elle est enregistrée sur cet appareil. Pour la retrouver ailleurs, relie ton dépôt privé <b>${esc(S.ghRepo)}</b> : crée un <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">jeton GitHub</a> limité à ce dépôt, avec « Contents : Read and write ».</p>
    <label>Jeton GitHub<input type="password" name="ghToken" value="${esc(S.ghToken)}" autocomplete="off" placeholder="github_pat_…"></label>
    <h3>L'IA du Nez</h3><p class="def">Pour la discussion, la photo et les parfums introuvables. Clé gratuite sur <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a>.</p>
    <label>Clé Gemini<input type="password" name="geminiKey" value="${esc(S.geminiKey)}" autocomplete="off"></label>
    <label>Ville, pour le parfum du jour<input name="lieu" value="${esc(S.lieu)}"></label>
    <p class="def">Les clés restent sur cet appareil.</p><button class="b plein large">Enregistrer</button></form>
    <h3>Sauvegarde</h3><div class="rang"><button class="b" data-a="synchro">Synchroniser</button><button class="b" data-a="exporter">Exporter</button><label class="b">Importer<input type="file" accept="application/json,.json" data-c="importer" class="cache"></label></div>
    ${etat.exclus?.length ? `<p class="def">${etat.exclus.length} parfum${etat.exclus.length > 1 ? 's écartés' : ' écarté'} des conseils. <button class="lien" data-a="reproposer">${etat.exclus.length > 1 ? 'Les proposer' : 'Le proposer'} à nouveau</button></p>` : ''}
    <p class="prov">Compositions : <a href="https://www.scento.com/developers/perfume-api" target="_blank" rel="noopener">Scento Perfume API</a>. Photos : Scento, parfumeries en ligne et Open Beauty Facts. Prix : Tendance Parfums. Les rapprochements entre dupes et originaux viennent de sites d'avis, parfois du vendeur du dupe.</p>`);
}
async function garderForm(f) {
  const d = new FormData(f), v = k => String(d.get(k) || '').trim(), lieu = v('lieu');
  /* une clé collée peut traîner des espaces ou des caractères invisibles */
  const cle = k => v(k).replace(/[^\x21-\x7e]/g, ''), jeton = cle('ghToken');
  if (jeton && !/^(github_pat_|gh[a-z]_)/.test(jeton)) return dire1(/^(AIza|AQ\.)/.test(jeton) ? 'C’est ta clé Gemini : elle va dans le champ du dessous' : 'Un jeton GitHub commence par github_pat_', 6000);
  S.ghToken = jeton; S.geminiKey = cle('geminiKey');
  if (lieu && lieu !== S.lieu) try {
    const g = (await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(lieu), {signal: AbortSignal.timeout(10000)})).json()).results?.[0];
    if (g) { Object.assign(S, {lieu: g.name, lat: +g.latitude.toFixed(2), lon: +g.longitude.toFixed(2)}); ui.meteo = null; } else dire1('Ville introuvable');
  } catch { dire1('Ville non vérifiée, réessaie plus tard'); }
  garderReglages();
  if (S.ghToken) { f.querySelector('.plein').textContent = 'Connexion…'; for (let i = 0; enSynchro && i < 40; i++) await new Promise(r => setTimeout(r, 250)); if (!await synchro(true)) { f.querySelector('.plein').textContent = 'Enregistrer'; return; } } else dire1('Réglages enregistrés');
  fermer(); rendre();
}

/* ---------- actions ---------- */
const A = {
  fermer, reglages, remonter: b => history.state?.sous ? history.back() : aller(b.dataset.k), 'tout-voir': () => { ui.toutVoir = true; rendre(); }, effacer: () => { ui.res = null; ui.q = ''; nRech++; const c = $('.cherche [name="q"]'); if (c) c.value = ''; rendre(); }, synchro: () => synchro(true), fiche: b => fiche(parId(b.dataset.id)), ouvrir: b => ouvrir(b.dataset.n, b.dataset.h, b.dataset.id), note: b => ouvrirNote(b.dataset.k),
  liste: b => { ui.liste = b.dataset.k; ui.f = null; rendre(); }, 'filtre-raz': () => { ui.f = null; rendre(); },
  filtre: b => { const {k, v} = b.dataset, f = filtre(), x = $$('.filtres .puces').map(z => z.scrollLeft); f[k] = f[k] === v ? '' : v; rendre(); $$('.filtres .puces').forEach((z, i) => { z.scrollLeft = x[i] || 0; }); $(`[data-a="filtre"][data-k="${k}"][data-v="${v}"]`)?.focus({preventScroll: true}); },
  'bilan-note': b => { ui.f = {...VIDE, note: b.dataset.v}; rendre(); scrollTo({top: 0, behavior: 'smooth'}); }, 'bilan-plus': () => { ui.bilan = !ui.bilan; rendre(); },
  q: b => { fermer(); rechercher(b.dataset.q); const i = $('.cherche input'); if (i) i.value = b.dataset.q; },
  manuel: b => formulaire({name: b.dataset.n || '', house: b.dataset.h || '', list: 'col'}), modifier: () => formulaire(ouverte),
  'demander-fiche': () => ficheParIA(ui.q, ''), 'fiche-ia': async b => {
    const p = ouverte?.id && ouverte.name === b.dataset.n ? ouverte : null;
    if (!p) return ficheParIA(b.dataset.n, b.dataset.h);
    if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
    b.disabled = true; b.textContent = 'Le Nez cherche…';
    try { const n = await ficheIA(p.name, p.house); if (!n) throw new Error('Le Nez ne connaît pas ce parfum'); for (const k of ['conc', 'family', 'top', 'heart', 'base', 'notes', 'seasons', 'hours', 'src', 'sources']) p[k] = n[k]; p.updatedAt = now(); garder(); if (ouverte === p) fiche(p); } catch (e) { dire1(e.message); b.disabled = false; b.textContent = 'Demander au Nez'; }
  },
  ajouter: b => { const l = b.dataset.l, p = ajouter(ouverte, l); rendre(); fiche(p); dire1(p.list !== l ? 'Il est déjà sur ton étagère' : RANGE[l]); },
  ranger: b => { const p = ouverte; changer(p, {list: b.dataset.l}); garder(); rendre(); fiche(p); dire1(RANGE[b.dataset.l]); },
  'retour-fiche': () => ouverte && fiche(ouverte),
  original: async b => { const d = ouverte; b.disabled = true; try { const p = await bsPortrait(d.name, d.house); if (ouverte !== d) return; if (p) fiche({...completer(p), kind: 'original'}); else throw new Error("Le vrai n'est pas dans la base"); } catch (e) { b.disabled = false; dire1(e.message); } },
  completer: async b => {
    const p = ouverte; b.disabled = true; b.textContent = 'Je cherche…';
    try { const n = await bsPortrait(p.name, p.house) || (p.ref?.name && await bsPortrait(p.ref.name, p.ref.house)); if (!n) throw new Error('Pas dans la base. Demande au Nez.'); for (const k of ['family', 'top', 'heart', 'base', 'notes', 'words', 'seasons', 'hours', 'src', 'sources']) p[k] = n[k]; if (!p.conc && !jumeau(p)) p.conc = n.conc; p.updatedAt = now(); ui.conseils = {}; garder(); if (ouverte === p) fiche(p); }
    catch (e) { dire1(e.message); b.disabled = false; b.textContent = 'Chercher dans la base'; }
  },
  reproposer: () => { etat.exclus = []; etat.exAt = now(); ui.conseils = {}; garder(); reglages(); dire1('Ils reviendront dans les conseils'); },
  acquis: () => { const p = ouverte; changer(p, {list: 'col', level: 100}); p.addedAt = now(); ui.conseils = {}; garder(); rendre(); fiche(p); dire1('Rangé sur ton étagère'); },
  retirer: b => { if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Toucher encore pour confirmer'; return; } const p = ouverte; etat.tomb[p.id] = apres(p.updatedAt); etat.items = etat.items.filter(x => x !== p); idb.del('img:' + p.id).catch(() => {}); ui.conseils = {}; garder(); fermer(); rendre(); dire1(p.name + ' retiré'); },
  vue: b => { const p = ouverte; p.photoMoi = b.dataset.k === 'moi'; p.photoOff = !p.photoMoi; p.updatedAt = now(); images(p, b.dataset.k); garder(); rendre(); },
  autre: b => { const p = ouverte; b.disabled = true; b.textContent = 'Je cherche…'; p.photoSaut = (p.photoSaut || 0) + 1; p.photoMoi = false; p.photoOff = true; p.updatedAt = now(); images(p, 'bout').then(() => rendre()); garder(); },
  noter: b => { const p = ouverte, v = +b.dataset.v; changer(p, {rating: p.rating === v ? 0 : v}); ui.conseils = {}; garder(); majSuivi(p); },
  porter: b => { const p = parId(b.dataset.id), j = portsDuJour().filter(x => x.p === p.id).pop(); if (j) oterPort(j); else porter(p); if ($('#feuille').open) majSuivi(p); rendre(); dire1(j ? 'Annulé' : `${new Date().getHours() >= 17 || new Date().getHours() < 5 ? 'Bonne soirée' : 'Bonne journée'} avec ${p.name}`); },
  gout: b => { const k = b.dataset.k, v = +b.dataset.v; if (etat.gouts[k] === v) delete etat.gouts[k]; else etat.gouts[k] = v; etat.gAt = now(); ui.conseils = {}; garder(); ouvrirNote(k); rendre(); },
  mode: b => { ui.mode = b.dataset.k; rendre(); }, relancer: () => { delete ui.conseils[ui.mode]; rendre(); },
  envie: async b => { b.disabled = true; const {n, h} = b.dataset, p = await bsPortrait(n, h).catch(() => null); const x = ajouterSansRelancer(p || {name: n, house: h, src: ''}); b.textContent = x.list === 'col' ? 'Déjà sur ton étagère' : 'Dans tes envies'; },
  exclure: b => { const c = {name: b.dataset.n, house: b.dataset.h}; etat.exclus = [...new Set([...(etat.exclus || []), cleParfum(c)])]; for (const x of Object.values(ui.conseils)) if (x?.l) x.l = x.l.filter(y => !memeParfum(y, c)); garder(); rendre(); dire1("Je ne te le proposerai plus"); },
  idee: b => discuter(b.dataset.t), vider: () => { ui.chat = []; localStorage.removeItem('sg_chat'); rendre(); },
  prix: () => lancerPrix(false), 'prix-ia': () => lancerPrix(true),
  vestiaire: () => { try { S.geminiKey = JSON.parse(localStorage.getItem('vs_settings')).geminiKey; garderReglages(); rendre(); reglages(); dire1('Clé Gemini reprise'); } catch { dire1('Clé introuvable'); } },
  exporter: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({v: 1, ...etat}, null, 1)], {type: 'application/json'})); a.download = `sillage-${jourISO()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
};
const RANGE = {col: 'Rangé sur ton étagère', env: 'Ajouté à tes envies', ess: "Ajouté à tes essais"};
function ajouterSansRelancer(p) { const c = ui.conseils, x = ajouter(p, 'env'); ui.conseils = c; return x; }
function majSuivi(p) { if (ouverte !== p) return; const z = $('#feuille .suivi:not(.ac-essai)'), r = $('.reste'); if (z) z.outerHTML = suivi(p); if (r) r.outerHTML = reste(p); const f = $('#ffl svg'); if (f) f.outerHTML = flaconSVG(p); }
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a],[data-vue]');
  if (b) { if (b.dataset.vue) { fermer(); aller(b.dataset.vue); } else A[b.dataset.a]?.(b); return; }
  if (e.target.id === 'feuille') fermer();
});
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.f; if (!k) return; e.preventDefault();
  ({chercher: () => rechercher(f.elements.q.value), chat: () => discuter(f.elements.t.value), fiche: () => enregistrerFiche(f), reglages: () => garderForm(f), lus: () => ajouterLus(f), ...Object.fromEntries(Object.entries(FORMS).map(([n, g]) => [n, () => g(f)]))})[k]?.();
});
/* une sauvegarde importée peut venir de n'importe où : on ne garde que des valeurs inoffensives */
function assainir(x) {
  const nb = (v, max) => v == null || v === '' || !isFinite(v) ? null : Math.max(0, Math.min(max, +v)), l = {};
  if (x.look && typeof x.look === 'object') { if (FORMES[x.look.s]) l.s = x.look.s; for (const k of ['jus', 'cap', 'lab', 'ink']) if (/^#[0-9a-f]{3,8}$/i.test(x.look[k])) l[k] = x.look[k]; if (Array.isArray(x.look.verre) && x.look.verre.every(c => /^#[0-9a-f]{3,8}$/i.test(c))) l.verre = x.look.verre; if (x.look.sansEtiquette) l.sansEtiquette = true; }
  const y = {}, txt = v => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 2000) : '', tx = l => (Array.isArray(l) ? l : []).map(txt).filter(Boolean).slice(0, 40), t = v => +v > 0 && isFinite(v) ? +v : 0;
  for (const k of ['id', 'name', 'house', 'conc', 'family', 'src', 'size', 'price', 'comment', 'page', 'perfumer', 'year']) y[k] = txt(x[k]);
  for (const k of ['top', 'heart', 'base', 'notes', 'words', 'seasons', 'hours', 'worn']) y[k] = tx(x[k]);
  for (const k of ['photoAt', 'photoUp', 'photoSaut', 'addedAt', 'updatedAt']) if (x[k]) y[k] = t(x[k]);
  for (const k of ['photoCoupe', 'photoMoi', 'photoOff']) if (k in x) y[k] = !!x[k];
  if (x.ref?.name) y.ref = {name: txt(x.ref.name), house: txt(x.ref.house)};
  if (x.photoSrc?.l) y.photoSrc = {s: txt(x.photoSrc.s), l: txt(x.photoSrc.l)};
  y.sources = (Array.isArray(x.sources) ? x.sources : []).filter(s => s && s.u).map(s => ({l: txt(s.l), u: txt(s.u)})).slice(0, 8);
  if (x.essai && typeof x.essai === 'object') { const a = v => [0, 1, 2, 3].includes(v) ? v : null; y.essai = {t: t(x.essai.t), a0: a(x.essai.a0), a30: a(x.essai.a30), a240: a(x.essai.a240), note: txt(x.essai.note)}; }
  if (x.maj && typeof x.maj === 'object') y.maj = Object.fromEntries(CHAMPS_DATES.filter(k => t(x.maj[k])).map(k => [k, t(x.maj[k])]));
  return {...y, kind: x.kind === 'dupe' ? 'dupe' : 'original', ...(x.look ? {look: l} : {}), level: nb(x.level, 100), rating: Math.round(nb(x.rating, 5) || 0), list: ['col', 'env', 'ess'].includes(x.list) ? x.list : 'col'};
}
function assainirPort(j) {
  const n = (v, l) => l.includes(v) ? v : undefined;
  if (!j || typeof j.id !== 'string' || typeof j.p !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(j.d)) return null;
  return {id: j.id, p: j.p, d: j.d, h: j.h === 'soir' ? 'soir' : 'jour', sprays: Math.max(0, Math.min(20, Math.round(+j.sprays) || 0)) || 3, at: +j.at || 1, ...(typeof j.avec === 'string' && j.avec ? {avec: j.avec} : {}), ...(OCCASIONS[j.occ] ? {occ: j.occ} : {}),
    tenue: n(j.tenue, [-1, 0, 1]), fort: n(j.fort, [-1, 0, 1]), compl: n(j.compl, [0, 1]), vu: n(j.vu, [1]), pris: +j.pris || 0, pris2: +j.pris2 || 0};
}
const assainirAccord = c => c && typeof c.a === 'string' && typeof c.b === 'string' && c.a !== c.b ? {id: [c.a, c.b].sort().join('+'), a: c.a, b: c.b, avis: c.avis > 0 ? 1 : -1, note: String(c.note || '').slice(0, 500), at: +c.at || 1} : null;
document.addEventListener('change', async e => {
  const t = e.target, k = t.dataset.c, p = ouverte;
  if (CHAMPS[k]) CHAMPS[k](t);
  if (k === 'tri') { ui.tri = t.value; rendre(); }
  if (k === 'photo' && t.files[0]) { surPhoto(t.files[0]); t.value = ''; }
  if (k === 'nomfichier' && t.files[0]) t.parentElement.firstChild.textContent = 'Photo prête : ' + t.files[0].name;
  if (k === 'niveau') { changer(p, {level: +t.value}); garder(); majSuivi(p); rendre(); }
  if (k === 'contenance') { changer(p, {size: t.value.replace(/[^\d.,]/g, '')}); garder(); majSuivi(p); }
  if (k === 'paye') { changer(p, {price: t.value.replace(/[^\d.,]/g, '')}); garder(); majSuivi(p); }
  if (k === 'comment') { changer(p, {comment: t.value.trim()}); garder(); }
  if (k === 'importer' && t.files[0]) try {
    const d = JSON.parse(await t.files[0].text()); if (!Array.isArray(d.items) || d.items.some(x => !x?.id || !x.name)) throw 0;
    d.items = d.items.map(assainir); migrer(d); d.journal = d.journal.map(assainirPort).filter(Boolean); d.accords = d.accords.map(assainirAccord).filter(Boolean); d.tomb = {}; d.vers = {};
    d.gouts = Object.fromEntries(Object.entries(d.gouts || {}).filter(([, v]) => v === 1 || v === -1)); d.exclus = (Array.isArray(d.exclus) ? d.exclus : []).filter(x => typeof x === 'string');
    /* ce qui avait été retiré et se trouve dans la sauvegarde doit revenir */
    const la = new Set([...etat.items, ...etat.journal, ...etat.accords].map(x => x.id));
    for (const x of d.items) if (!la.has(x.id)) x.updatedAt = now(); for (const x of d.accords) if (!la.has(x.id)) x.at = now(); for (const x of d.journal) if (!la.has(x.id) && etat.tomb[x.id]) x.id = uid();
    etat = fusion(etat, d); recalculer(); ui.conseils = {}; await garder(); fermer(); rendre(); dire1(`${d.items.length} parfums importés`);
  } catch { dire1("Ce fichier n'est pas une sauvegarde de Sillage"); }
});
document.addEventListener('input', e => { if (e.target.dataset.c === 'niveau') { $('.niv output').textContent = e.target.value + ' %'; const f = $('#ffl svg'); if (f) f.outerHTML = flaconSVG({...ouverte, level: +e.target.value}); } });
/* l'événement arrive en différé : une fiche rouverte entre-temps garde la main */
$('#feuille').addEventListener('close', () => { if ($('#feuille').open) return; document.body.append(TOAST); ouverte = courant = null; if (history.state?.feuille) history.back(); });
addEventListener('popstate', () => { if (!history.state?.feuille) fermer(); });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v !== ui.vue) aller(v); });
document.addEventListener('visibilitychange', () => { if (document.hidden) idb.set('etat', etat).catch(() => {}); else synchro(); });

addEventListener('DOMContentLoaded', async () => {
  /* les polices ne retardent pas l'affichage */
  document.head.append(Object.assign(document.createElement('link'), {rel: 'stylesheet', crossOrigin: 'anonymous', href: 'https://fonts.googleapis.com/css2?family=Oranienbaum&family=Hanken+Grotesk:wght@400;500;650&display=swap'}));
  const e = await idb.get('etat').catch(() => null); if (e) { delete etat.journal; etat = migrer({...etat, ...e}); recalculer(); }
  navigator.storage?.persist?.().catch(() => {});
  aller(location.hash.slice(1) || (etat.items.length ? RACINE : 'etagere')); synchro();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
});
