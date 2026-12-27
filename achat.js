/* Achat : les doutes devant un rayon ou un site. « Je l'achète ? », comparer deux parfums, suivre un essai sur peau, prix des envies.
   Tout est calculé sur l'appareil, sauf l'avis du Nez (Gemini) et la lecture des prix, lancés à la main. */
'use strict';

const acUi = {nez: {}, prix: {}, prixLus: new Set(), enPrix: null, bilan: '', ouvert: null, q: '', jeton: 0};
const acSaison = {spring: 'le printemps', summer: 'l’été', autumn: 'l’automne', winter: 'l’hiver'};
const acEn = {spring: 'au printemps', summer: 'en été', autumn: 'en automne', winter: 'en hiver'};
const acOcc = {rendezvous: 'un rendez-vous', amis: 'une soirée entre amis', bureau: 'le bureau ou les cours', famille: 'un dîner en famille', tranquille: 'une journée tranquille', entretien: 'un entretien', ceremonie: 'un mariage', voyage: 'les transports'};
const acRien = {fruite: ['rien de fruité', 'rien d’aussi fruité'], vert: ['rien de vert', 'rien d’aussi vert'], floral: ['rien de floral', 'rien d’aussi floral'], fleurblanche: ['rien aux fleurs blanches', 'rien d’aussi riche en fleurs blanches'], poudre: ['rien de poudré', 'rien d’aussi poudré'], epice: ['rien d’épicé', 'rien d’aussi épicé'], bois: ['rien de boisé', 'rien d’aussi boisé'], cuirfume: ['rien de cuiré ni de fumé', 'rien d’aussi cuiré ou fumé'], ambre: ['rien d’ambré', 'rien d’aussi ambré'], gourmand: ['rien de gourmand', 'rien d’aussi gourmand'], musc: ['rien de musqué', 'rien d’aussi musqué'], oud: ['rien avec de l’oud', 'rien d’aussi marqué par l’oud']};
const acNotes = (l, n = 4) => liste(l.slice(0, n).map(k => bas(nomNote(k))));
const acSu = p => toutes(p).length > 0;

/* ---------- ce que deux parfums ont à voir ---------- */
/* Seuils réglés sur la vraie collection : ses flacons les plus voisins, pourtant bien distincts, montent à 55.
   Un fond banal (bois, ambre) suffit à dépasser 60 : un même style demande la même famille dominante ou trois notes marquantes communes. */
const AC_STYLE = 45, AC_DOUBLON = 58, AC_JUMEAU = 75;
const acMarquantes = (a, b) => enCommun(a, b).filter(k => !BANALES[k]);
function acLien(a, b) {
  const r = ressemblance(a, b);
  if (r == null) return '';
  const m = acMarquantes(a, b).length;
  return r >= AC_JUMEAU || (r >= AC_DOUBLON && m >= 3) ? 'doublon' : r >= AC_STYLE && (m >= 3 || (m && famille(a) === famille(b))) ? 'style' : '';
}
const acOriginaux = p => [...(p.kind === 'dupe' && p.ref?.name ? [p.ref] : []), ...originauxDe(p)];
const acEstDupeDe = (d, o) => o.kind !== 'dupe' && d !== o && acOriginaux(d).some(x => memeParfum(x, o));

/* ---------- ce qui manque sur l'étagère ---------- */
const acFrais = f => (f.agrumes || 0) + (f.marin || 0) + (f.vert || 0) / 2;
const acScoreOcc = (f, o) => Object.entries(f).reduce((s, [k, x]) => s + x * OCCASIONS[o].poids[k], 0);
function acManques(p) {
  const f = familles(p), pleins = collection().filter(x => x.level !== 0), lus = pleins.filter(acSu), fl = lus.map(familles), out = [];
  if (!pleins.length) return out;
  const reserve = lus.length < pleins.length ? ', parmi les flacons dont je connais les notes' : '';
  const ajoute = (type, court, raison) => out.push({type, utile: type !== 'famille' || /frais/.test(court), court: reserve && type !== 'saison' ? 'il apporte autre chose que ce que je connais chez toi' : 'tu n’as ' + court, raison});
  if (lus.length) {
    const max = g => Math.max(...fl.map(g)), k = famille(p), x = f[k] || 0;
    if (acFrais(f) >= .4 && max(acFrais) < .2) ajoute('famille', max(acFrais) < .12 ? 'rien de frais' : 'rien d’aussi frais', `Du frais (agrumes, mer ou herbes) : aucun de tes flacons n’en a autant${reserve}.`);
    else if (x >= .3 && acRien[k] && max(g => g[k] || 0) < .2) ajoute('famille', acRien[k][max(g => g[k] || 0) < .06 ? 0 : 1], `Ses notes ${ADJ[k]} : aucun de tes flacons n’en a autant${reserve}.`);
  }
  const n = s => pleins.filter(q => (q.seasons || []).includes(s)).length, /* « été » sur une fiche ne suffit pas : un parfum lourd n'y sera pas à l'aise */ s = [...(p.seasons || [])].filter(y => acSaison[y] && (y !== 'summer' || apLeger(p))).sort((a, b) => n(a) - n(b))[0];
  if (s && pleins.every(q => q.seasons?.length) && (!n(s) || (pleins.length >= 5 && n(s) / pleins.length <= .25))) {
    const c = n(s) ? `que ${n(s)} parfum${n(s) > 1 ? 's' : ''}` : 'rien';
    ajoute('saison', `${c} pour ${acSaison[s]}`, `Il se porte ${acEn[s]}, et tu n’as ${c} pour cette saison.`);
  }
  if (lus.length) {
    const o = Object.keys(acOcc).filter(o => acScoreOcc(f, o) >= 1.8 && Math.max(...fl.map(g => acScoreOcc(g, o))) < 1).sort((a, b) => acScoreOcc(f, b) - acScoreOcc(f, a))[0];
    if (o) ajoute('occasion', `pas grand-chose pour ${acOcc[o]}`, `Il conviendrait pour ${acOcc[o]}, ce que tes flacons couvrent mal${reserve}.`);
  }
  return out;
}

const acFrere = p => collection().find(x => !memeParfum(x, p) && acOriginaux(x).some(o => acOriginaux(p).some(q => memeParfum(o, q))));

/* ---------- « Je l'achète ? » ---------- */
/* renvoie {titre, raisons: [[signe, texte]], base, voir: parfum à comparer} ou null ; les textes ne sont pas encore échappés */
function acVerdict(p) {
  const col = collection().filter(x => x !== p); if (!col.length) return null;
  const vivants = x => x.level === 0 ? 1 : 0, tri = [...col].sort((a, b) => vivants(a) - vivants(b)), fini = x => x?.level === 0;
  const R = [], plus = t => R.push(['+', t]), moins = t => R.push(['-', t]), sans = t => R.push(['=', t]);
  const meme = tri.find(x => memeParfum(x, p)), dupe = tri.find(x => x !== meme && acEstDupeDe(x, p)), original = tri.find(x => x !== meme && acEstDupeDe(p, x));
  const mesO = acOriginaux(p), frere = tri.find(x => x !== meme && x !== original && acOriginaux(x).some(o => mesO.some(q => memeParfum(o, q))));
  const tDupe = (d, o) => DUPES.find(x => memeParfum(enPaire(x.d), d) && memeParfum(enPaire(x.o), o))?.t;
  const cher = p.kind === 'dupe' ? null : dupesDe(p)[0];
  const e = p.essai, fait = e && e.a240 != null, note = col.some(x => x.rating);
  const goutes = Object.values(etat.gouts).some(v => v > 0), base = note ? '' : `Tu n’as encore noté aucun flacon : je me base sur ceux que tu possèdes${goutes ? ' et sur les notes que tu as aimées' : ''}.`;
  /* s'inspirer du même original ne suffit pas à sentir pareil */
  const loin = x => x && (ressemblance(p, x) ?? 100) < AC_STYLE;
  let titre = '', voir = null;

  /* sans composition, on ne garde que les faits connus */
  const lisible = col.some(acSu);
  if (!acSu(p) || !lisible) {
    if (meme) sans(meme.kind === 'dupe' && p.kind !== 'dupe' ? 'Tu as déjà un dupe qui porte ce nom.' : 'Tu as déjà un flacon de ce nom, vérifie la concentration.');
    if (dupe) sans(`Tu as déjà un parfum qui s’en inspire : ${dupe.name}.`); if (original) sans(`Tu as déjà l’original dont il s’inspire : ${original.name}.`);
    if (frere) sans(`Tu as déjà un parfum inspiré du même original : ${frere.name}.`);
    if (cher && !dupe) sans(`Il existe une version moins chère : ${cher.name}, ${cher.house}.`);
    if (!R.length) sans(`Sans ${lisible ? 'ses' : 'leurs'} notes, je ne sais pas s’il fait doublon ni s’il irait avec tes goûts.`);
    if (fait) R.unshift([e.a240 >= 2 ? '+' : '-', acFin(e)]);
    return {titre: `Je ne peux pas juger : ${acSu(p) ? 'je ne connais les notes d’aucun de tes flacons' : 'sa composition est inconnue'}`, raisons: R.slice(0, 4), base: '', voir: null};
  }

  const prof = monProfil(), aff = affinite(p, prof), f = familles(p), top = famille(p);
  const proches = tri.map(x => ({x, l: acLien(p, x), r: ressemblance(p, x) || 0})).filter(o => o.l).sort((a, b) => b.r - a.r);
  const doublon = proches.find(o => o.l === 'doublon')?.x, style = proches[0]?.x;
  const notes = [...new Set(toutes(p).map(canon))], refus = notes.filter(k => etat.gouts[k] < 0), aimees = notes.filter(k => etat.gouts[k] > 0);
  /* une nouveauté faite de notes refusées n'est pas un atout */
  const manques = acManques(p).filter(m => !refus.length || m.type !== 'famille'), majeur = manques.find(m => m.type === 'famille') || manques.find(m => m.type === 'saison' && (p.seasons || []).length <= 2);

  /* la phrase */
  if (fait && e.a240 < 2) titre = 'Laisse-le : tu l’as essayé, et la fin ne t’a pas plu';
  else if (refus.length > 1) titre = 'A priori pas pour toi : il a plusieurs notes que tu n’aimes pas';
  else if (meme) { titre = meme.kind === 'dupe' && p.kind !== 'dupe' ? 'Tu as déjà un dupe de ce parfum' : 'Tu as déjà ce parfum'; voir = meme; }
  else if (dupe) { titre = loin(dupe) ? `Tu as un parfum qui s’en inspire, mais assez différent : ${dupe.name}` : `Tu as déjà ${fini(dupe) ? 'fini ' : ''}un dupe de ce parfum : ${dupe.name}`; voir = dupe; }
  else if (original) { titre = `Tu ${fini(original) ? 'as fini' : 'as déjà'} l’original : ${original.name}`; voir = original; }
  else if (doublon) { titre = fini(doublon) ? `Il peut remplacer ${doublon.name}, que tu as fini` : `Tu as déjà presque le même : ${doublon.name}`; voir = doublon; }
  else if (frere) { titre = loin(frere) ? `Tu as un parfum inspiré du même original, mais assez différent : ${frere.name}` : `Tu as déjà un parfum du même modèle : ${frere.name}`; voir = frere; }
  else if (refus.length) titre = `Essaie-le d’abord : il contient une note que tu n’aimes pas`;
  else if (cher) { titre = `${aff >= 55 ? 'Dans ton style' : aff < 28 ? 'Loin de tes habitudes' : majeur?.utile ? poMaj(majeur.court) : 'Un peu différent de tes parfums'} : essaie d’abord la version moins chère, ${cher.name}`; voir = {name: cher.name, house: cher.house}; }
  else if (majeur && (fait || aff >= (majeur.utile ? 30 : AC_STYLE))) titre = `Bon ajout : ${majeur.court}`;
  else if (majeur?.utile && aff < 28) titre = `Essaie-le d’abord : ${majeur.court}, mais il est loin de tes habitudes`;
  else if (style && !fini(style)) { titre = fait ? `Il te plaît, mais tu as déjà ce style avec ${style.name}` : `Pas urgent : tu as déjà ce style avec ${style.name}`; voir = style; }
  else if (fait) titre = 'Bon ajout : il t’a plu jusqu’au bout sur ta peau';
  else if (aff >= 55) titre = 'Bon ajout : il est dans ton style, sans faire doublon';
  else titre = aff < 28 ? 'Essaie-le d’abord : il est loin de tes habitudes' : 'Essaie-le d’abord : il change un peu de tes parfums';

  /* les raisons, de la plus décisive à la plus générale */
  if (fait) (e.a240 >= 2 ? plus : moins)(acFin(e));
  if (refus.length) moins(`${refus.length > 1 ? 'Notes que tu n’aimes pas' : 'La note que tu n’aimes pas'} : ${acNotes(refus)}.`);
  if (meme) sans(meme.kind === 'dupe' && p.kind !== 'dupe' ? 'Un dupe s’inspire de l’original, ce n’est pas le même parfum : sens les deux côte à côte avant de payer plus.' : 'Vérifie la concentration : eau de toilette et eau de parfum du même nom peuvent sentir un peu différemment.');
  else if (dupe) {
    const t = tDupe(dupe, p);
    if (t) sans(`${dupe.name}, comparé à lui : ${bas(t)}`); else if (enCommun(p, dupe).length) sans(`En commun avec ${dupe.name} : ${acNotes(enCommun(p, dupe))}.`);
    if (loin(dupe)) sans('Leurs notes publiées diffèrent : compare-les sur ta peau avant de payer l’original.');
  } else if (original) { const t = tDupe(p, original); moins(t ? `Lui, face à l’original : ${bas(t)}` : `Il s’inspire ${de(original.name)}, que tu as déjà.`); }
  else if (doublon) {
    moins(`En commun avec ${doublon.name} : ${acNotes(acMarquantes(p, doublon).length ? acMarquantes(p, doublon) : enCommun(p, doublon))}.`);
    const o = frere === doublon && acOriginaux(p).find(o => acOriginaux(doublon).some(q => memeParfum(o, q))); if (o) moins(`Les deux s’inspirent du même parfum : ${o.name}, ${o.house}.`);
  } else if (frere) { const o = mesO.find(o => acOriginaux(frere).some(q => memeParfum(o, q))); moins(`Comme ${frere.name}, il s’inspire ${de(o.name)}, ${o.house}.`); if (loin(frere)) sans('Leurs notes publiées diffèrent : n’attends pas la même odeur.'); }
  if (cher && !dupe && !meme) { const y = possede(cher); sans(`${cher.name}, ${cher.house} : ${bas(cher.t || '')}${y && y.list !== 'col' ? ` Il est déjà dans tes ${y.list === 'env' ? 'envies' : 'essais'}.` : ''}`); }
  const juge = proches.find(o => o.x.rating)?.x, parente = !dupe && !meme && !original && !doublon && !frere ? style : null;
  if (juge && juge === parente); else if (juge?.rating >= 4) plus(`Il ressemble à ${juge.name}, que tu adores.`); else if (juge && juge.rating <= 2) moins(`Il ressemble à ${juge.name}, que tu as mal noté.`);
  if (parente) { const g = parente.rating; (fini(parente) || g >= 4 ? plus : moins)(`${fini(parente) ? 'Il reprend le style de' : 'Il a un air de famille avec'} ${parente.name}${g >= 4 ? ', que tu adores' : g && g <= 2 ? ', que tu as mal noté' : ''} : ${acNotes(enCommun(p, parente))}.`); }
  if (manques[0]) plus(manques[0].raison);
  if (aimees.length) plus(`${aimees.length > 1 ? 'Des notes' : 'Une note'} que tu aimes : ${acNotes(aimees)}.`);
  if (manques[1]) plus(manques[1].raison);
  if (aff < 28) {
    /* ne cite que ce qui diffère : ses familles rares chez toi, et les tiennes qu'il n'a pas */
    const miennes = prof.familles.slice(0, 3).map(x => x[0]), lui = [...new Set([top, ...Object.keys(f)])].slice(0, 2).filter(k => !miennes.includes(k)), moi = miennes.filter(k => !(f[k] >= .1)).slice(0, 2);
    moins(lui.length && moi.length ? `Tes parfums ont surtout des notes ${liste(moi.map(k => ADJ[k]))}, lui des notes ${liste(lui.map(k => ADJ[k]))}.` : 'Ses notes se retrouvent peu dans tes parfums.');
  }
  else if (!proches.length) {
    const lien = x => ressemblance(p, x) || 0, pareils = tri.filter(x => (familles(x)[top] || 0) >= .25 && lien(x) < AC_STYLE).slice(0, 2), voisin = tri.filter(x => lien(x) >= AC_STYLE && enCommun(p, x).length).sort((a, b) => lien(b) - lien(a))[0];
    if (voisin && !meme && voisin !== dupe && voisin !== original && voisin !== frere) sans(`Des notes en commun avec ${voisin.name} (${acNotes(enCommun(p, voisin), 3)}), mais pas le même caractère.`);
    else if (pareils.length && !manques.some(m => m.type === 'famille')) plus(`Il a des notes ${ADJ[top]}, comme ${liste(pareils.map(x => x.name))}, sans ${pareils.length > 1 ? 'leur' : 'lui'} ressembler de près.`);
    else if (!meme && !dupe && !original && !frere) sans('Rien de vraiment proche sur ton étagère.');
  }
  const pleins = col.filter(x => x.level !== 0), dejaVu = (p.seasons || []).filter(s => acSaison[s]);
  if (pleins.length >= 5 && dejaVu.length && dejaVu.length <= 2 && dejaVu.every(s => pleins.filter(x => (x.seasons || []).includes(s)).length >= pleins.length * .6)) moins(`Il se porte ${liste(dejaVu.map(s => acEn[s]))}, et tu as déjà beaucoup de parfums pour ${dejaVu.length > 1 ? 'ces saisons' : 'cette saison'}.`);
  if (/^ia/.test(p.src || '')) sans('Ses notes viennent de l’IA, à vérifier avant de t’y fier.');
  else if (notes.length <= 3 && !fait) sans(`Seulement ${notes.length} note${notes.length > 1 ? 's' : ''} publiée${notes.length > 1 ? 's' : ''} : sens-le avant de décider.`);
  if (R.length < 2) sans('C’est ce que disent ses notes publiées : ta peau aura le dernier mot.');
  return {titre, raisons: R.slice(0, 4), base, voir};
}
function acAvis(p) {
  if (p.list === 'col') return '';
  const v = acVerdict(p); if (!v) return '';
  const mot = {'+': 'Pour : ', '-': 'Contre : ', '=': 'À savoir : '}, signe = {'+': '+', '-': '−', '=': 'i'};
  return `<section class="ac-avis" id="ac-avis" aria-label="Je l'achète ?"><p class="ac-q">Je l’achète ?</p><h3>${esc(v.titre)}</h3>
    <ul class="ac-raisons">${v.raisons.map(([s, t]) => `<li><span class="ac-signe" data-s="${s}" aria-hidden="true">${signe[s]}</span><span><span class="ac-cache">${mot[s]}</span>${esc(t)}</span></li>`).join('')}</ul>
    ${v.base ? `<p class="ac-base">${esc(v.base)}</p>` : ''}
    <div class="rang">${v.voir ? `<button class="b" data-a="ac-choisir" ${acCible(v.voir)}>Comparer avec ${esc(v.voir.name)}</button>` : ''}<button class="b" data-a="ac-nez">L’avis du Nez</button></div>
    <div id="ac-nez" aria-live="polite">${acNezHTML(p)}</div></section>`;
}
const acCible = p => `data-n="${esc(p.name)}" data-h="${esc(p.house)}"${p.id ? ` data-id="${esc(p.id)}"` : ''}`;

/* ---------- l'avis du Nez ---------- */
const acCle = p => p.id || cleParfum(p);
function acNezHTML(p) {
  const r = acUi.nez[acCle(p)]; if (!r) return '';
  if (r.charge) return '<p class="charge">Le Nez regarde ta collection…</p>';
  if (r.err) return `<p class="err">${esc(r.err)}</p>${r.cle ? '<button class="b" data-a="reglages">Ouvrir les réglages</button>' : ''}`;
  const l = (t, a) => a.length ? `<p><b>${t}</b> ${esc(a.join(' ; '))}</p>` : '';
  return `<div class="ac-nez">${texteIA(r.verdict)}${l('Pour :', r.pour)}${l('Contre :', r.contre)}${r.alt ? `<p><b>À sentir aussi :</b></p><ul class="lignes">${ligneHTML(r.alt, esc(r.alt.pq))}</ul>` : ''}<p class="prov">Avis donné par l’IA d’après les notes. Elle peut se tromper.</p></div>`;
}
function acPeindreNez(p) { const z = $('#ac-nez'); if (z && ouverte === p) { z.innerHTML = acNezHTML(p); guetter(z); } }
async function acDemander(p) {
  const k = acCle(p); if (acUi.nez[k]?.charge) return;
  acUi.nez[k] = {charge: 1}; acPeindreNez(p);
  const court = (x, n) => String(x ?? '').trim().slice(0, n), tableau = x => (Array.isArray(x) ? x : []).filter(y => typeof y === 'string' && y.trim()).slice(0, 3).map(y => court(y, 160));
  try {
    const o = acOriginaux(p)[0], v0 = acVerdict(p);
    const {v} = await gemini(dire(`${brief()}\n\nIl hésite à acheter « ${p.name} » de ${p.house}${o ? `, un dupe de ${o.name} (${o.house})` : ''}. Notes connues : ${toutes(p).map(nomNote).join(', ') || 'aucune, dis que tu ne peux pas en juger'}.${v0 ? `\nVerdict calculé par l'appli sur les seules notes : « ${v0.titre} ». Ses raisons : ${v0.raisons.map(([s, t]) => `[${{'+': 'pour', '-': 'contre', '=': 'à savoir'}[s]}] ${t}`).join(' ')} Contredis-les si besoin, avec ton nez.` : ''}${p.essai?.a240 != null ? ` Il l'a essayé sur sa peau : ${acFin(p.essai)}` : ''}\nDonne ton avis honnête, même négatif, et tranche clairement : « achète-le », « essaie-le d'abord » ou « laisse-le ». Fait-il doublon, que lui apporte-t-il, quand le porterait-il ? Pas de note chiffrée ni de pourcentage. "alternative" seulement si un autre parfum, que tu connais vraiment et qu'il ne possède pas, lui conviendrait mieux ou coûterait moins cher ; sinon null. Réponds uniquement en JSON : {"verdict":"commence par ta décision, puis pourquoi, 40 mots maximum","pour":["3 au plus, 12 mots chacun"],"contre":["3 au plus, 12 mots chacun"],"alternative":{"nom":"","maison":"","pourquoi":"12 mots maximum"}}`), {systeme: NEZ, temperature: .4});
    const verdict = court(v?.verdict, 500); if (!verdict) throw new Error('Le Nez n’a pas su répondre, réessaie');
    const a = v.alternative, alt = a?.nom && typeof a.nom === 'string' ? {name: court(a.nom, 80), house: court(a.maison, 80), pq: court(a.pourquoi, 160)} : null;
    acUi.nez[k] = {verdict, pour: tableau(v.pour), contre: tableau(v.contre), alt: alt && !memeParfum(alt, p) ? alt : null};
  } catch (e) { acUi.nez[k] = e.cle ? {err: 'Le Nez a besoin d’une clé Gemini, gratuite, à coller dans les réglages. L’avis au-dessus marche sans.', cle: 1} : {err: `${e.message}. L’avis au-dessus reste valable.`}; }
  acPeindreNez(p);
}

/* ---------- comparer deux parfums ---------- */
/* des mots de tous les jours, chacun tiré d'une ou plusieurs familles */
const AC_AXES = [
  ['Plus sucré', {gourmand: 1, fruite: .4}, 'dessert, vanille, caramel'], ['Plus frais', {agrumes: 1, marin: 1}, 'zestes, mer'], ['Plus vert', {vert: 1}, 'herbes, feuilles, mousse'], ['Plus boisé', {bois: 1, oud: .7}, 'cèdre, santal, bois secs'],
  ['Plus ambré', {ambre: 1}, 'résines chaudes et douces'], ['Plus fruité', {fruite: 1}, 'fruits mûrs ou acidulés'], ['Plus fleuri', {floral: 1, fleurblanche: 1}, 'rose, jasmin, bouquet'], ['Plus épicé', {epice: 1}, 'cannelle, poivre, safran'],
  ['Plus poudré', {poudre: 1}, 'iris, talc, maquillage'], ['Plus sombre', {cuirfume: 1, oud: .7}, 'cuir, fumée, oud'], ['Plus propre', {musc: 1}, 'peau propre, linge lavé']];
function acPlus(a, b) {
  const fa = familles(a), fb = familles(b), sb = new Set(toutes(b).map(canon)), part = (f, w) => Object.entries(w).reduce((s, [k, x]) => s + x * (f[k] || 0), 0);
  return AC_AXES.map(([mot, w, aide]) => ({mot, aide, d: part(fa, w) - part(fb, w), notes: [...new Set(toutes(a).map(canon))].filter(k => !sb.has(k) && w[NOTES[k]?.f])})).filter(x => x.d >= .12).sort((x, y) => y.d - x.d).slice(0, 3);
}
/* jour, soir, ou les deux (null) : les moments de la fiche d'abord, puis le caractère des familles */
function acMoment(p) {
  const h = p.hours || [], jour = h.includes('day'), soir = h.includes('evening') || h.includes('night');
  if (jour !== soir) return jour ? 'jour' : 'soir';
  if (!acSu(p)) return null;
  const f = familles(p), d = acScoreOcc(f, 'rendezvous') - acScoreOcc(f, 'bureau');
  return d >= 1.5 ? 'soir' : d <= -.5 ? 'jour' : null;
}
const acClimat = p => { const s = p.seasons || [], c = s.includes('summer'), f = s.includes('winter'); return c === f ? null : c ? 'chaud' : 'froid'; };
function acConclure(a, b) {
  if (!acSu(a) || !acSu(b)) return `Il me manque la composition de ${liste([a, b].filter(p => !acSu(p)).map(p => p.name))} : je ne peux pas conclure.`;
  const la = acLien(a, b), ma = acMoment(a), mb = acMoment(b), ca = acClimat(a), cb = acClimat(b);
  const duo = acEstDupeDe(a, b) ? [a, b] : acEstDupeDe(b, a) ? [b, a] : null;
  if (duo) {
    const [d, o] = duo.map(p => p.list === 'col'), debut = ressemblance(a, b) < AC_STYLE ? 'Assez différents sur le papier.' : 'Proches sur le papier.';
    return `${debut} ${d && o ? 'Tu as les deux : sens-les côte à côte pour voir lequel tu préfères.' : d ? 'Tu as déjà le dupe : sens l’original avant de le payer.' : o ? 'Tu as déjà l’original : sens le dupe avant de l’ajouter.' : 'Sens les deux avant de payer l’original.'}`;
  }
  if (la === 'doublon') { const x = [a, b].find(p => p.list === 'col'), y = x === a ? b : a; return x && y.list !== 'col' ? `Presque le même parfum sur le papier : tu as déjà ${x.name}, ${y.name} ne t’apporterait pas grand-chose.` : 'Presque le même parfum sur le papier : un seul des deux suffit.'; }
  if (ma && mb && ma !== mb) return `L’un pour le jour, l’autre pour le soir : ${(ma === 'jour' ? a : b).name} en journée, ${(ma === 'jour' ? b : a).name} plutôt le soir.`;
  if (ca && cb && ca !== cb) return `Pas la même saison : ${(ca === 'chaud' ? a : b).name} quand il fait chaud, ${(ca === 'chaud' ? b : a).name} quand il fait froid.`;
  if (ma !== mb) { const libre = ma ? b : a, autre = ma ? a : b; return `${libre.name} se porte plus facilement en journée comme le soir, ${autre.name} plutôt ${(ma || mb) === 'jour' ? 'en journée' : 'le soir'}.`; }
  return la === 'style' ? 'Le même usage et un style voisin : prends celui que tu préfères sur ta peau.' : 'Le même usage, mais pas la même odeur : choisis selon ton envie.';
}
function acPrixConnu(p) {
  const h = acUi.prix[cleParfum(p)]?.slice(-1)[0], o = h && acMoinsCher(p, h.l), paye = parseFloat(String(p.price || '').replace(',', '.'));
  const vu = !o && (p.prix || []).filter(x => x.prix > 0).sort((x, y) => x.prix - y.prix)[0];
  return [paye > 0 ? `Payé ${acEuro(paye)}` : '', o?.exact ? `${o.des ? 'Dès ' : ''}${acEuro(o.prix)} le ${dateFR(h.t)}` : vu ? `${vu.des ? 'Dès ' : ''}${acEuro(vu.prix)}${p.prixAt ? ` le ${dateFR(p.prixAt)}` : ''}, à vérifier` : ''].filter(Boolean).join('. ');
}
const acRetour = () => ouverte ? `<button class="lien" data-a="retour-fiche">Retour à ${esc(ouverte.name)}</button>` : '';
const acLigne = p => `<li><button class="ligne" data-a="ac-choisir" ${acCible(p)}>${visuel(p.id ? p : {...p, level: 92})}<span><strong>${esc(p.name)}</strong><span>${esc(p.house)}</span></span></button></li>`;
function acSelecteur() {
  const a = ouverte; if (!a) return;
  acUi.q = ''; courant = {};
  const l = (t, x) => x.length ? `<h3>${t}</h3><ul class="lignes">${x.map(acLigne).join('')}</ul>` : '', autres = x => x.filter(p => p !== a).sort((x, y) => (ressemblance(a, y) || 0) - (ressemblance(a, x) || 0));
  feuille(`${acRetour()}<h2>Comparer ${esc(a.name)} avec</h2><form class="cherche" data-f="ac-cherche" role="search"><input type="search" name="q" placeholder="Un autre parfum" aria-label="Chercher un autre parfum" autocomplete="off" enterkeyhint="search"><button class="b plein">Chercher</button></form>
    <div id="ac-res" aria-live="polite"></div>${l('Sur ton étagère', autres(collection()))}${l('Dans tes envies', autres(envies()))}${l('À l’essai', autres(essais()))}`);
}
async function acChercher(q) {
  q = q.trim(); const z = () => $('#ac-res'), a = ouverte; if (!q || !z() || !a) return;
  const n = ++acUi.jeton, m = mots(q); z().innerHTML = `<p class="charge">Je cherche « ${esc(q)} »…</p>`;
  const ici = etat.items.filter(p => p !== a && m.every(x => mots(p.name + ' ' + p.house).join(' ').includes(x)));
  let html = '';
  try {
    const l = (await chercher(q)).filter(p => p.name && !memeParfum(p, a) && !possede(p) && m.some(x => mots(p.name + ' ' + p.house).some(y => y.startsWith(x)))).slice(0, 8);
    html = ici.length + l.length ? '' : `<p>Je n’ai pas trouvé « ${esc(q)} ». Vérifie l’orthographe, ou choisis plus bas.</p>`; ici.push(...l);
  } catch (e) { html = `<p class="err">${esc(e.message)}</p>`; }
  if (n !== acUi.jeton || !z() || ouverte !== a) return;
  z().innerHTML = html + (ici.length ? `<h3>Trouvés</h3><ul class="lignes">${ici.map(acLigne).join('')}</ul>` : ''); guetter(z());
}
async function acChoisir({id, n, h}) {
  const a = ouverte; if (!a) return;
  acUi.jeton++;
  let b = parId(id) || possede({name: n, house: h}); if (b === a) b = null;
  if (!b) {
    const jeton = courant = {}; feuille(`<p class="charge">Je cherche la composition de ${esc(n)}…</p>`);
    try { b = await portrait(n, h); } catch (e) {
      if (courant === jeton && ouverte === a) feuille(`${acRetour()}<p class="err">${esc(e.message)}</p><div class="rang"><button class="b" data-a="ac-choisir" ${acCible({name: n, house: h})}>Réessayer</button><button class="b" data-a="ac-comparer">Choisir un autre parfum</button></div>`);
      return;
    }
    if (courant !== jeton || ouverte !== a) return;
    b = completer(b || {name: n, house: h, src: ''});
  }
  await acCharger([a, b]); if (ouverte === a) feuille(acDuel(a, b));
}
function acDuel(a, b) {
  const deux = (t, f, s = '') => { const x = f(a, b), y = f(b, a); return x || y ? `<h3>${t}</h3><div class="ac-duo${s}">${[[a, x], [b, y]].map(([p, v]) => `<div><span class="ac-cache">${esc(p.name)} : </span>${v || '<p class="def">Rien de connu.</p>'}</div>`).join('')}</div>` : ''; };
  const su = acSu(a) && acSu(b), com = su ? enCommun(a, b) : [], d = acEstDupeDe(a, b) ? [a, b] : acEstDupeDe(b, a) ? [b, a] : null;
  const texte = d && DUPES.find(x => memeParfum(enPaire(x.d), d[0]) && memeParfum(enPaire(x.o), d[1]))?.t;
  return `${acRetour()}<h2>Lequel des deux ?</h2>
    <div class="ac-duo ac-tete">${[a, b].map(p => `<div>${visuel(p.id ? p : {...p, level: 92})}<strong>${esc(p.name)}</strong><span>${esc(p.house)}</span>${p.id ? `<small>${{col: 'Tu l’as', env: 'Dans tes envies', ess: 'À l’essai'}[p.list]}</small>` : ''}</div>`).join('')}</div>
    <p class="ac-conclusion">${esc(acConclure(a, b))}</p>
    ${d ? `<p>${esc(d[0].name)} est un dupe : il s’inspire ${esc(de(d[1].name))}, ce n’est pas le même parfum.${texte ? ' ' + esc(texte) : ''}</p>` : ''}
    ${deux('De quoi ils sont faits', p => acSu(p) ? barre(Object.entries(familles(p)).filter(x => x[1] >= .07).slice(0, 5)) : '')}
    ${su ? `<h3>Notes en commun</h3><p>${com.length ? esc(acNotes(com, 8)) + '.' : 'Aucune.'}</p>` : ''}
    ${su ? deux('Ce qui les sépare', (p, q) => { const l = acPlus(p, q); return l.length ? `<ul class="ac-ecarts">${l.map(x => `<li><b>${x.mot}</b> ${esc(x.notes.length ? acNotes(x.notes, 3) : x.aide)}</li>`).join('')}</ul>` : '<p>Rien de plus marqué que l’autre.</p>'; }) : ''}
    ${deux('Quand le porter', p => { const l = [...(p.seasons || []).map(s => SAISONS[s]), ...(p.hours || []).map(h => MOMENTS[h])].filter(Boolean); return l.length ? `<p>${esc(l.map((x, i) => i ? bas(x) : x).join(', '))}</p>` : ''; })}
    ${deux('Prix', p => { const t = acPrixConnu(p); return t ? `<p>${esc(t)}</p>` : ''; })}
    <p class="prov">Comparaison faite sur les notes publiées. Sens les deux avant de choisir.</p>
    <div class="rang"><button class="b" data-a="ac-comparer">Comparer avec un autre</button><button class="b" data-a="ouvrir" ${acCible(b)}>Voir ${esc(b.name)}</button></div>`;
}

/* ---------- essai sur peau : p.essai = {t, a0, a30, a240, note}, avis de 3 (j'adore) à 0 (non), null sans réponse ---------- */
const AC_AVIS = [[3, 'J’adore'], [2, 'J’aime'], [1, 'Bof'], [0, 'Non']];
const AC_ETAPES = [['a0', 0, 'À chaud', 'Les premières minutes, souvent fraîches.'], ['a30', 30, 'Après 30 minutes', 'Le cœur du parfum arrive.'], ['a240', 240, 'Après 4 heures', 'Le fond : ce que tu porteras le plus longtemps.']];
const acMinutes = (e, t = now()) => Math.max(0, Math.floor((t - (+e.t || 0)) / 6e4));
/* l'étape qui attend une réponse : la dernière atteinte, même en retard */
function acEtape(e, t = now()) {
  if (!e?.t || e.a240 != null) return null;
  const x = AC_ETAPES.filter(([, m]) => acMinutes(e, t) >= m).pop();
  return e[x[0]] == null ? x[0] : null;
}
const acDuree = m => m < 1 ? 'quelques secondes' : m < 60 ? `${m} minute${m > 1 ? 's' : ''}` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
function acFin(e) {
  const debut = [e.a0, e.a30].filter(x => x != null), bon = e.a240 >= 2;
  if (!debut.length) return bon ? 'Il te plaît après 4 heures : c’est l’odeur que tu porteras le plus longtemps.' : 'Il ne te plaît pas après 4 heures, et c’est l’odeur que tu porteras le plus longtemps.';
  if (bon) return debut.every(x => x >= 2) ? 'Il te plaît du début à la fin.' : 'Le début t’a moins plu, mais la suite te plaît : c’est elle que tu porteras.';
  return debut[0] >= 2 ? 'Tu as aimé l’ouverture, pas la suite : c’est la suite que tu porteras.' : debut.some(x => x >= 2) ? 'Il t’a plu un moment, pas à la fin : c’est la fin que tu porteras.' : 'Il ne t’a pas plu, ni au début ni à la fin.';
}
function acEssai(p) {
  if (p.list !== 'ess') return '';
  const e = p.essai;
  if (!e?.t) return `<section class="suivi ac-essai" id="ac-essai"><h3>Essai sur ta peau</h3><p>Mets un spray sur un bras, puis reviens donner ton avis trois fois : tout de suite, après 30 minutes et après 4 heures.</p><button class="b plein" data-a="ac-depart">Je viens de le mettre sur ma peau</button></section>`;
  const m = acMinutes(e), heure = t => new Date(t).toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'});
  return `<section class="suivi ac-essai" id="ac-essai"><h3>Essai sur ta peau</h3><p>${m < 720 ? (m < 1 ? 'Tu viens de le mettre.' : `Sur ta peau depuis ${acDuree(m)}.`) : `Essayé le ${dateFR(+e.t)} à ${heure(+e.t)}. Tu peux encore répondre de mémoire.`}</p>
    ${AC_ETAPES.map(([k, min, nom, aide]) => m >= min || e[k] != null ? `<fieldset class="ac-etape"><legend>${nom}</legend><p class="def">${aide}</p><div class="onglets">${AC_AVIS.map(([v, l]) => `<button data-a="ac-avis" data-k="${k}" data-v="${v}" aria-pressed="${e[k] === v}">${l}</button>`).join('')}</div></fieldset>` : `<p class="def">${nom} : reviens à partir de ${heure(+e.t + min * 6e4)}.</p>`).join('')}
    <label class="com">Ce que tu sens<textarea data-c="ac-note" rows="2" placeholder="Trop fort, me rappelle quelqu’un, tient bien…">${esc(e.note)}</textarea></label>
    ${e.a240 != null ? `<p class="ac-conclusion" role="status">${esc(acFin(e))}</p><div class="rang"><button class="b${e.a240 >= 2 ? ' plein' : ''}" data-a="acquis">Je l’ai acheté</button><button class="b" data-a="ranger" data-l="env">Garder en envie</button><button class="lien danger" data-a="retirer">Retirer</button></div>` : ''}
    <button class="lien ac-recommencer" data-a="ac-depart">Recommencer l’essai</button></section>`;
}
function acRappels() {
  const l = essais().map(p => ({p, k: acEtape(p.essai), m: acMinutes(p.essai || {t: now()})})).filter(x => x.k && x.m < 7 * 1440).sort((x, y) => x.m - y.m).slice(0, 2);
  return l.map(({p, k, m}) => {
    const t = m >= 720 ? `Tu as essayé ${p.name} le ${dateFR(+p.essai.t)} : te plaisait-il encore à la fin ?` : k === 'a0' ? `${p.name} est sur ta peau : ta première impression ?` : `${p.name} est sur ta peau depuis ${acDuree(m)} : ${k === 'a240' ? 'il te plaît encore ?' : p.essai.a0 != null && p.essai.a0 < 2 ? 'mieux qu’au début ?' : 'toujours bien ?'}`;
    return `<button class="ac-rappel" data-a="fiche" data-id="${esc(p.id)}"><span>${esc(t)}</span><b>Répondre</b></button>`;
  }).join('');
}
const acPeindreRappels = () => { const z = $('#ac-rappels'); if (z) z.innerHTML = acRappels(); };
/* on ne refait que ses propres blocs : la fiche garde sa position et la vue derrière garde ses saisies */
function acMaj(p) {
  if (ouverte === p) { const e = $('#ac-essai'), v = $('#ac-avis'); if (e) e.outerHTML = acEssai(p); if (v) { v.outerHTML = acAvis(p); const z = $('#ac-avis'); if (z) guetter(z); } }
  acPeindreRappels();
}

/* ---------- prix des envies : historique gardé sur cet appareil seulement ---------- */
const acEuro = n => euro(n).replace(/,00(?=\D*$)/, '');
const AC_LOT = 8, AC_NEUTRES = new Set(['toilette', 'cologne', 'extrait', 'edp', 'edt', 'ml', 'vaporisateur', 'vapo', 'spray', 'natural', 'femme', 'mixte', 'unisexe', 'rechargeable', 'et', 'pour']);
/* l'offre la moins chère du bon parfum ; « Khamrah Qahwa » n'est pas « Khamrah » */
function acMoinsCher(p, l) {
  const siens = new Set([...mots(p.name), ...mots(p.house), ...mots(p.conc)]), bon = o => mots(o.titre).every(x => siens.has(x) || VIDES.has(x) || AC_NEUTRES.has(x) || /^\d+(ml)?$/.test(x));
  const tri = x => [...x].sort((a, b) => a.prix - b.prix)[0], o = (l || []).filter(x => x?.prix > 0), e = tri(o.filter(bon));
  return e ? {...e, exact: true} : o[0] ? {...o[0], exact: false} : null;
}
async function acNoter(p, r) {
  const k = cleParfum(p), h = acUi.prix[k] || [];
  if (!r?.t || h.some(x => x.t === r.t)) return;
  h.push({t: r.t, l: (r.l || []).filter(o => o.prix > 0).slice(0, 5).map(o => ({titre: String(o.titre || ''), prix: +o.prix, des: !!o.des, u: String(o.u || '')}))});
  acUi.prix[k] = h.sort((a, b) => a.t - b.t).slice(-24); await idb.set('acprix:' + k, acUi.prix[k]).catch(() => {});
}
/* lit l'historique une fois ; un relevé fait depuis la fiche compte aussi */
async function acCharger(l) {
  for (const p of l) {
    const k = cleParfum(p);
    if (!acUi.prixLus.has(k)) { const h = await idb.get('acprix:' + k).catch(() => null); acUi.prix[k] = acUi.prix[k] || (Array.isArray(h) ? h : []); acUi.prixLus.add(k); }
    const t = (p.prix || []).filter(o => /^https:\/\/www\.tendance-parfums\.com\//.test(o.u || ''));
    if (t.length && p.prixAt > (acUi.prix[k].slice(-1)[0]?.t || 0)) await acNoter(p, {t: p.prixAt, l: t});
  }
}
const acDernier = p => acUi.prix[cleParfum(p)]?.slice(-1)[0];
const acAVoir = () => envies().filter(p => now() - (acDernier(p)?.t || 0) >= JOUR).sort((a, b) => (acDernier(a)?.t || 0) - (acDernier(b)?.t || 0));
function acEcart(p, o) {
  const h = acUi.prix[cleParfum(p)] || [];
  for (let i = h.length - 2; i >= 0; i--) {
    const a = h[i].l.find(x => x.u && x.u === o.u); if (!a) continue;
    const d = Math.round((o.prix - a.prix) * 100) / 100, j = dateFR(h[i].t);
    return d ? {d, t: `${acEuro(Math.abs(d))} de ${d < 0 ? 'moins' : 'plus'} que le ${j}`} : {d, t: `Même prix que le ${j}`};
  }
  return null;
}
function acPrixLigne(p) {
  const r = acDernier(p), c = p.kind === 'dupe' ? null : dupesDe(p)[0], y = c && possede(c);
  const o = r && acMoinsCher(p, r.l), e = o?.exact && acEcart(p, o);
  const moins = c ? `<button class="alt" data-a="ouvrir" ${acCible(y || c)}>${y?.list === 'col' ? 'Tu as déjà un dupe' : 'Version moins chère à essayer'} : <b>${esc(c.name)}</b>, ${esc(c.house)}${y?.list === 'col' ? '' : ctLigne(c)}</button>` : '';
  return `<li>${!r ? `<p><b>${esc(p.name)}</b>${ctLigne(p)}</p>` : !o ? `<p><b>${esc(p.name)}</b><small>Pas trouvé chez Tendance Parfums le ${dateFR(r.t)}</small></p>` : `<a href="${url(o.u)}" target="_blank" rel="noopener"><span><b>${esc(p.name)}</b><small>${o.exact ? '' : 'Pas trouvé sous ce nom. Le plus proche : '}${esc(o.titre)}, relevé le ${dateFR(r.t)}</small>${e ? `<small${e.d < 0 ? ' class="ac-baisse"' : ''}>${esc(e.t)}</small>` : ''}</span><strong>${o.des ? 'dès ' : ''}${acEuro(o.prix)}</strong></a>`}${moins}</li>`;
}
function acPrixHTML() {
  const l = envies(); if (!l.length) return '';
  const e = acUi.enPrix, reste = acAVoir().length, lignes = l.map(acPrixLigne).filter(Boolean), ouvert = acUi.ouvert ?? l.length <= 3, faits = l.filter(acDernier).length;
  return `<div class="ac-prix-t"><div><h2 class="petit">Prix de tes envies</h2><p class="def">${e ? `Je lis ${e.i} sur ${e.n} : ${esc(e.nom)}` : acUi.bilan ? esc(acUi.bilan) : faits ? 'Chez Tendance Parfums, la boutique que l’appli sait lire.' : `Fourchettes relevées en ligne le ${CT_DATE}. Le bouton regarde le prix du jour chez Tendance Parfums et le garde pour voir s’il baisse.`}</p></div>
    <button class="b" data-a="ac-prix"${e ? ' disabled' : ''}>${e ? 'Lecture en cours' : faits && reste && reste < l.length ? reste > 1 ? `Vérifier les ${reste} restants` : 'Vérifier le dernier' : 'Vérifier les prix'}</button></div>
    ${lignes.length ? `${l.length > 3 ? `<button class="lien" data-a="ac-voir-prix" aria-expanded="${ouvert}">${ouvert ? 'Masquer le détail' : 'Voir le détail'}</button>` : ''}${ouvert ? `<ul class="ac-prix-l">${lignes.join('')}</ul>` : ''}` : ''}`;
}
const acPeindrePrix = () => { const z = $('#ac-prix'); if (z) { z.innerHTML = acPrixHTML(); guetter(z); } };
async function acVerifier() {
  if (acUi.enPrix) return;
  acUi.enPrix = {i: 0, n: 0, nom: ''}; acUi.bilan = '';
  try {
    await acCharger(envies());
    const tous = acAVoir(), l = tous.slice(0, AC_LOT); let rates = 0, suite = 0, lus = 0;
    if (!l.length) { acUi.bilan = 'Déjà vérifiés il y a moins d’un jour. Reviens demain pour voir si ça bouge.'; return; }
    for (const [i, p] of l.entries()) {
      acUi.enPrix = {i: i + 1, n: l.length, nom: p.name}; acPeindrePrix();
      try { await acNoter(p, await prixBoutique(p)); lus++; suite = 0; } catch { rates++; if (++suite === 2) break; }
    }
    if (lus) acUi.ouvert = true;
    const reste = tous.length - lus;
    acUi.bilan = !lus ? 'Boutique injoignable pour le moment, réessaie dans une minute.' : `${lus} prix relevé${lus > 1 ? 's' : ''}.${rates ? ` ${rates} lecture${rates > 1 ? 's ratées' : ' ratée'}.` : ''}${reste ? ` Il en reste ${reste} : attends une minute, puis relance.` : ''}`;
  } finally { acUi.enPrix = null; acPeindrePrix(); dire1(acUi.bilan, 5000); }
}

/* ---------- branchements ---------- */
BLOCS.fiche.push(p => acEssai(p) + acAvis(p));
BLOCS.ficheBas.push(() => '<button class="b large ac-comparer" data-a="ac-comparer">Comparer avec un autre parfum</button>');
BLOCS.etagere.push(() => `<div id="ac-rappels">${acRappels()}</div>`);
BLOCS.essais.push(() => '<p class="def ac-methode">Pas plus de deux parfums sur la peau à la fois, un par bras. Attends le fond, ce qui reste après quelques heures, avant de décider : c’est lui que tu porteras.</p>');
BLOCS.envies.push(() => `<section id="ac-prix" class="ac-prix">${acPrixHTML()}</section>`);
APRES.etagere.push(() => { if (ui.liste === 'env' && envies().some(p => !acUi.prixLus.has(cleParfum(p)))) acCharger(envies()).then(acPeindrePrix); });
Object.assign(A, {
  'ac-nez': () => ouverte && acDemander(ouverte), 'ac-comparer': acSelecteur, 'ac-choisir': b => acChoisir(b.dataset),
  'ac-depart': b => {
    const p = ouverte, e = p?.essai; if (!p?.id) return;
    if (e?.t && !b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Toucher encore : les réponses seront effacées'; return; }
    const autres = essais().filter(x => x !== p && x.essai?.t && x.essai.a240 == null && acMinutes(x.essai) < 240).length;
    changer(p, {essai: {t: now(), a0: null, a30: null, a240: null, note: ''}}); garder(); acMaj(p);
    dire1(autres >= 2 ? 'Ça fait plus de deux parfums sur ta peau : tu risques de les confondre' : 'C’est parti. Reviens dans 30 minutes', 5000);
  },
  'ac-avis': b => { const p = ouverte, {k, v} = b.dataset; if (!p?.essai || !AC_ETAPES.some(x => x[0] === k)) return; changer(p, {essai: {...p.essai, [k]: p.essai[k] === +v ? null : +v}}); garder(); acMaj(p); $(`#ac-essai [data-k="${k}"][data-v="${+v}"]`)?.focus({preventScroll: true}); },
  'ac-prix': acVerifier, 'ac-voir-prix': b => { acUi.ouvert = b.getAttribute('aria-expanded') !== 'true'; acPeindrePrix(); }
});
FORMS['ac-cherche'] = f => acChercher(f.elements.q.value);
CHAMPS['ac-note'] = t => { const p = ouverte; if (!p?.essai) return; changer(p, {essai: {...p.essai, note: t.value.trim()}}); garder(); };
/* l'appli reste ouverte en fond sur le téléphone : au retour, l'étape attendue a pu changer */
document.addEventListener('visibilitychange', () => { if (!document.hidden) acPeindreRappels(); });
