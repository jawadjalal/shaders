import type { Palette } from './core';

export interface NamedPalette {
  readonly id: string;
  readonly name: string;
  /** ground, ink, accent, support */
  readonly colors: Palette;
}

// Print and screen inks, not gradients. Newsprint, riso and Game Boy follow opencoredev/dithercn's presets (MIT).
export const palettes: readonly NamedPalette[] = [
  { id: 'newsprint', name: 'Newsprint', colors: ['#ECE7DC', '#161513', '#C8361F', '#8C877C'] },
  { id: 'bone', name: 'Bone', colors: ['#0F100E', '#E6E1D3', '#C9A227', '#5E5B53'] },
  { id: 'riso', name: 'Riso', colors: ['#F2EEE4', '#2B3F87', '#FF4FA3', '#9AA3B5'] },
  { id: 'tomato', name: 'Teal and red', colors: ['#F3EFE6', '#0B6E6E', '#EE4B3E', '#A7B3AA'] },
  { id: 'phosphor', name: 'Phosphor', colors: ['#070A07', '#8CFF9B', '#E8FFB0', '#2F5E36'] },
  { id: 'cyanotype', name: 'Cyanotype', colors: ['#123A6B', '#F2EFE6', '#7FA7CF', '#0A1F3C'] },
  { id: 'gameboy', name: 'Game Boy', colors: ['#A9C25A', '#1F3421', '#3B5E34', '#8AA847'] },
  { id: 'ochre', name: 'Ochre', colors: ['#E9DFC8', '#2A2118', '#B5452B', '#7C6A4E'] },
];

export const paletteById = (id: string): NamedPalette | undefined => palettes.find((p) => p.id === id);

const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/gi;

const b64urlDecode = (s: string): string => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

const norm = (h: string): string => {
  const x = h.replace('#', '').toUpperCase();
  return '#' + (x.length === 3 ? x.replace(/./g, (c) => c + c) : x);
};

/**
 * Read a palette from what someone pastes: a palette-for-agents.vercel.app share link (its #p= token
 * carries the colours by role), its CSS or agent prompt, or any text with hex colours in it.
 * Returns ground, ink, accent, support, or null when it finds fewer than two colours.
 */
export function readPalette(text: string): Palette | null {
  const m = /[#&]p=([A-Za-z0-9_-]+)/.exec(text);
  if (m) {
    try {
      const raw = JSON.parse(b64urlDecode(m[1]!)) as { c?: unknown };
      if (Array.isArray(raw.c)) {
        // roles: 0 ground, 1 ink, 2 accent, 3 support
        const by = (role: number, nth = 0) =>
          (raw.c as unknown[]).filter((c): c is [number, string, string] => Array.isArray(c) && c[0] === role && /^[0-9a-f]{6}$/i.test(String(c[2])))[nth]?.[2];
        const g = by(0), i = by(1);
        if (g && i) return [norm(g), norm(i), norm(by(2) ?? i), norm(by(3) ?? by(2) ?? g)];
      }
    } catch {
      /* not a share token: fall through to plain hex */
    }
  }
  const css = (name: string) => new RegExp(`--[\\w-]*${name}\\s*:\\s*(#[0-9a-f]{3,6})\\b`, 'i').exec(text)?.[1];
  const named = [css('ground'), css('ink'), css('accent'), css('support')];
  if (named[0] && named[1]) return [norm(named[0]), norm(named[1]), norm(named[2] ?? named[1]), norm(named[3] ?? named[0])];
  const all = [...new Set([...text.matchAll(HEX)].map((x) => norm(x[1]!)))];
  if (all.length < 2) return null;
  return [all[0]!, all[1]!, all[2] ?? all[1]!, all[3] ?? all[0]!];
}
