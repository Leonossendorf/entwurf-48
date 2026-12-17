/* Karriere: Bewerbungsformular in jeder Stelle. Die Bewerbung geht mit Unterlagen ueber den Mail-Dienst an info@schophuis-dach.de. */
(function () {
  'use strict';
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function formular(bw) {
    var form = bw.querySelector('form'), box = bw.querySelector('.bw-danke'), fehler = bw.querySelector('.bw-fehler');
    $$('.bw-chips', form).forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var an = b.getAttribute('aria-pressed') === 'true';
        $$('button', g).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', an ? 'false' : 'true');
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements.name.value.trim(), kontakt = form.elements.kontakt.value.trim();
      fehler.hidden = !!(name && kontakt);
      if (!name) { form.elements.name.focus(); return; }
      if (!kontakt) { form.elements.kontakt.focus(); return; }
      var zl = [['Stelle', form.dataset.stelle]];
      $$('.bw-chips', form).forEach(function (g) {
        var b = g.querySelector('button[aria-pressed="true"]');
        if (b) zl.push([g.dataset.titel, b.textContent.trim()]);
      });
      zl.push(['Name', name], ['Rückmeldung an', kontakt]);
      $$('input[data-titel]', form).forEach(function (i) {
        if (i.type === 'file') { if (i.files && i.files.length) zl.push([i.dataset.titel, Array.prototype.map.call(i.files, function (f) { return f.name; }).join(', ')]); }
        else if (i.value.trim()) zl.push([i.dataset.titel, i.value.trim()]);
      });
      var n = form.elements.nachricht.value.trim();
      if (n) zl.push(['Nachricht', n]);
      var dateien = [];
      $$('input[type="file"]', form).forEach(function (i) { Array.prototype.forEach.call(i.files || [], function (d) { dateien.push(d); }); });
      window.SchophuisAnfrage(box, form, { art: 'bewerbung', betreff: 'Bewerbung: ' + form.dataset.stelle, zeilen: zl.map(function (x) { return [esc(x[0]), esc(x[1])]; }),
        kontakt: kontakt, name: name, dateien: dateien }, { du: true, dl: '', knopf: 'bw-link', danke: 'Wir schauen uns deine Bewerbung an und melden uns bei dir.' });
    });
  }

  // Direktlink: /karriere/#bewerben-geselle klappt die Stelle auf und springt zum Formular
  function oeffne() {
    var id = location.hash.slice(1);
    if (id.indexOf('bewerben-') !== 0) return;
    var bw = document.getElementById(id); if (!bw) return;
    var teil = bw.closest('.advgb-accordion-item'), kopf = teil && teil.querySelector('.advgb-accordion-header');
    if (kopf && bw.offsetHeight === 0) kopf.click();
    setTimeout(function () { bw.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 450);
  }

  function start() {
    $$('.bw').forEach(formular);
    window.addEventListener('hashchange', oeffne);
    window.addEventListener('load', function () { setTimeout(oeffne, 300); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
