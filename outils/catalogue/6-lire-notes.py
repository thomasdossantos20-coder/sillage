# Relit les catalogues publics (products.json) en gardant la description, d'où viennent les notes.
# Une boutique par appel : python3 6-lire-notes.py theperfumebox.com
import json,subprocess,sys,time
h=sys.argv[1];out=[];p=1;err=0;t0=time.time()
while p<=60:
    r=subprocess.run(['curl','-sL','--compressed','-m','40','-w','\n%{http_code}',f'https://{h}/products.json?limit=250&page={p}'],capture_output=True,text=True,errors='replace').stdout
    b,_,c=r.rpartition('\n')
    try:l=json.loads(b)['products']
    except Exception:
        err+=1
        if err>4:break
        time.sleep(8);continue
    if not l:break
    out+=[{'t':x['title'],'v':x['vendor'],'y':x.get('product_type'),'h':x['handle'],'g':x.get('tags',[])[:40],'b':x.get('body_html') or ''} for x in l]
    p+=1;time.sleep(.7)
json.dump(out,open(f'b-{h}.json','w'));print(h,len(out),'erreurs',err,round(time.time()-t0),'s')
