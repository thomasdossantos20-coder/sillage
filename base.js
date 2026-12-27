/* La base : environ 26 800 parfums avec leurs notes, un prix repère et les avis d'acheteurs, tirés de ce que quatorze parfumeries
   en ligne publient (outils/catalogue/lisez-moi.md). Un seul fichier, chargé quand on en a besoin ; tout se calcule sur l'appareil. */
'use strict';

const bs = {promesse: null, l: null, par: null, varie: null, notes: [], idf: [], fam: [], date: '', maisons: [], mk: []};
const BS_FAM = Object.keys(FAMILLES);
function bsLire() {
  return bs.promesse || (bs.promesse = fetch('catalogue/parfums.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
    bs.notes = d.notes; bs.maisons = d.maisons; bs.date = d.date; bs.fam = d.notes.map(k => BS_FAM.indexOf(NOTES[k]?.f)); bs.par = new Map(); bs.varie = new Map();
    const df = new Array(d.notes.length).fill(0), nb = {n: 0};
    bs.l = d.l.split('\n').map((x, i) => {
      const [name, m, c, src, px, av, cle] = x.split('\t'), et = c ? c.split('.').map(s => { const l = []; for (let j = 0; j < s.length; j += 2) l.push(parseInt(s.slice(j, j + 2), 36)); return l; }) : null, p = px ? px.split(',').map(Number) : null, a = av ? av.split(',').map(Number) : null;
      if (et) { nb.n++; for (const y of new Set(et.flat())) df[y]++; }
      const o = {i, name, house: d.maisons[parseInt(m, 36)], m: parseInt(m, 36), et, src: +src || 0, px: p && {ml: p[0], bas: p[1], haut: p[2]}, av: a && {moy: a[0] / 100, n: a[1]}};
      if (cle?.[0] === '#') { const k = mots(name.replace(/ pour (homme|femme)$/, '')).sort().join(' ') + cle; bs.varie.set(k, [...(bs.varie.get(k) || []), o]); }
      else { const k = cle || mots(name).sort().join(' '), l = bs.par.get(k); l ? l.push(o) : bs.par.set(k, [o]); }
      return o;
    });
    bs.idf = df.map(n => Math.log(1 + nb.n / (1 + n)));
    return bs.l;
  }).catch(() => { bs.promesse = null; throw new Error('La base de parfums ne s’est pas chargée, vérifie ta connexion'); }));
}
const bsMaison = o => bs.mk[o.m] || (bs.mk[o.m] = ctMaison(o.house));
async function bsTrouver(p) {
  await bsLire();
  const k = ctNom(p.name, p.house), m = ctMaison(p.house), t = plat(p.name), g = /\b(homme|man|men|uomo)\b/.test(t) ? '#h' : /\b(femme|woman|women|donna)\b/.test(t) ? '#f' : '', bon = o => bsMaison(o).some(x => m.includes(x));
  return (g && bs.varie.get(k + g)?.find(bon)) || (bs.par.get(k) || []).find(bon) || null;
}
const bsNotes = (o, i) => (o.et?.[i] || []).map(x => bs.notes[x]);
const bsFiche = o => ({name: o.name, house: o.house, year: '', perfumer: '', conc: '', family: '', top: bsNotes(o, 0), heart: bsNotes(o, 1), base: bsNotes(o, 2), notes: bsNotes(o, 3), words: [], seasons: [], hours: [], page: '', src: 'catalogue', sources: []});
/* la base vérifiée d'abord ; quand elle ne donne que trois ou quatre notes, on prend la pyramide complète si plusieurs boutiques la confirment */
async function bsPortrait(name, house) {
  let p = null, err = null; try { p = await portrait(name, house); } catch (e) { err = e; }
  const o = await bsTrouver({name, house}).catch(() => null);
  if (!p) { if (o?.et) return bsFiche(o); if (err && !o) throw err; return null; }
  if (o?.et && o.src >= 3) { const f = bsFiche(o), a = toutes(p).length, b = toutes(f).length; if (a <= 6 && b > a * 1.5 && enCommun(p, f).length >= Math.min(a, 6) / 2) return {...p, top: f.top, heart: f.heart, base: f.base, notes: f.notes, src: 'catalogue'}; }
  return p;
}

/* ---------- saisons et moments, déduits des notes quand personne ne les donne ---------- */
const BS_CHAUD = {gourmand: 1, ambre: 1, oud: 1.1, cuirfume: 1, epice: .7, bois: .25, poudre: .1, fleurblanche: -.15, floral: -.25, musc: -.2, fruite: -.45, vert: -.7, agrumes: -1.1, marin: -1.2};
const bsChaleur = F => Object.entries(F).reduce((s, [f, x]) => s + x * BS_CHAUD[f], 0);
const bsSaisonsDe = c => c > .42 ? ['autumn', 'winter'] : c > .12 ? ['autumn', 'winter', 'spring'] : c > -.2 ? ['spring', 'summer', 'autumn'] : ['spring', 'summer'];
const saisonsDe = p => p.seasons?.length ? p.seasons : Object.keys(familles(p)).length ? bsSaisonsDe(bsChaleur(familles(p))) : [];

/* ---------- ressemblance rapide dans toute la base ---------- */
const BS_ETAGE = [.8, 1.1, 1.3, 1];
function bsVecteur(et) { // notes pondérées par leur rareté, et familles
  const v = new Map(), f = new Float64Array(14); let n = 0, g = 0;
  et.forEach((l, i) => { for (const x of l) { const w = BS_ETAGE[i] * bs.idf[x]; if (w > (v.get(x) || 0)) v.set(x, w); if (bs.fam[x] >= 0) f[bs.fam[x]] += BS_ETAGE[i] * (BANALES[bs.notes[x]] || 1); } });
  for (const w of v.values()) n += w * w; for (const w of f) g += w * w;
  return {v, f, n: Math.sqrt(n), g: Math.sqrt(g)};
}
const bsV = o => o.v || (o.v = bsVecteur(o.et));
const bsDe = p => { const ix = bs.ix || (bs.ix = new Map(bs.notes.map((k, i) => [k, i]))), e = l => (l || []).map(canon).filter(k => ix.has(k)).map(k => ix.get(k)); return bsVecteur([e(p.top), e(p.heart), e(p.base), e(p.notes)]); };
function bsCos(a, b) {
  let s = 0, t = 0; const [x, y] = a.v.size < b.v.size ? [a.v, b.v] : [b.v, a.v];
  for (const [k, w] of x) { const z = y.get(k); if (z) s += w * z; } for (let i = 0; i < 14; i++) t += a.f[i] * b.f[i];
  return .68 * (a.n && b.n ? s / a.n / b.n : 0) + .32 * (a.g && b.g ? t / a.g / b.g : 0);
}
const bsCl = px => px ? px.bas / px.ml ** .85 : null; // un petit flacon coûte toujours plus au millilitre
/* une moyenne de 5 sur 2 avis ne vaut pas 4,7 sur 200 : on la rapproche de la moyenne générale */
const bsCote = av => av ? (av.moy * av.n + 4.5 * 12) / (av.n + 12) : 4.4;
async function bsSemblables(p, {moinsCher = false, n = 5, sauf = new Set()} = {}) {
  await bsLire(); const cible = bsDe(p); if (cible.v.size < 3) return [];
  const moi = await bsTrouver(p), px = moi?.px || await ctPrix(p).then(r => r?.ml ? r : null).catch(() => null), cout = bsCl(px), maison = ctMaison(p.house), nom = new Set(ctNom(p.name, p.house).split(' '));
  if (moinsCher && (!cout || cout / bsCl({ml: 100, bas: 1}) < 45)) return [];
  const l = [];
  for (const o of bs.l) {
    if (!o.et || o === moi) continue; const v = bsV(o); if (v.v.size < 4) continue;
    if (moinsCher && (!o.px || bsCl(o.px) > cout * .5)) continue;
    const s = bsCos(cible, v); if (s < (moinsCher ? .5 : .52)) continue;
    if (bsMaison(o).some(x => maison.includes(x)) && (moinsCher || mots(o.name).some(x => x.length > 2 && nom.has(x)))) continue;
    if (sauf.has(cleParfum(o))) continue;
    l.push({o, s, pts: s + (bsCote(o.av) - 4.5) * .12 + Math.min(.03, Math.log10(1 + (o.av?.n || 0)) * .012) + Math.min(.03, o.src * .006) + (moinsCher ? .12 * (.5 - bsCl(o.px) / cout) : 0), px, gain: moinsCher ? Math.round(100 - 100 * bsCl(o.px) / cout) : 0});
  }
  l.sort((a, b) => b.pts - a.pts); const out = [], vus = {};
  for (const x of l) { const h = x.o.m; if ((vus[h] || 0) >= 2 || out.some(y => cleParfum(y.o) === cleParfum(x.o))) continue; vus[h] = (vus[h] || 0) + 1; out.push(x); if (out.length >= n) break; }
  return out;
}
const bsMot = s => s >= .8 ? 'Notes presque identiques' : s >= .66 ? 'Notes très proches' : 'Même esprit';
const bsCommunes = (p, o, n = 3) => { const s = new Set(toutes(p).map(canon)); return [...new Set(o.et.flat())].filter(x => s.has(bs.notes[x])).sort((a, b) => bs.idf[b] - bs.idf[a]).slice(0, n).map(x => bas(nomNote(bs.notes[x]))); };

/* ---------- avis ---------- */
const bsEtoiles = av => `<span class="etoiles"><i aria-hidden="true">★</i> ${av.moy.toLocaleString('fr-FR', {minimumFractionDigits: 1, maximumFractionDigits: 1})}<span class="ac-cache"> sur 5</span></span>`;
const bsCompte = n => `${n} avis`;
/* ce que les gens en disent : le Nez cherche sur le web et résume, avec ses sources */
const bsAv = {};
async function bsAvisWeb(p) {
  return enCache('avis2:' + cleParfum(p), 60 * JOUR, async () => {
    const forme = `Résume avec tes propres mots, sans citer personne ni inventer d'avis. Mets "" ou [] quand tu ne sais pas. Si les avis se contredisent, dis-le. Réponds uniquement avec ce JSON : {"trouve":true,"resume":"40 mots maximum","tenue":"faible|moyenne|bonne|très bonne|","sillage":"discret|modéré|fort|très fort|","saisons":["spring|summer|autumn|winter"],"moments":["day|evening|night"],"aime":["3 au maximum, 8 mots chacun"],"reproche":["3 au maximum, 8 mots chacun"],"rappelle":[{"nom":"","maison":"","pourquoi":"10 mots maximum"}]}`;
    let r = null; const bloque = +(poMemoire.lire('sg_sansweb') || 0) > now();
    /* la recherche de Google est réservée aux clés payantes : si elle refuse, on n'insiste pas pendant une semaine */
    if (!bloque) try { r = await gemini(dire(`Cherche sur le web ce que les gens qui ont porté le parfum « ${p.name} » de ${p.house} en disent : forums, communautés de passionnés, blogs, vidéos, avis d'acheteurs. N'écris que ce que les pages trouvées disent. ${forme}`), {systeme: NEZ, web: 'seul', temperature: .1}); if (!r.web) r = null; } catch (e) { if (/Clé|Réseau/.test(e.message)) throw e; poMemoire.ecrire('sg_sansweb', now() + 7 * JOUR); }
    const memoire = !r;
    if (memoire) r = await gemini(dire(`Quelle est la réputation du parfum « ${p.name} » de ${p.house} chez les passionnés de parfum ? Tu n'as pas accès au web : appuie-toi uniquement sur ce que tu sais vraiment de ce parfum précis. S'il t'est inconnu ou si tu risques de le confondre avec un autre, réponds {"trouve":false}. ${forme}`), {systeme: NEZ, temperature: .1, modeles: ['gemini-3.5-flash', ...MODELES]});
    const {v, sources} = r; if (!v || v.trouve === false) return {vide: 1};
    const t = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', l = x => (Array.isArray(x) ? x : []).map(y => t(y, 90)).filter(Boolean).slice(0, 3);
    return {memoire, resume: t(v.resume, 400), tenue: t(v.tenue, 20), sillage: t(v.sillage, 20), saisons: tab(v.saisons).filter(x => SAISONS[x]), moments: tab(v.moments).filter(x => MOMENTS[x]), aime: l(v.aime), reproche: l(v.reproche), rappelle: (Array.isArray(v.rappelle) ? v.rappelle : []).filter(x => x?.nom).slice(0, 3).map(x => ({name: t(x.nom, 80), house: t(x.maison, 60), pq: t(x.pourquoi, 90)})), sources: memoire ? [] : sources.slice(0, 5)};
  });
}
const bsFragrantica = p => 'https://www.google.com/search?q=' + encodeURIComponent('fragrantica ' + p.name + ' ' + p.house);
function bsAvisHTML(p) {
  const r = bsAv[cleParfum(p)], lien = `<a href="${esc(bsFragrantica(p))}" target="_blank" rel="noopener">Sa page Fragrantica</a>`;
  if (r?.charge) return '<p class="charge">Le Nez se renseigne sur sa réputation…</p>';
  if (r?.err) return `<p class="err">${esc(r.err)}</p><div class="rang"><button class="b" data-a="bs-avis">Réessayer</button></div><p class="bout">${lien}</p>`;
  if (!r) return `<p class="def">Le Nez te résume sa réputation : tenue, puissance, ce qui plaît, ce qui déplaît.</p><button class="b" data-a="bs-avis">Voir sa réputation</button><p class="bout">${lien}</p>`;
  if (r.vide) return `<p>Le Nez ne connaît pas assez ce parfum pour en parler sans inventer.</p><p class="bout">${lien}</p>`;
  const f = (t, x) => x ? `<div><dt>${t}</dt><dd>${esc(x)}</dd></div>` : '', quand = [...r.saisons.map(s => SAISONS[s]), ...r.moments.map(m => MOMENTS[m])].map((x, i) => i ? bas(x) : x).join(', ');
  return `${r.resume ? `<p>${esc(r.resume)}</p>` : ''}<dl class="bs-faits">${f('Tenue', r.tenue && poMaj(r.tenue))}${f('Puissance', r.sillage && poMaj(r.sillage))}${f('Quand', quand)}${f('On aime', liste(r.aime))}${f('On reproche', liste(r.reproche))}</dl>
    ${r.rappelle.length ? `<h3>On le compare à</h3><ul class="lignes">${r.rappelle.map(x => ligneHTML(x, esc(x.pq))).join('')}</ul>` : ''}
    <p class="prov">${r.memoire ? 'Ce que l’IA sait de sa réputation, de mémoire, sans avoir lu d’avis : à prendre comme une indication' : `Résumé fait par l’IA à partir de pages trouvées sur le web${r.sources.length ? ' : ' + r.sources.map(s => `<a href="${url(s.u)}" target="_blank" rel="noopener">${esc(s.l)}</a>`).join(', ') : ''}`}. Pour lire les vrais avis : ${lien.replace('Sa page', 'sa page')}.</p>`;
}
const bsPeindreAvis = p => { const z = $('#favis'); if (z && ouverte === p) { z.innerHTML = bsAvisHTML(p); guetter(z); } };

/* ---------- dans la fiche ---------- */
async function bsApresFiche(p) {
  const ici = () => ouverte === p && $('#fproches');
  idb.get('c:avis2:' + cleParfum(p)).then(c => { if (c?.v && !bsAv[cleParfum(p)]) { bsAv[cleParfum(p)] = c.v; bsPeindreAvis(p); } }).catch(() => {});
  try {
    /* un dupe étiqueté du nom de l'original n'a pas les avis de l'original */
    if (!jumeau(p)) { const o = await bsTrouver(p), z = $('#fcote'); if (z && ouverte === p && o?.av && o.av.n >= 2) z.innerHTML = `${bsEtoiles(o.av)} <span>${o.av.n} avis d’acheteurs</span>`; }
    const cible = p.kind === 'dupe' && p.ref?.name && !jumeau(p) ? p.ref : p, ref = await bsTrouver(cible).catch(() => null);
    /* la liste la plus complète donne les meilleurs rapprochements */
    const cp = ref?.et && ref.src >= 2 && new Set(ref.et.flat()).size > toutes(cible).length ? bsFiche(ref) : cible === p ? p : await bsPortrait(cible.name, cible.house).catch(() => null) || p;
    const cites = new Set([p, cible, ...dupesDe(p), ...dupesDe(cible), ...originauxDe(p)].map(cleParfum));
    const eco = await bsSemblables(cp, {moinsCher: true, n: 5, sauf: cites}); for (const x of eco) cites.add(cleParfum(x.o));
    const autres = await bsSemblables(cp, {n: eco.length ? 3 : 5, sauf: cites}); if (!ici()) return;
    const ligne = x => { const c = bsCommunes(cp, x.o); return ligneHTML(x.o, `${x.gain ? `<b class="gain">${x.gain} % moins cher</b> · ` : ''}${bsMot(x.s)}${c.length ? '\u00a0: ' + esc(liste(c)) : ''}`); };
    ici().innerHTML = `${eco.length ? `<h3>${dupesDe(cible).length ? 'D’autres pistes moins chères' : 'Moins cher, dans le même esprit'}</h3><ul class="lignes">${eco.map(ligne).join('')}</ul>` : ''}${autres.length ? `<h3>Dans le même esprit</h3><ul class="lignes">${autres.map(ligne).join('')}</ul>` : ''}${eco.length || autres.length ? '<p class="prov">Comparés d’après leurs notes publiées, départagés par les avis. Deux parfums aux mêmes notes peuvent sentir différemment : sens avant d’acheter.</p>' : ''}`;
    guetter(ici());
  } catch {}
}

/* ---------- explorer la base ---------- */
const BS_BUDGETS = {30: 'Moins de 30 €', 60: 'Moins de 60 €', 100: 'Moins de 100 €', 200: 'Moins de 200 €'}, BS_TRIS = {gout: 'Mes goûts d’abord', avis: 'Mieux notés', prix: 'Moins chers', connu: 'Plus répandus'};
const bsUi = {fam: '', saison: '', note: '', max: '', tri: 'gout', n: 12, l: null, cle: ''};
const bsActif = () => !!(bsUi.fam || bsUi.saison || bsUi.note || bsUi.max);
function bsGout(prof) { // le profil, dans le même espace que la base
  const ix = bs.ix || (bs.ix = new Map(bs.notes.map((k, i) => [k, i]))), v = new Map(), f = new Float64Array(14); let n = 0, g = 0;
  for (const [k, w] of prof.notes.filter(x => x[1] > 0).slice(0, 25)) if (ix.has(k)) { const y = w * Math.sqrt(bs.idf[ix.get(k)]); v.set(ix.get(k), y); n += y * y; }
  for (const [k, w] of prof.familles) { f[BS_FAM.indexOf(k)] = w; g += w * w; }
  return {v, f, n: Math.sqrt(n), g: Math.sqrt(g)};
}
async function bsExplorer(u = bsUi) {
  await bsLire(); const {fam, saison, note, max, tri} = {...u}, prof = monProfil(), G = bsGout(prof), jx = bs.notes.indexOf(note), fx = BS_FAM.indexOf(fam), refus = new Set(prof.refus.map(k => bs.notes.indexOf(k))), l = [];
  for (const o of bs.l) {
    if (!o.et) continue; const v = bsV(o); if (v.v.size < 3) continue;
    if (note && !v.v.has(jx)) continue; if (max && !(o.px && o.px.bas <= +max)) continue;
    let t = 0; for (const x of v.f) t += x; if (!t) continue;
    if (fam && v.f[fx] / t < .28) continue;
    if (saison && !bsSaisonsDe(BS_FAM.reduce((s, k, i) => s + v.f[i] / t * BS_CHAUD[k], 0)).includes(saison)) continue;
    if ([...v.v.keys()].some(k => refus.has(k))) continue;
    const s = bsCos(G, v);
    l.push({o, s, pts: tri === 'avis' ? bsCote(o.av) + Math.min(.1, (o.av?.n || 0) / 2000) : tri === 'prix' ? (o.px ? -bsCl(o.px) : -1e9) : tri === 'connu' ? -o.i : s + (bsCote(o.av) - 4.5) * .15 + (o.px ? .02 : 0) + Math.min(.05, o.src * .01)});
  }
  return l.sort((a, b) => b.pts - a.pts);
}
const bsPar = async u => (await bsExplorer({tri: 'gout', ...u})).slice(0, 15).map(x => x.o);
const bsNotesTexte = o => { const l = [...new Set(o.et.flat())].sort((a, b) => bs.idf[b] * (BANALES[bs.notes[b]] || 1) - bs.idf[a] * (BANALES[bs.notes[a]] || 1)); return liste([...new Set([bsUi.note, ...[...new Set([...(o.et[1] || []), ...(o.et[2] || []), ...(o.et[0] || []), ...(o.et[3] || [])])].filter(x => l.indexOf(x) < 6).map(x => bs.notes[x])])].filter(k => k && NOTES[k]).slice(0, 4).map(k => bas(nomNote(k)))); };
function bsListe() {
  if (!bsActif()) return '';
  if (!bsUi.l) return '<p class="charge">Je cherche dans la base…</p>';
  if (bsUi.l.err) return `<p class="err">${esc(bsUi.l.err)}</p>`;
  if (!bsUi.l.length) return '<p class="note-vide">Rien avec tous ces choix à la fois. Enlève-en un.</p>';
  return `<p class="def bs-nb">${bsUi.l.length.toLocaleString('fr-FR')} parfum${bsUi.l.length > 1 ? 's' : ''}</p><ul class="lignes">${bsUi.l.slice(0, bsUi.n).map(x => ligneHTML(x.o, esc(poMaj(bsNotesTexte(x.o))))).join('')}</ul>${bsUi.l.length > bsUi.n ? '<button class="b large tout" data-a="bs-plus">Voir plus</button>' : ''}`;
}
function bsLancer() {
  if (!bsActif()) { bsUi.l = null; return; }
  const cle = [bsUi.fam, bsUi.saison, bsUi.note, bsUi.max, bsUi.tri, etat.updatedAt].join('|'); if (cle === bsUi.cle && bsUi.l) return;
  bsUi.cle = cle; bsUi.l = null;
  setTimeout(() => bsExplorer().then(l => l, e => ({err: e.message})).then(l => { if (bsUi.cle !== cle) return; bsUi.l = l; const z = $('#bs-res'); if (z) { z.innerHTML = bsListe(); guetter(z); } }), 20);
}
/* les notes les plus courantes, plus celles qu'on possède */
const BS_COURANTES = ['vanilla', 'coconut', 'caramel', 'praline', 'coffee', 'cocoa', 'honey', 'almond', 'cherry', 'raspberry', 'strawberry', 'mango', 'peach', 'pineapple', 'apple', 'fig', 'orange blossom', 'jasmine', 'rose', 'tuberose', 'iris', 'lavender', 'bergamot', 'grapefruit', 'mint', 'tea', 'sea notes', 'cinnamon', 'cardamom', 'saffron', 'ginger', 'tobacco', 'leather', 'incense', 'sandalwood', 'cedarwood', 'vetiver', 'patchouli', 'oud', 'tonka bean', 'white musk', 'musk', 'amber', 'dates', 'rum', 'pistachio', 'milk'];
function bsBloc() {
  bsLancer();
  const s = (k, vide, o, nom) => `<label><span class="ac-cache">${nom}</span><select data-c="bs-${k}">${vide ? `<option value="">${vide}</option>` : ''}${o.map(([v, t]) => `<option value="${esc(v)}"${String(bsUi[k]) === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const notes = [...new Set([...BS_COURANTES, ...collection().flatMap(p => toutes(p).map(canon)), bsUi.note])].filter(k => NOTES[k]).map(k => [k, nomNote(k)]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  return `<section class="bs-exp"><h2>Explorer 26 000 parfums</h2><div class="bs-choix">${s('fam', 'Ambiance', BS_FAM.map(k => [k, FAMILLES[k].n]), 'Ambiance')}${s('saison', 'Saison', Object.entries(SAISONS), 'Saison')}${s('note', 'Note', notes, 'Note')}${s('max', 'Prix', Object.entries(BS_BUDGETS), 'Budget')}${bsActif() ? s('tri', '', Object.entries(BS_TRIS), 'Classement') : ''}${bsActif() ? '<button class="lien" data-a="bs-raz">Tout effacer</button>' : ''}</div><div id="bs-res" aria-live="polite">${bsListe()}</div></section>`;
}
/* recherche par nom dans toute la base : tous les mots doivent y être, au moins par leur début */
async function bsChercher(q, n = 25) {
  await bsLire(); const m = mots(q).flatMap(x => CT_MARQUES[x] ? mots(CT_MARQUES[x]) : [x]).filter((x, i, l) => x.length > 1 || l.length === 1 || /\d/.test(x)); if (!m.length) return [];
  const out = [];
  for (const o of bs.l) { const t = o.t || (o.t = ' ' + mots(o.name + ' ' + o.house).join(' ')); if (m.every(x => t.includes(' ' + x))) out.push([mots(o.name).filter(x => !m.some(y => x.startsWith(y))).length, o]); }
  return out.sort((a, b) => a[0] - b[0] || a[1].i - b[1].i).slice(0, n).map(x => x[1]);
}
for (const k of ['fam', 'saison', 'note', 'max', 'tri']) CHAMPS['bs-' + k] = t => { bsUi[k] = t.value; bsUi.n = 12; if (!bsActif()) bsUi.tri = 'gout'; rendre(); $(`[data-c="bs-${k}"]`)?.focus({preventScroll: true}); };
Object.assign(A, {
  'bs-avis': async () => { const p = ouverte; if (!p) return; if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); } const k = cleParfum(p); bsAv[k] = {charge: 1}; bsPeindreAvis(p); try { bsAv[k] = await bsAvisWeb(p); } catch (e) { bsAv[k] = {err: e.message}; } bsPeindreAvis(p); if (bsAv[k].err) delete bsAv[k]; },
  'bs-plus': () => { bsUi.n += 20; const z = $('#bs-res'); z.innerHTML = bsListe(); guetter(z); },
  'bs-affiner': b => { Object.assign(bsUi, {fam: '', saison: '', note: '', max: '', tri: 'gout', n: 12, l: null}, {[b.dataset.k]: b.dataset.v}); ui.res = null; ui.q = ''; rendre(); $('.bs-exp')?.scrollIntoView({block: 'start'}); },
  'bs-raz': () => { Object.assign(bsUi, {fam: '', saison: '', note: '', max: '', tri: 'gout', n: 12, l: null}); rendre(); }
});
APRES.fiche.push(bsApresFiche);
