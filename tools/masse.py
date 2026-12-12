# misst je Seite die Darstellungsbreite jedes Bildes bei vielen Fensterbreiten (Grundlage fuer passende Bildgroessen)
import srv,json,sys
from playwright.sync_api import sync_playwright
srv.start(sys.argv[1],8803)
from foto_seiten import P
VW=[360,412,480,600,780,900,1024,1240,1366,1536,1920,2560]
out={}
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':412,'height':850})
    for s in P:
        pg.set_viewport_size({'width':412,'height':850}); pg.goto(f'http://127.0.0.1:8803/{s}',wait_until='load'); pg.wait_for_timeout(500); r={}
        for w in VW:
            pg.set_viewport_size({'width':w,'height':850}); pg.wait_for_timeout(120)
            r[w]=pg.evaluate("[...document.querySelectorAll('img')].map(i=>{const b=i.getBoundingClientRect();const c=getComputedStyle(i);return [i.getAttribute('src'),Math.round(i.offsetWidth),Math.round(i.offsetHeight),c.objectFit]})")
        out[s]=r; print(s,len(r[412]),flush=True)
    b.close()
json.dump(out,open('masse.json','w'))
