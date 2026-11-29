// Mount a shader into any element, without React. The element gets the photo (or your fallback) as an
// <img> underneath and a <canvas> on top. With no WebGL2 the image simply stays; with reduced motion the
// canvas draws one still frame; off screen or in a hidden tab it stops drawing.
import { createEngine, type Engine, type Look } from './core';

export interface ShaderOptions extends Look {
  /** The photo, any URL the browser can load with CORS. */
  src: string;
  /** Shown instead of the photo when WebGL2 is missing (a PNG still, for example). Defaults to the photo. */
  fallback?: string;
  /** Seconds per loop. Default 10. */
  period?: number;
  /** 1 is normal. 0 holds still. */
  speed?: number;
  paused?: boolean;
  /** The loop phase, 0 to 1, drawn when paused or under reduced motion. Default 0. */
  phase?: number;
  /** Highest device pixel ratio to render at. Default 2. */
  maxDpr?: number;
  /** Ignore prefers-reduced-motion. Only for recordings. */
  ignoreReducedMotion?: boolean;
}

export interface ShaderController {
  update(next: Partial<ShaderOptions>): void;
  /** Draw at a phase now, whatever the clock says (for recordings and tests). */
  drawAt(phase: number): void;
  readonly engine: Engine | null;
  destroy(): void;
}

const FILL = 'position:absolute;inset:0;width:100%;height:100%;display:block;';

export function mount(el: HTMLElement, initial: ShaderOptions): ShaderController {
  let o: ShaderOptions = { ...initial };
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.style.overflow = 'hidden';

  const still = document.createElement('img');
  still.alt = '';
  still.decoding = 'async';
  still.setAttribute('aria-hidden', 'true');
  still.style.cssText = FILL + 'object-fit:cover;';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = FILL + 'opacity:0;';
  el.prepend(still, canvas);

  const engine = createEngine(canvas);
  still.src = engine ? o.src : (o.fallback ?? o.src);

  const motion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let visible = true;
  let raf = 0;
  let clock = (o.phase ?? 0) * (o.period ?? 10);
  let last = 0;
  let ready = false;
  let loaded = '';

  const still_ = (): boolean => !!o.paused || (!o.ignoreReducedMotion && !!motion?.matches) || (o.speed ?? 1) === 0;

  const draw = (phase: number): void => {
    if (!engine || !ready) return;
    engine.draw(phase);
    canvas.style.opacity = '1';
  };

  const frame = (now: number): void => {
    raf = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    clock += dt * (o.speed ?? 1);
    draw(clock / (o.period ?? 10));
    schedule();
  };

  const schedule = (): void => {
    if (raf || !engine || !ready || !visible || document.hidden) return;
    if (still_()) {
      last = 0;
      draw(o.phase ?? 0);
      return;
    }
    raf = requestAnimationFrame(frame);
  };

  const stop = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const size = (): void => {
    if (!engine) return;
    const r = el.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, o.maxDpr ?? 2);
    engine.resize(r.width * dpr, r.height * dpr, dpr);
    if (!raf) draw(still_() ? (o.phase ?? 0) : clock / (o.period ?? 10));
  };

  const load = (src: string): void => {
    if (!engine || src === loaded) return;
    loaded = src;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.decoding = 'async';
    im.onload = () => {
      if (loaded !== src) return;
      engine.setImage(im);
      ready = true;
      size();
      schedule();
    };
    im.src = src;
  };

  engine?.setLook(o);
  load(o.src);

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(size) : null;
  ro?.observe(el);
  const io =
    typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => {
          visible = !!e?.isIntersecting;
          if (visible) schedule();
          else stop();
        })
      : null;
  io?.observe(el);
  const onVis = (): void => (document.hidden ? stop() : schedule());
  document.addEventListener('visibilitychange', onVis);
  const onMotion = (): void => {
    stop();
    schedule();
  };
  motion?.addEventListener?.('change', onMotion);

  return {
    engine,
    update(next) {
      o = { ...o, ...next };
      if (!engine) {
        still.src = o.fallback ?? o.src;
        return;
      }
      engine.setLook(o);
      if (next.src) {
        still.src = next.src;
        load(next.src);
      }
      if (next.phase !== undefined && still_()) clock = next.phase * (o.period ?? 10);
      stop();
      if (still_()) draw(o.phase ?? 0);
      else draw(clock / (o.period ?? 10));
      schedule();
    },
    drawAt(phase) {
      clock = phase * (o.period ?? 10);
      draw(phase);
    },
    destroy() {
      stop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      motion?.removeEventListener?.('change', onMotion);
      engine?.destroy();
      canvas.remove();
      still.remove();
    },
  };
}
