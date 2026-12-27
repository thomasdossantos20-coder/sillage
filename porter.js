/* Porter : quoi mettre selon la sortie, quoi superposer, et le carnet des ports.
   Tout se calcule sur l'appareil ; Gemini ne fait qu'affiner. */
'use strict';

const poUi = {mix: null, onglet: 'sortir', occ: '', quand: '', lieu: '', touche: false, toucheT: 0, occTouche: false, lieuTouche: false, regle: false, non: new Set(), pose: '', recit: '', saisi: 0, ia: null, nIa: 0, a: '', b: '', nez: {}, mois: '', jour: '', h: 'jour', meteoVue: 0};
const PO_QUAND = {get maintenant() { return poSoir('maintenant') ? 'Maintenant' : 'Aujourd’hui'; }, soir: 'Ce soir', demain: 'Demain', demainsoir: 'Demain soir'};
const PO_QUAND_TEXTE = {get maintenant() { return poSoir('maintenant') ? 'maintenant' : 'aujourd’hui'; }, soir: 'ce soir', demain: 'demain', demainsoir: 'demain soir'};
/* ce qu'un parfum projette, de 0 (transparent) à 3 (remplit la pièce) : une estimation par famille */
const PO_FORCE = {oud: 3, cuirfume: 2.7, ambre: 2.4, gourmand: 2.3, fleurblanche: 2.1, epice: 1.9, bois: 1.3, floral: 1.2, fruite: 1.2, poudre: 1, vert: .8, musc: .6, marin: .6, agrumes: .4};
const PO_PLUS = {agrumes: 'vif', fruite: 'fruité', vert: 'vert', floral: 'fleuri', fleurblanche: 'crémeux', poudre: 'poudré', epice: 'épicé', bois: 'boisé', cuirfume: 'cuiré', ambre: 'ambré', gourmand: 'sucré', musc: 'musqué', marin: 'marin', oud: 'marqué par l’oud'};
/* ce que chaque famille apporte : de près, au milieu du monde, quand il faut rester discret */
const PO_EFFET = {
  agrumes: ['frais et net, jamais envahissant', 'un départ vif qui change des parfums lourds', 'frais et net, facile pour les voisins'],
  fruite: ['un fruit juteux, gai sans être sérieux', 'un fruité gai, qui se remarque même quand il y a du monde', 'un fruité simple et de bonne humeur'],
  vert: ['un côté végétal, calme', 'un côté végétal qui change des parfums sucrés', 'un côté végétal, sobre'],
  floral: ['doux et soigné, on s’en approche volontiers', 'habillé, sans en faire trop', 'propre et poli, ça reste près de toi'],
  fleurblanche: ['une fleur crémeuse, jolie de près', 'une fleur solaire qui a de la présence', 'une fleur crémeuse, à garder légère'],
  poudre: ['doux comme du maquillage, à sentir de près', 'poudré et élégant, bien avec une tenue habillée', 'un poudré calme et soigné'],
  epice: ['une chaleur épicée qui donne envie de se rapprocher', 'ça pique et ça réchauffe, on te remarque', 'une pointe épicée, à garder légère'],
  bois: ['un bois doux et rassurant', 'un bois sec et net', 'un fond boisé, sobre et sérieux'],
  cuirfume: ['un cuir sombre, à doser pour la table', 'un cuir qui a du caractère', 'un cuir sec, à garder très léger'],
  ambre: ['une chaleur ronde, agréable de près', 'une chaleur résineuse qu’on remarque', 'chaud et doux, à garder léger'],
  gourmand: ['un sucré chaud, qu’on a envie de sentir de près', 'un sucré généreux, à l’aise en soirée', 'sucré et réconfortant, à garder léger'],
  musc: ['une odeur de peau propre', 'un fond propre qui ne fatigue personne', 'une odeur de linge propre'],
  marin: ['un air marin, léger', 'un air marin, frais et léger', 'un air de mer, transparent'],
  oud: ['un bois sombre et résineux, à petite dose', 'un bois sombre qui a du caractère', 'un bois puissant, une touche suffit']
};
const PO_CONTEXTE = {rendezvous: 0, famille: 0, amis: 1, ceremonie: 1};
const PO_COURT = {rendezvous: 'Rendez-vous', amis: 'Amis', famille: 'Famille', bureau: 'Bureau, cours', tranquille: 'Tranquille', ceremonie: 'Cérémonie', entretien: 'Entretien', voyage: 'Transports', sport: 'Sport'};
const PO_POUR = {rendezvous: 'un rendez-vous', amis: 'une soirée entre amis', bureau: 'le bureau ou les cours', famille: 'un dîner en famille', sport: 'le sport', tranquille: 'une journée tranquille', entretien: 'un entretien', ceremonie: 'une cérémonie', voyage: 'les transports'};
const PO_OU = {
  rendezvous: ['à la base du cou', 'sur la poitrine', 'sur un poignet', 'derrière une oreille'],
  amis: ['à la base du cou', 'sur la poitrine', 'sur un poignet', 'sur l’autre poignet', 'au creux du coude'],
  bureau: ['sur la poitrine, sous ton haut', 'au creux du coude', 'sur un poignet'],
  famille: ['sur la poitrine, sous ton haut', 'au creux du coude', 'sur un poignet'],
  sport: ['sur le torse'],
  tranquille: ['sur la poitrine', 'sur un poignet', 'à la base du cou', 'au creux du coude'],
  entretien: ['sur la poitrine, sous ta chemise', 'au creux du coude', 'sur un poignet'],
  ceremonie: ['à la base du cou', 'sur la poitrine', 'sur un poignet', 'au creux du coude', 'sur l’autre poignet'],
  voyage: ['sur la poitrine, sous tes vêtements']
};
/* le mot à chercher quand rien ne convient sur l'étagère */
const PO_CHERCHE = {agrumes: 'frais', musc: 'propre', marin: 'marin', vert: 'vert', bois: 'boisé', floral: 'floral', poudre: 'poudré', fruite: 'fruité', epice: 'épicé', ambre: 'ambré', gourmand: 'sucré'};
const PO_SEUIL = .95;
/* noms de molécules : on cite d'abord les notes qu'un débutant reconnaît */
const PO_TECHNIQUES = new Set(['akigalawood', 'ambroxan', 'amberwood', 'mahonial', 'iso e super', 'cashmeran', 'cypriol', 'labdanum']);

/* ---------- petits outils ---------- */
const poMaj = s => s.charAt(0).toUpperCase() + s.slice(1);
const poSoir = quand => quand === 'soir' || quand === 'demainsoir' || (quand === 'maintenant' && (new Date().getHours() >= 17 || new Date().getHours() < 5));
const poDemain = quand => quand.startsWith('demain');
const poJourDe = quand => jourPort(now() + (poDemain(quand) ? JOUR : 0));
const poEcart = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / JOUR);
const poMemoire = {lire: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, ecrire: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} }};
const poVivants = () => collection().filter(p => p.level !== 0);
const poRefus = p => [...new Set(toutes(p).map(canon))].filter(k => etat.gouts[k] < 0);
const poConc = p => { const c = plat(p.conc); return /toilette|cologne/.test(c) ? 1 : /extrait/.test(c) ? -1 : 0; };
function poForce(p) {
  const c = plat(p.conc);
  return Object.entries(familles(p)).reduce((s, [f, x]) => s + x * (PO_FORCE[f] || 1.2), 0) + (/extrait/.test(c) ? .3 : c === 'parfum' ? .2 : /toilette/.test(c) ? -.3 : /cologne/.test(c) ? -.5 : 0);
}
/* les vraies notes du flacon qui font cette famille, les plus marquées d'abord */
function poNotes(p, f, n = 3) {
  const v = vecteur(p), poids = k => v[k] - (PO_TECHNIQUES.has(k) ? 2 : 0);
  const l = Object.keys(v).filter(k => noteInfo(k).f === f).sort((a, b) => poids(b) - poids(a)), simples = l.filter(k => !PO_TECHNIQUES.has(k));
  return (simples.length ? simples : l).slice(0, n).map(k => bas(nomNote(k)));
}
/* une molécule seule ne suffit pas à décrire une famille : l'ambroxan est rangé avec l'ambre mais sent le propre */
const poParlant = (p, f) => toutes(p).some(x => { const k = canon(x); return noteInfo(k).f === f && !PO_TECHNIQUES.has(k); });
const poSaisons = p => liste((p.seasons || []).filter(s => SAISONS[s]).map(s => bas(SAISONS[s])));
const poEnSaison = s => s === 'spring' ? 'au printemps' : 'en ' + bas(SAISONS[s]);

/* ---------- je sors : le choix ---------- */
function poDefaut(d = new Date()) {
  const h = d.getHours(), nuit = h >= 17 || h < 5, j = (h < 5 ? d.getDay() + 6 : d.getDay()) % 7, noel = d.getMonth() === 11 && [24, 25].includes(d.getDate());
  const occ = noel ? 'famille' : nuit ? (j === 5 || j === 6 ? 'amis' : 'famille') : j === 0 || j === 6 ? 'tranquille' : 'bureau';
  return {occ, quand: nuit && h >= 5 && h < 19 ? 'soir' : 'maintenant', lieu: occ === 'tranquille' ? 'dehors' : 'dedans'};
}
/* une nouvelle journée, un nouveau choix : ce qui a été proposé en premier la veille laisse un peu la place, même si rien n'est noté */
function poRotation(p, jour) { const v = (poMemoire.lire('sg_vus') || []).find(x => x.id === p.id && x.d < jour); const n = v ? poEcart(jour, v.d) : 9; return n === 1 ? .6 : n === 2 ? .3 : 0; }
function poRetenir(p, jour) { const l = poMemoire.lire('sg_vus') || []; if (l.some(x => x.d === jour)) return; poMemoire.ecrire('sg_vus', [{d: jour, id: p.id}, ...l.filter(x => x.id !== p.id)].slice(0, 4)); }
/* dernier retour donné sur un port, s'il y en a un */
const poRetourDe = (p, k) => portsDe(p).filter(j => j.p === p.id && j[k]).pop()?.[k] || 0;
/* ce que ta peau a appris à l'appli : après un « trop fort », un spray de moins que ce jour-là, jusqu'à preuve du contraire */
function poPlafond(p) {
  let c = null;
  for (const j of portsDe(p)) if (j.p === p.id) { const n = j.sprays || 2; if (j.fort > 0) c = Math.max(1, Math.min(c ?? 9, n - 1)); else if (j.fort < 0 && c != null && n > c) c = n; }
  return c;
}
function poSprays(p, {occ, lieu}, temp) {
  const o = OCCASIONS[occ], plancher = occ === 'sport' || occ === 'voyage' ? 0 : 1; let [a, b] = o.sprays, d = poConc(p);
  if (temp != null && temp > 25) d--;
  if (temp != null && temp < 10 && lieu === 'dehors') d++;
  /* un parfum très puissant n'a pas besoin de la dose de fête */
  if (poForce(p) >= 1.9) while (b + d > 3) d--;
  /* sport et transports : zéro ou un spray, jamais plus, quelle que soit la concentration */
  if (!plancher) return [0, temp != null && temp > 25 && d < 0 ? 0 : 1];
  /* 2 au plus quand il faut rester discret ou pour un extrait, 4 sinon */
  const max = o.sillage === 1 || /extrait/.test(plat(p.conc)) ? 2 : 4;
  const appris = poPlafond(p) ?? 9;
  a = Math.max(1, Math.min(max, appris, a + d)); b = Math.max(a, Math.min(max, appris, b + d));
  return lieu === 'dedans' ? [a, a] : [a, b];
}
function choisir({occ, quand, lieu, m}) {
  const o = OCCASIONS[occ], t = m ? meteoA(m, quand) : null, s = saisonDe(t), soir = poSoir(quand), jour = poJourDe(quand);
  const temp = t ? t.temp : {summer: 26, winter: 6}[s] ?? 16, dg = t ? meteoTexte(t) : '', il = 'il fera', ctx = PO_CONTEXTE[occ] ?? 2;
  return poVivants().map(p => {
    const F = familles(p), force = poForce(p), connu = Object.keys(F).length > 0, raisons = [], mais = [];
    /* une famille mal vue gêne d'autant moins que le parfum est discret */
    const apport = Object.entries(F).map(([f, x]) => [f, x * o.poids[f] * (o.poids[f] < 0 ? Math.min(1.1, force / 1.9) : 1)]).sort((a, b) => b[1] - a[1]);
    /* 1. ce que le flacon a de bon pour l'occasion */
    const accord = connu ? apport.reduce((a, b) => a + b[1], 0) : -.5; let fit = accord;
    if (F.oud > .1 && o.sillage === 1 && lieu === 'dedans') fit -= .45;
    fit -= Math.max(0, force - (1.25 + .45 * o.sillage)) * (lieu === 'dedans' ? 1.5 : 1.1);
    /* 2. le temps : la chaleur pousse les parfums lourds, le froid éteint les légers */
    if (temp >= 22) fit -= (force - 1.25) * (temp - 18) / 9; else if (temp <= 10) fit += (force - 1.3) * .6;
    const enSaison = (p.seasons || []).includes(s);
    /* pas de marche brutale entre deux saisons : on regarde aussi un peu plus chaud et un peu plus froid */
    if (p.seasons?.length) fit += (t ? [-1.5, 0, 1.5] : [0]).reduce((a, e, _, l) => a + (p.seasons.includes(saisonDe(t && {temp: temp + e})) ? .4 : -.4) / l.length, 0);
    if (p.hours?.length) fit += p.hours.some(h => soir ? h !== 'day' : h === 'day') ? (!soir && p.hours.length === 1 ? .6 : .25) : -.35;
    /* 3. toi : avis, retours, ports récents */
    const fort = poRetourDe(p, 'fort') > 0, tenue = poRetourDe(p, 'tenue'), compl = portsDe(p).filter(j => j.p === p.id && j.compl).length, refus = poRefus(p);
    if (fort && lieu === 'dedans') fit -= .8;
    if (refus.length) fit -= 1.6 + .4 * refus.length;
    if (occ === 'ceremonie') fit += .2 * tenue; else if (tenue < 0 && (occ === 'bureau' || occ === 'amis')) fit -= .3;
    const ecart = Math.min(...(p.worn || []).map(d => poEcart(jour, d)).filter(n => n >= 0), 999);
    const semaine = (p.worn || []).filter(d => { const n = poEcart(jour, d); return n >= 0 && n <= 7; }).length;
    const x = fit - .25 * semaine + [0, -2.6, -.9, .2, .6, 1][p.rating || 0] + Math.min(.4, .2 * compl) - (ecart === 0 ? 1.2 : ecart === 1 ? 1 : ecart <= 3 ? .5 : ecart <= 7 ? .15 : 0) - poRotation(p, jour);

    /* on ne décrit un flacon que par ce qui pèse vraiment dedans : 20 % au moins, sinon sa dominante.
       La première phrase sert de raison, les autres évitent de se répéter dans le plan B */
    const dom = Object.keys(F)[0], utiles = apport.filter(([f, y]) => F[f] >= .2 && y > .04 && poParlant(p, f)).map(x => x[0]), dites = utiles.length ? utiles : dom && poNotes(p, dom).length ? [dom] : [];
    const dits = dites.map(f => { const n = poMaj(liste(poNotes(p, f))); return [f, `${n} : ${PO_EFFET[f][ctx]}${F[dom] >= 1.5 * F[f] ? `. Il a aussi ${dom === 'oud' ? 'un oud' : `un côté ${PO_PLUS[dom]}`} plus marqué` : ''}.`, n]; });
    if (dits.length) raisons.push(dits[0][1]);
    else if (connu) raisons.push(`Côté ${bas(FAMILLES[dom].n)} : ${PO_EFFET[dom][ctx]}.${toutes(p).length ? '' : ' Ses notes précises manquent.'}`);
    else raisons.push('Je ne connais pas ses notes, je le propose au hasard.');
    if (t && temp >= 22) (force < 1.45 ? raisons : mais).push(force < 1.45 ? (poFond(p) < .12 && hacher(p.id + occ) % 2 ? `Avec ${dg}, mieux vaut éviter l'ambre et le très sucré : lui n’en a presque pas.` : `Avec ${dg}, son côté ${PO_PLUS[Object.keys(F)[0]]} reste léger, là où un parfum très sucré pèserait vite.`) : `Avec ${dg}, il peut devenir pesant.`);
    else if (temp >= 22 && force >= 1.45) mais.push('S’il fait chaud, il peut devenir pesant.');
    else if (t && temp <= 10) {
      if (force >= 1.8) raisons.push(lieu === 'dehors' ? `Avec ${dg} dehors, une odeur légère se sent peu. Celle-ci est plus chaude.` : `${poMaj(il)} ${dg} dehors : son côté ${PO_PLUS[Object.keys(F)[0]]} réchauffe.`);
      else if (enSaison) raisons.push(`Sa fiche le conseille ${poEnSaison(s)}, et il reste assez discret.`);
    } else if (enSaison) raisons.push(t ? `${poMaj(il)} ${dg}, un temps ${({spring: 'de printemps', summer: 'd’été', autumn: 'd’automne', winter: 'd’hiver'})[s]} : c’est une saison que sa fiche conseille.` : `Sa fiche le conseille ${poEnSaison(s)}.`);
    if (p.seasons?.length && !enSaison) mais.push(`Il est plutôt fait pour ${liste(p.seasons.filter(k => SAISONS[k]).map(k => ({spring: 'le printemps', summer: 'l’été', autumn: 'l’automne', winter: 'l’hiver'})[k]))}.`);
    if (p.rating >= 4) raisons.push(`Tu l'as noté ${p.rating} sur 5.`);
    if (compl) raisons.push('On t’a déjà fait un compliment avec.');
    if (tenue > 0 && ['ceremonie', 'bureau', 'amis'].includes(occ)) raisons.push('Il avait bien tenu la dernière fois.');
    const appris = poPlafond(p);
    if (tenue < 0) mais.unshift('Il n’avait pas tenu la dernière fois : mets de la crème sans parfum avant, ou un spray sur ton haut.');
    if (appris != null && occ !== 'sport' && occ !== 'voyage') mais.unshift(`Tu l’avais trouvé trop fort : chez toi, ${appris} spray${appris > 1 ? 's' : ''} au plus.`);
    if (refus.length) mais.unshift(`Il contient une note que tu n’aimes pas : ${liste(refus.map(k => bas(nomNote(k))))}.`);
    if (p.rating && p.rating <= 2) mais.unshift('Tu ne l’aimes pas beaucoup.');
    return {p, x, fit, ok: fit >= PO_SEUIL && accord >= (o.sprays[0] ? .35 : .55), force, chaud: temp >= 22 && force >= 1.45, ecart, dits, raisons, mais, sprays: poSprays(p, {occ, lieu}, t ? temp : null)};
  }).sort((a, b) => b.x - a.x);
}
const poQue = n => /^[aeiouàâéèêîôû]/i.test(n) ? "qu'" + n : 'que ' + n;
/* en quoi un flacon change d'un autre, d'après leurs familles */
function poContraste(p, q) {
  const A = familles(p), B = familles(q), d = Object.keys(FAMILLES).map(f => [f, (A[f] || 0) - (B[f] || 0)]).sort((x, y) => y[1] - x[1]), haut = d[0], fin = d[d.length - 1];
  const l = [haut[1] > .12 ? 'plus ' + PO_PLUS[haut[0]] : '', fin[1] < -.12 ? 'moins ' + PO_PLUS[fin[0]] : ''].filter(Boolean);
  return l.length ? `${poMaj(liste(l))} ${poQue(q.name)}.` : '';
}
const poOubli = c => !c.p.worn?.length || c.ecart > 30;
/* premier choix, plan B, et un troisième vraiment différent, de préférence oublié */
function poTrio(l) {
  const [un, ...r] = l; if (!un) return {};
  const bons = r.filter(c => c.ok), legers = bons.filter(c => !c.chaud), b = legers[0] || bons[0], loin = c => c.x + (poOubli(c) ? .5 : 0) - ((ressemblance(c.p, un.p) ?? 50) + (b ? ressemblance(c.p, b.p) ?? 50 : 0)) / 25;
  /* quand il fait chaud, un parfum lourd ne passe que s'il n'y a rien d'autre */
  const plus = l => l.filter(c => c !== b && c.x >= un.x - 1.6).sort((x, y) => loin(y) - loin(x))[0];
  return {un, b, autre: plus(legers) || plus(bons)};
}
const poCombien = ([a, b]) => b === 0 ? 'rien, ou un seul spray' : a === 0 ? `${b} spray au plus` : a === b ? `${a} spray${a > 1 ? 's' : ''}` : `${a} ${b - a > 1 ? 'à' : 'ou'} ${b} sprays`;
const poNb = ([a, b]) => Math.max(1, Math.round((a + b) / 2));
function poDosage(s, occ) {
  const z = PO_OU[occ], n = Math.max(1, s[0]), sur = z.slice(0, n);
  if (s[1] === 0) return `Avec cette chaleur, plutôt rien. Sinon un seul spray ${z[0]}.`;
  return `${poMaj(poCombien(s))} ${liste(sur)}${z.slice(n, s[1]).length ? `, puis ${liste(z.slice(n, s[1]))} si tu veux` : ''}.`;
}

/* ---------- je sors : l'affichage ---------- */
const poBoutons = (k, o, val, nom) => `<div class="onglets large" role="group" aria-label="${nom}">${Object.entries(o).map(([v, l]) => `<button type="button" data-a="po-choix" data-k="${k}" data-v="${v}" aria-pressed="${val === v}">${l}</button>`).join('')}</div>`;
function poPrevu() { const v = poMemoire.lire('sg_prevu'); return v && v.d >= jourPort() && parId(v.id)?.list === 'col' ? v : null; }
/* le moment visé, pour deviner l'occasion : « ce soir » demandé un lundi matin n'est pas le bureau */
function poDate(quand) { const d = new Date(now() + (poDemain(quand) ? JOUR : 0)); if (quand !== 'maintenant') d.setHours(quand === 'demain' ? 13 : 20, 0); return d; }
/* un choix fait hier ne vaut plus aujourd'hui, même si l'appli est restée ouverte */
function poRegler() {
  if (poUi.touche && now() - poUi.toucheT > 4 * 36e5) { poUi.touche = poUi.occTouche = poUi.lieuTouche = false; poUi.pose = ''; poUi.non.clear(); }
  if (!poUi.touche) { const v = poPrevu(), d = poDefaut(); Object.assign(poUi, d, v && v.d === jourPort() && (v.h === 'soir') === poSoir(d.quand) && OCCASIONS[v.occ] ? {occ: v.occ} : {}); }
}
const poOrdre = quand => { const u = poDefaut(poDate(quand)).occ; return [u, ...Object.keys(PO_COURT).filter(k => k !== u)]; };
const poPuces = l => l.map(k => `<button type="button" data-a="po-choix" data-k="occ" data-v="${k}" aria-pressed="${poUi.occ === k}">${PO_COURT[k]}</button>`).join('');
function poSortir() {
  poRegler();
  const {occ, quand, lieu} = poUi, m = ui.meteo, t = m ? meteoA(m, quand) : null;
  return `<div class="po-choix"><div class="puces" role="group" aria-label="Occasion" id="po-occ">${poPuces(poOrdre(quand))}</div>
      <button type="button" class="po-moment" data-a="po-changer" aria-expanded="${poUi.regle}"><span>${PO_QUAND[quand]}, ${lieu}${t ? `, ${meteoTexte(t)}${t.pluie ? ', pluie' : ''}` : poUi.meteoVue ? ', météo indisponible' : ''}</span><b>${poUi.regle ? 'Fermer' : 'Changer'}</b></button>
      ${poUi.regle ? poBoutons('quand', PO_QUAND, quand, 'Quand') + poBoutons('lieu', {dedans: 'Dedans', dehors: 'Dehors'}, lieu, 'Où') + `<p class="def">${esc(OCCASIONS[occ].conseil)}</p>` : ''}</div>
    <div id="po-res">${poResultat()}</div>`;
}
function poResultat() {
  const {occ, quand, lieu} = poUi, soir = poSoir(quand), h = soir ? 'soir' : 'jour', d = poJourDe(quand);
  const note = !poDemain(quand) && portsDuJour(d).filter(j => parId(j.p) && (j.id === poUi.pose || (j.occ === occ && j.h === h))).pop();
  if (note) { const p = parId(note.p), q = parId(note.avec); return poHeros(p, 'C’est noté', `<p>Tu portes ${esc(p.name)}${q ? ` avec ${esc(q.name)}` : ''}, ${note.sprays} spray${note.sprays > 1 ? 's' : ''}. Bonne ${note.h === 'soir' ? 'soirée' : 'journée'} !</p>`, `<button class="b" data-a="po-annule" data-j="${esc(note.id)}">Annuler</button>`); }
  const tous = choisir({occ, quand, lieu, m: ui.meteo});
  if (!tous.length) return `<p class="note-vide">Tous tes flacons sont finis. Remonte le niveau de l’un d’eux si tu l’as racheté.</p>`;
  const l = tous.filter(c => !poUi.non.has(c.p.id)), ecartes = tous.length - l.length;
  const reprise = ecartes ? `<button class="lien" data-a="po-reprendre">Reprendre ${ecartes > 1 ? `les ${ecartes} flacons écartés` : 'le flacon écarté'}</button>` : '';
  if (!l.length) return `<p class="note-vide">Tu as écarté tous tes flacons. Ne rien mettre, c’est bien aussi.</p>${reprise}`;
  const {un, b, autre} = poTrio(l), prevu = poPrevu(), futur = poDemain(quand); if (!futur && !poUi.touche) poRetenir(un.p, d);
  const franc = !tous.some(c => c.ok), bouton = (c, k) => futur
    ? `<button class="${k}" data-a="po-prevoir" data-id="${esc(c.p.id)}" aria-pressed="${!!prevu && prevu.id === c.p.id && prevu.d === d && prevu.h === h}">${prevu && prevu.id === c.p.id && prevu.d === d && prevu.h === h ? 'C’est prévu (annuler)' : 'Je le prévois'}</button>`
    : `<button class="${k}" data-a="po-porte" data-id="${esc(c.p.id)}" data-n="${poNb(c.sprays)}" data-occ="${occ}">Je le porte</button>`;
  const rappel = !futur && prevu && prevu.d === d && prevu.h === h ? `<p class="po-rappel">Tu avais prévu <b>${esc(parId(prevu.id).name)}</b> pour ${soir ? 'ce soir' : 'aujourd’hui'}. <button class="b" data-a="po-porte" data-id="${esc(prevu.id)}" data-n="${poNb(poSprays(parId(prevu.id), poUi, ui.meteo ? meteoA(ui.meteo, quand).temp : null))}" data-occ="${occ}">Je le porte</button></p>` : '';
  const pq = c => [...c.raisons.slice(0, 2), ...c.mais.slice(0, 1)].join(' ');
  if (franc) {
    const F = Object.entries(OCCASIONS[occ].poids).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]);
    return `${rappel}<section class="po-franc"><h2>Franchement, rien ne va pour ${PO_POUR[occ]}</h2>
      <p>${un.force > 1.6 && un.fit < 0 ? 'Tout est trop chaud ou trop marqué ici.' : 'Aucun de tes flacons ne colle vraiment.'} Le mieux est de ne rien mettre. Il te faudrait plutôt quelque chose de ${esc(liste(F.map(f => PO_CHERCHE[f] || 'boisé')).replace(/ et /, ' ou '))}.</p>
      <button class="b" data-a="q" data-q="${esc(PO_CHERCHE[F[0]] || 'frais')}">Voir des parfums de ce genre</button></section>
      ${poHeros(un.p, 'Si tu y tiens, le moins mauvais', `<p>${esc([un.raisons[0], un.mais[0] || ''].join(' '))}</p><p>${esc(occ === 'sport' || occ === 'voyage' ? `Un seul spray ${PO_OU[occ][0]}, pas plus.` : poDosage([1, 1], occ))}</p>`, bouton({...un, sprays: [1, 1]}, 'b') + `<button class="lien" data-a="po-non" data-id="${esc(un.p.id)}">Pas envie</button>`)}${reprise}`;
  }
  const cites = new Set([un.dits[0]?.[0]]), dit = c => { const x = c.dits.find(([f]) => !cites.has(f)) || c.dits[0]; if (!x) return c.raisons[0]; if (cites.has(x[0])) return `${x[2]}, dans le même esprit.`; cites.add(x[0]); return x[1]; };
  const ligne = (c, titre, texte) => `<li class="po-alt"><button class="ligne" data-a="fiche" data-id="${esc(c.p.id)}">${visuel(c.p)}<span><small><b>${titre}</b></small><strong>${esc(c.p.name)}</strong><small>${esc(texte)}${c.chaud && c.mais[0] ? ' ' + esc(c.mais[0]) : ''} ${esc(poMaj(poCombien(c.sprays)))}.</small></span></button>${bouton(c, 'b')}</li>`;
  const faible = !un.ok ? '<p>Ce n’est pas idéal pour l’occasion, mais c’est ce qui reste de mieux.</p>' : '';
  return `${rappel}${poHeros(un.p, `Pour ${PO_POUR[occ]}, ${PO_QUAND_TEXTE[quand]}`, `<p>${esc(pq(un))}</p>${faible}<p class="po-dose">${esc(poDosage(un.sprays, occ))}</p>`, bouton(un, 'b plein') + `<button class="b" data-a="po-non" data-id="${esc(un.p.id)}">Pas envie</button>`)}
    ${b || autre ? `<ul class="lignes po-alts">${b ? ligne(b, 'Plan B', `${dit(b)} ${poContraste(b.p, un.p)}`) : ''}${autre && !b ? ligne(autre, 'Pour changer', `${dit(autre)} ${poOubli(autre) ? (autre.p.worn?.length ? `Pas porté depuis le ${dateFR(autre.p.worn[autre.p.worn.length - 1] + 'T12:00')}.` : poContraste(autre.p, un.p)) : poContraste(autre.p, un.p)}`) : ''}</ul>` : ''}${reprise}`;
}
const poHeros = (p, titre, corps, boutons) => `<section class="jour po-heros"><button class="jour-fl" data-a="fiche" data-id="${esc(p.id)}" aria-label="Ouvrir ${esc(p.name)}">${visuel(p)}</button><div><h2>${titre}</h2><p class="gros">${esc(p.name)}</p>${corps}<div class="rang">${boutons}</div></div></section>`;

/* ---------- raconte ta sortie (Gemini) ---------- */
function poRecit() {
  return `<details class="plus po-recit" data-ap="recit"${apUi.ouverts.recit || poUi.ia ? ' open' : ''}><summary>Raconter ma sortie au Nez</summary>${S.geminiKey ? `<p class="def">Quelques mots suffisent : où, avec qui, l’ambiance. Le Nez choisit parmi tes flacons.</p>
    <form data-f="po-recit"><textarea name="t" rows="2" data-c="po-recit" aria-label="Raconte ta sortie" placeholder="Anniversaire dans un bar, il y aura du monde">${esc(poUi.recit)}</textarea><button class="b plein"${poUi.ia?.charge ? ' disabled' : ''}>Demander au Nez</button></form>`
    : '<p class="def">Écris « anniversaire dans un bar, il y aura du monde » et l’IA choisit parmi tes flacons. Il faut une clé Gemini, gratuite.</p><button class="b" data-a="reglages">Mettre ma clé</button>'}
    <div id="po-ia" aria-live="polite">${poIa()}</div></details>`;
}
function poIa() {
  const r = poUi.ia; if (!r) return '';
  if (r.charge) return '<p class="charge">Le Nez regarde tes flacons…</p>';
  if (r.err) return `<p class="err">${esc(r.err)}</p><p class="def">Le choix du haut reste valable.</p>`;
  const futur = poDemain(r.quand), s = r.sup && [parId(r.sup.base), parId(r.sup.accent)];
  return `<ul class="lignes po-alts">${r.choix.map(c => { const p = parId(c.id); return p ? `<li class="po-alt"><button class="ligne" data-a="fiche" data-id="${esc(p.id)}">${visuel(p)}<span><strong>${esc(p.name)}</strong><small>${esc(c.pourquoi)}</small><small>${c.sprays} spray${c.sprays > 1 ? 's' : ''}${c.ou ? ' : ' + esc(c.ou) : ''}</small></span></button>${futur ? `<button class="b" data-a="po-prevoir" data-id="${esc(p.id)}" data-q="${esc(r.quand)}">Je le prévois</button>` : `<button class="b" data-a="po-porte" data-id="${esc(p.id)}" data-n="${c.sprays}" data-occ="${esc(r.occ)}" data-q="${esc(r.quand)}">Je le porte</button>`}</li>` : ''; }).join('')}</ul>
    ${s?.[0] && s[1] ? `<p><b>À superposer, si tu veux :</b> ${esc(s[0].name)} d’abord, puis une touche de ${esc(s[1].name)}. ${esc(r.sup.pourquoi)} <button class="lien" data-a="po-paire" data-x="${esc(s[0].id)}" data-y="${esc(s[1].id)}">Voir la paire</button></p>` : ''}${r.conseil ? `<div class="lui">${texteIA(r.conseil)}</div>` : ''}`;
}
/* le Nez peut inventer : on ne garde que ce qui est vraiment sur l'étagère */
function poTrouve(nom, maison) {
  if (typeof nom !== 'string' || !nom.trim()) return null;
  const p = possede({name: nom, house: String(maison || '')}), memes = collection().filter(x => mots(x.name).join('') === mots(nom).join(''));
  const q = p?.list === 'col' ? p : memes.length === 1 ? memes[0] : null;
  return q && q.level !== 0 ? q : null;
}
/* ses doses et ses superpositions passent par les mêmes règles que le calcul local */
function poLire(v, {quand, occ, lieu, temp = null}) {
  const vus = new Set(), txt = (x, n) => (typeof x === 'string' ? x.trim() : '').slice(0, n), o = Object.hasOwn(OCCASIONS, v?.occasion) ? v.occasion : occ, ou = ['dedans', 'dehors'].includes(v?.lieu) ? v.lieu : lieu;
  const choix = (Array.isArray(v?.choix) ? v.choix : []).map(c => { const p = poTrouve(c?.nom, c?.maison); if (!p || vus.has(p.id)) return null; vus.add(p.id); const max = Math.max(1, poSprays(p, {occ: o, lieu: ou}, temp)[1]); return {id: p.id, pourquoi: txt(c.pourquoi, 300), sprays: Math.max(1, Math.min(max, parseInt(c.sprays, 10) || max)), ou: txt(c.ou, 120)}; }).filter(Boolean).slice(0, 3);
  if (!choix.length) throw new Error('Le Nez n’a cité aucun flacon de ton étagère');
  const s = v.superposition, a = s && poTrouve(s.base), b = s && poTrouve(s.accent), q = a && b && a !== b ? paire(a, b) : null;
  return {quand, occ: o, choix, sup: q && !q.inconnu.length && q.avis >= 0 && q.x >= PO_NON ? {base: a.id, accent: b.id, pourquoi: txt(s.pourquoi, 300)} : null, conseil: txt(v.conseil, 500)};
}
function poMajIa() {
  const z = $('#po-ia'); if (!z || ui.vue !== 'porter') return;
  z.innerHTML = poIa(); guetter(z); const b = $('[data-f="po-recit"] .b'); if (b) b.disabled = !!poUi.ia?.charge;
}
async function poRaconter(t) {
  t = String(t || '').trim().slice(0, 600); poUi.recit = t; if (!t || poUi.ia?.charge) return;
  if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
  const {quand, lieu, occ} = poUi; poUi.ia = {charge: true}; poMajIa();
  try {
    const m = await meteo().catch(() => null), w = m && meteoA(m, quand), l = choisir({occ, quand, lieu, m}).filter(c => !poUi.non.has(c.p.id)), {bonnes, ratees} = poBilanPaires();
    const {v} = await gemini(dire(`Ma sortie : « ${t} ».
Quand : ${PO_QUAND_TEXTE[quand]}. Lieu : ${lieu}. Température dehors : ${w ? meteoTexte(w) + ' sur la période' : 'inconnue'}. Pluie : ${w ? (w.pluie ? 'oui' : 'non') : 'inconnue'}. Si mon récit dit autre chose, c'est lui qui compte.
Calcul de l'appli : pour « ${OCCASIONS[occ].nom} »${l.some(c => c.ok) ? '' : ', rien ne convient vraiment, le moins mauvais d’abord'} : ${l.slice(0, 3).map(poResume).join(' ; ') || 'aucun flacon'}. Meilleures superpositions : ${bonnes.join(' ; ') || 'aucune'}.${ratees.length ? ` Superpositions ratées : ${ratees.join(' ; ')}.` : ''}
Si tu t'en écartes, dis pourquoi en une phrase. Ne propose jamais une superposition ratée ou à éviter.
Choisis UNIQUEMENT parmi les flacons de « Sa collection », jamais un flacon à 0 %, une envie ou un essai. Du meilleur au moins bon, 3 au maximum. Réponds en JSON : {"occasion":"une clé parmi ${Object.keys(OCCASIONS).join('|')}","lieu":"dedans|dehors","choix":[{"nom":"nom exact","maison":"marque exacte","pourquoi":"25 mots maximum, cite ses notes","sprays":2,"ou":"zones du corps, 8 mots maximum"}],"superposition":{"base":"nom exact","accent":"nom exact","pourquoi":"20 mots maximum"},"conseil":"25 mots maximum"}. Mets null à "superposition" si rien ne s'y prête.`), {systeme: `${NEZ}\n${brief()}`, temperature: .5});
    poUi.ia = poLire(v, {quand, occ, lieu, temp: w ? w.temp : null});
  } catch (e) { poUi.ia = {err: e.message}; }
  poMajIa();
}

/* ---------- le calcul de l'appli, en clair, pour l'IA ---------- */
const poResume = c => `${c.p.name} (${poCombien(c.sprays)})`;
function poBilanPaires() {
  const l = poPaires(poVivants()), n = (a, b) => `${a.name} + ${b.name}`;
  return {bonnes: [...l.filter(q => q.avis > 0), ...poMeilleures(l, 3)].slice(0, 3).map(q => n(q.un, q.deux)), ratees: etat.accords.filter(x => x.avis < 0 && parId(x.a) && parId(x.b)).map(x => n(parId(x.a), parId(x.b)))};
}
/* appelé par brief() : court, sans jamais lever d'erreur ni appeler brief() */
function poPourNez() {
  try {
    if (!poVivants().length) return '';
    const soir = new Date(); if (soir.getHours() >= 5) soir.setHours(20, 0, 0, 0);
    const pour = (quand, titre, d) => { const {occ, lieu} = poDefaut(d), l = choisir({occ, quand, lieu, m: ui.meteo}), bons = l.filter(c => c.ok); return `${titre} (${bas(OCCASIONS[occ].nom)}, ${lieu}) : ${bons.length ? bons.slice(0, 2).map(poResume).join(', sinon ') : 'rien ne convient vraiment'}.`; };
    const {bonnes, ratees} = poBilanPaires(), out = [pour('maintenant', 'Calcul de l’appli pour maintenant')];
    if (!poSoir('maintenant')) out.push(pour('soir', 'Pour ce soir', soir));
    if (ratees.length) out.push(`Superpositions ratées, à ne pas proposer : ${ratees.slice(-4).join(' ; ')}.`);
    if (bonnes.length) out.push(`Meilleures superpositions : ${bonnes.join(' ; ')}.`);
    let t = ''; for (const x of out) if (t.length + x.length + 1 < 700) t += (t ? ' ' : '') + x;
    return t;
  } catch { return ''; }
}

/* ---------- superposer ---------- */
const PO_BON = 1.55, PO_NON = .95;
const poCle = (a, b) => [a.id, b.id].sort().join('+');
const poAvis = (a, b) => etat.accords.find(x => x.id === poCle(a, b))?.avis || 0;
const poSansPyramide = p => !(p.top?.length || p.heart?.length || p.base?.length);
const poFond = p => { const F = familles(p); return (F.oud || 0) + (F.cuirfume || 0) + (F.ambre || 0) + (F.gourmand || 0); };
/* une explication ne doit pas citer une note qu'aucun des deux flacons ne contient */
const PO_CITES = ['rose', 'iris', 'poivre', 'cannelle', 'vanille', 'caramel', 'tabac', 'santal', 'cedre', 'jasmin', 'tubereuse', "fleur d'oranger", 'violette', 'prune', 'cerise', 'safran', 'the', 'cuir', 'musc', 'mousse', 'herbes?', 'fumee?s?'];
function poVrai(phrase, notes) {
  if (/sprays/.test(phrase)) return false;
  const n = plat(notes.join(', ')).replace(/poivre rose/g, 'poivre'), t = plat(phrase), cites = PO_CITES.filter(w => new RegExp(`\\b${w}\\b`).test(t)), ok = w => new RegExp(`\\b${w}\\b`).test(n);
  return !cites.length || (/ ou /.test(t) ? cites.some(ok) : cites.every(ok));
}
/* en double, ces familles saturent vite */
const PO_SATURE = ['gourmand', 'fruite', 'epice', 'ambre', 'fleurblanche', 'oud'];
/* Superposer, comme un parfumeur : un seul des deux a le premier rôle. Ce qui compte n'est pas la dose mais le caractère :
   épices chaudes, oud, cuir ou longue liste de notes se remarquent, même dans une eau de toilette. 0 : transparent, 3 : remplit la pièce */
function poPresence(p) {
  const F = familles(p), n = new Set(toutes(p).map(canon)).size;
  return poForce(p) + (F.oud > .08 ? .5 : 0) + (F.epice > .3 ? .35 : 0) + (F.cuirfume > .15 ? .2 : 0) + (n >= 10 ? .15 : 0) - (n && n <= 4 ? .1 : 0);
}
const PO_FORT = 1.55, PO_LEGER = 1.45;
function paire(a, b) {
  const FA = familles(a), FB = familles(b), l = []; let s = 0;
  for (const [f, x] of Object.entries(FA)) for (const [g, y] of Object.entries(FB)) { const [n, r] = accordFam(f, g); s += x * y * n; l.push({f, g, n, r, w: x * y}); }
  const pont = enCommun(a, b), lourd = Math.min(poFond(a), poFond(b)), sans = [a, b].filter(poSansPyramide), avis = poAvis(a, b), refus = [...new Set([...poRefus(a), ...poRefus(b)])];
  const inconnu = [a, b].filter(p => !toutes(p).length);
  let x = s + Math.min(.45, pont.reduce((t, k) => t + (BANALES[k] ? .08 : .22), 0)) - 4 * Math.max(0, lourd - .25) - 1.2 * PO_SATURE.reduce((t, f) => t + Math.min(FA[f] || 0, FB[f] || 0), 0) - .5 * refus.length;
  if (x > 0) x *= .93 ** sans.length;
  for (const p of [a, b]) if (p.rating && p.rating <= 2) x -= .4; else if (p.rating >= 4) x += .1;
  x += avis > 0 ? 1.5 : avis < 0 ? -3 : 0;
  const [un, deux] = poPresence(a) >= poPresence(b) ? [a, b] : [b, a], fort1 = poPresence(un) >= PO_FORT, fort2 = poPresence(deux) >= PO_FORT;
  /* deux premiers rôles : jamais conseillé, quelles que soient leurs notes. Un fort et un moyen : seulement si tout le reste est bon */
  if (avis <= 0) { if (fort1 && fort2) x = Math.min(x, .3); else if (fort1 && poPresence(deux) >= PO_LEGER) x -= .7; else if (!fort1 && !pont.some(k => !BANALES[k])) x -= .3; }
  const dose = fort1 ? [1, fort2 ? 1 : 2] : [2, 1];
  return {a, b, x, s, l, pont, lourd, sans, avis, refus, inconnu, un, deux, dose, fort1, fort2, separer: (fort1 && fort2) || (x < PO_BON && avis <= 0) || sans.length > 0};
}
const poPaires = l => l.flatMap((a, i) => l.slice(i + 1).map(b => paire(a, b))).filter(q => !q.inconnu.length).sort((p, q) => q.x - p.x);
const poVerdict = q => q.avis > 0 ? 'Réussi chez toi' : q.avis < 0 ? 'Raté chez toi' : q.x >= PO_BON ? 'À essayer' : q.x >= PO_NON ? 'Possible, sans évidence' : 'À éviter';
/* vus : explications déjà données dans la même liste, pour ne pas se répéter */
function poPourquoi(q, vus = new Set()) {
  const {a, b, l} = q, dit = [], nommer = (p, f, r = '') => { const n = poNotes(p, f, 9), t = plat(r); return n.sort((x, y) => t.includes(plat(y)) - t.includes(plat(x))).slice(0, 2); }, avec = (p, f, r) => nommer(p, f, r).length ? `${liste(nommer(p, f, r))} (${p.name})` : `le côté ${bas(FAMILLES[f].n)} (${p.name})`;
  const non = q.x < PO_NON && q.avis <= 0, tri = l.filter(c => non ? c.n < 0 : c.n > 0).sort((c, d) => d.w * Math.abs(d.n) - c.w * Math.abs(c.n)), cite = c => poNotes(a, c.f).length && poNotes(b, c.g).length, vrai = c => poVrai(c.r, [...poNotes(a, c.f, 9), ...poNotes(b, c.g, 9)]);
  const poids = c => c.w * Math.abs(c.n), bon = tri.filter(c => cite(c) && vrai(c)), c = bon.find(c => !vus.has(c.r) && poids(c) >= .4 * poids(bon[0])) || bon[0] || tri.find(cite) || tri[0];
  const FA = familles(a), FB = familles(b), [sat, part] = PO_SATURE.map(f => [f, Math.min(FA[f] || 0, FB[f] || 0)]).sort((x, y) => y[1] - x[1])[0];
  if (non && (part >= .3 || (part >= .12 && q.lourd <= .35)) && poNotes(a, sat).length && poNotes(b, sat).length) dit.push(`${poMaj(avec(a, sat))} et ${avec(b, sat)} : ${accordFam(sat, sat)[1].replace(/^Deux/, 'deux')}`);
  else if (non && q.fort1 && q.fort2) dit.push(`${q.un.name} et ${q.deux.name} ont tous les deux beaucoup de caractère. Portés ensemble, ils se battent au lieu de se compléter.`);
  else if (non && q.lourd > .35) {
    const g = p => { const F = familles(p), f = ['gourmand', 'ambre', 'oud', 'cuirfume'].sort((x, y) => (F[y] || 0) - (F[x] || 0))[0]; return avec(p, f); };
    dit.push(`Deux parfums puissants : ${g(a)} d’un côté, ${g(b)} de l’autre. Ensemble, ça devient vite lourd.`);
  } else if (c) dit.push(`${poMaj(avec(a, c.f, c.r))} avec ${avec(b, c.g, c.r)}. ${vrai(c) ? c.r : non ? 'Les deux se gênent plus qu’ils ne s’aident.' : c.n > 2 ? 'Ce sont deux familles qui vont bien ensemble.' : 'Ça peut marcher, avec peu de sprays.'}`);
  else if (non) dit.push('Rien ne les relie vraiment : leurs familles s’ignorent, le résultat risque d’être brouillon.');
  if (c) vus.add(c.r);
  const pont = q.pont.filter(k => NOTES[k] && !PO_TECHNIQUES.has(k)).slice(0, 2).map(k => bas(nomNote(k)));
  if (pont.length && !non) dit.push(`${pont.length > 1 ? 'Notes communes' : 'Note commune'} : ${liste(pont)}.`);
  if (q.refus.length) dit.push(`Attention, il y a une note que tu n’aimes pas : ${liste(q.refus.map(k => bas(nomNote(k))))}.`);
  return dit.join(' ');
}
const poSpraysDe = (n, p) => `${n} spray${n > 1 ? 's' : ''} ${de(p.name)}`;
function poEtapes(q) {
  const {un, deux, dose, separer} = q;
  return `<ol class="po-etapes"><li>${esc(poMaj(poSpraysDe(dose[0], un)))} sur la poitrine${dose[0] === 1 && q.fort1 ? ' : un seul, car c’est a priori le plus puissant' : ' : c’est a priori le plus présent des deux'}.</li>
    <li>${separer ? `${esc(poMaj(poSpraysDe(dose[1], deux)))} sur ${dose[1] > 1 ? 'les poignets' : 'un poignet'}, à part : ils se mélangent dans l’air, pas sur la peau.` : `Laisse sécher une minute, puis ${esc(poSpraysDe(dose[1], deux))} par-dessus.`}</li></ol>`;
}
/* dans le journal, « p » est celui qui reçoit le plus de sprays, « avec » compte pour un seul */
const poPortPaire = q => { const [p, avec, n] = q.dose[1] > q.dose[0] ? [q.deux, q.un, q.dose[1]] : [q.un, q.deux, q.dose[0]]; return {p, avec, n}; };
const poPortee = (a, b) => portsDuJour().filter(j => j.avec && [j.p, j.avec].sort().join('+') === poCle(a, b)).pop();
const poDuo = (a, b) => `<div class="po-duo">${[a, b].map(p => `<button data-a="fiche" data-id="${esc(p.id)}" aria-label="Ouvrir ${esc(p.name)}">${visuel(p)}</button>`).join('<i aria-hidden="true">+</i>')}</div>`;
function poPaireHTML(q, complet, vus) {
  const {a, b} = q, d = `data-x="${esc(a.id)}" data-y="${esc(b.id)}"`, noms = `${esc(q.un.name)} et ${esc(q.deux.name)}`;
  if (q.inconnu.length) return `${poDuo(a, b)}<h3>${noms}</h3><p>Je ne connais pas les notes de ${esc(liste(q.inconnu.map(p => p.name)))}, je ne peux pas juger cette paire. Complète sa fiche, ou essaie un spray de chaque sur deux poignets différents.</p>${complet ? poAvisHTML(q, d) : ''}`;
  const non = q.x < PO_NON && q.avis <= 0, port = poPortee(a, b);
  return `${poDuo(q.un, q.deux)}<h3>${noms}</h3>${complet || q.avis ? `<p class="po-verdict">${poVerdict(q)}</p>` : ''}<p>${esc(poPourquoi(q, vus))}</p>${non ? '<p class="def">Si tu veux quand même essayer : un spray de chaque, sur deux poignets différents, chez toi.</p>' : poEtapes(q)}
    ${q.sans.length && !non ? `<p class="def">${esc(liste(q.sans.map(p => p.name)))} : la marque ne donne pas le détail tête, cœur, fond (ce qu’on sent au début, au milieu, à la fin). Mon avis est donc moins sûr.</p>` : ''}
    <div class="rang">${non && !port ? '' : `<button class="b${complet ? ' plein' : ''}" data-a="po-porte-paire" ${d}>${port ? 'C’est noté (annuler)' : 'Je le porte comme ça'}</button>`}${complet ? '' : `<button class="lien" data-a="po-paire" ${d}>Donner mon avis</button>`}</div>${complet ? poAvisHTML(q, d) : ''}`;
}
function poAvisHTML(q, d) {
  const r = poUi.nez[poCle(q.a, q.b)];
  return `<div class="rang" role="group" aria-label="Ton avis sur cette paire"><span>Tu l’as essayée ?</span>${[[1, 'Réussi'], [-1, 'Raté']].map(([v, t]) => `<button class="b${q.avis === v ? ' plein' : ''}" data-a="po-avis" data-v="${v}" ${d} aria-pressed="${q.avis === v}">${t}</button>`).join('')}</div>
    <div aria-live="polite">${r?.t ? `<div class="lui po-nez">${texteIA(r.t)}</div>` : r?.err ? `<p class="err">${esc(r.err)}</p>` : ''}</div>${r?.t ? '' : `<button class="b" data-a="po-nez" ${d}${r?.charge ? ' disabled' : ''}>${r?.charge ? 'Le Nez réfléchit…' : 'Demander au Nez'}</button>`}`;
}
/* 4 paires au plus ; un flacon déjà cité laisse la place aux autres */
function poMeilleures(l, n = 4) {
  const vus = {}, out = [], reste = l.filter(q => !q.avis && q.x >= PO_BON), y = q => q.x - .6 * ((vus[q.a.id] || 0) + (vus[q.b.id] || 0));
  while (out.length < n && reste.length) { reste.sort((p, q) => y(q) - y(p)); const q = reste.shift(); out.push(q); for (const p of [q.a, q.b]) vus[p.id] = (vus[p.id] || 0) + 1; }
  return out;
}
const poCourt = (q, p, vus) => { const o = q.a === p ? q.b : q.a; return `<li><button class="ligne" data-a="po-paire" data-x="${esc(p.id)}" data-y="${esc(o.id)}">${visuel(o)}<span><strong>${esc(o.name)}</strong><small>${esc(poPourquoi(q, vus))}</small></span></button></li>`; };
function poSuperposer() {
  const col = poVivants(), intro = '<p class="def">Superposer, ou « layering », c’est porter deux parfums en même temps pour créer une odeur à toi. Essaie d’abord un jour où tu restes à la maison.</p>';
  if (col.length < 2) return `${intro}<p class="note-vide">Il te faut au moins deux flacons qui ne sont pas vides.</p><button class="b" data-vue="chercher">Chercher un parfum</button>`;
  const l = poPaires(col), oui = l.filter(q => q.avis > 0), a = col.find(p => p.id === poUi.a), b = a && col.find(p => p.id === poUi.b && p !== a);
  const choix = (k, val, vide, sauf) => `<select data-c="po-${k}"><option value="">${vide}</option>${[...col].sort((x, y) => x.name.localeCompare(y.name, 'fr')).filter(p => p !== sauf).map(p => `<option value="${esc(p.id)}"${val === p ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
  if (S.geminiKey && !poMix() && !poUi.mix) setTimeout(poDemanderMix, 0);
  let depuis = '';
  if (a && b) depuis = `<div class="po-paire">${poPaireHTML(paire(a, b), true)}</div>`;
  else if (a && !toutes(a).length) depuis = `<p class="note-vide">Je ne connais pas les notes de ${esc(a.name)}. Complète sa fiche et je pourrai te répondre.</p>`;
  else if (a) {
    const dits = new Set(), siens = l.filter(q => q.a === a || q.b === a), ok = siens.filter(q => q.x >= PO_BON).slice(0, 3), non = siens.filter(q => q.x < PO_NON).reverse().slice(0, 3);
    depuis = `<h3>À essayer avec</h3>${ok.length ? `<ul class="lignes">${ok.map(q => poCourt(q, a, dits)).join('')}</ul>` : '<p class="def">Rien d’évident sur ton étagère. Il est peut-être mieux seul.</p>'}${non.length ? `<h3>À éviter avec</h3><ul class="lignes">${non.map(q => poCourt(q, a, dits)).join('')}</ul>` : ''}`;
  }
  return `${intro}<section class="po-depart"><h2>Je pars de</h2><div class="po-deux"><label>Un flacon${choix('a', a, 'Choisis un flacon')}</label>${a ? `<label>Avec lequel ?${choix('b', b, 'Voir tous les autres', a)}</label>` : ''}</div>${depuis}</section>
    ${oui.length ? `<h2 class="petit">Tes réussites</h2><ul class="cartes po-cartes">${oui.map(q => `<li>${poPaireHTML(q)}</li>`).join('')}</ul>` : ''}
    <h2 class="petit">À essayer dans ta collection</h2><div id="po-mix" aria-live="polite">${poMixHTML()}</div>`;
}
/* ---------- le parfumeur (Gemini) : il regarde toute la collection, les règles du dessus vérifient ce qu'il propose ---------- */
const PO_METIER = `Tu es parfumeur de métier, formé à Grasse, vingt ans de composition, et tu fais aussi du layering sur mesure en boutique. Tu juges un mélange comme une formule, jamais comme une addition de jolies notes.
Ta méthode, dans l'ordre :
1. Pour chaque flacon, trouve son rôle : premier rôle (oud, cuir, ambre lourd, gourmand dense, épices chaudes, extrait) ou second rôle (musc, agrume, fruit clair, fleur simple, bois sec, vert, marin). La liste des notes compte moins que l'odeur réelle que tu connais de ce parfum ou de celui dont il s'inspire.
2. Un mélange réussi a un seul premier rôle, plus un parfum plus simple et plus léger qui lui apporte ce qui lui manque : de l'air, du fruit, du propre, du crémeux ou un fond.
3. Interdits : deux parfums puissants ensemble ; deux gourmands denses ; deux ambrés lourds ; un oud avec un autre parfum épicé ou cuiré ; un marin avec un ambré ; deux parfums déjà complets et complexes qui se brouillent.
4. Vérifie l'évolution : ce que ça sent au début, puis après deux heures quand il ne reste que les deux fonds. Si les fonds se gênent, tu refuses.
5. Cherche un pont, une note ou une matière commune, ou un contraste connu en parfumerie (rose et oud, fruit rouge et patchouli, agrume et bois, vanille et santal, musc et fleur).
6. Dose : un seul spray du premier rôle, sur la poitrine, en premier ; le second rôle ensuite, un ou deux sprays, ailleurs ou par-dessus.
Sois difficile. Un parfum réussi se porte très bien seul : si une seule paire vaut le coup, n'en donne qu'une ; si aucune, n'en donne aucune et dis-le.`;
const poCleMix = () => poVivants().map(p => [p.id, p.rating || 0, toutes(p).length].join(':')).sort().join(',') + '|' + etat.accords.map(x => x.id + x.avis).sort().join(',') + '|' + bs2(Object.keys(etat.gouts).filter(k => etat.gouts[k] < 0));
const bs2 = l => l.sort().join(',');
function poMix() { const v = poMemoire.lire('sg_melanges'); return v?.cle === poCleMix() ? v : null; }
function poLireMix(v) {
  const vus = new Set(), t = (x, n) => typeof x === 'string' ? x.trim().slice(0, n) : '', n = (x, d) => Math.max(1, Math.min(2, parseInt(x, 10) || d));
  const l = (Array.isArray(v?.melanges) ? v.melanges : []).map(m => {
    const a = poTrouve(m?.premier), b = poTrouve(m?.second); if (!a || !b || a === b || vus.has(poCle(a, b))) return null;
    const q = paire(a, b); if ((q.fort1 && q.fort2 && q.avis <= 0) || q.avis < 0 || (+m.note || 0) < 7) return null;
    vus.add(poCle(a, b)); return {a: a.id, b: b.id, na: q.fort1 || poPresence(a) >= PO_LEGER ? 1 : n(m.sprays_premier, 1), nb: n(m.sprays_second, 1), effet: t(m.effet, 140), pq: t(m.pourquoi, 260), ou: t(m.ou, 160), quand: t(m.quand, 80), note: +m.note};
  }).filter(Boolean).sort((x, y) => y.note - x.note).slice(0, 3);
  return {l, mot: t(v?.mot, 300), non: (Array.isArray(v?.eviter) ? v.eviter : []).map(m => { const a = poTrouve(m?.un), b = poTrouve(m?.deux); return a && b && a !== b ? {a: a.id, b: b.id, pq: t(m.pourquoi, 160)} : null; }).filter(Boolean).slice(0, 3)};
}
async function poDemanderMix() {
  if (poUi.mix?.charge) return; const cle = poCleMix(); poUi.mix = {charge: 1};
  const carte = p => `- ${p.name} (${p.house})${p.conc ? ', ' + bas(p.conc) : ''}${p.kind === 'dupe' && p.ref?.name ? `, inspiré de ${p.ref.name} (${p.ref.house})` : ''} : tête ${(p.top || []).map(nomNote).join(', ') || '?'} ; cœur ${(p.heart || []).map(nomNote).join(', ') || '?'} ; fond ${(p.base || []).map(nomNote).join(', ') || '?'}${p.notes?.length ? ' ; autres ' + p.notes.map(nomNote).join(', ') : ''}. Présence estimée ${poPresence(p).toFixed(1)} sur 3${p.rating ? `. Il le note ${p.rating} sur 5` : ''}`;
  try {
    const rate = etat.accords.filter(x => parId(x.a) && parId(x.b)).map(x => `${parId(x.a).name} + ${parId(x.b).name} : ${x.avis > 0 ? 'réussi' : 'raté'}`);
    const {v} = await gemini(dire(`Mes flacons :\n${poVivants().map(carte).join('\n')}\n${rate.length ? `Déjà essayé : ${rate.join(' ; ')}.\n` : ''}Quels mélanges de deux flacons vaudraient vraiment le coup ? Donne au maximum 3 mélanges notés 7 sur 10 ou plus, et jusqu'à 3 paires à éviter parmi celles qui pourraient me tenter. Je débute : phrases simples, tutoiement, pas de jargon.
Réponds en JSON, en réfléchissant d'abord dans "roles" : {"roles":[{"nom":"","role":"premier ou second","odeur":"8 mots maximum"}],"melanges":[{"premier":"nom exact","second":"nom exact","note":8,"effet":"ce que ça sent ensemble, 12 mots maximum","pourquoi":"30 mots maximum","sprays_premier":1,"sprays_second":1,"ou":"où et dans quel ordre, 20 mots maximum","quand":"8 mots maximum"}],"eviter":[{"un":"nom exact","deux":"nom exact","pourquoi":"15 mots maximum"}],"mot":"ton avis général, 30 mots maximum"}`), {systeme: PO_METIER, temperature: .3, modeles: ['gemini-3.5-flash', ...MODELES]});
    poUi.mix = {cle, t: now(), ...poLireMix(v)}; poMemoire.ecrire('sg_melanges', poUi.mix);
  } catch (e) { poUi.mix = {err: e.message}; }
  if (ui.vue === 'melanger') { const z = $('#po-mix'); if (z) { z.innerHTML = poMixHTML(); guetter(z); } }
}
function poMixHTML() {
  const r = poMix() || poUi.mix, local = () => { const vus = new Set(), top = poMeilleures(poPaires(poVivants()), 3); return top.length ? `<ul class="cartes po-cartes">${top.map(q => `<li>${poPaireHTML(q, false, vus)}</li>`).join('')}</ul>` : '<p class="note-vide">Aucune paire ne sort du lot. Tes parfums se portent mieux seuls pour l’instant.</p>'; };
  if (r?.charge) return '<p class="charge">Le parfumeur étudie tes flacons, une vingtaine de secondes…</p>';
  if (!r?.l) return `${r?.err ? `<p class="err">${esc(r.err)}</p><p><button class="b" data-a="po-mix">Redemander au parfumeur</button></p><p class="def">En attendant, d’après les règles de l’appli :</p>` : ''}${local()}`;
  const l = r.l.filter(m => parId(m.a) && parId(m.b)), non = r.non.filter(m => parId(m.a) && parId(m.b));
  return `${r.mot ? `<p class="po-mot">${esc(r.mot)}</p>` : ''}${l.length ? `<ul class="cartes po-cartes">${l.map(m => { const a = parId(m.a), b = parId(m.b), d = `data-x="${esc(a.id)}" data-y="${esc(b.id)}"`, port = poPortee(a, b); return `<li>${poDuo(a, b)}<h3>${esc(a.name)} et ${esc(b.name)}</h3><p class="po-verdict">${esc(m.effet)}</p><p>${esc(m.pq)}</p>
      <ol class="po-etapes"><li>${esc(poMaj(poSpraysDe(m.na, a)))} d’abord.</li><li>Puis ${esc(poSpraysDe(m.nb, b))}.</li></ol>${m.ou ? `<p class="def">${esc(m.ou)}</p>` : ''}${m.quand ? `<p class="def">Quand : ${esc(bas(m.quand))}</p>` : ''}
      <div class="rang"><button class="b" data-a="po-porte-paire" ${d}>${port ? 'C’est noté (annuler)' : 'Je le porte comme ça'}</button><button class="lien" data-a="po-paire" ${d}>Donner mon avis</button></div></li>`; }).join('')}</ul>` : '<p>Il ne te conseille aucun mélange avec les flacons que tu as : portés seuls, ils sont meilleurs.</p>'}
    ${non.length ? `<h2 class="petit">À éviter</h2><ul class="po-non">${non.map(m => `<li><b>${esc(parId(m.a).name)} et ${esc(parId(m.b).name)}</b> ${esc(m.pq)}</li>`).join('')}</ul>` : ''}
    <p class="prov">Avis de l’IA dans le rôle d’un parfumeur, vérifié par les règles de l’appli : jamais deux parfums puissants ensemble. <button class="lien" data-a="po-mix">Redemander</button></p>`;
}
function poOuvrirPaire(a, b) {
  const r = ouverte?.id && [a, b].includes(ouverte) ? ouverte : null;
  feuille(`${r ? `<button class="lien" data-a="retour-fiche">Retour à ${esc(r.name)}</button>` : ''}<div class="po-paire" id="po-paire" data-x="${esc(a.id)}" data-y="${esc(b.id)}">${poPaireHTML(paire(a, b), true)}</div>`);
}
/* remet à jour la paire partout où elle est affichée, sans fermer ni remonter la feuille */
function poMajPaire(a, b, bouton) {
  const z = $('#po-paire'), ici = z && $('#feuille').open && z.dataset?.x && [z.dataset.x, z.dataset.y].sort().join('+') === poCle(a, b);
  if (ici) { z.innerHTML = poPaireHTML(paire(a, b), true); guetter(z); }
  if (ui.vue === 'melanger') rendre();
  const d = bouton?.dataset; if (d) $$(`${ici ? '#po-paire' : '#vue'} [data-a="${d.a}"]`).find(x => x.dataset.x === d.x && x.dataset.y === d.y && x.dataset.v === d.v)?.focus({preventScroll: true});
}
async function poNezPaire(a, b) {
  if (!S.geminiKey) { dire1("Ajoute d'abord ta clé Gemini"); return reglages(); }
  const k = poCle(a, b), q = paire(a, b); if (poUi.nez[k]?.charge) return; poUi.nez[k] = {charge: true}; poMajPaire(a, b);
  try {
    const {v} = await gemini(dire(`Je veux superposer ${a.name} (${a.house}) et ${b.name} (${b.house}). Mon calcul dit : « ${poVerdict(q)} ». Donne ton avis franc : est-ce que ça marche, lequel d'abord, combien de sprays de chaque, pour quel moment. Dis-le si tu le déconseilles. Réponds en JSON : {"avis":"60 mots maximum"}`), {systeme: `${NEZ}\n${brief()}`, temperature: .4});
    const t = typeof v?.avis === 'string' ? v.avis.trim() : ''; if (!t) throw new Error('Réponse vide, réessaie');
    poUi.nez[k] = {t: t.slice(0, 700)};
  } catch (e) { poUi.nez[k] = {err: e.message}; }
  poMajPaire(a, b);
}

/* ---------- carnet ---------- */
const poNomMois = m => new Date(m + '-15T12:00').toLocaleDateString('fr-FR', {month: 'long', year: 'numeric'});
const poDecaler = (m, n) => { const [a, b] = m.split('-').map(Number), d = new Date(a, b - 1 + n, 15); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const poJourTexte = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'});
function poBilan(m) {
  const n = {}; for (const j of etat.journal) if (j.d.startsWith(m)) for (const id of [j.p, j.avec]) if (id && parId(id)) (n[id] = n[id] || new Set()).add(j.d);
  const l = Object.entries(n).map(([id, s]) => [parId(id).name, s.size]).sort((a, b) => b[1] - a[1]), nom = poNomMois(m).replace(/ \d+$/, '');
  if (!l.length) return m === jourPort().slice(0, 7) ? 'Rien de noté ce mois-ci. Touche un jour pour ajouter ce que tu portais.' : `Rien de noté en ${nom}.`;
  const max = l[0][1], ex = l.filter(x => x[1] === max).map(x => x[0]);
  return `${l.length > 1 && max > 1 ? `Ton plus porté en ${nom} : ${ex.slice(0, 2).join(' et ')}, ${max} jours. ` : ''}${l.length > 1 ? `${l.length} flacons différents ce mois-là.` : `Un seul flacon en ${nom} : ${l[0][0]}, ${max} jour${max > 1 ? 's' : ''}.`}`;
}
const poOublies = () => poVivants().map(p => ({p, der: (p.worn || []).slice(-1)[0] || ''})).filter(o => !o.der || poEcart(jourPort(), o.der) > 30).sort((a, b) => a.der < b.der ? -1 : a.der > b.der ? 1 : (b.p.rating || 0) - (a.p.rating || 0));
function poCarnet() {
  const auj = jourPort(); if (!poUi.mois) poUi.mois = auj.slice(0, 7); if (!poUi.jour) poUi.jour = auj;
  const m = poUi.mois, [an, mo] = m.split('-').map(Number), vide = (new Date(an, mo - 1, 1).getDay() + 6) % 7, nb = new Date(an, mo, 0).getDate(), par = {};
  for (const j of etat.journal) if (j.d.startsWith(m)) (par[j.d] = par[j.d] || []).push(j);
  const jours = Array.from({length: nb}, (_, i) => {
    const d = `${m}-${String(i + 1).padStart(2, '0')}`, l = (par[d] || []).sort((x, y) => x.at - y.at), ps = l.flatMap(j => [parId(j.p), parId(j.avec)]).filter(Boolean);
    return `<button data-a="po-jour" data-d="${d}" aria-pressed="${poUi.jour === d}"${d > auj ? ' disabled' : ''}${d === auj ? ' class="auj"' : ''} aria-label="${esc(poJourTexte(d))}${ps.length ? ' : ' + esc(liste(ps.map(p => p.name))) : ', rien de noté'}"><span>${i + 1}</span>${ps[0] ? visuel(ps[0]) : ''}${ps.length > 1 ? `<b>+${ps.length - 1}</b>` : ''}</button>`;
  }).join('');
  const ob = poOublies();
  return `<div class="po-mois"><button class="b" data-a="po-mois" data-v="-1" aria-label="Mois précédent">‹</button><h2 aria-live="polite">${esc(poMaj(poNomMois(m)))}</h2><button class="b" data-a="po-mois" data-v="1" aria-label="Mois suivant"${m >= auj.slice(0, 7) ? ' disabled' : ''}>›</button></div>
    <div class="po-cal">${['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(j => `<i aria-hidden="true">${j}</i>`).join('')}${'<i></i>'.repeat(vide)}${jours}</div>
    <p class="po-bilan">${esc(poBilan(m))}</p>${poUi.jour.startsWith(m) ? poJourHTML(poUi.jour) : ''}
    ${ob.length ? `<h2 class="petit">Flacons oubliés</h2><p class="def">Rien dans ton carnet pour eux depuis plus de 30 jours.</p><ul class="lignes">${ob.slice(0, 4).map(o => ligneHTML(o.p, o.der ? `Porté pour la dernière fois le ${dateFR(o.der + 'T12:00')}` : `Pas encore dans ton carnet${o.p.seasons?.length ? `. À sortir ${esc(liste(o.p.seasons.filter(s => SAISONS[s]).map(poEnSaison)))}` : ''}`)).join('')}</ul>${ob.length > 4 ? `<p class="def">Et ${ob.length - 4} autre${ob.length > 5 ? 's' : ''} : ${esc(liste(ob.slice(4, 12).map(o => o.p.name)))}.</p>` : ''}` : collection().length ? '<p class="def">Aucun flacon oublié : tu as tout porté depuis un mois.</p>' : ''}`;
}
function poJourHTML(d) {
  const l = portsDuJour(d), col = [...collection()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return `<section class="po-jour"><h3>${esc(poMaj(poJourTexte(d)))}</h3>${l.length ? `<ul class="lignes">${l.map(j => { const p = parId(j.p), q = parId(j.avec); return `<li class="po-port">${p ? visuel(p) : ''}<span><strong>${esc(p?.name || 'Parfum retiré')}${q ? ` avec ${esc(q.name)}` : ''}</strong><small>${esc([j.h === 'soir' ? 'Soir' : 'Journée', OCCASIONS[j.occ]?.nom && bas(OCCASIONS[j.occ].nom), j.sprays && `${j.sprays} spray${j.sprays > 1 ? 's' : ''}`, j.tenue > 0 ? 'a tenu' : j.tenue < 0 ? 'n’a pas tenu' : '', j.fort > 0 && 'trop fort', j.compl && 'un compliment'].filter(Boolean).join(', '))}</small></span><button class="lien" data-a="po-oter" data-j="${esc(j.id)}" aria-label="Retirer ${esc(p?.name || 'ce port')}">Retirer</button></li>`; }).join('')}</ul>` : '<p class="def">Rien de noté ce jour-là.</p>'}
    ${col.length ? `<form data-f="po-ajout" data-d="${d}" class="po-ajout"><label>Ajouter un parfum porté ce jour-là<select name="p" required><option value="">Choisis un flacon</option>${col.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label><div class="onglets" role="group" aria-label="Moment">${[['jour', 'Journée'], ['soir', 'Soir']].map(([k, t]) => `<button type="button" data-a="po-moment" data-v="${k}" aria-pressed="${poUi.h === k}">${t}</button>`).join('')}</div><button class="b plein">Ajouter</button></form>` : ''}</section>`;
}

/* ---------- le retour après un port ---------- */
/* fin estimée : 18 h pour la journée, minuit pour le soir */
const poFin = j => new Date(j.d + (j.h === 'soir' ? 'T23:59' : 'T18:00')).getTime();
function poAnoter(t = now()) {
  if (poMemoire.lire('sg_po_tard') === jourPort(t)) return null;
  return etat.journal.filter(j => !j.vu && parId(j.p) && t - poFin(j) >= 3 * 36e5 && t - poFin(j) < 4 * JOUR).sort((x, y) => poFin(y) - poFin(x) || y.at - x.at)[0] || null;
}
function poRetour(j = poAnoter()) {
  if (!j) return '';
  const p = parId(j.p), q = parId(j.avec), ec = poEcart(jourPort(), j.d), quand = ec === 0 ? 'aujourd’hui' : ec === 1 ? (j.h === 'soir' ? 'hier soir' : 'hier') : poJourTexte(j.d).split(' ')[0] + (j.h === 'soir' ? ' soir' : '');
  const oui = (k, v, t, aide) => `<button class="b${j[k] === v ? ' plein' : ''}" data-a="po-dit" data-k="${k}" data-v="${v}" aria-pressed="${j[k] === v}" aria-label="${aide}">${t}</button>`;
  return `<section class="po-retour" data-j="${esc(j.id)}" aria-label="Ton retour"><h2>${esc(p.name)}${q ? ` et ${esc(q.name)}` : ''}, ${quand} : alors ?</h2>
    <div><span>Il a tenu ?</span>${oui('tenue', 1, 'Oui', 'Oui, il a tenu')}${oui('tenue', -1, 'Non', 'Non, il n’a pas tenu')}</div>
    <div><span>Trop fort ?</span>${oui('fort', 1, 'Oui', 'Oui, trop fort')}${oui('fort', -1, 'Non', 'Non, pas trop fort')}</div>
    <div><span>Un compliment ?</span>${oui('compl', 1, 'Oui', 'Oui, j’ai reçu un compliment')}</div>
    ${p.rating || q ? '' : `<div class="avis"><span>Tu l’aimes ?</span>${AP_AVIS.map(([v, l]) => `<button data-a="po-note" data-v="${v}" aria-label="${v} sur 5, ${l}">${v}</button>`).join('')}</div>`}
    <div class="po-fin"><button class="b" data-a="po-vu">Terminé</button><button class="lien" data-a="po-tard">Plus tard</button></div></section>`;
}
const poJ = b => etat.journal.find(j => j.id === b.closest('.po-retour')?.dataset.j);

/* ---------- la vue ---------- */
const poVide = () => '<p class="note-vide">Ajoute un premier flacon à ta collection, et je te dirai quand et comment le porter.</p><button class="b plein" data-vue="chercher">Chercher un parfum</button>';
function vPorter() {
  if (!collection().length) return `<section class="tete"><h1>Je mets quoi ?</h1></section>${poVide()}`;
  return `<section class="tete"><h1>Je mets quoi ?</h1></section>${poSortir()}${blocs('etagere')}
    ${poRecit()}<ul class="menus"><li><button data-vue="melanger"><b>Mélanger deux parfums</b><span>Les paires à essayer, et celles à éviter</span></button></li></ul>`;
}
const poPage = (titre, f, v = 'porter', nom = 'Aujourd’hui') => () => `<section class="tete">${remonter(v, nom)}<h1>${titre}</h1></section>${collection().length ? f() : poVide()}`;
Object.assign(VUES, {porter: vPorter, carnet: poPage('Mon carnet', poCarnet, 'orgue', 'Mes goûts'), melanger: poPage('Mélanger', poSuperposer)});
BLOCS.ficheBas.push(p => {
  if (!p.id || p.list !== 'col' || p.level === 0 || !toutes(p).length) return '';
  const vus = new Set(), l = poVivants().filter(x => x !== p && toutes(x).length).map(x => paire(p, x)).filter(q => q.x >= PO_BON).sort((a, b) => b.x - a.x).slice(0, 2);
  return l.length ? `<h3>À superposer avec</h3><p class="def">Les deux portés en même temps. Essaie d’abord chez toi.</p><ul class="lignes">${l.map(q => poCourt(q, p, vus)).join('')}</ul>` : '';
});
APRES.porter.push(() => {
  const c = $('#po-occ [aria-pressed="true"]'); if (c?.offsetLeft) $('#po-occ').scrollLeft = c.offsetLeft - 60;
  /* la vue peut se refaire pendant qu'on écrit (synchro, météo) : on rend le curseur */
  if (now() - poUi.saisi < 3000 && poUi.recit) { const z = $('.po-recit textarea'); z?.focus?.({preventScroll: true}); z?.setSelectionRange?.(poUi.recit.length, poUi.recit.length); }
  if ((!ui.meteo || now() - ui.meteo.t > 36e5) && now() - poUi.meteoVue > 6e5) {
    const avant = !!ui.meteo; poUi.meteoVue = now(); meteo().catch(() => null).then(m => { if ((m || !avant) && ui.vue === 'porter' && !$('#feuille').open && !/^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '')) rendre(); });
  }
});
document.addEventListener('input', e => { if (e.target.dataset?.c === 'po-recit') { poUi.recit = e.target.value; poUi.saisi = now(); } });

Object.assign(FORMS, {
  'po-recit': f => poRaconter(f.elements.t.value),
  'po-ajout': f => {
    const p = parId(f.elements.p.value), d = f.dataset.d; if (!p) return dire1('Choisis un flacon');
    porter(p, {d, h: poUi.h, sprays: 3}); rendre(); dire1(`${p.name} ajouté`);
  }
});
Object.assign(CHAMPS, {'po-a': t => { poUi.a = t.value; poUi.b = ''; rendre(); }, 'po-b': t => { poUi.b = t.value; rendre(); }});
const poDuoDe = b => [parId(b.dataset.x), parId(b.dataset.y)];
Object.assign(A, {
  'po-changer': () => { poUi.regle = !poUi.regle; rendre(); $('[data-a="po-changer"]')?.focus?.({preventScroll: true}); },
  'po-choix': b => {
    const {k, v} = b.dataset; poRegler(); poUi.touche = true; poUi.toucheT = now(); poUi.pose = ''; poUi[k] = v;
    if (k === 'occ') poUi.occTouche = true; else if (k === 'quand' && !poUi.occTouche) { const d = poDefaut(poDate(v)); poUi.occ = d.occ; if (!poUi.lieuTouche) poUi.lieu = d.lieu; } else if (k === 'lieu') poUi.lieuTouche = true;
    rendre(); $(`[data-a="po-choix"][data-v="${b.dataset.v}"]`)?.focus?.({preventScroll: true}); 
  },
  'po-non': b => { poUi.non.add(b.dataset.id); poUi.toucheT = now(); poUi.touche = true; rendre(); },
  'po-reprendre': () => { poUi.non.clear(); rendre(); },
  'po-porte': b => {
    const p = parId(b.dataset.id), quand = b.dataset.q || poUi.quand; if (!p || poDemain(quand)) return;
    const n = +b.dataset.n || 2, j = porter(p, {h: poSoir(quand) ? 'soir' : 'jour', sprays: n, d: jourPort(), ...(b.dataset.occ ? {occ: b.dataset.occ} : {})});
    poUi.pose = j.id; poUi.touche = true; poUi.toucheT = now(); const v = poPrevu(); if (v && v.d === j.d && v.h === j.h) poMemoire.ecrire('sg_prevu', null);
    rendre(); $('#po-res')?.scrollIntoView?.({block: 'nearest'}); dire1(`${p.name}, ${n} spray${n > 1 ? 's' : ''} : c’est noté`);
  },
  'po-annule': b => { const j = etat.journal.find(x => x.id === b.dataset.j); if (j) oterPort(j); poUi.pose = ''; rendre(); dire1('Annulé'); },
  'po-prevoir': b => {
    const v = poPrevu(), quand = b.dataset.q || poUi.quand, n = {id: b.dataset.id, d: poJourDe(quand), h: poSoir(quand) ? 'soir' : 'jour', occ: poUi.occ}, meme = v && v.id === n.id && v.d === n.d && v.h === n.h;
    poMemoire.ecrire('sg_prevu', meme ? null : n); rendre(); dire1(meme ? 'Annulé' : `Prévu pour ${PO_QUAND_TEXTE[quand]}. Je te le rappellerai ici, sur cet appareil.`);
  },
  'po-paire': b => { const [x, y] = poDuoDe(b); if (x && y) poOuvrirPaire(x, y); },
  'po-porte-paire': b => {
    const [x, y] = poDuoDe(b); if (!x || !y) return; const j = poPortee(x, y), {p, avec, n} = poPortPaire(paire(x, y));
    if (j) oterPort(j); else porter(p, {avec: avec.id, sprays: n});
    poMajPaire(x, y, b); dire1(j ? 'Annulé' : 'C’est noté. Reviens dire si c’était réussi.');
  },
  'po-avis': b => {
    const [x, y] = poDuoDe(b), id = x && y && poCle(x, y), v = +b.dataset.v, a = etat.accords.find(e => e.id === id); if (!id) return;
    etat.accords = etat.accords.filter(e => e.id !== id);
    if (a?.avis === v) etat.tomb[id] = now(); else etat.accords.push({id, a: x.id, b: y.id, note: '', ...a, avis: v, at: Math.max(now(), (etat.tomb[id] || 0) + 1)});
    garder(); poMajPaire(x, y, b);
  },
  'po-nez': b => { const [x, y] = poDuoDe(b); if (x && y) return poNezPaire(x, y); },
  'po-mois': b => { poUi.mois = poDecaler(poUi.mois, +b.dataset.v); const auj = jourPort(); poUi.jour = auj.startsWith(poUi.mois) ? auj : ''; if (!poUi.jour) poUi.jour = poUi.mois + '-01'; rendre(); $(`[data-a="po-mois"][data-v="${b.dataset.v}"]`)?.focus?.({preventScroll: true}); },
  'po-jour': b => { poUi.jour = b.dataset.d; rendre(); $(`[data-a="po-jour"][data-d="${b.dataset.d}"]`)?.focus?.({preventScroll: true}); },
  'po-moment': b => { poUi.h = b.dataset.v; for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); },
  'po-oter': b => { const j = etat.journal.find(x => x.id === b.dataset.j); if (j) { oterPort(j); rendre(); dire1('Port retiré'); } },
  'po-dit': b => {
    const j = poJ(b), k = b.dataset.k, v = +b.dataset.v, z = b.closest('.po-retour'); if (!j) return;
    modifierPort(j, {[k]: j[k] === v ? 0 : v}); z.outerHTML = poRetour(j); $(`.po-retour [data-k="${k}"][data-v="${v}"]`)?.focus?.({preventScroll: true});
  },
  'po-note': b => { const j = poJ(b), p = j && parId(j.p), z = b.closest('.po-retour'); if (!p) return; const v = +b.dataset.v; changer(p, {rating: v}); ui.conseils = {}; garder(); z.outerHTML = poRetour(j); dire1(`${p.name} : ${bas(AP_AVIS[v - 1][1])}`); },
  'po-vu': b => { const j = poJ(b), z = b.closest('.po-retour'); if (!j) return; modifierPort(j, {vu: 1}); z.outerHTML = poRetour(); dire1('Merci, j’en tiendrai compte'); },
  'po-tard': b => { poMemoire.ecrire('sg_po_tard', jourPort()); b.closest('.po-retour').outerHTML = ''; dire1('Je te redemanderai demain'); }
});
