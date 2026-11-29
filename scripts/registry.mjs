// The shadcn registry. `shader` is the whole engine with all 17 effects; each recipe is one ready component
// that carries only the engine and its own two effects. Files land in components/shaders/ so imports hold.
// usage: node scripts/registry.mjs [--out dir]   writes r/ (committed) and, with --out, a copy for the site
//        node scripts/registry.mjs --typecheck   installs every item into a scratch app and type-checks it strictly
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const HOME = 'https://captain-shaders.vercel.app';
const arg = (f) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : null);
const pascal = (id) => id.replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// Read the recipes, effects and photo credits through esbuild, so this script needs no TS loader.
const tmp = join(ROOT, 'scripts/.registry-tmp.mjs');
writeFileSync(tmp, (await build({ stdin: { contents: `export { recipes } from './src/recipes'; export { effects } from './src/effects'; export { photoById } from './src/images';`, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', write: false })).outputFiles[0].text);
const { recipes, effects, photoById } = await import(tmp);
rmSync(tmp, { force: true });

const file = (src, target) => ({ path: src, type: 'registry:component', target: `components/shaders/${target}`, content: read(src) });
const engine = () => [file('src/core.ts', 'core.ts'), file('src/glsl.ts', 'glsl.ts'), file('src/mount.ts', 'mount.ts'), file('src/react.tsx', 'shader.tsx')];
const effectFile = (id) => file(`src/effects/${id}.ts`, `effects/${id}.ts`);
const allEffects = readdirSync(join(ROOT, 'src/effects')).filter((f) => f.endsWith('.ts') && f !== 'index.ts').map((f) => f.slice(0, -3));

const items = [];
items.push({
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'shader',
  type: 'registry:component',
  title: 'Captain shader',
  description: `A real photo plus one effect, as a background: a ~8 kB WebGL2 engine you own, a React <Shader>, and all ${allEffects.length} effects (8 bases, 9 finishes). Seeded, looping, reduced-motion and no-WebGL2 safe. ${HOME}`,
  dependencies: [],
  files: [...engine(), ...allEffects.map(effectFile), file('src/effects/index.ts', 'effects/index.ts')],
});

const r2 = (v) => (v ? '[' + v.map((x) => +x.toFixed(2)).join(', ') + ']' : undefined);
for (const r of recipes) {
  const C = pascal(r.id);
  const p = photoById(r.image);
  const fx = [r.base, r.finish].filter(Boolean);
  const credit = p ? `"${p.title}", ${p.creator}, ${p.date} (${p.source}, ${p.licence})` : r.image;
  const props = [
    `base={${r.base}}`,
    r.finish ? `finish={${r.finish}}` : null,
    r.baseParams ? `baseParams={${r2(r.baseParams)}}` : null,
    r.finishParams ? `finishParams={${r2(r.finishParams)}}` : null,
    `seed={${r.seed}}`,
    `palette={${JSON.stringify(r.palette)}}`,
    `src="${HOME}/img/${r.image}.webp"`,
  ].filter(Boolean);
  items.push({
    $schema: 'https://ui.shadcn.com/schema/registry-item.json',
    name: r.id,
    type: 'registry:component',
    title: r.name,
    description: `${effects[r.base].name}${r.finish ? ` + ${effects[r.finish].name.toLowerCase()}` : ''} over ${credit}. Captain shaders. ${HOME}/#r=${r.id}`,
    dependencies: [],
    files: [
      ...engine(),
      ...fx.map(effectFile),
      {
        path: `src/recipes/${r.id}.tsx`,
        type: 'registry:component',
        target: `components/shaders/${r.id}.tsx`,
        content: `'use client';
import { Shader, type ShaderProps } from './shader';
${fx.map((id) => `import { ${id} } from './effects/${id}';`).join('\n')}

/**
 * ${r.name}: ${effects[r.base].name}${r.finish ? ` + ${effects[r.finish].name.toLowerCase()}` : ''}.
 * Photo: ${credit}. Download it into public/ and pass src to serve it yourself.
 * Any Shader prop overrides the recipe.
 */
export function ${C}(props: Partial<ShaderProps>) {
  return <Shader ${props.join(' ')} {...props} />;
}

export default ${C};
`,
      },
    ],
  });
}

if (process.argv.includes('--typecheck')) {
  const dir = join(ROOT, '.registry-check');
  rmSync(dir, { recursive: true, force: true });
  for (const it of items) {
    for (const f of it.files) {
      const p = join(dir, it.name, f.target);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, f.content);
    }
    const use = it.name === 'shader'
      ? `import { Shader } from './components/shaders/shader';\nimport { photo, dither } from './components/shaders/effects';\nexport const App = () => <Shader base={photo} finish={dither} src="/a.webp" seed={3} label="A dithered photo"><h1>Hi</h1></Shader>;\n`
      : `import { ${pascal(it.name)} } from './components/shaders/${it.name}';\nexport const App = () => <${pascal(it.name)} seed={9} className="hero" />;\n`;
    writeFileSync(join(dir, it.name, 'app.tsx'), use);
  }
  // as strict as a create-t3-app project
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: {
    target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'Bundler', jsx: 'react-jsx',
    strict: true, noUncheckedIndexedAccess: true, verbatimModuleSyntax: true, checkJs: true, isolatedModules: true, noEmit: true, skipLibCheck: true,
    typeRoots: [join(ROOT, 'node_modules/@types')], types: ['react', 'react-dom'],
  }, include: ['**/*.ts', '**/*.tsx'] }, null, 1));
  execFileSync(join(ROOT, 'node_modules/.bin/tsc'), ['-p', join(dir, 'tsconfig.json')], { stdio: 'inherit' });
  console.log(`registry: ${items.length} items type-check standalone`);
  process.exit(0);
}

const write = (d) => {
  mkdirSync(d, { recursive: true });
  for (const it of items) writeFileSync(join(d, `${it.name}.json`), JSON.stringify(it, null, 2) + '\n');
};
write(join(ROOT, 'r'));
const out = arg('--out');
if (out) write(join(ROOT, out));
writeFileSync(join(ROOT, 'registry.json'), JSON.stringify({
  $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'captain-shaders', homepage: HOME,
  items: items.map(({ $schema, files, ...it }) => ({ ...it, files: files.map(({ content, ...f }) => f) })),
}, null, 2) + '\n');
console.log(`registry: ${items.length} items -> r/${out ? ' and ' + out : ''}`);
