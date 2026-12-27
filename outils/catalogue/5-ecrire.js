// idx.note -> catalogue/00.json ... 63.json
const fs=require('fs'),vm=require('vm');const A='../../';const nez=fs.readFileSync(A+'nez.js','utf8'),pris=['plat','mots'].map(n=>nez.match(new RegExp('^const '+n+' = .*$','m'))[0]).join('\n');
const c=vm.createContext({});vm.runInContext(pris+'\n'+fs.readFileSync(A+'catalogue.js','utf8').replace("'use strict';",'')+'\nthis.x={ctPaquet,CT_PAQUETS,CT_CONCS,CT_BOUTIQUES}',c);const {ctPaquet,CT_PAQUETS,CT_CONCS,CT_BOUTIQUES}=c.x;
const G=JSON.parse(fs.readFileSync('idx.note2'));const med=l=>{l=[...l].sort((a,b)=>a-b);return l[l.length>>1]};
const P=Array.from({length:CT_PAQUETS},()=>({}));let ni=0,np=0,n=0;
for(const g of G){
  const im=[];for(const x of g.i)if((x[4]>=3||!im.length)&&im.length<3&&!im.some(y=>y[2]===x[1])){const b=CT_BOUTIQUES.findIndex(([h,,u])=>h===x[2]&&x[1].startsWith(u));if(b>=0)im.push([CT_CONCS.indexOf(x[0]),b,x[1],x[4]])}
  const par={};for(const o of g.p){const k=o[0]+'|'+o[1];(par[k]=par[k]||[]).push(o)}
  const mlm=g.p.length?med(g.p.map(o=>o[2]/o[1]**.7)):0,pr=[];
  for(const l of Object.values(par)){let v=l.filter(o=>o[3]);if(!v.length)v=l;const m=med(v.map(o=>o[2]));v=v.filter(o=>o[2]>m*.5&&o[2]<m*1.8);const r=m/l[0][1]**.7/mlm;if(r<.35||r>2.8)continue;pr.push([CT_CONCS.indexOf(l[0][0]),l[0][1],Math.round(Math.min(...v.map(o=>o[2]))),Math.round(Math.max(...v.map(o=>o[2]))),v.length])}
  pr.sort((a,b)=>b[4]-a[4]);if(!im.length&&!pr.length)continue;n++;if(im.length)ni++;if(pr.length)np++;
  const s=P[ctPaquet(g.n)];(s[g.n]=s[g.n]||[]).push([g.m,im.map(x=>[x[0],x[1],x[2].slice(CT_BOUTIQUES[x[1]][2].length)]),pr.slice(0,5)]);
}
fs.mkdirSync(A+'catalogue',{recursive:true});let t=0;P.forEach((s,i)=>{const j=JSON.stringify(s);t+=j.length;fs.writeFileSync(A+'catalogue/'+String(i).padStart(2,'0')+'.json',j)});
console.log('parfums',n,'photo',ni,'prix',np,'total Ko',t>>10,'max Ko',Math.max(...P.map(s=>JSON.stringify(s).length))>>10);
