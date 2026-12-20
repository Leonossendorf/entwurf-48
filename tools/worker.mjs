// Cloudflare-Worker "schophuis": holt die fertigen Dateien von GitHub Pages, speichert sie bei Cloudflare zwischen
// und ergaenzt, was GitHub Pages nicht kann: Sicherheits-Kopfzeilen, lange Speicherzeiten, saubere Weiterleitungen.
// OFFEN = true: fuer Google freigegeben (die GitHub-Fassung selbst bleibt gesperrt).
const QUELLE = 'https://schophuis.leonossendorf.de', OFFEN = true;
const WEITER = { '/abbund': '/lohnabbund/unternehmen/#datei', '/bausatz': '/lohnabbund/privat/#planer', '/dachfenster': '/dachdeckerei/dachfenster/', '/index.html': '/', '/sitemap_index.xml': '/sitemap.xml',
  // Adressen der alten WordPress-Seite (bis 18.12.2026)
  '/agb': '/', '/hello-world': '/', '/feed': '/', '/tag/uncategorized': '/', '/category/uncategorized': '/', '/author/tbaade': '/',
  '/page-sitemap.xml': '/sitemap.xml', '/post-sitemap.xml': '/sitemap.xml', '/category-sitemap.xml': '/sitemap.xml', '/author-sitemap.xml': '/sitemap.xml', '/wp-sitemap.xml': '/sitemap.xml' };
// Seit 18.12.2026 laeuft die Seite unter schophuis-dach.de. www und die alte Testadresse leiten dorthin um.
const HAUPT = 'schophuis-dach.de';
// IndexNow (Bing und andere Suchmaschinen sofort ueber neue oder geaenderte Seiten informieren): Der Schluessel ist oeffentlich und muss unter /<Schluessel>.txt abrufbar sein.
const INDEXNOW = 'd0971f64b1ca553f7ca74def9dc36d69';
const ZU = /^\/(quelle|tools|_|\.|README|CNAME)/;
const ART = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', jpg: 'image/jpeg', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8' };
const SCHUTZ = {
  'Strict-Transport-Security': 'max-age=63072000',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://schophuis-kontakt.leon-ossendorf.workers.dev; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
};
const antwort = (body, status, mehr) => new Response(body, { status, headers: { ...SCHUTZ, ...mehr } });
// GitHub Pages antwortet selten einmal mit einem Fehler (20.12.2026 bei einem Bild gemessen): bis zu drei Versuche, bevor der Besucher etwas merkt.
const hol = async (adresse, cf) => { let r = null; for (let i = 0; i < 3; i++) { try { r = await fetch(adresse, { cf }); if (r.status < 500) return r; } catch (e) { r = null; } } return r; };

export default {
  async fetch(anfrage) {
    const u = new URL(anfrage.url), p = u.pathname;
    if (anfrage.method !== 'GET' && anfrage.method !== 'HEAD') return antwort('Nicht erlaubt', 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    if (u.hostname !== HAUPT || u.protocol === 'http:') { u.hostname = HAUPT; u.protocol = 'https:'; u.port = ''; return antwort(null, 301, { Location: u.href }); }
    if (p === '/' + INDEXNOW + '.txt') return antwort(INDEXNOW, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' });
    const ziel = WEITER[p.replace(/(.)\/$/, '$1')];
    if (ziel) return antwort(null, 301, { Location: ziel });
    if (/^\/(wp-content|wp-includes|wp-admin|wp-login\.php|xmlrpc\.php|feed|comments)(\/|$)/.test(p) || /\/feed\/?$/.test(p)) return antwort(null, 301, { Location: '/' });
    const endung = (p.match(/\.([a-z0-9]+)$/i) || [])[1];
    if (!endung && !p.endsWith('/')) return antwort(null, 301, { Location: p + '/' + u.search });
    const fest = /^\/(bild|js|schrift)\//.test(p), seite = !endung, pfad = seite ? p + 'index.html' : p;
    const zu = ZU.test(p); let r = zu ? null : await hol(QUELLE + pfad, { cacheEverything: true, cacheTtlByStatus: { '200-299': fest ? 31536000 : 120, '404': 30, '500-599': 0 } }), status = 200;
    if (zu || (r && r.status === 404)) { status = 404; r = await hol(QUELLE + '/404.html', { cacheEverything: true, cacheTtl: 120 }); }
    if (!r || !r.ok) return antwort('Die Seite ist gerade nicht erreichbar.', 502, { 'Content-Type': 'text/plain; charset=utf-8' });
    const h = { 'Content-Type': status === 404 || seite ? ART.html : (ART[endung.toLowerCase()] || 'application/octet-stream'), 'Cache-Control': fest && status === 200 ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate' };
    if (status === 200 && p === '/robots.txt' && OFFEN) return antwort(`User-agent: *\nAllow: /\n\nSitemap: ${u.origin}/sitemap.xml\n`, 200, h);
    if (status === 200 && seite && OFFEN) return antwort((await r.text()).replace('content="noindex, nofollow"', 'content="index, follow, max-image-preview:large"'), 200, h);
    return antwort(r.body, status, h);
  },
};
