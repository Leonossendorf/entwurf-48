// Verkleinert ein Skript und gibt es aus. Aufruf: node js.mjs datei.js <node_modules>
import fs from 'fs'; import { createRequire } from 'module';
const esbuild = createRequire(process.argv[3].replace(/\\/g, '/') + '/x.js')('esbuild');
const r = esbuild.transformSync(fs.readFileSync(process.argv[2], 'utf8'), { minify: true, target: 'es2019', charset: 'utf8', legalComments: 'none' });
process.stdout.write(r.code);
