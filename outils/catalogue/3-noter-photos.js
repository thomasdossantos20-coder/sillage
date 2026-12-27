const fs=require('fs'),sharp=require('sharp');sharp.concurrency(2);
const ORDRE=['twistedlily.com','fragrancelord.com','maisoncrivelli.com','aedes.com','sykz.fr','fragranceoutlet.com','scentsangel.com','fragflex.com','bplatz.fr','ministryofscent.com','perfumeonline.ca','perfumedefrance.com','intenseoud.com','theperfumebox.com','fragrancesline.com'];
const DEJA=new Map();for(const f of ['idx.note','idx.note2'])if(fs.existsSync(f))for(const g of JSON.parse(fs.readFileSync(f)))for(const x of g.i)DEJA.set(x[1],x[4]);
async function noter(u){if(DEJA.has(u))return DEJA.get(u);
  const r=await fetch(u+'?width=200',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status);
  const {data:d,info:{width:w,height:h,channels:c}}=await sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const cl=i=>d[i*c+3]<12||Math.min(d[i*c],d[i*c+1],d[i*c+2])>244;let bn=0,bt=0;for(let i=0;i<w;i++){bt+=2;bn+=cl(i)+cl((h-1)*w+i)}for(let j=0;j<h;j++){bt+=2;bn+=cl(j*w)+cl(j*w+w-1)}
  const blanc=bn/bt;if(blanc<.85)return 0;
  const hors=new Uint8Array(w*h),pile=[];for(let i=0;i<w;i++)pile.push(i,(h-1)*w+i);for(let j=0;j<h;j++)pile.push(j*w,j*w+w-1);
  while(pile.length){const i=pile.pop();if(hors[i]||!cl(i))continue;hors[i]=1;const a=i%w;if(a)pile.push(i-1);if(a<w-1)pile.push(i+1);if(i>=w)pile.push(i-w);if(i<w*(h-1))pile.push(i+w)}
  let x0=w,x1=0,y0=h,y1=0,n=0;for(let i=0;i<w*h;i++)if(!hors[i]){n++;const a=i%w,y=i/w|0;if(a<x0)x0=a;if(a>x1)x1=a;if(y<y0)y0=y;if(y>y1)y1=y}
  const W=x1-x0+1,H=y1-y0+1;if(W<15||H<30)return 0;
  let dif=0;for(let y=y0;y<=y1;y++)for(let a=x0;a<x0+W/2;a++)if(hors[y*w+a]!==hors[y*w+x1-(a-x0)])dif+=2;
  const sym=1-dif/(W*H),r2=H/W;return 2+(sym>.95?3:sym>.9?2:sym>.84?1:0)+(r2>1.15?1:r2<.8?-1:0)+(n/(W*H)>.97?-1:0);
}
(async()=>{const G=JSON.parse(fs.readFileSync('idx.brut'));let k=0,lu=0,err=0;const t0=Date.now(),hist={};
await Promise.all(Array.from({length:60},async()=>{while(k<G.length){const g=G[k++],vus=new Set();
  const l=g.i.filter(x=>!vus.has(x[1])&&vus.add(x[1])).sort((a,b)=>a[3]-b[3]||ORDRE.indexOf(a[2])-ORDRE.indexOf(b[2])),res=[];const bons={};
  for(const x of l.slice(0,7)){if(bons[x[0]]||(!x[0]&&Object.keys(bons).length))continue;let q=0;try{q=await noter(x[1]);lu++}catch{err++;continue}res.push([...x,q]);if(q>=6)bons[x[0]]=1}
  g.i=res.sort((a,b)=>b[4]-a[4]);const m=res[0]?.[4]??-1;hist[m]=(hist[m]||0)+1;
  if(k%4000===0)console.log(k,lu,err,Math.round((Date.now()-t0)/1000)+'s',JSON.stringify(hist));}}));
fs.writeFileSync('idx.note3',JSON.stringify(G));console.log('fini',lu,err,Math.round((Date.now()-t0)/1000)+'s',JSON.stringify(hist))})();
