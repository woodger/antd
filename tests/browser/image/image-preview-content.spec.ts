import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-image-preview-content.json' with { type: 'json' };
import { expect, test } from '../test';

/** Lets the model update without moving focus to the owner select. */
async function choose(control: Locator, value: string) {
  await control.evaluate((node: HTMLSelectElement, next) => {
    const change = new Event('change', { bubbles: true });
    node.value = next;
    node.dispatchEvent(change);
  }, value);
}

/** Gets the fresh package markup through the browser suite's server transform. */
async function renderImage() {
  const path = new URL('../../../.upstream/artifacts/image-preview-hydration-', import.meta.url);
  const cacheDir = await mkdtemp(fileURLToPath(path));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/image-preview-content-hydration.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(entry));
    return module.renderImagePreviewContent();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('Image replaces cover content while keeping the thumbnail and its focus', async ({ page }) => {
  await page.goto('/?fixture=image-preview-content');
  const thumbnail = page.getByRole('button', { name: 'Photo', exact: true });
  const control = page.getByRole('combobox', { name: 'Image cover content' });
  const image = thumbnail.locator('img');
  const previous = await image.elementHandle();
  await thumbnail.focus();

  for (const [mode, expected] of Object.entries(reference.covers)) {
    if (expected && 'invalidChild' in expected) {
      continue;
    }
    await choose(control, mode);

    await expect.poll(() => thumbnail.evaluate(node => {
      const cover = node.querySelector('.ant-image-cover');
      if (!cover) {
        return null;
      }
      const placement = ['top', 'bottom', 'center'].find(side =>
        cover.classList.contains(`ant-image-cover-${side}`));
      const content = cover.innerHTML.replace(/<!--[\s\S]*?-->/g, '').trim();
      return { placement, content };
    }), mode).toEqual(expected);
    expect(await image.evaluate((node, initial) => node === initial, previous)).toBe(true);
    await expect(thumbnail).toBeFocused();
  }
});

test('Image hydrates a composed cover without replacing its DOM or losing focus', async ({ page }) => {
  const markup = await renderImage();
  await page.goto('/select-components-hydration.html');
  const root = page.locator('#root');
  await root.evaluate((node, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    node.innerHTML = body;
  }, markup);
  const thumbnail = root.getByRole('button', { name: 'Photo', exact: true });
  const label = thumbnail.locator('.ant-image-cover-top [data-cover=label]');
  const image = thumbnail.locator('img');
  const serverLabel = await label.elementHandle();
  const serverImage = await image.elementHandle();
  await thumbnail.focus();

  await page.addScriptTag({ type: 'module', url: '/image-preview-content-hydration.client.ts' });

  await expect(root).toHaveAttribute('data-hydrated', 'true');
  expect(await label.evaluate((node, before) => node === before, serverLabel)).toBe(true);
  expect(await image.evaluate((node, before) => node === before, serverImage)).toBe(true);
  await expect(thumbnail).toBeFocused();

  await thumbnail.click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  await expect(page.locator('[data-image-content-events]')).toHaveText('true,false');
  await expect(thumbnail).toBeFocused();
});

for (const group of [false, true]) {
  test(`Image ${group ? 'group' : 'single'} keeps its focused close control during content updates`,
    async ({ page }) => {
      await page.goto('/?fixture=image-preview-content');
      if (group) await page.getByRole('checkbox', { name: 'Grouped image' }).check();
      const thumbnail = page.getByRole('button', { name: 'Photo', exact: true });
      const control = page.locator('#image-close-content');
      const events = page.locator('[data-image-content-events]');
      await thumbnail.click();

      const close = page.getByRole('button', { name: 'Close', exact: true });
      const previous = await close.elementHandle();
      await close.focus();

      const cases = ['default', 'nested', 'text', 'emptyList', 'empty', 'zero', 'true',
        'inherited', 'override'] as const;
      for (const mode of cases) {
        await choose(control, mode);

        await expect.poll(() => close.evaluate(button => {
          const glyph = Boolean(button.querySelector('svg'));
          const content = button.innerHTML.replace(/<!--[\s\S]*?-->/g, '').trim();
          return { glyph, content: glyph ? null : content };
        }), mode).toEqual(reference.closeButtons[mode]);
        expect(await close.evaluate((node, initial) => node === initial, previous)).toBe(true);
        await expect(close).toBeFocused();
        await expect(events).toHaveText('true');
      }

      for (const hidden of ['false', 'null', 'nullWithProvider']) {
        await choose(control, hidden);
        await expect(close).toHaveCount(0);
        await expect(events).toHaveText('true');
      }

      await choose(control, 'nested');
      await close.click();
      await expect(events).toHaveText('true,false');
      await expect(thumbnail).toBeFocused();
    });
}
