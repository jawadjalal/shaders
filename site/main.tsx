import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { hasWebGL2, params } from '../src/core';
import { bases, effects, finishes } from '../src/effects';
import { photoById, photos } from '../src/images';
import { mount, type ShaderController } from '../src/mount';
import { palettes, readPalette } from '../src/palettes';
import runtime from './gen/runtime.js?raw';
import { EXPORTS, code, photoCredit, type ExportId } from './exports';
import { canRecord, mp4, png, save, sizeFor } from './record';
import { DEFAULT_RECIPE, fromHash, fromRecipe, imageUrl, look, toHash, type State } from './state';
import './captain-tokens.css';
import './app.css';

type Panel = null | 'image' | 'effect' | 'palette' | 'export';

const initial = (): State => fromHash(location.hash) ?? fromRecipe(DEFAULT_RECIPE);

function Shuffle() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 4.75h2.2c3.3 0 4.3 6.5 7.6 6.5H14M2 11.25h2.2c1.3 0 2.1-1 2.8-2.3M9 7.05c.7-1.3 1.5-2.3 2.8-2.3H14M12.2 2.9 14 4.75l-1.8 1.85M12.2 9.4 14 11.25l-1.8 1.85" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Swatch({ colors }: { colors: readonly string[] }) {
  return (
    <span className="swatch" aria-hidden="true">
      {colors.map((c, i) => (
        <span key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

/** A panel above the dock. Escape or a click outside closes it; focus goes in on open and back on close. */
function Popover({ id, label, side, onClose, children, wide }: { id: string; label: string; side: 'left' | 'right'; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const back = document.activeElement as HTMLElement | null;
    (el?.querySelector<HTMLElement>('[data-autofocus]') ?? el?.querySelector<HTMLElement>('input:checked, button, input, [tabindex]'))?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (el && !el.contains(t) && !(t as HTMLElement).closest?.('[data-trigger]')) onClose();
    };
    addEventListener('keydown', key);
    addEventListener('pointerdown', down);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('pointerdown', down);
      if (back && document.contains(back)) back.focus({ preventScroll: true });
    };
  }, [onClose]);
  return (
    <div ref={ref} id={id} role="dialog" aria-label={label} className={`panel ${side}${wide ? ' wide' : ''}`}>
      {children}
    </div>
  );
}

function App() {
  const [s, set] = useState<State>(initial);
  const [panel, setPanel] = useState<Panel>(null);
  const [dragging, setDragging] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const ctl = useRef<ShaderController | null>(null);
  const gl = useMemo(hasWebGL2, []);

  const opts = useMemo(() => ({ ...look(s), src: imageUrl(s) }), [s]);

  useEffect(() => {
    if (!stage.current || !gl) return;
    ctl.current = mount(stage.current, opts);
    (window as unknown as { __shader: ShaderController }).__shader = ctl.current;
    return () => ctl.current?.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl]);
  useEffect(() => {
    ctl.current?.update(opts);
    if (!s.custom) history.replaceState(null, '', toHash(s));
  }, [opts, s]);

  const patch = useCallback((p: Partial<State>) => set((x) => ({ ...x, ...p })), []);
  const close = useCallback(() => setPanel(null), []);
  const toggle = (p: Panel) => setPanel((x) => (x === p ? null : p));

  const usePhoto = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    set((x) => {
      if (x.custom) URL.revokeObjectURL(x.custom.url);
      return { ...x, custom: { url: URL.createObjectURL(file), name: file.name } };
    });
  }, []);

  // Drop or paste a photo anywhere.
  useEffect(() => {
    let depth = 0;
    const files = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.items].some((i) => i.kind === 'file');
    const enter = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => files(e) && e.preventDefault();
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const f = e.dataTransfer?.files[0];
      if (f) usePhoto(f);
    };
    const paste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return;
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) usePhoto(f);
    };
    addEventListener('dragenter', enter);
    addEventListener('dragover', over);
    addEventListener('dragleave', leave);
    addEventListener('drop', drop);
    addEventListener('paste', paste);
    return () => {
      removeEventListener('dragenter', enter);
      removeEventListener('dragover', over);
      removeEventListener('dragleave', leave);
      removeEventListener('drop', drop);
      removeEventListener('paste', paste);
    };
  }, [usePhoto]);

  const base = effects[s.base]!;
  const finish = s.finish ? effects[s.finish]! : null;
  const layer = s.focus === 'finish' && finish ? finish : base;
  const values = layer === finish ? s.fp : s.bp;
  const inks = !!(base.inks || finish?.inks);
  const photo = photoById(s.image);
  const thumb = s.custom ? s.custom.url : `/img/t/${s.image}.webp`;
  const palName = palettes.find((p) => p.colors.join() === s.palette.join())?.name ?? 'Your palette';

  const setParam = (i: number, v: number) => {
    const key = layer === finish ? 'fp' : 'bp';
    set((x) => ({ ...x, [key]: x[key].map((y, j) => (j === i ? v : y)) }));
  };

  if (!gl) {
    return (
      <main className="nogl">
        <h1 className="sr">Captain shaders</h1>
        <img src={`/still/${DEFAULT_RECIPE.id}.png`} alt={`${DEFAULT_RECIPE.name}: a still of the shader`} />
        <p>This browser has no WebGL2, so here is a still.</p>
      </main>
    );
  }

  return (
    <main>
      <h1 className="sr">Captain shaders</h1>
      <div ref={stage} className="stage" role="img" aria-label={`${base.name}${finish ? ` and ${finish.name.toLowerCase()}` : ''} over ${s.custom ? 'your photo' : (photo?.title ?? 'a photo')}`} />
      {dragging ? (
        <div className="drop" aria-hidden="true">
          <span>Drop to use your photo</span>
        </div>
      ) : null}

      <div className="dock-wrap">
        {panel === 'image' ? (
          <Popover id="p-image" label="Photo" side="left" onClose={close}>
            <div className="grid" role="radiogroup" aria-label="Built-in photos">
              {s.custom ? (
                <label className="tile" title={s.custom.name}>
                  <input type="radio" name="photo" checked readOnly className="sr" aria-label={`Your photo, ${s.custom.name}`} />
                  <img src={s.custom.url} alt="" />
                </label>
              ) : null}
              {photos.map((p) => (
                <label key={p.id} className="tile" title={p.title}>
                  <input
                    type="radio"
                    name="photo"
                    className="sr"
                    checked={!s.custom && s.image === p.id}
                    onChange={() => patch({ image: p.id, custom: undefined })}
                    aria-label={p.title}
                  />
                  <img src={`/img/t/${p.id}.webp`} alt="" loading="lazy" decoding="async" width={56} height={56} />
                </label>
              ))}
            </div>
            <div className="row">
              <label className="quiet file">
                Use your photo
                <input type="file" accept="image/*" className="sr" onChange={(e) => e.target.files?.[0] && usePhoto(e.target.files[0])} />
              </label>
            </div>
          </Popover>
        ) : null}

        {panel === 'effect' ? (
          <Popover id="p-effect" label="Effect" side="left" onClose={close}>
            <div className="cols">
              <fieldset>
                <legend>Base</legend>
                {bases.map((e) => (
                  <label key={e.id} className="opt">
                    <input
                      type="radio"
                      name="base"
                      className="sr"
                      checked={s.base === e.id}
                      data-autofocus={s.focus === 'base' && s.base === e.id ? '' : undefined}
                      onChange={() => patch({ base: e.id, bp: params(e), focus: 'base' })}
                    />
                    <span>{e.name}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset>
                <legend>Finish</legend>
                <label className="opt">
                  <input type="radio" name="finish" className="sr" checked={!s.finish} onChange={() => patch({ finish: null, fp: [], focus: 'base' })} />
                  <span>None</span>
                </label>
                {finishes.map((e) => (
                  <label key={e.id} className="opt">
                    <input
                      type="radio"
                      name="finish"
                      className="sr"
                      checked={s.finish === e.id}
                      data-autofocus={s.focus === 'finish' && s.finish === e.id ? '' : undefined}
                      onChange={() => patch({ finish: e.id, fp: params(e), focus: 'finish' })}
                    />
                    <span>{e.name}</span>
                  </label>
                ))}
              </fieldset>
            </div>
          </Popover>
        ) : null}

        {panel === 'palette' ? (
          <Popover id="p-palette" label="Palette" side="left" onClose={close}>
            <PalettePanel s={s} patch={patch} />
          </Popover>
        ) : null}

        {panel === 'export' ? (
          <Popover id="p-export" label="Export" side="right" onClose={close} wide>
            <ExportPanel s={s} stage={stage} />
          </Popover>
        ) : null}

        <section className="dock" aria-label="Shader">
          <button type="button" className="thumb" data-trigger aria-expanded={panel === 'image'} aria-controls="p-image" onClick={() => toggle('image')} aria-label={`Photo: ${s.custom ? 'your photo' : (photo?.title ?? '')}`}>
            <img src={thumb} alt="" width={32} height={32} />
          </button>

          <div className="fx">
            <button
              type="button"
              data-trigger
              className={s.focus === 'base' || !finish ? 'on' : ''}
              aria-expanded={panel === 'effect' && s.focus === 'base'}
              aria-controls="p-effect"
              aria-label={`Base: ${base.name}`}
              onClick={() => {
                const was = s.focus;
                patch({ focus: 'base' });
                setPanel((x) => (x === 'effect' && was === 'base' ? null : 'effect'));
              }}
            >
              {base.name}
            </button>
            <button
              type="button"
              data-trigger
              className={finish ? (s.focus === 'finish' ? 'on' : '') : 'ghost'}
              aria-expanded={panel === 'effect' && s.focus === 'finish'}
              aria-controls="p-effect"
              aria-label={finish ? `Finish: ${finish.name}` : 'Add a finish'}
              onClick={() => {
                const was = s.focus;
                if (finish) patch({ focus: 'finish' });
                setPanel((x) => (x === 'effect' && (was === 'finish' || !finish) ? null : 'effect'));
              }}
            >
              <span aria-hidden="true">+ </span>
              {finish ? finish.name : 'Finish'}
            </button>
          </div>

          {inks ? (
            <button type="button" className="pal" data-trigger aria-expanded={panel === 'palette'} aria-controls="p-palette" aria-label={`Palette: ${palName}`} onClick={() => toggle('palette')}>
              <Swatch colors={s.palette} />
            </button>
          ) : null}

          <div className="sliders">
            {layer.params.map((p, i) => (
              <label key={layer.id + p.id} className="slider">
                <span>{p.label}</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={values[i] ?? p.value}
                  style={{ ['--v' as string]: `${(values[i] ?? p.value) * 100}%` }}
                  onChange={(e) => setParam(i, +e.target.value)}
                />
              </label>
            ))}
          </div>

          <button type="button" className="icon" aria-label="Shuffle the seed" title="Shuffle" onClick={() => patch({ seed: 1 + Math.floor(Math.random() * 9999) })}>
            <Shuffle />
          </button>
          <button type="button" className="primary" data-trigger aria-expanded={panel === 'export'} aria-controls="p-export" onClick={() => toggle('export')}>
            Export
          </button>
        </section>
      </div>
    </main>
  );
}

function PalettePanel({ s, patch }: { s: State; patch: (p: Partial<State>) => void }) {
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const apply = (t: string) => {
    const p = readPalette(t);
    setBad(!p && t.trim().length > 0);
    if (p) {
      patch({ palette: p });
      setText('');
    }
  };
  return (
    <>
      <div role="radiogroup" aria-label="Palettes" className="list">
        {palettes.map((p) => (
          <label key={p.id} className="opt">
            <input type="radio" name="palette" className="sr" checked={s.palette.join() === p.colors.join()} onChange={() => patch({ palette: p.colors })} />
            <Swatch colors={p.colors} />
            <span>{p.name}</span>
          </label>
        ))}
      </div>
      <label className="field">
        <span className="sr">Paste a palette</span>
        <input
          type="text"
          value={text}
          placeholder="Paste a palette-for-agents link or hex codes"
          aria-invalid={bad || undefined}
          aria-describedby={bad ? 'pal-err' : undefined}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text');
            e.preventDefault();
            setText(t);
            apply(t);
          }}
          onKeyDown={(e) => e.key === 'Enter' && apply(text)}
        />
      </label>
      {bad ? (
        <p id="pal-err" className="note" role="alert">
          No colours in that. Try a link from palette-for-agents.vercel.app.
        </p>
      ) : null}
    </>
  );
}

function ExportPanel({ s, stage }: { s: State; stage: React.RefObject<HTMLDivElement | null> }) {
  const [tab, setTab] = useState<ExportId>('react');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<null | string>(null);
  const [error, setError] = useState<string | null>(null);
  const text = useMemo(() => code(tab, s, runtime), [tab, s]);
  const name = `${s.base}${s.finish ? '-' + s.finish : ''}-${s.seed}`;

  const frame = async (width: number) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = imageUrl(s);
    await im.decode();
    const r = stage.current!.getBoundingClientRect();
    return { look: look(s), image: im, ...sizeFor(width, { w: r.width, h: r.height }) };
  };

  const run = async (label: string, job: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const tabs = useRef<HTMLDivElement>(null);
  const onTabKey = (e: React.KeyboardEvent) => {
    const i = EXPORTS.findIndex((x) => x.id === tab);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? EXPORTS.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = EXPORTS[(n + EXPORTS.length) % EXPORTS.length]!;
    setTab(next.id);
    tabs.current?.querySelector<HTMLElement>(`#t-${next.id}`)?.focus();
  };

  return (
    <>
      <div className="tabs">
      <div className="tablist" role="tablist" aria-label="Export as" ref={tabs} onKeyDown={onTabKey}>
        {EXPORTS.map((x) => (
          <button
            key={x.id}
            id={`t-${x.id}`}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            aria-controls="export-code"
            tabIndex={tab === x.id ? 0 : -1}
            data-autofocus={tab === x.id ? '' : undefined}
            onClick={() => setTab(x.id)}
          >
            {x.label}
          </button>
        ))}
      </div>
        <button
          type="button"
          className="copy"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            });
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre id="export-code" role="tabpanel" aria-labelledby={`t-${tab}`} tabIndex={0} className="code">
        {text}
      </pre>
      <div className="row downloads">
        <button type="button" className="quiet" disabled={!!busy} onClick={() => run('4K PNG', async () => save(await png(await frame(3840)), `${name}-4k.png`))}>
          {busy === '4K PNG' ? 'Rendering' : '4K PNG'}
        </button>
        <button
          type="button"
          className="quiet"
          disabled={!!busy || !canRecord()}
          title={canRecord() ? undefined : 'Needs WebCodecs (Chrome, Edge or Safari 17+)'}
          onClick={() => run('MP4', async () => {
            // Tests shorten the loop through window.__mp4 = { seconds, width }.
            const t = (window as unknown as { __mp4?: { seconds: number; width: number } }).__mp4;
            save(await mp4(await frame(t?.width ?? 1920), { seconds: t?.seconds ?? 10, fps: 30 }), `${name}-loop.mp4`);
          })}
        >
          {busy === 'MP4' ? 'Encoding' : 'MP4 loop'}
        </button>
        <button type="button" className="quiet" disabled={!!busy} onClick={() => run('Still', async () => save(await png(await frame(1600)), `${name}-still.png`))}>
          {busy === 'Still' ? 'Rendering' : 'Fallback still'}
        </button>
        <span className="links">
          <a href="/docs">Docs</a>
          <a href="https://github.com/jawadjalal/shaders">GitHub</a>
        </span>
      </div>
      {error ? (
        <p className="note" role="alert">
          {error}
        </p>
      ) : (
        <p className="note credit">{photoCredit(s)}</p>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
