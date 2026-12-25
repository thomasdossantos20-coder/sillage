/* Apprendre : noter ses flacons, comprendre ce qu'on aime, voir ce qui manque, lever ses doutes, s'entraîner.
   Tout est calculé ici à partir de la collection ; seules les idées pour combler un manque interrogent la base. */
'use strict';

const apUi = {pause: 0, avis: null, quiz: null, sale: false, ouverts: {}, vues: new Set(), idees: {}, retour: null, focusNez: false};
const AP_NB = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
const apNb = n => AP_NB[n] || String(n);
const apMaj = s => s.charAt(0).toUpperCase() + s.slice(1);
const apMele = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* les notes dont on peut parler à un débutant, avec leur article */
const AP_ART = {};
for (const [art, l] of Object.entries({
  'la ': 'bergamot,mandarin,clementine,verbena,apple,green apple,pear,peach,plum,cherry,sour cherry,strawberry,raspberry,blackberry,blueberry,pomegranate,fig,watermelon,mango,guava,banana,rhubarb,violet leaf,blackcurrant leaf,fig leaf,mint,spearmint,sage,lavender,moss,oakmoss,rose,damask rose,turkish rose,bulgarian rose,may rose,peony,violet,tuberose,orange blossom,cardamom,cinnamon,nutmeg,pink pepper,smoke,myrrh,vanilla,salty vanilla,praline,brown sugar,cream,tonka bean,hazelnut,pistachio,licorice,marshmallow,cotton candy,coconut,rice powder',
  'le ': 'lemon,lime,grapefruit,yuzu,neroli,petitgrain,blackcurrant,blackcurrant bud,lychee,melon,passion fruit,rosemary,basil,thyme,tea,green tea,black tea,geranium,freesia,magnolia,lily of the valley,jasmine,gardenia,lily,talc,soap,pepper,black pepper,clove,ginger,saffron,cedarwood,sandalwood,vetiver,patchouli,guaiac wood,cypriol,pine,cypress,leather,suede,tobacco,amberwood,labdanum,benzoin,balsam of peru,caramel,chocolate,dark chocolate,cacao,coffee,milk,honey,sugar,rum,whisky,cognac,musk,white musk,clean linen,cotton,salt',
  'l’': 'orange,sweet orange,bitter orange,blood orange,apricot,pineapple,eucalyptus,osmanthus,ylang-ylang,iris,heliotrope,amber,ambergris,incense,frankincense,almond,bitter almond,oud',
  'les ': 'citrus,red berries,tropical fruits,dried fruits,candied fruits,white flowers,dates,sea notes,aquatic accord,green notes'
})) for (const k of l.split(',')) if (NOTES[k]) AP_ART[k] = art;
const apNote = k => AP_ART[k] ? AP_ART[k] + bas(nomNote(k)) : 'la note ' + bas(nomNote(k));
const apPluriel = k => AP_ART[k] === 'les ';
/* une rose de Damas reste une rose : on compte ensemble les variantes d'une même note */
const AP_RACINES = {};
for (const [r, l] of Object.entries({rose: 'turkish rose,bulgarian rose,damask rose,may rose,taif rose,tea rose', vanilla: 'salty vanilla,vanillin', musk: 'white musk,muscone,peach musk', jasmine: 'jasmine sambac', cedarwood: 'alaskan wood', oud: 'cambodian oud,indian oud,white oud,smoky oud', leather: 'marine leather', pepper: 'black pepper,white pepper,sichuan pepper', tobacco: 'tobacco leaf,tobacco flower', tea: 'green tea,black tea,oolong tea,smoked tea'})) for (const k of l.split(',')) AP_RACINES[k] = r;
const apRacine = n => { const k = canon(n); return AP_RACINES[k] || k; };
const apRacines = p => new Set(toutes(p).map(apRacine));
const apTrop = k => (BANALES[k] || 1) < .65;
const apPart = (p, fams) => { const f = familles(p); return fams.reduce((s, k) => s + (f[k] || 0), 0); };
const AP_COTE = {agrumes: 'côté agrumes', fruite: 'côté fruité', vert: 'côté vert, feuilles et herbes', floral: 'côté fleuri', fleurblanche: 'côté fleurs blanches', poudre: 'côté poudré, façon talc', epice: 'côté épicé', bois: 'côté boisé', cuirfume: 'côté cuir et fumée', ambre: 'côté ambré, des résines douces et chaudes', gourmand: 'côté dessert', musc: 'côté linge propre', marin: 'côté marin', oud: 'côté oud, un bois sombre'};
const apCote = f => `Le ${AP_COTE[f]}${AP_COTE[f].includes(',') ? ',' : ''}`;

/* ---------- 1. note tes flacons ---------- */
const AP_AVIS = [[1, 'Je n’aime pas'], [2, 'Bof'], [3, 'Bien'], [4, 'J’adore'], [5, 'Ma signature']];
const apSansAvis = () => collection().filter(p => !p.rating);
const AP_PAUSE = 'sg_ap_plustard';
const apEnPause = () => { let t = apUi.pause; try { t = Math.max(t, +localStorage.getItem(AP_PAUSE) || 0); } catch {} return now() - t < 7 * JOUR; };
BLOCS.etagere.push(() => {
  const n = apSansAvis().length; if (n < 3 || apEnPause()) return '';
  return `<section class="ap-invite"><p><b>${n} flacons sans avis.</b> ${n > 12 ? 'Quelques minutes suffisent' : 'Une minute suffit'}, et les conseils deviennent plus justes.</p><div class="rang"><button class="b plein" data-a="ap-avis">Commencer</button><button class="lien" data-a="ap-plustard">Plus tard</button></div></section>`;
});
function apAvis() {
  const s = apUi.avis; if (!s) return;
  /* un flacon peut avoir disparu entre-temps (synchro) */
  const reste = id => parId(id)?.list === 'col', avant = s.ids.slice(0, s.i).filter(reste).length;
  s.ids = s.ids.filter(reste); s.i = avant;
  if (s.i >= s.ids.length) return apFinAvis();
  const p = parId(s.ids[s.i]);
  feuille(`<div class="ap-avis"><p class="def">${s.i + 1} sur ${s.ids.length}</p><div class="ap-photo">${visuel(p)}</div>
    <h2>${esc(p.name)}</h2><p class="mais">${esc(p.house)}</p>
    <div class="ap-choix" role="group" aria-label="Ton avis sur ${esc(p.name)}">${AP_AVIS.map(([v, l]) => `<button class="b" data-a="ap-note" data-v="${v}" aria-pressed="${p.rating === v}">${l}</button>`).join('')}</div>
    <div class="rang ap-pied">${s.i ? '<button class="lien" data-a="ap-avant">Revenir au précédent</button>' : ''}<button class="lien" data-a="ap-passe">Je ne sais plus</button></div></div>`);
}
function apFinAvis() {
  const s = apUi.avis, faits = s.ids.filter(id => parId(id)?.rating).length; s.i = s.ids.length;
  const lu = apLire(), n = lu.avis;
  feuille(`<h2>${faits ? 'C’est noté' : 'Rien de noté cette fois'}</h2>
    ${faits ? `${lu.phrases.length ? lu.phrases.slice(0, 2).map(x => `<p class="ap-dit">${esc(x.t)}</p>`).join('') : `<p class="ap-dit">${esc(lu.vide)}</p>`}
      <p class="def">${esc([lu.phrases.length ? `C’est une piste tirée de ${n} avis, pas une vérité.` : '', lu.reserve, 'Change une note quand tu veux depuis la fiche du parfum.'].filter(Boolean).join(' '))}</p>
      <div class="rang"><button class="b plein" data-a="ap-nez">Voir les conseils du Nez</button><button class="b" data-a="fermer">Fermer</button></div>`
    : `<p class="ap-dit">Porte un de ces flacons, puis reviens dire ce que tu en penses. Un seul avis aide déjà.</p><div class="rang"><button class="b plein" data-a="fermer">Fermer</button></div>`}
    <button class="lien" data-a="ap-avant">Revenir au précédent</button>`);
}

/* ---------- 2. ce que tu aimes ---------- */
/* « trois de tes quatre préférés », « tes trois préférés » */
const apDans = (a, n, tout, partie) => a === n ? tout.replace('#', apNb(n)) : `${apNb(a)} ${partie.replace('#', apNb(n))}`;
function apLire() {
  const notes = collection().filter(p => p.rating > 0), connus = notes.filter(p => toutes(p).length), muets = notes.filter(p => !toutes(p).length);
  const adores = connus.filter(p => p.rating >= 4), strict = adores.length >= 2;
  const haut = strict ? adores : connus.filter(p => p.rating >= 3), reste = connus.filter(p => !haut.includes(p)), basse = connus.filter(p => p.rating <= 2), mieux = connus.filter(p => p.rating >= 3);
  const nbHaut = a => strict ? apDans(a, haut.length, 'tes # préférés', 'de tes # préférés') : apDans(a, haut.length, 'les # parfums que tu notes « Bien » ou mieux', 'des # parfums que tu notes « Bien » ou mieux');
  const nbBas = b => apDans(b, basse.length, 'les # que tu notes bas', 'des # que tu notes bas');
  /* deux parfums au moins, la moitié du groupe, et nettement plus souvent que dans l'autre groupe */
  const tri = (cles, a, dans, contre) => cles.map(k => {
    const x = dans.filter(p => a(p, k)), y = contre.filter(p => a(p, k));
    return {k, n: x.length, y: y.length, ecart: x.length / dans.length - (contre.length ? y.length / contre.length : 0), sig: x.map(p => p.id) + '|' + y.map(p => p.id), tot: collection().filter(p => a(p, k)).length};
  }).filter(x => x.n >= 2 && x.n / dans.length >= .5 && x.ecart >= .25).sort((x, z) => z.ecart - x.ecart || z.n - x.n || z.tot - x.tot || nomNote(x.k).localeCompare(nomNote(z.k), 'fr'));
  const parNote = (p, k) => apRacines(p).has(k), parFam = (p, k) => (familles(p)[k] || 0) >= .2;
  const cles = [...new Set(connus.flatMap(p => [...apRacines(p)]))].filter(k => AP_ART[k] && !apTrop(k)), fams = Object.keys(FAMILLES);
  /* deux notes portées par les mêmes flacons sont indiscernables : on cite les deux */
  const duo = l => l.length ? l.filter(x => x.sig === l[0].sig).slice(0, 2) : [];
  const vraie = (k, dans) => { const v = dans.flatMap(p => toutes(p).map(canon)).filter(x => apRacine(x) === k); return v.includes(k) || !v.length ? k : v[0]; };
  const nom = l => apMaj(liste(l.map(x => apNote(x.k)))), plur = l => l.length > 1 || apPluriel(l[0].k), sauf = y => basse.length < 2 ? '' : y.length === 0 ? `, et dans aucun des ${apNb(basse.length)} que tu notes bas` : '';
  const phrases = [];
  const plus = haut.length >= 2 ? duo(tri(cles.filter(k => !(etat.gouts[k] < 0)), parNote, haut, reste)) : [];
  if (plus.length) phrases.push({t: `${nom(plus)} ${plur(plus) ? 'reviennent' : 'revient'} dans ${nbHaut(plus[0].n)}${sauf(basse.filter(p => parNote(p, plus[0].k)))}.`, gestes: plus.map(x => ({k: vraie(x.k, haut), v: 1}))});
  const moins = basse.length >= 2 && mieux.length ? duo(tri(cles.filter(k => !(etat.gouts[k] > 0)), parNote, basse, mieux)) : [];
  const suite = y => y ? `, contre ${apNb(y)} sur ${apNb(mieux.length)} parmi ceux que tu notes mieux` : mieux.length > 1 ? ', et dans aucun de ceux que tu notes mieux' : '';
  if (moins.length) phrases.push({t: `${nom(moins)} ${plur(moins) ? 'apparaissent' : 'apparaît'} surtout dans ce que tu notes bas : ${apNb(moins[0].n)} flacons sur ${apNb(basse.length)}${suite(moins[0].y)}.`, gestes: moins.map(x => ({k: vraie(x.k, basse), v: -1}))});
  else {
    const f = basse.length >= 2 && mieux.length ? tri(fams, parFam, basse, mieux)[0] : null;
    if (f) phrases.push({t: `${apCote(f.k)} ressort dans ${nbBas(f.n)}${f.y ? '' : mieux.length > 1 ? ', et dans aucun de ceux que tu notes mieux' : ''}.`, gestes: []});
  }
  const pt = apPorts(cles); if (pt) phrases.push(pt);
  const fh = haut.length >= 2 ? tri(fams, parFam, haut, reste)[0] : null;
  if (fh) phrases.push({t: `${apCote(fh.k)} ressort dans ${nbHaut(fh.n)}${sauf(basse.filter(p => parFam(p, fh.k)))}.`, gestes: []});
  return {
    avis: notes.length, phrases: phrases.slice(0, 3),
    vide: haut.length < 2 ? 'Il me faut au moins deux parfums notés « Bien » ou mieux, avec des notes connues, pour repérer ce que tu aimes.' : 'Tes avis ne montrent pas encore de note qui sépare ce que tu aimes du reste. C’est courant au début.',
    reserve: [!basse.length && phrases.length ? 'Tu n’as rien noté bas pour l’instant : le jour où un parfum te déplaît, note-le aussi, ça affine beaucoup.' : '', muets.length ? `Je ne compte pas ${liste(muets.slice(0, 3).map(p => p.name))}${muets.length > 3 ? ` et ${muets.length - 3} de plus` : ''} : ${muets.length > 1 ? 'leurs' : 'ses'} notes me manquent.` : ''].filter(Boolean).join(' ')
  };
}
/* une note portée bien plus souvent que ne le voudrait sa place sur l'étagère */
function apPorts(cles) {
  const de2 = j => [parId(j.p), parId(j.avec)].filter(Boolean), l = etat.journal.filter(j => parId(j.p)); if (l.length < 4) return null;
  const col = collection().filter(p => toutes(p).length); if (col.length < 2) return null;
  const r = cles.map(k => {
    const x = l.filter(j => de2(j).some(p => apRacines(p).has(k))), fl = new Set(x.flatMap(j => de2(j).filter(p => apRacines(p).has(k)).map(p => p.id)));
    return {k, n: x.length, fl: fl.size, ecart: x.length / l.length - col.filter(p => apRacines(p).has(k)).length / col.length};
  }).filter(x => x.fl >= 2 && x.n / l.length >= .6 && x.ecart >= .15).sort((a, b) => b.n - a.n || b.ecart - a.ecart || a.k.localeCompare(b.k))[0];
  return r ? {t: `Sur ${l.length} ports notés, ${apNote(r.k)} ${apPluriel(r.k) ? 'étaient' : 'était'} là ${r.n} fois.`, gestes: []} : null;
}
const apDetails = (cle, titre, html) => `<details data-ap="${cle}"${apUi.ouverts[cle] ? ' open' : ''}><summary>${titre}</summary>${html}</details>`;
function apBlocAimes() {
  if (collection().filter(p => p.rating > 0).length < 3) return '';
  const lu = apLire(), g = lu.phrases.flatMap(x => x.gestes).filter(x => !etat.gouts[x.k] || etat.gouts[x.k] === x.v), attend = g.some(x => !etat.gouts[x.k]);
  const suite = lu.phrases.slice(1), dedans = `${suite.map(x => `<p>${esc(x.t)}</p>`).join('')}
    ${g.length ? `<p class="def">${attend ? 'Tu confirmes ?' : 'C’est déjà retenu.'} Une note aimée pèse dans les conseils, une note refusée écarte les parfums qui la contiennent.</p><div class="rang">${g.map(x => `<button class="b${etat.gouts[x.k] === x.v ? ' plein' : ''}" data-a="ap-gout" data-k="${esc(x.k)}" data-v="${x.v}" aria-pressed="${etat.gouts[x.k] === x.v}">${x.v > 0 ? 'J’aime' : 'Je n’aime pas'} ${esc(apNote(x.k))}</button>`).join('')}</div>` : ''}
    <p class="def">${esc([`Tiré de ${lu.avis} avis et des notes publiées.`, lu.reserve].filter(Boolean).join(' '))}</p>`;
  return `<section class="ap-bloc"><h2>Ce que tu aimes</h2><p>${esc(lu.phrases[0]?.t || lu.vide)}</p>${lu.phrases.length ? apDetails('aime', attend ? 'Voir la suite et confirmer' : 'Voir la suite', dedans) : ''}</section>`;
}

/* ---------- 3. ce qui manque ---------- */
/* un parfum léger peut garder une touche de vanille, pas en être rempli */
const AP_FRAIS = ['agrumes', 'marin', 'vert'], AP_LOURD = ['ambre', 'gourmand', 'oud', 'cuirfume'], apLeger = p => apPart(p, AP_LOURD) <= .25, AP_CHAUD = ['ambre', 'gourmand', 'epice', 'bois', 'oud', 'cuirfume'];
const apSaison = (p, s) => !p.seasons?.length || p.seasons.includes(s);
const apOcc = (p, k) => { const o = OCCASIONS[k]; if (p.hours?.length && !o.moments.some(h => p.hours.includes(h))) return -2; return Object.entries(familles(p)).reduce((s, [f, x]) => s + x * (o.poids[f] || 0), 0); };
/* une occasion par groupe : bureau et entretien demandent la même chose. Sport et transports sont laissés de côté, on y met peu ou rien. */
const AP_OCC = [
  {bureau: ['Rien d’assez discret pour le bureau ou les cours', 'Pour le bureau ou les cours'], entretien: ['Rien d’assez sobre pour un entretien', 'Pour un entretien'], tranquille: ['Rien de léger pour une journée tranquille', 'Pour une journée tranquille']},
  {rendezvous: ['Rien d’assez chaleureux pour un rendez-vous', 'Pour un rendez-vous'], amis: ['Rien d’assez festif pour une soirée entre amis', 'Pour une soirée entre amis']},
  {famille: ['Rien d’assez doux pour un dîner en famille', 'Pour un dîner en famille'], ceremonie: ['Rien d’assez élégant pour un mariage', 'Pour un mariage']}
];
const AP_BESOINS = [
  {k: 'summer', phrase: 'Rien de vraiment frais pour les jours de chaleur', titre: 'Pour les jours de chaleur', fams: AP_FRAIS, couvre: p => apSaison(p, 'summer') && apPart(p, AP_FRAIS) >= .4 && apLeger(p)},
  {k: 'winter', phrase: 'Rien de vraiment chaud pour les jours de froid', titre: 'Pour les jours de froid', fams: ['ambre', 'gourmand', 'epice'], couvre: p => apSaison(p, 'winter') && apPart(p, AP_CHAUD) >= .5}
];
function manques() {
  const col = collection(), lus = col.filter(p => toutes(p).length), ok = lus.filter(p => p.level !== 0 && !(p.rating > 0 && p.rating < 3));
  if (lus.length < 3) return null;
  const out = [], mis = g => { const e = lus.find(p => !ok.includes(p) && g.couvre(p)); return e ? `${e.name} irait, mais ${e.level === 0 ? 'le flacon est fini' : 'tu l’as noté bas'}.` : ''; };
  for (const g of AP_BESOINS) if (!ok.some(g.couvre)) {
    const l = ok.filter(p => p.seasons?.includes(g.k)).slice(0, 2);
    out.push({...g, mis: mis(g), pourquoi: mis(g) || (l.length ? `${liste(l.map(p => p.name))} ${l.length > 1 ? 'passent' : 'passe'} ${g.k === 'summer' ? 'en été, mais la fraîcheur n’y domine pas' : 'en hiver, mais la chaleur n’y domine pas'}.` : '')});
  }
  for (const [i, groupe] of AP_OCC.entries()) {
    const va = (p, k) => apOcc(p, k) >= 1 && (i > 0 || apLeger(p)), pire = Object.keys(groupe).map(k => [k, Math.max(...ok.map(p => va(p, k) ? apOcc(p, k) : Math.min(.99, apOcc(p, k))), -2)]).sort((a, b) => a[1] - b[1])[0];
    if (pire[1] >= 1) continue;
    const k = pire[0], g = {k, phrase: groupe[k][0], titre: groupe[k][1], couvre: p => va(p, k), fams: Object.entries(OCCASIONS[k].poids).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0])};
    const pres = [...ok].sort((a, b) => apOcc(b, k) - apOcc(a, k))[0];
    out.push({...g, mis: mis(g), pourquoi: mis(g) || (pres && apOcc(pres, k) > 0 ? `Le plus proche chez toi : ${pres.name}.` : '')});
  }
  return out.slice(0, 3);
}
function apBlocManques() {
  const m = manques(); if (!m) return '';
  /* un flacon qui conviendrait mais qu'il n'aime pas, ou qui est vide : on le dit, sinon la phrase sonne faux */
  const dit = g => `${g.phrase}.${g.mis ? ' ' + g.mis : ''}`;
  const voir = g => `<button class="b" data-a="ap-idees" data-k="${esc(g.k)}">Voir des idées</button>`, muets = collection().filter(p => !toutes(p).length).length;
  const sans = muets ? ` ${muets > 1 ? `${apMaj(apNb(muets))} flacons sans notes connues ne sont pas comptés` : 'Un flacon sans notes connues n’est pas compté'}.` : '';
  if (!m.length) return `<section class="ap-bloc"><h2>Ce qui manque</h2><p>Rien de flagrant : tu as de quoi répondre au chaud, au froid et aux occasions courantes.${sans}</p></section>`;
  return `<section class="ap-bloc"><h2>Ce qui manque</h2><p>${esc(dit(m[0]))} Rien ne t’oblige à acheter.${sans}</p>${voir(m[0])}
    ${m.length > 1 ? apDetails('manque', m.length > 2 ? 'Deux autres manques' : 'Un autre manque', m.slice(1).map(g => `<div class="ap-ligne"><p>${esc(dit(g))}</p>${voir(g)}</div>`).join('')) : ''}</section>`;
}
/* notes à garder : celles qu'il dit aimer, puis celles de ses préférés, puis celles qui reviennent chez lui */
function apAimees() {
  const l = new Map(), col = collection(), basse = col.filter(p => p.rating > 0 && p.rating < 3), non = k => etat.gouts[k] < 0;
  const met = (k, r) => { if (!l.has(k) && !non(k)) l.set(k, r); };
  for (const [k, g] of Object.entries(etat.gouts)) if (g > 0) met(k, 'que tu aimes');
  const compte = q => { const c = {}; for (const p of q) for (const k of apRacines(p)) if (AP_ART[k] && !apTrop(k)) (c[k] = c[k] || []).push(p); return Object.entries(c).filter(([k, x]) => basse.filter(p => apRacines(p).has(k)).length < x.length).sort((a, b) => b[1].length - a[1].length || (NOTES[b[0]].f === 'gourmand') - (NOTES[a[0]].f === 'gourmand') || a[0].localeCompare(b[0])); };
  for (const [k, q] of compte(col.filter(p => p.rating >= 4))) met(k, `comme dans ${q[0].name}, que tu notes haut`);
  for (const [k, q] of compte(col.filter(p => !p.rating || p.rating === 3))) if (q.length > 1) met(k, `que tu as déjà dans ${q[0].name}`);
  return [...l].map(([k, r]) => ({k, r}));
}
async function apChercher(g) {
  const aimees = apAimees(), refus = new Set(Object.keys(etat.gouts).filter(k => etat.gouts[k] < 0)), prof = monProfil();
  const res = await Promise.allSettled([...g.fams.slice(0, 3).flatMap(f => aimees.slice(0, 2).map(a => parNotes([a.k], f).then(r => r.liste.slice(0, 6)))), ...g.fams.slice(0, 3).map(f => exemples(f).then(l => l.slice(0, 5)))]);
  const listes = res.map(r => r.status === 'fulfilled' ? r.value : []), vus = new Set([...collection().map(cleParfum), ...(etat.exclus || [])]), pool = [];
  /* un de chaque liste à tour de rôle, pour ne pas tout prendre dans la première */
  for (let i = 0; i < 6; i++) for (const l of listes) { const c = l[i], k = c?.name && cleParfum(c); if (k && !vus.has(k)) { vus.add(k); pool.push(c); } }
  const panne = res.find(r => r.status === 'rejected'); if (!pool.length) { if (panne) throw panne.reason; return []; }
  const fiches = await Promise.allSettled(pool.slice(0, 20).map(c => portrait(c.name, c.house)));
  const l = [], maisons = {};
  for (const r of fiches) {
    const p = r.value; if (!p || !toutes(p).length || !g.couvre(p) || toutes(p).some(n => refus.has(canon(n)) || refus.has(apRacine(n)))) continue;
    l.push({p, aff: affinite(p, prof), sous: apRaison(p, g, aimees)});
  }
  if (!l.length) { const e = fiches.find(r => r.status === 'rejected'); if (e) throw e.reason; }
  return l.sort((a, b) => b.aff - a.aff).filter(x => { const h = plat(x.p.house); return (maisons[h] = (maisons[h] || 0) + 1) <= 2; }).slice(0, 6);
}
function apRaison(p, g, aimees) {
  const cles = [...new Set(toutes(p).map(canon))], sien = cles.filter(k => AP_ART[k] && g.fams.includes(NOTES[k].f)).sort((a, b) => (BANALES[b] || 1) - (BANALES[a] || 1)).slice(0, 2);
  const a = aimees.find(x => (cles.includes(x.k) || apRacines(p).has(x.k)) && !sien.some(k => apRacine(k) === apRacine(x.k)));
  const debut = sien.length ? apMaj(liste(sien.map(apNote))) : `Style ${bas(FAMILLES[famille(p)].n)}`;
  return a ? `${debut}, avec ${apNote(a.k)} ${a.r}.` : `${debut}. Une découverte, à sentir avant tout.`;
}
const apCleIdees = g => g.k + JSON.stringify([collection().map(p => [p.id, p.rating, p.level === 0]), etat.gouts, etat.exclus]);
async function apIdees(k) {
  const g = (manques() || []).find(x => x.k === k); if (!g) return dire1('Ce manque est comblé');
  const jeton = courant = {}, tete = `<h2>${esc(g.titre)}</h2><p class="def">${esc([g.pourquoi, 'Un manque n’est pas une urgence : tu peux t’en passer, ou essayer en boutique.'].filter(Boolean).join(' '))}</p>`;
  const cle = apCleIdees(g); apUi.retour = null;
  try {
    let l = apUi.idees[cle];
    if (!l) {
      feuille(`${tete}<p class="charge" role="status">Je cherche dans la base des parfums qui combleraient ce manque, quelques secondes.</p>`);
      l = await apChercher(g);
      if (l.length) apUi.idees = {[cle]: l, ...Object.fromEntries(Object.entries(apUi.idees).slice(0, 4))};
      /* feuille fermée ou remplacée pendant la recherche */
      if (courant !== jeton || !$('#feuille').open) return;
    }
    apUi.retour = k;
    feuille(l.length ? `${tete}<p>Les plus proches de ton goût d’abord.</p><ul class="lignes">${l.map(x => ligneHTML(x.p, esc(x.sous))).join('')}</ul>`
      : `${tete}<p>Je n’ai rien trouvé d’assez sûr dans la base. Demande au Nez, ou décris ce besoin en parfumerie.</p><div class="rang"><button class="b" data-a="ap-question">Demander au Nez</button></div>`);
  } catch (e) {
    if (courant !== jeton || !$('#feuille').open) return;
    feuille(`${tete}<p class="err" role="alert">${esc(e.message)}</p><button class="b" data-a="ap-idees" data-k="${esc(k)}">Réessayer</button>`);
  }
}
/* depuis une fiche ouverte dans les idées, on peut revenir à la liste */
BLOCS.fiche.push(() => apUi.retour ? '<button class="lien" data-a="ap-idees" data-k="' + esc(apUi.retour) + '">Revenir aux idées</button>' : '');

/* ---------- 4. tes doutes ---------- */
const apBlocDoutes = () => `<section class="ap-bloc"><h2>Tes doutes</h2><p>Où vaporiser, combien de sprays, comment tester : des réponses courtes.</p>
  ${apDetails('doutes', `Voir les ${apNb(FICHES.length)} questions`, `<div class="ap-fiches">${FICHES.map((f, i) => apDetails('f' + i, esc(f.titre), `<p>${esc(f.texte)}</p>`)).join('')}</div><button class="b" data-a="ap-question">Une autre question ?</button>`)}</section>`;
/* les conseils arrivent quelques secondes après et refont la page : on rend le curseur à la question */
APRES.nez.push(() => {
  if (!apUi.focusNez) return;
  $('.discute input')?.focus({preventScroll: true}); if (ui.conseils[ui.mode]) apUi.focusNez = false;
});

/* ---------- 5. quiz des notes ---------- */
const AP_CREUX = new Set(['des', 'les', 'une', 'note', 'notes', 'aux', 'eau']);
const apMots = s => mots(s).map(m => m.replace(/qu/g, 'c')).filter(m => m.length > 2 && !AP_CREUX.has(m));
/* le nom d'une note, ou un mot de la même famille, se lit-il dans ce texte ? */
const apTrahit = (k, texte) => { const t = apMots(texte); return apMots(nomNote(k)).some(a => t.some(b => b.startsWith(a.slice(0, 4)))); };
const apCousines = (a, b) => apRacine(a) === apRacine(b) || apTrahit(a, nomNote(b)) || apTrahit(b, nomNote(a));
const apNotesDe = p => [...new Set(toutes(p).map(canon))].filter(k => AP_ART[k] && NOTES[k].d);
const apFlacons = () => collection().filter(p => apNotesDe(p).length);
const apQuizPossible = () => { const f = apFlacons(); return f.length > 1 && new Set(f.flatMap(apNotesDe)).size > 1; };
const AP_QUIZ = {
  recon(prises) {
    const siennes = [...new Set(apFlacons().flatMap(apNotesDe))];
    for (const k of apOrdre(siennes, prises)) {
      const d = NOTES[k].d; if (apTrahit(k, d)) continue;
      const choix = [k], fams = new Set([NOTES[k].f]);
      for (const x of [...apMele(siennes), ...apMele(Object.keys(AP_ART))]) {
        if (choix.length === 4) break;
        if (fams.has(NOTES[x].f) || apCousines(x, k) || apTrahit(x, d) || apTrahit(k, NOTES[x].d)) continue;
        choix.push(x); fams.add(NOTES[x].f);
      }
      if (choix.length === 4) return {type: 'recon', k, choix: apMele(choix)};
    }
  },
  lequel(prises) {
    const f = apFlacons();
    for (const k of apOrdre([...new Set(f.flatMap(apNotesDe))].filter(k => !apTrop(k)), prises)) {
      const porte = collection().filter(p => apRacines(p).has(apRacine(k))); if (porte.length !== 1 || prises.has(porte[0].id)) continue;
      const nom = p => cleParfum(p), autres = apMele(f.filter(p => p !== porte[0] && nom(p) !== nom(porte[0]) && !toutes(p).some(n => apCousines(canon(n), k)))).filter((p, i, l) => l.findIndex(x => nom(x) === nom(p)) === i).slice(0, 3);
      if (autres.length) return {type: 'lequel', k, p: porte[0].id, choix: apMele([porte[0], ...autres]).map(p => p.id)};
    }
  },
  reel(prises) {
    for (const p of apMele(apFlacons().filter(p => p.level !== 0))) for (const e of apMele(['top', 'heart', 'notes'])) for (const k of apOrdre([...new Set((p[e] || []).map(canon))].filter(k => AP_ART[k] && NOTES[k].d && !apTrop(k)), prises)) return {type: 'reel', k, p: p.id, e};
  }
};
const apOrdre = (l, prises) => { const r = apMele(l.filter(k => !prises.has(k))); return [...r.filter(k => !apUi.vues.has(k)), ...r.filter(k => apUi.vues.has(k))]; };
function apFaireQuiz() {
  const prises = new Set(), q = [], autre = {recon: 'lequel', lequel: 'recon'};
  /* l'exercice flacon en main demande d'attendre : il vient en dernier */
  for (const t of [...apMele(['recon', 'recon', 'lequel', 'lequel']), 'reel']) { const x = AP_QUIZ[t](prises) || (autre[t] && AP_QUIZ[autre[t]](prises)); if (x) { prises.add(x.k); if (x.type === 'lequel') prises.add(x.p); q.push(x); } }
  return q;
}
const AP_ATTENTE = {top: ['sens-le dès que l’alcool est parti, au bout d’une minute', 'C’est une note de tête : elle passe en un quart d’heure environ.'], heart: ['attends une vingtaine de minutes', 'C’est une note de cœur : elle arrive après un quart d’heure environ.'], notes: ['attends dix minutes', 'La marque ne dit pas à quel moment on la sent : reviens-y plusieurs fois.']};
function apQuestion() {
  const z = apUi.quiz; if (!z) return; if (z.i >= z.l.length) return apBilan();
  const q = z.l[z.i], p = parId(q.p); if (q.type !== 'recon' && (!p || q.choix?.some(id => !parId(id)))) { z.l.splice(z.i, 1); return apQuestion(); }
  const titre = q.type === 'recon' ? 'Quelle note sent comme ça ?' : q.type === 'lequel' ? `Dans lequel de tes flacons trouve-t-on ${apNote(q.k)} ?` : 'Un exercice avec ton flacon';
  feuille(`<p class="def">Question ${z.i + 1} sur ${z.l.length}</p><h2 class="ap-q">${esc(titre)}</h2>
    ${q.type === 'recon' ? `<p class="gros-d">${esc(NOTES[q.k].d)}</p>` : q.type === 'reel' ? `<p class="gros-d">Vaporise ${esc(p.name)} sur un papier, puis ${AP_ATTENTE[q.e][0]}. Tu sens ${esc(apNote(q.k))} ?</p><p class="def">Cherche ceci : ${esc(bas(NOTES[q.k].d))} ${AP_ATTENTE[q.e][1]}</p>` : `<p class="def">${esc(NOTES[q.k].d)}</p>`}
    <div id="ap-choix" class="ap-choix">${apChoix(q)}</div><div id="ap-corr" aria-live="polite">${q.type === 'reel' ? '<button class="lien" data-a="ap-suivante">Je n’ai pas le flacon sous la main</button>' : ''}</div>`);
}
const AP_REEL = {oui: 'Oui', doute: 'Pas sûr', non: 'Non'};
const apBonne = q => q.type === 'recon' ? q.k : q.type === 'lequel' ? q.p : null;
function apChoix(q) {
  const fait = q.rep != null, l = q.type === 'recon' ? q.choix.map(k => [k, esc(nomNote(k))]) : q.type === 'lequel' ? q.choix.map(id => [id, `${esc(parId(id).name)} <small>${esc(parId(id).house)}</small>`]) : Object.entries(AP_REEL);
  return l.map(([v, t]) => { const juste = fait && v === apBonne(q), sien = q.rep === v; return `<button class="b${juste || (fait && sien && q.type === 'reel') ? ' plein' : ''}" data-a="ap-rep" data-v="${esc(v)}" aria-pressed="${sien}"${fait ? ' disabled' : ''}><span>${t}</span>${juste ? '<em>Bonne réponse</em>' : fait && sien && q.type !== 'reel' ? '<em>Ton choix</em>' : ''}</button>`; }).join('');
}
const apEtage = (p, k) => ({top: 'en tête, dans les premières minutes', heart: 'au cœur, après un quart d’heure environ', base: 'au fond, ce qui reste le plus longtemps'})[['top', 'heart', 'base'].find(e => (p[e] || []).some(n => canon(n) === k))] || '';
function apCorrection(q) {
  const n = apNote(q.k), ou = collection().filter(p => toutes(p).some(x => canon(x) === q.k)), fin = apUi.quiz.i + 1 < apUi.quiz.l.length ? 'Suivante' : 'Terminer';
  let t;
  if (q.type === 'recon') t = `${q.rep === q.k ? 'Oui, c’est' : 'Pas tout à fait, c’est'} ${n}. Tu ${apPluriel(q.k) ? 'les as' : 'l’as'} dans ${liste(ou.slice(0, 3).map(p => p.name))}.${q.rep === q.k ? '' : ` ${apMaj(apNote(q.rep))}, c’est plutôt : ${bas(NOTES[q.rep].d)}`}`;
  else if (q.type === 'lequel') { const p = parId(q.p), e = apEtage(p, q.k); t = `${q.rep === q.p ? 'Oui' : 'Pas tout à fait'}, c’est ${p.name}${e ? `. Cette note s’y trouve ${e}` : ''}.${q.rep === q.p ? '' : ` La fiche de ${parId(q.rep).name} ne l’annonce pas.`}`; }
  else {
    const ailleurs = ou.filter(p => p.id !== q.p && p.level !== 0)[0], sans = apFlacons().find(p => p.id !== q.p && p.level !== 0 && !toutes(p).some(x => apCousines(canon(x), q.k)));
    t = q.rep === 'oui' ? `Bien. Garde cette odeur en tête${ailleurs ? ` et cherche-la aussi dans ${ailleurs.name}` : ', tu pourras la reconnaître ailleurs'}.`
      : q.rep === 'doute' ? `C’est normal, les notes se fondent entre elles.${sans ? ` Compare avec ${sans.name}, qui n’annonce pas cette note : la différence aide.` : ' Reviens-y dans quelques minutes.'}`
      : 'Aucun souci. Une note sert parfois à arrondir les autres sans se montrer, et chaque nez est différent.';
  }
  return `<p class="ap-dit">${esc(t)}</p><button class="b plein large" data-a="ap-suivante">${fin}</button>`;
}
function apBilan() {
  const z = apUi.quiz, l = z.l.filter(q => q.rep != null), revoir = l.filter(q => apBonne(q) ? q.rep !== apBonne(q) : q.rep !== 'oui'), su = l.filter(q => !revoir.includes(q));
  for (const q of l) apUi.vues.add(q.k);
  const rang = (t, m) => m.length ? `<h3>${t}</h3><ul class="ap-notes">${m.map(q => `<li><b>${esc(nomNote(q.k))}</b> ${esc(NOTES[q.k].d)}</li>`).join('')}</ul>` : '';
  feuille(`<h2>${l.length ? 'Voilà, ton nez a travaillé' : 'Ce sera pour une autre fois'}</h2>${l.length ? '<p class="def">Reconnaître une note vient à force de la sentir. Reviens quand tu veux.</p>' : ''}
    ${rang('Tu les reconnais', su)}${rang('À sentir de nouveau', revoir)}<div class="rang"><button class="b plein" data-a="fermer">Fermer</button><button class="b" data-a="ap-quiz">D’autres questions</button></div>`);
}
const apBlocQuiz = () => apQuizPossible() ? '<section class="ap-bloc"><h2>Quiz des notes</h2><p>Quelques questions sur tes propres flacons, sans score.</p><button class="b" data-a="ap-quiz">Entraîne ton nez</button></section>' : '';

/* ---------- assemblage ---------- */
BLOCS.orgue.push(() => `<div class="ap-blocs">${apBlocAimes()}${apBlocManques()}${apBlocQuiz()}${apBlocDoutes()}</div>`);
Object.assign(A, {
  'ap-plustard': () => { apUi.pause = now(); try { localStorage.setItem(AP_PAUSE, now()); } catch {} rendre(); dire1('D’accord, je te le redemande dans une semaine'); },
  'ap-avis': () => { const l = apSansAvis(); if (!l.length) return; courant = {}; apUi.avis = {ids: l.map(p => p.id), i: 0}; apAvis(); },
  'ap-note': b => { const s = apUi.avis, p = s && parId(s.ids[s.i]); if (!p) return; changer(p, {rating: +b.dataset.v}); ui.conseils = {}; apUi.sale = true; garder(); s.i++; apAvis(); },
  'ap-passe': () => { const s = apUi.avis, p = s && parId(s.ids[s.i]); if (p?.rating) { changer(p, {rating: 0}); ui.conseils = {}; apUi.sale = true; garder(); } if (s) { s.i++; apAvis(); } },
  'ap-avant': () => { const s = apUi.avis; if (s) { s.i = Math.max(0, s.i - 1); apAvis(); } },
  'ap-nez': () => { apUi.sale = false; fermer(); aller('nez'); },
  'ap-gout': b => {
    const {k} = b.dataset, v = +b.dataset.v; if (etat.gouts[k] === v) delete etat.gouts[k]; else etat.gouts[k] = v;
    etat.gAt = now(); ui.conseils = {}; garder(); rendre(); dire1(etat.gouts[k] ? 'C’est retenu pour tes conseils' : 'Oublié');
    $$('[data-a="ap-gout"]').find(x => x.dataset.k === k)?.focus({preventScroll: true});
  },
  'ap-idees': b => apIdees(b.dataset.k),
  'ap-question': () => { apUi.sale = false; fermer(); apUi.focusNez = true; aller('nez'); const i = $('.discute input'); if (i) { i.focus(); i.scrollIntoView({block: 'center'}); } },
  'ap-quiz': () => { const l = apFaireQuiz(); if (!l.length) return dire1('Il me faut plus de notes connues pour un quiz'); courant = {}; apUi.quiz = {l, i: 0}; apQuestion(); },
  'ap-rep': b => {
    const q = apUi.quiz?.l[apUi.quiz.i]; if (!q || q.rep != null) return; q.rep = b.dataset.v;
    $('#ap-choix').innerHTML = apChoix(q); $('#ap-corr').innerHTML = apCorrection(q); $('#ap-corr .b')?.focus();
  },
  'ap-suivante': () => { if (apUi.quiz) { apUi.quiz.i++; apQuestion(); } }
});
/* les volets restent comme on les a laissés quand la page se redessine */
document.addEventListener('toggle', e => { const k = e.target.dataset?.ap; if (k) apUi.ouverts[k] = e.target.open; }, true);
document.addEventListener('pointerdown', () => { apUi.focusNez = false; }, true);
$('#feuille').addEventListener('close', () => { apUi.retour = null; if (apUi.sale) { apUi.sale = false; rendre(); } });
