// What the creator is showing, and how it rides in the URL hash so a link reopens the same picture.
import { DEFAULT_PALETTE, params, type Look, type Palette } from '../src/core';
import { effects } from '../src/effects';
import { photoById } from '../src/images';
import { recipes, type Recipe } from '../src/recipes';

export interface State {
  /** Built-in photo id. A dropped photo keeps the last built-in id here and sets `custom`. */
  image: string;
  custom?: { url: string; name: string };
  base: string;
  finish: string | null;
  bp: number[];
  fp: number[];
  seed: number;
  palette: Palette;
  focus: 'base' | 'finish';
}

export const fromRecipe = (r: Recipe): State => ({
  image: r.image,
  base: r.base,
  finish: r.finish,
  bp: params(effects[r.base]!, r.baseParams),
  fp: r.finish ? params(effects[r.finish]!, r.finishParams) : [],
  seed: r.seed,
  palette: r.palette,
  focus: r.finish ? 'finish' : 'base',
});

export const DEFAULT_RECIPE = recipes[0]!;

const pct = (v: number[]): string => v.map((x) => Math.round(x * 100)).join('.');
const unpct = (s: string | null): number[] | null =>
  s && /^\d{1,3}(\.\d{1,3}){0,2}$/.test(s) ? s.split('.').map((x) => Math.min(100, +x) / 100) : null;

export function toHash(s: State): string {
  const q = new URLSearchParams();
  q.set('i', s.image);
  q.set('b', s.base);
  q.set('f', s.finish ?? 'none');
  q.set('bp', pct(s.bp));
  if (s.finish) q.set('fp', pct(s.fp));
  q.set('s', String(s.seed));
  q.set('k', s.palette.map((c) => c.replace('#', '')).join('-'));
  return '#' + q.toString();
}

export function fromHash(hash: string): State | null {
  if (!hash || hash.length < 3) return null;
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const r = q.get('r') && recipes.find((x) => x.id === q.get('r'));
  if (r) return fromRecipe(r);
  const base = q.get('b');
  if (!base || !effects[base] || effects[base]!.kind !== 'base') return null;
  const f = q.get('f');
  const finish = f && f !== 'none' && effects[f]?.kind === 'finish' ? f : null;
  const k = (q.get('k') ?? '').split('-').filter((x) => /^[0-9a-f]{6}$/i.test(x));
  const image = q.get('i') ?? DEFAULT_RECIPE.image;
  return {
    image: photoById(image) ? image : DEFAULT_RECIPE.image,
    base,
    finish,
    bp: params(effects[base]!, unpct(q.get('bp')) ?? undefined),
    fp: finish ? params(effects[finish]!, unpct(q.get('fp')) ?? undefined) : [],
    seed: Math.max(1, Math.min(99999, Math.floor(+(q.get('s') ?? 1)) || 1)),
    palette: k.length === 4 ? (k.map((x) => '#' + x.toUpperCase()) as unknown as Palette) : DEFAULT_PALETTE,
    focus: finish ? 'finish' : 'base',
  };
}

export const look = (s: State): Look => ({
  base: effects[s.base]!,
  finish: s.finish ? effects[s.finish]! : null,
  baseParams: s.bp,
  finishParams: s.fp,
  seed: s.seed,
  palette: s.palette,
});

export const SITE = 'https://captain-shaders.vercel.app';
export const imageUrl = (s: State, absolute = false): string =>
  s.custom ? s.custom.url : `${absolute ? SITE : ''}/img/${s.image}.webp`;

/** The recipe this state is, if it is one exactly (so exports can point at its registry item). */
export function matchRecipe(s: State): Recipe | undefined {
  const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]!) < 0.005);
  return recipes.find((r) => {
    const t = fromRecipe(r);
    return !s.custom && t.image === s.image && t.base === s.base && t.finish === s.finish && t.seed === s.seed && same(t.bp, s.bp) && same(t.fp, s.fp) && t.palette.join() === s.palette.join();
  });
}
