const fs=require('fs'),vm=require('vm');const A='../../';
const nez=fs.readFileSync(A+'nez.js','utf8');const pris=['plat','mots'].map(n=>nez.match(new RegExp('^const '+n+' = .*$','m'))[0]).join('\n');
const c=vm.createContext({console});vm.runInContext(pris+'\n'+fs.readFileSync(A+'catalogue.js','utf8').replace("'use strict';",'')+'\nthis.x={plat,mots,ctConc,ctMaison,ctNom,ctPaquet}',c);const {plat,mots,ctConc,ctMaison,ctNom}=c.x;
const DEV={EUR:1,USD:1.0695,CAD:1.5362};const cur=f=>/sykz|bplatz|crivelli/.test(f)?'EUR':/ca\.json/.test(f)?'CAD':'USD';
const HORS=/sample|[ée]chantillon|decant|\bsets?\b|coffret|gift|\bpack\b|\bpcs?\b|piece|body|lotion|deo\b|deod|d[ée]odor|hair|cheveux|candle|bougie|soap|savon|cream|cr[èe]me|\bgel\b|incense|encens|diffuser|diffuseur|bakhoor|bukhoor|\bmini|kit\b|bundle|brume|\bmist\b|after ?shave|balm|baume|shampo|wash|douche|refill|recharge|\boil\b|huile|talc|powder|discovery|d[ée]couverte|room|int[ée]rieur|keychain|book|serum|mask|roll-?on|empty|\bcpo\b|attar|lait|pouch|vial|travel|lip|nail|mascara|makeup|sunscreen|cleanser|toner|\bx ?\d|\d ?x\b|\+/i;
const brut=[];for(const f of fs.readdirSync('.').filter(f=>f.endsWith('.json')&&!/^(idx|notes|b-|e-|base|final|inspi)/.test(f)))for(const x of JSON.parse(fs.readFileSync(f)))brut.push({...x,f:f.replace('.json','').replace('www.','')});
// maisons connues : citées par au moins deux boutiques
const vu={};for(const x of brut){const k=ctMaison(x.v).join(' ');if(k)(vu[k]=vu[k]||new Set()).add(x.f)}
const connues=Object.keys(vu).filter(k=>vu[k].size>=2&&k.length>2).sort((a,b)=>b.length-a.length);const set=new Set(connues);
const BANAL=new Set(['collection','perfume','unisex','original','luxury','oud','the','new','box','man','woman']);
const fois={};for(const x of brut)if(x.i){const b=x.f+x.i.split('?')[0].split('/').pop();fois[b]=(fois[b]||0)+1}
const ml=t=>{t=String(t).toLowerCase().replace(',','.');let m=t.match(/(\d+(?:\.\d+)?)\s*ml\b/);if(m)return Math.round(+m[1]);m=t.match(/(\d*\.?\d+)\s*(?:fl\.?\s*)?oz/);if(!m)return 0;const v=+m[1]*29.57;const s=[30,35,40,50,60,70,75,80,85,90,95,100,105,110,120,125,150,200,250].sort((a,b)=>Math.abs(a-v)-Math.abs(b-v))[0];return Math.abs(s-v)<=3.2?s:Math.round(v)};
const G=new Map();let gardes=0,sansM=0;
for(const x of brut){
  if(HORS.test(x.t+' '+x.y))continue;
  let mk=ctMaison(x.v).join(' ');const tt=' '+mots(x.t).join(' ')+' ';
  if((!set.has(mk)&&!tt.includes(' '+mk+' '))||/^(fragrancesline|france|aedes|twisted lily|sykz|empereur|chameau|monde|reperage)/.test(mk)){const k=connues.find(k=>!BANAL.has(k)&&(k.length>4||k.includes(' '))&&tt.includes(' '+k+' '));if(k)mk=k;else if(!mk||/fragrancesline|^france$|twisted|sykz|points/.test(mk)){sansM++;continue}}
  // « Marque - Nom - Eau de parfum » : le nom est le morceau qui reste
  const nom=ctNom(x.t.split(/\s+[-–|]\s+/).filter(s=>!/^(eau de|extrait|parfum mixte|parfum (homme|femme)|tester)/i.test(s.trim())).join(' '),x.v+' '+mk);if(!nom||nom.length>60)continue;
  const k=nom+'|'+mk;let g=G.get(k);if(!g)G.set(k,g={n:nom,m:mk,t:x.t,i:[],p:[]});gardes++;
  const ct=/\bcologne\b/i.test(x.t.replace(/eau de cologne/ig,''))&&/fragrancelord|scentsangel|sykz|twistedlily|aedes|bplatz/.test(x.f)?'edc':ctConc(x.t+' '+(/parfum|toilette|cologne/i.test(x.y)?x.y:''));
  for(const [vt,px,ok] of x.va){if(HORS.test(vt)||/tester|preowned|used|full|damaged|unboxed|sans bo|no box/i.test(vt+' '+x.t))continue;const s=ml(vt)||ml(x.t),e=+px/DEV[cur(x.f+(x.f=='perfumeonline.ca'?'.json':''))];if(s<25||s>250||e<3)continue;g.p.push([ctConc(vt)||ct,s,e,ok?1:0,x.f])}
  if(x.i&&fois[x.f+x.i.split('?')[0].split('/').pop()]<=2&&!/coming|placeholder|no-?image|logo|default/i.test(x.i))g.i.push([ct||ctConc(x.va[0]?.[0]||''),x.i.split('?')[0],x.f,/tester/i.test(x.t)?1:0]);
}
// même maison écrite autrement : « dior » / « christian dior », « kurkdjian » / « francis kurkdjian »
const parNom=new Map();for(const g of G.values())(parNom.get(g.n)||parNom.set(g.n,[]).get(g.n)).push(g);
let fus=0;for(const l of parNom.values())for(let a=0;a<l.length;a++)for(let b=a+1;b<l.length;b++){const A1=l[a].m.split(' '),B1=l[b].m.split(' ');if(A1.every(m=>B1.includes(m))||B1.every(m=>A1.includes(m))){l[a].i.push(...l[b].i);l[a].p.push(...l[b].p);if(l[b].m.length>l[a].m.length)l[a].m=l[b].m;l.splice(b,1);b--;fus++}}
const out=[...parNom.values()].flat().filter(g=>g.i.length||g.p.length);
console.log('produits',brut.length,'gardés',gardes,'sans maison',sansM,'parfums',out.length,'fusions',fus,'avec photo',out.filter(g=>g.i.length).length,'avec prix',out.filter(g=>g.p.length).length);
fs.writeFileSync('idx.brut',JSON.stringify(out));
for(const t of [['Oud Satin Mood','Maison Francis Kurkdjian'],['Baccarat Rouge 540','Maison Francis Kurkdjian'],['Sauvage','Dior'],["Angels' Share",'Kilian'],['Khamrah','Lattafa'],['Boss Bottled','Hugo Boss'],['Bakara Vanille','Collection Privée Paris'],['Gris Magique','Collection Privée Paris'],['Oud Maracujá','Maison Crivelli'],['Rouge Trafalgar','Dior'],['Replica Chasing Sunsets','Maison Margiela'],['Paradigme Le Parfum','Prada'],['Oud Rose','Horace'],['Détour Noir','Al Haramain'],['Mango Skin','Vilhelm Parfumerie'],['Club de Nuit Intense Man','Armaf'],['Layton','Parfums de Marly'],['Aventus','Creed'],['Black Opium','Yves Saint Laurent'],['Ombre Nomade','Louis Vuitton']]){const n=ctNom(...t),mm=ctMaison(t[1]),l=out.filter(g=>g.n===n&&mm.some(m=>g.m.split(' ').includes(m)));console.log(t[0],'→',n,'|',l.map(g=>g.m+' photos '+g.i.length+' prix '+g.p.length+' '+g.p.filter(p=>p[3]).slice(0,5).map(p=>p[0]+p[1]+':'+Math.round(p[2])).join(' ')).join(' // ')||'—')}
