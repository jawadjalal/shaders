// Fallback stills for every recipe (PNG, 1280x720, quantized), docs thumbnails (WebP, 640x360) and the OG image.
// usage: node demo/stills.mjs <base-url>   (serve the site first)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const url = process.argv[2] ?? 'http://127.0.0.1:4173';
const ROOT = new URL('..', import.meta.url).pathname;
const out = ROOT + 'site/public/still';
mkdirSync(out + '/t', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1000 } });
await page.goto(url + '/test.html');
await page.waitForFunction(() => window.__ready);
const { readFileSync } = await import('node:fs');
const list = [...readFileSync(ROOT + 'src/recipes.ts', 'utf8').matchAll(/id: '([a-z0-9-]+)', name/g)].map((m) => m[1]);
const grab = async (spec) => Buffer.from((await page.evaluate((s) => window.__render(s).then(() => document.getElementById('c').toDataURL('image/png')), spec)).split(',')[1], 'base64');
for (const id of list) {
  const png = await grab({ recipe: id, w: 1280, h: 720, phase: 0.15, scale: 1 });
  await sharp(png).png({ compressionLevel: 9, palette: true, quality: 92, effort: 8 }).toFile(`${out}/${id}.png`);
  await sharp(png).resize(640, 360).webp({ quality: 80 }).toFile(`${out}/t/${id}.webp`);
  console.log('still', id);
}
const og = await grab({ recipe: list[0], w: 1200, h: 630, phase: 0.15, scale: 1 });
await sharp(og).png().toFile(ROOT + 'site/public/og.png');
await browser.close();
