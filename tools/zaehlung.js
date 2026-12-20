/* ---------- Besucherzählung ohne Cookies (seit 20.12.2026, Nachbau von engelshove.de und leonossendorf.de) ----------
   Zählt je Seitenaufruf: Seite, Herkunft, Gerät, wie weit gelesen wurde, letzter erreichter Abschnitt, ob ein Formular begonnen
   oder abgeschickt und ob Telefon, WhatsApp oder E-Mail angeklickt wurde. Formularinhalte werden nie übertragen.
   Es wird dafür nichts auf dem Gerät gespeichert oder ausgelesen, außer dem Schalter „nicht mitzählen“ (stat-aus), den jemand selbst gesetzt hat.
   Die Kennung eines Aufrufs entsteht bei jedem Laden neu und lebt nur im Arbeitsspeicher. Empfänger ist ein eigener Dienst bei Cloudflare
   (Schophuis/werkzeug/worker/schophuis-zaehler.js, Worker schophuis-zaehler, Route schophuis-dach.de/z), der die IP-Adresse nicht speichert.
   Wird von seite.js erst nach dem Laden der Seite nachgeholt, damit es die Ladezeit nicht bremst. Abschnitte: data-ab, sonst id oder erste Überschrift eines <section>. */
(function () {
  var Z = '/z';
  /* Widerspruch gegen die Zählung (Knopf in der Datenschutzerklärung) */
  var wKnopf = document.querySelector('[data-zaehlung]');
  if (wKnopf) {
    var wAus = function () { try { return !!localStorage.getItem('stat-aus'); } catch (e) { return false; } };
    var wText = function () { wKnopf.textContent = wAus() ? 'Zählung auf diesem Gerät wieder erlauben' : 'Auf diesem Gerät nicht mitzählen'; wKnopf.setAttribute('aria-pressed', wAus() ? 'true' : 'false'); };
    wKnopf.addEventListener('click', function () { try { if (wAus()) localStorage.removeItem('stat-aus'); else localStorage.setItem('stat-aus', '1'); } catch (e) {} wText(); });
    wText();
  }
  if (location.hostname !== 'schophuis-dach.de') return;
  /* Eigene Geräte ausnehmen: einmal eine beliebige Seite mit ?zaehlung=aus öffnen (wieder zählen: ?zaehlung=an). Derselbe Schalter wie in der Datenschutzerklärung. */
  var zw = /[?&]zaehlung=(aus|an)\b/.exec(location.search);
  if (zw) {
    try { if (zw[1] === 'aus') localStorage.setItem('stat-aus', '1'); else localStorage.removeItem('stat-aus'); } catch (e) {}
    var zh = document.createElement('p');
    zh.setAttribute('role', 'status');
    zh.style.cssText = 'position:fixed;left:50%;bottom:1.2rem;transform:translateX(-50%);z-index:99;margin:0;max-width:calc(100% - 2rem);background:#002e18;color:#fff;font:600 1rem/1.35 system-ui,sans-serif;padding:.9rem 1.3rem;box-shadow:0 1rem 2.5rem rgba(0,0,0,.35)';
    zh.textContent = zw[1] === 'aus' ? 'Dieses Gerät wird ab jetzt nicht mehr mitgezählt.' : 'Dieses Gerät wird wieder mitgezählt.';
    document.body.appendChild(zh);
  }
  /* Nie gezählt: automatische Prüfprogramme und eingebettete Ansichten */
  if (navigator.webdriver || window.top !== window.self) return;
  try { if (localStorage.getItem('stat-aus')) return; } catch (e) {}
  var id = '';
  try { var z = new Uint8Array(12); crypto.getRandomValues(z); for (var i = 0; i < z.length; i++) id += (z[i] < 16 ? '0' : '') + z[i].toString(16); }
  catch (e) { id = (Math.random().toString(36) + Math.random().toString(36)).replace(/[^a-z0-9]/g, '').slice(0, 24); }
  if (id.length < 16) return;
  function schick(o) {
    o.i = id;
    var t = JSON.stringify(o);
    try { fetch(Z, { method: 'POST', body: t, keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' } }).catch(function () {}); }
    catch (e) { try { navigator.sendBeacon(Z, t); } catch (e2) {} }
  }
  var q = new URLSearchParams(location.search), ref = '';
  try { if (document.referrer) ref = new URL(document.referrer).hostname; } catch (e) {}
  schick({ e: 'auf', p: location.pathname, r: ref, a: q.has('gclid') || q.has('gbraid') || q.has('wbraid') || q.has('gad_source') ? 1 : 0,
    us: (q.get('utm_source') || '').slice(0, 60), um: (q.get('utm_medium') || '').slice(0, 60), uc: (q.get('utm_campaign') || q.get('gad_campaignid') || '').slice(0, 80) });

  /* Abschnitte der Seite: data-ab, sonst data-k, id oder erste Überschrift eines Abschnitts */
  function abschnitte() { return document.querySelectorAll('[data-ab], main section'); }
  function abNameVon(el) {
    if (!el) return '';
    var n = el.getAttribute('data-ab') || el.getAttribute('data-k') || el.id || '';
    if (!n) { var h = el.querySelector('h1, h2, h3'); n = h ? (h.textContent || '').replace(/\s+/g, ' ').trim() : (el.getAttribute('aria-label') || ''); }
    return n.slice(0, 60);
  }
  /* Lesetiefe, letzter erreichter Abschnitt und sichtbare Zeit */
  var tief = 0, gemeldet = -1, abNr = -1, abName = '', zeit = 0, seit = document.hidden ? 0 : Date.now(), letzte = 0, warte = null;
  function sekunden() { return Math.round((zeit + (seit ? Date.now() - seit : 0)) / 1000); }
  function stufe(p) { return p >= 98 ? 100 : p >= 75 ? 75 : p >= 50 ? 50 : p >= 25 ? 25 : 0; }
  function messen() {
    var h = document.documentElement, voll = h.scrollHeight - window.innerHeight;
    var p = voll < 40 ? 100 : Math.round((window.scrollY || h.scrollTop) / voll * 100);
    if (p > tief) tief = Math.min(100, p);
    var ab = abschnitte();
    for (var n = 0; n < ab.length; n++) {
      if (n > abNr && ab[n].offsetParent !== null && ab[n].getBoundingClientRect().top < window.innerHeight * .6) { abNr = n; abName = abNameVon(ab[n]); }
    }
  }
  function melden(immer) {
    messen();
    var s = stufe(tief), d = sekunden();
    if (!immer && s === gemeldet) return;
    if (immer && s === gemeldet && d - letzte < 3) return;
    gemeldet = s; letzte = d;
    schick({ e: 'stand', t: s, s: abName, d: d });
  }
  window.addEventListener('scroll', function () { if (warte) return; warte = setTimeout(function () { warte = null; melden(false); }, 400); }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (seit) { zeit += Date.now() - seit; seit = 0; } melden(true); } else if (!seit) seit = Date.now();
  });
  window.addEventListener('pagehide', function () { melden(true); });
  setTimeout(function () { melden(false); }, 1500);

  /* Formular begonnen (erstes Feld berührt), abgeschickt (ruft das Formular oben auf), Kontaktklicks */
  var begonnen = false, geklickt = {};
  document.addEventListener('focusin', function (e) {
    var f = e.target && e.target.form;
    if (begonnen || !f || e.target.name === 'firma' || !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    begonnen = true; schick({ e: 'form' });
  });
  window.lzZaehl = function (was) { if (was === 'ab') schick({ e: 'ab' }); };
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null, h = a ? a.getAttribute('href') : '';
    var k = /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(h) ? 'whatsapp' : /^tel:/.test(h) ? 'telefon' : /^mailto:/.test(h) ? 'mail' : '';
    if (k && !geklickt[k]) { geklickt[k] = 1; schick({ e: 'kontakt', k: k }); }
  });

  /* ---------- Tiefere Messung (Lumen 01.12.): was angeklickt wird, was hakt, wie schnell die Seite ist ----------
     Gesammelt und gebündelt geschickt (alle 8 Sekunden und beim Verlassen). Nie übertragen: Formularinhalte, markierter Text, Mausbewegungen.
     Arten: klick, leer, wut, fehler, tempo, zeit, feld, tat (Steckbrief geöffnet, Bildansicht geöffnet und geblättert), fenster, kopie, bf. */
  var stapel = [], zahlArt = {}, GRENZE = { klick: 40, leer: 15, wut: 8, fehler: 5, tat: 40, feld: 20, kopie: 5, bf: 6, tempo: 8, zeit: 30, fenster: 1 };
  function abVon(el) { var a = el && el.closest ? el.closest('[data-ab], main section, footer') : null; return a ? abNameVon(a) : ''; }
  function ev(art, name, wert, ab) {
    zahlArt[art] = (zahlArt[art] || 0) + 1;
    if (zahlArt[art] > (GRENZE[art] || 10)) return;
    stapel.push([art, String(name == null ? '' : name).slice(0, 120), String(wert == null ? '' : wert).slice(0, 120), ab || '']);
    if (stapel.length >= 25) leeren();
  }
  function leeren() { if (!stapel.length) return; var l = stapel.splice(0, 25); schick({ e: 'ev', l: l }); }
  setInterval(leeren, 8000);
  window.lzEreignis = ev;
  function text(el) {
    var t = (el.getAttribute('aria-label') || el.innerText || el.textContent || el.getAttribute('title') || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
    return t.slice(0, 60) || el.tagName.toLowerCase();
  }
  function beschreibe(el) {
    var t = el.tagName.toLowerCase(), k = (typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    var inhalt = t === 'img' ? (el.getAttribute('alt') || '').slice(0, 50) : (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    return t + (k ? '.' + k : '') + (inhalt ? ' „' + inhalt + '“' : '');
  }
  function ziel(a) {
    var h = a.getAttribute('href') || '';
    if (/^tel:/.test(h)) return 'Telefon'; if (/^mailto:/.test(h)) return 'E-Mail'; if (/wa\.me|whatsapp\.com/.test(h)) return 'WhatsApp';
    if (h.charAt(0) === '#') return h;
    try { var u = new URL(h, location.href); return u.host === location.host ? u.pathname + u.hash : u.host; } catch (e) { return ''; }
  }
  var letzteKlicks = [];
  document.addEventListener('click', function (e) {
    var el = e.target; if (!el || !el.closest) return;
    var ab = abVon(el), knopf = el.closest('a[href],button,summary,label,[role=button],[role=switch],[role=tab],input[type=range],input[type=checkbox],input[type=radio],select');
    if (knopf) ev('klick', text(knopf), knopf.tagName === 'A' ? ziel(knopf) : '', ab);
    else if (!el.closest('input,textarea,[contenteditable],dialog .formular')) {
      /* Klick ins Leere: Bilder, Karten, Überschriften, Wörter, die wie ein Link aussehen könnten */
      var stil = getComputedStyle(el);
      if (el.tagName === 'IMG' || stil.cursor === 'pointer' || /^(H1|H2|H3|STRONG|B|EM|SPAN|I|SVG|PATH|PICTURE|VIDEO|FIGURE|LI)$/.test(el.tagName.toUpperCase())) ev('leer', beschreibe(el), '', ab);
    }
    /* Wutklicks: drei Klicks innerhalb einer Sekunde an fast derselben Stelle */
    var jetzt = Date.now();
    letzteKlicks = letzteKlicks.filter(function (k) { return jetzt - k.t < 1000 && Math.abs(k.x - e.clientX) < 30 && Math.abs(k.y - e.clientY) < 30; });
    letzteKlicks.push({ t: jetzt, x: e.clientX, y: e.clientY });
    if (letzteKlicks.length === 3) ev('wut', beschreibe(knopf || el), '', ab);
  }, true);
  /* Fehler im Skript (nur Meldung und Datei mit Zeile, ohne Adresse und ohne Daten) */
  window.addEventListener('error', function (e) {
    if (!e || !e.message) return;
    var datei = (e.filename || '').replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '');
    ev('fehler', e.message, datei + ':' + (e.lineno || 0), '');
  });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; ev('fehler', 'Promise: ' + (r && r.message ? r.message : String(r)).slice(0, 100), '', ''); });
  /* Bildschirm- bzw. Fenstergröße (gerundet) */
  ev('fenster', Math.round(window.innerWidth / 10) * 10 + '×' + Math.round(window.innerHeight / 10) * 10, (window.devicePixelRatio || 1).toFixed(1), '');
  /* Ladezeit: erster Inhalt, größtes Element, Verschieben beim Laden, Reaktionszeit auf Klicks */
  try {
    var nav = performance.getEntriesByType('navigation')[0];
    if (nav) setTimeout(function () { ev('tempo', 'ttfb', Math.round(nav.responseStart)); if (nav.loadEventEnd) ev('tempo', 'laden', Math.round(nav.loadEventEnd)); }, 3000);
    var lcp = 0, cls = 0, inp = 0;
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { lcp = Math.round(x.startTime); }); }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (!x.hadRecentInput) cls += x.value; }); }).observe({ type: 'layout-shift', buffered: true });
    try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.interactionId && x.duration > inp) inp = Math.round(x.duration); }); }).observe({ type: 'event', buffered: true, durationThreshold: 40 }); } catch (e) {}
    new PerformanceObserver(function (l) { l.getEntries().forEach(function (x) { if (x.name === 'first-contentful-paint') ev('tempo', 'fcp', Math.round(x.startTime)); }); }).observe({ type: 'paint', buffered: true });
    var tempoGemeldet = false;
    var tempoMelden = function () { if (tempoGemeldet) return; tempoGemeldet = true; if (lcp) ev('tempo', 'lcp', lcp); ev('tempo', 'cls', Math.round(cls * 1000)); if (inp) ev('tempo', 'inp', inp); };
    document.addEventListener('visibilitychange', function () { if (document.hidden) tempoMelden(); });
    window.addEventListener('pagehide', tempoMelden);
  } catch (e) {}
  /* Sichtbare Zeit je Abschnitt: Der Abschnitt, der die Bildschirmmitte belegt, bekommt die Zeit */
  var abZeit = {}, abReihe = [], abJetzt = null, abSeit = Date.now();
  function abTick() {
    var jetzt = Date.now();
    if (abJetzt && !document.hidden) abZeit[abJetzt] = (abZeit[abJetzt] || 0) + (jetzt - abSeit);
    abSeit = jetzt; abJetzt = null;
    if (document.hidden) return;
    var mitte = window.innerHeight / 2, alle = abschnitte();
    for (var n = alle.length - 1; n >= 0; n--) { var r = alle[n].getBoundingClientRect(); if (r.height && r.top <= mitte && r.bottom >= mitte) { abJetzt = abNameVon(alle[n]); break; } }
    if (abJetzt && abReihe.indexOf(abJetzt) < 0) abReihe.push(abJetzt);
  }
  setInterval(abTick, 1000);
  var zeitGemeldet = false;
  function zeitMelden() {
    if (zeitGemeldet) return; abTick(); zeitGemeldet = true;
    abReihe.forEach(function (n) { var s = Math.round((abZeit[n] || 0) / 1000); if (s > 0) ev('zeit', n, s, n); });
  }
  /* Formularfelder: zuletzt berührtes Feld, wenn ohne Abschicken gegangen wird; Fehlermeldungen. Nur der Feldname. */
  var letztesFeld = '', abgeschickt = false;
  document.addEventListener('focusin', function (e) { var t = e.target; if (t && t.form && t.name && t.name !== 'firma' && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) letztesFeld = t.form.id + ':' + t.name; });
  document.addEventListener('invalid', function (e) { var t = e.target; if (t && t.name) ev('feld', (t.form ? t.form.id + ':' : '') + t.name, 'ungueltig', abVon(t)); }, true);
  document.addEventListener('submit', function () { abgeschickt = true; }, true);
  var alterZaehl = window.lzZaehl;
  window.lzZaehl = function (was) { if (was === 'ab') abgeschickt = true; if (alterZaehl) alterZaehl(was); };
  /* Kopieren: nur ob Telefonnummer, E-Mail-Adresse oder sonstiger Text kopiert wurde, nie der Text selbst */
  document.addEventListener('copy', function () {
    var s = String(window.getSelection ? window.getSelection() : '');
    ev('kopie', /@/.test(s) ? 'E-Mail-Adresse' : /\d[\d\s/-]{6,}/.test(s) ? 'Telefonnummer' : 'Text', '', abVon(window.getSelection && window.getSelection().anchorNode && window.getSelection().anchorNode.parentElement));
  });
  function ende() {
    zeitMelden();
    if (letztesFeld && !abgeschickt) { ev('feld', letztesFeld, 'verlassen', ''); letztesFeld = ''; }
    leeren(); leeren();
  }
  /* Am Handy kommt pagehide oft nicht: Beim Wegwechseln (App, Tab) wird alles Bisherige gemeldet */
  document.addEventListener('visibilitychange', function () { if (document.hidden) ende(); });
  window.addEventListener('pagehide', ende);
})();
