// GPU time per frame for every recipe at 4K and 1080p. window.__perf holds the results for automation.
import { createEngine, type Look } from '../src/core';
import { effects } from '../src/effects';
import { recipes } from '../src/recipes';

interface Row { id: string; size: string; ms: number; fps: number; method: string }
declare global { interface Window { __perf?: { rows: Row[]; renderer: string; done: boolean } } }

const canvas = document.getElementById('c') as HTMLCanvasElement;
const out = document.getElementById('out')!;
const btn = document.getElementById('run') as HTMLButtonElement;
const tick = () => new Promise((r) => setTimeout(r, 0));

async function run(): Promise<void> {
  btn.disabled = true;
  const engine = createEngine(canvas);
  const gl = canvas.getContext('webgl2');
  if (!engine || !gl) {
    out.textContent = 'No WebGL2 here.';
    return;
  }
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const rows: Row[] = [];
  window.__perf = { rows, renderer, done: false };
  const images = new Map<string, HTMLImageElement>();
  const px = new Uint8Array(4);
  for (const r of recipes) {
    let im = images.get(r.image);
    if (!im) {
      im = new Image();
      im.src = `/img/${r.image}.webp`;
      await im.decode();
      images.set(r.image, im);
    }
    const look: Look = { base: effects[r.base]!, finish: r.finish ? effects[r.finish]! : null, baseParams: r.baseParams, finishParams: r.finishParams, seed: r.seed, palette: r.palette };
    engine.setImage(im);
    engine.setLook(look);
    for (const [w, h, s] of [[3840, 2160, 2], [1920, 1080, 1]] as const) {
      engine.resize(w, h, s);
      engine.draw(0); // compile and warm up
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const N = 24;
      let ms = 0, method = 'wall + sync';
      if (timer) {
        const qs: WebGLQuery[] = [];
        for (let i = 0; i < N; i++) {
          const q = gl.createQuery()!;
          gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
          engine.draw(i / N);
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          qs.push(q);
        }
        let tries = 0;
        while (!gl.getQueryParameter(qs[N - 1]!, gl.QUERY_RESULT_AVAILABLE) && tries++ < 2000) await tick();
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && tries < 2000) {
          const ns = qs.map((q) => gl.getQueryParameter(q, gl.QUERY_RESULT) as number).sort((a, b) => a - b);
          ms = ns[Math.floor(N / 2)]! / 1e6;
          method = 'GPU timer (median)';
        }
        qs.forEach((q) => gl.deleteQuery(q));
      }
      if (!ms) {
        const t0 = performance.now();
        for (let i = 0; i < N; i++) {
          engine.draw(i / N);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        }
        ms = (performance.now() - t0) / N;
      }
      rows.push({ id: r.id, size: `${w}×${h}`, ms: +ms.toFixed(2), fps: +(1000 / ms).toFixed(0), method });
      render(rows, renderer);
      await tick();
    }
  }
  window.__perf.done = true;
  btn.disabled = false;
}

function render(rows: Row[], renderer: string): void {
  const k = rows.filter((r) => r.size.startsWith('3840'));
  const worst = k.length ? Math.max(...k.map((r) => r.ms)) : 0;
  out.innerHTML = `<p>${renderer}. Slowest recipe at 4K: ${worst.toFixed(2)} ms (${(1000 / worst).toFixed(0)} fps).</p><table><thead><tr><th scope="col">Recipe</th><th scope="col">Size</th><th scope="col">ms per frame</th><th scope="col">fps</th><th scope="col">Method</th></tr></thead><tbody>${rows
    .map((r) => `<tr><td>${r.id}</td><td>${r.size}</td><td>${r.ms}</td><td>${r.fps}</td><td>${r.method}</td></tr>`)
    .join('')}</tbody></table>`;
}

btn.addEventListener('click', () => void run());
if (new URLSearchParams(location.search).has('auto')) void run();
