/* Dessin des flacons en SVG : la forme, la couleur du jus et le niveau restant viennent de la fiche. */
'use strict';

/* corps : tracé du verre ; jus : [haut, bas] de la zone de liquide ; lab : [x, y, l, h] de l'étiquette */
const FORMES = {
  cylindre: {
    corps: 'M24 92q0-12 12-12h48q12 0 12 12v92q0 12-12 12H36q-12 0-12-12z', jus: [90, 188], lab: [24, 104, 72, 50],
    bouchon: c => `<rect x="50" y="72" width="20" height="10" fill="#B9C2BD"/><rect x="34" y="28" width="52" height="46" rx="4" fill="${c}"/><rect x="40" y="31" width="6" height="40" rx="3" fill="#fff" opacity=".22"/>`
  },
  apothicaire: {
    corps: 'M44 74h32v6q22 5 22 26v80q0 10-10 10H32q-10 0-10-10v-80q0-21 22-26z', jus: [92, 188], lab: [32, 112, 56, 58],
    bouchon: c => `<rect x="40" y="30" width="40" height="46" rx="3" fill="${c}"/><rect x="34" y="20" width="52" height="15" rx="6" fill="${c}"/><rect x="45" y="34" width="5" height="38" rx="2.5" fill="#fff" opacity=".25"/>`
  },
  carre: {
    corps: 'M22 82h76l8 8v98l-8 8H22l-8-8V90z', jus: [92, 188], lab: [30, 108, 60, 50],
    bouchon: c => `<rect x="47" y="68" width="26" height="15" fill="#C9D0CC"/><path d="M26 32h68l5 5v28l-5 5H26l-5-5V37z" fill="${c}"/><path d="M26 32h68l5 5H21z" fill="#fff" opacity=".14"/>`
  },
  taille: {
    corps: 'M16 112h88v78q0 6-6 6H22q-6 0-6-6z', jus: [114, 190], lab: [36, 140, 48, 36],
    bouchon: () => `<path d="M20 42h80l4 6v64H16V48z" fill="#fff" opacity=".5" stroke="#8FA59B" stroke-width="1"/><g stroke="#8FA59B" stroke-width="1.6" opacity=".75"><path d="M30 58l44 46M44 52l46 48M60 50l36 38M24 74l32 34M22 92l16 18"/></g>`
  },
  replica: {
    corps: 'M48 76h24q2 8 14 13t14 20v75q0 12-12 12H32q-12 0-12-12v-75q0-15 14-20t14-13z', jus: [94, 188], lab: [30, 108, 60, 66],
    bouchon: () => `<rect x="42" y="24" width="36" height="34" rx="3" fill="#fff" opacity=".55" stroke="#9FB1A9"/><rect x="51" y="32" width="18" height="26" fill="#AEB8B3"/><rect x="42" y="58" width="36" height="19" rx="2" fill="#F6F6F1"/><path d="M42 62h36M42 66h36M42 70h36M42 74h36" stroke="#C9CDC6" stroke-width="1"/>`
  },
  rond: {
    corps: 'M50 78h20v7q34 8 34 53 0 58-44 58t-44-58q0-45 34-53z', jus: [96, 192], lab: [32, 116, 56, 44],
    bouchon: c => `<rect x="50" y="68" width="20" height="12" fill="#C9D0CC"/><circle cx="60" cy="48" r="21" fill="${c}"/><circle cx="53" cy="41" r="5" fill="#fff" opacity=".25"/>`
  },
  haut: {
    corps: 'M36 74h48q6 0 6 6v108q0 8-8 8H38q-8 0-8-8V80q0-6 6-6z', jus: [82, 188], lab: [36, 98, 48, 60],
    bouchon: c => `<rect x="38" y="22" width="44" height="53" rx="3" fill="${c}"/><rect x="43" y="26" width="5" height="45" rx="2.5" fill="#fff" opacity=".22"/>`
  }
};
const FORMES_LIBRES = ['cylindre', 'carre', 'apothicaire', 'rond', 'haut'];
const BOUCHONS = ['#18201D', '#2B3A55', '#6B4A32', '#7C8782', '#A5813D', '#4A1F2B'];

let nFlacon = 0;
const hacher = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/* coupe un nom en 3 lignes au plus, pour tenir sur l'étiquette */
function lignes(nom, max) {
  const out = [''];
  for (const m of String(nom).split(/\s+/)) {
    const l = out[out.length - 1];
    if (!l || (l + ' ' + m).length <= max) out[out.length - 1] = (l + ' ' + m).trim(); else out.push(m);
  }
  if (out.length > 3) { out.length = 3; out[2] = out[2].slice(0, max - 1) + '…'; }
  return out;
}

function flaconSVG(p, {etiquette = true} = {}) {
  /* ces couleurs finissent dans le dessin : rien d'autre qu'une couleur n'y entre */
  const net = c => /^#[0-9a-f]{3,8}$/i.test(c) ? c : null, x0 = p.look || {}, l = {s: x0.s, sansEtiquette: x0.sansEtiquette, jus: net(x0.jus), cap: net(x0.cap), lab: net(x0.lab), ink: net(x0.ink), verre: Array.isArray(x0.verre) && x0.verre.length > 1 && x0.verre.every(net) ? x0.verre : null}, h = hacher(p.house || p.name || '');
  const cle = FORMES[l.s] ? l.s : FORMES_LIBRES[h % FORMES_LIBRES.length];
  const F = FORMES[cle], id = 'fl' + (++nFlacon);
  const jus = l.jus || (FAMILLES[famille(p)] || {}).c || '#C4701B';
  const cap = l.cap || BOUCHONS[(h >> 4) % BOUCHONS.length];
  const niveau = p.level == null ? 92 : Math.max(0, Math.min(100, p.level));
  const [y0, y1] = F.jus, y = y1 - (y1 - y0) * niveau / 100;
  const papier = l.lab || '#FAFBF7', encre = l.ink || '#17312A';
  let et = '';
  if (etiquette && !l.sansEtiquette) {
    const [x, ey, w, eh] = F.lab, t = lignes(p.name || '', w > 60 ? 12 : 10);
    const taille = Math.min(10.5, (w - 6) / (Math.max(...t.map(s => s.length)) * .56)), ih = taille * 1.15;
    const depart = ey + eh / 2 - (t.length - 1) * ih / 2 + taille * .34;
    et = `<rect x="${x}" y="${ey}" width="${w}" height="${eh}" fill="${papier}"/><rect x="${x + 2}" y="${ey + 2}" width="${w - 4}" height="${eh - 4}" fill="none" stroke="${encre}" stroke-width=".6" opacity=".6"/>` +
      t.map((s, i) => `<text x="${x + w / 2}" y="${(depart + i * ih).toFixed(1)}" text-anchor="middle" font-size="${taille.toFixed(1)}" fill="${encre}" class="fl-t">${esc(s)}</text>`).join('');
  }
  const teinte = l.verre
    ? `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l.verre[0]}"/><stop offset=".38" stop-color="${l.verre[0]}"/><stop offset="1" stop-color="${l.verre[1]}"/></linearGradient>` : '';
  const dedans = l.verre
    ? `<path d="${F.corps}" fill="url(#${id}g)"/>${cle === 'carre' ? '<path d="M24 84h72L60 134z" fill="#0E1412" stroke="#5B6B63" stroke-width=".7"/>' : ''}`
    : `<path d="${F.corps}" fill="#fff" opacity=".45"/><g${niveau ? '' : ' display="none"'} clip-path="url(#${id}c)"><rect x="0" y="${y.toFixed(1)}" width="120" height="${(y1 - y + 4).toFixed(1)}" fill="${jus}" opacity=".88"/><rect x="0" y="${y.toFixed(1)}" width="120" height="2" fill="#fff" opacity=".45"/></g>`;
  return `<svg class="flacon" viewBox="0 0 120 200" aria-hidden="true" focusable="false"><defs><clipPath id="${id}c"><path d="${F.corps}"/></clipPath>${teinte}</defs>` +
    `${dedans}<path d="${F.corps}" fill="none" stroke="#5F786D" stroke-width="1.3" opacity=".75"/>${et}` +
    `<g clip-path="url(#${id}c)"><rect x="${cle === 'haut' ? 34 : 27}" y="86" width="4" height="100" rx="2" fill="#fff" opacity=".45"/></g>${F.bouchon(cap)}</svg>`;
}

/* petite fiole d'une matière première, pour l'orgue */
function fioleSVG(couleur, plein) {
  const y = 62 - 34 * Math.max(.12, Math.min(1, plein)), id = 'fi' + (++nFlacon);
  const c = 'M15 24q-7 3-7 11v25q0 5 5 5h18q5 0 5-5V35q0-8-7-11z';
  return `<svg class="fiole" viewBox="0 0 44 68" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="${c}"/></clipPath></defs><path d="${c}" fill="#fff" opacity=".5"/><g clip-path="url(#${id})"><rect x="0" y="${y.toFixed(1)}" width="44" height="50" fill="${couleur}" opacity=".9"/><rect x="11" y="30" width="3" height="30" rx="1.5" fill="#fff" opacity=".5"/></g><path d="${c}" fill="none" stroke="#5F786D" stroke-width="1.2"/><rect x="14" y="18" width="16" height="7" rx="1" fill="#D8DFDA" stroke="#5F786D" stroke-width=".8"/><path d="M13 5h18l-2 13H15z" fill="#8A6444"/></svg>`;
}
