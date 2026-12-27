// notes.json + e-*.json (étoiles) + catalogue/ + titres des boutiques -> base.json : une ligne par parfum
const fs=require('fs'),vm=require('vm');const A='../../',CAT='./';
const nez=fs.readFileSync(A+'nez.js','utf8'),pris=['plat','mots'].map(n=>nez.match(new RegExp('^const '+n+' = .*$','m'))[0]).join('\n');
const c=vm.createContext({console});vm.runInContext(pris+'\n'+fs.readFileSync(A+'catalogue.js','utf8').replace("'use strict';",'')+'\n'+fs.readFileSync(A+'notes.js','utf8')+'\nthis.x={plat,mots,ctConc,ctMaison,ctNom,ctPaquet,NOTES}',c);const {plat,mots,ctConc,ctMaison,ctNom,NOTES}=c.x;
const HORS=/coffret|gift|\bsets?\b|\bpack\b|bundle|\bkit\b|discovery|d[ée]couverte|candle|bougie|soap|savon|incense|encens|diffus|bakhoor|bukhoor|body|lotion|deo\b|deod|d[ée]odor|hair|cheveux|cr[èe]me|shampo|douche|wash|\bgel\b|room|keychain|collection \(|\+| & .* & |trio|duo\b|\bset\b|powder\b.*body/i;
// 1. les parfums du catalogue
const G=new Map(),parNom=new Map();for(const f of fs.readdirSync(A+'catalogue').filter(f=>/^\d\d\.json$/.test(f)))for(const [n,l] of Object.entries(JSON.parse(fs.readFileSync(A+'catalogue/'+f))))for(const [m,ph,pr] of l){const g={n,m,ph,pr,src:[],av:[],ti:{},ma:{}};G.set(n+'|'+m,g);(parNom.get(n)||parNom.set(n,[]).get(n)).push(g)}
const maisons=[...new Set([...G.values()].map(g=>g.m))].filter(m=>m.length>2).sort((a,b)=>b.length-a.length),setM=new Set(maisons);
const BANAL=new Set(['collection','perfume','unisex','original','luxury','oud','the','new','box','man','woman']);
const memo=new Map();
function placer(t,v){ // produit -> parfum
  const cle=t+'|'+v;if(memo.has(cle))return memo.get(cle);let r=null;
  let mk=ctMaison(v).join(' ');const tt=' '+mots(t).join(' ')+' ';
  if(!setM.has(mk)||/^(fragrancesline|france|aedes|twisted lily|sykz)/.test(mk)){const k=maisons.find(k=>!BANAL.has(k)&&(k.length>4||k.includes(' '))&&tt.includes(' '+k+' '));if(k)mk=k}
  const nom=ctNom(t.split(/\s+[-–|•]\s+/).filter(s=>!/^(eau de|edp|edt|extrait|parfum mixte|parfum$|parfum (homme|femme)|tester|sample|travel)/i.test(s.trim())).join(' ').replace(/\b(sample|decant|travel( spray)?|miniature|refill|vintage|leaving soon.*|new launch|rare|tester)\b/ig,' '),v+' '+mk);
  if(nom&&mk){const M=mk.split(' ');let l=(parNom.get(nom)||[]).filter(g=>{const B=g.m.split(' ');return B.every(m=>M.includes(m))||M.every(m=>B.includes(m))});r=l[0]||null;if(!r&&nom.length<50&&setM.has(mk)){r={n:nom,m:mk,ph:[],pr:[],src:[],av:[],ti:{},ma:{},neuf:1};(parNom.get(nom)||parNom.set(nom,[]).get(nom)).push(r);G.set(nom+'|'+mk,r)}}
  memo.set(cle,r);return r}
// 2. titres lisibles
const PETITS=/^(de|du|des|la|le|les|l|d|the|by|and|et|of|a|in|en|pour|for)$/i;
const propre=(t,v)=>{let s=t.replace(/\([^)]*\)|\[[^\]]*\]/g,' ').split(/\s+[|•]\s+|\s+-\s+(?=(?:eau de|edp|edt|extrait|parfum|\d))/i)[0];
  s=s.replace(/\b\d+([.,]\d+)?\s*(fl\.?\s*)?(ml|oz)\b\.?/gi,' ').replace(/\b(eau de (parfum|toilette|cologne)|extrait de parfum|e\.?d\.?[pt]\.?|spray|vaporisateur|perfume|fragrance|tester|unisex|sample|decant|travel|miniature)\b/gi,' ').replace(/\bfor (man\/woman|man|woman|men|women|him|her)( and (women|woman))?\b|\bpour (homme|femme) et (homme|femme)\b|\bmixte\b/gi,' ').replace(/\s*\/\s*/g,' ');
  return s.replace(/\s+/g,' ').trim()};
const oteMaison=(s,v,m)=>{const e=[v,m].filter(Boolean).sort((a,b)=>b.length-a.length);for(const x of e){const r=x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/['’]/g,"['’]");s=s.replace(new RegExp('\\s*\\b(?:by|de|par|from)\\s+'+r+'\\s*$','i'),'').replace(new RegExp('^'+r+'\\s*[-–:]?\\s+','i'),'').replace(new RegExp('\\s+[-–]?\\s*'+r+'$','i'),'')}return s.replace(/^[-–:,\s]+|[-–:,\s]+$/g,'').replace(/^by\s+/i,'').replace(/\s+by$/i,'').trim()};
const titre=(g,t,v)=>{const s=oteMaison(propre(t,v),v,g.m);if(!s||s.length>46)return;const w=/[a-z]/.test(s)&&/[A-Z]/.test(s)?s:s.toLowerCase().split(' ').map((x,i)=>i&&PETITS.test(x)?x:x.charAt(0).toUpperCase()+x.slice(1)).join(' ');if(ctNom(w,g.m)!==g.n)return;g.ti[w]=(g.ti[w]||0)+1;if(ctMaison(v).join(' ')===g.m||ctMaison(v).some(m=>g.m.split(' ').includes(m)))g.ma[v]=(g.ma[v]||0)+1};
for(const f of fs.readdirSync(CAT).filter(f=>/\.\w+\.json$/.test(f)&&!/^(b-|e-|idx)/.test(f)))for(const x of JSON.parse(fs.readFileSync(CAT+f))){if(HORS.test(x.t))continue;const g=placer(x.t,x.v);if(g)titre(g,x.t,x.v)}
// 3. notes
const tit={};for(const f of fs.readdirSync('.').filter(f=>/^b-/.test(f)))for(const x of JSON.parse(fs.readFileSync(f)))tit[f.slice(2,-5)+'/'+x.h]=x;
const genre=(t,g)=>{const s=' '+plat(t)+' ';if(/man ?\/ ?woman|men and women|unisex|mixte/.test(s))return '';const f=/\b(for|pour) (woman|women|her|femme)\b|\bpour elle\b|\bfemme\b|\bwom[ae]n\b|\bperfume$/.test(s),h=/\b(for|pour) (man|men|him|homme)\b|\bhomme\b|\bm[ae]n\b|\buomo\b|\bcologne$/.test(s);if(f!==h)return f?'f':'h';const e=' '+plat((g||[]).join(' ; '))+' ';if(/unisex/.test(e))return '';const F=/gender_women|womens? fragrance|women's|feminine/.test(e),H=/gender_men|(^| )mens fragrance|(^| )men's|masculine/.test(e);return F!==H?(F?'f':'h'):''};
const N=JSON.parse(fs.readFileSync('notes.json'));let mis=0;for(const x of N){if(HORS.test(x.t+' '+x.y))continue;const g=placer(x.t,x.v);if(!g)continue;mis++;titre(g,x.t,x.v);g.src.push({s:x.s,q:x.r.q,...x.r,c0:ctConc(x.t),g:genre(x.t,tit[x.s+'/'+x.h]?.g)})}
// 4. étoiles : moyenne pondérée par le nombre d'avis, une boutique compte une fois par produit
let et=0;for(const f of fs.readdirSync('.').filter(f=>/^e-/.test(f))){const s=f.slice(2,-5).replace('perfumebox.com','theperfumebox.com').replace('thethe','the');for(const [h,[a,n]] of Object.entries(JSON.parse(fs.readFileSync(f)))){const x=tit[s+'/'+decodeURIComponent(h)];if(!x||HORS.test(x.t))continue;const g=placer(x.t,x.v);if(g){g.av.push([a,n,s]);et++}}}
const cos=(a,b)=>{const A=new Set(a),i=b.filter(x=>A.has(x)).length;return i/Math.sqrt(a.length*b.length||1)},tout=s=>[...new Set([...s.t,...s.c,...s.f,...s.n])];
const out=[];for(const g of G.values()){
  // la source la plus complète, départagée par l'accord avec les autres
  /* une version « homme » et une version « femme » du même nom sont deux parfums : on ne mélange pas leurs notes */
  const choisir=L=>{if(!L.length)return null;for(const s of L){const T=tout(s),o=L.filter(x=>x!==s);s.pt=s.q*.45+Math.min(T.length,10)*.08+(o.length?4*o.reduce((a,x)=>a+cos(T,tout(x)),0)/o.length:1)+(['extrait','parfum','elixir'].includes(s.c0)?-.8:0)}return [...L].sort((x,y)=>y.pt-x.pt)[0]};
  const H=g.src.filter(x=>x.g==='h'),F=g.src.filter(x=>x.g==='f');let b=choisir(g.src),autre=null;
  if(b)for(const L of [H,F]){const x=choisir(L);if(x&&!autre&&b.g!==x.g&&cos(tout(b),tout(x))<.4)autre=x}
  if(b)b=choisir(g.src);
  const pr=g.pr.length?(l=>{const pts=x=>(x[4]+1)*(x[1]<50?.35:x[1]>125?.3:1)*(x[0]>2?.4:1);return [...l].sort((a,b)=>pts(b)-pts(a)||Math.abs(a[1]-100)-Math.abs(b[1]-100))[0]})(g.pr):null;
  const nb=g.av.reduce((a,x)=>a+x[1],0),moy=nb?g.av.reduce((a,x)=>a+x[0]*x[1],0)/nb:0,meil=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].length-b[0].length)[0]?.[0];
  const nom=meil(g.ti),mai=meil(g.ma);if(!nom)continue;
  out.push({nom,mai:mai||g.m.replace(/\b[a-z]/g,x=>x.toUpperCase()),k:g.n,m:g.m,b:b&&{t:b.t,c:b.c,f:b.f,n:b.n,q:b.q,s:b.s,g:b.g,nb:new Set(g.src.map(x=>x.s)).size},pr:pr&&[pr[1],pr[2],pr[3]],av:nb?[Math.round(moy*100)/100,nb]:null,ph:g.ph.length,neuf:g.neuf});
  if(autre)out.push({nom:nom+(autre.g==='h'?' pour homme':' pour femme'),mai:out[out.length-1].mai,k:g.n+(autre.g==='h'?' #h':' #f'),m:g.m,b:{t:autre.t,c:autre.c,f:autre.f,n:autre.n,q:autre.q,s:autre.s,g:autre.g,nb:1},pr:null,av:null,ph:0,var:1});
}
fs.writeFileSync('base.json',JSON.stringify(out));
const n=f=>out.filter(f).length;console.log('produits placés',mis,'/',N.length,'| parfums',out.length,'/',G.size,'| avec notes',n(x=>x.b),'pyramide',n(x=>x.b?.q>=2),'liste nette',n(x=>x.b?.q==4),'| notes+prix',n(x=>x.b&&x.pr),'| avec avis',n(x=>x.av),'≥5 avis',n(x=>x.av?.[1]>=5),'étoiles placées',et,'| nouveaux',n(x=>x.neuf));
if(process.argv[2])for(const q of process.argv.slice(2)){const l=out.filter(x=>plat(x.nom+' '+x.mai).includes(plat(q))).slice(0,5);for(const x of l)console.log(q,'→',x.nom,'|',x.mai,'|',x.pr,'|',x.av,'|',x.b?x.b.q+' '+x.b.s+' x'+x.b.nb+' '+['t','c','f','n'].map(k=>x.b[k].map(y=>NOTES[y].n).join(', ')).join(' / '):'—')}
