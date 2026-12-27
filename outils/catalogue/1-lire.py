import json,subprocess,sys,time,concurrent.futures as F
H={'sykz.fr':'EUR','bplatz.fr':'EUR','www.maisoncrivelli.com':'EUR','fragflex.com':'USD','www.fragrancelord.com':'USD','fragranceoutlet.com':'USD','intenseoud.com':'USD','www.perfumeonline.ca':'CAD','theperfumebox.com':'USD','ministryofscent.com':'USD','www.scentsangel.com':'USD','perfumedefrance.com':'USD','www.fragrancesline.com':'USD','aedes.com':'USD','www.twistedlily.com':'USD'}
def lire(h):
    out=[];p=1;err=0
    while p<=100:
        r=subprocess.run(['curl','-sL','-m','40','-w','\n%{http_code}',f'https://{h}/products.json?limit=250&page={p}'],capture_output=True,text=True,errors='replace').stdout
        b,_,c=r.rpartition('\n')
        try: l=json.loads(b)['products']
        except Exception:
            err+=1
            if err>3: break
            time.sleep(12);continue
        if not l: break
        for x in l:
            im=(x.get('images') or [{}])
            out.append({'t':x['title'],'v':x['vendor'],'y':x.get('product_type'),'h':x['handle'],'g':x.get('tags',[])[:12],'i':im[0].get('src'),'w':im[0].get('width'),'ht':im[0].get('height'),'va':[[v['title'],v['price'],v.get('available')] for v in x['variants'][:12]]})
        p+=1;time.sleep(1)
    json.dump(out,open(h+'.json','w'));print(h,len(out),'pages',p-1,'erreurs',err,flush=True)
with F.ThreadPoolExecutor(15) as e: list(e.map(lire,H))
