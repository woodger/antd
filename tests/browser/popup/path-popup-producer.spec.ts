import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-path-popup-producer-reference.json' with { type: 'json' };
import type { renderPathPopupProducer } from '../fixtures/path-popup-producer.server';
import { expect, test } from '../test';
import { observePathPopupProducer, pathPopupFamilies, type PathPopupFamily } from './path-popup-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

for (const family of pathPopupFamilies) {
  test(`${family} matches the source popup producer through renderer and visibility changes`, async ({ page }) => {
    const entry = reference.cases.find(item => item.family === family);
    if (!entry) {
      throw new Error('Missing the React popup capture for ' + family);
    }

    const { family: _, ...expected } = entry;
    await page.goto(`/select-components-hydration.html?family=${family}`);
    await page.addScriptTag({ type: 'module', url: '/path-popup-producer.client.ts' });

    expect(await observePathPopupProducer(page)).toEqual(expected);
  });
}

/** Renders against the built package in an isolated Vite cache. */
async function serverMarkup(family: PathPopupFamily) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-path-popup-producer-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/path-popup-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderPathPopupProducer = fixture.renderPathPopupProducer;
    return render(family);
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

for (const family of pathPopupFamilies) {
  test(`${family} hydrates the produced popup and keeps the native editor`, async ({ page }) => {
    const entry = reference.cases.find(item => item.family === family);
    if (!entry) {
      throw new Error('Missing the React popup capture for ' + family);
    }

    const markup = await serverMarkup(family);
    await page.goto(`/select-components-hydration.html?family=${family}&hydrate`);
    const root = page.locator('#root');
    await root.evaluate((target, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      target.innerHTML = body;
    }, markup);
    const editor = page.getByRole('combobox', { name: 'Path popup producer' });
    const draft = page.locator('input[aria-label="Popup draft"]');
    const [beforeEditor, beforeDraft] = await Promise.all([editor.elementHandle(), draft.elementHandle()]);
    await draft.evaluate((node: HTMLInputElement) => { node.value = 'SSR draft'; });
    await editor.focus();

    try {
      await page.addScriptTag({ type: 'module', url: '/path-popup-producer.client.ts' });

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(draft).toBeVisible();
      await expect(draft).toHaveValue('SSR draft');
      await expect(editor).toBeFocused();
      expect(await editor.evaluate((node, before) => node === before, beforeEditor)).toBe(true);
      expect(await draft.evaluate((node, before) => node === before, beforeDraft)).toBe(true);

      await page.locator('.path-producer-popup').getByText('Alpha', { exact: true }).click();

      await expect(page.locator('#path-popup-producer-selection')).toHaveText(entry.selection);
      await expect(editor).toBeFocused();
    }
    finally {
      await Promise.all([beforeEditor.dispose(), beforeDraft.dispose()]);
    }
  });
}
