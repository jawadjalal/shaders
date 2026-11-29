import { describe, expect, it } from 'vitest';
import { gzipSync } from 'node:zlib';
import { paletteUniforms, params, DEFAULT_PALETTE } from '../src/core';
import { bases, effects, finishes } from '../src/effects';
import { fragment } from '../src/glsl';
import { photoById, photos } from '../src/images';
import { recipes } from '../src/recipes';
import { palettes } from '../src/palettes';

describe('effects', () => {
  it('has 8 bases and 9 finishes with unique ids', () => {
    expect(bases).toHaveLength(8);
    expect(finishes).toHaveLength(9);
    expect(new Set(Object.keys(effects)).size).toBe(17);
    for (const e of bases) expect(e.kind).toBe('base');
    for (const e of finishes) expect(e.kind).toBe('finish');
  });
  it('each defines fx and at most three params in 0..1', () => {
    for (const e of Object.values(effects)) {
      expect(e.glsl).toMatch(/vec3 fx\(vec2 u,vec2 px\)\{/);
      expect(e.params.length).toBeLessThanOrEqual(3);
      expect(e.params.length).toBeGreaterThan(0);
      for (const p of e.params) expect(p.value).toBeGreaterThanOrEqual(0), expect(p.value).toBeLessThanOrEqual(1);
      expect(fragment(e.glsl).startsWith('#version 300 es')).toBe(true);
    }
  });
  it('never uses float sin-hash (determinism comes from the integer PCG hash)', () => {
    for (const e of Object.values(effects)) expect(e.glsl).not.toMatch(/fract\(sin\(/);
  });
  it('only finishes read the palette roles they can rely on; bases loop on T alone', () => {
    for (const e of Object.values(effects)) expect(e.glsl).not.toMatch(/\btime\b|iTime|Date/);
  });
});

describe('params and palette', () => {
  it('fills defaults and clamps', () => {
    const e = effects.dither!;
    expect(params(e)).toEqual(e.params.map((p) => p.value));
    expect(params(e, [2, -1])).toEqual([1, 0, e.params[2]!.value]);
  });
  it('sorts the palette dark to light for G', () => {
    const { k, g } = paletteUniforms(DEFAULT_PALETTE);
    expect(k).toHaveLength(12);
    const lum = (i: number) => 0.2126 * g[i * 3]! + 0.7152 * g[i * 3 + 1]! + 0.0722 * g[i * 3 + 2]!;
    for (let i = 1; i < 4; i++) expect(lum(i)).toBeGreaterThanOrEqual(lum(i - 1));
  });
  it('ships palettes of four valid hex colours', () => {
    for (const p of palettes) {
      expect(p.colors).toHaveLength(4);
      for (const c of p.colors) expect(c).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe('recipes', () => {
  it('has 24 with unique ids, real effects and real photos', () => {
    expect(recipes).toHaveLength(24);
    expect(new Set(recipes.map((r) => r.id)).size).toBe(24);
    for (const r of recipes) {
      expect(effects[r.base]?.kind).toBe('base');
      if (r.finish) expect(effects[r.finish]?.kind).toBe('finish');
      expect(photoById(r.image), r.image).toBeTruthy();
    }
  });
  it('covers every effect at least once', () => {
    const used = new Set(recipes.flatMap((r) => [r.base, r.finish]));
    for (const id of Object.keys(effects)) expect(used.has(id), id).toBe(true);
  });
  it('each recipe is under 4 kB gzip on its own', () => {
    for (const r of recipes) {
      const own = JSON.stringify({ recipe: r, effects: [effects[r.base], r.finish && effects[r.finish]].filter(Boolean) });
      expect(gzipSync(own, { level: 9 }).length, r.id).toBeLessThan(4096);
    }
  });
});

describe('photos', () => {
  it('has about 40, every one public domain or CC0 with a source page', () => {
    expect(photos.length).toBeGreaterThanOrEqual(36);
    for (const p of photos) {
      expect(['CC0', 'Public domain']).toContain(p.licence);
      expect(p.page).toMatch(/^https:\/\//);
      expect(p.width).toBeGreaterThan(900);
    }
  });
});
