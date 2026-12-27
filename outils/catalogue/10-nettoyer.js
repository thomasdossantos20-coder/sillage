// base.json -> doublons fusionnés, maisons propres, inspirations citées par les boutiques -> final.json
const fs=require('fs'),vm=require('vm');const A='../../';
const nez=fs.readFileSync(A+'nez.js','utf8'),pris=['plat','mots'].map(n=>nez.match(new RegExp('^const '+n+' = .*$','m'))[0]).join('\n');
const c=vm.createContext({console});vm.runInContext(pris+'\n'+fs.readFileSync(A+'catalogue.js','utf8').replace("'use strict';",'')+'\n'+fs.readFileSync(A+'notes.js','utf8')+'\nthis.x={plat,mots,ctConc,ctMaison,ctNom,NOTES}',c);const {plat,mots,ctMaison,ctNom,NOTES}=c.x;
let B=JSON.parse(fs.readFileSync('base.json'));
const BOUT=/^(scents? angel|fragrancesline|sykz|aedes|twisted lily|perfumes? de france|parfums de france|intense oud|fragrance ?lord|fragflex|beauty platz|perfume ?box|the perfume box|perfumeonline|ministry of scent|default|vendor|unknown)/i;
const netM=v=>v.replace(/^by\s+/i,'').replace(/\s*\((retail|decant|samples?|vintage|niche)[^)]*\)/ig,'').replace(/\s+/g,' ').trim();
const BRUIT=/air freshener|brand new|in box|partial|\bused\b|leaving soon|d[’']int[ée]rieur|concentr[ée] de|\boil\b|attar|\bmist\b|after ?shave|\bbalm\b|\brefill|travel|roll ?on|without|damaged|unboxed|\bcase\b|gift|\bset\b|\bbundle|sample|candle|\bkit\b|brume|all over|\bcap\b|\blot\b|\bmini\b|\bsprays\b|, .* & |\bduo\b|\btrio\b|collection of|\+/i;
B=B.filter(x=>!BRUIT.test(x.nom)&&!BOUT.test(x.m));for(const x of B)if(x.m==='boss'&&/^bottled/i.test(x.nom))x.nom='Boss '+x.nom;
// une seule écriture par maison : la plus fréquente
const f={};for(const x of B){x.mai=netM(x.mai);if(BOUT.test(x.mai))x.mai='';if(x.mai){(f[x.m]=f[x.m]||{});f[x.m][x.mai]=(f[x.m][x.mai]||0)+1+(/[a-z]/.test(x.mai)?.5:0)}}
const best={};for(const m in f)best[m]=Object.entries(f[m]).sort((a,b)=>b[1]-a[1])[0][0];
/* « kurkdjian » et « francis kurkdjian » : la même maison si l'une contient l'autre et partage au moins trois noms */
const parM={};for(const x of B)(parM[x.m]=parM[x.m]||new Set()).add(x.k);
const ms=Object.keys(parM).sort((a,b)=>parM[b].size-parM[a].size),vers={};
for(const a of ms){const A1=a.split(' ');for(const b of ms){if(a===b||vers[b])continue;const B1=b.split(' ');if(B1.length>=A1.length||!B1.every(w=>A1.includes(w)))continue;let n=0;for(const k of parM[b])if(parM[a].has(k))n++;if(n>=2||(n===1&&parM[b].size<=3))vers[parM[a].size>=parM[b].size?b:a]=parM[a].size>=parM[b].size?a:b}}
Object.assign(vers,{yvessaintlaurent:'yves saint laurent',dior:'christian dior'});for(const k in vers)if(!parM[vers[k]])delete vers[k];
const chef=m=>{let i=0;while(vers[m]&&i++<5)m=vers[m];return m};
/* « Maison Alhambra Baroque » vendu par Lattafa : le nom porte la vraie maison */
const taille={};for(const x of B)taille[x.m]=(taille[x.m]||0)+1;const grandes=Object.keys(taille).filter(m=>taille[m]>=8&&m.length>4&&best[m]);
for(const x of B){const t=' '+mots(x.nom).join(' ')+' ';for(const m of grandes)if(m!==x.m&&!x.m.includes(m)&&!m.includes(x.m)){const d=mots(best[m]).join(' ');if(d.split(' ').length>1&&t.startsWith(' '+d+' ')&&t.length>d.length+4){const n=d.split(' ').length;x.nom=x.nom.split(/\s+/).slice(n).join(' ').replace(/^[-–:]\s*/,'');x.m=m;break}}}
for(const x of B)x.nom=x.nom.replace(/\s+by\s+[A-Z][\w ]+$/,'').replace(/\s+Edition$/,m=>/(gold|limited|red|blue|white|black|pink|royal|night|collector|anniversary|rouge|summer|gourmand|ruby|amber|dubai|carbon|tobacco) edition$/i.test(x.nom)?m:'').trim()||x.nom;
const T=new Map();for(const x of B){const m=chef(x.m),mai=best[m]||x.mai||m.replace(/\b[a-z]/g,y=>y.toUpperCase());let nom=x.nom;
  const w=mots(mai).join(' ');const r=new RegExp('^(the\\s+)?'+mai.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"\\s*[-–:']?s?\\s+",'i');if(r.test(nom)&&nom.replace(r,'').length>1)nom=nom.replace(r,'');nom=nom.replace(/^paris\s*[-–]\s*/i,'').replace(/^[^\p{L}\p{N}]+/u,'');
  const k=ctNom(nom,mai)+(x.var?' #'+x.b.g:'')+'|'+m,o=T.get(k);x.nom=nom;x.mai=mai;x.m=m;if(!nom)continue;
  if(!o){T.set(k,x);continue}
  const a=(o.b?.q||0)+(o.b?.nb||0)*.3>=(x.b?.q||0)+(x.b?.nb||0)*.3?o:x,b=a===o?x:o;a.b=a.b||b.b;if(a.b&&b.b&&a.b!==b.b)a.b.nb+=b.b.nb;a.pr=a.pr||b.pr;a.ph=a.ph||b.ph;if(b.av)a.av=a.av?[Math.round(100*(a.av[0]*a.av[1]+b.av[0]*b.av[1])/(a.av[1]+b.av[1]))/100,a.av[1]+b.av[1]]:b.av;if(b.nom.length<a.nom.length&&ctNom(b.nom,mai)+'|'+m===k)a.nom=b.nom;T.set(k,a)}
B=[...T.values()].filter(x=>x.b||x.pr||x.av||x.ph);
// inspirations : « clone of Scandal by Jean Paul Gaultier », seulement si la maison et le nom sont cités
const parMaison={};for(const x of B)(parMaison[x.m]=parMaison[x.m]||[]).push(x);
const mm=Object.keys(parMaison).filter(m=>m.length>3&&!/^(perfume|collection|oud|the|amber|rose|legend|desert|paris|london|elements|nature|memo|state|glory|signature|secret|heritage|royal|dream)$/.test(m)).sort((a,b)=>b.length-a.length);
const V=/(clone of|dupe (?:of|for|de|du)|alternative (?:to|for|à|au)|smells? (?:just |very )?(?:like|similar to)|inspired by|inspir[ée]e? (?:de|du|par)|similar to|reminiscent of|comparable to|rappelle|interpretation of|twist on|homage to|take on)\s+([^.\n!]{3,110})/gi;
const {texte}=require('./8-extraire-notes.js');const out=[];const idx=new Map();for(const x of B)idx.set(x.k+'|'+x.m,x);
const titres=new Map();for(const x of B){const k=ctNom(x.nom,x.mai);if(!x.var)(titres.get(k)||titres.set(k,[]).get(k)).push(x)}
const place=(t,v)=>{const k=ctNom(t.split(/\s+[-–|]\s+/)[0],v),M=ctMaison(v);return (titres.get(k)||[]).find(x=>x.m.split(' ').some(w=>M.includes(w)))};
const vus=new Set();for(const fi of fs.readdirSync('.').filter(f=>/^b-/.test(f)))for(const p of JSON.parse(fs.readFileSync(fi))){
  const t=p.t+'\n'+texte(p.b);for(const m of t.matchAll(V)){const s=' '+mots(m[2]).join(' ')+' ';for(const h of mm){if(!s.includes(' '+h+' '))continue;
    const reste=s.replace(' '+h+' ',' ');const l=parMaison[h].filter(x=>{const n=ctNom(x.nom,x.mai).split(' ');return n.join('').length>=4&&n.every(w=>reste.includes(' '+w+' '))}).sort((a,b)=>b.nom.length-a.nom.length)[0];
    if(l){const d=place(p.t,p.v);if(d&&d.m!==l.m&&!vus.has(d.k+d.m+l.k+l.m)){vus.add(d.k+d.m+l.k+l.m);out.push({d:[d.nom,d.mai],o:[l.nom,l.mai],v:m[1].toLowerCase(),s:fi.slice(2,-5)+'/products/'+p.h,x:m[2].slice(0,80)})}}break}}}
fs.writeFileSync('final.json',JSON.stringify(B));fs.writeFileSync('inspi.json',JSON.stringify(out));
const n=f=>B.filter(f).length;console.log('parfums',B.length,'maisons',new Set(B.map(x=>x.mai)).size,'notes',n(x=>x.b),'pyramides',n(x=>x.b?.q>=2),'prix',n(x=>x.pr),'notes+prix',n(x=>x.b&&x.pr),'avis',n(x=>x.av),'≥5',n(x=>x.av?.[1]>=5),'inspirations',out.length);
for(const x of out.slice(0,400).filter((_,i)=>i%Math.ceil(out.length/45)==0))console.log('  ',x.d.join(' / '),'←',x.v,'→',x.o.join(' / '),'|',x.x);
if(process.argv[2])for(const q of process.argv.slice(2))for(const x of B.filter(x=>plat(x.nom+' '+x.mai).includes(plat(q))).slice(0,5))console.log(q,'→',x.nom,'|',x.mai,'|',x.pr,'|',x.av,'|',x.b?x.b.q+' x'+x.b.nb+' '+['t','c','f','n'].map(k=>x.b[k].map(y=>NOTES[y].n).join(', ')).join(' / '):'—');
