import { describe, expect, it } from 'vitest';
import { readPalette } from '../src/palettes';
import { recipes } from '../src/recipes';
import { agentPrompt, code, glslCode, htmlCode, reactCode, SHADCN } from '../site/exports';
import { fromHash, fromRecipe, matchRecipe, toHash } from '../site/state';

const b64url = (s: string) => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('readPalette', () => {
  it('reads a palette-for-agents share link by role', () => {
    const token = b64url(JSON.stringify({ q: 'x', n: 'Kiln', m: '', c: [[1, 'Carbon', '1b1a17'], [0, 'Paper', 'f4f1ea'], [2, 'Signal', 'e5482b'], [3, 'Stone', 'c9c2b3']] }));
    expect(readPalette(`https://palette-for-agents.vercel.app/#p=${token}`)).toEqual(['#F4F1EA', '#1B1A17', '#E5482B', '#C9C2B3']);
  });
  it('reads CSS variables by name', () => {
    expect(readPalette(':root{--ink:#111;--ground:#fafafa;--accent:#ff0000;--support:#888888}')).toEqual(['#FAFAFA', '#111111', '#FF0000', '#888888']);
  });
  it('reads plain hex lists and ignores words', () => {
    expect(readPalette('bad face #101010 then #fefefe')).toEqual(['#101010', '#FEFEFE', '#FEFEFE', '#101010']);
    expect(readPalette('no colours here, cafe bead')).toBeNull();
  });
});

describe('state in the URL', () => {
  it('round-trips', () => {
    for (const r of recipes) {
      const s = fromRecipe(r);
      const back = fromHash(toHash(s))!;
      expect(back.base).toBe(s.base);
      expect(back.finish).toBe(s.finish);
      expect(back.seed).toBe(s.seed);
      expect(back.palette).toEqual(s.palette);
      expect(back.bp.map((x) => Math.round(x * 100))).toEqual(s.bp.map((x) => Math.round(x * 100)));
      expect(matchRecipe(back)?.id).toBe(r.id);
    }
  });
  it('opens a recipe by id and rejects junk', () => {
    expect(fromHash('#r=earth-ascii')?.finish).toBe('ascii');
    expect(fromHash('#b=nope')).toBeNull();
    expect(fromHash('#b=dither')).toBeNull();
    expect(fromHash('#b=photo&f=chrome&s=-4')).toMatchObject({ finish: null, seed: 1 });
  });
});

describe('exports', () => {
  const s = { ...fromRecipe(recipes[0]!), seed: 4242 };
  it('React uses the registry and this look', () => {
    const c = reactCode(s);
    expect(c).toContain(SHADCN);
    expect(c).toContain('seed={4242}');
    expect(c).toContain("from '@/components/shaders/effects'");
  });
  it('React for an exact recipe points at its own item', () => {
    expect(reactCode(fromRecipe(recipes[2]!))).toContain(`/r/${recipes[2]!.id}.json`);
  });
  it('HTML is one file with the runtime and no early script close', () => {
    const h = htmlCode(s, 'var CaptainShaders=(()=>{"</script>"})();');
    expect(h).toContain('CaptainShaders.mount');
    expect(h.match(/<\/script>/g)).toHaveLength(2);
  });
  it('GLSL has the vertex and both fragments', () => {
    const g = glslCode(fromRecipe(recipes[16]!));
    expect(g.match(/#version 300 es/g)).toHaveLength(3);
  });
  it('agent prompt carries install, values, contrast rule and credit', () => {
    const a = agentPrompt(s);
    expect(a).toContain(SHADCN);
    expect(a).toContain('4.5:1');
    expect(a).toContain('Gustave Le Gray');
    expect(a).not.toMatch(/\$\d/);
  });
  it('every tab renders', () => {
    for (const id of ['react', 'html', 'glsl', 'shadcn', 'agent'] as const) expect(code(id, s, '').length).toBeGreaterThan(80);
  });
});
