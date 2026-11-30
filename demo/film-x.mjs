// The short cut for X: node demo/film-x.mjs <site-url> <outdir>   (ONLY=lander,mccandless,...,slider,end)
// 15 s at 30 fps, 1920x1080. Frame 0 is the Apollo lander already pushing in, full bleed. Five beats (the
// opener holds 2.5 s, the rest 2 s), one 2 s shot of the real creator with a slider dragged live, then the
// end card for 2.5 s.
// No text before the end card, no cream grounds.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [url = 'http://127.0.0.1:4173', out = 'demo/fx'] = process.argv.slice(2);
const FPS = 30, W = 1920, H = 1080;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
let n = 0;
const save = (buf) => writeFileSync(`${out}/${String(n++).padStart(5, '0')}.jpg`, buf);
const jpg = (d) => Buffer.from(d.split(',')[1], 'base64');

// Beats: each a real photo with one subject and one quiet effect. Every beat pushes in from frame 0.
// `canvas` push (opener): render a larger canvas at the same pixel density and centre-crop it, so the
// photo grows while grain and scanlines keep their size. `zoom` push: animate the photo base's own Zoom,
// so pixel-grid effects (dither, halftone, glass) stay put while the photo moves under them.
const INK = ['#0B0C0E', '#F4F6F9', '#9AA3B5', '#3A3F47'];
const CYAN = ['#123A6B', '#F3F7FC', '#7FA7CF', '#0A1F3C'];
const BEATS = [
  { id: 'lander', frames: 75, speed: 3, canvas: 0.1, spec: { recipe: 'apollo-broadcast' } },
  { id: 'mccandless', frames: 60, speed: 5, zoom: [0, 0.07], spec: { image: 'mccandless', base: 'photo', finish: 'dither', palette: INK, seed: 7 } },
  { id: 'bean', frames: 60, speed: 5, zoom: [0.04, 0.16], spec: { image: 'bean-visor', base: 'photo', finish: 'posterize', palette: CYAN, seed: 4 } },
  { id: 'earth', frames: 60, speed: 5, zoom: [0.02, 0.12], spec: { image: 'blue-marble', base: 'photo', finish: 'halftone', finishParams: [0.22, 0.45, 1], seed: 7 } },
  { id: 'saturn', frames: 60, speed: 5, zoom: [0.02, 0.14], spec: { image: 'saturn-v', base: 'photo', finish: 'glass', finishParams: [0.55, 0.08, 0.5], seed: 7 } },
];

const bench = await browser.newPage({ viewport: { width: W, height: H } });
await bench.goto(url + '/test.html');
await bench.waitForFunction(() => window.__ready);
for (const b of BEATS) {
  if (ONLY && !ONLY.includes(b.id)) {
    n += b.frames;
    continue;
  }
  for (let i = 0; i < b.frames; i++) {
    // phase in loops: the period is `speed` seconds, starting a fifth in so frame 0 is mid-motion.
    const t = i / (b.frames - 1), phase = 0.2 + i / (FPS * b.speed);
    if (b.canvas) {
      const z = 1 + b.canvas * t, cw = Math.round(W * z), ch = Math.round(H * z);
      const buf = jpg(await bench.evaluate((s) => window.__frame(s), { ...b.spec, w: cw, h: ch, scale: 1.5, phase }));
      save(await sharp(buf).extract({ left: (cw - W) >> 1, top: (ch - H) >> 1, width: W, height: H }).jpeg({ quality: 93 }).toBuffer());
    } else {
      const zoom = b.zoom[0] + (b.zoom[1] - b.zoom[0]) * t;
      save(jpg(await bench.evaluate((s) => window.__frame(s), { ...b.spec, baseParams: [zoom, 0.4, 0.35], w: W, h: H, scale: 1.5, phase })));
    }
  }
}
await bench.close();

// The real creator: the cursor is already on the Refract slider and drags it, clear glass turns fluted live.
{
  const frames = 60;
  if (ONLY && !ONLY.includes('slider')) n += frames;
  else {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(url + '/#i=saturn-v&b=photo&f=glass&bp=14.40.35&fp=55.8.50&s=7');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.stage canvas')).opacity === '1', null, { timeout: 60000 });
    await page.evaluate(() => window.__shader.update({ paused: true }));
    await page.addStyleTag({ content: '#cur{position:fixed;left:0;top:0;width:28px;height:40px;z-index:99;pointer-events:none}' });
    await page.evaluate(() => {
      const d = document.createElement('div');
      d.id = 'cur';
      d.innerHTML = '<svg width="28" height="40" viewBox="0 0 20 28"><path d="M1 1 L1 23 L7 17.5 L11 27 L15 25 L11 16 L19 16 Z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
      document.body.append(d);
    });
    const slider = page.locator('.slider input').nth(1);
    const sb = await slider.boundingBox();
    const val = await slider.evaluate((e) => +e.value);
    const x0 = sb.x + 6 + (sb.width - 12) * val, y = sb.y + sb.height / 2, x1 = sb.x + 6 + (sb.width - 12) * 0.85;
    let phase = 0.3;
    const put = (x) => page.evaluate(({ x, y }) => (document.getElementById('cur').style.transform = `translate(${x - 2}px,${y - 2}px)`), { x, y });
    await page.mouse.move(x0, y);
    await put(x0);
    await page.mouse.down();
    for (let i = 0; i < frames; i++) {
      // hold 6 frames, drag to strong refraction over 34, then back part way over 14, hold the rest
      const t = i < 6 ? 0 : i < 40 ? ease((i - 6) / 34) : 1 - 0.45 * ease(Math.min(1, (i - 40) / 14));
      const x = x0 + (x1 - x0) * t;
      await page.mouse.move(x, y);
      await put(x);
      phase += 1 / (FPS * 5);
      await page.evaluate((p) => window.__shader.drawAt(p), phase);
      await page.waitForTimeout(40);
      save(await page.screenshot({ type: 'jpeg', quality: 93, timeout: 120000 }));
    }
    await page.mouse.up();
    await ctx.close();
  }
}

// End card on a dark ground: the install line and the URL, 2.5 s.
{
  const frames = 75;
  if (ONLY && !ONLY.includes('end')) n += frames;
  else {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@500&display=block"><style>
      html,body{margin:0;width:${W}px;height:${H}px;background:#0D0E10;color:#EDEBE6;font-family:'Instrument Sans',sans-serif;-webkit-font-smoothing:antialiased}
      body{display:flex;flex-direction:column;justify-content:center;padding:0 140px;box-sizing:border-box}
      .u{font-size:128px;font-weight:500;letter-spacing:-0.035em;line-height:1}
      .c{margin-top:64px;font:500 40px/1.3 ui-monospace,'DejaVu Sans Mono',monospace;color:#EDEBE6}
      .c b{color:#7E8189;font-weight:500}
      .f{margin-top:30px;font-size:38px;color:#7E8189}
    </style></head><body>
      <div class="u">captain-shaders.vercel.app</div>
      <div class="c"><b>$</b> npx shadcn@latest add captain-shaders.vercel.app/r/shader.json</div>
      <div class="f">A real photo, one effect. Free and open source.</div>
    </body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    await page.close();
    for (let i = 0; i < frames; i++) save(buf);
  }
}
await browser.close();
console.log('frames', n, (n / FPS).toFixed(1) + 's');
