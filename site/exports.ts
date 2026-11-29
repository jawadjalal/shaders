// Every way to take a picture out of the creator. Pure functions of the state, so tests can check them.
import { VERTEX, fragment } from '../src/glsl';
import { effects } from '../src/effects';
import { photoById } from '../src/images';
import { SITE, imageUrl, matchRecipe, type State } from './state';

const r2 = (v: number[]): string => '[' + v.map((x) => +x.toFixed(2)).join(', ') + ']';
const pascal = (id: string): string => id.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase());

export const SHADCN = `npx shadcn@latest add ${SITE}/r/shader.json`;

export function photoCredit(s: State): string {
  if (s.custom) return 'Your own photo.';
  const p = photoById(s.image);
  return p ? `${p.title}, ${p.creator}, ${p.date}. ${p.source}, ${p.licence}. ${p.page}` : '';
}

const describe = (s: State): string => {
  const b = effects[s.base]!.name, f = s.finish ? effects[s.finish]!.name : null;
  return f ? `${b} with ${f.toLowerCase()}` : b;
};

const src = (s: State): string => (s.custom ? '/your-photo.jpg' : imageUrl(s, true));

export function reactCode(s: State): string {
  const names = [s.base, s.finish].filter(Boolean) as string[];
  const r = matchRecipe(s);
  if (r) {
    return `// ${`npx shadcn@latest add ${SITE}/r/${r.id}.json`}
import { ${pascal(r.id)} } from '@/components/shaders/${r.id}';

export function Background({ children }: { children?: React.ReactNode }) {
  // ${describe(s)}. Pass any Shader prop to change it.
  return <${pascal(r.id)} style={{ position: 'absolute', inset: 0 }}>{children}</${pascal(r.id)}>;
}
`;
  }
  return `// ${SHADCN}
import { Shader } from '@/components/shaders/shader';
import { ${names.join(', ')} } from '@/components/shaders/effects';

export function Background({ children }: { children?: React.ReactNode }) {
  return (
    <Shader
      base={${s.base}}${s.finish ? `\n      finish={${s.finish}}` : ''}
      baseParams={${r2(s.bp)}}${s.finish ? `\n      finishParams={${r2(s.fp)}}` : ''}
      seed={${s.seed}}
      palette={${JSON.stringify(s.palette).replace(/,/g, ', ')}}
      src="${src(s)}"${s.custom ? ' // put your photo in public/' : ''}
      style={{ position: 'absolute', inset: 0 }}
    >
      {children}
    </Shader>
  );
}
`;
}

const effectLiteral = (id: string): string => {
  const e = effects[id]!;
  return `{id:${JSON.stringify(e.id)},name:${JSON.stringify(e.name)},kind:${JSON.stringify(e.kind)},params:${JSON.stringify(e.params)},glsl:${JSON.stringify(e.glsl)}}`;
};

/** A whole page: the ~8 kB runtime inlined, this look's two effects, and the photo. */
export function htmlCode(s: State, runtime: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${describe(s)}</title>
<style>html,body{margin:0;height:100%;background:${s.palette[0]}}#shader{position:fixed;inset:0}</style>
</head>
<body>
<div id="shader"></div>
<script>${runtime.trim().replace(/<\/script/gi, "<\\/script")}</script>
<script>
CaptainShaders.mount(document.getElementById('shader'), {
  base: ${effectLiteral(s.base)},
  finish: ${s.finish ? effectLiteral(s.finish) : 'null'},
  baseParams: ${r2(s.bp)},
  finishParams: ${r2(s.fp)},
  seed: ${s.seed},
  palette: ${JSON.stringify(s.palette)},
  src: ${JSON.stringify(src(s))}
});
</script>
</body>
</html>
`;
}

export function glslCode(s: State): string {
  const b = effects[s.base]!, f = s.finish ? effects[s.finish]! : null;
  const head = `// Captain shaders: ${describe(s)}. ${SITE}
// WebGL2 / GLSL ES 3.00. Draw one full-screen triangle (3 vertices, no buffers) with the vertex shader.
// ${f ? 'Pass 1 (base) reads the photo as I and renders to a texture. Pass 2 (finish) reads that texture, with mipmaps, as I.' : 'One pass: the base reads the photo as I.'}
//
// Uniforms
//   vec2  R    canvas size in px            vec2  IR   input size in px (the photo, or R for the finish)
//   float T    loop phase in radians, 0..2π (one period loops seamlessly)
//   float S    seed (${s.seed})                  float D    px per CSS px (1 at 1x, 2 on retina)
//   vec3  P    params: base ${r2(s.bp)}${f ? `, finish ${r2(s.fp)}` : ''}
//   vec3  K[4] palette by role, sRGB 0..1: ground, ink, accent, support ${s.palette.join(' ')}
//   vec3  G[4] the same four sorted dark to light
//   sampler2D I  the input, uploaded with UNPACK_FLIP_Y and mipmaps
//   sampler2D N  256x256 RGBA noise (REPEAT, LINEAR); fill it with noiseBytes() from core.ts
// See LICENSE and NOTICE in github.com/jawadjalal/shaders.
`;
  return `${head}
// ---- vertex ----
${VERTEX}

// ---- ${b.id} (base) fragment ----
${fragment(b.glsl)}
${f ? `\n// ---- ${f.id} (finish) fragment ----\n${fragment(f.glsl)}\n` : ''}`;
}

export function shadcnCode(s: State): string {
  const r = matchRecipe(s);
  return `${r ? `# this recipe, as one component\nnpx shadcn@latest add ${SITE}/r/${r.id}.json\n\n# or the whole engine, all 17 effects\n` : ''}${SHADCN}

# then
import { Shader } from '@/components/shaders/shader';
import { ${[s.base, s.finish].filter(Boolean).join(', ')} } from '@/components/shaders/effects';
`;
}

export function agentPrompt(s: State): string {
  const credit = photoCredit(s);
  return `Add this shader background to my app. It is ${describe(s).toLowerCase()} over a photo, made with Captain shaders (${SITE}, MIT).

1. Install: ${SHADCN}
   It adds components/shaders/ (a small WebGL2 engine, the effects and a React <Shader>). No npm package. For a site without React, use the plain HTML export from ${SITE} instead.
2. ${s.custom ? 'Photo: use the photo I will put at public/your-photo.jpg.' : `Photo: download ${imageUrl(s, true)} into public/shader.webp and use src="/shader.webp".`}
3. Render it as the background of the hero (or the section I name), filling it:
   <Shader base={${s.base}}${s.finish ? ` finish={${s.finish}}` : ''} baseParams={${r2(s.bp)}}${s.finish ? ` finishParams={${r2(s.fp)}}` : ''} seed={${s.seed}} palette={${JSON.stringify(s.palette)}} src="${s.custom ? '/your-photo.jpg' : '/shader.webp'}" style={{ position: 'absolute', inset: 0 }} />
   imported from '@/components/shaders/shader' and '@/components/shaders/effects'. The parent needs position: relative. Put the content in as children so it sits above the canvas.
4. Keep every value as given: params, seed and palette are the look. Do not add gradients, blur, glows or extra animation on top.
5. Text over it must reach 4.5:1 contrast. If it doesn't, put the text over the calmest part, or under a solid band of ${s.palette[0]}; don't lower the shader's contrast.
6. It already handles reduced motion (draws one still frame), hidden tabs and off-screen (stops drawing), and browsers without WebGL2 (shows the photo, or pass fallback="/still.png").
7. Decorative by default. If the picture carries meaning, pass label="…" for screen readers.
${credit ? `\nPhoto credit, for the page footer or credits: ${credit}\n` : ''}`;
}

export const EXPORTS = [
  { id: 'react', label: 'React' },
  { id: 'html', label: 'HTML' },
  { id: 'glsl', label: 'GLSL' },
  { id: 'shadcn', label: 'shadcn' },
  { id: 'agent', label: 'Agent' },
] as const;
export type ExportId = (typeof EXPORTS)[number]['id'];

export function code(id: ExportId, s: State, runtime: string): string {
  if (id === 'react') return reactCode(s);
  if (id === 'html') return htmlCode(s, runtime);
  if (id === 'glsl') return glslCode(s);
  if (id === 'shadcn') return shadcnCode(s);
  return agentPrompt(s);
}
