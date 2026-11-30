# Captain shaders

A free shader creator for backgrounds that don't look like every AI gradient: a real photo plus one effect.

**[captain-shaders.vercel.app](https://captain-shaders.vercel.app)** · [Docs](https://captain-shaders.vercel.app/docs) · MIT

```bash
npx shadcn@latest add https://captain-shaders.vercel.app/r/shader.json
```

```tsx
import { Shader } from '@/components/shaders/shader';
import { photo, dither } from '@/components/shaders/effects';

<Shader base={photo} finish={dither} src="/wave.webp" seed={7} className="relative h-[80vh]">
  <h1>Your headline</h1>
</Shader>
```

## What's in it

- **A WebGL2 engine you own.** 8.6 kB minified, 3.83 kB gzipped (core, shared GLSL and `mount`), no dependencies. One full-screen triangle, at most two passes.
- **8 bases**, each reading the photo: photo, liquid chrome, water caustics, smoke, topographic lines, cells, film grain, paper.
- **9 finishes**, each reading the base: dither, ASCII, halftone dots, halftone lines, two-colour riso, scanlines, glass, pixel sort, posterize.
- **24 recipes**, each a shadcn registry item: `npx shadcn@latest add https://captain-shaders.vercel.app/r/<recipe>.json`.
- **44 public-domain and CC0 photos** from the Met, NASA and Wikimedia Commons. Sources and licences are in [CREDITS.md](CREDITS.md).
- **Palettes** by role (ground, ink, accent, support). The creator reads any [palette-for-agents](https://palette-for-agents.vercel.app) link, its CSS, or plain hex codes.
- **Exports**: React, one-file HTML, raw GLSL, the shadcn command, a prompt for your coding agent, a 4K PNG, a seamless MP4 loop (WebCodecs, in your browser), and a fallback still.

## How it behaves

- **Loops.** Everything is drawn from one phase, 0 to 1, so a recording of one period has no seam. A test checks that phase 0 and phase 1 are the same frame for every recipe.
- **Deterministic.** The same look, seed and phase give the same pixels. Hashing is integer PCG, not `fract(sin())`. CI renders every recipe and compares SHA-256 hashes (`e2e/hashes.json`, from SwiftShader).
- **Reduced motion** draws one still frame. **No WebGL2** shows the photo, or your `fallback` PNG. **Off screen or in a hidden tab** it stops drawing.
- **SSR-safe.** The server renders a div, the client mounts the canvas.

## Measured

| | |
|---|---|
| Engine | 8,631 B min, 3,830 B gzip |
| Largest recipe on its own (two effects + values) | 913 B gzip (budget 4 kB) |
| Largest recipe with the engine | 4,655 B gzip |
| Tests | 22 unit (vitest), e2e (Playwright): axe on every panel, phone and docs; keyboard; reduced motion; no WebGL2; 4K PNG; MP4; 24 pixel hashes; seamless loops |
| GPU time | run [/perf](https://captain-shaders.vercel.app/perf) on your own device |

## Develop

```bash
npm ci
npm run dev           # creator at /, docs at /docs, perf at /perf
npm test              # unit
npm run build:site && npm run e2e
npm run size          # per-recipe gzip budget
npm run registry      # rebuild r/ and registry.json
```

`scripts/images.mjs` rebuilds the photo set from `images/manifest.json`. `demo/stills.mjs` renders the fallback stills.

## Credits

Dither and ASCII are remixed from [dithercn](https://github.com/opencoredev/dithercn) and [asciicn](https://github.com/opencoredev/asciicn) (MIT). Liquid chrome, water, paper, halftone dots and glass follow [Paper Shaders](https://github.com/paper-design/shaders) (Apache-2.0; their notice is in [NOTICE](NOTICE)). Noise is texture-filtered value noise after Inigo Quilez; an early build used [ashima/webgl-noise](https://github.com/ashima/webgl-noise) (MIT) and dropped it for speed. No lygia: its licence isn't free for commercial use.
