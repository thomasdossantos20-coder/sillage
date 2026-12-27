/* Vraies images des flacons : photo trouvée en ligne, sinon ma photo.
   Le dessin de flacons.js ne sert qu'en attendant, ou quand aucune photo n'existe. */
'use strict';

/* r.jina.ai accepte 20 lectures par minute : on en garde quelques-unes pour les prix */
const lectures = []; let pause = 0, ratees = 0;
/* quand le service refuse notre adresse, insister prolonge le blocage : on le laisse tranquille une heure */
const luBloque = () => { try { return +localStorage.getItem('sg_lecture') > Date.now(); } catch { return false; } };
async function lirePage(u, urgent = false) {
  if (luBloque()) { ratees++; throw new Error('lecture suspendue'); }
  for (let essai = 0; ; essai++) {
    for (;;) {
      const t = Date.now(); while (lectures.length && t - lectures[0] > 60000) lectures.shift();
      if (t > pause && lectures.length < (urgent ? 19 : 14)) break;
      await new Promise(r => setTimeout(r, 1000));
    }
    lectures.push(Date.now());
    try {
      const r = await fetch('https://r.jina.ai/' + u, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(40000)});
      if (r.ok) return (await r.json()).data || {};
      if (r.status === 401 || r.status === 403) { try { localStorage.setItem('sg_lecture', Date.now() + 36e5); } catch {} break; }
      /* limite atteinte (partagée avec le Vestiaire) : on attend un peu et on reprend */
      if (r.status === 429 && essai < 3) { pause = Date.now() + 15000; continue; }
    } catch {}
    break;
  }
  ratees++; throw new Error('page illisible');
}
const uneImage = d => { const l = [].concat(d.metadata?.['og:image'] || []).filter(x => /^https?:/.test(x)); return l.find(x => /\/public$/.test(x)) || l[0] || ''; };

/* cherche l'adresse d'une photo du bon parfum, de la source la plus sûre à la moins sûre */
const PARFUMERIES = ['fragflex.com', 'sykz.fr', 'www.fragrancelord.com', 'fragranceoutlet.com', 'intenseoud.com'];
const PAS_FLACON = /sample|[ée]chantillon|decant|tester|coffret|gift set|\bset\b|body|lotion|d[ée]odor|hair|candle|bougie|gel\b|\b(1|2|3|5|8|10) ?ml/i;
/* la page d'une marque chez Scento montre tous ses flacons : une seule lecture pour toute une liste */
const vitrines = new Map();
function vitrine(p, urgent) {
  const m = /^https:\/\/www\.scento\.com\/brand\/([a-z0-9-]+)$/.exec(p.page || ''), slug = m ? m[1] : plat(p.house).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!vitrines.has(slug)) vitrines.set(slug, enCache('vi:' + slug, 14 * JOUR, async () => {
    const t = (await lirePage('https://www.scento.com/brand/' + slug, urgent)).content || '';
    return [...t.matchAll(/!\[Image \d+: ([^\]\n]+)\]\((https:\/\/[^)\s]*imagedelivery[^)\s]*)\)/g)].map(x => ({n: x[1].replace(/ - luxury perfume bottle$/, ''), u: new URL(x[2]).searchParams.get('url') || x[2]})).filter(x => /\/public$/.test(x.u) && !/brand story|logo/i.test(x.n));
  }).catch(() => { vitrines.delete(slug); return []; }));
  return vitrines.get(slug).then(l => ({l, slug}));
}
/* une recherche dans une parfumerie, partagée entre les vignettes d'une même marque */
const rayons = new Map();
function rayon(h, q, urgent) {
  const k = h + '|' + q;
  if (!rayons.has(k)) rayons.set(k, enCache('ry:' + k, 7 * JOUR, async () => {
    const d = await lirePage(`https://${h}/search/suggest.json?resources%5Btype%5D=product&resources%5Blimit%5D=10&q=${encodeURIComponent(q)}`, urgent);
    return JSON.parse(d.content.slice(d.content.indexOf('{'), d.content.lastIndexOf('}') + 1)).resources.results.products.filter(y => /^https:/.test(y.image || '')).map(y => ({title: y.title, vendor: y.vendor || '', image: y.image, url: y.url || ''}));
  }).catch(() => { rayons.delete(k); return []; }));
  return rayons.get(k);
}
/* complet : fiche ouverte ou parfum à moi. Sinon, une vignette se contente des lectures les plus rentables. */
async function* pistes(p, complet) {
  /* le catalogue d'abord : aucune page de boutique à lire, et la photo du flacon seul y est déjà choisie */
  const cat = await ctPhotos(p, complet ? 900 : 500); for (const f of cat) yield f;
  if (cat.length && !complet) return;
  /* une fiche ouverte passe avant les vignettes en attente */
  const vite = () => p === ouverte;
  const nom = mots(p.name).filter(m => !VIDES.has(m)), maison = mots(p.house).filter(m => !VIDES.has(m)), version = t => /\ble parfum\b/.test(plat(t));
  const colle = t => { const m = mots(t); return version(t) === version(p.name) && (nom.length ? nom : mots(p.name)).every(x => m.includes(x)) && (!maison.length || maison.some(x => m.includes(x))); };
  const {l: vit, slug} = await vitrine(p, vite()), sansMaison = t => mots(t).filter(x => !mots(p.house).includes(x)).join(' ');
  const dans = vit.find(x => mots(x.n).some(y => mots(p.house).includes(y)) && sansMaison(x.n) === sansMaison(p.name));
  if (dans) yield {u: dans.u, s: 'Scento', l: 'https://www.scento.com/brand/' + slug};
  let page = p.page;
  if (!page && complet) page = (await portrait(p.name, p.house).catch(() => null))?.page;
  if ((complet || !vit.length) && /^https:\/\/www\.scento\.com\/perfumes\/[a-z0-9-]+$/.test(page || '')) {
    const u = uneImage(await lirePage(page, vite()).catch(() => ({})));
    if (u) yield {u, s: 'Scento', l: page};
  }
  const simple = plat(p.name).replace(/'/g, ' ');
  const marque = plat(p.house).replace(/'/g, ' ');
  for (const [h, q] of complet ? PARFUMERIES.map(h => [h, simple]) : [[PARFUMERIES[0], marque], [PARFUMERIES[2], marque], [PARFUMERIES[0], simple]]) {
    /* le titre le plus court est le parfum lui-même, pas une déclinaison */
    const x = (await rayon(h, q, vite())).filter(y => !PAS_FLACON.test(y.title) && colle(y.title + ' ' + y.vendor)).sort((a, b) => mots(a.title).length - mots(b.title).length)[0];
    if (x) yield {u: x.image, s: h.replace('www.', ''), l: `https://${h}${x.url}`};
  }
  const o = await fetch('https://world.openbeautyfacts.org/cgi/search.pl?json=1&page_size=8&fields=code,product_name,brands,image_front_url&search_terms=' + encodeURIComponent(p.name + ' ' + (maison[0] || '')), {signal: AbortSignal.timeout(12000)}).then(r => r.json()).catch(() => ({}));
  const b = (o.products || []).filter(x => x.image_front_url && colle(x.product_name + ' ' + x.brands) && !HORS.test(x.product_name)).sort((x, y) => mots(x.product_name).length - mots(y.product_name).length)[0];
  if (b) yield {u: b.image_front_url, s: 'Open Beauty Facts', l: 'https://world.openbeautyfacts.org/product/' + b.code};
  if (!complet) return;
  const t = (await prixBoutique(p).catch(() => ({l: []}))).l.find(x => x.img);
  if (t) yield {u: new URL(t.img).searchParams.get('url') || t.img, s: 'Tendance Parfums', l: t.u};
  /* dernier recours : le Nez cherche une page produit sur tout le web */
  if (S.geminiKey && p.id) {
    const g = await gemini(dire(`Trouve des pages produit en ligne du parfum « ${p.name} » de ${p.house}. Donne uniquement des adresses lues dans les résultats de recherche. JSON : {"pages":["https://..."]}`), {web: true, temperature: 0}).catch(() => null);
    for (const a of g?.web ? [...tab(g.v.pages), ...g.sources.map(x => x.u)].filter(x => /^https:\/\//.test(x)).slice(0, 4) : []) { const u = uneImage(await lirePage(a).catch(() => ({}))); if (u && !/logo/i.test(u)) yield {u: u.replace(/^http:/, 'https:'), s: new URL(a).hostname, l: a}; }
  }
}

/* FragFlex photographie tout sur un miroir */
const MIROIR = /\/0215\/6845\/4756\//;
/* enlève le fond blanc en partant des bords, puis recadre au plus près du flacon */
async function detourer(blob, max = 700, miroir = false) {
  const b = await createImageBitmap(blob), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
  const w = c.width = Math.round(b.width * k), h = c.height = Math.round(b.height * k), x = c.getContext('2d', {willReadFrequently: true});
  x.drawImage(b, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data, clair = i => d[i * 4 + 3] < 12 || Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 247;
  const bord = []; for (let i = 0; i < w; i++) bord.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) bord.push(j * w, j * w + w - 1);
  const blancs = bord.filter(clair);
  if (blancs.length < bord.length * .8) return {d: c.toDataURL('image/jpeg', .84), coupe: false};
  const vu = new Uint8Array(w * h), pile = [];
  for (const i of blancs) if (!vu[i]) { vu[i] = 1; pile.push(i); }
  while (pile.length) { const i = pile.pop(), a = i % w; for (const v of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (v >= 0 && v < w * h && !vu[v] && clair(v)) { vu[v] = 1; pile.push(v); } }
  /* les morceaux restants : le plus gros est le flacon, ce qui flotte juste en dessous est son reflet sur la table */
  const lab = new Int32Array(w * h), morceaux = [];
  for (let k = 0; k < w * h; k++) if (!vu[k] && !lab[k]) {
    const m = {id: morceaux.length + 1, n: 0, haut: h, bas: 0}; morceaux.push(m); lab[k] = m.id; pile.push(k);
    while (pile.length) { const i = pile.pop(), a = i % w, y = (i / w) | 0; m.n++; if (y < m.haut) m.haut = y; if (y > m.bas) m.bas = y; for (const v of [a ? i - 1 : -1, a < w - 1 ? i + 1 : -1, i - w, i + w]) if (v >= 0 && v < w * h && !vu[v] && !lab[v]) { lab[v] = m.id; pile.push(v); } }
  }
  const corps = morceaux.reduce((a, b) => b.n > a.n ? b : a, {n: 0});
  const reflets = new Set(morceaux.filter(m => m !== corps && m.n < corps.n * .3 && m.haut > corps.bas - h * .03).map(m => m.id));
  if (reflets.size) for (let i = 0; i < w * h; i++) if (reflets.has(lab[i])) vu[i] = 1;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < w * h; i++) if (vu[i]) d[i * 4 + 3] = 0; else {
    const a = i % w, y = (i / w) | 0; if (a < x0) x0 = a; if (a > x1) x1 = a; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if ((a && vu[i - 1]) || (a < w - 1 && vu[i + 1]) || vu[i - w] || vu[i + w]) d[i * 4 + 3] = Math.min(255, (255 - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) * 4 + 40);
  }
  /* reflet collé au flacon par quelques points : la ligne presque vide entre les deux marque le vrai bas */
  for (let y = Math.round(y0 + (y1 - y0) * .6), min = (x1 - x0) * .14; y < y1 - 4; y++) { let n = 0; for (let a = x0; a <= x1; a++) n += !vu[y * w + a]; if (n < min) { y1 = y - 1; break; } }
  /* flacon posé sur un miroir : on cherche la ligne autour de laquelle le bas se répète à l'envers */
  if (miroir) {
    const N = 24, L = [], H = y1 - y0; for (let y = y0; y <= y1; y++) { const r = new Float32Array(N), n = new Float32Array(N); for (let a = x0; a <= x1; a++) { const i = y * w + a, q = Math.min(N - 1, ((a - x0) * N / (x1 - x0 + 1)) | 0); r[q] += vu[i] ? 255 : (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3; n[q]++; } L.push(r.map((v, q) => v / (n[q] || 1))); }
    let mieux = .75, axe = 0;
    for (let c = Math.round(H * .77); c < H * .965; c++) {
      const K = Math.min(H - c, Math.round(H * .16)); let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, n = 0;
      for (let k = 2; k <= K; k++) for (let q = 0; q < N; q++) { const a = L[c - k][q], b = L[c + k]?.[q]; if (b == null) continue; sa += a; sb += b; aa += a * a; bb += b * b; ab += a * b; n++; }
      const r = n > N * 4 ? (n * ab - sa * sb) / Math.sqrt((n * aa - sa * sa) * (n * bb - sb * sb) || 1) : 0; if (r > mieux) { mieux = r; axe = c; }
    }
    if (axe) y1 = y0 + axe;
  }
  /* même chose quand le reflet n'est qu'un bout étroit accroché sous un flacon à fond plat */
  const part = y => { let n = 0; for (let a = x0; a <= x1; a++) n += !vu[y * w + a]; return n / (x1 - x0 + 1); };
  for (let y = Math.round(y0 + (y1 - y0) * .7); y < y1 - 5; y++) if (part(y) >= .6 && part(y + 5) < .45) { y1 = y + 2; break; }
  if (x1 - x0 < 20 || y1 - y0 < 20) return {d: c.toDataURL('image/jpeg', .84), coupe: false};
  x.putImageData(im, 0, 0); const s = document.createElement('canvas'); s.width = x1 - x0 + 1; s.height = y1 - y0 + 1; s.getContext('2d').drawImage(c, -x0, -y0);
  return {d: s.toDataURL('image/webp', .86), coupe: true, haut: s.height > s.width * 1.1};
}
async function telecharger(u) {
  const f = /^https:\/\/(imagedelivery\.net|cdn\.shopify\.com)\//.test(u) ? u : 'https://wsrv.nl/?w=900&output=webp&url=' + encodeURIComponent(u);
  const r = await fetch(f, {signal: AbortSignal.timeout(20000)});
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error('image refusée');
  return r.blob();
}
const enVol = new Map();
let vign = 0; const attente = [];
function photoBoutique(p, complet = true) {
  const saut = p.photoSaut || 0, k = cleParfum(p) + (saut ? ':' + saut : ''), kv = k + (complet ? '' : '~');
  if (!enVol.has(kv)) enVol.set(kv, (async () => {
    const c = await idb.get('im6:' + k).catch(() => null);
    if (c && Date.now() - c.t < (c.d ? 120 : 5) * JOUR) return c.d ? c : null;
    if (!navigator.onLine) return null;
    /* cinq vignettes à la fois, dans l'ordre de la liste */
    if (!complet) { if (vign >= 5) await new Promise(r => attente.push(r)); vign++; }
    try {
    /* un flacon seul, debout, sur fond blanc gagne ; boîte, affiche ou mise en scène ne servent qu'à défaut */
    const r0 = ratees, l = [], pts = x => (x.coupe ? 2 : 0) + (x.haut ? 1 : 0);
    for await (const f of pistes(p, complet)) {
      const i = await telecharger(f.u).then(b => detourer(b, 700, MIROIR.test(f.u))).catch(() => null);
      if (i) l.push({...f, ...i});
      if (!saut && i && (pts(i) === 3 || (!complet && i.coupe))) break;
      if (l.length >= 4) break;
    }
    l.sort((a, b) => pts(b) - pts(a));
    const v = l[saut % (l.length || 1)] || {};
    /* une panne de réseau ne doit pas être retenue comme « pas de photo » */
    if (v.d ? complet || pts(v) === 3 : complet && ratees === r0) await idb.set('im6:' + k, {t: Date.now(), ...v}).catch(() => {});
    if (!v.d && ratees !== r0) enVol.delete(kv);
    return v.d ? v : null;
    } finally { if (!complet) { vign--; attente.shift()?.(); } }
  })().catch(() => { enVol.delete(kv); return null; }));
  return enVol.get(kv);
}
/* adresse d'une image, ou d'une fiche produit : pour les parfums de niche */
async function imageDepuis(u) {
  if (!/^https:\/\//.test(u)) throw new Error("L'adresse doit commencer par https://");
  try { return (await detourer(await telecharger(u))); } catch {}
  const i = uneImage(await lirePage(u, true).catch(() => ({})));
  if (!i) throw new Error("Cette boutique ne laisse pas lire sa photo. Reste appuyé sur l'image (clic droit sur ordinateur), choisis « Copier l'adresse de l'image » et colle-la ici.");
  return detourer(await telecharger(i.replace(/^http:/, 'https:')));
}

/* ---------- affichage ---------- */
const visuel = p => `<span class="vis" data-n="${esc(p.name)}" data-h="${esc(p.house)}"${p.id ? ` data-id="${esc(p.id)}"` : ''}${p.page ? ` data-p="${esc(p.page)}"` : ''}>${flaconSVG(p)}</span>`;
const mieuxChezMoi = (p, b) => !p.photoOff && !!p.photoCoupe && !b.coupe;
const guetteur = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { guetteur.unobserve(e.target); e.target.classList.contains('px') ? ctRemplir(e.target) : habiller(e.target); } }, {rootMargin: '120px'});
const guetter = racine => racine.querySelectorAll('.vis:not([data-vu]), .px:not([data-vu])').forEach(v => { v.dataset.vu = 1; guetteur.observe(v); });
async function habiller(v) {
  const p = parId(v.dataset.id) || {name: v.dataset.n, house: v.dataset.h, page: v.dataset.p};
  const poser = (src, cl) => { const i = new Image(); i.alt = ''; i.className = cl; i.onload = () => { if (v.isConnected) v.replaceChildren(i); }; i.src = src; };
  /* ma photo est sur l'appareil, elle s'affiche tout de suite ; celle d'une boutique ne la remplace que si elle est aussi propre */
  const d = p.photoAt && await photoDe(p); if (d) poser(d, p.photoCoupe ? 'coupe' : 'photo');
  if (d && p.photoMoi) return;
  const b = await photoBoutique(p, !!p.id); if (b && !(d && mieuxChezMoi(p, b))) poser(b.d, b.coupe ? 'coupe' : 'photo');
}
