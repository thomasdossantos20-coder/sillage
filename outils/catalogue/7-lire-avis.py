# Relève la moyenne et le nombre d'avis affichés à côté de chaque produit. Trois pages à la fois au plus par boutique.
import re,json,subprocess,sys,time,concurrent.futures as F
h,n=sys.argv[1],int(sys.argv[2]);out={};rates=[]
R=re.compile(r'href="[^"]*?/products/([^"?#]+)|data-product-rating-count="(\d+)"\s+data-product-rating-average="([\d.]+)"|data-average-rating=[\'"]([\d.]+)[\'"]\s+data-number-of-reviews=[\'"](\d+)')
def page(p):
    for _ in range(3):
        r=subprocess.run(['curl','-sL','--compressed','-m','30',f'https://{h}/collections/all?page={p}'],capture_output=True).stdout.decode('utf8','replace')
        if '/products/' in r: break
        time.sleep(6)
    else: rates.append(p);return
    cur=None
    for m in R.finditer(r):
        if m[1]: cur=m[1]
        elif cur:
            c,a=(m[2],m[3]) if m[2] else (m[5],m[4])
            if int(c)>0: out[cur]=[round(float(a),2),int(c)]
    time.sleep(.4)
t=time.time()
with F.ThreadPoolExecutor(3) as e: list(e.map(page,range(1,n+1)))
json.dump(out,open(f'e-{h}.json','w'));print(h,'notés',len(out),'pages manquées',rates,round(time.time()-t),'s')
