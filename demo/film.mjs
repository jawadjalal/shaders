// The film, frame by frame on a stepped clock: node demo/film.mjs <site-url> <outdir> [from-frame]
// 1920x1080, 30 fps. Shader shots render through /test.html at full size; the product shot drives the
// real creator with Playwright's fake clock so its animation steps exactly one frame per capture.
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const [url = 'http://127.0.0.1:4173', out = 'demo/f', from = '0'] = process.argv.slice(2);
const FPS = 30, W = 1920, H = 1080;
mkdirSync(out, { recursive: true });
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const browser = await chromium.launch({ args });
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (x) => Math.max(0, Math.min(1, x));
let n = 0;
const START = +from;
const save = async (buf) => {
  const f = `${out}/${String(n).padStart(5, '0')}.jpg`;
  if (n >= START || !existsSync(f)) writeFileSync(f, buf);
  n++;
};
const dataJpg = (d) => Buffer.from(d.split(',')[1], 'base64');

// The cursor, drawn over shader frames (the product shot uses a DOM cursor).
const ARROW = (x, y, s = 1.5) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g transform="translate(${x},${y}) scale(${s})"><path d="M0 0 L0 22 L6 16.5 L10 26 L14 24 L10 15 L18 15 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></g></svg>`);

const bench = await browser.newPage({ viewport: { width: W, height: H } });
await bench.goto(url + '/test.html');
await bench.waitForFunction(() => window.__ready);
const shot = (spec) => bench.evaluate((s) => window.__frame(s), { w: W, h: H, scale: 1.5, ...spec });
const split = (l, r, x, line) => bench.evaluate(([l, r, x, line]) => window.__split(l, r, x, line), [{ w: W, h: H, scale: 1.5, ...l }, { w: W, h: H, scale: 1.5, ...r }, x, line]);
// ONLY=opener,title,tour,split,product,end re-renders just those shots over an existing take.
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
let seg = '';
const skip = (count) => n + count <= START || (ONLY && !ONLY.includes(seg));

seg = 'opener';
// 1. Payoff on frame 0: the photo turns into dither, a wipe across the frame, then the dither breathes.
{
  const frames = 75;
  if (skip(frames)) n += frames;
  else
    for (let i = 0; i < frames; i++) {
      // Starts with a band already dithered on frame 0, eases out so the first frames move most.
      const x = 0.1 + 0.9 * (1 - Math.pow(1 - clamp(i / 34), 3));
      const phase = i / (FPS * 10);
      const d = { recipe: 'wave-dither', phase }, p = { recipe: 'wave-dither', finish: null, phase };
      await save(dataJpg(x >= 1 ? await shot(d) : await split(d, p, x, false)));
    }
}

// 2. One huge type card.
const card = async (html, frames) => {
  if (skip(frames)) return void (n += frames);
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(`<!doctype html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@500&display=block"><style>html,body{margin:0;width:${W}px;height:${H}px;background:#ECE7DC;color:#151513;font-family:'Instrument Sans',sans-serif;-webkit-font-smoothing:antialiased}body{display:flex;flex-direction:column;justify-content:center;padding:0 120px;box-sizing:border-box}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
  await page.close();
  for (let i = 0; i < frames; i++) await save(buf);
};
seg = 'title';
await card(`<div style="font-size:250px;font-weight:500;letter-spacing:-0.04em;line-height:.98">A real photo.<br>One effect.</div>`, 45);

// 3. Beat cuts, 1.6 s each, every one filling the frame and moving.
seg = 'tour';
const tour = ['glacier-caustics', 'earth-ascii', 'temple-chrome', 'lander-cyanotype', 'oak-riso', 'sea-smoke', 'opera-halftone', 'bark-cells-gameboy', 'sun-glass'];
for (const id of tour) {
  const frames = 48;
  if (skip(frames)) {
    n += frames;
    continue;
  }
  for (let i = 0; i < frames; i++) await save(dataJpg(await shot({ recipe: id, phase: 0.1 + i / (FPS * 6) })));
}

seg = 'split';
// 4. Before and after in one frame: the cursor drags the divider across the lander.
{
  const frames = 135;
  const xs = (i) => {
    const t = i / frames;
    if (t < 0.08) return 0.5;
    if (t < 0.45) return 0.5 + 0.3 * ease((t - 0.08) / 0.37);
    if (t < 0.85) return 0.8 - 0.55 * ease((t - 0.45) / 0.4);
    return 0.25 + 0.25 * ease((t - 0.85) / 0.15);
  };
  if (skip(frames)) n += frames;
  else
    for (let i = 0; i < frames; i++) {
      const x = xs(i);
      const phase = 0.2 + i / (FPS * 10);
      const img = dataJpg(await split({ recipe: 'lander-cyanotype', finish: null, phase }, { recipe: 'lander-cyanotype', phase }, x, true));
      await save(await sharp(img).composite([{ input: ARROW(x * W - 4, H * 0.52) }]).jpeg({ quality: 93 }).toBuffer());
    }
}
await bench.close();

seg = 'product';
// 5. The real creator, cursor and all: pick a finish, drag a slider, shuffle.
{
  const frames = 165;
  if (skip(frames)) n += frames;
  else {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const end = n + frames;
    await page.goto(url + '/#r=dune-contours');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.stage canvas')).opacity === '1', null, { timeout: 60000 });
    // Hold the real shader and step its phase ourselves, one frame per capture.
    await page.evaluate(() => window.__shader.update({ paused: true }));
    let phase = 0.1;
    await page.addStyleTag({ content: '#cur{position:fixed;left:0;top:0;width:28px;height:40px;z-index:99;pointer-events:none;will-change:transform}' });
    await page.evaluate(() => {
      const d = document.createElement('div');
      d.id = 'cur';
      d.innerHTML = '<svg width="28" height="40" viewBox="0 0 20 28"><path d="M1 1 L1 23 L7 17.5 L11 27 L15 25 L11 16 L19 16 Z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
      document.body.append(d);
    });
    const box = async (loc) => {
      const b = await loc.boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
    };
    let cur = { x: 640, y: 200 };
    const put = (p) => page.evaluate(({ x, y }) => (document.getElementById('cur').style.transform = `translate(${x - 2}px,${y - 2}px)`), p);
    const step = async () => {
      phase += 1 / (FPS * 10);
      await page.evaluate((p) => window.__shader.drawAt(p), phase);
      await page.waitForTimeout(40);
      await save(await page.screenshot({ type: 'jpeg', quality: 93, timeout: 120000 }));
    };
    const move = async (to, frames) => {
      const a = { ...cur };
      for (let i = 1; i <= frames; i++) {
        const t = ease(i / frames);
        cur = { x: a.x + (to.x - a.x) * t, y: a.y + (to.y - a.y) * t };
        await page.mouse.move(cur.x, cur.y);
        await put(cur);
        await step();
      }
    };
    const hold = async (frames) => {
      for (let i = 0; i < frames; i++) await step();
    };
    await put(cur);
    await hold(4);
    const fin = await box(page.getByRole('button', { name: /^Finish|^Add a finish/ }));
    await move(fin, 22);
    await hold(4);
    await page.mouse.click(fin.x, fin.y);
    await hold(8);
    const ht = await box(page.getByText('Halftone dots', { exact: true }));
    await move(ht, 18);
    await hold(3);
    await page.mouse.click(ht.x, ht.y);
    await hold(14);
    const slider = page.locator('.slider input').first();
    const sb = (await box(slider)).b;
    const val = await slider.evaluate((e) => +e.value);
    const thumb = { x: sb.x + 6 + (sb.width - 12) * val, y: sb.y + sb.height / 2 };
    await move(thumb, 18);
    await page.mouse.down();
    await move({ x: sb.x + sb.width * 0.82, y: thumb.y }, 24);
    await page.mouse.up();
    await hold(8);
    const sh = await box(page.getByRole('button', { name: 'Shuffle the seed' }));
    await move(sh, 16);
    await hold(3);
    await page.mouse.click(sh.x, sh.y);
    while (n < end) await step();
    await ctx.close();
  }
}

seg = 'end';
// 6. End on the handle, held 3.5 s.
await card(
  `<div style="font-size:124px;font-weight:500;letter-spacing:-0.035em;line-height:1">captain-shaders.vercel.app</div>
   <div style="margin-top:56px;font:500 40px/1.3 ui-monospace,'DejaVu Sans Mono',monospace;letter-spacing:-0.01em;color:#151513">npx shadcn@latest add captain-shaders.vercel.app/r/shader.json</div>
   <div style="margin-top:28px;font-size:40px;color:#4f4c45">Free and open source. github.com/jawadjalal/shaders</div>`,
  105,
);
await browser.close();
console.log('frames', n, (n / FPS).toFixed(1) + 's');
