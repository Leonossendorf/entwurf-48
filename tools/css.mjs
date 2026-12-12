// Nimmt je Seite HTML, CSS und Skripte, wirft ungenutzte Regeln raus und verkleinert. Aufruf: node css.mjs ein.json aus.json <node_modules>
import fs from 'fs'; import { createRequire } from 'module';
const req = createRequire(process.argv[4].replace(/\\/g, '/') + '/x.js'); const { PurgeCSS } = req('purgecss'); const { transform } = req('lightningcss');
const ein = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), aus = {};
for (const [k, v] of Object.entries(ein)) {
  // PurgeCSS wirft Regeln mit :where(:not(...)) zu Unrecht raus: solange durch Platzhalter ersetzen
  const merk = []; v.css = v.css.replace(/:where\(:not\((?:[^()]|\([^()]*\))*\)(?::not\((?:[^()]|\([^()]*\))*\))*\)/g, m => { merk.push(m); return `:platz-${merk.length - 1}x`; });
  const nicht = [...new Set([...v.css.matchAll(/:not\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)].flatMap(m => m[1].match(/[\w-]+/g) || []))];
  let css = (await new PurgeCSS().purge({
    content: [{ raw: v.html, extension: 'html' }, { raw: v.js, extension: 'js' }], css: [{ raw: v.css }], keyframes: true, variables: false, fontFace: false,
    safelist: ['is-menu-open', 'has-modal-open', 'hidden-animated', 'html', 'body', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'strong', 'ui-state-active', 'ui-accordion-header-active', ...nicht], defaultExtractor: c => c.match(/[A-Za-z0-9_-]+/g) || [],
  }))[0].css;
  css = css.replace(/:platz-(\d+)x/g, (m, i) => merk[+i]);
  // Ueberschriften duerfen eine andere Stufe haben als ihr Aussehen: class="als-h4" sieht aus wie h4
  // Ebenso kurze Beschriftungen: class="als-p" sieht aus wie ein Absatz, ist aber keiner
  css = v.vor + (css + v.nach).replace(/([^{};]*)\{/g, (m, sel) => /^\s*@/.test(sel) ? m : sel.replace(/(^|[\s,>+~(}])(h[1-6]|p|strong)(?![\w-])/g, (x, a, n) => n === 'strong' ? `${a}:is(strong,:where(.als-strong))` : n === 'p' ? (/als-p"/.test(v.html + v.js) || /als-p /.test(v.html) ? `${a}:is(p:where(:not(.als-p)),:where(.als-p))` : x) : `${a}:is(${n}:where(:not([class*=als-h])),:where(.als-${n}))`) + '{');
  aus[k] = transform({ filename: 's.css', code: Buffer.from(css), minify: true, targets: { chrome: 110 << 16, safari: 16 << 16, firefox: 113 << 16 }, errorRecovery: true }).code.toString();
  console.log(k || 'start', v.css.length, '->', aus[k].length);
}
fs.writeFileSync(process.argv[3], JSON.stringify(aus));
