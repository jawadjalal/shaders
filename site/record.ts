// Stills and loops, rendered offscreen at their own size, so a 4K PNG is drawn at 4K, not upscaled.
import { createEngine, type Look } from '../src/core';

export interface Frame {
  look: Look;
  image: HTMLImageElement;
  width: number;
  height: number;
  /** px per CSS px of the preview, so cells and lines keep their look at the export size. */
  scale: number;
}

const even = (n: number): number => Math.max(2, Math.round(n / 2) * 2);

/** The export size for a target width that keeps the preview's aspect. */
export function sizeFor(width: number, view: { w: number; h: number }): { width: number; height: number; scale: number } {
  return { width: even(width), height: even((width * view.h) / view.w), scale: width / view.w };
}

function engineFor(f: Frame): { canvas: HTMLCanvasElement; draw: (phase: number) => void; done: () => void } {
  const canvas = document.createElement('canvas');
  const e = createEngine(canvas, { preserveDrawingBuffer: true });
  if (!e) throw new Error('This browser has no WebGL2.');
  e.setImage(f.image);
  e.setLook(f.look);
  e.resize(f.width, f.height, f.scale);
  return {
    canvas,
    draw: (p) => e.draw(p),
    done: () => {
      e.destroy();
      canvas.width = canvas.height = 1;
    },
  };
}

export async function png(f: Frame, phase = 0): Promise<Blob> {
  const r = engineFor(f);
  r.draw(phase);
  const blob = await new Promise<Blob | null>((ok) => r.canvas.toBlob(ok, 'image/png'));
  r.done();
  if (!blob) throw new Error('Could not encode the PNG.');
  return blob;
}

export const canRecord = (): boolean => typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;

/**
 * One full period, encoded in the browser with WebCodecs (H.264 in MP4). Frame i draws phase i/n,
 * so frame n would equal frame 0: the file loops with no seam.
 */
export async function mp4(f: Frame, opts: { seconds: number; fps: number }): Promise<Blob> {
  if (!canRecord()) throw new Error('This browser has no WebCodecs video encoder.');
  const { Muxer, ArrayBufferTarget } = await import('mp4-muxer');
  const n = Math.round(opts.seconds * opts.fps);
  // H.264 first (plays everywhere); VP9 in MP4 where the browser has no H.264 encoder (open-source Chromium).
  const codecs = ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'vp09.00.40.08'];
  let config: VideoEncoderConfig | null = null;
  for (const codec of codecs) {
    const c: VideoEncoderConfig = { codec, width: f.width, height: f.height, bitrate: Math.round(f.width * f.height * opts.fps * 0.2), framerate: opts.fps };
    if ((await VideoEncoder.isConfigSupported(c)).supported) {
      config = c;
      break;
    }
  }
  if (!config) throw new Error('This browser cannot encode H.264 at this size.');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: config.codec.startsWith('vp09') ? 'vp9' : 'avc', width: f.width, height: f.height, frameRate: opts.fps }, fastStart: 'in-memory' });
  let failed: unknown = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => (failed = e) });
  enc.configure(config);
  const r = engineFor(f);
  try {
    for (let i = 0; i < n; i++) {
      if (failed) throw failed;
      r.draw(i / n);
      const frame = new VideoFrame(r.canvas, { timestamp: Math.round((i * 1e6) / opts.fps), duration: Math.round(1e6 / opts.fps) });
      enc.encode(frame, { keyFrame: i % (opts.fps * 2) === 0 });
      frame.close();
      while (enc.encodeQueueSize > 6) await new Promise((ok) => setTimeout(ok, 4));
    }
    await enc.flush();
  } finally {
    r.done();
    if (enc.state !== 'closed') enc.close();
  }
  if (failed) throw failed;
  muxer.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}

export function save(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
