import { StrictMode, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Shader } from '../src/react';
import { bases, effects, finishes } from '../src/effects';
import { photoById, photos } from '../src/images';
import { recipes } from '../src/recipes';
import { palettes } from '../src/palettes';
import { SITE } from './state';
import './captain-tokens.css';
import './docs.css';

function Copy({ text, children }: { text: string; children?: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <div className="cmd">
      <code>{children ?? text}</code>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1400)))}
      >
        {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const Pre = ({ children }: { children: string }) => (
  <pre tabIndex={0} className="pre">
    {children.trim()}
  </pre>
);

const PROPS: [string, string, string][] = [
  ['base', 'Effect', 'The base: photo, chrome, caustics, smoke, topo, cells, grain or paper. Required.'],
  ['finish', 'Effect | null', 'A finish drawn over the base: dither, ascii, halftone, lines, riso, scanlines, glass, sort or posterize.'],
  ['src', 'string', 'The photo. Any URL the browser can load with CORS. Required.'],
  ['baseParams, finishParams', 'number[]', "Up to three values from 0 to 1 each. Defaults are the effect's."],
  ['seed', 'number', 'Same seed, same picture. Default 1.'],
  ['palette', '[ground, ink, accent, support]', 'Four hex colours, used by the effects that print in ink.'],
  ['period', 'number', 'Seconds per loop. Default 10. Every effect loops seamlessly on it.'],
  ['speed', 'number', '1 is normal, 0 holds still.'],
  ['paused, phase', 'boolean, number', 'Hold one frame. phase is 0 to 1 within the loop.'],
  ['fallback', 'string', 'Shown when the browser has no WebGL2. Defaults to the photo.'],
  ['label', 'string', 'Describes the picture to screen readers. Leave it out for pure decoration.'],
  ['maxDpr', 'number', 'Highest device pixel ratio to render at. Default 2.'],
  ['children', 'ReactNode', 'Content drawn above the shader.'],
];

function Docs() {
  const hero = recipes[0]!;
  return (
    <>
      <header className="hero">
        <Shader base={effects[hero.base]!} finish={hero.finish ? effects[hero.finish] : null} baseParams={hero.baseParams} finishParams={hero.finishParams} seed={hero.seed} palette={hero.palette} src={`/img/${hero.image}.webp`} style={{ position: 'absolute', inset: 0 }} />
        <nav className="top" aria-label="Site">
          <a href="/">Creator</a>
          <a href="https://github.com/jawadjalal/shaders">GitHub</a>
        </nav>
      </header>
      <main>
      <div className="doc">
        <h1>Captain shaders</h1>
        <p className="lede">A real photo plus one effect, as a background. A WebGL2 engine of about 8 kB that you own, {bases.length} bases, {finishes.length} finishes and {recipes.length} recipes. Free and MIT.</p>

        <h2 id="install">Install</h2>
        <p>The whole engine with every effect, into <code>components/shaders/</code>:</p>
        <Copy text={`npx shadcn@latest add ${SITE}/r/shader.json`} />
        <p>Or one recipe as a single component, carrying only its two effects:</p>
        <Copy text={`npx shadcn@latest add ${SITE}/r/${hero.id}.json`} />
        <p>No React? One script, about 8 kB gzipped:</p>
        <Copy text={`<script src="${SITE}/v/shader.js"></script>`} />

        <h2 id="start">Quick start</h2>
        <Pre>{`
import { Shader } from '@/components/shaders/shader';
import { photo, dither } from '@/components/shaders/effects';

export function Hero() {
  return (
    <Shader base={photo} finish={dither} src="/wave.webp" seed={7} className="relative h-[80vh]">
      <h1>Your headline</h1>
    </Shader>
  );
}`}</Pre>
        <p>Plain HTML:</p>
        <Pre>{`
<div id="bg" style="position:fixed;inset:0"></div>
<script src="${SITE}/v/shader.js"></script>
<script type="module">
  // copy an effect object from the creator's HTML export, or from src/effects
  CaptainShaders.mount(document.getElementById('bg'), { base, finish, src: '/wave.webp', seed: 7 });
</script>`}</Pre>

        <h2 id="props">Shader props</h2>
        <div className="table" role="region" aria-label="Shader props" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Prop</th>
                <th scope="col">Type</th>
                <th scope="col">What it does</th>
              </tr>
            </thead>
            <tbody>
              {PROPS.map(([a, b, c]) => (
                <tr key={a}>
                  <td><code>{a}</code></td>
                  <td><code>{b}</code></td>
                  <td>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p><code>mount(el, options)</code> is the same thing without React, and returns <code>update()</code>, <code>drawAt(phase)</code> and <code>destroy()</code>. <code>createEngine(canvas)</code> is the bare engine: <code>setImage</code>, <code>setLook</code>, <code>resize</code>, <code>draw(phase)</code> and <code>read()</code>.</p>

        <h2 id="effects">Effects</h2>
        <p>A base reads the photo. A finish reads the base. At most one of each, so every picture is two passes of one triangle.</p>
        <div className="fxlist">
          <div>
            <h3>Bases</h3>
            <dl>
              {bases.map((e) => (
                <div key={e.id}>
                  <dt><code>{e.id}</code> {e.name}</dt>
                  <dd>{e.params.map((p) => p.label).join(', ')}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3>Finishes</h3>
            <dl>
              {finishes.map((e) => (
                <div key={e.id}>
                  <dt><code>{e.id}</code> {e.name}</dt>
                  <dd>{e.params.map((p) => p.label).join(', ')}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <h2 id="recipes">Recipes</h2>
        <p>Each one is a registry item: one component, its two effects, its photo.</p>
      </div>
      <section className="wall" aria-label="Recipes">
        {recipes.map((r) => {
          const p = photoById(r.image);
          return (
            <figure key={r.id}>
              <a href={`/#r=${r.id}`} aria-label={`Open ${r.name} in the creator`}>
                <img src={`/still/t/${r.id}.webp`} alt="" loading="lazy" decoding="async" width={640} height={360} />
              </a>
              <figcaption>
                <span className="name">{r.name}</span>
                <span className="meta">{effects[r.base]!.name}{r.finish ? ` + ${effects[r.finish]!.name.toLowerCase()}` : ''}{p ? `, ${p.creator}` : ''}</span>
                <Copy text={`npx shadcn@latest add ${SITE}/r/${r.id}.json`}>{`r/${r.id}.json`}</Copy>
              </figcaption>
            </figure>
          );
        })}
      </section>
      <div className="doc last">
        <h2 id="theming">Palettes</h2>
        <p>
          Effects that print in ink (dither, ASCII, halftones, riso, posterize, topographic and paper) take four colours by role: ground, ink, accent and support. The
          creator has {palettes.length} built in, and reads any palette from{' '}
          <a href="https://palette-for-agents.vercel.app">palette-for-agents</a>: paste its share link, its CSS or its prompt.
        </p>

        <h2 id="exports">Exports</h2>
        <ul>
          <li><strong>React</strong>: the component with this look's values, or the recipe's component when it is one.</li>
          <li><strong>HTML</strong>: one file, the runtime inlined, no build step.</li>
          <li><strong>GLSL</strong>: the vertex shader and both fragment shaders, with every uniform documented.</li>
          <li><strong>shadcn</strong>: the install command.</li>
          <li><strong>Agent</strong>: a prompt you paste into a coding agent, with the install, the values, the contrast rule and the photo credit.</li>
          <li><strong>4K PNG</strong> and a <strong>fallback still</strong>, drawn at their own size.</li>
          <li><strong>MP4 loop</strong>: one full period encoded in your browser with WebCodecs. The last frame leads into the first, so it loops with no seam.</li>
        </ul>

        <h2 id="behaviour">Behaviour</h2>
        <ul>
          <li>Reduced motion: one still frame, at <code>phase</code>.</li>
          <li>No WebGL2: the photo stays, or your <code>fallback</code> PNG.</li>
          <li>Off screen or in a hidden tab: no drawing at all.</li>
          <li>Deterministic: the same look, seed and phase give the same pixels. Integer hashing (PCG) keeps it stable; CI hashes every recipe.</li>
          <li>SSR: the server renders the div, the client mounts the canvas. Safe in the Next App Router.</li>
        </ul>

        <h2 id="credits">Credits</h2>
        <p>
          Dither and ASCII are remixed from <a href="https://github.com/opencoredev/dithercn">dithercn</a> and <a href="https://github.com/opencoredev/asciicn">asciicn</a> (MIT). Liquid chrome, water, paper, halftone dots and glass follow{' '}
          <a href="https://github.com/paper-design/shaders">Paper Shaders</a> (Apache-2.0, NOTICE kept). Noise is <a href="https://github.com/ashima/webgl-noise">ashima/webgl-noise</a> (MIT). All {photos.length} photos are public domain or CC0; each one's source is in{' '}
          <a href="https://github.com/jawadjalal/shaders/blob/main/CREDITS.md">CREDITS.md</a>.
        </p>
      </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Docs />
  </StrictMode>,
);
