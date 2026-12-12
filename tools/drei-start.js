/* Laedt die 3D-Planer erst, wenn jemand die Seite wirklich benutzt (rollt, tippt, Maus bewegt) oder der Planer ins Bild kommt.
   Bis dahin steht im Startbild ein Standbild des Modells. Klicks, die in die Ladezeit fallen, werden danach ausgefuehrt. */
(function () {
  'use strict';
  var d = document, ich = d.currentScript, laeuft = false, fertig = false, offen = null;
  var EREIGNISSE = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'scroll', 'keydown', 'focusin'];
  function los() {
    if (laeuft) return; laeuft = true;
    EREIGNISSE.forEach(function (e) { removeEventListener(e, los, true); });
    var s = d.createElement('script'); s.src = ich.getAttribute('data-kette');
    s.onload = function () {
      fertig = true; d.documentElement.classList.add('js-drei-da');
      if (offen) { var z = offen; offen = null; z.click(); }
    };
    d.head.appendChild(s);
  }
  EREIGNISSE.forEach(function (e) { addEventListener(e, los, { capture: true, passive: true }); });
  addEventListener('click', function (e) {
    var b = !fertig && e.target.closest && e.target.closest('main button, main [role="tab"]');
    if (b) { e.preventDefault(); e.stopPropagation(); offen = b; los(); }
  }, true);
  addEventListener('submit', function (e) { if (!fertig) { e.preventDefault(); los(); } }, true);
  if (location.hash || location.search) return los();
  var ziele = d.querySelectorAll('#bs-buehne, #ds-buehne, #la-drop, #datei');
  if (ziele.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); los(); } }, { rootMargin: '300px' });
    Array.prototype.forEach.call(ziele, function (z) { io.observe(z); });
  }
})();
