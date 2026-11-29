// Bundles src/runtime.ts into one minified IIFE (window.CaptainShaders) for the HTML export and /v/shader.js.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const r = await build({ entryPoints: [ROOT + 'src/runtime.ts'], bundle: true, minify: true, format: 'iife', globalName: 'CaptainShaders', target: 'es2020', write: false, legalComments: 'none' });
const js = r.outputFiles[0].text;
mkdirSync(ROOT + 'site/gen', { recursive: true });
mkdirSync(ROOT + 'site/public/v', { recursive: true });
writeFileSync(ROOT + 'site/gen/runtime.js', js);
writeFileSync(ROOT + 'site/public/v/shader.js', '/* Captain shaders runtime, MIT. github.com/jawadjalal/shaders */\n' + js);
console.log(`runtime: ${js.length} B min, ${gzipSync(js).length} B gzip`);
