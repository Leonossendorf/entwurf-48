# Baut aus dem Quellstand (dieser Ordner) die schlanke, fertige Website.
# Aufruf: python -X utf8 tools/bauen.py <zielordner> <node_modules> [--adresse https://...] [--offen]
#   --offen: fuer Google freigegeben. Ohne den Schalter bleibt die Fassung gesperrt.
import sys, re, json, pathlib, shutil, hashlib, subprocess, html as H, unicodedata, urllib.parse, io, math, tempfile
from bs4 import BeautifulSoup, Comment
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from seiten import S
T = pathlib.Path(__file__).resolve().parent; Q = T.parent / 'quelle'
ZIEL = pathlib.Path(sys.argv[1]).resolve(); NM = sys.argv[2]
ADR = sys.argv[sys.argv.index('--adresse') + 1].rstrip('/') if '--adresse' in sys.argv else 'https://schophuis-dach.de'
OFFEN = '--offen' in sys.argv
MASSE = json.load(open(T / 'masse.json')); HELDEN = json.load(open(T / 'helden.json'))
ALT = json.load(open(T / 'bildtexte.json', encoding='utf8'))
if ZIEL.exists(): shutil.rmtree(ZIEL)
(ZIEL / 'bild').mkdir(parents=True); (ZIEL / 'js').mkdir(); (ZIEL / 'schrift').mkdir()
CACHE = ZIEL.parent / 'bildspeicher'; CACHE.mkdir(exist_ok=True)


def lies(p): return (T.parent / p if p.startswith('tools/') else Q / p.lstrip('/')).read_text(encoding='utf8', errors='ignore')
def pfad(u): return Q / urllib.parse.unquote(u.split('?')[0]).lstrip('/')
def kurz(b): return hashlib.sha1(b).hexdigest()[:8]
def stamm(p): return re.sub(r'[^a-z0-9]+', '-', p.stem.lower().replace('ä', 'ae').replace('ö', 'oe').replace('ü', 'ue').replace('ß', 'ss')).strip('-')


# ---------- Bilder ----------
STUFEN = [160, 240, 320, 400, 480, 640, 720, 800, 1024, 1280, 1600, 1920, 2560]
_gr, _fertig = {}, {}
def quelle(u):
    # liegt ein Foto in zwei Groessen vor, nimmt man die groessere
    p = pfad(u); g = p.with_name(p.name.replace('-1280.webp', '-2560.webp')); return g if g.exists() else p
def groesse(p):
    if p not in _gr:
        with Image.open(p) as i: _gr[p] = i.size
    return _gr[p]
def webp(p, w, guete=80, art='webp'):
    k = (p, w, guete, art)
    if k in _fertig: return _fertig[k]
    roh = p.read_bytes(); c = CACHE / f'{kurz(roh)}-{w}-{guete}{"-g10" if "grounge" in p.name else ""}.{art}'
    if not c.exists():
        im = Image.open(io.BytesIO(roh)); im = im.convert('RGBA' if im.mode in ('P', 'LA', 'RGBA') or 'transparency' in im.info else 'RGB')
        if im.mode == 'RGBA' and im.getextrema()[3][0] == 255: im = im.convert('RGB')
        if w < im.width: im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
        if 'grounge' in p.name:             # Kratzer-Muster: reines Weiss, nur die Deckkraft zaehlt
            weiss = Image.new('RGBA', im.size, (255, 255, 255, 0)); weiss.putalpha(im.split()[3]); im = weiss
        if art == 'avif': im.save(c, 'AVIF', quality=guete, speed=3)
        else: im.save(c, 'WEBP', quality=guete, method=6, alpha_quality=10 if 'grounge' in p.name else 85)
    b = c.read_bytes(); n = f'/bild/{stamm(p)}-{w}.{kurz(b)}.{art}'
    (ZIEL / n.lstrip('/')).write_bytes(b); _fertig[k] = n; return n
def kopie(p):
    b = p.read_bytes()
    if p.suffix.lower() == '.svg':
        t = b.decode('utf8'); t = re.sub(r'<\?xml[^>]*\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>', '', t); b = re.sub(r'>\s+<', '><', t).strip().encode('utf8')
    n = f'/bild/{stamm(p)}.{kurz(b)}{p.suffix.lower()}'; (ZIEL / n.lstrip('/')).write_bytes(b); return n

_suppe = BeautifulSoup('', 'html.parser')
def bild(img, masse, nr, vorn):
    """img-Tag auf passende WebP-Groessen umstellen. masse: {fensterbreite: [[src,b,h,fit],...]}"""
    p = quelle(img['src'])
    for a in ('srcset', 'sizes', 'loading', 'fetchpriority', 'decoding'): img.attrs.pop(a, None)
    if p.suffix.lower() == '.svg': img['src'] = kopie(p)
    else:
        bw, bh = groesse(p); breiten = {}
        for vw, l in masse.items():
            _, b, h, fit = l[nr]
            if fit == 'cover' and b and h and 'grounge' not in p.name: b = max(b, h * bw / bh)       # abgeschnittene Bilder brauchen mehr
            breiten[int(vw)] = b
        groesst = max(max(breiten.values()), 1); bedarf = min(groesst * 2, bw)
        oben = next((s for s in STUFEN if s >= bedarf), STUFEN[-1]); oben = min(oben, bw)
        klein = min(breiten.values()) * 0.9
        st = sorted({s for s in STUFEN if klein <= s < oben} | {oben})
        g = 10 if 'grounge' in p.name else (74 if bw < 1000 else 70)
        if 'grounge' in p.name: st = [s for s in st if s <= 1280]
        img['srcset'] = ', '.join(f'{webp(p, s, g)} {s}w' for s in st)
        img['src'] = webp(p, min(st, key=lambda s: abs(s - 800)), g)
        vws = sorted(breiten); raus = []
        for i, vw in enumerate(vws):
            u = vws[i - 1] if i else vw; a = math.ceil(max(breiten[vw] / vw, breiten[u] / u) * 100)
            if raus and raus[-1][1] == a: raus[-1] = (vw, a)
            else: raus.append((vw, a))
        img['sizes'] = f'{int(groesst)}px' if len(set(breiten.values())) == 1 else ', '.join([f'(max-width:{v}px) {a}vw' for v, a in raus[:-1]] + [f'{raus[-1][1]}vw'])
        if 'grounge' in p.name: img['sizes'] = '100vw'
        if vorn == 'haupt':                 # grosses Foto im Startbild zusaetzlich als AVIF, ein Drittel kleiner
            pic = _suppe.new_tag('picture'); q = _suppe.new_tag('source'); q.attrs = {'type': 'image/avif', 'srcset': ', '.join(f'{webp(p, s, 52, "avif")} {s}w' for s in st), 'sizes': img['sizes']}
            img.wrap(pic); pic.insert(0, q)
        if not img.get('width'): img['width'], img['height'] = str(bw), str(bh)
    if vorn == 'haupt': img['fetchpriority'] = 'high'
    elif not vorn: img['loading'] = 'lazy'; img['decoding'] = 'async'


# ---------- Startbilder: Lage aller Ebenen als reine CSS-Rechnung statt per Skript ----------
WELLE = '<svg class="sh-welle" viewBox="0 0 2271 665" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 196 1667 0 2271 196V665H0Z"></path></svg>'
BEREICH = [(0, 777), (778, 1023), (1024, 1239), (1240, 99999)]
def stuecke(punkte, tol=0.8):
    """Punkte (breite, wert) in gerade Stuecke zerlegen -> [(bis_breite, a, b)] mit wert = a + b*breite"""
    raus, i = [], 0
    while i < len(punkte) - 1:
        for e in range(len(punkte) - 1, i, -1):
            (x0, y0), (x1, y1) = punkte[i], punkte[e]; b = (y1 - y0) / (x1 - x0); a = y0 - b * x0
            if e == i + 1 or all(abs(a + b * x - y) <= tol for x, y in punkte[i:e + 1]): break
        raus.append((punkte[e][0], a, b)); i = e
    return raus
def css_wert(a, b):
    a, b = round(a, 2), round(b * 100, 4)
    if abs(b) < 0.003: return f'{a:g}px'
    if abs(a) < 0.05: return f'{b:g}vw'
    return f'calc({a:g}px + {b:g}vw)'
def helden_css(seite, nr, kl):
    rows = HELDEN[seite]; css = ''; n = len(rows[0]['h'][nr]['e'])
    ziele = [(f'.{kl}::before', 'height', lambda r: r['h'][nr]['H'])]
    for k in range(n):
        for q, nm in enumerate(('left', 'top', 'width', 'height')):
            ziele.append((f'.{kl}>.e{k}', nm, (lambda k, q: lambda r: r['h'][nr]['e'][k][q])(k, q)))
    for lo, hi in BEREICH:
        rs = [r for r in rows if lo <= r['ww'] <= hi]; schnitt = {}
        for sel, nm, f in ziele:
            von = lo
            for bis, a, b in stuecke([(r['cw'], f(r)) for r in rs]):
                schnitt.setdefault((von, bis), []).append((sel, nm, css_wert(a, b))); von = bis
        for (von, bis), d in sorted(schnitt.items()):
            ende = hi if bis >= rs[-1]['cw'] else bis
            bed = [f'(min-width:{von}px)'] * (von > 0) + [f'(max-width:{ende}.98px)'] * (ende < 99999)
            regeln = {}
            for sel, nm, w in d: regeln.setdefault(sel, []).append(f'{nm}:{w}')
            css += f'@media {" and ".join(bed) or "all"}{{' + ''.join(f'{s}{{{";".join(x)}}}' for s, x in regeln.items()) + '}'
    return css


# ---------- Skripte ----------
_js = {}
def js(namen, name):
    k = (tuple(namen), name)
    if k in _js: return _js[k]
    roh = '\n;'.join(lies(x) for x in namen); t = pathlib.Path(tempfile.mktemp('.js')); t.write_text(roh, encoding='utf8')
    r = subprocess.run(['node', str(T / 'js.mjs'), str(t), NM], capture_output=True); assert r.returncode == 0, r.stderr.decode()
    n = f'/js/{name}.{kurz(r.stdout)}.js'; (ZIEL / n.lstrip('/')).write_bytes(r.stdout); _js[k] = n; return n


# ---------- Schriften: nur die Zeichen, die im Deutschen vorkommen ----------
def schrift(datei):
    from fontTools import subset
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.notdef_outline = True
    f = subset.load_font(str(Q / 'demo/fonts' / datei), o); s = subset.Subsetter(o)
    s.populate(unicodes=list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x20AC, 0x2212, 0x2264, 0x2265, 0x2248, 0x1E9E, 0x2192, 0x2009, 0x202F])
    s.subset(f); t = tempfile.mktemp('.woff2'); subset.save_font(f, t, o); b = pathlib.Path(t).read_bytes()
    n = f'/schrift/{datei[:-6].lower()}.{kurz(b)}.woff2'; (ZIEL / n.lstrip('/')).write_bytes(b); print('Schrift', datei, len(b)); return n
SCHRIFT = {f: schrift(f) for f in ('SchophuisTitel.woff2', 'SchophuisText-Regular.woff2', 'SchophuisText-Bold.woff2')}

VOR = lies('tools/vor.css'); NACH = lies('tools/nach.css')
FUSS = ('<address class="fuss-kontakt alignwide"><span>Erich-Kästner-Straße 37</span> <span>48485 Neuenkirchen</span> '
        '<span>Telefon <a href="tel:+495973909635">05973 909635</a></span> <span><a href="mailto:info@schophuis-dach.de">info@schophuis-dach.de</a></span></address>')
KONFI = ('<details class="konfi"><summary>Online-Konfigurator</summary><div class="konfi-liste"><p class="konfi-titel">Unsere Online-Planer</p><ul>'
         '<li><a href="/lohnabbund/privat/#planer"><b>Carport, Gartenhaus und mehr</b><span>Bausatz in 3D planen</span></a></li>'
         '<li><a href="/dachdeckerei/dachfenster/#planer"><b>Dachfenster</b><span>In 2 Minuten geplant</span></a></li>'
         '<li><a href="/lohnabbund/unternehmen/#datei"><b>Abbund für Betriebe</b><span>Datei hochladen, sofort ansehen</span></a></li>'
         '</ul></div></details>')
BG = {}                                           # schwere Hintergrundbilder im CSS -> Variable mit kleiner Fassung am Handy
def css_bilder(css):
    def einer(m):
        u = m.group(1).strip('\'" ')
        if u.startswith(('data:', '#')): return m.group(0)
        u = re.sub(r'^https?://[^/]+', '', u); p = pfad(u)
        if 'demo/fonts' in u: return f'url({SCHRIFT[p.name]})'
        if not p.exists(): print('  fehlt im CSS:', u); return 'url(fehlt)'
        if p.suffix.lower() == '.svg': return f'url({kopie(p)})'
        if u not in BG: BG[u] = f'--bg{len(BG)}'
        return f'var({BG[u]})'
    return re.sub(r'url\(((?:"[^"]*"|\'[^\']*\'|[^)]*))\)', einer, css)
def bg_var(css):
    gross = klein = ''
    for u, v in BG.items():
        if f'var({v})' not in css: continue
        p = pfad(u); w = groesse(p)[0]; g = 10 if 'grounge' in u else (50 if 'bright' in u or u.endswith('/bg.png') else 80)
        gross += f'{v}:url({webp(p, min(w, 1600), g)});'; klein += f'{v}:url({webp(p, min(w, 800), g)});'
    return f':root{{{gross}}}@media(max-width:780px){{:root{{{klein}}}}}' if gross else ''


seiten = {}
JS_SEITE = js(['tools/seite.js'], 'seite')
JS_ZAEHL = js(['tools/zaehlung.js'], 'zaehlung')
NUR_THREE = js(['demo/vendor/three.min.js'], 'three')
MODELL = js(['demo/vendor/three.min.js', 'demo/vendor/OrbitControls.js', 'demo/js/holz3d.js', 'demo/js/generator.js'], 'modell')

for seite, meta in S.items():
    vorlage = 'impressum/' if seite == '404/' else seite
    d = BeautifulSoup(lies(vorlage + 'index.html'), 'html.parser'); pfad_s = '/' + seite; masse = MASSE[vorlage]
    for nr, i in enumerate(d.find_all('img')): i['data-nr'] = str(nr)
    # --- CSS einsammeln (in Reihenfolge), Skripte merken
    css, skripte = [], []
    for n in d.find_all('noscript'): n.decompose()
    for el in d.find_all(['style', 'link', 'script']):
        if el.name == 'style':
            if el.find_parent('svg'): continue
            css.append(el.get_text()); el.decompose()
        elif el.name == 'link':
            if 'stylesheet' in (el.get('rel') or []): css.append(lies(el['href'].split('?')[0]))
            el.decompose()
        elif el.get('type') != 'application/json':
            s = (el.get('src') or '').split('?')[0]
            if s.startswith(('/demo/js/', '/demo/vendor/')): skripte.append(s)
            el.decompose()
    for c in d.find_all(string=lambda x: isinstance(x, Comment)): c.extract()
    css = css_bilder(re.sub(r'/\*[\s\S]*?\*/', '', '\n'.join(css)).replace('@charset "UTF-8";', ''))
    css = re.sub(r'@font-face\s*\{[^}]*url\(fehlt\)[^}]*\}', '', css).replace('url(fehlt)', 'none').replace('.bs-regler output', '.bs-regler .wert').replace('span output', 'span .wert')
    css = re.sub(r'margin-image:[^;}]*;?', '', css)
    css = re.sub(r'\.animated:not\(\.o-anim-ready\)\s*\{[^}]*\}', '', css)
    # Einblenden startet das Skript erst beim Rollen; was beim Laden zu sehen ist, steht sofort da
    for x in d.select('.animated'): x['class'] = ['js-ein' if c == 'animated' else c for c in x['class']]
    body = d.body; body.attrs = {'class': body.get('class', [])}
    nach = NACH

    # --- Kopf: ein header, schlichtes Menue ohne WordPress-Skript
    d.select_one('header header').name = 'div'
    nav = d.select_one('nav'); nav['aria-label'] = 'Hauptmenü'
    for x in nav.find_all(True) + [nav]:
        for a in [a for a in x.attrs if a.startswith('data-wp')]: del x[a]
    for k in ('container', 'close'): nav.select_one(f'.wp-block-navigation__responsive-{k}').attrs.pop('tabindex', None)
    ob = nav.select_one('.wp-block-navigation__responsive-container-open'); ob['aria-expanded'] = 'false'; ob['aria-controls'] = 'modal-1'; ob['type'] = 'button'; ob.attrs.pop('aria-haspopup', None)
    nav.select_one('.wp-block-navigation__responsive-container-close')['type'] = 'button'
    for a in nav.select('a.wp-block-navigation-item__content'):
        a.attrs.pop('aria-current', None); h = a['href']
        if seite and pfad_s == h: a['aria-current'] = 'page'
        elif seite and pfad_s.startswith(h) and pfad_s != '/dachdeckerei/dachfenster/': a['aria-current'] = 'true'
    # Handy und Tablet (Menue zugeklappt, unter 1280 px): Knopf "Online-Konfigurator" mit Uebersicht aller Planer (Leon, 18.12.2026)
    nav.insert_before(BeautifulSoup(KONFI, 'html.parser'))
    lo = d.select_one('.custom-logo-link'); lo.append(BeautifulSoup('<span class="nur-vorlesen">Zur Startseite</span>', 'html.parser'))

    # --- Inhalt in <main>
    inhalt = d.select_one('.entry-content'); haupt = d.new_tag('main'); haupt['id'] = 'inhalt'; inhalt.wrap(haupt)

    # --- Aufklapper (Stellen): Knopf in der Ueberschrift statt jQuery UI, der erste ist offen
    for i, x in enumerate(d.select('.advgb-accordion-item')):
        kopf_, koerper = x.select_one('.advgb-accordion-header'), x.select_one('.advgb-accordion-body'); h = kopf_.find(re.compile('^h[1-6]$'))
        kopf_['class'] = kopf_['class'] + ['ui-accordion-header', 'ui-state-default'] + (['ui-accordion-header-active', 'ui-state-active'] if i == 0 else [])
        koerper['class'] = koerper['class'] + ['ui-accordion-content']; koerper['id'] = f'stelle-{i + 1}'; koerper['style'] = 'background-color:#fff'
        k = d.new_tag('button'); k.attrs = {'type': 'button', 'class': 'auf-knopf', 'aria-expanded': 'true' if i == 0 else 'false', 'aria-controls': koerper['id']}
        for c in list(h.contents): k.append(c.extract())
        h.append(k)
        if i: koerper['hidden'] = ''
        for s in x.select('.advgb-accordion-header-icon svg'): s['aria-hidden'] = 'true'

    # --- Startbilder
    vorn = []
    for nr, h in enumerate(d.select('.sh-hero')):
        kl = f'sh-{nr}'; h['class'] = h['class'] + [kl]; st = h.get('style') or ''
        for a in ('data-gw', 'data-gh', 'style'): h.attrs.pop(a, None)
        nach += helden_css(seite, nr, kl)
        if any(r['h'][nr]['pw'] < r['cw'] - 20 for r in HELDEN[seite]): nach += f'.{kl}{{width:100vw;max-width:none!important;margin-inline:calc(50% - 50vw)!important}}'
        m = re.search(r"background-image:url\('?([^')]+)'?\)", st); farbe = re.search(r'background-color:[^;]+', st)
        if farbe: h['style'] = farbe.group(0)
        if nr == 0: h['class'] = h['class'] + ['sh-sofort']
        for k, e in enumerate(h.find_all(class_='sh-ebene', recursive=False)):
            e['class'] = e['class'] + [f'e{k}']; z = re.search(r'z-index:\d+', e.get('style') or ''); dl, du = int(e.get('data-st') or 0), max(500, int(e.get('data-sp') or 600))
            for a in ('data-l', 'data-st', 'data-sp'): e.attrs.pop(a, None)
            e['style'] = ';'.join(x for x in [z.group(0) if z else '', f'--v:{dl}ms' if dl else '', f'--d:{du}ms' if du != 600 else ''] if x)
            im = e.find('img')
            if im is not None and nr == 0 and 'Gruppe%2063' not in im['src']: vorn.append(im)
        if m:
            gi = d.new_tag('img'); gi.attrs = {'class': 'sh-grund', 'src': m.group(1), 'alt': ALT.get(m.group(1), ''), 'data-grund': '1'}; h.insert(0, gi); vorn.insert(0, gi)
    for im in d.find_all('img', src=re.compile('Gruppe%2063')):
        s = BeautifulSoup(WELLE, 'html.parser').svg; s['class'] = im.get('class') or ['sh-welle']; im.replace_with(s)
    # reine Schmuckbilder sind Hintergrund, keine Inhalts-Bilder
    for im in d.select('.sh-ebene img[alt=""]'):
        u = im['src']
        if any(x in u for x in ('grounge', 'Gruppe-57.png', 'bgset-hero', 'Gruppe-100.svg', '25012920-2.png')):
            kl = 'deko-' + re.sub(r'[^a-z0-9]+', '-', pathlib.Path(urllib.parse.unquote(u)).stem.lower()).strip('-')
            if f'.{kl}{{' not in nach: nach += css_bilder(f'.{kl}{{width:100%;height:100%;background:url({u}) center/cover no-repeat}}')
            x = d.new_tag('div'); x['class'] = kl; im.replace_with(x); vorn = [v for v in vorn if v is not im]
    for im in d.find_all('img', src=re.compile(r'Gruppe-56-1\.svg')):
        s = BeautifulSoup('<svg viewBox="0 0 2270.6 195.8" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0H2270.6L605.6 195.8Z"></path></svg>', 'html.parser').svg
        s['class'] = ['dach-kante']; im.replace_with(s)
    vorn += d.select('.ds-hero-bild, .df-hero-foto img')

    for k in d.select('.wp-block-column'):           # Teamfotos: Name und Beruf aus dem Text darunter
        im, ps = k.find('img'), [x.get_text(' ', strip=True) for x in k.find_all('p') if x.get_text(strip=True)]
        if seite == 'unternehmen/' and im is not None and len(ps) >= 2: im['alt'] = ps[0] + ', ' + ps[1].replace(' | ', ', ')
    # --- Bilder
    for im in d.find_all('img'):
        u = im['src']; im['alt'] = im.get('alt') or ALT.get(u, '')
        ist = any(im is v for v in vorn)
        if im.attrs.pop('data-grund', None): bild(im, {vw: [[u, int(vw), 10, 'fill']] for vw in masse}, 0, 'haupt')
        else:
            nr = int(im.attrs.pop('data-nr')); gross = ist and (any(x in u for x in ('mario', 'Headerbild', '25012920_WEB')) or 'ds-hero-bild' in (im.get('class') or []))
            bild(im, masse, nr, 'haupt' if gross else ('auch' if ist or 'logo.svg' in u else None))
    for i in d.find_all('image'):
        p = pfad(i['href']); i['href'] = kopie(p) if p.suffix == '.svg' else webp(p, groesse(p)[0], 90)
    for im in d.select('.footer-social img'): im['width'] = im['height'] = '20'
    # Kontaktzeile in der Fusszeile jeder Seite (20.12.2026): Name, Anschrift, Telefon und Mail zum Antippen. Vorher standen sie nur im Impressum.
    fi = d.select_one('footer .footer-inner')
    if fi is not None:
        fi.insert_before(BeautifulSoup(FUSS, 'html.parser'))
        for x in fi.select('a[href="/datenschutz"]'): x['href'] = '/datenschutz/'
    for a, t in (('facebook', 'Schophuis auf Facebook'), ('instagram', 'Schophuis auf Instagram')):
        for x in d.select(f'footer a[href*="{a}"]'): x.append(BeautifulSoup(f'<span class="nur-vorlesen">{t}</span>', 'html.parser')); x['rel'] = 'noopener'; x['target'] = '_blank'

    # --- Ueberschriften: eine Hauptueberschrift, keine Stufe uebersprungen, Aussehen bleibt
    def stufe(h, n):
        if h.name != f'h{n}': h['class'] = h.get('class', []) + [f'als-{h.name}']; h.name = f'h{n}'
    ue = haupt.find_all(re.compile('^h[1-6]$'))
    if not haupt.find('h1'): stufe(ue[0], 1)
    stapel = [(0, 1)]                       # (urspruengliche Stufe, neue Stufe): Gleichrangige bleiben gleichrangig
    for h in haupt.find_all(re.compile('^h[1-6]$')):
        n = int(h.name[1])
        if n == 1: continue
        while stapel[-1][0] >= n: stapel.pop()
        stapel.append((n, stapel[-1][1] + 1)); stufe(h, stapel[-1][1])
    h1 = haupt.find('h1')
    if meta.get('ober'):
        o = d.new_tag('span'); o['class'] = 'ober'; o.string = meta['ober']; h1.insert(0, o); h1.insert(1, ' ')
    if meta.get('unter'): d.select_one('p.la-unterzeile').string = meta['unter']
    # Suchwort in der Hauptueberschrift (20.12.2026): Die Unterzeile unter dem Schild gehoert jetzt zur h1. Aussehen bleibt gleich (Regel in la.css).
    uz = h1.find_next_sibling() if h1 is not None and 'la-schild' in h1.get('class', []) else None
    if uz is not None and 'la-unterzeile' in uz.get('class', []):
        uz.extract(); uz.name = 'span'; uz['class'] = ['la-unterzeile']; h1.append(' '); h1.append(uz)
    if h1 is not None and h1.select_one('.la-s1') is not None: h1.select_one('.la-s1').insert_after(' ')
    # Teamfotos: Name und Beruf aus der Zeile darunter als Bildbeschreibung
    for k in d.select('.team-container'):
        foto, zeile = k.find('img'), k.select_one('.team-tagline')
        if foto is not None and zeile is not None and not foto.get('alt'):
            foto['alt'] = ', '.join(x.strip() for x in zeile.get_text('|', strip=True).split('|') if x.strip())

    # --- WhatsApp: schlichter Knopf statt Plugin
    for s in d.select('svg[role=img]'):
        if s.find('a'): s['role'] = 'group'
    d.select_one('#wa').replace_with(BeautifulSoup(lies('tools/whatsapp.html'), 'html.parser'))

    # --- sauberes HTML: Regler, Reiter, doppelte Kennungen
    for o in d.select('.bs-regler output'): o.name = 'span'; o['class'] = ['wert']; o.attrs.pop('for', None)
    for i in d.select('input[autocomplete="street-address"]'): i['autocomplete'] = 'address-line1'
    for t_ in d.select('.la-reiter [role=tab]'):
        f = d.select_one('#la-reiter-' + t_['data-reiter'])
        if f is not None: t_['id'] = 'reiter-' + t_['data-reiter']; t_['aria-controls'] = f['id']; f['role'] = 'tabpanel'; f['aria-labelledby'] = t_['id']; f['tabindex'] = '0'
    st_ = d.select_one('#la-start')
    if d.select_one('.la-modus') and st_ is not None:
        st_['role'] = 'tabpanel'; st_['aria-label'] = 'Gewählter Weg'
        for t_ in d.select('.la-modus [role=tab]'): t_['aria-controls'] = 'la-start'
    for tl in d.select('[role=tablist]:not([aria-label])'): tl['aria-label'] = 'Ansicht wählen'
    da = {}
    for x in d.find_all(id=True):
        k = x['id']; da[k] = da.get(k, 0) + 1
        if da[k] > 1:
            neu = f'{k}-{da[k]}'; x['id'] = neu; sv = x.find_parent('svg')
            for u in (sv.find_all(href='#' + k) if sv is not None else []): u['href'] = '#' + neu
    for s in d.find_all('section'):
        if not s.find(re.compile('^h[1-6]$')): s.name = 'div'

    # --- Skripte
    ende = [f'<script src="{JS_SEITE}" data-modell="{MODELL}" data-zaehl="{JS_ZAEHL}" defer></script>']; seitenjs = lies('tools/seite.js')
    eigen = [s for s in skripte if not s.startswith('/demo/vendor/') and not s.endswith('/seite.js')]
    for s in eigen: seitenjs += lies(s)
    if any('leistung' in s for s in eigen): ende.append(f'<script src="{js(["demo/js/leistung.js"], "leistung")}" data-three="{NUR_THREE}" defer></script>')
    elif any('three' in s for s in skripte):
        liste = [s for s in skripte if not s.endswith('/seite.js')]; nm = 'dachstuhl' if any('dachstuehle' in s for s in eigen) else 'planer'
        ende.append(f'<script src="{js(["tools/drei-start.js"], "start")}" data-kette="{js(liste, nm)}" defer></script>'); seitenjs += lies('tools/drei-start.js')
    else: ende += [f'<script src="{js([s], pathlib.Path(s).stem)}" defer></script>' for s in eigen]
    for s in d.find_all('script', attrs={'type': 'application/json'}): s.string = json.dumps(json.loads(s.get_text()), ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')

    # --- 3D im Startbild: Standbild vorweg, das Modell selbst laedt bei der ersten Beruehrung
    h3 = d.select_one('#la-hero-3d')
    po = T / f'standbild/{seite.strip("/").replace("/", "_")}.png'
    if h3 is not None and po.exists():
        pic = d.new_tag('picture'); qu = d.new_tag('source')
        w, hh = groesse(po); im = d.new_tag('img')
        im.attrs = {'class': 'drei-bild', 'alt': '', 'width': str(w), 'height': str(hh), 'src': webp(po, 800, 82), 'srcset': ', '.join(f'{webp(po, s, 82)} {s}w' for s in (480, 640, 800, w)), 'sizes': '(max-width:980px) 92vw, 48vw', 'fetchpriority': 'high'}
        qu.attrs = {'type': 'image/avif', 'srcset': ', '.join(f'{webp(po, s, 55, "avif")} {s}w' for s in (480, 640, 800, w)), 'sizes': im['sizes']}; pic.append(qu); pic.append(im); h3.append(pic)

    if seite == '404/':
        inhalt.find('h1').string = 'Hier fehlt ein Ziegel!'; inhalt.find('p').replace_with(BeautifulSoup('<div class="impressum"><p>Diese Seite gibt es nicht oder nicht mehr.</p><p><a href="/">Zur Startseite</a></p></div>', 'html.parser'))
    if seite == 'impressum/': inhalt.find('p').replace_with(BeautifulSoup(lies('tools/impressum.html'), 'html.parser'))
    if seite == 'datenschutz/': inhalt.find('p').replace_with(BeautifulSoup(lies('tools/datenschutz.html'), 'html.parser'))

    # --- Fettschrift: ganze Absaetze und Listen nur fett aussehen lassen, nicht als "wichtig" auszeichnen
    for x in d.select('main strong'):
        if len(x.get_text(strip=True)) > 60 or x.parent.name == 'li': x.name = 'span'; x['class'] = ['als-strong']

    # --- kurze Beschriftungen sind keine Absaetze (sonst halten Pruefwerkzeuge sie fuer vergessene Ueberschriften)
    for x in d.select('.wp-site-blocks p'):
        if len(x.get_text(' ', strip=True)) < 50 and not x.find(['input', 'button', 'p']): x.name = 'div'; x['class'] = x.get('class', []) + ['als-p']

    # --- Kopfangaben
    voll = ADR + pfad_s; og = '/bild/teilen.jpg'; B = {'@id': ADR + '/#betrieb'}
    firma = {'@type': ['RoofingContractor', 'GeneralContractor'], '@id': ADR + '/#betrieb', 'name': 'Schophuis GmbH & Co. KG', 'alternateName': 'Schophuis Zimmerei und Dachdeckerei', 'url': ADR + '/', 'logo': ADR + '/symbol-512.png', 'image': ADR + og, 'telephone': '+495973909635', 'faxNumber': '+495973909637', 'email': 'info@schophuis-dach.de', 'vatID': 'DE237248933', 'foundingDate': '2004',
             'address': {'@type': 'PostalAddress', 'streetAddress': 'Erich-Kästner-Straße 37', 'postalCode': '48485', 'addressLocality': 'Neuenkirchen', 'addressRegion': 'Nordrhein-Westfalen', 'addressCountry': 'DE'},
             'sameAs': ['https://www.facebook.com/Schophuis/', 'https://www.instagram.com/meister_schophuis/'],
             'employee': [{'@type': 'Person', 'name': n, 'jobTitle': 'Geschäftsführer, Zimmerer- und Dachdeckermeister'} for n in ('Steffen Schophuis', 'Julius Perick')]}
    graph = [firma, {'@type': 'WebSite', '@id': ADR + '/#website', 'url': ADR + '/', 'name': 'Schophuis Zimmerei und Dachdeckerei', 'inLanguage': 'de-DE', 'publisher': B},
             {'@type': 'WebPage', '@id': voll, 'url': voll, 'name': meta['t'], 'description': meta['d'], 'inLanguage': 'de-DE', 'isPartOf': {'@id': ADR + '/#website'}, 'about': B}]
    teile = [x for x in seite.split('/') if x]
    if teile:
        namen = {'zimmerei': 'Zimmerei', 'dachdeckerei': 'Dachdeckerei', 'lohnabbund': 'Holz nach Maß'}
        kr = [('Startseite', '/')] + [(namen.get(x) or meta['t'].split(' | ')[0], '/' + '/'.join(teile[:i + 1]) + '/') for i, x in enumerate(teile)]
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': ADR + u} for i, (n, u) in enumerate(kr)]})
    faq = [(x.summary.get_text(' ', strip=True), ' '.join(y.get_text(' ', strip=True) for y in x.find_all(True, recursive=False) if y.name != 'summary')) for x in haupt.select('details') if x.summary and x.summary.get_text(strip=True).endswith('?')]
    if faq: graph.append({'@type': 'FAQPage', '@id': voll + '#fragen', 'mainEntity': [{'@type': 'Question', 'name': a, 'acceptedAnswer': {'@type': 'Answer', 'text': b}} for a, b in faq]})
    e = lambda s: H.escape(s, quote=True)
    laden = '\n'.join(f'<link rel="preload" href="{SCHRIFT[f]}" as="font" type="font/woff2" crossorigin>' for f in SCHRIFT)
    ld = json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    kopf = f'''<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(meta['t'])}</title>
<meta name="description" content="{e(meta['d'])}">
<meta name="robots" content="{'index, follow, max-image-preview:large' if OFFEN else 'noindex, nofollow'}">
<link rel="canonical" href="{voll}">
{laden}
<style>%%CSS%%</style>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/symbol.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#779e00">
<meta property="og:type" content="website">
<meta property="og:locale" content="de_DE">
<meta property="og:site_name" content="Schophuis Zimmerei und Dachdeckerei">
<meta property="og:title" content="{e(meta['t'])}">
<meta property="og:description" content="{e(meta['d'])}">
<meta property="og:url" content="{voll}">
<meta property="og:image" content="{ADR + og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{ld}</script>'''
    b = re.sub(r'\n\s*\n+', '\n', body.decode(formatter='minimal')).replace('</body>', '\n'.join(ende) + '\n</body>')
    b = re.sub(r'<(image|br|img|input|hr|source)\b([^>]*?)\s*/?>', lambda m: f'<{m.group(1)}{m.group(2)}' + ('/>' if m.group(1) == 'image' else '>'), b)
    seiten[seite] = dict(kopf=kopf, body=b, css=css, vor=VOR + bg_var(css + nach), nach=nach, js=seitenjs)

# ---------- CSS je Seite ----------
ein, aus = pathlib.Path(tempfile.mktemp('.json')), pathlib.Path(tempfile.mktemp('.json'))
ein.write_text(json.dumps({k: dict(html=v['body'], css=v['css'], js=v['js'], vor=v['vor'], nach=v['nach']) for k, v in seiten.items()}), encoding='utf8')
r = subprocess.run(['node', str(T / 'css.mjs'), str(ein), str(aus), NM], capture_output=True, text=True, encoding='utf8'); print(r.stdout[-1400:], r.stderr[-2500:]); assert r.returncode == 0
fertig = json.loads(aus.read_text(encoding='utf8'))
for k, v in seiten.items():
    z = ZIEL / k; z.mkdir(parents=True, exist_ok=True)
    (z / 'index.html').write_text(unicodedata.normalize('NFC', '<!DOCTYPE html>\n<html lang="de">\n<head>\n' + v['kopf'].replace('%%CSS%%', fertig[k]) + '\n</head>\n' + v['body'] + '\n</html>\n'), encoding='utf8', newline='\n')

# ---------- Beiwerk ----------
shutil.move(ZIEL / '404/index.html', ZIEL / '404.html'); (ZIEL / '404').rmdir()
for a, b in (('abbund', '/lohnabbund/unternehmen/#datei'), ('bausatz', '/lohnabbund/privat/#planer'), ('dachfenster', '/dachdeckerei/dachfenster/')):      # kurze Wege fuer QR-Codes, falls ohne Worker
    (ZIEL / a).mkdir(); (ZIEL / a / 'index.html').write_text(f'<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><title>Schophuis</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url={b}"></head><body><p><a href="{b}">Weiter</a></p></body></html>\n', encoding='utf8')
for f in (T / 'beiwerk').iterdir(): shutil.copy(f, ZIEL / f.name)
shutil.move(ZIEL / 'teilen.jpg', ZIEL / 'bild/teilen.jpg')
(ZIEL / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {ADR}/sitemap.xml\n' if OFFEN else 'User-agent: *\nDisallow: /\n', newline='\n')
(ZIEL / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{ADR}/{k}</loc></url>\n' for k in S if k != '404/') + '</urlset>\n', newline='\n')
print('Seiten', len(seiten), 'Dateien', sum(1 for x in ZIEL.rglob('*') if x.is_file()), 'MB', round(sum(x.stat().st_size for x in ZIEL.rglob('*') if x.is_file()) / 1e6, 1))
