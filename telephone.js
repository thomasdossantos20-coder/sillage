/* Brancher un second appareil : le premier affiche un code, le second le prend en photo.
   Le jeton et la clé passent d'un écran à l'autre, jamais par un site. */
'use strict';

const TE_DUREE = 120;
let teMinuteur;
/* chargés seulement quand on s'en sert */
const teCharger = (f, pret) => pret() ? Promise.resolve() : new Promise((ok, non) => { const s = document.createElement('script'); s.src = f; s.onload = ok; s.onerror = () => non(new Error('Lecture impossible sans réseau, réessaie')); document.head.append(s); });

const teCode = () => ['SILLAGE1', S.ghToken, S.geminiKey, encodeURIComponent(S.lieu), S.lat, S.lon].join('|');
function teLire(t) {
  const m = String(t || '').trim().split('|');
  if (m[0] !== 'SILLAGE1' || m.length !== 6) return null;
  let ville = ''; try { ville = decodeURIComponent(m[3]).trim(); } catch {}
  const [, jeton, cle, , lat, lon] = m.map(x => x.trim()), lieu = ville, ok = /^[\w.-]{20,300}$/;
  if (jeton && !ok.test(jeton) || cle && !ok.test(cle) || !jeton && !cle) return null;
  const c = {ghToken: jeton, geminiKey: cle};
  if (lieu && lieu.length < 80 && lat !== '' && Math.abs(+lat) <= 90 && lon !== '' && Math.abs(+lon) <= 180) Object.assign(c, {lieu, lat: +lat, lon: +lon});
  return c;
}
function teSVG(m) {
  const n = m.length + 8; let d = '';
  m.forEach((l, y) => l.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="Code à prendre en photo avec le téléphone" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
const teAInstaller = () => (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) && !navigator.standalone;
const teAdresse = () => location.origin + location.pathname;

/* ---------- appareil déjà branché ---------- */
async function teMontrer() {
  if (!S.ghToken) { dire1('Mets d’abord ton jeton GitHub ici'); return reglages(); }
  try { await teCharger('outils/qr.js', () => window.qrMatrice); } catch (e) { return dire1(e.message, 6000); }
  feuille(`<h2>Brancher mon téléphone</h2><ol class="te-pas">
    <li><b>Ouvre Sillage sur le téléphone.</b> Vise ce premier code avec l’appareil photo du téléphone.<div class="te-qr">${teSVG(qrMatrice(teAdresse()))}</div></li>
    <li><b>Ajoute Sillage à l’écran d’accueil,</b> puis ouvre-la depuis sa nouvelle icône. Sur iPhone : bouton Partager, « Sur l’écran d’accueil ». Sur Android : menu ⋮, « Ajouter à l’écran d’accueil ».</li>
    <li><b>Dans Sillage sur le téléphone,</b> touche « Prendre le code en photo », puis vise le code ci-dessous.<div id="te-secret"><button class="b plein" data-a="te-secret">Afficher le code de connexion</button><p class="def">Il contient ton jeton et ta clé : ne le montre à personne et n’en garde pas de photo. Il disparaît au bout de deux minutes.</p></div></li></ol>`);
}
function teSecret() {
  const z = $('#te-secret'); if (!z || !window.qrMatrice) return;
  z.innerHTML = `<div class="te-qr te-grand">${teSVG(qrMatrice(teCode()))}</div><p class="def">Il disparaît dans <span id="te-reste">2 min</span>. <button class="lien" data-a="te-copier">Copier plutôt la connexion</button></p>`;
  const fin = now() + TE_DUREE * 1000; clearInterval(teMinuteur);
  teMinuteur = setInterval(() => {
    const r = Math.ceil((fin - now()) / 1000), e = $('#te-reste');
    if (!e || r <= 0) { clearInterval(teMinuteur); if (e) $('#te-secret').innerHTML = '<button class="b plein" data-a="te-secret">Afficher à nouveau le code</button>'; return; }
    e.textContent = r > 60 ? `${Math.ceil(r / 60)} min` : `${r} s`;
  }, 1000);
  z.scrollIntoView({block: 'nearest'});
}

/* ---------- nouvel appareil ---------- */
const teAccueil = () => `<label class="b plein"><input type="file" accept="image/*" capture="environment" data-c="te-photo" class="cache">Prendre le code en photo</label><button class="b" data-a="te-coller">Coller la connexion</button>`;
async function teImage(fichier) {
  if (window.BarcodeDetector) try {
    const l = await new BarcodeDetector({formats: ['qr_code']}).detect(await createImageBitmap(fichier)); for (const x of l) if (teLire(x.rawValue)) return x.rawValue;
  } catch {}
  await teCharger('outils/reader.js', () => window.ZXingWASM);
  ZXingWASM.prepareZXingModule({overrides: {locateFile: f => 'outils/' + f}});
  /* une photo de téléphone pèse lourd : plusieurs tailles, la plus légère d'abord */
  for (const max of [1200, 2200]) {
    const b = await createImageBitmap(fichier), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x2 = c.getContext('2d', {willReadFrequently: true}); x2.drawImage(b, 0, 0, c.width, c.height);
    const l = await ZXingWASM.readBarcodes(x2.getImageData(0, 0, c.width, c.height), {formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4});
    const bon = l.find(x => teLire(x.text)); if (bon) return bon.text; if (l.length) return l[0].text;
  }
  return '';
}
async function tePhoto(fichier) {
  feuille('<p class="charge" role="status">Je lis le code…</p>');
  try {
    const t = await teImage(fichier); if (teLire(t)) return teBrancher(t);
    teEchec(t.startsWith('http') ? 'C’est le premier code, celui qui ouvre l’appli. Vise celui de l’étape 3, sur le Mac.' : t ? 'Ce code ne vient pas de Sillage.' : 'Je ne vois pas de code net sur la photo. Approche-toi, bien en face, sans reflet.');
  } catch (e) { teEchec(/réseau/.test(e.message) ? e.message : 'Cette image ne s’ouvre pas. Reprends la photo depuis l’appli.'); }
}
const teEchec = t => feuille(`<h2>Le téléphone n’est pas encore branché</h2><p>${esc(t)}</p><div class="rang">${teAccueil()}</div>`);
async function teBrancher(t) {
  const c = teLire(t); if (!c) return teEchec('Ce texte ne vient pas de Sillage. Sur le Mac : Réglages, « Brancher mon téléphone », « Copier plutôt la connexion ».');
  const avant = {...S};
  feuille('<p class="charge" role="status">Je récupère ta collection…</p>');
  Object.assign(S, Object.fromEntries(Object.entries(c).filter(([, v]) => v !== ''))); ui.meteo = null;
  for (let i = 0; enSynchro && i < 40; i++) await new Promise(r => setTimeout(r, 250));
  if (S.ghToken && !await synchro(true)) {
    /* mauvais jeton : on ne garde pas une connexion qui ne marche pas ; sans réseau, on la garde pour plus tard */
    if (navigator.onLine === false) { garderReglages(); fermer(); rendre(); return dire1('Connexion enregistrée. Ta collection arrivera au retour du réseau.', 6000); }
    Object.assign(S, avant); return teEchec('GitHub n’a pas répondu ou a refusé la connexion. Vérifie que la synchronisation marche sur le Mac, puis reprends le code.');
  }
  garderReglages(); fermer(); ui.liste = 'col'; aller('etagere');
  dire1(`Téléphone branché : ${collection().length} parfum${collection().length > 1 ? 's' : ''} sur ton étagère`, 6000);
}
async function teColler() {
  const t = await navigator.clipboard?.readText?.().catch(() => '') || '';
  if (teLire(t)) return teBrancher(t);
  feuille(`<h2>Coller la connexion</h2><p>Sur le Mac : Réglages, « Brancher mon téléphone », puis « Copier plutôt la connexion ». Avec un iPhone et le même compte Apple, le texte copié sur le Mac se colle directement ici.</p><form class="form" data-f="te-coller"><label>Texte copié sur le Mac<input name="t" type="password" autocomplete="off" required></label><button class="b plein large">Brancher</button></form>`);
}

Object.assign(A, {
  'te-montrer': teMontrer, 'te-secret': teSecret, 'te-coller': teColler,
  'te-copier': b => navigator.clipboard.writeText(teCode()).then(() => { b.textContent = 'Copié. Colle-le sur le téléphone.'; }, () => dire1('Copie refusée par le navigateur')),
});
CHAMPS['te-photo'] = t => { const f = t.files[0]; t.value = ''; if (f) tePhoto(f); };
FORMS['te-coller'] = f => teBrancher(f.elements.t.value);
/* le code ne reste pas à l'écran si on quitte l'appli */
document.addEventListener('visibilitychange', () => { if (document.hidden && $('#te-reste')) { clearInterval(teMinuteur); $('#te-secret').innerHTML = '<button class="b plein" data-a="te-secret">Afficher à nouveau le code</button>'; } });
$('#feuille').addEventListener('close', () => clearInterval(teMinuteur));
