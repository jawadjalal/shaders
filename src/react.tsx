'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { mount, type ShaderController, type ShaderOptions } from './mount';

export type { ShaderOptions } from './mount';
export type { Effect, Look, Palette, Param } from './core';

export interface ShaderProps extends ShaderOptions, Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Describes the picture for screen readers. Leave it out when the shader is pure decoration. */
  label?: string;
  /** Content drawn above the shader: a hero, a card, a section. */
  children?: ReactNode;
}

const KEYS = [
  'base', 'finish', 'baseParams', 'finishParams', 'seed', 'palette', 'src', 'fallback',
  'period', 'speed', 'paused', 'phase', 'maxDpr', 'ignoreReducedMotion',
] as const;

/**
 * A photo plus one effect, as a background. Renders a div; the canvas and the photo sit underneath
 * `children`. SSR-safe: the server renders the div, the client mounts the canvas.
 */
export const Shader = forwardRef<ShaderController | null, ShaderProps>(function Shader(props, ref) {
  const { label, children, style, ...rest } = props;
  const el = useRef<HTMLDivElement>(null);
  const ctl = useRef<ShaderController | null>(null);
  const opts = Object.fromEntries(KEYS.map((k) => [k, (props as unknown as Record<string, unknown>)[k]])) as unknown as ShaderOptions;
  const dom = Object.fromEntries(Object.entries(rest).filter(([k]) => !(KEYS as readonly string[]).includes(k)));

  useImperativeHandle(ref, () => ctl.current as ShaderController, []);

  useEffect(() => {
    if (!el.current) return;
    ctl.current = mount(el.current, opts);
    return () => {
      ctl.current?.destroy();
      ctl.current = null;
    };
    // Mount once; later prop changes go through update() below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const key = JSON.stringify([opts.base.id, opts.finish?.id, opts.baseParams, opts.finishParams, opts.seed, opts.palette, opts.src, opts.fallback, opts.period, opts.speed, opts.paused, opts.phase]);
  useEffect(() => {
    ctl.current?.update(opts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const s: CSSProperties = { position: 'relative', overflow: 'hidden', isolation: 'isolate', ...style };
  return (
    <div ref={el} {...dom} style={s}>
      {label ? <span role="img" aria-label={label} style={{ position: 'absolute', inset: 0 }} /> : null}
      {children ? <div style={{ position: 'relative', zIndex: 1, height: '100%' }}>{children}</div> : null}
    </div>
  );
});

export default Shader;
