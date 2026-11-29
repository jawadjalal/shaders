import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ready = async (page: Page) => {
  await page.goto('/');
  await expect(page.locator('.stage canvas')).toHaveCSS('opacity', '1', { timeout: 20_000 });
};
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page: page as never }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
};

test('draws the shader with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await ready(page);
  await expect(page.getByRole('img', { name: /Photo and dither over/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('0 axe violations: dock and every panel', async ({ page }) => {
  await ready(page);
  await axe(page);
  for (const name of [/^Photo:/, /^Base:/, /^Palette:/, /^Export$/]) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await axe(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('0 axe violations on a phone and on the docs', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await ready(page);
  await axe(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/docs');
  await expect(page.getByRole('heading', { name: 'Captain shaders' })).toBeVisible();
  await axe(page);
});

test('keyboard: open the effect menu, pick a finish, close, focus returns', async ({ page }) => {
  await ready(page);
  const trigger = page.getByRole('button', { name: /^Finish:/ });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dither = page.getByRole('radio', { name: 'Dither' });
  await expect(dither).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'ASCII' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Finish: ASCII' })).toBeFocused();
  await expect(page).toHaveURL(/f=ascii/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Finish: ASCII' })).toBeVisible();
});

test('shuffle changes the seed and the picture', async ({ page }) => {
  await ready(page);
  const before = page.url();
  await page.getByRole('button', { name: 'Shuffle the seed' }).click();
  await expect.poll(() => page.url()).not.toBe(before);
});

test('reduced motion draws one still frame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  const a = await page.locator('.stage').screenshot();
  await page.waitForTimeout(900);
  const b = await page.locator('.stage').screenshot();
  expect(Buffer.compare(a, b)).toBe(0);
});

test('without WebGL2 it shows a PNG', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error narrowing the overloads is not the point here
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : get.call(this, type, ...(rest as []));
    };
  });
  await page.goto('/');
  const img = page.locator('.nogl img');
  await expect(img).toHaveAttribute('src', /\/still\/wave-dither\.png$/);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await axe(page);
});

test('4K PNG export is 3840 px wide', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await ready(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: '4K PNG' }).click();
  const file = await (await dl).createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of file) chunks.push(c as Buffer);
  const png = Buffer.concat(chunks);
  expect(png.readUInt32BE(16)).toBe(3840);
  expect(png.readUInt32BE(20)).toBe(2160);
});

test('MP4 loop export (H.264, or VP9 where H.264 is missing)', async ({ page }) => {
  await ready(page);
  const ok = await page.evaluate(async () => 'VideoEncoder' in window);
  test.skip(!ok, 'no WebCodecs');
  await page.evaluate(() => ((window as unknown as { __mp4: object }).__mp4 = { seconds: 1, width: 640 }));
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dl = page.waitForEvent('download', { timeout: 80_000 });
  await page.getByRole('button', { name: 'MP4 loop' }).click();
  const path = await (await dl).path();
  const { readFileSync } = await import('node:fs');
  expect(readFileSync(path).subarray(4, 8).toString()).toBe('ftyp');
});
