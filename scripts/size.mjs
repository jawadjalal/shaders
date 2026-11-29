// Size budget. A recipe is its two effects' GLSL, their params and the recipe's own values; the engine they
// all share (core, prelude, mount) is counted once. Fails if any recipe passes 4 kB gzip or the engine 8 kB.
import { build } from 'esbuild';
import { gzipSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname;
const bundle = async (code, dir = ROOT) =>
  (await build({ stdin: { contents: code, resolveDir: dir, loader: 'ts' }, bundle: true, minify: true, format: 'esm', write: false, legalComments: 'none' })).outputFiles[0].text;
const gz = (s) => gzipSync(s, { level: 9 }).length;

const engine = await bundle(`export { mount } from './src/mount'; export { createEngine } from './src/core';`);
const { writeFileSync, rmSync } = await import('node:fs');
const tmp = ROOT + 'scripts/.size-tmp.mjs';
writeFileSync(tmp, await bundle(`export { recipes } from './src/recipes'; export { effects } from './src/effects';`));
const { recipes, effects } = await import(tmp);
rmSync(tmp, { force: true });

const rows = [];
let fail = false;
for (const r of recipes) {
  const fx = [effects[r.base], r.finish && effects[r.finish]].filter(Boolean);
  const own = JSON.stringify({ recipe: r, effects: fx });
  const n = gz(own);
  const total = gz(engine + own);
  rows.push([r.id, n, total]);
  if (n > 4096) fail = true;
}
const e = gz(engine);
if (e > 8192) fail = true;
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('recipe', 22), pad('own gzip', 10), 'with engine');
for (const [id, n, t] of rows) console.log(pad(id, 22), pad(n + ' B', 10), t + ' B');
console.log(`engine (core + prelude + mount): ${engine.length} B min, ${e} B gzip`);
console.log(`largest recipe: ${Math.max(...rows.map((r) => r[1]))} B gzip; budget 4096`);
if (fail) {
  console.error('size budget failed');
  process.exit(1);
}
