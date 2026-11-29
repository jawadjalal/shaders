// Determinism: every recipe renders to a known SHA-256 at a fixed size, seed and phase. Hashes are from
// SwiftShader (CI and the box); a GPU can differ in the last bits, so this runs on SwiftShader only.
// UPDATE_HASHES=1 npx playwright test pixels   rewrites e2e/hashes.json
import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { recipes } from '../src/recipes';

const FILE = new URL('./hashes.json', import.meta.url);
const known: Record<string, string> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

test('every recipe: same seed, same pixels', async ({ page }) => {
  await page.goto('/test.html');
  await page.waitForFunction(() => window.__ready);
  const got: Record<string, string> = {};
  for (const r of recipes) {
    const a = await page.evaluate((id) => window.__render({ recipe: id, w: 320, h: 180, phase: 0.37 }), r.id);
    const b = await page.evaluate((id) => window.__render({ recipe: id, w: 320, h: 180, phase: 0.37 }), r.id);
    expect(b.hash, `${r.id} renders the same twice`).toBe(a.hash);
    got[r.id] = a.hash;
  }
  if (process.env.UPDATE_HASHES) writeFileSync(FILE, JSON.stringify(got, null, 1) + '\n');
  else expect(got).toEqual(known);
});

test('a new seed changes the picture; phase 0 and phase 1 are the same frame (seamless loop)', async ({ page }) => {
  await page.goto('/test.html');
  await page.waitForFunction(() => window.__ready);
  for (const r of recipes) {
    const h = (o: object) => page.evaluate((s) => window.__render(s).then((x) => x.hash), { recipe: r.id, w: 160, h: 90, ...o });
    expect(await h({ phase: 0 }), `${r.id} loops`).toBe(await h({ phase: 1 }));
    if (r.base !== 'photo' || r.finish === 'riso') expect(await h({ seed: 1234 }), `${r.id} seed`).not.toBe(await h({}));
  }
});
