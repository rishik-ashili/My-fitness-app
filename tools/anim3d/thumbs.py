import asyncio,sys,subprocess,time,json,base64,os,cv2,numpy as np
from playwright.async_api import async_playwright
OUT='/home/claude/my-fitness-app/app/src/main/assets/www/th/';os.makedirs(OUT,exist_ok=True)
C=json.load(open('combos.json'));todo=[k for k in C if not os.path.exists(OUT+k+'.webp')]
me,n=int(sys.argv[1]),int(sys.argv[2]);todo=sorted(todo)[me::n]
srv=subprocess.Popen([sys.executable,"-m","http.server",str(8700+me),"--directory","/home/claude/build/anim"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
    pg=await b.new_page(viewport={"width":200,"height":200})
    await pg.goto(f"http://localhost:{8700+me}/gallery.html?k=idle&p=0&w=20&h=20");await pg.wait_for_function("document.title=='done'",timeout=60000)
    t0=time.time();bad=[]
    for i in range(0,len(todo),6):
        ks=todo[i:i+6]
        r=await pg.evaluate("""xs=>xs.map(([a,e,mm])=>{const[p,q]=mm.split('|').map(x=>x.split(',').filter(Boolean));const s=Anim3D.poster(a,e,p,144,144,q,undefined,1.1);for(const k in Anim3D._posters)delete Anim3D._posters[k];return s})""",[C[k] for k in ks])
        for k,s in zip(ks,r):
            if not s.startswith('data:image'):bad.append((k,C[k]));continue
            im=cv2.imdecode(np.frombuffer(base64.b64decode(s.split(',')[1]),np.uint8),1);im=cv2.resize(im,(144,144),interpolation=cv2.INTER_AREA);cv2.imwrite(OUT+k+'.webp',im,[cv2.IMWRITE_WEBP_QUALITY,74])
    print(me,len(todo),round(time.time()-t0),'s bad',bad);await b.close()
asyncio.run(m());srv.terminate()
