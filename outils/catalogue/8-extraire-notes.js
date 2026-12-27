// b-*.json (descriptions des boutiques) -> notes.json : pour chaque produit, tête / cœur / fond en clés de notes.js
const fs=require('fs'),vm=require('vm');const A='../../';
const c=vm.createContext({console,indexedDB:{},Date,Math});
vm.runInContext(fs.readFileSync(A+'notes.js','utf8')+'\n'+fs.readFileSync(A+'nez.js','utf8').split('/* ---------- stockage')[0]+'\n'+fs.readFileSync(A+'nez.js','utf8').match(/const INDEX_FR[\s\S]*?\n}\n/)[0]+'\nthis.x={NOTES,ALIAS,plat,mots,canon}',c);
const {NOTES,ALIAS,plat,canon}=c.x;
/* mots trop courants pour être pris au vol dans une phrase */
const NON=new Set('the,air,skin,sun,peau,wood,woods,bois,clean,propre,frais,fresh,sweet,green,vert,warm,spices,flowers,fruits,sea,mer,eau,water,metal,cream,ice,dust,smoke note,dark,paper,floral,fleurs,sel,rain,earth,terre'.split(','));
const EXTRA={'tobaco':'tobacco','woodsy notes':'woody notes','dry woods':'woody notes','precious woods':'woody notes','bois precieux':'woody notes','myrhh':'myrrh','sandal wood':'sandalwood','cypriol oil or nagarmotha':'cypriol','nagarmotha':'cypriol','grapes':'grape','tuberoses':'tuberose','roses':'rose','apples':'apple','strawberries':'strawberry','raspberries':'raspberry','peaches':'peach','pears':'pear','oranges':'orange','lemons':'lemon','mandarins':'mandarin','tangerines':'tangerine','almonds':'almond','plums':'plum','cherries':'cherry','coconuts':'coconut','violets':'violet','vetyver':'vetiver','agar wood':'oud','agarwood':'oud','bois d\'agar':'oud','bois de oud':'oud','musks':'musk','muscs':'musk','cedars':'cedar','patchouly':'patchouli','cocoa bean':'cocoa','muguet':'lily of the valley','lily-of-the-valley':'lily of the valley','frankincense':'incense','olibanum':'incense','cistus':'labdanum','tonka beans':'tonka bean','tonka':'tonka bean','vanilla pods':'vanilla','ambrofix':'ambroxan','ambrox':'ambroxan','muscade':'nutmeg','palisander rosewood':'rosewood','brazilian rosewood':'rosewood','kashmir wood':'cashmere wood','cashmere':'cashmere wood'};
const T=new Map();const met=(t,k)=>{t=plat(t).replace(/[^a-z0-9' -]/g,' ').replace(/\s+/g,' ').trim();if(t.length>=3&&!NON.has(t)&&!T.has(t)&&NOTES[k])T.set(t,k)};
for(const k in NOTES){met(k,k);met(NOTES[k].n,k)}for(const a in ALIAS)met(a,ALIAS[a]);for(const a in EXTRA)met(a,canon(EXTRA[a]));
for(const n of NON)T.delete(n);
const MAX=Math.max(...[...T.keys()].map(t=>t.split(/[ -]/).length));
function cueillir(s){ // les notes citées, dans l'ordre, la plus longue d'abord
  const l=plat(s).replace(/œ/g,'oe').replace(/[^a-z0-9' -]/g,' | ').replace(/-/g,' ').split(/\s+/).filter(Boolean),out=[];
  for(let i=0;i<l.length;i++)for(let n=Math.min(MAX,l.length-i);n>0;n--){const t=l.slice(i,i+n).join(' '),k=T2.get(t);if(k){if(!out.includes(k))out.push(k);i+=n-1;break}}
  return out}
const T2=new Map([...T].map(([t,k])=>[t.replace(/-/g,' '),k]));
const ent={amp:'&',nbsp:' ',eacute:'é',egrave:'è',agrave:'à',ccedil:'ç',rsquo:'’',lsquo:'‘',ecirc:'ê',oelig:'œ',ndash:'–',mdash:'—',quot:'"'};
const texte=b=>b.replace(/<(style|script)[\s\S]*?<\/\1>/gi,' ').replace(/<br\s*\/?>|<\/(p|li|div|h\d|tr|td|ul)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&(#\d+|#x[\da-f]+|\w+);/gi,(m,e)=>e[0]=='#'?String.fromCodePoint(e[1]=='x'?parseInt(e.slice(2),16):+e.slice(1)):ent[e.toLowerCase()]??' ').replace(/\u00a0/g,' ').replace(/[ \t]+/g,' ');
/* repères d'étage : « top notes: », « les notes de cœur », « the base », « opens with » */
const REP=/\b(?:(top(?:[ -]?notes?)?|head(?: notes?)?|opening(?: notes?)?|opens?(?: up)? (?:with|on)|starts? with|begins? with|first notes|notes? de t[êe]te|t[êe]te\s*:|s['’]ouvre (?:sur|avec)|ouverture)|(middle(?: notes?)?|heart(?:[ -]?notes?)?|mid[ -]?notes?|at (?:its|the) (?:core|heart)|notes? de c(?:œ|oe)ur|(?:au )?c(?:œ|oe)ur)|(base(?:[ -]?notes?)?|bottom notes?|dry[ -]?down|dries down|foundation|notes? de fond|(?:le )?fond\b|(?:la )?base repose))(?![a-z])/gi;
function lire(b){
  const t=texte(b),m=[...t.matchAll(REP)],e={t:[],c:[],f:[]};let liste=0;
  for(let i=0;i<m.length;i++){
    const k=m[i][1]?'t':m[i][2]?'c':'f',d=m[i].index+m[i][0].length,s=t.slice(d,Math.min(m[i+1]?.index??1e9,d+420));
    /* une liste « Top notes: a, b, c » s'arrête à la ligne ; une phrase s'arrête au deuxième point */
    const net=/^\s*(?:\([^)\n]*\))?\s*[:–—\n-]/.test(s),q=net?s.replace(/^[\s:–—-]+/,'').split(/\n/)[0]:s.split(/\n\s*\n|\.\s/).slice(0,1).join('. '),n=cueillir(q);
    if(net&&n.length&&!e[k].net){e[k]=Object.assign(n,{net:1})}else if(!e[k].net&&n.length>e[k].length)e[k]=n;
  }
  liste=['t','c','f'].filter(k=>e[k].net).length;
  for(const k of ['t','c','f'])e[k]=[...e[k]].slice(0,12);
  const et=['t','c','f'].filter(k=>e[k].length).length;let n=[];
  if(et<2){ // pas de pyramide : « Notes : a, b, c », ou « notes of a, b and c »
    const l=t.match(/(?:^|\n)\s*(?:key |main |fragrance |scent )?notes?\s*(?:olfactives?)?\s*[:\n–-]\s*([^\n]{4,300})/i),p=[...t.matchAll(/\b(?:notes? (?:of|de|d['’])|accords? (?:of|de)|blend of|fusion of|m[ée]lange (?:de|d['’])|features?|infused with|composed of|combin\w+)\s+([^.\n]{4,220})/gi)].map(x=>x[1]).join(' , ');
    n=[...new Set([...e.t,...e.c,...e.f,...cueillir(l?l[1]:p)])].slice(0,14);e.t=e.c=e.f=[];
    if(n.length<(l?2:3))n=[];
  }
  return {t:e.t,c:e.c,f:e.f,n,q:et>=2?(liste>=2?4:et==3?3:2):n.length?1:0};
}
module.exports={lire,cueillir,texte,NOTES};
if(require.main===module){
  const out=[];for(const f of fs.readdirSync('.').filter(f=>/^b-.*json$/.test(f))){const d=JSON.parse(fs.readFileSync(f)),q=[0,0,0,0,0];
    for(const x of d){const r=lire(x.b);if(r.q<2&&/ministry|fragrancelord/.test(f)){const n=[...new Set(x.g.flatMap(g=>g.length<30&&T2.has(plat(g).replace(/-/g,' '))?[T2.get(plat(g).replace(/-/g,' '))]:[]))];if(n.length>=3&&n.length>r.n.length&&/fragrancelord/.test(f))Object.assign(r,{t:[],c:[],f:[],n,q:1})}q[r.q]++;if(r.q)out.push({t:x.t,v:x.v,y:x.y,h:x.h,s:f.slice(2,-5),r})}
    console.log(f,d.length,'rien/vrac/2 étages/phrases/listes',q.join(' '))}
  fs.writeFileSync('notes.json',JSON.stringify(out));console.log('total',out.length);
  for(let i=0;i<out.length;i+=Math.ceil(out.length/28)){const x=out[i],n=k=>x.r[k].map(y=>NOTES[y].n).join(', ');console.log('·',x.s,'|',x.t.slice(0,60),'| q'+x.r.q,'|',n('t'),'/',n('c'),'/',n('f'),'/',n('n'))}
}
