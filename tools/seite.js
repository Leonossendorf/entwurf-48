/* Allgemeines fuer alle Seiten der fertigen Website: Menue, Einblenden beim Rollen, klickbare Kacheln, kleines 3D-Modell auf der Startseite.
   Ersetzt jQuery, das WordPress-Menue und das Animations-Plugin. */
(function () {
  'use strict';
  var d = document, ich = d.currentScript, ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function alle(s) { return Array.prototype.slice.call(d.querySelectorAll(s)); }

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
