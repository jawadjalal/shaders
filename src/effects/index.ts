import type { Effect } from '../core';
import { photo } from './photo';
import { chrome } from './chrome';
import { caustics } from './caustics';
import { smoke } from './smoke';
import { topo } from './topo';
import { cells } from './cells';
import { grain } from './grain';
import { paper } from './paper';
import { dither } from './dither';
import { ascii } from './ascii';
import { halftone } from './halftone';
import { lines } from './lines';
import { riso } from './riso';
import { scanlines } from './scanlines';
import { glass } from './glass';
import { sort } from './sort';
import { posterize } from './posterize';

export { photo, chrome, caustics, smoke, topo, cells, grain, paper, dither, ascii, halftone, lines, riso, scanlines, glass, sort, posterize };

export const bases: readonly Effect[] = [photo, chrome, caustics, smoke, topo, cells, grain, paper];
export const finishes: readonly Effect[] = [dither, ascii, halftone, lines, riso, scanlines, glass, sort, posterize];
export const effects: Readonly<Record<string, Effect>> = Object.fromEntries([...bases, ...finishes].map((e) => [e.id, e]));
