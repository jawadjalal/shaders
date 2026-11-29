// Captain shaders: the WebGL2 core. One full-screen triangle, at most two passes (a base that reads the
// photo, then a finish that reads the base), no dependencies. Everything is drawn from a loop phase, so
// the same look, seed and phase give the same pixels, and any recording of one period loops seamlessly.
import { VERTEX, fragment } from './glsl';

export type Kind = 'base' | 'finish';

export interface Param {
  readonly id: string;
  readonly label: string;
  /** Default, 0 to 1. The effect maps it to its own range. */
  readonly value: number;
}

export interface Effect {
  readonly id: string;
  readonly name: string;
  readonly kind: Kind;
  /** Up to three. */
  readonly params: readonly Param[];
  /** GLSL that defines `vec3 fx(vec2 u, vec2 px)`. See glsl.ts for the uniforms it can read. */
  readonly glsl: string;
  /** True when the effect paints with the palette, so a UI should offer it. */
  readonly inks?: boolean;
}

/** Four hex colours by role: ground (paper), ink, accent, support. */
export type Palette = readonly [string, string, string, string];

export interface Look {
  readonly base: Effect;
  readonly finish?: Effect | null;
  readonly baseParams?: readonly number[];
  readonly finishParams?: readonly number[];
  readonly seed?: number;
  readonly palette?: Palette;
}

export const DEFAULT_PALETTE: Palette = ['#EEEAE1', '#151513', '#D7261E', '#8E8A80'];

export interface Engine {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  setLook(look: Look): void;
  /** The photo. Null shows a neutral grey until one arrives. */
  setImage(source: TexImageSource | null, width?: number, height?: number): void;
  /** Drawing-buffer size in pixels, and how many pixels make one CSS pixel. */
  resize(width: number, height: number, scale?: number): void;
  /** Draw one frame at a loop phase from 0 to 1. */
  draw(phase: number): void;
  /** Read the last frame back as RGBA bytes (needs preserveDrawingBuffer, or call right after draw). */
  read(): Uint8Array;
  destroy(): void;
}

export interface EngineOptions {
  preserveDrawingBuffer?: boolean;
  /** Called when the GPU drops the context. The engine rebuilds itself when it comes back. */
  onLost?: () => void;
}

const hexRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h.slice(0, 6), 16);
  return Number.isFinite(n) ? [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] : [0.5, 0.5, 0.5];
};
const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;

/** Palette as flat uniforms: by role, and sorted dark to light. */
export function paletteUniforms(p: Palette = DEFAULT_PALETTE): { k: Float32Array; g: Float32Array } {
  const rgb = p.map(hexRgb);
  const sorted = [...rgb].sort((a, b) => luma(a) - luma(b));
  return { k: new Float32Array(rgb.flat()), g: new Float32Array(sorted.flat()) };
}

/** The params an effect will draw with: the given ones, else its defaults, clamped to 0..1. */
export function params(effect: Effect, given?: readonly number[]): [number, number, number] {
  const v = [0, 1, 2].map((i) => given?.[i] ?? effect.params[i]?.value ?? 0.5);
  return v.map((x) => Math.min(1, Math.max(0, x))) as [number, number, number];
}

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

const UNIFORMS = ['R', 'IR', 'T', 'S', 'D', 'P', 'K', 'G', 'I', 'N'] as const;

/** 256x256 noise, filled from the integer PCG hash so every machine gets the same bytes. */
export function noiseBytes(): Uint8Array {
  const out = new Uint8Array(256 * 256 * 4);
  let s = 0x9e3779b9 >>> 0;
  for (let i = 0; i < out.length; i++) {
    s = (Math.imul(s, 747796405) + 2891336453) >>> 0;
    let w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0;
    w = ((w >>> 22) ^ w) >>> 0;
    out[i] = w & 255;
  }
  return out;
}

export function createEngine(canvas: HTMLCanvasElement | OffscreenCanvas, options: EngineOptions = {}): Engine | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: !!options.preserveDrawingBuffer,
    powerPreference: 'high-performance',
  }) as WebGL2RenderingContext | null;
  if (!gl) return null;

  let look: Look | null = null;
  let source: { src: TexImageSource | null; w: number; h: number } = { src: null, w: 1, h: 1 };
  let w = 1, h = 1, scale = 1;
  let programs = new Map<string, Program>();
  let vao: WebGLVertexArrayObject | null = null;
  let photo: WebGLTexture | null = null;
  let noiseTex: WebGLTexture | null = null;
  let target: { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null;
  let pal = paletteUniforms();
  let lost = false;

  const shader = (type: number, src: string): WebGLShader => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(`captain-shaders: ${gl.getShaderInfoLog(s) ?? 'shader failed to compile'}`);
    }
    return s;
  };

  const program = (e: Effect): Program => {
    let pr = programs.get(e.id);
    if (pr) return pr;
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment(e.glsl)));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`captain-shaders: ${e.id}: ${gl.getProgramInfoLog(p) ?? 'link failed'}`);
    }
    const u: Program['u'] = {};
    for (const n of UNIFORMS) u[n] = gl.getUniformLocation(p, n);
    pr = { p, u };
    programs.set(e.id, pr);
    return pr;
  };

  const texture = (): WebGLTexture => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };

  const upload = (): void => {
    if (!photo) photo = texture();
    gl.bindTexture(gl.TEXTURE_2D, photo);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    if (source.src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source.src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([118, 116, 110, 255]));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const ensureTarget = (): NonNullable<typeof target> => {
    if (target && target.w === w && target.h === h) return target;
    if (target) {
      gl.deleteFramebuffer(target.fb);
      gl.deleteTexture(target.tex);
    }
    const tex = texture();
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    target = { fb, tex, w, h };
    return target;
  };

  const init = (): void => {
    programs = new Map();
    target = null;
    photo = null;
    vao = gl.createVertexArray();
    noiseTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseBytes());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    upload();
  };

  const pass = (e: Effect, given: readonly number[] | undefined, tex: WebGLTexture, iw: number, ih: number, phase: number): void => {
    const { p, u } = program(e);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.I!, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);
    gl.uniform1i(u.N!, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(u.R!, w, h);
    gl.uniform2f(u.IR!, iw, ih);
    gl.uniform1f(u.T!, (((phase % 1) + 1) % 1) * Math.PI * 2);
    gl.uniform1f(u.S!, Math.max(0, Math.floor(look?.seed ?? 1)) % 100000);
    gl.uniform1f(u.D!, scale);
    gl.uniform3fv(u.P!, params(e, given));
    gl.uniform3fv(u.K!, pal.k);
    gl.uniform3fv(u.G!, pal.g);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const onLost = (ev: Event): void => {
    ev.preventDefault();
    lost = true;
    options.onLost?.();
  };
  const onRestored = (): void => {
    lost = false;
    init();
  };
  canvas.addEventListener('webglcontextlost', onLost as EventListener);
  canvas.addEventListener('webglcontextrestored', onRestored as EventListener);
  init();

  return {
    canvas,
    setLook(next) {
      look = next;
      pal = paletteUniforms(next.palette);
    },
    setImage(src, iw, ih) {
      const dims = src as { naturalWidth?: number; naturalHeight?: number; videoWidth?: number; width?: number; height?: number };
      source = {
        src,
        w: iw ?? dims.naturalWidth ?? dims.videoWidth ?? dims.width ?? 1,
        h: ih ?? dims.naturalHeight ?? dims.height ?? 1,
      };
      if (!lost) upload();
    },
    resize(width, height, s = 1) {
      w = Math.max(1, Math.round(width));
      h = Math.max(1, Math.round(height));
      scale = s;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    },
    draw(phase) {
      if (lost || !look || gl.isContextLost()) return;
      gl.bindVertexArray(vao);
      const finish = look.finish;
      if (finish) {
        const t = ensureTarget();
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.viewport(0, 0, w, h);
        pass(look.base, look.baseParams, photo!, source.w, source.h, phase);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        pass(finish, look.finishParams, t.tex, w, h, phase);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, w, h);
        pass(look.base, look.baseParams, photo!, source.w, source.h, phase);
      }
    },
    read() {
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost as EventListener);
      canvas.removeEventListener('webglcontextrestored', onRestored as EventListener);
      for (const { p } of programs.values()) gl.deleteProgram(p);
      if (target) {
        gl.deleteFramebuffer(target.fb);
        gl.deleteTexture(target.tex);
      }
      if (photo) gl.deleteTexture(photo);
      if (noiseTex) gl.deleteTexture(noiseTex);
      programs.clear();
    },
  };
}

/** True when this browser can draw WebGL2 at all. */
export function hasWebGL2(): boolean {
  try {
    return typeof document !== 'undefined' && !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}
