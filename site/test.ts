// A bench for tests and recordings: renders any look at any size and phase, then hashes the pixels.
// window.__render({ base, finish, baseParams, finishParams, seed, palette, image, w, h, phase, scale })
import { createEngine, type Look } from '../src/core';
import { effects } from '../src/effects';
import { recipes } from '../src/recipes';
import { DEFAULT_PALETTE, type Palette } from '../src/core';

export interface Spec {
  recipe?: string;
  base?: string;
  finish?: string | null;
  baseParams?: number[];
  finishParams?: number[];
  seed?: number;
  palette?: Palette;
  image?: string;
  w?: number;
  h?: number;
  phase?: number;
  scale?: number;
}

const canvas = document.getElementById('c') as HTMLCanvasElement;
const engine = createEngine(canvas, { preserveDrawingBuffer: true });
const cache = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string): Promise<HTMLImageElement> => {
  let p = cache.get(src);
  if (!p) {
    p = new Promise((ok, no) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => ok(im);
      im.onerror = () => no(new Error('image failed: ' + src));
      im.src = src;
    });
    cache.set(src, p);
  }
  return p;
};

const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function render(spec: Spec): Promise<{ hash: string; ms: number }> {
  if (!engine) throw new Error('no webgl2');
  const r = spec.recipe ? recipes.find((x) => x.id === spec.recipe) : undefined;
  if (spec.recipe && !r) throw new Error('no recipe ' + spec.recipe);
  const base = effects[spec.base ?? r?.base ?? 'photo'];
  const fid = spec.finish !== undefined ? spec.finish : (r?.finish ?? null);
  const finish = fid ? effects[fid] : null;
  if (!base) throw new Error('no base');
  const look: Look = {
    base,
    finish,
    baseParams: spec.baseParams ?? r?.baseParams,
    finishParams: spec.finishParams ?? r?.finishParams,
    seed: spec.seed ?? r?.seed ?? 1,
    palette: spec.palette ?? r?.palette ?? DEFAULT_PALETTE,
  };
  const im = await load(`/img/${spec.image ?? r?.image ?? 'the-great-wave-sete'}.webp`);
  engine.setImage(im);
  engine.setLook(look);
  const w = spec.w ?? 320, h = spec.h ?? 180;
  engine.resize(w, h, spec.scale ?? 1);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const t0 = performance.now();
  engine.draw(spec.phase ?? 0);
  const px = engine.read();
  const ms = performance.now() - t0;
  return { hash: hex(await crypto.subtle.digest('SHA-256', px)), ms };
}

/** Two looks in one frame: `right` fills it, `left` covers [0, x]. For before/after and wipes. */
async function split(left: Spec, right: Spec, x: number, line = false): Promise<string> {
  const W = right.w ?? 320, H = right.h ?? 180;
  const c2 = (split as unknown as { c?: HTMLCanvasElement }).c ?? ((split as unknown as { c?: HTMLCanvasElement }).c = document.createElement('canvas'));
  c2.width = W;
  c2.height = H;
  const ctx = c2.getContext('2d')!;
  await render(right);
  ctx.drawImage(canvas, 0, 0);
  const cut = Math.round(Math.max(0, Math.min(1, x)) * W);
  if (cut > 0) {
    await render(left);
    ctx.drawImage(canvas, 0, 0, cut, H, 0, 0, cut, H);
  }
  if (line) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cut - 1, 0, 3, H);
  }
  return c2.toDataURL('image/jpeg', 0.93);
}
const frame = async (s: Spec): Promise<string> => (await render(s), canvas.toDataURL('image/jpeg', 0.93));

declare global {
  interface Window {
    __render: typeof render;
    __split: typeof split;
    __frame: typeof frame;
    __ready: boolean;
  }
}
window.__render = render;
window.__split = split;
window.__frame = frame;
window.__ready = !!engine;
