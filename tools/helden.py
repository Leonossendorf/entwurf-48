# misst die Lage aller Startbild-Ebenen ueber viele Breiten (mit dem bisherigen Skript) und legt sie als JSON ab
import srv,json,sys
from playwright.sync_api import sync_playwright
srv.start(sys.argv[1],8802)
BR=sorted(set(list(range(320,480,10))+[479,480]+list(range(484,778,14))+[777,778]+list(range(790,1024,18))+[1023,1024]+list(range(1040,1240,20))+[1239,1240]+list(range(1260,1920,40))+[1919,1920,1921]+list(range(2000,2561,140))))
out={}
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1366,'height':850})
    for s in ['','zimmerei/','dachdeckerei/','unternehmen/','karriere/']:
        pg.set_viewport_size({'width':390,'height':844}); pg.goto(f'http://127.0.0.1:8802/{s}',wait_until='load'); pg.wait_for_timeout(1500); rows=[]
        for w in BR:
            pg.set_viewport_size({'width':w,'height':850}); pg.wait_for_timeout(45)
            rows.append(pg.evaluate('''()=>{const R=document.querySelector('.wp-site-blocks').getBoundingClientRect();return {ww:innerWidth,cw:document.querySelector('.wp-site-blocks').clientWidth,h:[...document.querySelectorAll('.sh-hero')].map(h=>({H:parseFloat(h.style.height),ml:h.style.marginLeft,w:h.style.width,pw:h.parentElement.clientWidth,bs:h.style.backgroundSize,bp:h.style.backgroundPosition,e:[...h.querySelectorAll('.sh-ebene')].map(e=>['left','top','width','height'].map(k=>parseFloat(e.style[k])))}))}}'''))
        out[s]=rows; print(s,len(rows[0]['h']),[ (r['ww'],[ (h['H'],h['ml'],h['pw'],len(h['e'])) for h in r['h']]) for r in rows if r['ww'] in (320,480,778,1366)])
    b.close()
json.dump(out,open('helden.json','w'))
