// Contact sheets for looking at effects: renders specs through /test.html and tiles them with labels.
// usage: node demo/sheet.mjs <base-url> <specs.json> <out.jpg> [cols] [w] [h]
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const [url, specFile, out, cols = '4', w = '480', h = '270'] = process.argv.slice(2);
const specs = JSON.parse(readFileSync(specFile, 'utf8'));
const W = +w, H = +h, C = +cols;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W + 20, height: H + 20 } });
page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
await page.goto(url + '/test.html');
await page.waitForFunction(() => window.__render);
const tiles = [];
for (const [i, s] of specs.entries()) {
  try {
    const r = await page.evaluate((s) => window.__render(s).then((x) => ({ ...x, data: document.getElementById('c').toDataURL('image/png') })), { w: W, h: H, ...s });
    const buf = Buffer.from(r.data.split(',')[1], 'base64');
    const label = Buffer.from(`<svg width="${W}" height="24"><rect width="100%" height="24" fill="#000" opacity=".6"/><text x="8" y="17" font-family="sans-serif" font-size="14" fill="#fff">${i} ${s.label ?? [s.recipe, s.base, s.finish].filter(Boolean).join(' + ')} ${r.ms.toFixed(0)}ms</text></svg>`);
    tiles.push({ input: await sharp(buf).composite([{ input: label, top: 0, left: 0 }]).png().toBuffer(), left: (i % C) * W, top: Math.floor(i / C) * H });
  } catch (e) {
    console.log('FAIL', i, JSON.stringify(s), String(e.message || e).slice(0, 600));
  }
}
const rows = Math.ceil(specs.length / C);
await sharp({ create: { width: C * W, height: rows * H, channels: 3, background: '#300' } }).composite(tiles).jpeg({ quality: 82 }).toFile(out);
console.log('sheet', out, tiles.length, '/', specs.length);
await browser.close();
