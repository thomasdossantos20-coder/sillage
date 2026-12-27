/* Le catalogue : pour chaque parfum, l'adresse de sa photo et une fourchette de prix, relevées dans les catalogues ouverts
   de quinze parfumeries en ligne (outils/catalogue/lisez-moi.md). Aucune photo n'est copiée ici, seulement son adresse.
   Il est découpé en petits paquets : l'appli ne charge que celui dont elle a besoin. */
'use strict';

const CT_PAQUETS = 64;
const CT_VIDES = new Set('de du des le la les l d the by and et of a an spray vaporisateur new perfume perfumes parfum parfums fragrance fragrances cologne eau paris replica collection privee private blend unisex mixte ml oz fl floz boxed box in tester version originale original'.split(' '));
/* « pour homme » ne compte que s'il n'y a rien d'autre : beaucoup de boutiques l'ajoutent à tous les titres */
const CT_GENRE = new Set('homme femme man woman men women mens womens pour for him uomo donna'.split(' '));
const CT_MARQUES = {ysl: 'yves saint laurent', mfk: 'francis kurkdjian', jpg: 'jean paul gaultier', 'hugo': 'boss', 'd g': 'dolce gabbana', pdm: 'marly', ck: 'calvin klein'};
const ctConc = t => { t = plat(t); return /extrait|\bext\b/.test(t) ? 'extrait' : /\ble parfum\b/.test(t) ? 'parfum' : /\belixir\b/.test(t) ? 'elixir' : /eau de parfum|\bedp\b/.test(t) ? 'edp' : /eau de toilette|\bedt\b/.test(t) ? 'edt' : /eau de cologne|\bedc\b/.test(t) ? 'edc' : /\bparfum\b/.test(t) ? 'parfum' : ''; };
const ctMaison = h => { const p = mots(h).join(' '), a = CT_MARQUES[p] || p; return a.split(' ').filter(m => !['maison', 'parfums', 'parfum', 'perfumes', 'perfume', 'paris', 'by', 'the', 'de', 'christian', 'fragrances', 'fragrance', 'and', 'collection', 'milano', 'london', 'house', 'beauty', 'hugo'].includes(m)); };
function ctNom(name, house) {
  const t = plat(name).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\d+([.,]\d+)?\s*(fl\.?\s*)?(ml|oz|g)\b\.?/g, ' ').replace(/eau de (parfum|toilette|cologne)|extrait( de parfum)?|\b(edp|edt|edc)\b/g, ' ');
  const maison = new Set([...mots(house), ...ctMaison(house)]), l = mots(t).filter(m => !CT_VIDES.has(m)), sans = l.filter(m => !maison.has(m)), net = sans.filter(m => !CT_GENRE.has(m));
  return [...new Set(net.length ? net : sans.length ? sans.filter(m => m !== 'pour' && m !== 'for') : l)].sort().join(' ');
}
const ctPaquet = k => { let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % CT_PAQUETS; };

/* ---------- lecture ---------- */
const CT_DATE = '27 décembre 2026';
const CT_CONCS = ['', 'edt', 'edp', 'parfum', 'extrait', 'elixir', 'edc'];
const CT_CDN = 'https://cdn.shopify.com/s/files/1/';
const CT_BOUTIQUES = [['fragflex.com', 'FragFlex', '0215/6845/4756/'], ['perfumeonline.ca', 'Perfumeonline', '2170/5343/'], ['theperfumebox.com', 'PerfumeBox', '0221/4038/7400/'], ['fragrancesline.com', 'Fragrances Line', '1672/7645/'], ['scentsangel.com', 'Scents Angel', '0455/0914/8823/'], ['fragranceoutlet.com', 'Fragrance Outlet', '0910/0818/'], ['intenseoud.com', 'Intense Oud', '0127/7840/5947/'], ['sykz.fr', 'Sykz', '0581/7244/0784/'], ['bplatz.fr', 'Beauty Platz', '0724/0279/6812/'], ['fragrancelord.com', 'Fragrancelord', '0554/9382/0450/'], ['perfumedefrance.com', 'Parfums de France', '1023/8211/'], ['ministryofscent.com', 'Ministry of Scent', '0403/2605/'], ['aedes.com', 'Aedes', '0831/7127/'], ['twistedlily.com', 'Twisted Lily', '0259/2797/4970/'], ['maisoncrivelli.com', 'Maison Crivelli', '0948/6018/1769/']].map(([h, n, u]) => [h, n, CT_CDN + u]);
const ctLus = new Map();
function ctLire(i) {
  if (!ctLus.has(i)) ctLus.set(i, fetch(`catalogue/${String(i).padStart(2, '0')}.json`).then(r => { if (!r.ok) throw new Error('catalogue'); return r.json(); }).catch(() => { ctLus.delete(i); return null; }));
  return ctLus.get(i);
}
/* même nom et même maison ; « Dior » et « Christian Dior », « Armani » et « Emporio Armani » se valent. null : catalogue illisible */
async function ctTrouver(p) {
  const k = ctNom(p.name, p.house), s = await ctLire(ctPaquet(k)); if (!s) return null;
  const m = ctMaison(p.house), pts = h => { const l = h.split(' '), n = l.filter(x => m.includes(x)); return !n.length ? 0 : n.length === Math.min(l.length, m.length) ? 2 : n.some(x => x.length > 4) ? 1 : 0; };
  const e = (Object.hasOwn(s, k) ? s[k] : []).map(x => [pts(x[0]), x]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0]?.[1];
  return e ? {photos: e[1], prix: e[2]} : {photos: [], prix: []};
}
const ctVoulue = p => ctConc(p.conc) || ctConc(p.name);
/* sans précision, « Aventus » veut dire l'eau de parfum ou de toilette, pas l'extrait ni la cologne */
const ctRang = (x, c) => c > 0 && x === c ? 0 : c <= 0 && x > 2 ? 2 : 1;
async function ctPhotos(p, large) {
  const e = await ctTrouver(p), c = CT_CONCS.indexOf(ctVoulue(p));
  return [...(e?.photos || [])].sort((a, b) => ctRang(a[0], c) - ctRang(b[0], c)).map(([, b, u]) => ({u: `${CT_BOUTIQUES[b][2]}${u}?width=${large}`, s: CT_BOUTIQUES[b][1], l: 'https://' + CT_BOUTIQUES[b][0]}));
}
/* le flacon le plus courant : la bonne concentration si on la connaît (sinon la version simple, pas l'extrait), et une taille standard */
async function ctPrix(p) {
  const e = await ctTrouver(p); if (!e) return null;
  const c = CT_CONCS.indexOf(ctVoulue(p)), l = c > 0 && e.prix.some(x => x[0] === c) ? e.prix.filter(x => x[0] === c) : e.prix, ml = parseFloat(String(p.size || '').replace(',', '.'));
  const pts = x => (x[4] + 1) * (x[1] === ml ? 9 : x[1] < 50 ? .35 : x[1] > 125 ? .3 : 1) * (c <= 0 && x[0] > 2 ? .4 : 1), [x] = [...l].sort((a, b) => pts(b) - pts(a) || Math.abs(a[1] - 100) - Math.abs(b[1] - 100));
  return x ? {ml: x[1], bas: x[2], haut: x[3], n: x[4]} : {};
}
const ctTexte = r => r?.ml ? `${r.haut - r.bas <= Math.max(2, r.bas * .04) ? `Environ ${Math.round((r.bas + r.haut) / 2)} €` : `De ${r.bas} à ${r.haut} €`} les ${r.ml} ml` : r ? 'Prix non trouvé' : '';
/* une ligne de prix se remplit quand elle arrive à l'écran */
const ctLigne = p => `<small class="px" data-n="${esc(p.name)}" data-h="${esc(p.house)}"${p.conc ? ` data-c="${esc(p.conc)}"` : ''}></small>`;
const ctRemplir = z => ctPrix({name: z.dataset.n, house: z.dataset.h, conc: z.dataset.c}).then(r => { z.textContent = ctTexte(r); z.classList.toggle('sans', !r?.ml); });

/* ---------- fiche : ce qui s'en rapproche, avec les prix ---------- */
async function ctProches(p) {
  const z = $('#fproches'), cible = p.kind === 'dupe' && p.ref?.name ? p.ref : p; if (!z) return;
  try {
    const cites = new Set([cleParfum(p), cleParfum(cible), ...dupesDe(p).map(cleParfum), ...dupesDe(cible).map(cleParfum), ...originauxDe(p).map(cleParfum)]);
    const l = (await voisins(cible.name, cible.house)).filter(x => !cites.has(cleParfum(x))).slice(0, 5);
    if (ouverte !== p || !z.isConnected || !l.length) return;
    z.innerHTML = `<h3>Dans le même esprit</h3><ul class="lignes">${l.map(x => { const n = [...new Set(x.partage.map(canon))].filter(k => NOTES[k]).slice(0, 3).map(k => bas(nomNote(k))); return ligneHTML(x, n.length ? 'En commun : ' + esc(liste(n)) : ''); }).join('')}</ul>`; guetter(z);
  } catch {}
}
const ctApresFiche = p => {
  ctPrix(p).then(r => { const z = $('#frepere'); if (z && ouverte === p && r?.ml) z.innerHTML = `<b>${esc(ctTexte(r))}</b> <span>en ligne, relevé le ${CT_DATE}</span>`; });
  ctProches(p);
};
