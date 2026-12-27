// final.json -> catalogue/parfums.json : une ligne par parfum, les plus répandus d'abord
const fs=require('fs'),vm=require('vm');const A='../../';
const nez=fs.readFileSync(A+'nez.js','utf8'),pris=['plat','mots'].map(n=>nez.match(new RegExp('^const '+n+' = .*$','m'))[0]).join('\n');
const c=vm.createContext({});vm.runInContext(pris+'\n'+fs.readFileSync(A+'catalogue.js','utf8').replace("'use strict';",'')+'\nthis.x={mots,ctNom}',c);const {mots,ctNom}=c.x;
const B=JSON.parse(fs.readFileSync('final.json'));
/* deux noms dont la version « femme » est la plus connue */
for(const [k,m] of [['angel','mugler'],['scandal','gaultier']]){const x=B.find(x=>!x.var&&x.m.includes(m)&&ctNom(x.nom,x.mai)===k),y=B.find(y=>y.var&&y.m===x?.m&&y.b.g==='f'&&y.nom.startsWith(x.nom+' pour'));if(x&&y){[x.b,y.b]=[y.b,x.b];y.nom=x.nom+' pour homme';console.log('échangé',x.nom)}else console.log('pas de version femme',k,!!x)}
const pop=x=>(x.b?.nb||0)*1.2+Math.log2(1+(x.av?.[1]||0))+(x.pr?1:0)+(x.ph?1:0);B.sort((a,b)=>pop(b)-pop(a)||a.nom.localeCompare(b.nom));
const N=[],iN=new Map(),M=[],iM=new Map();const id=(l,i,x)=>{if(!i.has(x)){i.set(x,l.length);l.push(x)}return i.get(x)};
const f={};for(const x of B)if(x.b)for(const k of ['t','c','f','n'])for(const y of x.b[k])f[y]=(f[y]||0)+1;for(const y of Object.keys(f).sort((a,b)=>f[b]-f[a]))id(N,iN,y);
const cc=y=>iN.get(y).toString(36).padStart(2,'0');let cles=0;
const L=B.map(x=>{const k=ctNom(x.nom.replace(/ pour (homme|femme)$/,x.var?'':'$&'),x.mai),simple=mots(x.nom).sort().join(' '),b=x.b?['t','c','f','n'].map(s=>x.b[s].map(cc).join('')).join('.').replace(/\.+$/,m=>x.b.n.length?m:''):'';const cle=x.var?'#'+x.b.g:k===simple?'':(cles++,k);
  return [x.nom,id(M,iM,x.mai).toString(36),b,x.b?x.b.nb:'',x.pr?x.pr.join(','):'',x.av?Math.round(x.av[0]*100)+','+x.av[1]:'',cle].join('\t').replace(/\t+$/,'')});
const d={date:'27 décembre 2026',notes:N,maisons:M,l:L.join('\n')};fs.writeFileSync(A+'catalogue/parfums.json',JSON.stringify(d));
const z=require('zlib').gzipSync(JSON.stringify(d)).length;console.log('parfums',L.length,'clés à part',cles,'Ko',JSON.stringify(d).length>>10,'compressé',z>>10);console.log(L.slice(0,12).join('\n'));
