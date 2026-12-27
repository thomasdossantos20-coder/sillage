/* Le nez : notes, ressemblances, profil de goût, et les sources extérieures
   (Scento pour les pyramides, Tendance Parfums pour les prix, Gemini pour l'IA). */
'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const plat = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘`]/g, "'");
const mots = s => plat(s).replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
const memeParfum = (a, b) => cleParfum(a) === cleParfum(b);
const cleParfum = p => mots(p.name).join('') + '|' + (mots(p.house).filter(m => !['parfums', 'parfum', 'paris', 'maison'].includes(m))[0] || '');

/* ---------- stockage sur l'appareil ---------- */
const idb = (() => {
  let dbp;
  const db = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('sillage', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('kv', mode), q = fn(t.objectStore('kv'));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
    });
  };
  return {get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k))};
})();
async function enCache(cle, duree, fn) {
  const c = await idb.get('c:' + cle).catch(() => null);
  if (c && Date.now() - c.t < duree) return c.v;
  try {
    const v = await fn();
    idb.set('c:' + cle, {t: Date.now(), v}).catch(() => {});
    return v;
  } catch (e) { if (c) return c.v; throw e; }
}
const JOUR = 864e5;

/* ---------- notes ---------- */
const INDEX_FR = new Map();
for (const [k, v] of Object.entries(NOTES)) if (!INDEX_FR.has(plat(v.n))) INDEX_FR.set(plat(v.n), k);
function canon(note) {
  const a = String(note || '').trim().toLowerCase(), b = plat(a);
  if (NOTES[a]) return a;
  if (ALIAS[a]) return ALIAS[a];
  if (NOTES[b]) return b;
  if (ALIAS[b]) return ALIAS[b];
  if (INDEX_FR.has(b)) return INDEX_FR.get(b);
  const s = b.replace(/\b(absolute|absolu|accord|essence|oil|extract|natural|orpur|co2)\b/g, '').replace(/\s+/g, ' ').trim();
  return NOTES[s] ? s : ALIAS[s] || INDEX_FR.get(s) || a;
}
const noteInfo = n => { const k = canon(n); return {k, ...(NOTES[k] || {n: String(n).charAt(0).toUpperCase() + String(n).slice(1), f: '', d: ''})}; };
const nomNote = n => noteInfo(n).n;
const toutes = p => [...(p.top || []), ...(p.heart || []), ...(p.base || []), ...(p.notes || [])];

const ETAGES = {top: .8, heart: 1.1, base: 1.3, notes: 1};
/* présentes dans la moitié des parfums : elles ne disent presque rien d'une ressemblance */
const BANALES = {musk: .4, 'white musk': .4, bergamot: .45, amber: .7, patchouli: .7, cedar: .6, cedarwood: .6, sandalwood: .7, jasmine: .75, rose: .85, vanilla: .8, lemon: .5};
function vecteur(p) {
  const v = {};
  for (const [e, w] of Object.entries(ETAGES)) for (const n of p[e] || []) { const k = canon(n); v[k] = Math.max(v[k] || 0, w * (BANALES[k] || 1)); }
  return v;
}
function familles(p) {
  const f = {};
  for (const [e, w] of Object.entries(ETAGES)) for (const n of p[e] || []) { const i = noteInfo(n); if (i.f) f[i.f] = (f[i.f] || 0) + w * (BANALES[i.k] || 1); }
  if (p.family && FAMILLES[p.family]) f[p.family] = (f[p.family] || 0) + 1.6;
  const t = Object.values(f).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x / t]).sort((a, b) => b[1] - a[1]));
}
const famille = p => (p.family && FAMILLES[p.family]) ? p.family : Object.keys(familles(p))[0] || 'bois';
function cosinus(a, b) {
  let s = 0, x = 0, y = 0;
  for (const k in a) { x += a[k] ** 2; if (b[k]) s += a[k] * b[k]; }
  for (const k in b) y += b[k] ** 2;
  return x && y ? s / Math.sqrt(x * y) : 0;
}
function ressemblance(a, b) {
  if (!toutes(a).length || !toutes(b).length) return null;
  return Math.round(100 * (.6 * cosinus(vecteur(a), vecteur(b)) + .4 * cosinus(familles(a), familles(b))));
}
function enCommun(a, b) {
  const A = vecteur(a), B = vecteur(b);
  return Object.keys(A).filter(k => B[k]).sort((x, y) => A[y] + B[y] - A[x] - B[x]);
}

/* ---------- profil de goût ---------- */
function poidsAvis(p) { return p.rating ? [0, -1, -.3, 1, 1.6, 2.2][p.rating] : .7; }
function profil(items, gouts = {}) {
  const fam = {}, notes = {}, saisons = {};
  for (const p of items) {
    const w = poidsAvis(p) + Math.min(1, (p.worn || []).length * .05);
    for (const [f, x] of Object.entries(familles(p))) fam[f] = (fam[f] || 0) + w * x;
    for (const [n, x] of Object.entries(vecteur(p))) notes[n] = (notes[n] || 0) + w * x;
    for (const s of p.seasons || []) saisons[s] = (saisons[s] || 0) + 1;
  }
  for (const [n, g] of Object.entries(gouts)) if (NOTES[n] && g) {
    notes[n] = (notes[n] || 0) + (g > 0 ? 2.5 : -4);
    if (g > 0) fam[NOTES[n].f] = (fam[NOTES[n].f] || 0) + .25;
  }
  const pos = Object.entries(fam).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), t = pos.reduce((a, b) => a + b[1], 0) || 1;
  return {
    familles: pos.map(([k, x]) => [k, x / t]),
    notes: Object.entries(notes).sort((a, b) => b[1] - a[1]),
    saisons, n: items.length, refus: Object.keys(gouts).filter(k => gouts[k] < 0)
  };
}
/* de 0 à 100 : à quel point une liste de notes colle au profil */
function affinite(p, prof) {
  const top = Object.fromEntries(prof.notes.filter(x => x[1] > 0).slice(0, 25));
  return Math.round(100 * Math.min(1, 1.25 * (.5 * cosinus(vecteur(p), top) + .5 * cosinus(familles(p), Object.fromEntries(prof.familles)))));
}

/* ---------- phrases ---------- */
const MOTS_FR = {sweet: 'sucré', warm: 'chaud', fresh: 'frais', herbal: 'aromatique', woody: 'boisé', spicy: 'épicé', citrusy: 'pétillant', fruity: 'fruité', floral: 'floral', resinous: 'résineux', amber: 'ambré', musky: 'musqué', powdery: 'poudré', creamy: 'crémeux', green: 'vert', smoky: 'fumé', leathery: 'cuiré', earthy: 'terreux', marine: 'marin', aquatic: 'aquatique', salty: 'salé', clean: 'propre', animalic: 'animal', gourmand: 'gourmand', boozy: 'liquoreux', balsamic: 'balsamique', mineral: 'minéral', dry: 'sec', airy: 'aérien', soft: 'doux'};
const SAISONS = {spring: 'Printemps', summer: 'Été', autumn: 'Automne', winter: 'Hiver'};
const MOMENTS = {day: 'Journée', evening: 'Soirée', night: 'Nuit'};
const liste = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];
const de = s => (/^[aeiouhàâéèêîôû]/i.test(s) ? "d'" : 'de ') + s;
const bas = s => s.charAt(0).toLowerCase() + s.slice(1);
function raconte(p) {
  const m = (p.words || []).map(w => MOTS_FR[w] || '').filter(Boolean).slice(0, 3), n = a => liste((a || []).slice(0, 4).map(x => bas(nomNote(x))));
  const out = [m.length ? `Un parfum ${liste(m)}.` : ''];
  if (p.top?.length) out.push(`Au début : ${n(p.top)}.`);
  if (p.heart?.length) out.push(`Ensuite : ${n(p.heart)}.`);
  if (p.base?.length) out.push(`Ce qui reste sur ta peau : ${n(p.base)}.`);
  if (!p.top?.length && p.notes?.length) out.push(`On y sent surtout ${n(p.notes)}.`);
  return out.filter(Boolean).join(' ');
}

/* ---------- Scento : pyramides vérifiées, sans clé ---------- */
const SCENTO = 'https://www.scento.com/api/perfume/v1';
const FAM_SCENTO = {'Sunlit Citrus': 'agrumes', 'Orchard Fruit': 'fruite', 'Green Leaf': 'vert', 'Petal Garden': 'floral', 'White Bloom': 'fleurblanche', 'Powder Veil': 'poudre', 'Spice Route': 'epice', 'Wood & Root': 'bois', 'Smoke & Leather': 'cuirfume', 'Amber & Resin': 'ambre', 'Velvet Sweet': 'gourmand', 'Skin Musk': 'musc', 'Salt & Mineral': 'marin', 'Oud Court': 'oud'};
const ID_SCENTO = {agrumes: 'sunlit-citrus', fruite: 'orchard-fruit', vert: 'green-leaf', floral: 'petal-garden', fleurblanche: 'white-bloom', poudre: 'powder-veil', epice: 'spice-route', bois: 'wood-root', cuirfume: 'smoke-leather', ambre: 'amber-resin', gourmand: 'velvet-sweet', musc: 'skin-musk', marin: 'salt-mineral', oud: 'oud-court'};
let enCours = 0; const file = [];
const place = () => enCours < 4 ? (enCours++, Promise.resolve()) : new Promise(r => file.push(r));
const libere = () => { const s = file.shift(); if (s) s(); else enCours--; };
function scento(chemin, duree = 14 * JOUR) {
  return enCache('sc2:' + chemin, duree, async () => {
    await place();
    try {
      const r = await fetch(SCENTO + chemin, {signal: AbortSignal.timeout(15000)});
      if (!r.ok && r.status !== 404) throw new Error(r.status === 429 ? 'La base de parfums demande une pause, réessaie dans une minute' : 'Base de parfums indisponible (' + r.status + ')');
      const j = await r.json(); return {...(j.detail || {}), _page: j.scento_page?.url || ''};
    } catch (e) {
      throw /Base|base/.test(e.message) ? e : new Error('Base de parfums injoignable, vérifie ta connexion');
    } finally { libere(); }
  });
}
const nettoie = s => String(s || '').replace(/\s*:\s*$/, '').trim();
const ligne = m => ({name: nettoie(m.name), house: m.house, family: FAM_SCENTO[m.family] || '', page: m.page || ''});
async function chercher(q) {
  const d = await scento('/search?kind=perfume&q=' + encodeURIComponent(q));
  return (d.matches || []).map(ligne);
}
async function portrait(name, house) {
  const d = await scento('/perfumes/' + encodeURIComponent(name + ' ' + (house || '')));
  if (!d.name) return null;
  /* l'API peut répondre par un parfum voisin : on exige le même nom */
  if (mots(nettoie(d.name)).join('') !== mots(name).join('')) return null;
  if (house && !mots(d.house).some(m => mots(house).includes(m))) return null;
  const y = d.pyramid || {};
  return {
    name: nettoie(d.name), house: d.house, year: d.year || '', perfumer: d.perfumer || '',
    conc: ({'eau de parfum': 'Eau de parfum', 'eau de toilette': 'Eau de toilette', 'extrait de parfum': 'Extrait de parfum', parfum: 'Parfum', 'eau de cologne': 'Eau de Cologne'})[d.concentration] || '',
    family: FAM_SCENTO[d.family] || '', top: y.top || [], heart: y.heart || [], base: y.base || [], notes: d.pyramid ? [] : d.notes || [],
    page: /\/perfumes\/[a-z0-9-]+$/.test(d._page || '') ? d._page : '', words: d.character_words || [], seasons: d.wears?.seasons || [], hours: d.wears?.hours || [],
    src: 'base', sources: [{l: 'Scento', u: d._page || 'https://www.scento.com/perfumes'}]
  };
}
async function voisins(name, house) {
  const d = await scento('/perfumes/' + encodeURIComponent(name + ' ' + (house || '')) + '/neighbours');
  return (d.neighbours || []).map(n => ({...ligne(n), partage: n.shared || []}));
}
async function parNotes(notes, fam) {
  const d = await scento('/materials/match?materials=' + notes.map(encodeURIComponent).join(',') + (fam ? '&family=' + ID_SCENTO[fam] : ''));
  return {total: d.total || 0, liste: (d.perfumes || []).map(x => ({...ligne(x), partage: notes}))};
}
async function exemples(fam) {
  const d = await scento('/families/' + ID_SCENTO[fam]);
  return (d.exemplars || []).map(x => ({...ligne(x), family: fam, partage: []}));
}

/* ---------- dupes ---------- */
const enPaire = ([name, house]) => ({name, house});
const dupesDe = p => DUPES.filter(x => memeParfum(enPaire(x.o), p)).map(x => ({...enPaire(x.d), ...x})).sort((a, b) => b.p - a.p);
const originauxDe = p => DUPES.filter(x => memeParfum(enPaire(x.d), p)).map(x => ({...enPaire(x.o), ...x})).sort((a, b) => b.p - a.p);
const PROXIMITE = {1: 'Même esprit', 2: 'Proche', 3: 'Très proche'};

/* ---------- conseils sans IA ---------- */
async function conseils(mode, items, prof, exclus) {
  const pris = new Set([...items.map(cleParfum), ...exclus]), pool = new Map();
  const ajoute = (c, pts, raison) => {
    const k = cleParfum(c);
    if (pris.has(k) || !c.name) return;
    const o = pool.get(k) || {...c, pts: 0, raisons: [], partage: []};
    o.pts += pts; if (raison && !o.raisons.includes(raison)) o.raisons.push(raison);
    o.partage = [...new Set([...o.partage, ...(c.partage || []).map(canon)])]; o.family = o.family || c.family;
    pool.set(k, o);
  };
  const domin = prof.familles.slice(0, 3).map(x => x[0]);
  const aimees = prof.notes.filter(x => x[1] > 0 && !BANALES[x[0]] && NOTES[x[0]]).map(x => x[0]);
  const taches = [];
  if (mode === 'proche') {
    const base = [...items].sort((a, b) => poidsAvis(b) - poidsAvis(a) || (b.worn || []).length - (a.worn || []).length).slice(0, 9);
    for (const p of base) {
      const w = poidsAvis(p); if (w <= 0) continue;
      taches.push(voisins(p.name, p.house).then(async v => {
        const cible = v.length || !p.ref?.name ? v : await voisins(p.ref.name, p.ref.house);
        cible.forEach((c, i) => ajoute(c, w * (c.partage.filter(n => !BANALES[canon(n)]).length + 1 - i * .1), 'Proche ' + de(p.name)));
      }));
      const orig = p.ref?.name ? p.ref : null;
      for (const d of dupesDe(orig || p)) ajoute({name: d.name, house: d.house, partage: []}, w * d.p, `S’inspire ${de((orig || p).name)}`);
    }
  } else if (mode === 'decale') {
    const ailleurs = Object.keys(FAMILLES).filter(f => !domin.includes(f));
    aimees.slice(0, 5).forEach((n, i) => ailleurs.forEach(f => {
      if (i < 3) taches.push(parNotes([n], f).then(r => r.liste.slice(0, 5).forEach((c, j) => ajoute(c, 5 - i - j * .4, `${nomNote(n)}, mais côté ${bas(FAMILLES[f].n)}`))));
    }));
  } else {
    const rares = Object.keys(FAMILLES).filter(f => !domin.includes(f)).sort((a, b) => (prof.familles.find(x => x[0] === a)?.[1] || 0) - (prof.familles.find(x => x[0] === b)?.[1] || 0)).slice(0, 6);
    rares.forEach((f, i) => taches.push(exemples(f).then(l => l.slice(0, 4).forEach((c, j) => ajoute(c, 10 - i - j * 2, 'Pour découvrir : ' + bas(FAMILLES[f].n))))));
  }
  const res = await Promise.allSettled(taches);
  if (!pool.size) { const e = res.find(r => r.status === 'rejected'); if (e) throw e.reason; }
  const detestees = new Set(prof.refus);
  /* une idée ne doit pas refaire un flacon que tu as déjà et que tu ne renies pas */
  const gardes = items.filter(p => p.list === 'col' && p.level !== 0 && !(p.rating && p.rating <= 2)), memeModele = c => acOriginaux(completer(c)).some(o => gardes.some(p => acOriginaux(p).some(q => memeParfum(o, q))));
  const tri = [...pool.values()].filter(c => !memeModele(c)).sort((a, b) => b.pts - a.pts).slice(0, 24);
  await Promise.allSettled(tri.map(async c => { const p = await portrait(c.name, c.house); if (p) { c.fiche = p; c.aff0 = affinite(p, prof) / 12; } }));
  if (mode === 'proche') tri.sort((a, b) => b.pts + (b.aff0 || 0) - a.pts - (a.aff0 || 0));
  const vus = {}, sortie = [];
  for (const c of tri) {
    if (c.fiche) { if (toutes(c.fiche).some(n => detestees.has(canon(n)))) continue; if (gardes.some(p => acLien(c.fiche, p) === 'doublon')) continue; c.family = famille(c.fiche); c.aff = affinite(c.fiche, prof); }
    const cleVar = mode === 'proche' ? 'h' + c.house : 'f' + c.family;
    const cleRaison = 'r' + c.raisons[0], cleNote = 'n' + c.raisons[0].split(',')[0];
    if (mode === 'decale') { if ((vus[cleNote] || 0) >= 3) continue; vus[cleNote] = (vus[cleNote] || 0) + 1; }
    if ((vus[cleVar] || 0) >= 2 || (mode !== 'loin' && (vus[cleRaison] || 0) >= 2)) continue;
    vus[cleVar] = (vus[cleVar] || 0) + 1; vus[cleRaison] = (vus[cleRaison] || 0) + 1;
    sortie.push(c); if (sortie.length === 10) break;
  }
  return sortie;
}

/* ---------- prix : page de recherche publique de Tendance Parfums ---------- */
const VIDES = new Set(['de', 'du', 'le', 'la', 'les', 'l', 'd', 'eau', 'parfum', 'parfums', 'pour', 'the', 'by', 'homme', 'maison', 'paris', 'collection', 'privee', 'replica']);
const HORS = /d[ée]odorant|gel douche|baume|lait |coffret|brume cheveux|hair mist|savon|apr[èe]s-rasage|cr[èe]me|shampo/i;
async function prixBoutique(p) {
  const q = p.name.replace(/[’']/g, ' ');
  return enCache('px:' + cleParfum(p), JOUR, async () => {
    const t = (await lirePage('https://www.tendance-parfums.com/catalogsearch/result/?q=' + encodeURIComponent(q), true).catch(() => { throw new Error(luBloque() ? 'Le service qui lit les boutiques refuse mes demandes pour l’instant. Les liens vers les boutiques marchent toujours' : 'Boutique injoignable pour le moment, réessaie dans une minute'); })).content || '', i = t.indexOf('Résultats de recherche');
    if (i < 0) return {t: Date.now(), l: []};
    const corps = t.slice(i), imgs = {}, l = [];
    for (const m of corps.matchAll(/\[!\[[^\]]*\]\((https:\/\/www\.tendance-parfums\.com\/[^)]+)\)\]\((https:\/\/www\.tendance-parfums\.com\/[^)]+)\)/g)) imgs[m[2]] = m[1];
    const nom = mots(p.name).filter(m => !VIDES.has(m)), maison = mots(p.house).filter(m => !VIDES.has(m));
    for (const m of corps.matchAll(/\[([^\[\]!]{3,160}?)\s*(dès\s*)?(\d[\d\s]*,\d\d)\s?€[^\]]*\]\((https:\/\/www\.tendance-parfums\.com\/[^)]+)\)/g)) {
      const titre = m[1].replace(/\(\d+\)\s*$/, '').trim(), mt = mots(titre);
      if (HORS.test(titre) || !(nom.length ? nom : mots(p.name)).every(x => mt.includes(x)) || (maison.length && !maison.some(x => mt.includes(x)))) continue;
      l.push({titre, des: !!m[2], prix: parseFloat(m[3].replace(/\s/g, '').replace(',', '.')), u: m[4], img: imgs[m[4]] || '', reste: mt.length});
    }
    l.sort((a, b) => a.reste - b.reste);
    return {t: Date.now(), l: l.slice(0, 5)};
  });
}
const BOUTIQUES = [
  ['Notino', q => 'https://www.notino.fr/search.asp?exps=' + q], ['Sephora', q => 'https://www.sephora.fr/recherche?q=' + q],
  ['Nocibé', q => 'https://www.nocibe.fr/fr/search?q=' + q],
  ['Google Shopping', q => 'https://www.google.com/search?tbm=shop&hl=fr&q=' + q], ['Fragrantica', q => 'https://www.google.com/search?q=site%3Afragrantica.fr+' + q]
];

/* ---------- Gemini ---------- */
const MODELES = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'];
function lireJSON(t) {
  t = String(t || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(t); } catch {}
  const a = t.search(/[{[]/), b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
  if (a >= 0 && b > a) try { return JSON.parse(t.slice(a, b + 1)); } catch {}
  throw new Error("La réponse de l'IA est illisible, réessaie");
}
async function gemini(contenus, {systeme, web = false, json = true, temperature = .4, modeles = MODELES} = {}) {
  if (!S.geminiKey) { const e = new Error('Ajoute ta clé Gemini dans les réglages'); e.cle = true; throw e; }
  let err; const limite = Date.now() + 75000;
  for (const avecWeb of web === 'seul' ? [true] : web ? [true, false] : [false]) for (const m of new Set(modeles)) {
    let r; if (Date.now() > limite) throw err || new Error('Gemini met trop de temps, réessaie');
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: {'Content-Type': 'application/json', 'x-goog-api-key': S.geminiKey}, signal: AbortSignal.timeout(avecWeb ? 45000 : 30000),
        body: JSON.stringify({
          contents: contenus, ...(systeme ? {systemInstruction: {parts: [{text: systeme}]}} : {}), ...(avecWeb ? {tools: [{google_search: {}}]} : {}),
          generationConfig: {temperature, ...(json && !avecWeb ? {responseMimeType: 'application/json'} : {})}
        })
      });
    } catch { err = new Error('Réseau indisponible'); continue; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = d?.error?.message || '';
      if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) throw new Error('Clé Gemini refusée, vérifie-la dans les réglages');
      err = new Error(r.status === 429 ? 'Quota Gemini atteint, réessaie plus tard' : `Gemini ne répond pas (${r.status})`); continue;
    }
    const c = d.candidates?.[0], texte = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    if (!texte) { err = new Error('Réponse vide'); continue; }
    const sources = (c.groundingMetadata?.groundingChunks || []).map(x => x.web).filter(x => x?.uri).map(x => ({l: x.title || 'source', u: x.uri}));
    try { return {v: json ? lireJSON(texte) : texte, sources, web: avecWeb && sources.length > 0}; } catch (e) { err = e; }
  }
  throw err || new Error('Gemini indisponible');
}
const dire = (texte, ...images) => [{role: 'user', parts: [{text: texte}, ...images.map(i => ({inline_data: {mime_type: 'image/jpeg', data: i.split(',')[1]}}))]}];
const NEZ = `Tu es un nez : un parfumeur expérimenté, passé par Grasse, qui conseille une personne débutante. Tu parles français, tu tutoies, tu restes concret (à quoi ça ressemble, quand le porter) et tu expliques tout mot technique. Tu n'inventes jamais une note, un prix ou un parfum : si tu n'es pas sûr, tu le dis. Un « dupe » s'inspire d'un original, ce n'est pas le même parfum. Repères : une eau de parfum se dose à 2 ou 3 sprays, une eau de toilette à un de plus, un extrait à 1 ou 2, un de moins quand il fait chaud ou en lieu fermé. Pour superposer : deux flacons au plus, un seul des deux a le premier rôle, l'autre est plus simple et plus léger ; jamais deux parfums puissants, deux gourmands denses ou deux ambrés lourds ensemble ; le plus fort d'abord, un seul spray ; si rien ne s'y prête, conseille de les porter seuls. Ne donne jamais de tenue chiffrée ni de pourcentage de compatibilité.`;
const FORMAT_FICHE = `{"trouve":true,"nom":"","maison":"","concentration":"","tete":[],"coeur":[],"fond":[],"notes":[],"famille":"une clé parmi ${Object.keys(FAMILLES).join('|')}","saisons":["spring|summer|autumn|winter"],"moments":["day|evening|night"],"inspire_de":{"nom":"","maison":""}}`;
const tab = x => Array.isArray(x) ? x.filter(y => typeof y === 'string' && y.trim()).slice(0, 14) : [];
async function ficheIA(name, house) {
  const {v, sources, web} = await gemini(dire(`Donne la composition olfactive du parfum « ${name} »${house ? ` de ${house}` : ''}, d'après le site de la marque ou des parfumeries. N'utilise pas Fragrantica. Notes en français. Si la pyramide n'est pas publiée, mets ce que tu sais dans "notes" et laisse tete/coeur/fond vides. Si ce parfum t'est inconnu, réponds {"trouve":false}. "inspire_de" seulement si c'est un dupe connu. Réponds uniquement avec ce JSON : ${FORMAT_FICHE}`), {systeme: NEZ, web: true, temperature: .1});
  if (!v || v.trouve === false || !(tab(v.tete).length + tab(v.coeur).length + tab(v.fond).length + tab(v.notes).length)) return null;
  return {
    name: String(v.nom || name), house: String(v.maison || house || ''), conc: String(v.concentration || ''), family: FAMILLES[v.famille] ? v.famille : '',
    top: tab(v.tete).map(canon), heart: tab(v.coeur).map(canon), base: tab(v.fond).map(canon), notes: tab(v.notes).map(canon),
    seasons: tab(v.saisons).filter(x => SAISONS[x]), hours: tab(v.moments).filter(x => MOMENTS[x]), words: [],
    ...(v.inspire_de?.nom ? {ref: {name: String(v.inspire_de.nom), house: String(v.inspire_de.maison || '')}} : {}),
    src: web ? 'ia-web' : 'ia', sources: sources.slice(0, 4)
  };
}
async function lirePhoto(img) {
  const {v} = await gemini(dire('Lis les étiquettes et reconnais les parfums visibles sur cette photo. Une étiquette simple avec un nom de grande maison sur un flacon générique indique probablement un dupe. Réponds uniquement en JSON : {"parfums":[{"nom":"","maison":"","dupe":false,"niveau":0,"sur":true}]} (niveau = remplissage estimé de 0 à 100, null si le verre est opaque ; sur=false si tu hésites).', img), {systeme: NEZ, temperature: .1});
  return (Array.isArray(v) ? v : v.parfums || []).filter(x => x && x.nom).slice(0, 12).map(x => ({...x, nom: String(x.nom), maison: String(x.maison || '')}));
}
async function prixIA(p) {
  const {v, sources, web} = await gemini(dire(`Cherche le prix actuel en euros du parfum « ${p.name} » de ${p.house} chez des revendeurs livrant en France. Uniquement des prix lus dans les résultats de recherche. Réponds uniquement en JSON : {"offres":[{"boutique":"","prix":0,"contenance":"100 ml"}]} (liste vide si rien de fiable).`), {systeme: NEZ, web: true, temperature: 0});
  if (!web) throw new Error("La recherche web de Gemini n'est pas disponible avec ta clé, utilise les liens des boutiques");
  return {t: Date.now(), l: (v.offres || []).filter(o => o.boutique && +o.prix > 0).slice(0, 8), sources: sources.slice(0, 6)};
}
