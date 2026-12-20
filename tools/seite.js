/* Allgemeines fuer alle Seiten der fertigen Website: Menue, Einblenden beim Rollen, klickbare Kacheln, kleines 3D-Modell auf der Startseite.
   Ersetzt jQuery, das WordPress-Menue und das Animations-Plugin. */
(function () {
  'use strict';
  var d = document, ich = d.currentScript, ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function alle(s) { return Array.prototype.slice.call(d.querySelectorAll(s)); }

  /* ---------- Besucherzaehlung ohne Cookies: erst nach dem Laden nachholen (tools/zaehlung.js) ---------- */
  var zq = ich && ich.getAttribute('data-zaehl');
  if (zq) {
    var zl = function () { var x = d.createElement('script'); x.src = zq; x.async = true; d.head.appendChild(x); };
    var zs = function () { if (window.requestIdleCallback) requestIdleCallback(zl, { timeout: 4000 }); else setTimeout(zl, 1200); };
    if (d.readyState === 'complete') zs(); else window.addEventListener('load', zs);
  }

  /* ---------- Menue am Handy ---------- */
  var auf = d.querySelector('.wp-block-navigation__responsive-container-open'), zu = d.querySelector('.wp-block-navigation__responsive-container-close'), m = d.getElementById('modal-1');
  function menue(offen) {
    m.classList.toggle('is-menu-open', offen); m.classList.toggle('has-modal-open', offen); d.documentElement.classList.toggle('has-modal-open', offen);
    auf.setAttribute('aria-expanded', offen ? 'true' : 'false');
    (offen ? zu : auf).focus();
  }
  if (auf && zu && m) {
    auf.addEventListener('click', function () { menue(true); });
    zu.addEventListener('click', function () { menue(false); });
    m.addEventListener('keydown', function (e) {
      if (!m.classList.contains('is-menu-open')) return;
      if (e.key === 'Escape') return menue(false);
      if (e.key !== 'Tab') return;
      var f = m.querySelectorAll('button,a[href]'), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
    });
  }

  /* ---------- Einblenden: nur, was beim Laden noch nicht zu sehen ist ---------- */
  if ('IntersectionObserver' in window && !ruhig) {
    var h = innerHeight, io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { if (x.isIntersecting) { io.unobserve(x.target); x.target.classList.remove('js-warte'); x.target.classList.add(x.target.classList.contains('sh-hero') ? 'sh-da' : 'animated'); } });
    }, { rootMargin: '0px 0px -5% 0px' });
    d.addEventListener('animationend', function (e) { e.target.classList.remove('animated'); });   // danach gilt wieder die eigene Schraeglage
    var ziele = alle('.js-ein,.sh-hero:not(.sh-sofort)').map(function (el) { return [el, el.getBoundingClientRect().top]; });
    ziele.forEach(function (x) {
      var el = x[0];
      if (x[1] > h) { el.classList.add('js-warte'); io.observe(el); }
    });
  }

  /* ---------- Aufklapper ---------- */
  alle('.advgb-accordion-header').forEach(function (kopf) {
    kopf.addEventListener('click', function () {
      var an = !kopf.classList.contains('ui-state-active');
      alle('.advgb-accordion-header').forEach(function (k) {
        var ja = k === kopf && an; k.classList.toggle('ui-state-active', ja); k.classList.toggle('ui-accordion-header-active', ja);
        k.querySelector('.auf-knopf').setAttribute('aria-expanded', ja ? 'true' : 'false'); k.nextElementSibling.hidden = !ja;
      });
    });
  });

  /* ---------- Kacheln sind ganz anklickbar ---------- */
  alle('[data-href]').forEach(function (el) {
    el.addEventListener('click', function (e) { if (!e.target.closest('a')) location.href = el.getAttribute('data-href'); });
  });

  /* ---------- 3D-Dachstuhl in der Kachel „Holz nach Mass": laedt erst, wenn die Kachel naht ---------- */
  var k = d.querySelector('.demo-kachel-3d');
  if (k && 'IntersectionObserver' in window) {
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
      var s = d.createElement('script'); s.src = ich.getAttribute('data-modell');
      s.onload = function () {
        try { var v = new Holz3D(k, {}); v.controls.enabled = false; v.laden(Holz.dachstuhl({ breite: 8000, laenge: 9000, neigung: 40 }), {}); } catch (e) { k.style.display = 'none'; }
      };
      d.head.appendChild(s);
    }, { rootMargin: '200px' });
    o.observe(k);
  }
})();

/* ---------- Formulare: Anfragen und Bewerbungen gehen über den Mail-Dienst schophuis-kontakt an info@schophuis-dach.de ---------- */
(function () {
  'use strict';
  var API = 'https://schophuis-kontakt.leon-ossendorf.workers.dev/api/anfrage', geladen = Date.now();
  function txt(h) { var x = document.createElement('div'); x.innerHTML = String(h == null ? '' : h).replace(/<br\s*\/?>/gi, ', '); return x.textContent.trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); crypto.getRandomValues(a); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128;
    var h = Array.prototype.map.call(a, function (b) { return (b + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  function png(url) { var b = atob(url.split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: 'image/png' }); }
  function senden(o) {
    var fd = new FormData();
    fd.append('art', o.art || 'anfrage'); fd.append('betreff', o.betreff || 'Anfrage');
    fd.append('zeilen', JSON.stringify((o.zeilen || []).map(function (z) { return [txt(z[0]), txt(z[1])]; })));
    if (o.zusatz) fd.append('zusatz', o.zusatz);
    fd.append('kontakt', o.kontakt || ''); fd.append('name', o.name || ''); fd.append('seite', location.pathname);
    fd.append('dauer', String(Date.now() - geladen)); fd.append('id', uuid());
    (o.dateien || []).forEach(function (d) { if (d && d.size) fd.append('dateien', d, d.name); });
    if (o.bild && /^data:image\/png;base64,/.test(o.bild)) { try { fd.append('bild', png(o.bild), 'vorschau.png'); } catch (e) { /* ohne Vorschaubild weiter */ } }
    return fetch(API, { method: 'POST', body: fd }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, fehler: j.error || '' }; });
    }, function () { return { ok: false, fehler: '' }; });
  }
  /* box: Feld für die Rückmeldung, form: wird nach dem Senden ausgeblendet, o: Angaben, v: {du, danke, vorher, dl, knopf} */
  window.SchophuisAnfrage = function (box, form, o, v) {
    v = v || {};
    var du = !!v.du, dl = v.dl == null ? 'la-dl' : v.dl, kn = v.knopf || 'la-link-hell', zl = o.zeilen || [], was = du ? 'Bewerbung' : 'Anfrage';
    var liste = '<dl' + (dl ? ' class="' + dl + '"' : '') + '>' + zl.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
    var knopf = form.querySelector('[type="submit"]');
    if (knopf) { if (knopf.dataset.text == null) knopf.dataset.text = knopf.innerHTML; knopf.disabled = true; knopf.innerHTML = 'Wird gesendet …'; }
    return senden(o).then(function (e) {
      if (knopf) { knopf.disabled = false; knopf.innerHTML = knopf.dataset.text; }
      if (e.ok) {
        if (window.lzZaehl) window.lzZaehl('ab');
        box.innerHTML = '<h3>' + (du ? 'Danke, deine Bewerbung ist da!' : 'Danke! Ihre Anfrage ist bei uns.') + '</h3><p>' + (v.danke || (du ? 'Wir melden uns bei dir.' : 'Wir melden uns so bald wie möglich bei Ihnen.')) + '</p>' +
          (v.vorher || '') + liste + '<p><button type="button" class="' + kn + ' sh-weiter">' + (du ? 'Bewerbung ansehen und ändern' : 'Neue Anfrage') + '</button></p>';
      } else {
        box.innerHTML = '<h3>Das hat leider nicht geklappt.</h3><p>' + esc(e.fehler || ('Die ' + was + ' konnte nicht gesendet werden. ' + (du ? 'Ruf uns gern an: 05973 909635, oder schreib an info@schophuis-dach.de.' : 'Rufen Sie uns gern an: 05973 909635, oder schreiben Sie an info@schophuis-dach.de.'))) + '</p>' +
          '<p><button type="button" class="' + kn + ' sh-weiter">Zurück zur ' + was + '</button></p>';
      }
      box.querySelector('.sh-weiter').addEventListener('click', function () { box.hidden = true; form.hidden = false; });
      form.hidden = true; box.hidden = false;
      if (box.focus) box.focus({ preventScroll: true });
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return e.ok;
    });
  };
})();

/* Knopf Online-Konfigurator: schliesst nach der Wahl und beim Tippen daneben */
(function () {
  var k = document.querySelector('.konfi'); if (!k) return;
  k.addEventListener('click', function (e) { if (e.target.closest('a')) k.removeAttribute('open'); });
  document.addEventListener('click', function (e) { if (k.open && !k.contains(e.target)) k.removeAttribute('open'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && k.open) { k.removeAttribute('open'); k.querySelector('summary').focus(); } });
})();
