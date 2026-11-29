// Stills of the creator for review: node demo/shots.mjs <url> <outdir>
import { chromium } from '@playwright/test';
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shot = async (name, vp, fn) => {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  page.on('console', (m) => m.type() === 'error' && console.log(name, 'console:', m.text()));
  page.on('pageerror', (e) => console.log(name, 'pageerror:', e.message));
  await page.goto(url);
  await page.waitForTimeout(2500);
  if (fn) await fn(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
};
await shot('desk', { width: 1440, height: 900 });
await shot('desk-effect', { width: 1440, height: 900 }, (p) => p.getByRole('button', { name: /^Base:/ }).click());
await shot('desk-image', { width: 1440, height: 900 }, (p) => p.getByRole('button', { name: /^Photo:/ }).click());
await shot('desk-export', { width: 1440, height: 900 }, (p) => p.getByRole('button', { name: 'Export', exact: true }).click());
await shot('desk-palette', { width: 1440, height: 900 }, (p) => p.getByRole('button', { name: /^Palette:/ }).click());
await shot('phone', { width: 375, height: 812 });
await shot('docs', { width: 1280, height: 2400 }, (p) => p.goto(url.replace(/\/?$/, '/docs')).then(() => p.waitForTimeout(2000)));
await browser.close();
console.log('shots done');
