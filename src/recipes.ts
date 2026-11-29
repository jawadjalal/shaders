import type { Palette } from './core';
import { paletteById } from './palettes';

export interface Recipe {
  readonly id: string;
  readonly name: string;
  /** Built-in photo id (src/images.ts). */
  readonly image: string;
  readonly base: string;
  readonly finish: string | null;
  readonly baseParams?: readonly number[];
  readonly finishParams?: readonly number[];
  readonly seed: number;
  readonly palette: Palette;
}

const pal = (id: string): Palette => paletteById(id)!.colors;

// 24 looks: every base alone or with one finish, each on a photo that suits it.
export const recipes: readonly Recipe[] = [
  { id: 'wave-dither', name: 'Wave, dithered', image: 'great-wave', base: 'photo', finish: 'dither', seed: 7, palette: pal('newsprint') },
  { id: 'temple-chrome', name: 'Temple chrome', image: 'beni-hasan', base: 'chrome', finish: null, seed: 12, palette: pal('newsprint') },
  { id: 'glacier-caustics', name: 'Glacier caustics', image: 'glacier-ice', base: 'caustics', finish: null, seed: 3, palette: pal('newsprint') },
  { id: 'sea-smoke', name: 'Sea smoke', image: 'sea-sete', base: 'smoke', finish: null, seed: 21, palette: pal('newsprint') },
  { id: 'dune-contours', name: 'Dune contours', image: 'mars-polar-dunes', base: 'topo', finish: null, seed: 4, palette: pal('ochre') },
  { id: 'moss-cells', name: 'Moss cells', image: 'moss', base: 'cells', finish: null, seed: 9, palette: pal('newsprint') },
  { id: 'obelisk-film', name: 'Obelisk on film', image: 'obelisk', base: 'grain', finish: null, seed: 5, palette: pal('newsprint') },
  { id: 'agde-paper', name: 'Agde on paper', image: 'mount-agde', base: 'paper', finish: null, seed: 14, palette: pal('ochre') },
  { id: 'earth-ascii', name: 'Earth in ASCII', image: 'blue-marble', base: 'photo', finish: 'ascii', seed: 2, palette: pal('phosphor') },
  { id: 'opera-halftone', name: 'Opera halftone', image: 'opera-sculpture', base: 'photo', finish: 'halftone', seed: 8, palette: pal('newsprint') },
  { id: 'dome-engraving', name: 'Dome engraving', image: 'sentinel-dome', base: 'photo', finish: 'lines', seed: 6, palette: pal('ochre') },
  { id: 'oak-riso', name: 'Oak riso', image: 'fontainebleau', base: 'photo', finish: 'riso', seed: 11, palette: pal('tomato') },
  { id: 'moon-broadcast', name: 'Moon broadcast', image: 'lunar-surface', base: 'photo', finish: 'scanlines', seed: 3, palette: pal('bone') },
  { id: 'sun-glass', name: 'Sun through glass', image: 'sun', base: 'photo', finish: 'glass', seed: 1, palette: pal('bone') },
  { id: 'snow-sort', name: 'Snow, sorted', image: 'mont-blanc', base: 'photo', finish: 'sort', seed: 17, palette: pal('bone') },
  { id: 'lander-cyanotype', name: 'Lander cyanotype', image: 'lunar-module', base: 'photo', finish: 'posterize', seed: 4, palette: pal('cyanotype') },
  { id: 'chrome-dither', name: 'Chrome, dithered', image: 'beni-hasan-2', base: 'chrome', finish: 'dither', seed: 19, palette: pal('bone') },
  { id: 'pool-halftone', name: 'Pool halftone', image: 'snow-ice', base: 'caustics', finish: 'halftone', seed: 10, palette: pal('riso') },
  { id: 'brig-smoke-ascii', name: 'Brig in smoke', image: 'brig', base: 'smoke', finish: 'ascii', seed: 13, palette: pal('bone') },
  { id: 'pass-contour-glass', name: 'Pass behind glass', image: 'manirung-pass', base: 'topo', finish: 'glass', seed: 15, palette: pal('newsprint') },
  { id: 'bark-cells-gameboy', name: 'Bark, Game Boy', image: 'birch-bark', base: 'cells', finish: 'posterize', seed: 22, palette: pal('gameboy') },
  { id: 'apollo-broadcast', name: 'Apollo broadcast', image: 'apollo-16', base: 'grain', finish: 'scanlines', seed: 16, palette: pal('bone') },
  { id: 'oak-paper-riso', name: 'Oak, riso print', image: 'oak-rocks', base: 'paper', finish: 'riso', seed: 18, palette: pal('riso') },
  { id: 'earth-smoke-glass', name: 'Earth, smoke and glass', image: 'earth-apollo-13', base: 'smoke', finish: 'glass', seed: 20, palette: pal('bone') },
];
